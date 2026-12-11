"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useForm, Controller } from "react-hook-form"
import { toast } from "sonner"
import {
  downloadBase64FileClient,
  downloadExcelClient,
  parseSpreadsheetBytes,
  parseSpreadsheetText,
} from "@/lib/excel"
import { getMasterDataAction } from "@/app/actions/master-data"
import {
  downloadLeadUploadSampleAction,
  uploadLeadsBatchAction,
} from "@/app/actions/lead-upload"
import { BreadcrumbBar } from "@/components/crm/breadcrumb-bar"
import { useConfirmDelete } from "@/components/ui/confirm-delete-dialog"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { FormSelect } from "@/components/ui/form-select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

interface UploadRow {
  id: string
  name: string
  mobile: string
  alternate_mobile: string
  email: string
  country: string
  state: string
  city: string
  lead_source: string
  description: string
}

interface UploadConfigValues {
  primary_key: "mobile" | "email"
  upload_action: "create" | "update"
  institute_id: string
  programme_id: string
  course_id: string
  lead_source_id: string
  lead_assign_to: string
  assign_same_owner: "no" | "yes"
}

const SAMPLE_PREVIEW_ROWS: UploadRow[] = [
  {
    id: "r-1",
    name: "Nikhil Tandon",
    mobile: "9818001122",
    alternate_mobile: "",
    email: "nikhil.tandon@gmail.com",
    country: "India",
    state: "Delhi",
    city: "New Delhi",
    lead_source: "Google Ads",
    description: "B.Tech CSE 2026 inquiry — scholarship eligibility",
  },
  {
    id: "r-2",
    name: "Meera Krishnan",
    mobile: "9818003344",
    alternate_mobile: "",
    email: "meera.k@gmail.com",
    country: "India",
    state: "Karnataka",
    city: "Bengaluru",
    lead_source: "Website Enquiry",
    description: "MBA Business Analytics 2026 — weekend batch",
  },
  {
    id: "r-3",
    name: "Rohan Chatterjee",
    mobile: "9830112244",
    alternate_mobile: "",
    email: "rohan.c@gmail.com",
    country: "India",
    state: "West Bengal",
    city: "Kolkata",
    lead_source: "Facebook Lead Ads",
    description: "BBA Honors — hostel seat availability",
  },
]

function normalizeParsedRows(rawRows: Array<Record<string, string>>): UploadRow[] {
  return rawRows.map((r, idx) => ({
    id: `row-${Date.now()}-${idx}`,
    name: r.name || "",
    mobile: r.mobile || r.phone || "",
    alternate_mobile: r.alternate_mobile || "",
    email: r.email || "",
    country: r.country || "India",
    state: r.state || "",
    city: r.city || "",
    lead_source: r.lead_source || "",
    description: r.description || "",
  }))
}

