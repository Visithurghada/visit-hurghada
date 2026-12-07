import { randomUUID } from "node:crypto";
import type { Pool, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import type { ProductDraft } from "./admin-product-catalog.ts";

export async function listProductDrafts(pool: Pool, query: string, page: number, category: string, status: string) {
  const match = "%" + query.replace(/[!%_]/g, character => "!" + character) + "%";
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT product_id, revision, category, status, title_en, title_de
     FROM admin_product_drafts
     WHERE (product_id LIKE ? ESCAPE '!' OR title_en LIKE ? ESCAPE '!' OR title_de LIKE ? ESCAPE '!')
       AND (? = '' OR category = ?) AND (? = '' OR status = ?)
     ORDER BY updated_at DESC, product_id LIMIT 21 OFFSET ?`,
    [match, match, match, category, category, status, status, (page - 1) * 20]
  );
  return { rows: rows.slice(0, 20), more: rows.length === 21 };
}

export async function getProductDraft(pool: Pool, id: string) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    "SELECT revision, payload FROM admin_product_drafts WHERE product_id = ?", [id]
  );
  const row = rows[0];
  return row ? {
    revision: row.revision as number,
    draft: (typeof row.payload === "string" ? JSON.parse(row.payload) : row.payload) as ProductDraft
  } : null;
}

export async function getProductRevisionHistory(pool: Pool, id: string) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    "SELECT revision, operator_id, recorded_at FROM admin_product_revisions WHERE product_id = ? ORDER BY revision DESC LIMIT 20",
    [id]
  );
  return rows;
}

export async function saveProductDraft(pool: Pool, id: string | null, revision: number, draft: ProductDraft, operator: string) {
  const productId = id ?? `draft-${randomUUID()}`;
  if (!Number.isSafeInteger(revision) || revision < 0 || revision >= 4294967295) return null;
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const payload = JSON.stringify(draft);
    const fields = [draft.category, draft.status, draft.locales.en.title, draft.locales.de.title, payload];
    if (revision === 0) {
      try {
        await connection.execute(
          "INSERT INTO admin_product_drafts (product_id, revision, category, status, title_en, title_de, payload, updated_at) VALUES (?, 1, ?, ?, ?, ?, ?, UTC_TIMESTAMP(3))",
          [productId, ...fields]
        );
      } catch (error) {
        if (error && typeof error === "object" && "code" in error && error.code === "ER_DUP_ENTRY") {
          await connection.rollback();
          return null;
        }
        throw error;
      }
    } else {
      const [result] = await connection.execute<ResultSetHeader>(
        `UPDATE admin_product_drafts SET revision = revision + 1, category = ?, status = ?, title_en = ?, title_de = ?, payload = ?, updated_at = UTC_TIMESTAMP(3)
         WHERE product_id = ? AND revision = ?`, [...fields, productId, revision]
      );
      if (!result.affectedRows) {
        await connection.rollback();
        return null;
      }
    }
    await connection.execute(
      "INSERT INTO admin_product_revisions (product_id, revision, operator_id, recorded_at, payload) SELECT product_id, revision, ?, updated_at, payload FROM admin_product_drafts WHERE product_id = ?",
      [operator, productId]
    );
    await connection.commit();
    return productId;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
