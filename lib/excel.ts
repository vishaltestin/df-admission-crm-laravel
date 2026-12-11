import * as XLSX from "xlsx"

export interface SpreadsheetSheetInput {
  name: string
  rows: Array<Record<string, string | number | boolean | null | undefined>>
}

/**
 * Normalizes column header keys (e.g. "Mobile Number *" -> "mobile_number" / "mobile")
 */
export function normalizeColumnKey(raw: string): string {
  const cleaned = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/\*+/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")

  if (["mobile_number", "phone", "phone_number", "contact", "mobile_no"].includes(cleaned)) {
    return "mobile"
  }
  if (["alt_mobile", "alternate_phone", "secondary_mobile"].includes(cleaned)) {
    return "alternate_mobile"
  }
  if (["email_address", "email_id", "mail"].includes(cleaned)) {
    return "email"
  }
  if (["full_name", "student_name", "applicant_name", "candidate_name"].includes(cleaned)) {
    return "name"
  }
  if (["source", "lead_source"].includes(cleaned)) {
    return "lead_source"
  }
  if (["remarks", "notes", "comment", "comments", "enquiry"].includes(cleaned)) {
    return "description"
  }
  return cleaned
}

/**
 * Parses an ArrayBuffer / Uint8Array / Buffer (.xlsx, .xls, or .csv) using SheetJS (`xlsx`).
 */
export function parseSpreadsheetBytes(bytes: ArrayBuffer | Uint8Array): {
  headers: string[]
  rows: Array<Record<string, string>>
  sheetName: string
} {
  const wb = XLSX.read(bytes, { type: "array", raw: false, cellDates: true })
  const sheetName = wb.SheetNames[0] || "Sheet1"
  const ws = wb.Sheets[sheetName]
  if (!ws) {
    return { headers: [], rows: [], sheetName }
  }

  const matrix = XLSX.utils.sheet_to_json<Array<string | number | boolean | null>>(ws, {
    header: 1,
    defval: "",
    blankrows: false,
  })

  if (matrix.length === 0) {
    return { headers: [], rows: [], sheetName }
  }

  const rawHeaders = (matrix[0] || []).map((h) => String(h ?? "").trim())
  const normalizedHeaders = rawHeaders.map((h, i) => normalizeColumnKey(h) || `col_${i + 1}`)

  const rows: Array<Record<string, string>> = []
  for (let r = 1; r < matrix.length; r++) {
    const line = matrix[r] || []
    const nonEmpty = line.some((cell) => String(cell ?? "").trim() !== "")
    if (!nonEmpty) continue

    const obj: Record<string, string> = {}
    normalizedHeaders.forEach((key, cIdx) => {
      obj[key] = String(line[cIdx] ?? "").trim()
    })
    rows.push(obj)
  }

  return { headers: normalizedHeaders, rows, sheetName }
}

/**
 * Parses raw CSV / TSV string text via SheetJS (`xlsx`).
 */
export function parseSpreadsheetText(text: string): {
  headers: string[]
  rows: Array<Record<string, string>>
} {
  const trimmed = String(text || "").trim()
  if (!trimmed) return { headers: [], rows: [] }
  const wb = XLSX.read(trimmed, { type: "string", raw: false })
  const firstSheet = wb.SheetNames[0]
  if (!firstSheet) return { headers: [], rows: [] }
  const ws = wb.Sheets[firstSheet]
  const matrix = XLSX.utils.sheet_to_json<Array<string | number | boolean | null>>(ws, {
    header: 1,
    defval: "",
    blankrows: false,
  })
  if (matrix.length === 0) return { headers: [], rows: [] }
  const normalizedHeaders = (matrix[0] || []).map(
    (h, i) => normalizeColumnKey(String(h ?? "")) || `col_${i + 1}`
  )
  const rows: Array<Record<string, string>> = []
  for (let r = 1; r < matrix.length; r++) {
    const line = matrix[r] || []
    if (!line.some((c) => String(c ?? "").trim() !== "")) continue
    const obj: Record<string, string> = {}
    normalizedHeaders.forEach((k, idx) => {
      obj[k] = String(line[idx] ?? "").trim()
    })
    rows.push(obj)
  }
  return { headers: normalizedHeaders, rows }
}

function autoFitColumns(
  rows: Array<Record<string, string | number | boolean | null | undefined>>
): XLSX.ColInfo[] {
  if (!rows.length) return []
  const keys = Object.keys(rows[0])
  return keys.map((k) => {
    let maxLen = k.length
    for (const r of rows.slice(0, 200)) {
      const len = String(r[k] ?? "").length
      if (len > maxLen) maxLen = len
    }
    return { wch: Math.min(44, Math.max(14, maxLen + 4)) }
  })
}

/**
 * Builds a multi-sheet `.xlsx` Buffer on the server.
 */
export function buildExcelBuffer(sheets: SpreadsheetSheetInput[]): Buffer {
  const wb = XLSX.utils.book_new()
  for (const sh of sheets) {
    const safeRows = sh.rows.length > 0 ? sh.rows : [{ Info: "No records" }]
    const ws = XLSX.utils.json_to_sheet(safeRows)
    ws["!cols"] = autoFitColumns(safeRows)
    XLSX.utils.book_append_sheet(wb, ws, sh.name.slice(0, 31))
  }
  const out = XLSX.write(wb, { type: "buffer", bookType: "xlsx" })
  return Buffer.from(out)
}

/**
 * Builds a single-sheet `.csv` string using SheetJS (`xlsx`).
 */
export function buildCsvString(
  rows: Array<Record<string, string | number | boolean | null | undefined>>
): string {
  const ws = XLSX.utils.json_to_sheet(rows)
  return XLSX.utils.sheet_to_csv(ws)
}

/**
 * Triggers an immediate browser `.xlsx` download on the client.
 */
export function downloadExcelClient(
  filename: string,
  sheets: SpreadsheetSheetInput[]
): void {
  const wb = XLSX.utils.book_new()
  for (const sh of sheets) {
    const safeRows = sh.rows.length > 0 ? sh.rows : [{ Info: "No records" }]
    const ws = XLSX.utils.json_to_sheet(safeRows)
    ws["!cols"] = autoFitColumns(safeRows)
    XLSX.utils.book_append_sheet(wb, ws, sh.name.slice(0, 31))
  }
  const finalName = filename.endsWith(".xlsx") ? filename : `${filename}.xlsx`
  XLSX.writeFile(wb, finalName)
}

/**
 * Single-sheet convenience wrapper around `downloadExcelClient`.
 */
export function downloadExcelWorkbook(
  filename: string,
  sheetName: string,
  rows: Array<Record<string, unknown>>
): void {
  const normalizedRows = rows.map((row) => {
    const out: Record<string, string | number | boolean | null | undefined> = {}
    for (const [k, v] of Object.entries(row)) {
      out[k] =
        v === null ||
        v === undefined ||
        typeof v === "string" ||
        typeof v === "number" ||
        typeof v === "boolean"
          ? v
          : String(v)
    }
    return out
  })
  downloadExcelClient(filename, [{ name: sheetName, rows: normalizedRows }])
}

/**
 * Triggers a browser download from a Server Action base64 file payload.
 */
export function downloadBase64FileClient(payload: {
  fileName: string
  contentType: string
  base64: string
}): void {
  const binary = atob(payload.base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  const blob = new Blob([bytes], { type: payload.contentType })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = payload.fileName
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}


