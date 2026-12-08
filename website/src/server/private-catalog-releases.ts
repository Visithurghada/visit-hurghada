import { randomUUID } from "node:crypto";
import type { Pool, PoolConnection, RowDataPacket } from "mysql2/promise";
import { getCatalogRate, parseRateProposal, rateFingerprint } from "./admin-pricing-catalog.ts";
import type { ProductDraft } from "./admin-product-catalog.ts";
import { rateScope } from "../lib/catalog-release-rates.ts";
import { gitCatalogRelease } from "../lib/catalog-release.ts";
import { currentCatalogBaseline, hashCatalogArtifact, ratesOverlap, type ReleasedRate } from "./private-catalog-rates.ts";

export const privateReleasesEnabled = () => process.env.BOOKING_CATALOG_RELEASES_ENABLED === "1";
export const privateRehearsalEnabled = () => privateReleasesEnabled()
  && process.env.BOOKING_PRIVATE_REHEARSAL_ENABLED === "1"
  && process.env.BOOKING_DB_HOST === "127.0.0.1" && process.env.BOOKING_DB_NAME === "booking_ci";
export type ReleaseAction = "editorial" | "commercial" | "scheduled" | "activate" | "rollback";
type ReleaseStatus = "draft" | "editorial" | "commercial" | "scheduled" | "active" | "superseded";
type Revision = { id: string; revision: number };

export interface ReleaseArtifact {
  schema: 1;
  baseline: string;
  rulesBaseline: string;
  products: (Revision & { draft: ProductDraft })[];
  rates: ReleasedRate[];
}

interface ReleaseRow extends RowDataPacket {
  release_id: string;
  name: string;
  status: ReleaseStatus;
  artifact: ReleaseArtifact | string;
  artifact_hash: string;
  base_release_id: string | null;
  base_revision: number;
  activates_at: Date | null;
}

interface Pointer extends RowDataPacket {
  release_id: string | null;
  revision: number;
}

const decode = <T>(value: T | string): T => typeof value === "string" ? JSON.parse(value) : value;

export function parseReleaseReferences(values: string[], pattern: RegExp): Revision[] | null {
  if (values.length > 150) return null;
  const refs = values.map(value => {
    const split = value.lastIndexOf("@");
    const id = value.slice(0, split);
    const revision = value.slice(split + 1);
    return split > 0 && pattern.test(id) && /^[1-9]\d{0,8}$/.test(revision) ? { id, revision: Number(revision) } : null;
  });
  return refs.every(value => value !== null) && new Set(values).size === refs.length ? refs : null;
}

async function transaction<T>(pool: Pool, action: (connection: PoolConnection) => Promise<T>) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await action(connection);
    await connection.commit();
    return result;
  } finally {
    try {
      await connection.rollback();
    } finally {
      connection.release();
    }
  }
}

async function pointer(connection: PoolConnection) {
  const [[head]] = await connection.query<Pointer[]>("SELECT release_id, revision FROM admin_catalog_release_pointer WHERE channel = 1 FOR UPDATE");
  return head;
}

async function audit(connection: PoolConnection, id: string, operator: string, action: ReleaseAction | "draft" | "superseded") {
  await connection.execute(
    "INSERT INTO admin_catalog_release_audit (release_id, operator_id, action, occurred_at) VALUES (?, ?, ?, UTC_TIMESTAMP(3))",
    [id, operator, action]);
}

export async function listReleaseSources(pool: Pool) {
  const [[products], [rates]] = await Promise.all([
    pool.query<(RowDataPacket & { product_id: string; revision: number; title_en: string })[]>(
      "SELECT product_id, revision, title_en FROM admin_product_drafts WHERE status = 'review' ORDER BY product_id LIMIT 151"),
    pool.query<(RowDataPacket & { rate_id: string; revision: number; effective_from: string; effective_through: string | null; departure_time: string | null })[]>(
      `SELECT rate_id, revision, DATE_FORMAT(effective_from, '%Y-%m-%d') AS effective_from,
        DATE_FORMAT(effective_through, '%Y-%m-%d') AS effective_through, departure_time
       FROM admin_pricing_revisions WHERE status = 'approved'
       ORDER BY rate_id, revision DESC LIMIT 300`)
  ]);
  return { products, rates };
}