function LeadUploadInner() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { confirmDelete, DeleteDialog } = useConfirmDelete()

  const initialPk =
    searchParams.get("primary_key") === "email" ? "email" : "mobile"

  const { control, handleSubmit, watch, setValue } = useForm<UploadConfigValues>({
    defaultValues: {
      primary_key: initialPk,
      upload_action: "create",
      institute_id: "",
      programme_id: "",
      course_id: "",
      lead_source_id: "",
      lead_assign_to: "",
      assign_same_owner: "no",
    },
  })

  const primaryKey = watch("primary_key")
  const selectedInstituteId = watch("institute_id")
  const selectedProgrammeId = watch("programme_id")

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [master, setMaster] = React.useState<any>(null)
  const [loadingMaster, setLoadingMaster] = React.useState(true)
  const [fileName, setFileName] = React.useState("sample_leads_batch.xlsx")
  const [rows, setRows] = React.useState<UploadRow[]>(SAMPLE_PREVIEW_ROWS)
  const [isDragging, setIsDragging] = React.useState(false)
  const [pasteModalOpen, setPasteModalOpen] = React.useState(false)
  const [pasteText, setPasteText] = React.useState("")
  const [uploading, setUploading] = React.useState(false)

  const fileInputRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    getMasterDataAction()
      .then(setMaster)
      .finally(() => setLoadingMaster(false))
  }, [])

  // Cascading Institute -> Programme -> Course (matches df-laravel-crm upload.blade.php)
  const filteredPrograms = React.useMemo(() => {
    const all = master?.programs || []
    if (!selectedInstituteId) return all
    const matched = all.filter(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (p: any) =>
        !p.institute_id || String(p.institute_id) === String(selectedInstituteId)
    )
    return matched.length > 0 ? matched : all
  }, [master?.programs, selectedInstituteId])

  const filteredCourses = React.useMemo(() => {
    const all = master?.courses || []
    if (!selectedProgrammeId) return all
    const matched = all.filter(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (c: any) =>
        !c.program_id || String(c.program_id) === String(selectedProgrammeId)
    )
    return matched.length > 0 ? matched : all
  }, [master?.courses, selectedProgrammeId])

  // Row validation summary
  const rowDiagnostics = React.useMemo(() => {
    const seen = new Set<string>()
    let validCount = 0
    let missingKeyCount = 0
    let duplicateInSheetCount = 0

    const statuses = rows.map((r) => {
      const keyVal = (
        primaryKey === "email" ? r.email : r.mobile
      )
        .trim()
        .toLowerCase()
      if (!keyVal) {
        missingKeyCount++
        return {
          state: "missing" as const,
          label: `Missing ${primaryKey.toUpperCase()}`,
        }
      }
      if (seen.has(keyVal)) {
        duplicateInSheetCount++
        return {
          state: "duplicate" as const,
          label: "Duplicate in File",
        }
      }
      seen.add(keyVal)
      validCount++
      return {
        state: "ready" as const,
        label: "Ready",
      }
    })

    return {
      statuses,
      total: rows.length,
      validCount,
      missingKeyCount,
      duplicateInSheetCount,
    }
  }, [rows, primaryKey])

  async function processUploadedFile(file: File) {
    try {
      const buf = await file.arrayBuffer()
      const parsed = parseSpreadsheetBytes(buf)
      if (parsed.rows.length === 0) {
        toast.error("The selected file has no data rows.")
        return
      }
      setFileName(file.name)
      setRows(normalizeParsedRows(parsed.rows))
      toast.success(
        `Loaded ${parsed.rows.length} row(s) from "${file.name}" (${parsed.sheetName})`
      )
    } catch {
      toast.error("Could not parse spreadsheet. Upload a valid .xlsx, .xls, or .csv file.")
    }
  }

  function updateCell(idx: number, key: keyof UploadRow, val: string) {
    setRows((prev) =>
      prev.map((row, rIdx) => (rIdx === idx ? { ...row, [key]: val } : row))
    )
  }

  function addBlankRow() {
    setRows((prev) => [
      ...prev,
      {
        id: `row-${Date.now()}`,
        name: "",
        mobile: "",
        alternate_mobile: "",
        email: "",
        country: "India",
        state: "",
        city: "",
        lead_source: "",
        description: "",
      },
    ])
  }

  function stripRowId(row: UploadRow): Record<string, string> {
    const out: Record<string, string> = {}
    for (const [k, v] of Object.entries(row)) {
      if (k !== "id") out[k] = String(v ?? "")
    }
    return out
  }

  function handleExportPreviewExcel() {
    downloadExcelClient(`leads_preview_${primaryKey}.xlsx`, [
      {
        name: "Leads Preview",
        rows: rows.map(stripRowId),
      },
    ])
    toast.success("Downloaded current preview as Excel (.xlsx)")
  }

  const onSubmit = handleSubmit(async (config) => {
    if (rows.length === 0) {
      toast.warning("Add or upload at least one lead row before importing.")
      return
    }
    if (rowDiagnostics.validCount === 0) {
      toast.error(
        `Every row is missing the required ${config.primary_key.toUpperCase()} field.`
      )
      return
    }

    setUploading(true)
    const data = await uploadLeadsBatchAction({
      file_name: fileName,
      rows: rows.map(stripRowId),
      ...config,
    })
    setUploading(false)
    if (data.ok) {
      toast.success(
        ("summary" in data && data.summary) ||
          `Processed ${"total" in data ? data.total : 0} rows`
      )
      router.push("/leads/upload/logs")
    } else {
      toast.error(
        ("error" in data && data.error) || "Bulk upload failed"
      )
    }
  })

  async function handleDownloadSample(fmt: "xlsx" | "csv") {
    const res = await downloadLeadUploadSampleAction({
      primary_key: primaryKey,
      format: fmt,
    })
    if (res.ok && res.base64 && res.fileName && res.contentType) {
      downloadBase64FileClient({
        fileName: res.fileName,
        contentType: res.contentType,
        base64: res.base64,
      })
      toast.success(`Downloaded ${res.fileName}`)
    }
  }

  return (
    <div className="space-y-4">
      <BreadcrumbBar parent="Leads" title="Bulk Offline Upload of Leads" />

      {/* TOP CONFIGURATION & DROPZONE CARD */}
      <Card className="gap-5 p-5 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3.5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-sm font-bold">
                Bulk Lead Import (Excel .xlsx &amp; .csv)
              </h4>
              <Badge className="border-0 bg-[#405189]/10 text-[11px] text-[#405189]">
                Unique Key: {primaryKey.toUpperCase()}
              </Badge>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Upload an Excel (<code>.xlsx</code> / <code>.xls</code>) or CSV file, inspect &amp; edit rows live in the preview grid below, and import cleanly.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => handleDownloadSample("xlsx")}
              className="bg-[#0ab39c] text-xs font-semibold text-white hover:bg-[#099885]"
            >
              <i className="ri-file-excel-2-line mr-1" /> Sample Excel (.xlsx)
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => handleDownloadSample("csv")}
              className="border-[#299cdb]/40 text-xs font-semibold text-[#299cdb] hover:bg-[#299cdb]/10"
            >
              <i className="ri-download-2-line mr-1" /> Sample CSV
            </Button>
            <Button asChild size="sm" variant="outline" className="text-xs">
              <Link href="/leads/upload/logs">
                <i className="ri-file-list-3-line mr-1" /> View Upload Logs
              </Link>
            </Button>
          </div>
        </div>

        {/* DF-LARAVEL-CRM UPLOAD GUIDELINES STRIP */}
        <div className="rounded-lg border border-[#299cdb]/25 bg-[#299cdb]/5 p-3 text-xs">
          <div className="mb-1.5 flex items-center gap-1.5 font-semibold text-[#299cdb]">
            <i className="ri-information-line text-sm" />
            Spreadsheet Import Guidelines
          </div>
          <div className="grid grid-cols-1 gap-1 text-[11px] text-muted-foreground sm:grid-cols-2 lg:grid-cols-4">
            <div>
              1. Supports <strong>.xlsx, .xls, and .csv</strong> with mandatory header row.
            </div>
            <div>
              2. Required column:{" "}
              <strong className="text-foreground">
                {primaryKey.toUpperCase()}
              </strong>{" "}
              (no blank rows).
            </div>
            <div>
              3. Country / State / City &amp; Lead Source auto-match master records.
            </div>
            <div>
              4. Repeat {primaryKey} inquiries automatically increment{" "}
              <strong className="text-[#0ab39c]">Lead Weight (+1)</strong>.
            </div>
          </div>
        </div>

        {/* UPLOAD CONFIGURATION FORM (REACT HOOK FORM) */}
        <form onSubmit={onSubmit} className="space-y-5 text-xs">
          {loadingMaster ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} className="h-9 w-full" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <Label className="mb-1 block text-xs font-semibold">
                  Deduplicate By (Primary Key) *
                </Label>
                <Controller
                  control={control}
                  name="primary_key"
                  render={({ field }) => (
                    <FormSelect
                      value={field.value}
                      onValueChange={(v) =>
                        field.onChange(v as "mobile" | "email")
                      }
                      className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                    >
                      <option value="mobile">Mobile (Unique)</option>
                      <option value="email">Email (Unique)</option>
                    </FormSelect>
                  )}
                />
              </div>

              <div>
                <Label className="mb-1 block text-xs font-semibold">
                  Upload Type *
                </Label>
                <Controller
                  control={control}
                  name="upload_action"
                  render={({ field }) => (
                    <FormSelect
                      value={field.value}
                      onValueChange={(v) =>
                        field.onChange(v as "create" | "update")
                      }
                      className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                    >
                      <option value="create">
                        Create New Leads (Skip &amp; +1 Weight on Dupes)
                      </option>
                      <option value="update">
                        Update Existing Leads (+1 Weight)
                      </option>
                    </FormSelect>
                  )}
                />
              </div>

              <div>
                <Label className="mb-1 block text-xs font-semibold">
                  Institute / Applying For
                </Label>
                <Controller
                  control={control}
                  name="institute_id"
                  render={({ field }) => (
                    <FormSelect
                      value={field.value}
                      onValueChange={(v) => {
                        field.onChange(v)
                        setValue("programme_id", "")
                        setValue("course_id", "")
                      }}
                      className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                    >
                      <option value="">Select Institute</option>
                      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                      {master?.institutes?.map((i: any) => (
                        <option key={i.id} value={String(i.id)}>
                          {i.name}
                        </option>
                      ))}
                    </FormSelect>
                  )}
                />
              </div>

              <div>
                <Label className="mb-1 block text-xs font-semibold">
                  Programme
                </Label>
                <Controller
                  control={control}
                  name="programme_id"
                  render={({ field }) => (
                    <FormSelect
                      value={field.value}
                      onValueChange={(v) => {
                        field.onChange(v)
                        setValue("course_id", "")
                      }}
                      className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                    >
                      <option value="">Select Programme</option>
                      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                      {filteredPrograms.map((p: any) => (
                        <option key={p.id} value={String(p.id)}>
                          {p.name}
                        </option>
                      ))}
                    </FormSelect>
                  )}
                />
              </div>

              <div>
                <Label className="mb-1 block text-xs font-semibold">
                  Course / Specialization
                </Label>
                <Controller
                  control={control}
                  name="course_id"
                  render={({ field }) => (
                    <FormSelect
                      value={field.value}
                      onValueChange={field.onChange}
                      className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                    >
                      <option value="">Select Course</option>
                      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                      {filteredCourses.map((c: any) => (
                        <option key={c.id} value={String(c.id)}>
                          {c.name}
                        </option>
                      ))}
                    </FormSelect>
                  )}
                />
              </div>

              <div>
                <Label className="mb-1 block text-xs font-semibold">
                  Default Lead Source
                </Label>
                <Controller
                  control={control}
                  name="lead_source_id"
                  render={({ field }) => (
                    <FormSelect
                      value={field.value}
                      onValueChange={field.onChange}
                      className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                    >
                      <option value="">Select Source (or from sheet)</option>
                      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                      {master?.sources?.map((s: any) => (
                        <option key={s.id} value={String(s.id)}>
                          {s.name}
                        </option>
                      ))}
                    </FormSelect>
                  )}
                />
              </div>

              <div>
                <Label className="mb-1 block text-xs font-semibold">
                  Assign Counsellor
                </Label>
                <Controller
                  control={control}
                  name="lead_assign_to"
                  render={({ field }) => (
                    <FormSelect
                      value={field.value}
                      onValueChange={field.onChange}
                      className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                    >
                      <option value="">Unassigned / Auto-Distribute</option>
                      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                      {master?.users?.map((u: any) => (
                        <option key={u.id} value={String(u.id)}>
                          {u.first_name} {u.last_name}
                        </option>
                      ))}
                    </FormSelect>
                  )}
                />
              </div>

              <div>
                <Label className="mb-1 block text-xs font-semibold">
                  Assign Same Owner to Application
                </Label>
                <Controller
                  control={control}
                  name="assign_same_owner"
                  render={({ field }) => (
                    <FormSelect
                      value={field.value}
                      onValueChange={(v) => field.onChange(v as "no" | "yes")}
                      className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                    >
                      <option value="no">No</option>
                      <option value="yes">Yes</option>
                    </FormSelect>
                  )}
                />
              </div>
            </div>
          )}

          {/* MODERN EXCEL / CSV FILE DROPZONE */}
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setIsDragging(true)
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault()
              setIsDragging(false)
              const f = e.dataTransfer.files?.[0]
              if (f) processUploadedFile(f)
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-6 text-center transition-colors ${
              isDragging
                ? "border-[#0ab39c] bg-[#0ab39c]/5"
                : "border-border bg-muted/20 hover:border-[#405189]/50 hover:bg-muted/40"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) processUploadedFile(f)
                e.target.value = ""
              }}
            />
            <div className="mb-2 flex size-11 items-center justify-center rounded-full bg-[#405189]/10 text-xl text-[#405189]">
              <i className="ri-file-excel-2-line" />
            </div>
            <div className="text-xs font-semibold">
              Drop your <code>.xlsx</code>, <code>.xls</code>, or <code>.csv</code> file here, or{" "}
              <span className="text-[#405189] underline">browse from computer</span>
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Active sheet: <strong className="text-foreground">{fileName}</strong> • Parsed instantly in browser using SheetJS (<code>xlsx</code>)
            </p>
          </div>

          {/* ==================== POLISHED DATA PREVIEW & LIVE VALIDATION TABLE ==================== */}
          <div className="space-y-3 rounded-xl border border-border bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h5 className="text-xs font-bold uppercase tracking-wide text-[#405189]">
                  <i className="ri-table-2 mr-1" />
                  Live Spreadsheet Data Preview &amp; Row Validator
                </h5>
                <p className="text-[11px] text-muted-foreground">
                  Review, edit, add, or remove rows directly before starting the import.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={addBlankRow}
                  className="text-[11px]"
                >
                  <i className="ri-add-line mr-0.5" /> Add Row
                </Button>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => {
                    setPasteText("")
                    setPasteModalOpen(true)
                  }}
                  className="text-[11px]"
                >
                  <i className="ri-clipboard-line mr-0.5" /> Paste CSV / Excel
                </Button>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => {
                    setFileName("sample_leads_batch.xlsx")
                    setRows(SAMPLE_PREVIEW_ROWS)
                    toast.success("Sample rows restored")
                  }}
                  className="text-[11px]"
                >
                  <i className="ri-refresh-line mr-0.5" /> Load Sample Data
                </Button>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={handleExportPreviewExcel}
                  className="text-[11px] text-[#0ab39c]"
                >
                  <i className="ri-file-excel-line mr-0.5" /> Export Preview (.xlsx)
                </Button>
                {rows.length > 0 && (
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() =>
                      confirmDelete({
                        title: "Clear All Preview Rows?",
                        description: `Are you sure you want to remove all ${rows.length} row(s) from the current upload preview?`,
                        onConfirm: () => setRows([]),
                      })
                    }
                    className="border-rose-200 text-[11px] text-rose-600 hover:bg-rose-50"
                  >
                    <i className="ri-delete-bin-line mr-0.5" /> Clear All
                  </Button>
                )}
              </div>
            </div>

            {/* 4 VALIDATION KPI SUMMARY CARDS */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-lg border border-border bg-muted/30 px-3 py-2">
                <div className="text-[10px] font-medium uppercase text-muted-foreground">
                  Total Rows
                </div>
                <div className="text-base font-bold">{rowDiagnostics.total}</div>
              </div>
              <div className="rounded-lg border border-emerald-200/70 bg-emerald-500/5 px-3 py-2">
                <div className="text-[10px] font-medium uppercase text-emerald-700">
                  Valid &amp; Ready
                </div>
                <div className="text-base font-bold text-emerald-700">
                  {rowDiagnostics.validCount}
                </div>
              </div>
              <div className="rounded-lg border border-amber-200/70 bg-amber-500/5 px-3 py-2">
                <div className="text-[10px] font-medium uppercase text-amber-700">
                  Duplicate in Sheet
                </div>
                <div className="text-base font-bold text-amber-700">
                  {rowDiagnostics.duplicateInSheetCount}
                </div>
              </div>
              <div className="rounded-lg border border-rose-200/70 bg-rose-500/5 px-3 py-2">
                <div className="text-[10px] font-medium uppercase text-rose-700">
                  Missing {primaryKey.toUpperCase()}
                </div>
                <div className="text-base font-bold text-rose-700">
                  {rowDiagnostics.missingKeyCount}
                </div>
              </div>
            </div>

            {/* INTERACTIVE SPREADSHEET TABLE */}
            <div className="max-h-[380px] overflow-auto rounded-lg border border-border">
              <Table className="text-xs">
                <TableHeader className="sticky top-0 z-10 bg-muted/85 backdrop-blur">
                  <TableRow>
                    <TableHead className="w-10 text-center">#</TableHead>
                    <TableHead className="w-32">Status</TableHead>
                    <TableHead className="min-w-[155px]">Student Name *</TableHead>
                    <TableHead className="min-w-[135px]">
                      Mobile {primaryKey === "mobile" ? "*" : ""}
                    </TableHead>
                    <TableHead className="min-w-[180px]">
                      Email {primaryKey === "email" ? "*" : ""}
                    </TableHead>
                    <TableHead className="min-w-[120px]">State</TableHead>
                    <TableHead className="min-w-[120px]">City</TableHead>
                    <TableHead className="min-w-[130px]">Lead Source</TableHead>
                    <TableHead className="min-w-[190px]">
                      Enquiry / Description
                    </TableHead>
                    <TableHead className="w-12 text-right">Remove</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={10}
                        className="py-10 text-center text-muted-foreground"
                      >
                        No rows in preview. Drop an <code>.xlsx</code> / <code>.csv</code> file above or click <strong>+ Add Row</strong>.
                      </TableCell>
                    </TableRow>
                  ) : (
                    rows.map((r, idx) => {
                      const diag = rowDiagnostics.statuses[idx]
                      return (
                        <TableRow
                          key={r.id}
                          className={
                            diag?.state === "missing"
                              ? "bg-rose-500/5"
                              : diag?.state === "duplicate"
                                ? "bg-amber-500/5"
                                : ""
                          }
                        >
                          <TableCell className="text-center font-mono text-[11px] text-muted-foreground">
                            {idx + 1}
                          </TableCell>
                          <TableCell>
                            <Badge
                              className={`border-0 text-[10px] ${
                                diag?.state === "ready"
                                  ? "bg-emerald-500/15 text-emerald-700"
                                  : diag?.state === "duplicate"
                                    ? "bg-amber-500/15 text-amber-700"
                                    : "bg-rose-500/15 text-rose-700"
                              }`}
                            >
                              {diag?.label || "Ready"}
                            </Badge>
                          </TableCell>
                          <TableCell className="p-1.5">
                            <Input
                              value={r.name}
                              onChange={(e) =>
                                updateCell(idx, "name", e.target.value)
                              }
                              placeholder="Full name"
                              className="h-8 text-xs"
                            />
                          </TableCell>
                          <TableCell className="p-1.5">
                            <Input
                              value={r.mobile}
                              onChange={(e) =>
                                updateCell(idx, "mobile", e.target.value)
                              }
                              placeholder="98XXXXXXXX"
                              className={`h-8 font-mono text-xs ${
                                primaryKey === "mobile" && !r.mobile.trim()
                                  ? "border-rose-400"
                                  : ""
                              }`}
                            />
                          </TableCell>
                          <TableCell className="p-1.5">
                            <Input
                              value={r.email}
                              onChange={(e) =>
                                updateCell(idx, "email", e.target.value)
                              }
                              placeholder="student@email.com"
                              className={`h-8 text-xs ${
                                primaryKey === "email" && !r.email.trim()
                                  ? "border-rose-400"
                                  : ""
                              }`}
                            />
                          </TableCell>
                          <TableCell className="p-1.5">
                            <Input
                              value={r.state}
                              onChange={(e) =>
                                updateCell(idx, "state", e.target.value)
                              }
                              placeholder="State"
                              className="h-8 text-xs"
                            />
                          </TableCell>
                          <TableCell className="p-1.5">
                            <Input
                              value={r.city}
                              onChange={(e) =>
                                updateCell(idx, "city", e.target.value)
                              }
                              placeholder="City"
                              className="h-8 text-xs"
                            />
                          </TableCell>
                          <TableCell className="p-1.5">
                            <Input
                              value={r.lead_source}
                              onChange={(e) =>
                                updateCell(idx, "lead_source", e.target.value)
                              }
                              placeholder="Source"
                              className="h-8 text-xs"
                            />
                          </TableCell>
                          <TableCell className="p-1.5">
                            <Input
                              value={r.description}
                              onChange={(e) =>
                                updateCell(idx, "description", e.target.value)
                              }
                              placeholder="Course / remarks"
                              className="h-8 text-xs"
                            />
                          </TableCell>
                          <TableCell className="p-1.5 text-right">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              title="Remove row"
                              onClick={() =>
                                confirmDelete({
                                  title: `Remove Row #${idx + 1}?`,
                                  description: `Remove "${r.name || r.mobile || `Row #${idx + 1}`}" from the upload preview?`,
                                  onConfirm: () =>
                                    setRows((prev) =>
                                      prev.filter((_, i) => i !== idx)
                                    ),
                                })
                              }
                              className="text-rose-500 hover:text-rose-600"
                            >
                              <i className="ri-delete-bin-line" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      )
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
            <span className="text-[11px] text-muted-foreground">
              Ready to import <strong>{rowDiagnostics.validCount}</strong> valid row(s) using{" "}
              <strong className="uppercase">{primaryKey}</strong> deduplication.
            </span>
            <div className="flex items-center gap-2">
              <Button asChild variant="outline">
                <Link href="/leads">Cancel</Link>
              </Button>
              <Button
                type="submit"
                disabled={uploading || rows.length === 0}
                className="bg-[#0ab39c] font-semibold text-white hover:bg-[#099885]"
              >
                <i className="ri-upload-cloud-2-line mr-1" />
                {uploading
                  ? "Importing Leads..."
                  : `Upload ${rowDiagnostics.validCount} Lead(s)`}
              </Button>
            </div>
          </div>
        </form>
      </Card>

      {/* PASTE CSV / EXCEL ROWS MODAL */}
      <Dialog open={pasteModalOpen} onOpenChange={setPasteModalOpen}>
        <DialogContent className="sm:max-w-xl text-xs">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold">
              Paste Spreadsheet / CSV Rows
            </DialogTitle>
            <DialogDescription className="text-xs">
              Paste cells copied directly from Excel / Google Sheets (TSV) or CSV text including the header row (e.g. <code>name,mobile,email,state,city,description</code>).
            </DialogDescription>
          </DialogHeader>
          <Textarea
            rows={8}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder={
              "name,mobile,email,state,city,description\nAditi Rao,9811223344,aditi@example.com,Delhi,New Delhi,MBA Finance inquiry"
            }
            className="font-mono text-xs"
          />
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPasteModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => {
                const parsed = parseSpreadsheetText(pasteText)
                if (parsed.rows.length === 0) {
                  toast.error("Please include a header row and at least 1 data row.")
                  return
                }
                setFileName("pasted_rows.xlsx")
                setRows(normalizeParsedRows(parsed.rows))
                setPasteModalOpen(false)
                toast.success(`Loaded ${parsed.rows.length} row(s) into preview`)
              }}
              className="bg-[#405189] text-white hover:bg-[#364574]"
            >
              Load Into Preview Table
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {DeleteDialog}
    </div>
  )
}

export default function LeadUploadPage() {
  return (
    <React.Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-6 w-56" />
          <Card className="gap-4 p-5">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-56 w-full" />
          </Card>
        </div>
      }
    >
      <LeadUploadInner />
    </React.Suspense>
  )
}
