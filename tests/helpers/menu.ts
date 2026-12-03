import { randomUUID } from "node:crypto";
import { query } from "./db";

/** Menu fixtures shared by the QR and publish specs. */

export async function insertCategory(venueId: string, name = "Mains") {
  const id = randomUUID();
  await query(
    `insert into "category" (id, venue_id, name, sort_order)
     values ($1, $2, $3, 0)`,
    [id, venueId, name],
  );
  return id;
}

export async function insertItem(categoryId: string, name = "Doro Wat") {
  await query(
    `insert into "item" (id, category_id, name, price_santim, sort_order)
     values ($1, $2, $3, 38000, 0)`,
    [randomUUID(), categoryId, name],
  );
}
