"use client"

import { getCrmResourceAction, mutateCrmResourceAction } from "@/app/actions/crm-resources"

import * as React from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { toast } from "sonner"
import { downloadExcelWorkbook } from "@/lib/excel"
import { BreadcrumbBar } from "@/components/crm/breadcrumb-bar"
import { useConfirmDelete } from "@/components/ui/confirm-delete-dialog"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { DataTable, type ColumnDef } from "@/components/ui/data-table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

export default function WebFormSubmissionsPage() {
  const params = useParams<{ id: string }>()
  const { confirmDelete, DeleteDialog } = useConfirmDelete()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [formMeta, setFormMeta] = React.useState<any>(null)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [rows, setRows] = React.useState<any[]>([])
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [lookups, setLookups] = React.useState<any>({})
  const [loading, setLoading] = React.useState(true)
  const [selectedIds, setSelectedIds] = React.useState<string[]>([])
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [viewingRow, setViewingRow] = React.useState<any>(null)

  const load = React.useCallback(() => {
    setLoading(true)
    getCrmResourceAction(`resource=web_form_submissions&web_form_id=${params.id}`)
      .then((d) => {
        setFormMeta(d.form || null)
        setRows(d.submissions || d.items || [])
        setLookups(d.lookups || {})
      })
      .finally(() => setLoading(false))
  }, [params.id])

  React.useEffect(() => {
    load()
  }, [load])

  const allChecked = rows.length > 0 && selectedIds.length === rows.length

  function toggleAll(checked: boolean) {
    setSelectedIds(checked ? rows.map((r) => String(r.id)) : [])
  }

  function toggleOne(id: string, checked: boolean) {
    setSelectedIds((prev) =>
      checked ? [...prev, id] : prev.filter((x) => x !== id)
    )
  }

  function parsePayload(raw: unknown): Record<string, unknown> {
    try {
      const obj =
        typeof raw === "string" ? JSON.parse(raw || "{}") : raw || {}
      return obj && typeof obj === "object" && !Array.isArray(obj)
        ? (obj as Record<string, unknown>)
        : {}
    } catch {
      return {}
    }
  }

  function resolveFieldValue(key: string, val: unknown): string {
    if (val === null || val === undefined || String(val).trim() === "") {
      return "-"
    }
    const raw = String(val)
    const k = key.toLowerCase()
    const matchById = (
      list: Array<{ id: number | string; name: string }> = []
    ) => {
      const found = list.find((item) => String(item.id) === raw)
      return found ? found.name : raw
    }
    if (k === "institute" || k === "institute_id") {
      return matchById(lookups.institutes)
    }
    if (k === "programme" || k === "programme_id" || k === "program") {
      return matchById(lookups.programs)
    }
    if (k === "course" || k === "course_id") {
      return matchById(lookups.courses)
    }
    if (k === "country" || k === "country_id") {
      return matchById(lookups.countries)
    }
    if (k === "state" || k === "state_id") {
      return matchById(lookups.states)
    }
    if (k === "city" || k === "city_id") {
      return matchById(lookups.cities)
    }
    if (typeof val === "boolean") {
      return val ? "Yes" : "No"
    }
    return raw
  }

  function handleExportExcel() {
    if (rows.length === 0) {
      toast.warning("No WebForm submissions to export")
      return
    }
    const dynamicKeys = new Set<string>()
    for (const r of rows) {
      const parsed = parsePayload(r.payload_json)
      for (const key of Object.keys(parsed)) {
        if (!["name", "mobile", "email"].includes(key.toLowerCase())) {
          dynamicKeys.add(key)
        }
      }
    }

    const exportData = rows.map((r) => {
      const parsed = parsePayload(r.payload_json)
      const base: Record<string, unknown> = {
        "Submission ID": r.id,
        "Lead ID": r.lead_id || "-",
        Name: r.applicant_name || r.name || parsed.name || "-",
        Mobile: r.applicant_mobile || r.mobile || parsed.mobile || "-",
        Email: r.applicant_email || r.email || parsed.email || "-",
        "OTP Verified":
          r.otp_verified || parsed.otp_verified === true ? "Yes" : "No",
      }
      for (const dk of dynamicKeys) {
        base[dk.replace(/_/g, " ")] = resolveFieldValue(dk, parsed[dk])
      }
      base["IP Address"] = r.ip_address || "-"
      base["Submitted At"] = r.created_at
        ? new Date(r.created_at).toLocaleString("en-IN")
        : "-"
      return base
    })

    downloadExcelWorkbook(
      `webform-${formMeta?.form_id || params.id}-submissions.xlsx`,
      "WebForm Submissions",
      exportData
    )
    toast.success(`Exported ${exportData.length} WebForm submission(s) (.xlsx)`)
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const columns = React.useMemo<ColumnDef<any>[]>(
    () => [
      {
        id: "select",
        enableSorting: false,
        header: () => (
          <Checkbox
            checked={allChecked}
            onCheckedChange={(v) => toggleAll(Boolean(v))}
            aria-label="Select all webform submissions"
          />
        ),
        cell: ({ row }) => {
          const id = String(row.original.id)
          return (
            <Checkbox
              checked={selectedIds.includes(id)}
              onCheckedChange={(v) => toggleOne(id, Boolean(v))}
              aria-label={`Select submission #${id}`}
            />
          )
        },
      },
      {
        accessorKey: "id",
        header: "ID",
        cell: ({ row }) => (
          <span className="font-mono font-semibold text-muted-foreground">
            #{row.original.id}
          </span>
        ),
      },
      {
        id: "applicant",
        header: "Applicant",
        accessorFn: (r) => r.applicant_name || r.name || "-",
        cell: ({ row }) => {
          const r = row.original
          const parsed = parsePayload(r.payload_json)
          const name =
            r.applicant_name || r.name || String(parsed.name || "-")
          return (
            <div>
              {r.lead_id ? (
                <Link
                  href={`/leads/${r.lead_id}`}
                  className="font-semibold text-[#405189] hover:underline"
                >
                  {name}
                </Link>
              ) : (
                <span className="font-semibold">{name}</span>
              )}
              {r.lead_id && (
                <div className="text-[10px] text-muted-foreground">
                  Linked Lead #{r.lead_id}
                </div>
              )}
            </div>
          )
        },
      },
      {
        id: "mobile",
        header: "Mobile",
        accessorFn: (r) => r.applicant_mobile || r.mobile || "-",
        cell: ({ row }) => {
          const r = row.original
          const parsed = parsePayload(r.payload_json)
          return (
            <div className="flex items-center gap-1.5">
              <span className="font-mono">
                {r.applicant_mobile || r.mobile || parsed.mobile || "-"}
              </span>
              {(r.otp_verified || parsed.otp_verified === true) && (
                <Badge className="border-0 bg-emerald-100 px-1.5 py-0 text-[9px] text-emerald-700">
                  OTP ✓
                </Badge>
              )}
            </div>
          )
        },
      },
      {
        id: "email",
        header: "Email",
        accessorFn: (r) => r.applicant_email || r.email || "-",
        cell: ({ row }) => {
          const r = row.original
          const parsed = parsePayload(r.payload_json)
          return (
            <span>
              {r.applicant_email || r.email || String(parsed.email || "-")}
            </span>
          )
        },
      },
      {
        id: "submitted_fields",
        header: "Submitted Form Data",
        accessorFn: (r) => String(r.payload_json || ""),
        cell: ({ row }) => {
          const parsed = parsePayload(row.original.payload_json)
          const extraEntries = Object.entries(parsed).filter(
            ([k, v]) =>
              !["name", "mobile", "email", "otp_verified"].includes(
                k.toLowerCase()
              ) &&
              v !== null &&
              v !== undefined &&
              String(v).trim() !== ""
          )
          if (extraEntries.length === 0) {
            return (
              <span className="text-[11px] text-muted-foreground">
                Core lead fields
              </span>
            )
          }
          return (
            <div className="flex max-w-xs flex-wrap gap-1">
              {extraEntries.slice(0, 3).map(([k, v]) => (
                <Badge
                  key={k}
                  variant="outline"
                  className="max-w-[180px] truncate text-[10px] font-normal"
                >
                  <span className="mr-1 font-semibold capitalize">
                    {k.replace(/_/g, " ")}:
                  </span>
                  {resolveFieldValue(k, v)}
                </Badge>
              ))}
              {extraEntries.length > 3 && (
                <Badge variant="secondary" className="text-[10px]">
                  +{extraEntries.length - 3} more
                </Badge>
              )}
            </div>
          )
        },
      },
      {
        accessorFn: (r) => r.created_at || "",
        id: "created_at",
        header: "Submitted At",
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-muted-foreground">
            {row.original.created_at
              ? new Date(row.original.created_at).toLocaleString("en-IN")
              : "-"}
          </span>
        ),
      },
      {
        id: "actions",
        header: () => <div className="text-right">Action</div>,
        enableSorting: false,
        cell: ({ row }) => {
          const r = row.original
          return (
            <div className="flex justify-end gap-1.5 whitespace-nowrap">
              <Button
                size="xs"
                onClick={() => setViewingRow(r)}
                className="bg-[#405189] text-[11px] text-white hover:bg-[#364574]"
              >
                View Details
              </Button>
              {r.lead_id && (
                <Button asChild size="xs" variant="outline" className="text-[11px]">
                  <Link href={`/leads/${r.lead_id}`}>Lead ↗</Link>
                </Button>
              )}
              <Button
                size="xs"
                variant="destructive"
                onClick={() =>
                  confirmDelete({
                    title: "Delete WebForm Submission?",
                    description: `Are you sure you want to delete submission #${r.id} (${r.name || "Applicant"})?`,
                    onConfirm: async () => {
                      await mutateCrmResourceAction({
                          resource: "web_form_submissions",
                          action: "delete",
                          id: r.id,
                        })
                      toast.success("Submission deleted")
                      load()
                    },
                  })
                }
                className="text-[11px]"
              >
                <i className="ri-delete-bin-line" />
              </Button>
            </div>
          )
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [allChecked, selectedIds, load, confirmDelete, lookups]
  )

  const viewingPayload = viewingRow ? parsePayload(viewingRow.payload_json) : {}

  return (
    <div>
      <BreadcrumbBar parent="Web Forms" title="WebForm Submissions" />

      <Card className="gap-0 py-0 text-xs shadow-xs">
        <DataTable
          title={
            formMeta
              ? `WebForm Submissions — ${formMeta.title} (${formMeta.form_id})`
              : `WebForm Submissions (#${params.id})`
          }
          columns={columns}
          data={rows}
          loading={loading}
          searchPlaceholder="Search by name, mobile, email, submitted field..."
          toolbarRight={
            <div className="flex flex-wrap items-center gap-2">
              {selectedIds.length > 0 && (
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() =>
                    confirmDelete({
                      title: `Delete ${selectedIds.length} Submission(s)?`,
                      description: `Are you sure you want to permanently delete ${selectedIds.length} selected WebForm submission(s)?`,
                      onConfirm: async () => {
                        await mutateCrmResourceAction({
                            resource: "web_form_submissions",
                            action: "bulk_delete",
                            ids: selectedIds,
                          })
                        toast.success(
                          `Deleted ${selectedIds.length} submission(s)`
                        )
                        setSelectedIds([])
                        load()
                      },
                    })
                  }
                  className="h-8 text-xs"
                >
                  <i className="ri-delete-bin-2-line mr-1" /> Delete (
                  {selectedIds.length})
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                onClick={handleExportExcel}
                className="h-8 border-emerald-300 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
              >
                <i className="ri-file-excel-2-line mr-1" /> Export Excel (.xlsx)
              </Button>
              {formMeta?.form_id && (
                <Button asChild size="sm" variant="outline" className="h-8 text-xs">
                  <Link href={`/webform/${formMeta.form_id}`} target="_blank">
                    Open Public Form ↗
                  </Link>
                </Button>
              )}
              <Button asChild size="sm" variant="outline" className="h-8 text-xs">
                <Link href={`/webforms/${params.id}/edit`}>Edit Form</Link>
              </Button>
              <Button asChild size="sm" variant="outline" className="h-8 text-xs">
                <Link href="/webforms">← Back to WebForms</Link>
              </Button>
            </div>
          }
        />
      </Card>

      {/* SUBMISSION DETAIL DIALOG */}
      <Dialog
        open={Boolean(viewingRow)}
        onOpenChange={(v) => !v && setViewingRow(null)}
      >
        <DialogContent className="max-h-[88vh] overflow-y-auto text-xs sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold">
              WebForm Submission #{viewingRow?.id}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Submitted on{" "}
              {viewingRow?.created_at
                ? new Date(viewingRow.created_at).toLocaleString("en-IN")
                : "-"}
              {viewingRow?.ip_address ? ` • IP: ${viewingRow.ip_address}` : ""}
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-md border border-border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-44 text-xs">Field</TableHead>
                  <TableHead className="text-xs">Submitted Value</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {Object.entries(viewingPayload).map(([k, v]) => (
                  <TableRow key={k}>
                    <TableCell className="font-semibold capitalize text-xs">
                      {k.replace(/_/g, " ")}
                    </TableCell>
                    <TableCell className="text-xs">
                      {resolveFieldValue(k, v)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <DialogFooter className="gap-2">
            {viewingRow?.lead_id && (
              <Button
                asChild
                size="sm"
                className="bg-[#405189] text-xs text-white hover:bg-[#364574]"
              >
                <Link href={`/leads/${viewingRow.lead_id}`}>
                  Open Linked Lead #{viewingRow.lead_id}
                </Link>
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setViewingRow(null)}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {DeleteDialog}
    </div>
  )
}
