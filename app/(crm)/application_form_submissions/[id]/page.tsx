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

export default function ApplicationSubmissionsPage() {
  const params = useParams<{ id: string }>()
  const { confirmDelete, DeleteDialog } = useConfirmDelete()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [rows, setRows] = React.useState<any[]>([])
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [formMeta, setFormMeta] = React.useState<any>(null)
  const [loading, setLoading] = React.useState(true)
  const [selectedIds, setSelectedIds] = React.useState<string[]>([])

  const load = React.useCallback(() => {
    getCrmResourceAction("resource=formdesk&sub=application_forms")
      .then((d) => {
        const allForms = d.appForms || []
        const foundForm = allForms.find(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (f: any) => String(f.id) === params.id
        )
        if (foundForm) setFormMeta(foundForm)

        const all = d.submissions || []
        const filtered = all.filter(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (s: any) => String(s.lead_form_id) === params.id
        )
        setRows(filtered)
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

  function handleExportExcel() {
    if (rows.length === 0) {
      toast.warning("No submissions to export")
      return
    }
    const exportRows = rows.map((s) => ({
      "Submission ID": s.id,
      "Lead ID": s.lead_id || "-",
      "Applicant Name": s.lead_name || "-",
      Mobile: s.lead_mobile || "-",
      Email: s.lead_email || "-",
      Country: s.country_name || "-",
      State: s.state_name || "-",
      Institute: s.institute_name || "-",
      Programme: s.programme_name || "-",
      "Course / Preference": s.course_name || "-",
      Qualification: s.qualification || "-",
      "Percentage / CGPA": s.percentage || "-",
      "Fill %": `${Number(s.application_score ?? s.fill_percentage ?? 0)}%`,
      "Email Verified": Number(s.email_verified) === 1 ? "Yes" : "No",
      "OTP Verified": Number(s.otp_verified) === 1 ? "Yes" : "No",
      "Amount Paid (INR)": Number(s.payment_amount ?? 0),
      "Payment Status": s.app_payment_status || s.payment_status || "unpaid",
      "Payment Method": s.app_payment_method || "-",
      Status: s.status || "submitted",
      "Submitted At": s.created_at
        ? new Date(s.created_at).toLocaleString("en-IN")
        : "-",
    }))
    downloadExcelWorkbook(
      `application-submissions-form-${params.id}.xlsx`,
      "Submissions",
      exportRows
    )
    toast.success(`Exported ${exportRows.length} submission(s) to Excel (.xlsx)`)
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
            aria-label="Select all submissions"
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
        accessorFn: (s) => s.lead_name || "-",
        id: "lead_name",
        header: "Applicant / Student",
        cell: ({ row }) => {
          const s = row.original
          return (
            <div>
              {s.lead_id ? (
                <Link
                  href={`/leads/${s.lead_id}`}
                  className="font-semibold text-[#405189] hover:underline"
                >
                  {s.lead_name || `Lead #${s.lead_id}`}
                </Link>
              ) : (
                <span className="font-semibold">{s.lead_name || "-"}</span>
              )}
              {(s.state_name || s.country_name) && (
                <div className="text-[10px] text-muted-foreground">
                  {[s.state_name, s.country_name].filter(Boolean).join(", ")}
                </div>
              )}
            </div>
          )
        },
      },
      {
        accessorFn: (s) => s.lead_mobile || "-",
        id: "lead_mobile",
        header: "Mobile",
        cell: ({ row }) => (
          <span className="font-mono">{row.original.lead_mobile || "-"}</span>
        ),
      },
      {
        accessorFn: (s) => s.lead_email || "-",
        id: "lead_email",
        header: "Email",
      },
      {
        id: "academic_preference",
        header: "Programme / Qualification",
        accessorFn: (s) =>
          [s.institute_name, s.programme_name, s.course_name, s.qualification]
            .filter(Boolean)
            .join(" "),
        cell: ({ row }) => {
          const s = row.original
          const progLine = [s.programme_name, s.course_name]
            .filter(Boolean)
            .join(" • ")
          return (
            <div className="max-w-[220px]">
              <div className="truncate font-medium">
                {progLine || s.institute_name || "-"}
              </div>
              {(s.qualification || s.percentage) && (
                <div className="truncate text-[10px] text-muted-foreground">
                  {s.qualification || "Qualification"}
                  {s.percentage ? ` (${s.percentage})` : ""}
                </div>
              )}
            </div>
          )
        },
      },
      {
        accessorFn: (s) =>
          Number(s.application_score ?? s.fill_percentage ?? 0),
        id: "fill_percentage",
        header: "Fill %",
        cell: ({ row }) => {
          const pct = Number(
            row.original.application_score ?? row.original.fill_percentage ?? 0
          )
          return (
            <Badge className="border-0 bg-sky-100 font-semibold text-[10px] text-sky-700">
              {pct}%
            </Badge>
          )
        },
      },
      {
        id: "email_verified",
        header: "Email Verified",
        accessorFn: (s) => (Number(s.email_verified) === 1 ? "Yes" : "No"),
        cell: ({ row }) =>
          Number(row.original.email_verified) === 1 ? (
            <Badge className="border-0 bg-emerald-100 text-[10px] text-emerald-700">
              Yes
            </Badge>
          ) : (
            <span className="text-muted-foreground">No</span>
          ),
      },
      {
        id: "otp_verified",
        header: "OTP Verified",
        accessorFn: (s) => (Number(s.otp_verified) === 1 ? "Yes" : "No"),
        cell: ({ row }) =>
          Number(row.original.otp_verified) === 1 ? (
            <Badge className="border-0 bg-emerald-100 text-[10px] text-emerald-700">
              Yes
            </Badge>
          ) : (
            <span className="text-muted-foreground">No</span>
          ),
      },
      {
        id: "payment",
        header: "Payment",
        accessorFn: (s) => Number(s.payment_amount ?? 0),
        cell: ({ row }) => {
          const s = row.original
          return (
            <div>
              <div className="font-semibold">
                ₹{Number(s.payment_amount ?? 0).toLocaleString("en-IN")}
              </div>
              <div className="text-[10px] text-muted-foreground">
                {s.app_payment_method || "-"} |{" "}
                <span
                  className={
                    s.payment_status === "paid"
                      ? "font-semibold text-emerald-600 uppercase"
                      : "text-amber-600 uppercase"
                  }
                >
                  {s.app_payment_status || s.payment_status || "pending"}
                </span>
              </div>
            </div>
          )
        },
      },
      {
        accessorFn: (s) => s.status || "submitted",
        id: "status",
        header: "Status",
        cell: ({ row }) => {
          const st = String(row.original.status || "submitted")
          return (
            <Badge
              className={`border-0 text-[10px] font-semibold uppercase ${
                st === "approved"
                  ? "bg-emerald-100 text-emerald-700"
                  : st === "rejected"
                    ? "bg-rose-100 text-rose-700"
                    : st === "draft"
                      ? "bg-amber-100 text-amber-700"
                      : "bg-slate-100 text-slate-700"
              }`}
            >
              {st}
            </Badge>
          )
        },
      },
      {
        accessorFn: (s) => s.created_at || "",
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
          const s = row.original
          return (
            <div className="flex justify-end gap-1.5 whitespace-nowrap">
              <Button
                asChild
                size="xs"
                className="bg-[#405189] text-[11px] text-white hover:bg-[#364574]"
              >
                <Link href={`/application_submission/${s.id}`}>View</Link>
              </Button>
              <Button
                size="xs"
                variant="destructive"
                title="Delete Submission"
                onClick={() =>
                  confirmDelete({
                    title: "Delete Application Submission?",
                    description: `Are you sure you want to permanently delete submission #${s.id} for "${s.lead_name || "Applicant"}"?`,
                    onConfirm: async () => {
                      await mutateCrmResourceAction({
                          resource: "application_submission",
                          action: "delete",
                          id: s.id,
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
    [allChecked, selectedIds, load, confirmDelete]
  )

  return (
    <div>
      <BreadcrumbBar parent="Application Forms" title="Form Submissions" />

      <Card className="gap-0 py-0 text-xs shadow-xs">
        <DataTable
          title={
            formMeta
              ? `Submissions — ${formMeta.title} (${formMeta.unique_code})`
              : `Application Form Submissions (#${params.id})`
          }
          columns={columns}
          data={rows}
          loading={loading}
          searchPlaceholder="Search by student name, mobile, email, programme..."
          toolbarRight={
            <div className="flex flex-wrap items-center gap-2">
              {selectedIds.length > 0 && (
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() =>
                    confirmDelete({
                      title: `Delete ${selectedIds.length} Submission(s)?`,
                      description: `Are you sure you want to permanently delete ${selectedIds.length} selected application submission(s)?`,
                      onConfirm: async () => {
                        await mutateCrmResourceAction({
                            resource: "application_submission",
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
              {formMeta?.unique_code && (
                <Button asChild size="sm" variant="outline" className="h-8 text-xs">
                  <Link
                    href={`/application_form_show/${formMeta.unique_code}/0`}
                    target="_blank"
                  >
                    Open Public Portal ↗
                  </Link>
                </Button>
              )}
              <Button asChild size="sm" variant="outline" className="h-8 text-xs">
                <Link href="/application_forms">← Back to Forms</Link>
              </Button>
            </div>
          }
        />
      </Card>

      {DeleteDialog}
    </div>
  )
}
