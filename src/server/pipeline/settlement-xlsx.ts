import ExcelJS from "exceljs";

export type SettlementGeopointRow = {
  site: string;
  settlementName: string;
  lat: number | null;
  lon: number | null;
  /** Raw "Cluster" cell, normalized -- e.g. "5", "26,27", "RC", or null. */
  clusterNumbers: string | null;
  households: number | null;
  dispersed: boolean;
};

/** One team's assigned cluster on one enumerator survey date ("Plan-survey" sheet). */
export type ClusterPlanRow = {
  visitDate: string; // ISO yyyy-mm-dd
  teamNumber: number;
  label: string; // e.g. "Tumfure - Dukku Town - Lafiya [115]"
  clusterNumber: number | null;
};

export type ClusterWorkbook = {
  settlements: SettlementGeopointRow[];
  plan: ClusterPlanRow[];
};

/**
 * Parses a "random selection of clusters" workbook (e.g.
 * `R4SA3b_random selection of clusters.xlsx`):
 *  - "Cluster" sheet: one row per settlement -- site, settlement_name, lat,
 *    lon, Cluster, number of hhs, ... Columns are found by header name,
 *    since the other columns vary by round.
 *  - "Plan-survey" sheet: row 2 holds the enumerator survey dates, then one
 *    "Team N" row per team with "Site - Settlement [cluster]" cells.
 */
export async function parseClusterWorkbook(buffer: ArrayBuffer): Promise<ClusterWorkbook> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  return {
    settlements: parseClusterSheet(findSheet(workbook, "cluster")),
    plan: parsePlanSheet(findSheet(workbook, "plan-survey")),
  };
}

function findSheet(workbook: ExcelJS.Workbook, name: string): ExcelJS.Worksheet {
  const sheet = workbook.worksheets.find((ws) => ws.name.trim().toLowerCase() === name);
  if (!sheet) {
    const names = workbook.worksheets.map((ws) => ws.name).join(", ");
    throw new Error(`Workbook has no "${name}" sheet. Found: ${names}`);
  }
  return sheet;
}

function parseClusterSheet(sheet: ExcelJS.Worksheet): SettlementGeopointRow[] {
  const columnOf = new Map<string, number>();
  sheet.getRow(1).eachCell((cell, col) => {
    const name = cellText(cell.value)?.toLowerCase();
    if (name && !columnOf.has(name)) columnOf.set(name, col);
  });

  const required = ["site", "settlement_name", "lat", "lon"];
  const missing = required.filter((c) => !columnOf.has(c));
  if (missing.length > 0) {
    throw new Error(
      `"Cluster" sheet is missing column(s): ${missing.join(", ")}. Found: ${[...columnOf.keys()].join(", ")}`,
    );
  }

  const get = (row: ExcelJS.Row, column: string): ExcelJS.CellValue => {
    const col = columnOf.get(column);
    return col === undefined ? null : row.getCell(col).value;
  };

  // Site spelling isn't consistent in the sheet (e.g. "Lafiya" vs "lafiya"),
  // so fold case-variants onto the first spelling seen.
  const canonicalSite = new Map<string, string>();
  const rows: SettlementGeopointRow[] = [];
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const site = cellText(get(row, "site"));
    const settlementName = cellText(get(row, "settlement_name"));
    if (!site || !settlementName) return;
    const siteKey = site.toLowerCase();
    if (!canonicalSite.has(siteKey)) canonicalSite.set(siteKey, site);

    const households = cellNumber(get(row, "number of hhs"));

    rows.push({
      site: canonicalSite.get(siteKey)!,
      settlementName,
      lat: cellNumber(get(row, "lat")),
      lon: cellNumber(get(row, "lon")),
      clusterNumbers: cellText(get(row, "cluster"))?.replace(/\s+/g, "") ?? null,
      households: households !== null ? Math.round(households) : null,
      dispersed: cellText(get(row, "dispersed settlement yes/no"))?.toLowerCase() === "yes",
    });
  });
  return rows;
}

function parsePlanSheet(sheet: ExcelJS.Worksheet): ClusterPlanRow[] {
  // Find the header row holding the survey dates (row 2 in practice).
  let dateRow: ExcelJS.Row | null = null;
  for (let r = 1; r <= Math.min(sheet.rowCount, 5) && !dateRow; r++) {
    const row = sheet.getRow(r);
    let dates = 0;
    row.eachCell((cell) => {
      if (unwrap(cell.value) instanceof Date) dates++;
    });
    if (dates > 0) dateRow = row;
  }
  if (!dateRow) throw new Error('"Plan-survey" sheet has no row of survey dates.');

  const dateOfColumn = new Map<number, string>();
  dateRow.eachCell((cell, col) => {
    const v = unwrap(cell.value);
    if (v instanceof Date) dateOfColumn.set(col, v.toISOString().slice(0, 10));
  });

  const rows: ClusterPlanRow[] = [];
  sheet.eachRow((row) => {
    const team = cellText(row.getCell(1).value)?.match(/^team\s*(\d+)$/i);
    if (!team) return;
    const teamNumber = parseInt(team[1], 10);
    for (const [col, visitDate] of dateOfColumn) {
      const label = cellText(row.getCell(col).value);
      if (!label) continue;
      const cluster = label.match(/\[\s*(\d+)\s*\]\s*$/);
      rows.push({ visitDate, teamNumber, label, clusterNumber: cluster ? parseInt(cluster[1], 10) : null });
    }
  });
  return rows;
}

/** Unwraps exceljs's formula / rich-text cell objects down to the shown value. */
function unwrap(value: ExcelJS.CellValue): unknown {
  if (value && typeof value === "object" && !(value instanceof Date)) {
    if ("result" in value) return value.result;
    if ("richText" in value) return value.richText.map((r) => r.text).join("");
    if ("text" in value) return value.text;
  }
  return value;
}

function cellText(value: ExcelJS.CellValue): string | null {
  const v = unwrap(value);
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s === "" ? null : s;
}

function cellNumber(value: ExcelJS.CellValue): number | null {
  const v = unwrap(value);
  const n = typeof v === "number" ? v : typeof v === "string" ? parseFloat(v) : NaN;
  return Number.isFinite(n) ? n : null;
}