export async function createCatalogRelease(pool: Pool, input: { name: string; products: Revision[]; rates: Revision[] }, operator: string, baseline: string) {
  const { name, products, rates } = input;
  if (!name || name.length > 120 || (!products.length && !rates.length) || products.length > 150 || rates.length > 150
    || new Set(products.map(product => product.id)).size !== products.length) return { status: "invalid" } as const;

  return transaction(pool, async connection => {
    const head = await pointer(connection);
    const artifact: ReleaseArtifact = { schema: 1, baseline, rulesBaseline: currentCatalogBaseline, products: [], rates: [] };
    for (const product of products) {
      const [[row]] = await connection.execute<RowDataPacket[]>(
        `SELECT r.payload FROM admin_product_revisions r JOIN admin_product_drafts d USING (product_id)
         WHERE r.product_id = ? AND r.revision = ? AND r.revision = d.revision AND d.status = 'review' FOR UPDATE`, [product.id, product.revision]);
      if (!row) return { status: "unreviewed-product" } as const;
      const draft = decode<ProductDraft>(row.payload);
      if (draft.status !== "review" || !draft.locales.en.title || !draft.locales.de.title
        || !draft.locales.en.description || !draft.locales.de.description) return { status: "unreviewed-product" } as const;
      artifact.products.push({ ...product, draft });
    }
    for (const rate of rates) {
      const catalogue = getCatalogRate(rate.id);
      if (!catalogue) return { status: "unapproved-rate" } as const;
      const [[row]] = await connection.execute<RowDataPacket[]>(
        `SELECT currency, minor_units, DATE_FORMAT(effective_from, '%Y-%m-%d') AS effective_from,
          DATE_FORMAT(effective_through, '%Y-%m-%d') AS effective_through, departure_time, catalog_fingerprint
         FROM admin_pricing_revisions WHERE rate_id = ? AND revision = ? AND status = 'approved'`, [rate.id, rate.revision]);
      if (!row || row.catalog_fingerprint !== rateFingerprint(catalogue)) return { status: "unapproved-rate" } as const;
      const proposal = parseRateProposal(new URLSearchParams({
        currency: row.currency, minorUnits: String(row.minor_units), effectiveFrom: row.effective_from,
        effectiveThrough: row.effective_through ?? "", departureTime: row.departure_time ?? ""
      }), catalogue);
      if (!proposal) return { status: "unapproved-rate" } as const;
      const entry = { ...rate, ...proposal };
      if (artifact.rates.some(current => ratesOverlap(current, entry)) ||
        gitCatalogRelease.rates.some(current => rateScope(current) !== rateScope(entry) && ratesOverlap(current, entry))) {
        return { status: "overlap" } as const;
      }
      artifact.rates.push(entry);
    }
    const id = randomUUID();
    await connection.execute(
      `INSERT INTO admin_catalog_releases
       (release_id, name, status, artifact, artifact_hash, base_release_id, base_revision, created_at)
       VALUES (?, ?, 'draft', ?, ?, ?, ?, UTC_TIMESTAMP(3))`,
      [id, name, JSON.stringify(artifact), hashCatalogArtifact(artifact), head.release_id, head.revision]);
    await audit(connection, id, operator, "draft");
    return { status: "created", id } as const;
  });
}

function readArtifact(row: ReleaseRow) {
  const artifact = decode<ReleaseArtifact>(row.artifact);
  return artifact.schema === 1 && hashCatalogArtifact(artifact) === row.artifact_hash ? artifact : null;
}

