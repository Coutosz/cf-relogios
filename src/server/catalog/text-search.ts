import "server-only";
import { sql, type AnyColumn, type SQL } from "drizzle-orm";

/*
 * Accent- and case-insensitive text matching that behaves the same on every Postgres collation.
 *
 * Customers type "ebano", "atlantico" or "meia noite" for "Ébano", "Atlântico" and "Meia-Noite".
 * `ILIKE` only folds case, and under the "C" collation (PGlite, and managed Postgres created with
 * C.UTF-8) `lower()` and `ORDER BY` ignore accents altogether: "Âmbar" and "Ébano" sort after "Z".
 * Folding with translate() needs no extension (unaccent is not available everywhere).
 */
const ACCENTED = "ÁÀÂÃÄÅáàâãäåÉÈÊËéèêëÍÌÎÏíìîïÓÒÔÕÖóòôõöÚÙÛÜúùûüÇçÑñÝýÿ-";
const PLAIN = `${ACCENTED.slice(0, -1).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()} `;

/** JS side of the same folding: "Meia-Noite" → "meia noite", "ÂMBAR" → "ambar". */
export function foldText(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/-/g, " ");
}

/** SQL side: lower(translate(column, 'Á…-', 'a… ')). */
export function foldedColumn(column: AnyColumn | SQL): SQL {
  return sql`lower(translate(${column}, ${ACCENTED}, ${PLAIN}))`;
}

/** `column` contains `term`, ignoring case, accents and hyphens; LIKE wildcards are literal. */
export function foldedContains(column: AnyColumn | SQL, term: string): SQL {
  const escaped = foldText(term).replace(/[\\%_]/g, (c) => `\\${c}`);
  return sql`${foldedColumn(column)} like ${`%${escaped}%`}`;
}

/** Exported for tests: both alphabets must line up character by character. */
export const __FOLD_ALPHABETS = { ACCENTED, PLAIN };
