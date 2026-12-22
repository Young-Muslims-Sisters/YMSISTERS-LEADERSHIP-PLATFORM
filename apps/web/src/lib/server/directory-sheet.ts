import "server-only";
import { createSign } from "node:crypto";
import { after } from "next/server";
import { SHEET_HEADER, WIDE_COLUMNS, sheetRows } from "@/lib/directory/sheet-rows";
import { loadDirectoryForSheet } from "./directory";
import { env } from "./env";

// Keeps a Google Sheet copy of the directory, one way: the platform rewrites the
// whole sheet after every change, and the daily cron rewrites it again in case
// one was missed. The sheet is locked so only the service account can edit it.

const SHEETS = "https://sheets.googleapis.com/v4/spreadsheets";
const TITLE = "Directory";
// A normal-size grid (like a new sheet), growing only when the directory outgrows it.
const MIN_ROWS = 1000;
const MIN_COLUMNS = 26;
const NOTE = "Copied from the YM Leadership Platform after every change. Edits here are overwritten.";

type Key = { client_email: string; private_key: string };
let token: { value: string; expires: number } | undefined;

async function accessToken(key: Key): Promise<string> {
  if (token && token.expires > Date.now() + 60_000) return token.value;
  const now = Math.floor(Date.now() / 1000);
  const part = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const unsigned = `${part({ alg: "RS256", typ: "JWT" })}.${part({
    iss: key.client_email, scope: "https://www.googleapis.com/auth/spreadsheets",
    aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600,
  })}`;
  const signature = createSign("RSA-SHA256").update(unsigned).sign(key.private_key, "base64url");
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${signature}` }),
  });
  if (!response.ok) throw new Error(`Google sign-in failed (${response.status}): ${await response.text()}`);
  const data = (await response.json()) as { access_token: string; expires_in: number };
  token = { value: data.access_token, expires: Date.now() + data.expires_in * 1000 };
  return token.value;
}

async function google<T>(auth: string, url: string, body?: object): Promise<T> {
  const response = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: { authorization: `Bearer ${auth}`, ...(body && { "content-type": "application/json" }) },
    body: body && JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`Google Sheets ${response.status}: ${await response.text()}`);
  return (await response.json()) as T;
}

type Tab = { properties: { sheetId: number; title: string }; protectedRanges?: unknown[] };

// The "Directory" tab. A brand-new sheet's only tab becomes it; otherwise a new one is added,
// so tabs people make for their own views are never written over.
async function directoryTab(auth: string, sheetId: string): Promise<Tab> {
  const { sheets } = await google<{ sheets: Tab[] }>(auth, `${SHEETS}/${sheetId}?fields=sheets(properties(sheetId,title),protectedRanges(protectedRangeId))`);
  const found = sheets.find((s) => s.properties.title === TITLE) ?? (sheets.length === 1 ? sheets[0] : undefined);
  if (found) return found;
  const added = await google<{ replies: { addSheet: Tab }[] }>(auth, `${SHEETS}/${sheetId}:batchUpdate`, {
    requests: [{ addSheet: { properties: { title: TITLE, index: 0 } } }],
  });
  return added.replies[0].addSheet;
}

// Rewrites the sheet from the database. Does nothing until both settings are present.
export async function syncDirectorySheet(): Promise<{ status: "off" } | { status: "ok"; people: number }> {
  const config = env.directorySheet;
  if (!config) return { status: "off" };
  const auth = await accessToken(config.key);
  const rows = sheetRows(await loadDirectoryForSheet());

  const { properties: { sheetId }, protectedRanges } = await directoryTab(auth, config.sheetId);
  const columns = SHEET_HEADER.length;
  const requests: object[] = [
    // A full grid around the data. Old values are cleared below, so nothing stale is left.
    { updateSheetProperties: {
      properties: { sheetId, title: TITLE, gridProperties: { rowCount: Math.max(rows.length + 100, MIN_ROWS), columnCount: Math.max(columns, MIN_COLUMNS), frozenRowCount: 1 } },
      fields: "title,gridProperties.rowCount,gridProperties.columnCount,gridProperties.frozenRowCount",
    } },
    { updateCells: { range: { sheetId }, fields: "userEnteredValue" } },
    // Plain text only, so a value that looks like a formula is never run.
    { updateCells: {
      start: { sheetId, rowIndex: 0, columnIndex: 0 },
      rows: rows.map((r) => ({ values: r.map((v) => ({ userEnteredValue: { stringValue: v } })) })),
      fields: "userEnteredValue",
    } },
    { repeatCell: { range: { sheetId, startRowIndex: 0, endRowIndex: 1 }, cell: { userEnteredFormat: { textFormat: { bold: true } } }, fields: "userEnteredFormat.textFormat.bold" } },
    { setBasicFilter: { filter: { range: { sheetId, startRowIndex: 0, endRowIndex: rows.length, startColumnIndex: 0, endColumnIndex: columns } } } },
    // Short columns fit their text; long lists get a fixed width.
    ...SHEET_HEADER.map((name, index) => (WIDE_COLUMNS as readonly string[]).includes(name)
      ? { updateDimensionProperties: { range: { sheetId, dimension: "COLUMNS", startIndex: index, endIndex: index + 1 }, properties: { pixelSize: 320 }, fields: "pixelSize" } }
      : { autoResizeDimensions: { dimensions: { sheetId, dimension: "COLUMNS", startIndex: index, endIndex: index + 1 } } }),
  ];
  if (!protectedRanges?.length) {
    requests.push({ addProtectedRange: { protectedRange: { range: { sheetId }, description: NOTE, warningOnly: false } } });
  }
  await google(auth, `${SHEETS}/${config.sheetId}:batchUpdate`, { requests });
  return { status: "ok", people: rows.length - 1 };
}

// After the response is sent. A failure is logged and fixed by the next change or the daily run.
export function syncDirectorySheetLater() {
  after(() => syncDirectorySheet().catch((err) => console.error("[sheet] directory sync failed", err)));
}
