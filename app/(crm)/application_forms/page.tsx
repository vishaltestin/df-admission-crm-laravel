"use client"

import { getCrmResourceAction, mutateCrmResourceAction } from "@/app/actions/crm-resources"

import * as React from "react"
import Link from "next/link"
import { useForm, Controller } from "react-hook-form"
import { toast } from "sonner"
import { BreadcrumbBar } from "@/components/crm/breadcrumb-bar"
import { useConfirmDelete } from "@/components/ui/confirm-delete-dialog"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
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
import { FormSelect } from "@/components/ui/form-select"

interface AppFormValues {
  title: string
  description: string
  fees: string
  tax: string
  gateway: string
  form_name: string
  status: string
  default_country: string
  allowed_countries: string[]
  allowed_states: string[]
  allowed_institutes: string[]
  allowed_programs: string[]
}

function parseCountriesConfig(raw: unknown): {
  countries: string[]
  states: string[]
  default_country: string
} {
  try {
    const parsed =
      typeof raw === "string" ? JSON.parse(raw || "[]") : raw || []
    if (Array.isArray(parsed)) {
      const list = parsed.map(String).filter(Boolean)
      return {
        countries: list.length > 0 ? list : ["80"],
        states: [],
        default_country: list.includes("80") ? "80" : list[0] || "80",
      }
    }
    if (parsed && typeof parsed === "object") {
      const obj = parsed as Record<string, unknown>
      const countries = Array.isArray(obj.countries)
        ? obj.countries.map(String).filter(Boolean)
        : ["80"]
      const states = Array.isArray(obj.states)
        ? obj.states.map(String).filter(Boolean)
        : []
      const default_country = String(
        obj.default_country || (countries.includes("80") ? "80" : countries[0] || "80")
      )
      return {
        countries: countries.length > 0 ? countries : ["80"],
        states,
        default_country,
      }
    }
  } catch {
    // ignore malformed json
  }
  return { countries: ["80"], states: [], default_country: "80" }
}

function parseInstitutesConfig(raw: unknown): {
  institutes: string[]
  programs: string[]
} {
  try {
    const parsed =
      typeof raw === "string" ? JSON.parse(raw || "[]") : raw || []
    if (Array.isArray(parsed)) {
      return {
        institutes: parsed.map(String).filter(Boolean),
        programs: [],
      }
    }
    if (parsed && typeof parsed === "object") {
      const obj = parsed as Record<string, unknown>
      return {
        institutes: Array.isArray(obj.institutes)
          ? obj.institutes.map(String).filter(Boolean)
          : [],
        programs: Array.isArray(obj.programs)
          ? obj.programs.map(String).filter(Boolean)
          : [],
      }
    }
  } catch {
    // ignore malformed json
  }
  return { institutes: [], programs: [] }
}

