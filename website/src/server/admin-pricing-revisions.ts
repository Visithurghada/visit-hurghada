import type { Pool, RowDataPacket } from "mysql2/promise";
import { rateFingerprint, type CatalogRate, type RateProposal } from "./admin-pricing-catalog.ts";

interface Revision extends RowDataPacket {
  revision: number;
  status: "draft" | "approved";
  currency: "EUR";
  minor_units: number;
  effective_from: string;
  effective_through: string | null;
  departure_time: string | null;
  catalog_snapshot: string | CatalogRate;
  catalog_fingerprint: string;
  operator_id: string;
  recorded_at: Date;
}

export async function listRateHistory(pool: Pool, id: string) {
  const [rows] = await pool.execute<Revision[]>(
    `SELECT revision, status, currency, minor_units, DATE_FORMAT(effective_from, '%Y-%m-%d') AS effective_from,
     DATE_FORMAT(effective_through, '%Y-%m-%d') AS effective_through, departure_time,
     catalog_snapshot, catalog_fingerprint, operator_id, recorded_at
     FROM admin_pricing_revisions WHERE rate_id = ? ORDER BY revision DESC LIMIT 50`,
    [id]
  );
  return rows;
}

type RevisionAction = { type: "save"; proposal: RateProposal } | { type: "approve" };
type WriteResult = "saved" | "conflict" | "catalog-changed" | "invalid-state";

export async function recordRateRevision(
  pool: Pool, rate: CatalogRate, expected: number, action: RevisionAction, operatorId: string
): Promise<WriteResult> {
  if (!Number.isSafeInteger(expected) || expected < 0 || expected >= 4294967295) return "invalid-state";
  const connection = await pool.getConnection();
  let committed = false;
  try {
    await connection.beginTransaction();
    await connection.execute(
      "INSERT INTO admin_pricing_heads (rate_id, revision) VALUES (?, 0) ON DUPLICATE KEY UPDATE rate_id = rate_id",
      [rate.id]
    );
    const [heads] = await connection.execute<RowDataPacket[]>(
      "SELECT revision FROM admin_pricing_heads WHERE rate_id = ? FOR UPDATE", [rate.id]
    );
    if (heads[0].revision !== expected) return "conflict";

    const fingerprint = rateFingerprint(rate);
    if (action.type === "approve") {
      const [rows] = await connection.execute<Revision[]>(
        "SELECT status, catalog_fingerprint FROM admin_pricing_revisions WHERE rate_id = ? AND revision = ?", [rate.id, expected]
      );
      const draft = rows[0];
      if (draft?.status !== "draft") return "invalid-state";
      if (draft.catalog_fingerprint !== fingerprint) return "catalog-changed";
      await connection.execute(
        `INSERT INTO admin_pricing_revisions
         (rate_id, revision, status, currency, minor_units, effective_from, effective_through, departure_time, catalog_snapshot, catalog_fingerprint, operator_id, recorded_at)
         SELECT rate_id, revision + 1, 'approved', currency, minor_units, effective_from, effective_through, departure_time,
           catalog_snapshot, catalog_fingerprint, ?, UTC_TIMESTAMP(3)
         FROM admin_pricing_revisions WHERE rate_id = ? AND revision = ?`, [operatorId, rate.id, expected]
      );
    } else {
      const proposal = action.proposal;
      await connection.execute(
        `INSERT INTO admin_pricing_revisions
         (rate_id, revision, status, currency, minor_units, effective_from, effective_through, departure_time, catalog_snapshot, catalog_fingerprint, operator_id, recorded_at)
         VALUES (?, ?, 'draft', ?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(3))`,
        [rate.id, expected + 1, proposal.currency, proposal.minorUnits, proposal.effectiveFrom, proposal.effectiveThrough,
          proposal.departureTime, JSON.stringify(rate), fingerprint, operatorId]
      );
    }
    await connection.execute("UPDATE admin_pricing_heads SET revision = ? WHERE rate_id = ?", [expected + 1, rate.id]);
    await connection.commit();
    committed = true;
    return "saved";
  } finally {
    try {
      if (!committed) await connection.rollback();
    } finally {
      connection.release();
    }
  }
}
