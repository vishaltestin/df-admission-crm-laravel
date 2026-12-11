import fs from "node:fs/promises"
import path from "node:path"
import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getOptionalSessionContext } from "@/lib/session"
import { safeBigInt } from "@/lib/serialize"

const MIME_BY_EXT: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; docId: string }> }
) {
  const ctx = await getOptionalSessionContext()
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const { id, docId } = await params
  const leadId = safeBigInt(id)
  const documentId = safeBigInt(docId)
  if (!leadId || !documentId) {
    return NextResponse.json({ error: "Invalid document request" }, { status: 400 })
  }

  const doc = await prisma.lead_documents.findFirst({
    where: {
      id: documentId,
      lead_id: leadId,
      organization_id: ctx.orgId,
    },
  })
  if (!doc) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 })
  }

  const downloadMode = req.nextUrl.searchParams.get("download") === "1"
  const relPath = String(doc.file_path || "").replace(/^\/+/, "")
  const publicRoot = path.resolve(process.cwd(), "public")
  const candidatePath = path.resolve(publicRoot, relPath)

  if (candidatePath.startsWith(publicRoot)) {
    try {
      const fileBytes = await fs.readFile(candidatePath)
      const ext = String(
        doc.file_ext || path.extname(candidatePath).replace(".", "") || "pdf"
      ).toLowerCase()
      const contentType = MIME_BY_EXT[ext] || "application/octet-stream"
      const safeName = `${(doc.doc_name || "document").replace(/[^a-zA-Z0-9._-]+/g, "_")}.${ext}`
      return new NextResponse(new Uint8Array(fileBytes), {
        headers: {
          "Content-Type": contentType,
          "Content-Disposition": `${downloadMode ? "attachment" : "inline"}; filename="${safeName}"`,
          "Cache-Control": "private, max-age=60",
        },
      })
    } catch {
      // Fall through to generated preview sheet if legacy demo row has no file on disk
    }
  }

  const lead = await prisma.leads.findUnique({ where: { id: leadId } })
  const statusLabel =
    doc.status === 1 ? "VERIFIED" : doc.status === 2 ? "REJECTED" : "PENDING REVIEW"
  const statusColor =
    doc.status === 1 ? "#0ab39c" : doc.status === 2 ? "#f06548" : "#f7b84b"

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="820" height="560" viewBox="0 0 820 560">
    <rect width="820" height="560" fill="#f8fafc" />
    <rect x="32" y="32" width="756" height="496" rx="16" fill="#ffffff" stroke="#cbd5e1" stroke-width="2" />
    <rect x="32" y="32" width="756" height="78" rx="16" fill="#405189" />
    <text x="64" y="79" font-family="system-ui, sans-serif" font-size="20" font-weight="700" fill="#ffffff">DF CRM — DocVerify Record Preview</text>
    <rect x="610" y="54" width="150" height="34" rx="17" fill="${statusColor}" />
    <text x="685" y="76" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" font-weight="700" fill="#ffffff">${statusLabel}</text>
    <text x="64" y="168" font-family="system-ui, sans-serif" font-size="13" fill="#64748b">DOCUMENT TITLE</text>
    <text x="64" y="196" font-family="system-ui, sans-serif" font-size="22" font-weight="700" fill="#0f172a">${String(doc.doc_name || "Student Document").replace(/[<>&"]/g, "")}</text>
    <text x="64" y="252" font-family="system-ui, sans-serif" font-size="13" fill="#64748b">DOCUMENT TYPE</text>
    <text x="64" y="278" font-family="system-ui, sans-serif" font-size="17" font-weight="600" fill="#334155">${String(doc.doc_type || "other").toUpperCase().replace(/[<>&"]/g, "")}</text>
    <text x="410" y="252" font-family="system-ui, sans-serif" font-size="13" fill="#64748b">APPLICANT</text>
    <text x="410" y="278" font-family="system-ui, sans-serif" font-size="17" font-weight="600" fill="#334155">${String(lead?.name || `Lead #${leadId}`).replace(/[<>&"]/g, "")} (${String(lead?.mobile || "-").replace(/[<>&"]/g, "")})</text>
    <text x="64" y="338" font-family="system-ui, sans-serif" font-size="13" fill="#64748b">STORED PATH</text>
    <text x="64" y="362" font-family="monospace" font-size="14" fill="#475569">${String(doc.file_path || "-").replace(/[<>&"]/g, "")}</text>
    <rect x="64" y="408" width="692" height="84" rx="10" fill="#f1f5f9" />
    <text x="88" y="444" font-family="system-ui, sans-serif" font-size="13" font-weight="600" fill="#334155">Document Metadata Verified in DF CRM</text>
    <text x="88" y="468" font-family="system-ui, sans-serif" font-size="12" fill="#64748b">Document ID #${doc.id} • Format: ${String(doc.file_ext || "pdf").toUpperCase()} • Uploaded: ${doc.created_at ? new Date(doc.created_at).toISOString().slice(0, 10) : "-"}</text>
  </svg>`

  return new NextResponse(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Content-Disposition": `${downloadMode ? "attachment" : "inline"}; filename="doc_${doc.id}.svg"`,
    },
  })
}