export default function ApplicationFormsPage() {
  const { confirmDelete, DeleteDialog } = useConfirmDelete()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [forms, setForms] = React.useState<any[]>([])
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [institutes, setInstitutes] = React.useState<any[]>([])
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [programs, setPrograms] = React.useState<any[]>([])
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [countries, setCountries] = React.useState<any[]>([])
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [states, setStates] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(true)
  const [selectedIds, setSelectedIds] = React.useState<string[]>([])
  const [showModal, setShowModal] = React.useState(false)
  const [countrySearch, setCountrySearch] = React.useState("")
  const [stateSearch, setStateSearch] = React.useState("")
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [editing, setEditing] = React.useState<any>(null)

  const formMethods = useForm<AppFormValues>({
    defaultValues: {
      title: "",
      description: "",
      fees: "1000",
      tax: "18",
      gateway: "razorpay",
      form_name: "form1",
      status: "1",
      default_country: "80",
      allowed_countries: ["80"],
      allowed_states: [],
      allowed_institutes: [],
      allowed_programs: [],
    },
  })

  const { register, control, watch, setValue, reset, handleSubmit } =
    formMethods

  const watchedFees = watch("fees")
  const watchedTax = watch("tax")
  const watchedGateway = watch("gateway")
  const watchedCountries = watch("allowed_countries")
  const watchedStates = watch("allowed_states")
  const watchedInstitutes = watch("allowed_institutes")
  const watchedPrograms = watch("allowed_programs")
  const watchedDefaultCountry = watch("default_country")

  const load = React.useCallback(() => {
    getCrmResourceAction("resource=formdesk&sub=application_forms")
      .then((d) => {
        setForms(d.appForms || d.items || [])
        setInstitutes(d.institutes || [])
        setPrograms(d.programs || [])
        setCountries(d.countries || [])
        setStates(d.states || [])
      })
      .finally(() => setLoading(false))
  }, [])

  React.useEffect(() => {
    load()
  }, [load])

  const feesNum = Number(watchedFees || 0)
  const taxPct = Number(watchedTax || 0)
  const taxAmt = +((feesNum * taxPct) / 100).toFixed(2)
  const totalAmt = +(feesNum + taxAmt).toFixed(2)

  function toggleArr(arr: string[], id: string): string[] {
    return arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id]
  }

  const allChecked = forms.length > 0 && selectedIds.length === forms.length

  function toggleAll(checked: boolean) {
    setSelectedIds(checked ? forms.map((f) => String(f.id)) : [])
  }

  function toggleOne(id: string, checked: boolean) {
    setSelectedIds((prev) =>
      checked ? [...prev, id] : prev.filter((x) => x !== id)
    )
  }

  function openEditModal(f: Record<string, unknown>) {
    const cc = parseCountriesConfig(f.allowed_countries)
    const ic = parseInstitutesConfig(f.allowed_institutes)
    setEditing(f)
    setCountrySearch("")
    setStateSearch("")
    reset({
      title: String(f.title || ""),
      description: String(f.description || ""),
      fees: String(Number(f.fees ?? 0)),
      tax: String(Math.round(Number(f.tax ?? 0))),
      gateway: String(f.gateway || "razorpay"),
      form_name: String(f.form_name || "form1"),
      status:
        f.status === "inactive" || f.status === "0" || f.status === 0
          ? "0"
          : "1",
      default_country: cc.default_country || "80",
      allowed_countries: cc.countries,
      allowed_states: cc.states,
      allowed_institutes: ic.institutes,
      allowed_programs: ic.programs,
    })
    setShowModal(true)
  }

  const filteredCountries = React.useMemo(() => {
    const q = countrySearch.trim().toLowerCase()
    if (!q) return countries
    return countries.filter((c) =>
      String(c.name || "")
        .toLowerCase()
        .includes(q)
    )
  }, [countries, countrySearch])

  const availableStatesForAllowedCountries = React.useMemo(() => {
    const selectedCountrySet = new Set(watchedCountries || [])
    return states.filter((s) => selectedCountrySet.has(String(s.country_id)))
  }, [states, watchedCountries])

  const filteredStates = React.useMemo(() => {
    const q = stateSearch.trim().toLowerCase()
    if (!q) return availableStatesForAllowedCountries
    return availableStatesForAllowedCountries.filter((s) =>
      String(s.name || "")
        .toLowerCase()
        .includes(q)
    )
  }, [availableStatesForAllowedCountries, stateSearch])

  const availableProgramsForAllowedInstitutes = React.useMemo(() => {
    if (!watchedInstitutes || watchedInstitutes.length === 0) return programs
    const instSet = new Set(watchedInstitutes)
    const filtered = programs.filter(
      (p) => !p.institute_id || instSet.has(String(p.institute_id))
    )
    return filtered.length > 0 ? filtered : programs
  }, [programs, watchedInstitutes])

  const allowedCountryOptions = React.useMemo(() => {
    const set = new Set(watchedCountries || [])
    const matched = countries.filter((c) => set.has(String(c.id)))
    return matched.length > 0 ? matched : countries
  }, [countries, watchedCountries])

  async function onSubmit(values: AppFormValues) {
    if (values.allowed_countries.length === 0) {
      toast.warning("Select at least one Allowed Country")
      return
    }
    if (values.allowed_institutes.length === 0 && institutes.length > 0) {
      toast.warning("Select at least one Allowed Institute")
      return
    }

    const validStateIds = new Set(
      availableStatesForAllowedCountries.map((s) => String(s.id))
    )
    const cleanedStates = values.allowed_states.filter((sid) =>
      validStateIds.has(sid)
    )

    const countriesPayload =
      cleanedStates.length === 0 &&
      values.default_country === (values.allowed_countries[0] || "80")
        ? values.allowed_countries
        : {
            countries: values.allowed_countries,
            states: cleanedStates,
            default_country:
              values.allowed_countries.includes(values.default_country)
                ? values.default_country
                : values.allowed_countries[0] || "80",
          }

    const institutesPayload =
      values.allowed_programs.length === 0
        ? values.allowed_institutes
        : {
            institutes: values.allowed_institutes,
            programs: values.allowed_programs,
          }

    const fNum = Number(values.fees || 0)
    const tPct = Number(values.tax || 0)
    const tot = +(fNum + (fNum * tPct) / 100).toFixed(2)

    const res = await mutateCrmResourceAction({
        resource: "application_forms",
        action: editing ? "update" : "create",
        id: editing?.id,
        title: values.title,
        description: values.description,
        fees: fNum,
        tax: tPct,
        total_amount: tot,
        gateway: values.gateway,
        form_name: values.form_name,
        status: values.status,
        allowed_countries: countriesPayload,
        allowed_institutes: institutesPayload,
      })
    if (res.ok) {
      toast.success(
        editing ? "Form Updated Successfully" : "Form Created Successfully"
      )
      setShowModal(false)
      load()
    } else {
      toast.error("Failed to save application form")
    }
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
            aria-label="Select all application forms"
          />
        ),
        cell: ({ row }) => {
          const id = String(row.original.id)
          return (
            <Checkbox
              checked={selectedIds.includes(id)}
              onCheckedChange={(v) => toggleOne(id, Boolean(v))}
              aria-label={`Select ${row.original.title}`}
            />
          )
        },
      },
      {
        accessorKey: "title",
        header: "Title",
        cell: ({ row }) => {
          const f = row.original
          const cc = parseCountriesConfig(f.allowed_countries)
          const ic = parseInstitutesConfig(f.allowed_institutes)
          return (
            <div>
              <div className="font-semibold">{f.title}</div>
              {f.description ? (
                <div className="max-w-xs truncate text-[10px] text-muted-foreground">
                  {f.description}
                </div>
              ) : null}
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground">
                <span>
                  Template: <code>{f.form_name || "form1"}</code>
                </span>
                <span>•</span>
                <span>
                  Countries: <strong>{cc.countries.length}</strong>
                </span>
                {cc.states.length > 0 && (
                  <>
                    <span>•</span>
                    <span>
                      States: <strong>{cc.states.length}</strong>
                    </span>
                  </>
                )}
                <span>•</span>
                <span>
                  Institutes:{" "}
                  <strong>{ic.institutes.length || "All"}</strong>
                </span>
              </div>
            </div>
          )
        },
      },
      {
        accessorKey: "unique_code",
        header: "Unique Code",
        cell: ({ row }) => (
          <span className="font-mono font-bold text-[#405189]">
            {row.original.unique_code}
          </span>
        ),
      },
      {
        id: "fee_summary",
        header: "Fees / Total",
        accessorFn: (f) => Number(f.total_amount ?? f.fees ?? 0),
        cell: ({ row }) => {
          const fees = Number(row.original.fees ?? 0)
          const tax = Number(row.original.tax ?? 0)
          const total = Number(
            row.original.total_amount ?? fees + (fees * tax) / 100
          )
          return (
            <div>
              <div className="font-semibold text-emerald-700">
                ₹{total.toLocaleString("en-IN")}
              </div>
              <div className="text-[10px] text-muted-foreground">
                Base ₹{fees.toLocaleString("en-IN")} + {tax}% Tax
              </div>
            </div>
          )
        },
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => {
          const isActive =
            row.original.status !== "inactive" &&
            row.original.status !== "0" &&
            row.original.status !== 0
          return (
            <Badge
              className={`border-0 text-[10px] font-semibold ${
                isActive
                  ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
                  : "bg-rose-100 text-rose-700 hover:bg-rose-200"
              }`}
            >
              {isActive ? "Active" : "Deactive"}
            </Badge>
          )
        },
      },
      {
        accessorFn: (f) => Number(f.responses_count ?? 0),
        id: "responses_count",
        header: "Total Submissions",
        cell: ({ row }) => (
          <Link href={`/application_form_submissions/${row.original.id}`}>
            <Badge className="cursor-pointer bg-slate-900 font-mono text-[11px] text-white hover:bg-[#405189]">
              {row.original.responses_count ?? 0}
            </Badge>
          </Link>
        ),
      },
      {
        id: "actions",
        header: () => <div className="text-right">Actions</div>,
        enableSorting: false,
        cell: ({ row }) => {
          const f = row.original
          return (
            <div className="flex justify-end gap-1.5 whitespace-nowrap">
              <Button
                asChild
                size="xs"
                className="bg-[#299cdb] text-[11px] text-white hover:bg-[#2389c2]"
              >
                <Link href={`/application_form_submissions/${f.id}`}>
                  View Submissions
                </Link>
              </Button>
              <Button
                size="xs"
                onClick={() => openEditModal(f)}
                className="bg-[#405189] text-[11px] text-white hover:bg-[#364574]"
              >
                <i className="ri-pencil-line mr-1" /> Edit
              </Button>
              <Button
                asChild
                size="xs"
                variant="outline"
                title="Open Public Application Portal (New Student)"
                className="text-[11px]"
              >
                <Link
                  href={`/application_form_show/${f.unique_code}/0`}
                  target="_blank"
                >
                  Portal ↗
                </Link>
              </Button>
              <Button
                size="xs"
                variant="outline"
                title="Copy Public Portal Link"
                onClick={() => {
                  const url = `${window.location.origin}/application_form_show/${f.unique_code}/0`
                  navigator.clipboard.writeText(url)
                  toast.success("Public portal link copied to clipboard!")
                }}
                className="text-[11px]"
              >
                <i className="ri-links-line" />
              </Button>
              <Button
                size="xs"
                variant="destructive"
                onClick={() =>
                  confirmDelete({
                    title: "Delete Application Form?",
                    description: `Are you sure you want to delete "${f.title}" (${f.unique_code})? All ${f.responses_count ?? 0} linked submission response(s) will also be removed.`,
                    onConfirm: async () => {
                      await mutateCrmResourceAction({
                          resource: "application_forms",
                          action: "delete",
                          id: f.id,
                        })
                      toast.success("Application form deleted")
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
      <BreadcrumbBar parent="CRM" title="Applications Form" />
      <Card className="gap-0 py-0 text-xs shadow-xs">
        <DataTable
          title="Applications Form"
          columns={columns}
          data={forms}
          loading={loading}
          searchPlaceholder="Search application forms..."
          toolbarRight={
            <div className="flex items-center gap-2">
              {selectedIds.length > 0 && (
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() =>
                    confirmDelete({
                      title: `Delete ${selectedIds.length} Application Form(s)?`,
                      description: `Are you sure you want to permanently delete ${selectedIds.length} selected application form(s)?`,
                      onConfirm: async () => {
                        await mutateCrmResourceAction({
                            resource: "application_forms",
                            action: "bulk_delete",
                            ids: selectedIds,
                          })
                        toast.success(
                          `Deleted ${selectedIds.length} application form(s)`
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
                onClick={() => {
                  setEditing(null)
                  setCountrySearch("")
                  setStateSearch("")
                  reset({
                    title: "",
                    description: "",
                    fees: "1000",
                    tax: "18",
                    gateway: "razorpay",
                    form_name: "form1",
                    status: "1",
                    default_country: "80",
                    allowed_countries: ["80"],
                    allowed_states: [],
                    allowed_institutes: institutes.map((i) => String(i.id)),
                    allowed_programs: [],
                  })
                  setShowModal(true)
                }}
                className="h-8 bg-[#405189] text-xs font-semibold text-white hover:bg-[#364574]"
              >
                + Add Application Form
              </Button>
            </div>
          }
        />
      </Card>

      {/* FULL CREATE / EDIT APPLICATION FORM DIALOG */}
      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="flex max-h-[92vh] flex-col overflow-hidden p-0 text-xs sm:max-w-3xl">
          <DialogHeader className="border-b border-border px-5 py-3.5">
            <DialogTitle className="text-sm font-bold">
              {editing
                ? `Edit Application Form — ${editing.title}`
                : "Create Application Form"}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Configure form details, default &amp; allowed Countries, cascading States, Institutes &amp; Programmes, fee + tax calculation, and payment gateway.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={handleSubmit(onSubmit)}
            className="flex flex-1 flex-col overflow-hidden"
          >
            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {/* Title, Template & Status */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div className="sm:col-span-2">
                  <Label className="mb-1 block text-xs font-semibold">
                    Form Title *
                  </Label>
                  <Input
                    required
                    {...register("title", { required: true })}
                    placeholder="e.g. Admission Application Form 2026-27"
                    className="h-9 text-xs"
                  />
                </div>
                <div>
                  <Label className="mb-1 block text-xs font-semibold">
                    Form Template *
                  </Label>
                  <Controller
                    control={control}
                    name="form_name"
                    render={({ field }) => (
                      <FormSelect
                        value={field.value}
                        onValueChange={field.onChange}
                        className="h-9 w-full text-xs"
                      >
                        <option value="form1">form1 — Standard Admission</option>
                        <option value="form2">form2 — PG / Executive</option>
                        <option value="form3">form3 — International Intake</option>
                      </FormSelect>
                    )}
                  />
                </div>
                <div>
                  <Label className="mb-1 block text-xs font-semibold">
                    Status
                  </Label>
                  <Controller
                    control={control}
                    name="status"
                    render={({ field }) => (
                      <FormSelect
                        value={field.value}
                        onValueChange={field.onChange}
                        className="h-9 w-full text-xs"
                      >
                        <option value="1">Active</option>
                        <option value="0">Deactive</option>
                      </FormSelect>
                    )}
                  />
                </div>
              </div>

              <div>
                <Label className="mb-1 block text-xs font-semibold">
                  Description / Portal Instructions
                </Label>
                <Textarea
                  rows={2}
                  {...register("description")}
                  placeholder="Instructions or subtitle shown on the student application portal..."
                  className="text-xs"
                />
              </div>

              {/* LOCATION & ACADEMIC CONFIGURATION */}
              <div className="border-t border-border pt-3">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h5 className="text-xs font-bold uppercase tracking-wide text-[#405189]">
                    Location &amp; Academic Eligibility Selects
                  </h5>
                  <div className="flex items-center gap-2">
                    <Label className="text-[11px] font-semibold text-muted-foreground">
                      Default Portal Country:
                    </Label>
                    <FormSelect
                      value={watchedDefaultCountry || "80"}
                      onValueChange={(val) => {
                        setValue("default_country", val, { shouldDirty: true })
                        if (!watchedCountries.includes(val)) {
                          setValue(
                            "allowed_countries",
                            [...watchedCountries, val],
                            { shouldDirty: true }
                          )
                        }
                      }}
                      className="h-8 w-48 text-xs"
                    >
                      {allowedCountryOptions.map((c) => (
                        <option key={c.id} value={String(c.id)}>
                          {c.name}
                        </option>
                      ))}
                    </FormSelect>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {/* Allowed Countries */}
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <Label className="text-xs font-semibold">
                        Allowed Countries * ({watchedCountries.length})
                      </Label>
                      <div className="flex gap-1.5 text-[10px]">
                        <button
                          type="button"
                          onClick={() =>
                            setValue(
                              "allowed_countries",
                              countries.map((c) => String(c.id)),
                              { shouldDirty: true }
                            )
                          }
                          className="text-[#405189] hover:underline"
                        >
                          Select All ({countries.length})
                        </button>
                        <span>·</span>
                        <button
                          type="button"
                          onClick={() => {
                            setValue("allowed_countries", ["80"], {
                              shouldDirty: true,
                            })
                            setValue("default_country", "80", {
                              shouldDirty: true,
                            })
                          }}
                          className="text-muted-foreground hover:underline"
                        >
                          India Only
                        </button>
                      </div>
                    </div>
                    <Input
                      value={countrySearch}
                      onChange={(e) => setCountrySearch(e.target.value)}
                      placeholder="Search countries (e.g. India, Nepal, UAE)..."
                      className="mb-1.5 h-7 text-xs"
                    />
                    <div className="max-h-36 space-y-1.5 overflow-y-auto rounded-md border border-input p-2.5">
                      {filteredCountries.map((c) => {
                        const cid = String(c.id)
                        return (
                          <label
                            key={cid}
                            className="flex cursor-pointer items-center gap-2 text-xs"
                          >
                            <Checkbox
                              checked={watchedCountries.includes(cid)}
                              onCheckedChange={() =>
                                setValue(
                                  "allowed_countries",
                                  toggleArr(watchedCountries, cid),
                                  { shouldDirty: true }
                                )
                              }
                            />
                            <span>{c.name}</span>
                          </label>
                        )
                      })}
                    </div>
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      Selected countries populate the Country dropdown on the student portal.
                    </p>
                  </div>

                  {/* Cascading Allowed States */}
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <Label className="text-xs font-semibold">
                        Allowed States{" "}
                        <span className="font-normal text-muted-foreground">
                          (
                          {watchedStates.length === 0
                            ? `All ${availableStatesForAllowedCountries.length} States`
                            : `${watchedStates.length} Selected`}
                          )
                        </span>
                      </Label>
                      <div className="flex gap-1.5 text-[10px]">
                        <button
                          type="button"
                          onClick={() =>
                            setValue(
                              "allowed_states",
                              availableStatesForAllowedCountries.map((s) =>
                                String(s.id)
                              ),
                              { shouldDirty: true }
                            )
                          }
                          className="text-[#405189] hover:underline"
                        >
                          Select All
                        </button>
                        <span>·</span>
                        <button
                          type="button"
                          onClick={() =>
                            setValue("allowed_states", [], {
                              shouldDirty: true,
                            })
                          }
                          className="text-muted-foreground hover:underline"
                        >
                          Allow All
                        </button>
                      </div>
                    </div>
                    <Input
                      value={stateSearch}
                      onChange={(e) => setStateSearch(e.target.value)}
                      placeholder="Search states (e.g. Delhi, Maharashtra, Uttar Pradesh)..."
                      className="mb-1.5 h-7 text-xs"
                    />
                    <div className="max-h-36 space-y-1.5 overflow-y-auto rounded-md border border-input p-2.5">
                      {filteredStates.length === 0 ? (
                        <div className="py-4 text-center text-[11px] text-muted-foreground">
                          Select a country with states (e.g. India) to filter states.
                        </div>
                      ) : (
                        filteredStates.map((st) => {
                          const sid = String(st.id)
                          return (
                            <label
                              key={sid}
                              className="flex cursor-pointer items-center gap-2 text-xs"
                            >
                              <Checkbox
                                checked={watchedStates.includes(sid)}
                                onCheckedChange={() =>
                                  setValue(
                                    "allowed_states",
                                    toggleArr(watchedStates, sid),
                                    { shouldDirty: true }
                                  )
                                }
                              />
                              <span>{st.name}</span>
                            </label>
                          )
                        })
                      )}
                    </div>
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      Leave unchecked to allow all states of the selected countries, or restrict to specific states.
                    </p>
                  </div>

                  {/* Allowed Institutes */}
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <Label className="text-xs font-semibold">
                        Allowed Institutes * ({watchedInstitutes.length})
                      </Label>
                      <div className="flex gap-1.5 text-[10px]">
                        <button
                          type="button"
                          onClick={() =>
                            setValue(
                              "allowed_institutes",
                              institutes.map((i) => String(i.id)),
                              { shouldDirty: true }
                            )
                          }
                          className="text-[#405189] hover:underline"
                        >
                          Select All
                        </button>
                        <span>·</span>
                        <button
                          type="button"
                          onClick={() =>
                            setValue("allowed_institutes", [], {
                              shouldDirty: true,
                            })
                          }
                          className="text-muted-foreground hover:underline"
                        >
                          Clear
                        </button>
                      </div>
                    </div>
                    <div className="max-h-36 space-y-1.5 overflow-y-auto rounded-md border border-input p-2.5">
                      {institutes.map((inst) => {
                        const sid = String(inst.id)
                        return (
                          <label
                            key={sid}
                            className="flex cursor-pointer items-center gap-2 text-xs"
                          >
                            <Checkbox
                              checked={watchedInstitutes.includes(sid)}
                              onCheckedChange={() =>
                                setValue(
                                  "allowed_institutes",
                                  toggleArr(watchedInstitutes, sid),
                                  { shouldDirty: true }
                                )
                              }
                            />
                            <span>{inst.name}</span>
                          </label>
                        )
                      })}
                    </div>
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      Students choose from selected institutes when applying.
                    </p>
                  </div>

                  {/* Allowed Programmes */}
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <Label className="text-xs font-semibold">
                        Allowed Programmes{" "}
                        <span className="font-normal text-muted-foreground">
                          (
                          {watchedPrograms.length === 0
                            ? `All ${availableProgramsForAllowedInstitutes.length} Programmes`
                            : `${watchedPrograms.length} Selected`}
                          )
                        </span>
                      </Label>
                      <div className="flex gap-1.5 text-[10px]">
                        <button
                          type="button"
                          onClick={() =>
                            setValue(
                              "allowed_programs",
                              availableProgramsForAllowedInstitutes.map((p) =>
                                String(p.id)
                              ),
                              { shouldDirty: true }
                            )
                          }
                          className="text-[#405189] hover:underline"
                        >
                          Select All
                        </button>
                        <span>·</span>
                        <button
                          type="button"
                          onClick={() =>
                            setValue("allowed_programs", [], {
                              shouldDirty: true,
                            })
                          }
                          className="text-muted-foreground hover:underline"
                        >
                          Allow All
                        </button>
                      </div>
                    </div>
                    <div className="max-h-36 space-y-1.5 overflow-y-auto rounded-md border border-input p-2.5">
                      {availableProgramsForAllowedInstitutes.map((prog) => {
                        const pid = String(prog.id)
                        return (
                          <label
                            key={pid}
                            className="flex cursor-pointer items-center gap-2 text-xs"
                          >
                            <Checkbox
                              checked={watchedPrograms.includes(pid)}
                              onCheckedChange={() =>
                                setValue(
                                  "allowed_programs",
                                  toggleArr(watchedPrograms, pid),
                                  { shouldDirty: true }
                                )
                              }
                            />
                            <span>{prog.name}</span>
                          </label>
                        )
                      })}
                    </div>
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      Leave unchecked to allow all programmes &amp; courses, or restrict to specific programmes.
                    </p>
                  </div>
                </div>
              </div>

              {/* Fees, Tax %, Total Amount, Payment Gateway */}
              <div className="border-t border-border pt-3">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div>
                    <Label className="mb-1 block text-xs font-semibold">
                      Fees (₹)
                    </Label>
                    <Input
                      type="number"
                      min="0"
                      {...register("fees")}
                      className="h-9 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="mb-1 block text-xs font-semibold">
                      Tax (%)
                    </Label>
                    <Controller
                      control={control}
                      name="tax"
                      render={({ field }) => (
                        <FormSelect
                          value={field.value}
                          onValueChange={field.onChange}
                          className="h-9 w-full text-xs"
                        >
                          <option value="0">0%</option>
                          <option value="5">5%</option>
                          <option value="12">12%</option>
                          <option value="18">18%</option>
                        </FormSelect>
                      )}
                    />
                  </div>
                  <div>
                    <Label className="mb-1 block text-xs font-semibold">
                      Total Amount (₹)
                    </Label>
                    <Input
                      type="number"
                      readOnly
                      value={totalAmt}
                      className="h-9 bg-muted font-semibold text-emerald-700 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="mb-1 block text-xs font-semibold">
                      Payment Gateway
                    </Label>
                    <Controller
                      control={control}
                      name="gateway"
                      render={({ field }) => (
                        <FormSelect
                          value={field.value}
                          onValueChange={field.onChange}
                          className="h-9 w-full text-xs"
                        >
                          <option value="razorpay">Razorpay</option>
                          <option value="cashfree">Cashfree</option>
                          <option value="payu">PayU</option>
                          <option value="stripe">Stripe</option>
                        </FormSelect>
                      )}
                    />
                  </div>
                </div>

                <div className="mt-2.5 rounded-md bg-emerald-50 p-2.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300">
                  Fee Calculation: Base ₹{feesNum.toLocaleString("en-IN")} + Tax (
                  {taxPct}% = ₹{taxAmt.toLocaleString("en-IN")}) = Total Payable{" "}
                  <strong>₹{totalAmt.toLocaleString("en-IN")}</strong> via{" "}
                  <span className="uppercase">{watchedGateway}</span>
                </div>
              </div>
            </div>

            <DialogFooter className="border-t border-border px-5 py-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowModal(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className={
                  editing
                    ? "bg-amber-500 font-semibold text-white hover:bg-amber-600"
                    : "bg-[#0ab39c] font-semibold text-white hover:bg-[#099885]"
                }
              >
                {editing ? "Update Form" : "Save Form"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {DeleteDialog}
    </div>
  )
}
