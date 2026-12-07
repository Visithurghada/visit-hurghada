import { randomUUID } from "node:crypto";
import type { Pool, RowDataPacket } from "mysql2/promise";
import { getWeekday } from "../lib/booking-availability.ts";

export const suppliersEnabled = () => process.env.BOOKING_SUPPLIERS_ENABLED === "1";

interface Profile {
  name: string;
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  status: "active" | "inactive";
  procedure_text: string;
  notes: string;
}

type SupplierAction =
  | { type: "profile"; profile: Profile }
  | { type: "assign"; key: string; product: string; mode: "private" | "shared" | null; date: string | null; departure: string | null }
  | { type: "unassign"; key: string }
  | { type: "cost"; key: string; currency: string; minorUnits: number; basis: string; evidence: string };

export function parseSupplierAction(form: URLSearchParams, catalogIds: ReadonlySet<string>): SupplierAction | null {
  const value = (key: string) => form.get(key)?.trim() ?? "";
  const type = value("action");
  if (type === "profile") {
    const name = value("name");
    const contact_name = value("contact_name");
    const contact_email = value("contact_email");
    const contact_phone = value("contact_phone");
    const status = value("status");
    const procedure_text = value("procedure_text");
    const notes = value("notes");
    if (!name || name.length > 160 || contact_name.length > 160 || contact_email.length > 254
      || (contact_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact_email))
      || (contact_phone && !/^[+\d ().-]{5,40}$/.test(contact_phone))
      || (status !== "active" && status !== "inactive") || procedure_text.length > 2000 || notes.length > 2000
      || (status === "active" && !procedure_text)) return null;
    return { type, profile: { name, contact_name, contact_email, contact_phone, status, procedure_text, notes } };
  }
  if (type === "assign") {
    const product = value("product");
    const mode = value("mode");
    const date = value("date");
    const departure = value("departure");
    if (!catalogIds.has(product) && !/^draft-[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/.test(product)) return null;
    if (!mode && !date && !departure) return { type, key: product, product, mode: null, date: null, departure: null };
    if ((mode !== "private" && mode !== "shared") || !getWeekday(date)
      || !/^([01]\d|2[0-3]):[0-5]\d$/.test(departure)) return null;
    return { type, key: [product, mode, date, departure].join("/"), product, mode, date, departure };
  }
  const key = value("key");
  if (!/^[\da-z:/-]{1,120}$/.test(key)) return null;
  if (type === "unassign") return { type, key };
  if (type === "cost") {
    const currency = value("currency");
    const amount = value("minor_units");
    const basis = value("basis");
    const evidence = value("evidence");
    if (value("verified") !== "yes" || !Intl.supportedValuesOf("currency").includes(currency) || !/^\d{1,15}$/.test(amount)
      || !basis || basis.length > 80 || !evidence || evidence.length > 300) return null;
    return { type, key, currency, minorUnits: Number(amount), basis, evidence };
  }
  return null;
}

type SupplierRow = RowDataPacket & Profile & { supplier_id: string; revision: number };

export async function listSuppliers(pool: Pool, query: string, page: number, status: string) {
  const match = "%" + query.replace(/[!%_]/g, character => "!" + character) + "%";
  const [rows] = await pool.execute<SupplierRow[]>(
    `SELECT supplier_id, name, status FROM admin_suppliers
     WHERE name LIKE ? ESCAPE '!' AND (? = '' OR status = ?)
     ORDER BY name, supplier_id LIMIT 21 OFFSET ?`, [match, status, status, (page - 1) * 20]);
  return { rows: rows.slice(0, 20), more: rows.length > 20 };
}

export async function loadSupplier(pool: Pool, id: string, canReadCosts: boolean) {
  const [[profile]] = await pool.execute<SupplierRow[]>("SELECT * FROM admin_suppliers WHERE supplier_id = ?", [id]);
  if (!profile) return null;
  const [[assignments], [history], costs] = await Promise.all([
    pool.execute<RowDataPacket[]>(
      `SELECT assignment_key, product_id, booking_mode, DATE_FORMAT(travel_date, '%Y-%m-%d') AS travel_date,
        departure, active FROM admin_supplier_assignments WHERE supplier_id = ? ORDER BY assignment_key`, [id]),
    pool.execute<RowDataPacket[]>(
      `SELECT revision, operator_id, action, assignment_key, occurred_at FROM admin_supplier_audit
       WHERE supplier_id = ? ${canReadCosts ? "" : "AND action <> 'cost'"} ORDER BY revision DESC LIMIT 20`, [id]),
    canReadCosts ? pool.execute<RowDataPacket[]>(
      `SELECT assignment_key, revision, minor_units, currency, charging_basis, evidence FROM admin_supplier_costs
       WHERE supplier_id = ? ORDER BY revision DESC LIMIT 50`, [id]) : undefined
  ]);
  return { profile, assignments, history, costs: costs?.[0] ?? [] };
}

