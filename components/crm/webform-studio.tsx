"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useForm, useFieldArray, Controller } from "react-hook-form"
import { toast } from "sonner"
import { BreadcrumbBar } from "@/components/crm/breadcrumb-bar"
import { useConfirmDelete } from "@/components/ui/confirm-delete-dialog"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Checkbox } from "@/components/ui/checkbox"
import { FormSelect } from "@/components/ui/form-select"
import {
  getCrmResourceAction,
  mutateCrmResourceAction,
} from "@/app/actions/crm-resources"

const ALLOWED_TYPES = [
  "text",
  "textarea",
  "email",
  "email_otp",
  "number",
  "mobile",
  "mobile_otp",
  "date",
  "time",
  "datetime-local",
  "select",
  "radio",
  "checkbox",
  "country",
  "state",
  "city",
  "institute",
  "programme",
  "course",
  "captcha",
  "terms",
]

type WebFormAttr = {
  name: string
  placeholder: string
  type: string
  is_required: boolean
  is_hidden: boolean
  sort_order: number
  options: string
  default_value: string
}

interface WebFormStudioValues {
  title: string
  description: string
  submit_button_label: string
  submit_success_action: "message" | "redirect"
  success_message: string
  redirect_url: string
  create_lead: boolean
  background_color: string
  form_background_color: string
  form_title_color: string
  form_submit_button_color: string
  attribute_label_color: string
  lead_source_id: string
  lead_campaign_id: string
  pipeline_id: string
  type_id: string
  application_form_id: string
  attributes: WebFormAttr[]
}

const DEFAULT_THANK_YOU =
  "Thanks for your time. Our team will contact you soon."

const DEFAULT_ATTRS: WebFormAttr[] = [
  {
    name: "name",
    placeholder: "Enter name",
    type: "text",
    is_required: true,
    is_hidden: false,
    sort_order: 0,
    options: "",
    default_value: "",
  },
  {
    name: "email",
    placeholder: "Enter email",
    type: "email",
    is_required: true,
    is_hidden: false,
    sort_order: 1,
    options: "",
    default_value: "",
  },
  {
    name: "mobile",
    placeholder: "Enter mobile",
    type: "mobile_otp",
    is_required: true,
    is_hidden: false,
    sort_order: 2,
    options: "",
    default_value: "",
  },
]

function looksLikeUrl(val: string | null | undefined): boolean {
  const s = String(val || "").trim()
  return (
    s.startsWith("http://") ||
    s.startsWith("https://") ||
    s.startsWith("/")
  )
}