export async function loadPrivateBookingRelease(connection: PoolConnection, id: string) {
  if (!privateRehearsalEnabled()) return null;
  const [[head]] = await connection.query<Pointer[]>(
    "SELECT release_id, revision FROM admin_catalog_release_pointer WHERE channel = 1 LOCK IN SHARE MODE");
  if (head?.release_id !== id) return null;
  const [[row]] = await connection.execute<ReleaseRow[]>(
    "SELECT * FROM admin_catalog_releases WHERE release_id = ? AND status = 'active' LOCK IN SHARE MODE", [id]);
  const artifact = row && readArtifact(row);
  return artifact?.rulesBaseline === currentCatalogBaseline ? artifact : null;
}

export async function listCatalogReleases(pool: Pool, id?: string) {
  const [[releases], [[head]]] = await Promise.all([
    pool.execute<ReleaseRow[]>(
      "SELECT release_id, name, status, base_release_id, activates_at FROM admin_catalog_releases ORDER BY created_at DESC LIMIT 50"),
    pool.query<Pointer[]>("SELECT release_id, revision FROM admin_catalog_release_pointer WHERE channel = 1")
  ]);
  const [[release]] = id ? await pool.execute<ReleaseRow[]>("SELECT * FROM admin_catalog_releases WHERE release_id = ?", [id]) : [[]];
  const [history] = id ? await pool.execute<RowDataPacket[]>(
    "SELECT operator_id, action, occurred_at FROM admin_catalog_release_audit WHERE release_id = ? ORDER BY audit_id", [id]) : [[]];
  return { releases, head, release, history, artifact: release ? readArtifact(release) : null };
}

export async function getActiveCatalogRelease(pool: Pool, baseline: string) {
  const [[row]] = await pool.query<ReleaseRow[]>(
    `SELECT r.* FROM admin_catalog_release_pointer h JOIN admin_catalog_releases r USING (release_id)
     WHERE h.channel = 1 AND r.status = 'active'`);
  if (!row) return null;
  const artifact = readArtifact(row);
  return artifact?.baseline === baseline ? { id: row.release_id, artifact } : null;
}

const validTransitions = {
  editorial: "draft", commercial: "editorial", scheduled: "commercial",
  activate: "scheduled", rollback: "superseded"
} satisfies Record<ReleaseAction, ReleaseStatus>;

export async function transitionCatalogRelease(pool: Pool, id: string, action: ReleaseAction, expected: number,
  operator: string, baseline: string, activation: Date | null = null) {
  return transaction(pool, async connection => {
    const head = await pointer(connection);
    const [[release]] = await connection.execute<ReleaseRow[]>("SELECT * FROM admin_catalog_releases WHERE release_id = ? FOR UPDATE", [id]);
    if (!release || validTransitions[action] !== release.status || expected !== head.revision) return "conflict";
    if (readArtifact(release)?.baseline !== baseline) return "baseline-changed";
    if (action === "scheduled" && (!activation || !Number.isFinite(activation.getTime()) || activation.getTime() < Date.now() - 60000)) {
      return "invalid-time";
    }
    if (action === "activate" || action === "rollback") {
      if (action === "activate" && (release.base_revision !== head.revision || !release.activates_at
        || release.activates_at.getTime() > Date.now())) return "not-due-or-stale";
      if (head.release_id) {
        await connection.execute("UPDATE admin_catalog_releases SET status = 'superseded' WHERE release_id = ?", [head.release_id]);
        await audit(connection, head.release_id, operator, "superseded");
      }
      await connection.execute("UPDATE admin_catalog_releases SET status = 'active' WHERE release_id = ?", [id]);
      await connection.execute("UPDATE admin_catalog_release_pointer SET release_id = ?, revision = revision + 1 WHERE channel = 1", [id]);
    } else {
      await connection.execute("UPDATE admin_catalog_releases SET status = ?, activates_at = ? WHERE release_id = ?",
        [action, activation, id]);
    }
    await audit(connection, id, operator, action);
    return "saved";
  });
}