export async function saveSupplier(pool: Pool, id: string | null, revision: number, action: SupplierAction,
  operatorId: string, canWriteCosts: boolean) {
  if (action.type === "cost" && !canWriteCosts) return { status: "forbidden" } as const;
  if (!id && (revision !== 0 || action.type !== "profile")) return { status: "invalid" } as const;
  const supplierId = id ?? randomUUID();
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const next = revision + 1;
    let active = false;
    if (id) {
      const [[current]] = await connection.execute<SupplierRow[]>(
        "SELECT revision, status FROM admin_suppliers WHERE supplier_id = ? FOR UPDATE", [id]);
      if (!current || current.revision !== revision) return { status: "stale" } as const;
      active = current.status === "active";
    }
    const key = action.type === "profile" ? null : action.key;
    if (action.type === "profile") {
      const { name, contact_name, contact_email, contact_phone, status, procedure_text, notes } = action.profile;
      await connection.execute(
        `INSERT INTO admin_suppliers
         (supplier_id, name, contact_name, contact_email, contact_phone, status, procedure_text, notes, revision, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(3)) ON DUPLICATE KEY UPDATE name = VALUES(name),
         contact_name = VALUES(contact_name), contact_email = VALUES(contact_email), contact_phone = VALUES(contact_phone),
         status = VALUES(status), procedure_text = VALUES(procedure_text), notes = VALUES(notes)`,
        [supplierId, name, contact_name, contact_email, contact_phone, status, procedure_text, notes, next]);
    } else if (action.type === "assign") {
      if (!active) return { status: "inactive" } as const;
      if (action.product.startsWith("draft-")) {
        const [[product]] = await connection.execute<RowDataPacket[]>(
          "SELECT product_id FROM admin_product_drafts WHERE product_id = ?", [action.product]);
        if (!product) return { status: "invalid" } as const;
      }
      if (action.mode) {
        const [[departure]] = await connection.execute<RowDataPacket[]>(
          `SELECT departure FROM admin_availability_departures WHERE product_id = ?
           AND booking_mode = ? AND travel_date = ? AND departure = ?`, [action.product, action.mode, action.date, action.departure]);
        if (!departure) return { status: "unknown-departure" } as const;
      }
      await connection.execute(
        `INSERT INTO admin_supplier_assignments (supplier_id, assignment_key, product_id, booking_mode, travel_date, departure)
         VALUES (?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE active = TRUE`,
        [supplierId, key, action.product, action.mode, action.date, action.departure]);
    } else {
      const [[assignment]] = await connection.execute<RowDataPacket[]>(
        "SELECT active FROM admin_supplier_assignments WHERE supplier_id = ? AND assignment_key = ?", [supplierId, key]);
      if (!assignment?.active) return { status: "invalid" } as const;
      if (action.type === "unassign") {
        await connection.execute("UPDATE admin_supplier_assignments SET active = FALSE WHERE supplier_id = ? AND assignment_key = ?", [supplierId, key]);
      } else {
        if (!active) return { status: "inactive" } as const;
        await connection.execute(
          "INSERT INTO admin_supplier_costs VALUES (?, ?, ?, ?, ?, ?, ?)",
          [supplierId, key, next, action.currency, action.minorUnits, action.basis, action.evidence]);
      }
    }
    await connection.execute("UPDATE admin_suppliers SET revision = ?, updated_at = UTC_TIMESTAMP(3) WHERE supplier_id = ?", [next, supplierId]);
    await connection.execute(
      "INSERT INTO admin_supplier_audit VALUES (?, ?, ?, ?, ?, UTC_TIMESTAMP(3))",
      [supplierId, next, operatorId, action.type, key]);
    await connection.commit();
    return { status: "saved", id: supplierId } as const;
  } finally {
    try {
      await connection.rollback();
    } finally {
      connection.release();
    }
  }
}