export function WebFormStudio({ editId }: { editId?: string }) {
  const router = useRouter()
  const { confirmDelete, DeleteDialog } = useConfirmDelete()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [meta, setMeta] = React.useState<any>({
    leadSources: [],
    campaigns: [],
    pipelines: [],
    leadTypes: [],
    appForms: [],
  })

  const formMethods = useForm<WebFormStudioValues>({
    defaultValues: {
      title: "",
      description: "",
      submit_button_label: "Submit",
      submit_success_action: "message",
      success_message: DEFAULT_THANK_YOU,
      redirect_url: "",
      create_lead: true,
      background_color: "#f7f8f9",
      form_background_color: "#ffffff",
      form_title_color: "#263238",
      form_submit_button_color: "#0e90d9",
      attribute_label_color: "#546e7a",
      lead_source_id: "",
      lead_campaign_id: "",
      pipeline_id: "",
      type_id: "",
      application_form_id: "",
      attributes: DEFAULT_ATTRS,
    },
  })

  const { register, control, watch, setValue, reset, handleSubmit } =
    formMethods

  const { fields, append, remove, swap } = useFieldArray({
    control,
    name: "attributes",
  })

  const watched = watch()

  React.useEffect(() => {
    getCrmResourceAction({ resource: "formdesk", sub: "web_forms" }).then(
      (d) => {
        setMeta({
          leadSources: d.leadSources || [],
          campaigns: d.campaigns || [],
          pipelines: d.pipelines || [],
          leadTypes: d.leadTypes || [],
          appForms: d.appForms || [],
        })
        if (editId) {
          const found = (d.webforms || d.items || []).find(
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (wf: any) => String(wf.id) === String(editId)
          )
          if (found) {
            const action: "message" | "redirect" =
              found.submit_success_action === "redirect"
                ? "redirect"
                : "message"
            const rawContent = String(found.submit_success_content || "")

            const attrsList: WebFormAttr[] =
              Array.isArray(found.attributes) && found.attributes.length > 0
                ? // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  found.attributes.map((a: any, idx: number) => ({
                    name: a.name || "",
                    placeholder: a.placeholder || "",
                    type: a.type || "text",
                    is_required: Boolean(a.is_required),
                    is_hidden: Boolean(a.is_hidden),
                    sort_order: Number(a.sort_order ?? idx),
                    options: a.options || "",
                    default_value: a.default_value || "",
                  }))
                : DEFAULT_ATTRS

            reset({
              title: found.title || "",
              description: found.description || "",
              submit_button_label: found.submit_button_label || "Submit",
              submit_success_action: action,
              success_message:
                action === "message"
                  ? rawContent || DEFAULT_THANK_YOU
                  : DEFAULT_THANK_YOU,
              redirect_url:
                action === "redirect" && looksLikeUrl(rawContent)
                  ? rawContent
                  : "",
              create_lead: found.create_lead !== false,
              background_color: found.background_color || "#f7f8f9",
              form_background_color: found.form_background_color || "#ffffff",
              form_title_color: found.form_title_color || "#263238",
              form_submit_button_color:
                found.form_submit_button_color || "#0e90d9",
              attribute_label_color: found.attribute_label_color || "#546e7a",
              lead_source_id: found.lead_source_id
                ? String(found.lead_source_id)
                : "",
              lead_campaign_id: found.lead_campaign_id
                ? String(found.lead_campaign_id)
                : "",
              pipeline_id: found.pipeline_id ? String(found.pipeline_id) : "",
              type_id: found.type_id ? String(found.type_id) : "",
              application_form_id: found.application_form_id
                ? String(found.application_form_id)
                : "",
              attributes: attrsList,
            })
          }
        }
      }
    )
  }, [editId, reset])

  function moveAttr(idx: number, dir: -1 | 1) {
    const target = idx + dir
    if (target < 0 || target >= fields.length) return
    swap(idx, target)
  }

  function removeAttr(idx: number) {
    const lower = watched.attributes?.[idx]?.name?.toLowerCase() || ""
    if (["name", "email", "mobile"].includes(lower)) {
      toast.warning("Name, Email and Mobile are mandatory lead fields.")
      return
    }
    remove(idx)
  }

  async function onSubmit(values: WebFormStudioValues) {
    let resolvedSuccessContent = values.success_message.trim()
    if (values.submit_success_action === "redirect") {
      const targetUrl = values.redirect_url.trim()
      if (!looksLikeUrl(targetUrl)) {
        toast.error(
          "Please enter a valid Redirect Destination URL starting with https:// or http://"
        )
        return
      }
      resolvedSuccessContent = targetUrl
    } else if (!resolvedSuccessContent) {
      resolvedSuccessContent = DEFAULT_THANK_YOU
    }

    const normalizedAttrs = (values.attributes || []).map((a, idx) => ({
      ...a,
      sort_order: idx,
    }))

    const res = await mutateCrmResourceAction({
      resource: "web_forms",
      action: editId ? "update" : "create",
      id: editId,
      title: values.title,
      description: values.description,
      submit_button_label: values.submit_button_label,
      submit_success_action: values.submit_success_action,
      submit_success_content: resolvedSuccessContent,
      create_lead: values.create_lead,
      background_color: values.background_color,
      form_background_color: values.form_background_color,
      form_title_color: values.form_title_color,
      form_submit_button_color: values.form_submit_button_color,
      attribute_label_color: values.attribute_label_color,
      lead_source_id: values.lead_source_id,
      lead_campaign_id: values.lead_campaign_id,
      pipeline_id: values.pipeline_id,
      type_id: values.type_id,
      application_form_id: values.application_form_id,
      attributes: normalizedAttrs,
    })
    if (res.ok) {
      toast.success(editId ? "WebForm updated!" : "WebForm created!")
      router.push("/webforms")
    } else {
      toast.error("Failed to save WebForm")
    }
  }

  return (
    <div>
      <BreadcrumbBar
        parent="Web Forms"
        title={editId ? "Edit Web Form" : "Create Web Form"}
      />

      <div className="grid grid-cols-1 gap-5 text-xs lg:grid-cols-12">
        <Card className="p-5 shadow-xs lg:col-span-8">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
              <h4 className="text-sm font-bold">
                {editId ? "Edit Webform" : "Create Webform"}
              </h4>
              <div className="flex items-center gap-2">
                {editId && (
                  <Button
                    asChild
                    size="xs"
                    className="bg-[#0ab39c] text-white hover:bg-[#099885]"
                  >
                    <Link href={`/webforms/${editId}/submissions`}>
                      <i className="ri-inbox-archive-line mr-1" /> View
                      Submissions
                    </Link>
                  </Button>
                )}
                <Button asChild size="xs" variant="outline">
                  <Link href="/webforms">← Back to WebForms</Link>
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label className="mb-1 block text-xs">Title *</Label>
                <Input
                  required
                  {...register("title", { required: true })}
                  placeholder="Admission 2026-27"
                  className="h-9 text-xs"
                />
              </div>
              <div>
                <Label className="mb-1 block text-xs">
                  Submit Button Label *
                </Label>
                <Input
                  required
                  {...register("submit_button_label", { required: true })}
                  placeholder="Submit Enquiry"
                  className="h-9 text-xs"
                />
              </div>
            </div>

            <div>
              <Label className="mb-1 block text-xs">Description</Label>
              <Textarea
                rows={2}
                {...register("description")}
                placeholder="Optional short description shown beneath the form title..."
                className="text-xs"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label className="mb-1 block text-xs">
                  Submit Success Action *
                </Label>
                <Controller
                  control={control}
                  name="submit_success_action"
                  render={({ field }) => (
                    <FormSelect
                      value={field.value}
                      onValueChange={(val) =>
                        field.onChange(val === "redirect" ? "redirect" : "message")
                      }
                      className="h-9 w-full text-xs"
                    >
                      <option value="message">Display custom message</option>
                      <option value="redirect">Redirect To Url</option>
                    </FormSelect>
                  )}
                />
              </div>

              {watched.submit_success_action === "redirect" ? (
                <div>
                  <Label className="mb-1 block text-xs font-semibold text-[#405189]">
                    Redirect Destination URL *
                  </Label>
                  <Input
                    key="redirect-url-input"
                    required
                    type="url"
                    {...register("redirect_url", { required: true })}
                    placeholder="https://yourinstitute.edu.in/thank-you"
                    className="h-9 font-mono text-xs"
                  />
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    Example: <code>https://yourinstitute.edu.in/admissions/thank-you</code>
                  </p>
                </div>
              ) : (
                <div>
                  <Label className="mb-1 block text-xs">
                    Thank You Message to Display *
                  </Label>
                  <Input
                    key="thank-you-message-input"
                    required
                    {...register("success_message", { required: true })}
                    placeholder="Thanks for your time. Our team will contact you soon."
                    className="h-9 text-xs"
                  />
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    Shown inside the embedded form card immediately after submission.
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Controller
                control={control}
                name="create_lead"
                render={({ field }) => (
                  <Switch
                    id="wf-create-lead"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                )}
              />
              <Label htmlFor="wf-create-lead" className="cursor-pointer text-xs">
                Create Lead Automatically on Submission (and increment Lead Weight on repeat inquiries)
              </Label>
            </div>

            {/* Customize Webform Colors */}
            <div className="border-t border-border pt-3">
              <h5 className="mb-2 text-xs font-bold text-[#405189]">
                Customize Webform Colors
              </h5>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {(
                  [
                    { key: "background_color", label: "Background Color" },
                    { key: "form_background_color", label: "Form Bg Color" },
                    { key: "form_title_color", label: "Form Title Color" },
                    { key: "form_submit_button_color", label: "Button Color" },
                    { key: "attribute_label_color", label: "Label Color" },
                  ] as const
                ).map((c) => (
                  <div key={c.key}>
                    <Label className="mb-1 block text-[11px]">{c.label}</Label>
                    <input
                      type="color"
                      {...register(c.key)}
                      className="h-8 w-full cursor-pointer rounded border border-input p-0.5"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Lead Configuration */}
            <div className="border-t border-border pt-3">
              <h5 className="mb-2 text-xs font-bold text-[#405189]">
                Lead Configuration
              </h5>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <Label className="mb-1 block text-xs">Lead Source</Label>
                  <Controller
                    control={control}
                    name="lead_source_id"
                    render={({ field }) => (
                      <FormSelect
                        value={field.value}
                        onValueChange={field.onChange}
                        className="h-9 w-full text-xs"
                      >
                        <option value="">Select Source</option>
                        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                        {meta.leadSources.map((s: any) => (
                          <option key={s.id} value={String(s.id)}>
                            {s.name}
                          </option>
                        ))}
                      </FormSelect>
                    )}
                  />
                </div>
                <div>
                  <Label className="mb-1 block text-xs">Campaign</Label>
                  <Controller
                    control={control}
                    name="lead_campaign_id"
                    render={({ field }) => (
                      <FormSelect
                        value={field.value}
                        onValueChange={field.onChange}
                        className="h-9 w-full text-xs"
                      >
                        <option value="">Select Campaign</option>
                        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                        {meta.campaigns.map((c: any) => (
                          <option key={c.id} value={String(c.id)}>
                            {c.name}
                          </option>
                        ))}
                      </FormSelect>
                    )}
                  />
                </div>
                <div>
                  <Label className="mb-1 block text-xs">Pipeline</Label>
                  <Controller
                    control={control}
                    name="pipeline_id"
                    render={({ field }) => (
                      <FormSelect
                        value={field.value}
                        onValueChange={field.onChange}
                        className="h-9 w-full text-xs"
                      >
                        <option value="">Select Pipeline</option>
                        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                        {meta.pipelines.map((p: any) => (
                          <option key={p.id} value={String(p.id)}>
                            {p.name}
                          </option>
                        ))}
                      </FormSelect>
                    )}
                  />
                </div>
                <div>
                  <Label className="mb-1 block text-xs">Lead Type</Label>
                  <Controller
                    control={control}
                    name="type_id"
                    render={({ field }) => (
                      <FormSelect
                        value={field.value}
                        onValueChange={field.onChange}
                        className="h-9 w-full text-xs"
                      >
                        <option value="">Select Lead Type</option>
                        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                        {meta.leadTypes.map((t: any) => (
                          <option key={t.id} value={String(t.id)}>
                            {t.name}
                          </option>
                        ))}
                      </FormSelect>
                    )}
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label className="mb-1 block text-xs">Application Form</Label>
                  <Controller
                    control={control}
                    name="application_form_id"
                    render={({ field }) => (
                      <FormSelect
                        value={field.value}
                        onValueChange={field.onChange}
                        className="h-9 w-full text-xs"
                      >
                        <option value="">Select Application Form</option>
                        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                        {meta.appForms.map((af: any) => (
                          <option key={af.id} value={String(af.id)}>
                            {af.title} ({af.unique_code})
                          </option>
                        ))}
                      </FormSelect>
                    )}
                  />
                </div>
              </div>
            </div>

            {/* Dynamic Attributes Builder */}
            <div className="border-t border-border pt-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <h5 className="text-xs font-bold text-[#405189]">
                    Attributes ({fields.length})
                  </h5>
                  <p className="text-[11px] text-muted-foreground">
                    Add custom attributes to the form. Name, Email and Mobile must be present and required.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={() =>
                    append({
                      name: `field_${fields.length + 1}`,
                      placeholder: "Enter value",
                      type: "text",
                      is_required: false,
                      is_hidden: false,
                      sort_order: fields.length,
                      options: "",
                      default_value: "",
                    })
                  }
                  className="bg-amber-500 text-xs font-semibold text-white hover:bg-amber-600"
                >
                  + Add Attribute
                </Button>
              </div>

              <div className="space-y-2">
                {fields.map((fieldItem, idx) => {
                  const attr = watched.attributes?.[idx] || fieldItem
                  const isCore = ["name", "email", "mobile"].includes(
                    String(attr.name || "").toLowerCase()
                  )
                  const showOptions = ["select", "radio", "checkbox"].includes(
                    attr.type
                  )
                  const showDefault = [
                    "country",
                    "state",
                    "city",
                    "institute",
                    "programme",
                    "course",
                  ].includes(attr.type)
                  return (
                    <div
                      key={fieldItem.id}
                      className="rounded-md border border-border bg-muted/20 p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <strong className="text-xs font-semibold capitalize">
                          #{idx + 1} — {attr.name || "Attribute"}
                        </strong>
                        <div className="flex gap-1">
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            onClick={() => moveAttr(idx, -1)}
                          >
                            ↑
                          </Button>
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            onClick={() => moveAttr(idx, 1)}
                          >
                            ↓
                          </Button>
                          {!isCore && (
                            <Button
                              type="button"
                              size="xs"
                              variant="destructive"
                              onClick={() =>
                                confirmDelete({
                                  title: "Remove Form Field?",
                                  description: `Are you sure you want to remove field "${attr.name || attr.placeholder || `#${idx + 1}`}" from this web form?`,
                                  confirmLabel: "Yes, Remove Field",
                                  onConfirm: () => removeAttr(idx),
                                })
                              }
                            >
                              Delete
                            </Button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        <div>
                          <Label className="mb-1 block text-[11px]">
                            Name *
                          </Label>
                          <Input
                            required
                            readOnly={isCore}
                            {...register(`attributes.${idx}.name` as const, {
                              required: true,
                            })}
                            className="h-8 text-xs"
                          />
                        </div>
                        <div>
                          <Label className="mb-1 block text-[11px]">
                            Placeholder / Label
                          </Label>
                          <Input
                            {...register(
                              `attributes.${idx}.placeholder` as const
                            )}
                            className="h-8 text-xs"
                          />
                        </div>
                        <div>
                          <Label className="mb-1 block text-[11px]">Type</Label>
                          <Controller
                            control={control}
                            name={`attributes.${idx}.type` as const}
                            render={({ field }) => (
                              <FormSelect
                                value={field.value}
                                onValueChange={field.onChange}
                                className="h-8 w-full text-xs"
                              >
                                {ALLOWED_TYPES.map((t) => (
                                  <option key={t} value={t}>
                                    {t}
                                  </option>
                                ))}
                              </FormSelect>
                            )}
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 pt-1">
                        <label className="flex items-center gap-1.5">
                          <Checkbox
                            checked={Boolean(attr.is_required)}
                            disabled={isCore}
                            onCheckedChange={(v) =>
                              setValue(
                                `attributes.${idx}.is_required` as const,
                                Boolean(v)
                              )
                            }
                          />
                          <span>Required</span>
                        </label>
                        <label className="flex items-center gap-1.5">
                          <Checkbox
                            checked={Boolean(attr.is_hidden)}
                            onCheckedChange={(v) =>
                              setValue(
                                `attributes.${idx}.is_hidden` as const,
                                Boolean(v)
                              )
                            }
                          />
                          <span>Hidden</span>
                        </label>
                        <div className="flex items-center gap-1.5">
                          <span className="text-muted-foreground">Order:</span>
                          <Input
                            type="number"
                            {...register(
                              `attributes.${idx}.sort_order` as const,
                              { valueAsNumber: true }
                            )}
                            className="h-7 w-16 text-xs"
                          />
                        </div>
                      </div>

                      {showOptions && (
                        <div>
                          <Label className="mb-1 block text-[11px]">
                            Options (comma separated)
                          </Label>
                          <Input
                            {...register(`attributes.${idx}.options` as const)}
                            placeholder="Option 1, Option 2, Option 3"
                            className="h-8 text-xs"
                          />
                        </div>
                      )}

                      {showDefault && (
                        <div>
                          <Label className="mb-1 block text-[11px]">
                            Default ID / Value (e.g. 80 for India, 1 for Institute)
                          </Label>
                          <Input
                            {...register(
                              `attributes.${idx}.default_value` as const
                            )}
                            placeholder="e.g. 1"
                            className="h-8 text-xs"
                          />
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

            <Button
              type="submit"
              className="bg-[#0ab39c] font-semibold text-white hover:bg-[#099885]"
            >
              {editId ? "Update Webform" : "Save Webform"}
            </Button>
          </form>
        </Card>

        {/* Live Preview */}
        <Card
          className="h-fit p-5 shadow-xs lg:sticky lg:top-20 lg:col-span-4"
          style={{ backgroundColor: watched.background_color }}
        >
          <div
            className="w-full rounded-lg border border-slate-200 p-4 shadow-md space-y-2.5"
            style={{ backgroundColor: watched.form_background_color }}
          >
            <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-400">
              <span>Live Preview</span>
              <span className="font-mono text-[10px] text-slate-500">
                {watched.submit_success_action === "redirect"
                  ? "↗ Redirect on Submit"
                  : "✓ Message on Submit"}
              </span>
            </div>
            <h3
              className="text-base font-bold"
              style={{ color: watched.form_title_color }}
            >
              {watched.title || "Admission Enquiry Form"}
            </h3>
            {watched.description && (
              <p className="text-slate-500">{watched.description}</p>
            )}

            {(watched.attributes || [])
              .filter((a) => !a.is_hidden)
              .map((a, idx) => (
                <div key={idx}>
                  {a.type === "terms" ? (
                    <label className="flex items-start gap-2 text-[11px] text-slate-600">
                      <input type="checkbox" disabled checked className="mt-0.5" />
                      <span>
                        {a.placeholder ||
                          "I agree to receive admissions updates via Email, SMS & WhatsApp."}
                      </span>
                    </label>
                  ) : a.type === "captcha" ? (
                    <div className="flex items-center gap-2 rounded border border-dashed border-slate-300 bg-slate-50 p-2 text-[11px] text-slate-600">
                      <span className="rounded bg-slate-200 px-2 py-1 font-mono font-bold tracking-widest">
                        7 K 9 P 2
                      </span>
                      <input
                        disabled
                        placeholder="Enter Captcha *"
                        className="h-7 flex-1 rounded border border-slate-300 bg-white px-2"
                      />
                    </div>
                  ) : (
                    <div>
                      <label
                        className="mb-1 block text-[11px] font-medium capitalize"
                        style={{ color: watched.attribute_label_color }}
                      >
                        {(a.name || "field").replace(/_/g, " ")}
                        {a.is_required ? " *" : ""}
                      </label>
                      <div className="flex gap-1.5">
                        <input
                          disabled
                          placeholder={
                            a.placeholder ||
                            `Select / Enter ${(a.name || "field").replace(/_/g, " ")}`
                          }
                          className="h-8 flex-1 rounded border border-slate-300 bg-white px-2.5 text-slate-800"
                        />
                        {(a.type === "mobile_otp" || a.type === "email_otp") && (
                          <span className="flex items-center rounded bg-slate-200 px-2 text-[10px] font-semibold text-slate-700">
                            Send OTP
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}

            <button
              type="button"
              style={{ backgroundColor: watched.form_submit_button_color }}
              className="mt-2 h-9 w-full rounded font-semibold text-white"
            >
              {watched.submit_button_label || "Submit"}
            </button>

            {watched.submit_success_action === "redirect" &&
              watched.redirect_url && (
                <div className="rounded bg-slate-50 px-2.5 py-1.5 text-[10px] text-slate-600">
                  Redirects to:{" "}
                  <code className="text-[#405189]">{watched.redirect_url}</code>
                </div>
              )}
          </div>
        </Card>
      </div>
      {DeleteDialog}
    </div>
  )
}
