"use client"

import { getCrmResourceAction, mutateCrmResourceAction } from "@/app/actions/crm-resources"

import * as React from "react"
import Link from "next/link"
import { useForm, Controller } from "react-hook-form"
import { toast } from "sonner"
import { BreadcrumbBar } from "@/components/crm/breadcrumb-bar"
import {
  parseLandingPageMeta,
  getDefaultLandingMeta,
} from "@/components/crm/landing-page-renderer"
import { useConfirmDelete } from "@/components/ui/confirm-delete-dialog"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Switch } from "@/components/ui/switch"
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

interface LandingPageFormValues {
  title: string
  slug: string
  layout_name: string
  campaign_id: string
  status: string
  show_navbar: boolean
  seed_default_sections: boolean
}

export default function LandingPagesAdminPage() {
  const { confirmDelete, DeleteDialog } = useConfirmDelete()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [pages, setPages] = React.useState<any[]>([])
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [campaigns, setCampaigns] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(true)
  const [showModal, setShowModal] = React.useState(false)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [editing, setEditing] = React.useState<any>(null)

  const formMethods = useForm<LandingPageFormValues>({
    defaultValues: {
      title: "",
      slug: "",
      layout_name: "velzon",
      campaign_id: "",
      status: "1",
      show_navbar: false,
      seed_default_sections: true,
    },
  })
  const { register, control, reset, handleSubmit, setValue, watch } =
    formMethods

  const load = React.useCallback(() => {
    getCrmResourceAction("resource=formdesk&sub=landing_pages")
      .then((d) => {
        setPages(d.landingPages || d.items || [])
        setCampaigns(d.campaigns || [])
      })
      .finally(() => setLoading(false))
  }, [])

  React.useEffect(() => {
    load()
  }, [load])

  async function onSubmit(values: LandingPageFormValues) {
    const existingMeta = editing
      ? parseLandingPageMeta(editing.meta, values.title)
      : getDefaultLandingMeta(values.title)

    const updatedMeta = {
      ...existingMeta,
      navbar: {
        ...existingMeta.navbar,
        enabled: values.show_navbar,
        brand_text:
          existingMeta.navbar.brand_text || values.title || "Admissions Portal",
      },
    }

    const res = await mutateCrmResourceAction({
        resource: "landing_pages",
        action: editing ? "update" : "create",
        id: editing?.id,
        title: values.title,
        slug: values.slug,
        layout_name: values.layout_name,
        campaign_id: values.campaign_id,
        status: values.status,
        seed_default_sections: values.seed_default_sections,
        meta: updatedMeta,
      })
    if (res.ok) {
      toast.success(
        editing ? "Landing page updated!" : "Landing page created!"
      )
      setShowModal(false)
      load()
    } else {
      toast.error("Failed to save landing page")
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const columns = React.useMemo<ColumnDef<any>[]>(
    () => [
      {
        accessorKey: "id",
        header: "ID",
        cell: ({ row }) => (
          <span className="font-mono">{row.original.id}</span>
        ),
      },
      {
        accessorKey: "title",
        header: "Title",
        cell: ({ row }) => (
          <span className="font-semibold">{row.original.title}</span>
        ),
      },
      {
        accessorKey: "slug",
        header: "Slug",
        cell: ({ row }) => (
          <Link
            href={`/lp/${row.original.slug}`}
            target="_blank"
            className="font-mono text-[#405189] hover:underline"
          >
            /lp/{row.original.slug}
          </Link>
        ),
      },
      {
        id: "navbar_status",
        header: "Navbar",
        accessorFn: (p) =>
          parseLandingPageMeta(p.meta, p.title).navbar.enabled
            ? "Visible"
            : "Hidden",
        cell: ({ row }) => {
          const navEnabled = parseLandingPageMeta(
            row.original.meta,
            row.original.title
          ).navbar.enabled
          return navEnabled ? (
            <Badge className="border-0 bg-sky-100 text-[10px] font-semibold text-sky-700">
              Shown
            </Badge>
          ) : (
            <Badge variant="secondary" className="text-[10px]">
              Hidden (Off)
            </Badge>
          )
        },
      },
      {
        accessorFn: (p) => p.layout_name || "velzon",
        id: "layout_name",
        header: "Layout",
        cell: ({ row }) => (
          <Badge variant="outline" className="uppercase text-[10px]">
            {row.original.layout_name || "velzon"}
          </Badge>
        ),
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) =>
          Number(row.original.status ?? 1) === 1 ? (
            <Badge className="bg-emerald-100 text-[10px] font-semibold text-emerald-700 hover:bg-emerald-200">
              Active
            </Badge>
          ) : (
            <Badge variant="secondary" className="text-[10px]">
              Inactive
            </Badge>
          ),
      },
      {
        id: "actions",
        header: () => <div className="text-right">Actions</div>,
        enableSorting: false,
        cell: ({ row }) => {
          const p = row.original
          return (
            <div className="flex justify-end gap-1.5 whitespace-nowrap">
              <Button
                asChild
                size="xs"
                className="bg-[#405189] text-[11px] text-white hover:bg-[#364574]"
              >
                <Link href={`/landing-pages/${p.id}/sections`}>
                  <i className="ri-layout-masonry-line mr-1" /> Visual Builder
                </Link>
              </Button>
              <Button
                size="xs"
                onClick={() => {
                  const meta = parseLandingPageMeta(p.meta, p.title)
                  setEditing(p)
                  reset({
                    title: p.title || "",
                    slug: p.slug || "",
                    layout_name: p.layout_name || "velzon",
                    campaign_id: p.campaign_id ? String(p.campaign_id) : "",
                    status: String(p.status ?? 1),
                    show_navbar: meta.navbar.enabled,
                    seed_default_sections: false,
                  })
                  setShowModal(true)
                }}
                className="bg-amber-500 text-[11px] text-white hover:bg-amber-600"
              >
                Settings
              </Button>
              <Button
                asChild
                size="xs"
                className="bg-[#0ab39c] text-[11px] text-white hover:bg-[#099885]"
              >
                <Link href={`/lp/${p.slug}`} target="_blank">
                  View ↗
                </Link>
              </Button>
              <Button
                size="xs"
                variant="destructive"
                onClick={() =>
                  confirmDelete({
                    title: "Delete Landing Page?",
                    description: `Are you sure you want to delete landing page "${p.title}" (/lp/${p.slug})? All sections will also be removed.`,
                    onConfirm: async () => {
                      await mutateCrmResourceAction({
                          resource: "landing_pages",
                          action: "delete",
                          id: p.id,
                        })
                      toast.success("Landing page deleted")
                      load()
                    },
                  })
                }
                className="text-[11px]"
              >
                Delete
              </Button>
            </div>
          )
        },
      },
    ],
    [load, confirmDelete, reset]
  )

  return (
    <div>
      <BreadcrumbBar parent="FormDesk" title="Landing Pages" />
      <Card className="gap-0 py-0 text-xs shadow-xs">
        <DataTable
          title="Landing Pages"
          columns={columns}
          data={pages}
          loading={loading}
          searchPlaceholder="Search landing pages..."
          toolbarRight={
            <Button
              size="sm"
              onClick={() => {
                setEditing(null)
                reset({
                  title: "",
                  slug: "",
                  layout_name: "velzon",
                  campaign_id: "",
                  status: "1",
                  show_navbar: false,
                  seed_default_sections: true,
                })
                setShowModal(true)
              }}
              className="h-8 bg-[#405189] text-xs font-semibold text-white hover:bg-[#364574]"
            >
              + Create Page
            </Button>
          }
        />
      </Card>

      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="text-xs sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold">
              {editing ? "Edit Landing Page Settings" : "Create Landing Page"}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Configure landing page slug, campaign attribution, optional top navbar, and publish status.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
            <div>
              <Label className="mb-1 block text-xs">Title *</Label>
              <Input
                required
                placeholder="e.g. B.Tech & MBA Admissions 2026"
                {...register("title", {
                  required: true,
                  onChange: (e) => {
                    if (!editing) {
                      setValue(
                        "slug",
                        String(e.target.value)
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, "-")
                          .replace(/^-|-$/g, "")
                      )
                    }
                  },
                })}
                className="h-9 text-xs"
              />
            </div>

            <div>
              <Label className="mb-1 block text-xs">URL Slug *</Label>
              <Input
                required
                placeholder="btech-admissions-2026"
                {...register("slug", { required: true })}
                className="h-9 font-mono text-xs"
              />
              <p className="mt-1 text-[10px] text-muted-foreground">
                Public URL: <code>/lp/{watch("slug") || "your-slug"}</code>
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="mb-1 block text-xs">Layout Template</Label>
                <Controller
                  control={control}
                  name="layout_name"
                  render={({ field }) => (
                    <FormSelect
                      value={field.value}
                      onValueChange={field.onChange}
                      className="h-9 w-full text-xs"
                    >
                      <option value="velzon">Velzon University</option>
                      <option value="modern">Modern Executive</option>
                      <option value="minimal">Minimal Conversion</option>
                    </FormSelect>
                  )}
                />
              </div>

              <div>
                <Label className="mb-1 block text-xs">Status</Label>
                <Controller
                  control={control}
                  name="status"
                  render={({ field }) => (
                    <FormSelect
                      value={field.value}
                      onValueChange={field.onChange}
                      className="h-9 w-full text-xs"
                    >
                      <option value="1">Active (Published)</option>
                      <option value="0">Inactive (Draft)</option>
                    </FormSelect>
                  )}
                />
              </div>
            </div>

            <div>
              <Label className="mb-1 block text-xs">Linked Campaign</Label>
              <Controller
                control={control}
                name="campaign_id"
                render={({ field }) => (
                  <FormSelect
                    value={field.value}
                    onValueChange={field.onChange}
                    className="h-9 w-full text-xs"
                  >
                    <option value="">None</option>
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {campaigns.map((c: any) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.name}
                      </option>
                    ))}
                  </FormSelect>
                )}
              />
            </div>

            <div className="flex items-center justify-between rounded-md border border-border bg-muted/30 px-3 py-2.5">
              <div>
                <Label
                  htmlFor="lp-show-navbar"
                  className="cursor-pointer text-xs font-semibold"
                >
                  Show Top Navigation Bar
                </Label>
                <p className="text-[10px] text-muted-foreground">
                  Off by default. Can also be toggled &amp; customized in Visual Builder.
                </p>
              </div>
              <Controller
                control={control}
                name="show_navbar"
                render={({ field }) => (
                  <Switch
                    id="lp-show-navbar"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                )}
              />
            </div>

            {!editing && (
              <label className="flex items-center gap-2 pt-1 text-xs">
                <Checkbox
                  checked={watch("seed_default_sections")}
                  onCheckedChange={(v) =>
                    setValue("seed_default_sections", Boolean(v))
                  }
                />
                <span>Pre-populate starter Velzon admission sections</span>
              </label>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowModal(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="bg-[#0ab39c] font-semibold text-white hover:bg-[#099885]"
              >
                {editing ? "Save Changes" : "Create Landing Page"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {DeleteDialog}
    </div>
  )
}
