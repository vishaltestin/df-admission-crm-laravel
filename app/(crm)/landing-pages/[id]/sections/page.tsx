"use client"

import { getCrmResourceAction, mutateCrmResourceAction } from "@/app/actions/crm-resources"

import * as React from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { toast } from "sonner"
import { BreadcrumbBar } from "@/components/crm/breadcrumb-bar"
import {
  LandingPageRenderer,
  parseLandingPageMeta,
  type LandingPageMeta,
  type LandingNavbarConfig,
} from "@/components/crm/landing-page-renderer"
import { useConfirmDelete } from "@/components/ui/confirm-delete-dialog"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { FormSelect } from "@/components/ui/form-select"

interface SectionCatalogEntry {
  key: string
  label: string
  icon: string
  desc: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  preset: Record<string, any>
}

const SECTION_CATALOG: SectionCatalogEntry[] = [
  {
    key: "hero",
    label: "Hero Banner",
    icon: "ri-Vip-crown-line",
    desc: "High-impact headline, eyebrow badge, dual CTA buttons & optional split image.",
    preset: {
      eyebrow: "ADMISSIONS OPEN 2026-27",
      title: "The better way to manage your admissions with Velzon",
      subtitle:
        "Fully responsive, multipurpose admissions & student engagement landing portal.",
      align: "center",
      image_url: "",
      primary_btn: { text: "Apply Now", url: "#contact" },
      secondary_btn: { text: "Explore Fee Plans", url: "#plans" },
    },
  },
  {
    key: "trusted",
    label: "Trusted Partners / Recruiters",
    icon: "ri-building-2-line",
    desc: "Logo strip showcasing top campus recruiters & partner universities.",
    preset: {
      heading: "Trusted by leading global recruiters & partner universities",
      logos: ["Amazon", "Walmart", "Lenovo", "PayPal", "Shopify", "Verizon"],
    },
  },
  {
    key: "services",
    label: "Programs & Campus Highlights",
    icon: "ri-apps-2-line",
    desc: "3-column icon feature grid for faculties, labs, or campus services.",
    preset: {
      eyebrow: "Our Ecosystem",
      title: "Modern Campus & Digital Learning Services",
      subtitle: "Industry-aligned curriculum and student support ecosystem.",
      items: [
        {
          icon: "ri-pencil-ruler-2-line",
          title: "Creative Curriculum",
          description: "Outcome-driven academic syllabus designed with industry.",
        },
        {
          icon: "ri-lightbulb-flash-line",
          title: "Innovation Labs",
          description: "Hands-on AI, Robotics & Cloud computing facilities.",
        },
        {
          icon: "ri-customer-service-line",
          title: "24/7 Student Desk",
          description: "Dedicated academic & placement mentorship.",
        },
      ],
    },
  },
  {
    key: "features_top",
    label: "Dark Capability & Stats Split",
    icon: "ri-bar-chart-box-line",
    desc: "Dark-mode highlight section pairing narrative copy with KPI stat cards.",
    preset: {
      eyebrow: "Core Capabilities",
      title: "Comprehensive Academic Ecosystem",
      description: "Everything students need from admission to global placement.",
      stats: [
        { value: "4+", label: "Faculties" },
        { value: "50+", label: "Programs" },
        { value: "96%", label: "Placements" },
      ],
    },
  },
  {
    key: "cta",
    label: "Call-To-Action Strip",
    icon: "ri-megaphone-line",
    desc: "Bold conversion banner driving visitors to apply or book counselling.",
    preset: {
      title: "Start Your Admission Application Today",
      subtitle: "Limited merit scholarship seats available for early applicants.",
      cta_text: "Apply Now",
      cta_url: "#contact",
    },
  },
  {
    key: "features_bottom",
    label: "Accreditation & Bullet Pills",
    icon: "ri-award-line",
    desc: "Centered highlight section with checkmarked USP badges.",
    preset: {
      eyebrow: "Accreditation",
      title: "NAAC A+ Accredited & Globally Recognized",
      description: "Seamless credit transfer and global immersion tracks.",
      bullets: [
        "Merit Scholarships up to 50%",
        "Industry Capstone Internships",
        "Dedicated Placement Cell",
      ],
    },
  },
  {
    key: "plans",
    label: "Fee Structure / Scholarship Plans",
    icon: "ri-price-tag-3-line",
    desc: "Interactive Semester vs Annual fee & scholarship comparison cards.",
    preset: {
      title: "Choose Your Program Fee / Scholarship Track",
      subtitle: "Transparent semester and annual tuition fee options.",
      plans: [
        {
          name: "Standard Track",
          tag: "Semester Wise",
          icon: "ri-book-mark-line",
          currency_symbol: "₹",
          monthly: 45000,
          annual: 85000,
          cta_text: "Apply Now",
          cta_url: "#contact",
          features: ["Core Coursework", "Digital Library", "Campus Wi-Fi"],
          disabled: [],
        },
        {
          name: "Honors + Internship",
          tag: "Most Popular",
          icon: "ri-medal-fill",
          currency_symbol: "₹",
          monthly: 65000,
          annual: 120000,
          cta_text: "Claim Scholarship",
          cta_url: "#contact",
          features: [
            "Dual Specialization",
            "Guaranteed Internship",
            "1-on-1 Career Coach",
          ],
          disabled: [],
        },
      ],
    },
  },
  {
    key: "faqs",
    label: "FAQ Accordions",
    icon: "ri-question-answer-line",
    desc: "2-column expandable Frequently Asked Questions for applicants.",
    preset: {
      title: "Frequently Asked Questions",
      subtitle: "Find quick answers to common admission & hostel queries",
      left: [
        {
          q: "What is the eligibility criteria?",
          a: "Minimum 50% aggregate in 10+2 or graduation depending on program.",
        },
        {
          q: "How can I apply for merit scholarships?",
          a: "Apply online and enter your scholarship coupon code during checkout.",
        },
      ],
      right: [
        {
          q: "Is hostel accommodation available?",
          a: "Yes, AC and Non-AC campus hostels are available for boys and girls.",
        },
        {
          q: "Are education loans supported?",
          a: "Yes, our finance desk provides complete loan documentation support.",
        },
      ],
    },
  },
  {
    key: "reviews",
    label: "Alumni & Student Testimonials",
    icon: "ri-chat-quote-line",
    desc: "Student and alumni success stories with quotes and batch tags.",
    preset: {
      headline: "19k+ Satisfied Alumni & Students Worldwide",
      slides: [
        {
          text: "Outstanding faculty and placement preparation!",
          author: "Aarav Sharma",
          meta: "MBA Batch",
        },
        {
          text: "Labs and industry projects helped me land my dream offer.",
          author: "Riya Das",
          meta: "B.Tech CSE",
        },
        {
          text: "Supportive mentorship from day one through campus placements.",
          author: "Kabir Verma",
          meta: "BBA Honors",
        },
      ],
    },
  },
  {
    key: "counter",
    label: "Key Metrics Counter Bar",
    icon: "ri-numbers-line",
    desc: "4-column numerical achievement strip (recruiters, awards, alumni).",
    preset: {
      counters: [
        { target: 100, suffix: "+", label: "Campus Recruiters" },
        { target: 24, suffix: "", label: "National Awards" },
        { target: 20.3, suffix: "k", label: "Alumni Network" },
        { target: 50, suffix: "+", label: "Degree Programs" },
      ],
    },
  },
  {
    key: "work_process",
    label: "3-Step Admission Process",
    icon: "ri-flow-chart",
    desc: "Step-by-step admission workflow from inquiry to seat allotment.",
    preset: {
      eyebrow: "Admission Steps",
      title: "Simple 3-Step Admission Process",
      subtitle: "Fast-track online verification & seat allotment",
      steps: [
        {
          icon: "ri-quill-pen-line",
          title: "1. Submit Online Inquiry",
          desc: "Register your profile & preferred course",
        },
        {
          icon: "ri-user-follow-line",
          title: "2. Counselling & Eligibility",
          desc: "1-on-1 session with admissions advisor",
        },
        {
          icon: "ri-book-mark-line",
          title: "3. Seat Confirmation",
          desc: "Complete fee payment & document verification",
        },
      ],
    },
  },
  {
    key: "team",
    label: "Leadership & Faculty Team",
    icon: "ri-team-line",
    desc: "Showcase deans, department heads, and admissions advisors.",
    preset: {
      title: "Academic Leadership",
      subtitle: "Meet our deans & admissions heads",
      members: [
        { name: "Dr. Nancy Martino", role: "Dean of Academics", avatar_url: "" },
        { name: "Prof. Henry Baird", role: "Head of Engineering", avatar_url: "" },
        { name: "Dr. Frank Hook", role: "Director of Placements", avatar_url: "" },
        { name: "Donald Palmer", role: "Chief Admissions Officer", avatar_url: "" },
      ],
    },
  },
  {
    key: "video_banner",
    label: "Campus Video Showcase",
    icon: "ri-vidicon-line",
    desc: "Embedded YouTube / Vimeo campus tour video section.",
    preset: {
      eyebrow: "Virtual Tour",
      title: "Explore Our 50-Acre Smart Campus",
      subtitle: "Take a virtual walk through our classrooms, hostels, and labs.",
      video_url: "https://www.youtube.com/embed/dQw4w9WgXcQ",
    },
  },
  {
    key: "contact",
    label: "Lead Capture & Contact Form",
    icon: "ri-mail-send-line",
    desc: "Built-in CRM Lead Capture form connected directly to All Leads.",
    preset: {
      title: "Enquire Now — Speak to Admissions",
      subtitle: "Our admissions counsellors respond within 30 minutes",
      addresses: ["Panikhaiti, Chandrapur, Guwahati, Assam 781026"],
      phone: "+91 98765 43210",
      email: "admissions@university.edu.in",
      hours: "Mon – Sat: 9:00 AM – 6:00 PM",
      submit_text: "Submit Admission Inquiry",
    },
  },
  {
    key: "footer",
    label: "Multi-Column Footer",
    icon: "ri-layout-bottom-2-line",
    desc: "Dark footer with brand summary, quick-link columns, and copyright.",
    preset: {
      brand_title: "",
      desc: "Premier NAAC Accredited University & Admissions CRM Portal",
      copyright: "",
      links_column: [
        {
          title: "University",
          items: [
            { label: "About Us", url: "#hero" },
            { label: "Programs", url: "#services" },
            { label: "Placements", url: "#reviews" },
          ],
        },
        {
          title: "Admissions",
          items: [
            { label: "Fee Structure", url: "#plans" },
            { label: "FAQs", url: "#faqs" },
            { label: "Contact Desk", url: "#contact" },
          ],
        },
      ],
    },
  },
]

const THEME_PALETTES = [
  {
    name: "Velzon Classic",
    primary_color: "#405189",
    accent_color: "#0ab39c",
    secondary_accent_color: "#f06548",
  },
  {
    name: "Royal Oxford",
    primary_color: "#1e3a8a",
    accent_color: "#0284c7",
    secondary_accent_color: "#f59e0b",
  },
  {
    name: "Emerald Ivy",
    primary_color: "#065f46",
    accent_color: "#10b981",
    secondary_accent_color: "#d97706",
  },
  {
    name: "Crimson Scholar",
    primary_color: "#881337",
    accent_color: "#e11d48",
    secondary_accent_color: "#2563eb",
  },
  {
    name: "Midnight Violet",
    primary_color: "#312e81",
    accent_color: "#7c3aed",
    secondary_accent_color: "#ec4899",
  },
]

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function safeParseJson(raw: string): { ok: boolean; data: Record<string, any> } {
  try {
    const parsed = JSON.parse(raw || "{}")
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return { ok: true, data: parsed }
    }
    return { ok: false, data: {} }
  } catch {
    return { ok: false, data: {} }
  }
}

export default function LandingPageSectionsBuilder() {
  const params = useParams<{ id: string }>()
  const { confirmDelete, DeleteDialog } = useConfirmDelete()

  const [loading, setLoading] = React.useState(true)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [page, setPage] = React.useState<any>(null)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [sections, setSections] = React.useState<any[]>([])
  const [pageMeta, setPageMeta] = React.useState<LandingPageMeta>(() =>
    parseLandingPageMeta(null)
  )

  // Selected target in left rail: "navbar" | "theme" | `sec:${id}`
  const [selectedTarget, setSelectedTarget] = React.useState<string>("navbar")
  const [editorTab, setEditorTab] = React.useState<"visual" | "json">("visual")
  const [viewport, setViewport] = React.useState<"desktop" | "tablet" | "mobile">(
    "desktop"
  )
  const [showAddModal, setShowAddModal] = React.useState(false)
  const [saving, setSaving] = React.useState(false)

  // Raw JSON buffer for 2-way sync in JSON tab
  const [jsonBuffer, setJsonBuffer] = React.useState<string>("{}")
  const [jsonError, setJsonError] = React.useState<string | null>(null)

  const load = React.useCallback(
    (preserveSelection = false) => {
      getCrmResourceAction(`resource=landing_page_sections&page_id=${params.id}`)
        .then((d) => {
          setPage(d.page)
          const secList = d.sections || []
          setSections(secList)
          const parsedMeta = parseLandingPageMeta(d.page?.meta, d.page?.title)
          setPageMeta(parsedMeta)
          if (!preserveSelection) {
            if (secList.length > 0) {
              setSelectedTarget(`sec:${secList[0].id}`)
            } else {
              setSelectedTarget("navbar")
            }
          }
        })
        .finally(() => setLoading(false))
    },
    [params.id]
  )

  React.useEffect(() => {
    load(false)
  }, [load])

  const activeSection = React.useMemo(() => {
    if (!selectedTarget.startsWith("sec:")) return null
    const secId = selectedTarget.slice(4)
    return sections.find((s) => String(s.id) === secId) || null
  }, [selectedTarget, sections])

  // Sync jsonBuffer whenever selectedTarget or underlying object changes externally
  React.useEffect(() => {
    setJsonError(null)
    if (selectedTarget === "navbar") {
      setJsonBuffer(JSON.stringify(pageMeta.navbar, null, 2))
    } else if (selectedTarget === "theme") {
      setJsonBuffer(JSON.stringify(pageMeta.theme, null, 2))
    } else if (activeSection) {
      const parsed = safeParseJson(activeSection.content_json)
      setJsonBuffer(
        parsed.ok
          ? JSON.stringify(parsed.data, null, 2)
          : String(activeSection.content_json || "{}")
      )
    }
  }, [selectedTarget, activeSection?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // Update active section's content_json in local state + jsonBuffer (2-way sync!)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function updateActiveSectionData(updater: (prev: Record<string, any>) => Record<string, any>) {
    if (!activeSection) return
    const current = safeParseJson(activeSection.content_json).data
    const nextData = updater({ ...current })
    const formatted = JSON.stringify(nextData, null, 2)
    setSections((prev) =>
      prev.map((s) =>
        String(s.id) === String(activeSection.id)
          ? { ...s, content_json: formatted }
          : s
      )
    )
    setJsonBuffer(formatted)
    setJsonError(null)
  }

  function updateNavbar(patch: Partial<LandingNavbarConfig>) {
    setPageMeta((prev) => {
      const nextNav = { ...prev.navbar, ...patch }
      if (selectedTarget === "navbar") {
        setJsonBuffer(JSON.stringify(nextNav, null, 2))
        setJsonError(null)
      }
      return { ...prev, navbar: nextNav }
    })
  }

  function updateTheme(patch: Partial<LandingPageMeta["theme"]>) {
    setPageMeta((prev) => {
      const nextTheme = { ...prev.theme, ...patch }
      if (selectedTarget === "theme") {
        setJsonBuffer(JSON.stringify(nextTheme, null, 2))
        setJsonError(null)
      }
      return { ...prev, theme: nextTheme }
    })
  }

  function handleJsonTextChange(raw: string) {
    setJsonBuffer(raw)
    const parsed = safeParseJson(raw)
    if (!parsed.ok) {
      setJsonError("Invalid JSON syntax — fix syntax to sync Visual Editor")
      return
    }
    setJsonError(null)
    if (selectedTarget === "navbar") {
      const merged = parseLandingPageMeta(
        { navbar: parsed.data, theme: pageMeta.theme },
        page?.title
      )
      setPageMeta(merged)
    } else if (selectedTarget === "theme") {
      const merged = parseLandingPageMeta(
        { navbar: pageMeta.navbar, theme: parsed.data },
        page?.title
      )
      setPageMeta(merged)
    } else if (activeSection) {
      setSections((prev) =>
        prev.map((s) =>
          String(s.id) === String(activeSection.id)
            ? { ...s, content_json: JSON.stringify(parsed.data, null, 2) }
            : s
        )
      )
    }
  }

  async function persistMeta(nextMeta: LandingPageMeta, silentToast = false) {
    if (!page?.id) return
    setSaving(true)
    try {
      const res = await mutateCrmResourceAction({
          resource: "landing_pages",
          action: "update_meta",
          id: page.id,
          meta: nextMeta,
        })
      if (res.ok && !silentToast) {
        toast.success("Navbar & Theme settings saved!")
      }
    } finally {
      setSaving(false)
    }
  }

  async function handleQuickToggleNavbar(enabled: boolean) {
    const nextMeta: LandingPageMeta = {
      ...pageMeta,
      navbar: {
        ...pageMeta.navbar,
        enabled,
        brand_text:
          pageMeta.navbar.brand_text || page?.title || "Admissions Portal",
      },
    }
    setPageMeta(nextMeta)
    if (selectedTarget === "navbar") {
      setJsonBuffer(JSON.stringify(nextMeta.navbar, null, 2))
    }
    await persistMeta(nextMeta, true)
    toast.success(
      enabled
        ? "Top Navbar enabled! Customize links & CTA in the Navbar panel."
        : "Top Navbar hidden on landing page."
    )
  }

  async function saveCurrentSelection() {
    if (jsonError) {
      toast.error("Please fix the JSON syntax error before saving.")
      return
    }
    if (selectedTarget === "navbar" || selectedTarget === "theme") {
      await persistMeta(pageMeta, false)
      return
    }
    if (!activeSection) return
    setSaving(true)
    try {
      const res = await mutateCrmResourceAction({
          resource: "landing_page_sections",
          action: "update",
          id: activeSection.id,
          section_key: activeSection.section_key,
          sort_order: activeSection.sort_order,
          content_json: activeSection.content_json,
        })
      if (res.ok) {
        toast.success(`Saved "${activeSection.section_key}" section!`)
      } else {
        toast.error("Failed to save section")
      }
    } finally {
      setSaving(false)
    }
  }

  async function addSectionFromCatalog(entry: SectionCatalogEntry) {
    const res = await mutateCrmResourceAction({
        resource: "landing_page_sections",
        action: "create",
        page_id: params.id,
        section_key: entry.key,
        sort_order: sections.length + 1,
        content_json: JSON.stringify(entry.preset, null, 2),
      })
    const out = res
    if (res.ok) {
      toast.success(`Added "${entry.label}" section!`)
      setShowAddModal(false)
      if (out.item?.id) {
        setSelectedTarget(`sec:${out.item.id}`)
      }
      load(true)
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async function duplicateSection(sec: any) {
    const res = await mutateCrmResourceAction({
        resource: "landing_page_sections",
        action: "create",
        page_id: params.id,
        section_key: sec.section_key,
        sort_order: sections.length + 1,
        content_json: sec.content_json,
      })
    const out = res
    if (res.ok) {
      toast.success(`Duplicated "${sec.section_key}" section!`)
      if (out.item?.id) setSelectedTarget(`sec:${out.item.id}`)
      load(true)
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async function toggleSectionHidden(sec: any) {
    const parsed = safeParseJson(sec.content_json).data
    const nextHidden = !parsed.hidden
    const nextJson = JSON.stringify({ ...parsed, hidden: nextHidden }, null, 2)
    setSections((prev) =>
      prev.map((s) =>
        String(s.id) === String(sec.id) ? { ...s, content_json: nextJson } : s
      )
    )
    if (activeSection && String(activeSection.id) === String(sec.id)) {
      setJsonBuffer(nextJson)
    }
    await mutateCrmResourceAction({
        resource: "landing_page_sections",
        action: "update",
        id: sec.id,
        content_json: nextJson,
      })
    toast.success(nextHidden ? "Section hidden on live page" : "Section visible on live page")
  }

  async function moveSection(idx: number, dir: -1 | 1) {
    const target = idx + dir
    if (target < 0 || target >= sections.length) return
    const copy = [...sections]
    const [moved] = copy.splice(idx, 1)
    copy.splice(target, 0, moved)
    const reindexed = copy.map((s, i) => ({ ...s, sort_order: i + 1 }))
    setSections(reindexed)
    await mutateCrmResourceAction({
        resource: "landing_page_sections",
        action: "reorder",
        ordered_ids: reindexed.map((s) => s.id),
      })
    toast.success("Section order updated!")
  }

  if (loading && !page) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-6 w-64" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Skeleton className="h-[640px] lg:col-span-3" />
          <Skeleton className="h-[640px] lg:col-span-4" />
          <Skeleton className="h-[640px] lg:col-span-5" />
        </div>
      </div>
    )
  }

  const activeData = activeSection
    ? safeParseJson(activeSection.content_json).data
    : {}
  const activeCatalog = activeSection
    ? SECTION_CATALOG.find((c) => c.key === activeSection.section_key)
    : null

  // Render Visual Form Controls for whichever Section Key is selected
  function renderSectionVisualFields() {
    if (!activeSection) return null
    const key = activeSection.section_key
    const d = activeData

    return (
      <div className="space-y-4">
        {/* HERO VISUAL EDITOR */}
        {key === "hero" && (
          <>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <Label className="mb-1 block text-[11px] font-semibold">
                  Eyebrow Badge
                </Label>
                <Input
                  value={d.eyebrow || ""}
                  onChange={(e) =>
                    updateActiveSectionData((p) => ({
                      ...p,
                      eyebrow: e.target.value,
                    }))
                  }
                  placeholder="ADMISSIONS OPEN 2026"
                  className="h-8 text-xs"
                />
              </div>
              <div>
                <Label className="mb-1 block text-[11px] font-semibold">
                  Content Alignment
                </Label>
                <FormSelect
                  value={d.align || "center"}
                  onValueChange={(val) =>
                    updateActiveSectionData((p) => ({ ...p, align: val }))
                  }
                  className="h-8 w-full text-xs"
                >
                  <option value="center">Centered Hero</option>
                  <option value="left">Left Split Layout</option>
                </FormSelect>
              </div>
            </div>

            <div>
              <Label className="mb-1 block text-[11px] font-semibold">
                Hero Headline *
              </Label>
              <Textarea
                rows={2}
                value={d.title || ""}
                onChange={(e) =>
                  updateActiveSectionData((p) => ({
                    ...p,
                    title: e.target.value,
                  }))
                }
                className="text-xs font-semibold"
              />
            </div>

            <div>
              <Label className="mb-1 block text-[11px] font-semibold">
                Subtitle / Description
              </Label>
              <Textarea
                rows={2}
                value={d.subtitle || ""}
                onChange={(e) =>
                  updateActiveSectionData((p) => ({
                    ...p,
                    subtitle: e.target.value,
                  }))
                }
                className="text-xs"
              />
            </div>

            <div>
              <Label className="mb-1 block text-[11px] font-semibold">
                Hero Right Image URL (Optional)
              </Label>
              <Input
                value={d.image_url || ""}
                onChange={(e) =>
                  updateActiveSectionData((p) => ({
                    ...p,
                    image_url: e.target.value,
                  }))
                }
                placeholder="https://images.unsplash.com/..."
                className="h-8 font-mono text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 rounded-md border border-border bg-muted/20 p-2.5">
              <div>
                <Label className="mb-1 block text-[10px] font-semibold">
                  Primary Button Label
                </Label>
                <Input
                  value={d.primary_btn?.text ?? "Get Started"}
                  onChange={(e) =>
                    updateActiveSectionData((p) => ({
                      ...p,
                      primary_btn: {
                        ...(p.primary_btn || {}),
                        text: e.target.value,
                      },
                    }))
                  }
                  className="h-8 text-xs"
                />
              </div>
              <div>
                <Label className="mb-1 block text-[10px] font-semibold">
                  Primary Button Link
                </Label>
                <Input
                  value={d.primary_btn?.url ?? "#contact"}
                  onChange={(e) =>
                    updateActiveSectionData((p) => ({
                      ...p,
                      primary_btn: {
                        ...(p.primary_btn || {}),
                        url: e.target.value,
                      },
                    }))
                  }
                  className="h-8 font-mono text-xs"
                />
              </div>
              <div>
                <Label className="mb-1 block text-[10px] font-semibold">
                  Secondary Button Label
                </Label>
                <Input
                  value={d.secondary_btn?.text ?? "View Plans"}
                  onChange={(e) =>
                    updateActiveSectionData((p) => ({
                      ...p,
                      secondary_btn: {
                        ...(p.secondary_btn || {}),
                        text: e.target.value,
                      },
                    }))
                  }
                  className="h-8 text-xs"
                />
              </div>
              <div>
                <Label className="mb-1 block text-[10px] font-semibold">
                  Secondary Button Link
                </Label>
                <Input
                  value={d.secondary_btn?.url ?? "#plans"}
                  onChange={(e) =>
                    updateActiveSectionData((p) => ({
                      ...p,
                      secondary_btn: {
                        ...(p.secondary_btn || {}),
                        url: e.target.value,
                      },
                    }))
                  }
                  className="h-8 font-mono text-xs"
                />
              </div>
            </div>
          </>
        )}

        {/* TRUSTED PARTNERS VISUAL EDITOR */}
        {key === "trusted" && (
          <>
            <div>
              <Label className="mb-1 block text-[11px] font-semibold">
                Section Heading
              </Label>
              <Input
                value={d.heading || ""}
                onChange={(e) =>
                  updateActiveSectionData((p) => ({
                    ...p,
                    heading: e.target.value,
                  }))
                }
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-[11px] font-semibold">
                  Partner / Recruiter Names ({(d.logos || []).length})
                </Label>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() =>
                    updateActiveSectionData((p) => ({
                      ...p,
                      logos: [...(p.logos || []), "New Partner"],
                    }))
                  }
                >
                  + Add Partner
                </Button>
              </div>
              {(d.logos || []).map((logo: string, idx: number) => (
                <div key={idx} className="flex gap-1.5">
                  <Input
                    value={typeof logo === "string" ? logo : ""}
                    onChange={(e) =>
                      updateActiveSectionData((p) => {
                        const next = [...(p.logos || [])]
                        next[idx] = e.target.value
                        return { ...p, logos: next }
                      })
                    }
                    className="h-8 flex-1 text-xs"
                  />
                  <Button
                    type="button"
                    size="xs"
                    variant="destructive"
                    onClick={() =>
                      updateActiveSectionData((p) => ({
                        ...p,
                        logos: (p.logos || []).filter(
                          (_: unknown, i: number) => i !== idx
                        ),
                      }))
                    }
                  >
                    ×
                  </Button>
                </div>
              ))}
            </div>
          </>
        )}

        {/* SERVICES VISUAL EDITOR */}
        {key === "services" && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="mb-1 block text-[11px] font-semibold">
                  Eyebrow
                </Label>
                <Input
                  value={d.eyebrow || "Our Services"}
                  onChange={(e) =>
                    updateActiveSectionData((p) => ({
                      ...p,
                      eyebrow: e.target.value,
                    }))
                  }
                  className="h-8 text-xs"
                />
              </div>
              <div>
                <Label className="mb-1 block text-[11px] font-semibold">
                  Section Title
                </Label>
                <Input
                  value={d.title || ""}
                  onChange={(e) =>
                    updateActiveSectionData((p) => ({
                      ...p,
                      title: e.target.value,
                    }))
                  }
                  className="h-8 text-xs"
                />
              </div>
            </div>
            <div>
              <Label className="mb-1 block text-[11px] font-semibold">
                Subtitle
              </Label>
              <Input
                value={d.subtitle || ""}
                onChange={(e) =>
                  updateActiveSectionData((p) => ({
                    ...p,
                    subtitle: e.target.value,
                  }))
                }
                className="h-8 text-xs"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-[11px] font-semibold">
                  Service / Program Cards ({(d.items || []).length})
                </Label>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() =>
                    updateActiveSectionData((p) => ({
                      ...p,
                      items: [
                        ...(p.items || []),
                        {
                          icon: "ri-graduation-cap-line",
                          title: "New Program Highlight",
                          description: "Describe this academic highlight.",
                        },
                      ],
                    }))
                  }
                >
                  + Add Card
                </Button>
              </div>
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {(d.items || []).map((item: any, idx: number) => (
                <div
                  key={idx}
                  className="space-y-2 rounded-md border border-border bg-muted/20 p-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold">
                      Card #{idx + 1}
                    </span>
                    <Button
                      type="button"
                      size="xs"
                      variant="destructive"
                      onClick={() =>
                        updateActiveSectionData((p) => ({
                          ...p,
                          items: (p.items || []).filter(
                            (_: unknown, i: number) => i !== idx
                          ),
                        }))
                      }
                    >
                      Remove
                    </Button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      value={item.title || ""}
                      placeholder="Card Title"
                      onChange={(e) =>
                        updateActiveSectionData((p) => {
                          const items = [...(p.items || [])]
                          items[idx] = { ...items[idx], title: e.target.value }
                          return { ...p, items }
                        })
                      }
                      className="h-8 text-xs"
                    />
                    <Input
                      value={item.icon || ""}
                      placeholder="ri-lightbulb-flash-line"
                      onChange={(e) =>
                        updateActiveSectionData((p) => {
                          const items = [...(p.items || [])]
                          items[idx] = { ...items[idx], icon: e.target.value }
                          return { ...p, items }
                        })
                      }
                      className="h-8 font-mono text-xs"
                    />
                  </div>
                  <Textarea
                    rows={2}
                    value={item.description || ""}
                    placeholder="Description..."
                    onChange={(e) =>
                      updateActiveSectionData((p) => {
                        const items = [...(p.items || [])]
                        items[idx] = {
                          ...items[idx],
                          description: e.target.value,
                        }
                        return { ...p, items }
                      })
                    }
                    className="text-xs"
                  />
                </div>
              ))}
            </div>
          </>
        )}

        {/* FEATURES TOP VISUAL EDITOR */}
        {key === "features_top" && (
          <>
            <div>
              <Label className="mb-1 block text-[11px] font-semibold">
                Eyebrow
              </Label>
              <Input
                value={d.eyebrow || "Core Capabilities"}
                onChange={(e) =>
                  updateActiveSectionData((p) => ({
                    ...p,
                    eyebrow: e.target.value,
                  }))
                }
                className="h-8 text-xs"
              />
            </div>
            <div>
              <Label className="mb-1 block text-[11px] font-semibold">
                Title
              </Label>
              <Input
                value={d.title || ""}
                onChange={(e) =>
                  updateActiveSectionData((p) => ({
                    ...p,
                    title: e.target.value,
                  }))
                }
                className="h-8 text-xs"
              />
            </div>
            <div>
              <Label className="mb-1 block text-[11px] font-semibold">
                Description
              </Label>
              <Textarea
                rows={2}
                value={d.description || ""}
                onChange={(e) =>
                  updateActiveSectionData((p) => ({
                    ...p,
                    description: e.target.value,
                  }))
                }
                className="text-xs"
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-[11px] font-semibold">
                  Stat Tiles ({(d.stats || []).length})
                </Label>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() =>
                    updateActiveSectionData((p) => ({
                      ...p,
                      stats: [
                        ...(p.stats || []),
                        { value: "100%", label: "Metric" },
                      ],
                    }))
                  }
                >
                  + Add Stat
                </Button>
              </div>
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {(d.stats || []).map((st: any, idx: number) => (
                <div key={idx} className="flex gap-1.5">
                  <Input
                    value={st.value || ""}
                    placeholder="96%"
                    onChange={(e) =>
                      updateActiveSectionData((p) => {
                        const stats = [...(p.stats || [])]
                        stats[idx] = { ...stats[idx], value: e.target.value }
                        return { ...p, stats }
                      })
                    }
                    className="h-8 w-24 font-bold text-xs"
                  />
                  <Input
                    value={st.label || ""}
                    placeholder="Placements"
                    onChange={(e) =>
                      updateActiveSectionData((p) => {
                        const stats = [...(p.stats || [])]
                        stats[idx] = { ...stats[idx], label: e.target.value }
                        return { ...p, stats }
                      })
                    }
                    className="h-8 flex-1 text-xs"
                  />
                  <Button
                    type="button"
                    size="xs"
                    variant="destructive"
                    onClick={() =>
                      updateActiveSectionData((p) => ({
                        ...p,
                        stats: (p.stats || []).filter(
                          (_: unknown, i: number) => i !== idx
                        ),
                      }))
                    }
                  >
                    ×
                  </Button>
                </div>
              ))}
            </div>
          </>
        )}

        {/* CTA STRIP VISUAL EDITOR */}
        {key === "cta" && (
          <>
            <div>
              <Label className="mb-1 block text-[11px] font-semibold">
                CTA Headline
              </Label>
              <Input
                value={d.title || ""}
                onChange={(e) =>
                  updateActiveSectionData((p) => ({
                    ...p,
                    title: e.target.value,
                  }))
                }
                className="h-8 text-xs"
              />
            </div>
            <div>
              <Label className="mb-1 block text-[11px] font-semibold">
                Subtitle (Optional)
              </Label>
              <Input
                value={d.subtitle || ""}
                onChange={(e) =>
                  updateActiveSectionData((p) => ({
                    ...p,
                    subtitle: e.target.value,
                  }))
                }
                className="h-8 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="mb-1 block text-[11px] font-semibold">
                  Button Text
                </Label>
                <Input
                  value={d.cta_text || ""}
                  onChange={(e) =>
                    updateActiveSectionData((p) => ({
                      ...p,
                      cta_text: e.target.value,
                    }))
                  }
                  className="h-8 text-xs"
                />
              </div>
              <div>
                <Label className="mb-1 block text-[11px] font-semibold">
                  Button URL
                </Label>
                <Input
                  value={d.cta_url || "#contact"}
                  onChange={(e) =>
                    updateActiveSectionData((p) => ({
                      ...p,
                      cta_url: e.target.value,
                    }))
                  }
                  className="h-8 font-mono text-xs"
                />
              </div>
            </div>
          </>
        )}

        {/* FEATURES BOTTOM VISUAL EDITOR */}
        {key === "features_bottom" && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="mb-1 block text-[11px] font-semibold">
                  Eyebrow
                </Label>
                <Input
                  value={d.eyebrow || ""}
                  onChange={(e) =>
                    updateActiveSectionData((p) => ({
                      ...p,
                      eyebrow: e.target.value,
                    }))
                  }
                  className="h-8 text-xs"
                />
              </div>
              <div>
                <Label className="mb-1 block text-[11px] font-semibold">
                  Title
                </Label>
                <Input
                  value={d.title || ""}
                  onChange={(e) =>
                    updateActiveSectionData((p) => ({
                      ...p,
                      title: e.target.value,
                    }))
                  }
                  className="h-8 text-xs"
                />
              </div>
            </div>
            <div>
              <Label className="mb-1 block text-[11px] font-semibold">
                Description
              </Label>
              <Textarea
                rows={2}
                value={d.description || ""}
                onChange={(e) =>
                  updateActiveSectionData((p) => ({
                    ...p,
                    description: e.target.value,
                  }))
                }
                className="text-xs"
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-[11px] font-semibold">
                  Highlight Bullet Pills ({(d.bullets || []).length})
                </Label>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() =>
                    updateActiveSectionData((p) => ({
                      ...p,
                      bullets: [...(p.bullets || []), "New Highlight"],
                    }))
                  }
                >
                  + Add Bullet
                </Button>
              </div>
              {(d.bullets || []).map((b: string, idx: number) => (
                <div key={idx} className="flex gap-1.5">
                  <Input
                    value={b}
                    onChange={(e) =>
                      updateActiveSectionData((p) => {
                        const bullets = [...(p.bullets || [])]
                        bullets[idx] = e.target.value
                        return { ...p, bullets }
                      })
                    }
                    className="h-8 flex-1 text-xs"
                  />
                  <Button
                    type="button"
                    size="xs"
                    variant="destructive"
                    onClick={() =>
                      updateActiveSectionData((p) => ({
                        ...p,
                        bullets: (p.bullets || []).filter(
                          (_: unknown, i: number) => i !== idx
                        ),
                      }))
                    }
                  >
                    ×
                  </Button>
                </div>
              ))}
            </div>
          </>
        )}

        {/* PLANS / SCHOLARSHIPS VISUAL EDITOR */}
        {key === "plans" && (
          <>
            <div>
              <Label className="mb-1 block text-[11px] font-semibold">
                Title
              </Label>
              <Input
                value={d.title || ""}
                onChange={(e) =>
                  updateActiveSectionData((p) => ({
                    ...p,
                    title: e.target.value,
                  }))
                }
                className="h-8 text-xs"
              />
            </div>
            <div>
              <Label className="mb-1 block text-[11px] font-semibold">
                Subtitle
              </Label>
              <Input
                value={d.subtitle || ""}
                onChange={(e) =>
                  updateActiveSectionData((p) => ({
                    ...p,
                    subtitle: e.target.value,
                  }))
                }
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <Label className="text-[11px] font-semibold">
                  Fee / Scholarship Cards ({(d.plans || []).length})
                </Label>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() =>
                    updateActiveSectionData((p) => ({
                      ...p,
                      plans: [
                        ...(p.plans || []),
                        {
                          name: "Global Immersion",
                          tag: "International",
                          icon: "ri-earth-line",
                          currency_symbol: "₹",
                          monthly: 85000,
                          annual: 160000,
                          cta_text: "Apply Now",
                          cta_url: "#contact",
                          features: ["Semester Abroad", "Global Certification"],
                        },
                      ],
                    }))
                  }
                >
                  + Add Plan
                </Button>
              </div>
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {(d.plans || []).map((pl: any, idx: number) => (
                <div
                  key={idx}
                  className="space-y-2 rounded-md border border-border bg-muted/20 p-2.5"
                >
                  <div className="flex items-center justify-between">
                    <strong className="text-[11px]">
                      Plan #{idx + 1} — {pl.name}
                    </strong>
                    <Button
                      type="button"
                      size="xs"
                      variant="destructive"
                      onClick={() =>
                        updateActiveSectionData((p) => ({
                          ...p,
                          plans: (p.plans || []).filter(
                            (_: unknown, i: number) => i !== idx
                          ),
                        }))
                      }
                    >
                      Remove
                    </Button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      value={pl.name || ""}
                      placeholder="Plan Name"
                      onChange={(e) =>
                        updateActiveSectionData((p) => {
                          const plans = [...(p.plans || [])]
                          plans[idx] = { ...plans[idx], name: e.target.value }
                          return { ...p, plans }
                        })
                      }
                      className="h-8 text-xs"
                    />
                    <Input
                      value={pl.tag || ""}
                      placeholder="Tag (e.g. Most Popular)"
                      onChange={(e) =>
                        updateActiveSectionData((p) => {
                          const plans = [...(p.plans || [])]
                          plans[idx] = { ...plans[idx], tag: e.target.value }
                          return { ...p, plans }
                        })
                      }
                      className="h-8 text-xs"
                    />
                    <Input
                      type="number"
                      value={pl.monthly ?? 0}
                      placeholder="Semester Fee"
                      onChange={(e) =>
                        updateActiveSectionData((p) => {
                          const plans = [...(p.plans || [])]
                          plans[idx] = {
                            ...plans[idx],
                            monthly: Number(e.target.value || 0),
                          }
                          return { ...p, plans }
                        })
                      }
                      className="h-8 text-xs"
                    />
                    <Input
                      type="number"
                      value={pl.annual ?? 0}
                      placeholder="Annual Fee"
                      onChange={(e) =>
                        updateActiveSectionData((p) => {
                          const plans = [...(p.plans || [])]
                          plans[idx] = {
                            ...plans[idx],
                            annual: Number(e.target.value || 0),
                          }
                          return { ...p, plans }
                        })
                      }
                      className="h-8 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="mb-1 block text-[10px] text-muted-foreground">
                      Features (one per line)
                    </Label>
                    <Textarea
                      rows={3}
                      value={(pl.features || []).join("\n")}
                      onChange={(e) =>
                        updateActiveSectionData((p) => {
                          const plans = [...(p.plans || [])]
                          plans[idx] = {
                            ...plans[idx],
                            features: e.target.value
                              .split("\n")
                              .map((s) => s.trim())
                              .filter(Boolean),
                          }
                          return { ...p, plans }
                        })
                      }
                      className="text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* FAQS VISUAL EDITOR */}
        {key === "faqs" && (
          <>
            <div>
              <Label className="mb-1 block text-[11px] font-semibold">
                Title
              </Label>
              <Input
                value={d.title || ""}
                onChange={(e) =>
                  updateActiveSectionData((p) => ({
                    ...p,
                    title: e.target.value,
                  }))
                }
                className="h-8 text-xs"
              />
            </div>
            <div>
              <Label className="mb-1 block text-[11px] font-semibold">
                Subtitle
              </Label>
              <Input
                value={d.subtitle || ""}
                onChange={(e) =>
                  updateActiveSectionData((p) => ({
                    ...p,
                    subtitle: e.target.value,
                  }))
                }
                className="h-8 text-xs"
              />
            </div>
            {(["left", "right"] as const).map((side) => (
              <div key={side} className="space-y-2 border-t border-border pt-2.5">
                <div className="flex items-center justify-between">
                  <Label className="text-[11px] font-semibold capitalize">
                    {side} Column FAQs ({(d[side] || []).length})
                  </Label>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() =>
                      updateActiveSectionData((p) => ({
                        ...p,
                        [side]: [
                          ...(p[side] || []),
                          {
                            q: "New Question?",
                            a: "Answer details here.",
                          },
                        ],
                      }))
                    }
                  >
                    + Add FAQ
                  </Button>
                </div>
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {(d[side] || []).map((faq: any, idx: number) => (
                  <div
                    key={idx}
                    className="space-y-1.5 rounded border border-border bg-muted/20 p-2"
                  >
                    <div className="flex gap-1.5">
                      <Input
                        value={faq.q || ""}
                        placeholder="Question"
                        onChange={(e) =>
                          updateActiveSectionData((p) => {
                            const list = [...(p[side] || [])]
                            list[idx] = { ...list[idx], q: e.target.value }
                            return { ...p, [side]: list }
                          })
                        }
                        className="h-8 flex-1 font-semibold text-xs"
                      />
                      <Button
                        type="button"
                        size="xs"
                        variant="destructive"
                        onClick={() =>
                          updateActiveSectionData((p) => ({
                            ...p,
                            [side]: (p[side] || []).filter(
                              (_: unknown, i: number) => i !== idx
                            ),
                          }))
                        }
                      >
                        ×
                      </Button>
                    </div>
                    <Textarea
                      rows={2}
                      value={faq.a || ""}
                      placeholder="Answer"
                      onChange={(e) =>
                        updateActiveSectionData((p) => {
                          const list = [...(p[side] || [])]
                          list[idx] = { ...list[idx], a: e.target.value }
                          return { ...p, [side]: list }
                        })
                      }
                      className="text-xs"
                    />
                  </div>
                ))}
              </div>
            ))}
          </>
        )}

        {/* REVIEWS VISUAL EDITOR */}
        {key === "reviews" && (
          <>
            <div>
              <Label className="mb-1 block text-[11px] font-semibold">
                Section Headline
              </Label>
              <Input
                value={d.headline || ""}
                onChange={(e) =>
                  updateActiveSectionData((p) => ({
                    ...p,
                    headline: e.target.value,
                  }))
                }
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-[11px] font-semibold">
                  Testimonials ({(d.slides || []).length})
                </Label>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() =>
                    updateActiveSectionData((p) => ({
                      ...p,
                      slides: [
                        ...(p.slides || []),
                        {
                          text: "Great learning atmosphere and placement guidance!",
                          author: "Student Name",
                          meta: "Program / Batch",
                        },
                      ],
                    }))
                  }
                >
                  + Add Testimonial
                </Button>
              </div>
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {(d.slides || []).map((sl: any, idx: number) => (
                <div
                  key={idx}
                  className="space-y-1.5 rounded border border-border bg-muted/20 p-2.5"
                >
                  <Textarea
                    rows={2}
                    value={sl.text || ""}
                    placeholder="Quote..."
                    onChange={(e) =>
                      updateActiveSectionData((p) => {
                        const slides = [...(p.slides || [])]
                        slides[idx] = { ...slides[idx], text: e.target.value }
                        return { ...p, slides }
                      })
                    }
                    className="text-xs"
                  />
                  <div className="flex gap-1.5">
                    <Input
                      value={sl.author || ""}
                      placeholder="Author Name"
                      onChange={(e) =>
                        updateActiveSectionData((p) => {
                          const slides = [...(p.slides || [])]
                          slides[idx] = {
                            ...slides[idx],
                            author: e.target.value,
                          }
                          return { ...p, slides }
                        })
                      }
                      className="h-8 flex-1 text-xs"
                    />
                    <Input
                      value={sl.meta || ""}
                      placeholder="Batch / Role"
                      onChange={(e) =>
                        updateActiveSectionData((p) => {
                          const slides = [...(p.slides || [])]
                          slides[idx] = { ...slides[idx], meta: e.target.value }
                          return { ...p, slides }
                        })
                      }
                      className="h-8 flex-1 text-xs"
                    />
                    <Button
                      type="button"
                      size="xs"
                      variant="destructive"
                      onClick={() =>
                        updateActiveSectionData((p) => ({
                          ...p,
                          slides: (p.slides || []).filter(
                            (_: unknown, i: number) => i !== idx
                          ),
                        }))
                      }
                    >
                      ×
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* COUNTERS VISUAL EDITOR */}
        {key === "counter" && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-[11px] font-semibold">
                Counters ({(d.counters || []).length})
              </Label>
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() =>
                  updateActiveSectionData((p) => ({
                    ...p,
                    counters: [
                      ...(p.counters || []),
                      { target: 50, suffix: "+", label: "Metric" },
                    ],
                  }))
                }
              >
                + Add Counter
              </Button>
            </div>
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {(d.counters || []).map((c: any, idx: number) => (
              <div key={idx} className="flex gap-1.5">
                <Input
                  type="number"
                  value={c.target ?? 0}
                  placeholder="100"
                  onChange={(e) =>
                    updateActiveSectionData((p) => {
                      const counters = [...(p.counters || [])]
                      counters[idx] = {
                        ...counters[idx],
                        target: Number(e.target.value || 0),
                      }
                      return { ...p, counters }
                    })
                  }
                  className="h-8 w-20 text-xs"
                />
                <Input
                  value={c.suffix || ""}
                  placeholder="+ / k"
                  onChange={(e) =>
                    updateActiveSectionData((p) => {
                      const counters = [...(p.counters || [])]
                      counters[idx] = {
                        ...counters[idx],
                        suffix: e.target.value,
                      }
                      return { ...p, counters }
                    })
                  }
                  className="h-8 w-16 text-xs"
                />
                <Input
                  value={c.label || ""}
                  placeholder="Label"
                  onChange={(e) =>
                    updateActiveSectionData((p) => {
                      const counters = [...(p.counters || [])]
                      counters[idx] = {
                        ...counters[idx],
                        label: e.target.value,
                      }
                      return { ...p, counters }
                    })
                  }
                  className="h-8 flex-1 text-xs"
                />
                <Button
                  type="button"
                  size="xs"
                  variant="destructive"
                  onClick={() =>
                    updateActiveSectionData((p) => ({
                      ...p,
                      counters: (p.counters || []).filter(
                        (_: unknown, i: number) => i !== idx
                      ),
                    }))
                  }
                >
                  ×
                </Button>
              </div>
            ))}
          </div>
        )}

        {/* WORK PROCESS VISUAL EDITOR */}
        {key === "work_process" && (
          <>
            <div>
              <Label className="mb-1 block text-[11px] font-semibold">
                Title
              </Label>
              <Input
                value={d.title || ""}
                onChange={(e) =>
                  updateActiveSectionData((p) => ({
                    ...p,
                    title: e.target.value,
                  }))
                }
                className="h-8 text-xs"
              />
            </div>
            <div>
              <Label className="mb-1 block text-[11px] font-semibold">
                Subtitle
              </Label>
              <Input
                value={d.subtitle || ""}
                onChange={(e) =>
                  updateActiveSectionData((p) => ({
                    ...p,
                    subtitle: e.target.value,
                  }))
                }
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-[11px] font-semibold">
                  Process Steps ({(d.steps || []).length})
                </Label>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() =>
                    updateActiveSectionData((p) => ({
                      ...p,
                      steps: [
                        ...(p.steps || []),
                        {
                          icon: "ri-check-double-line",
                          title: "New Step",
                          desc: "Step description",
                        },
                      ],
                    }))
                  }
                >
                  + Add Step
                </Button>
              </div>
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {(d.steps || []).map((st: any, idx: number) => (
                <div
                  key={idx}
                  className="space-y-1.5 rounded border border-border bg-muted/20 p-2"
                >
                  <div className="flex gap-1.5">
                    <Input
                      value={st.title || ""}
                      placeholder="Step Title"
                      onChange={(e) =>
                        updateActiveSectionData((p) => {
                          const steps = [...(p.steps || [])]
                          steps[idx] = { ...steps[idx], title: e.target.value }
                          return { ...p, steps }
                        })
                      }
                      className="h-8 flex-1 text-xs"
                    />
                    <Input
                      value={st.icon || ""}
                      placeholder="ri-quill-pen-line"
                      onChange={(e) =>
                        updateActiveSectionData((p) => {
                          const steps = [...(p.steps || [])]
                          steps[idx] = { ...steps[idx], icon: e.target.value }
                          return { ...p, steps }
                        })
                      }
                      className="h-8 w-36 font-mono text-xs"
                    />
                    <Button
                      type="button"
                      size="xs"
                      variant="destructive"
                      onClick={() =>
                        updateActiveSectionData((p) => ({
                          ...p,
                          steps: (p.steps || []).filter(
                            (_: unknown, i: number) => i !== idx
                          ),
                        }))
                      }
                    >
                      ×
                    </Button>
                  </div>
                  <Input
                    value={st.desc || ""}
                    placeholder="Short description..."
                    onChange={(e) =>
                      updateActiveSectionData((p) => {
                        const steps = [...(p.steps || [])]
                        steps[idx] = { ...steps[idx], desc: e.target.value }
                        return { ...p, steps }
                      })
                    }
                    className="h-8 text-xs"
                  />
                </div>
              ))}
            </div>
          </>
        )}

        {/* TEAM VISUAL EDITOR */}
        {key === "team" && (
          <>
            <div>
              <Label className="mb-1 block text-[11px] font-semibold">
                Title
              </Label>
              <Input
                value={d.title || ""}
                onChange={(e) =>
                  updateActiveSectionData((p) => ({
                    ...p,
                    title: e.target.value,
                  }))
                }
                className="h-8 text-xs"
              />
            </div>
            <div>
              <Label className="mb-1 block text-[11px] font-semibold">
                Subtitle
              </Label>
              <Input
                value={d.subtitle || ""}
                onChange={(e) =>
                  updateActiveSectionData((p) => ({
                    ...p,
                    subtitle: e.target.value,
                  }))
                }
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-[11px] font-semibold">
                  Members ({(d.members || []).length})
                </Label>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() =>
                    updateActiveSectionData((p) => ({
                      ...p,
                      members: [
                        ...(p.members || []),
                        {
                          name: "Prof. New Member",
                          role: "Faculty Advisor",
                          avatar_url: "",
                        },
                      ],
                    }))
                  }
                >
                  + Add Member
                </Button>
              </div>
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {(d.members || []).map((m: any, idx: number) => (
                <div
                  key={idx}
                  className="space-y-1.5 rounded border border-border bg-muted/20 p-2"
                >
                  <div className="flex gap-1.5">
                    <Input
                      value={m.name || ""}
                      placeholder="Full Name"
                      onChange={(e) =>
                        updateActiveSectionData((p) => {
                          const members = [...(p.members || [])]
                          members[idx] = {
                            ...members[idx],
                            name: e.target.value,
                          }
                          return { ...p, members }
                        })
                      }
                      className="h-8 flex-1 text-xs"
                    />
                    <Input
                      value={m.role || ""}
                      placeholder="Role / Title"
                      onChange={(e) =>
                        updateActiveSectionData((p) => {
                          const members = [...(p.members || [])]
                          members[idx] = {
                            ...members[idx],
                            role: e.target.value,
                          }
                          return { ...p, members }
                        })
                      }
                      className="h-8 flex-1 text-xs"
                    />
                    <Button
                      type="button"
                      size="xs"
                      variant="destructive"
                      onClick={() =>
                        updateActiveSectionData((p) => ({
                          ...p,
                          members: (p.members || []).filter(
                            (_: unknown, i: number) => i !== idx
                          ),
                        }))
                      }
                    >
                      ×
                    </Button>
                  </div>
                  <Input
                    value={m.avatar_url || ""}
                    placeholder="Optional Avatar Image URL (https://...)"
                    onChange={(e) =>
                      updateActiveSectionData((p) => {
                        const members = [...(p.members || [])]
                        members[idx] = {
                          ...members[idx],
                          avatar_url: e.target.value,
                        }
                        return { ...p, members }
                      })
                    }
                    className="h-7 font-mono text-[11px]"
                  />
                </div>
              ))}
            </div>
          </>
        )}

        {/* VIDEO BANNER VISUAL EDITOR */}
        {key === "video_banner" && (
          <>
            <div>
              <Label className="mb-1 block text-[11px] font-semibold">
                Eyebrow
              </Label>
              <Input
                value={d.eyebrow || ""}
                onChange={(e) =>
                  updateActiveSectionData((p) => ({
                    ...p,
                    eyebrow: e.target.value,
                  }))
                }
                className="h-8 text-xs"
              />
            </div>
            <div>
              <Label className="mb-1 block text-[11px] font-semibold">
                Title
              </Label>
              <Input
                value={d.title || ""}
                onChange={(e) =>
                  updateActiveSectionData((p) => ({
                    ...p,
                    title: e.target.value,
                  }))
                }
                className="h-8 text-xs"
              />
            </div>
            <div>
              <Label className="mb-1 block text-[11px] font-semibold">
                Subtitle
              </Label>
              <Input
                value={d.subtitle || ""}
                onChange={(e) =>
                  updateActiveSectionData((p) => ({
                    ...p,
                    subtitle: e.target.value,
                  }))
                }
                className="h-8 text-xs"
              />
            </div>
            <div>
              <Label className="mb-1 block text-[11px] font-semibold">
                YouTube / Vimeo Embed URL
              </Label>
              <Input
                value={d.video_url || ""}
                placeholder="https://www.youtube.com/embed/..."
                onChange={(e) =>
                  updateActiveSectionData((p) => ({
                    ...p,
                    video_url: e.target.value,
                  }))
                }
                className="h-8 font-mono text-xs"
              />
            </div>
          </>
        )}

        {/* CONTACT / LEAD CAPTURE VISUAL EDITOR */}
        {key === "contact" && (
          <>
            <div>
              <Label className="mb-1 block text-[11px] font-semibold">
                Section Title
              </Label>
              <Input
                value={d.title || ""}
                onChange={(e) =>
                  updateActiveSectionData((p) => ({
                    ...p,
                    title: e.target.value,
                  }))
                }
                className="h-8 text-xs"
              />
            </div>
            <div>
              <Label className="mb-1 block text-[11px] font-semibold">
                Subtitle
              </Label>
              <Input
                value={d.subtitle || ""}
                onChange={(e) =>
                  updateActiveSectionData((p) => ({
                    ...p,
                    subtitle: e.target.value,
                  }))
                }
                className="h-8 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="mb-1 block text-[11px] font-semibold">
                  Phone Number
                </Label>
                <Input
                  value={d.phone || ""}
                  placeholder="+91 98765 43210"
                  onChange={(e) =>
                    updateActiveSectionData((p) => ({
                      ...p,
                      phone: e.target.value,
                    }))
                  }
                  className="h-8 text-xs"
                />
              </div>
              <div>
                <Label className="mb-1 block text-[11px] font-semibold">
                  Admissions Email
                </Label>
                <Input
                  value={d.email || ""}
                  placeholder="admissions@institute.edu.in"
                  onChange={(e) =>
                    updateActiveSectionData((p) => ({
                      ...p,
                      email: e.target.value,
                    }))
                  }
                  className="h-8 text-xs"
                />
              </div>
              <div>
                <Label className="mb-1 block text-[11px] font-semibold">
                  Office Hours
                </Label>
                <Input
                  value={d.hours || ""}
                  placeholder="Mon - Sat: 9 AM - 6 PM"
                  onChange={(e) =>
                    updateActiveSectionData((p) => ({
                      ...p,
                      hours: e.target.value,
                    }))
                  }
                  className="h-8 text-xs"
                />
              </div>
              <div>
                <Label className="mb-1 block text-[11px] font-semibold">
                  Submit Button Text
                </Label>
                <Input
                  value={d.submit_text || "Send Inquiry"}
                  onChange={(e) =>
                    updateActiveSectionData((p) => ({
                      ...p,
                      submit_text: e.target.value,
                    }))
                  }
                  className="h-8 text-xs"
                />
              </div>
            </div>
            <div>
              <Label className="mb-1 block text-[11px] font-semibold">
                Campus Addresses (one per line)
              </Label>
              <Textarea
                rows={2}
                value={(d.addresses || []).join("\n")}
                onChange={(e) =>
                  updateActiveSectionData((p) => ({
                    ...p,
                    addresses: e.target.value
                      .split("\n")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  }))
                }
                className="text-xs"
              />
            </div>
          </>
        )}

        {/* FOOTER VISUAL EDITOR */}
        {key === "footer" && (
          <>
            <div>
              <Label className="mb-1 block text-[11px] font-semibold">
                Footer Brand Title
              </Label>
              <Input
                value={d.brand_title || page?.title || ""}
                onChange={(e) =>
                  updateActiveSectionData((p) => ({
                    ...p,
                    brand_title: e.target.value,
                  }))
                }
                className="h-8 text-xs"
              />
            </div>
            <div>
              <Label className="mb-1 block text-[11px] font-semibold">
                About / Tagline Description
              </Label>
              <Textarea
                rows={2}
                value={d.desc || ""}
                onChange={(e) =>
                  updateActiveSectionData((p) => ({
                    ...p,
                    desc: e.target.value,
                  }))
                }
                className="text-xs"
              />
            </div>
            <div>
              <Label className="mb-1 block text-[11px] font-semibold">
                Copyright Text
              </Label>
              <Input
                value={d.copyright || ""}
                placeholder={`© ${new Date().getFullYear()} ${page?.title || "University"}. All rights reserved.`}
                onChange={(e) =>
                  updateActiveSectionData((p) => ({
                    ...p,
                    copyright: e.target.value,
                  }))
                }
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-[11px] font-semibold">
                  Link Columns ({(d.links_column || []).length})
                </Label>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() =>
                    updateActiveSectionData((p) => ({
                      ...p,
                      links_column: [
                        ...(p.links_column || []),
                        {
                          title: "Quick Links",
                          items: [{ label: "Apply Online", url: "#contact" }],
                        },
                      ],
                    }))
                  }
                >
                  + Add Column
                </Button>
              </div>
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {(d.links_column || []).map((col: any, ci: number) => (
                <div
                  key={ci}
                  className="space-y-1.5 rounded border border-border bg-muted/20 p-2"
                >
                  <div className="flex gap-1.5">
                    <Input
                      value={col.title || ""}
                      placeholder="Column Heading"
                      onChange={(e) =>
                        updateActiveSectionData((p) => {
                          const cols = [...(p.links_column || [])]
                          cols[ci] = { ...cols[ci], title: e.target.value }
                          return { ...p, links_column: cols }
                        })
                      }
                      className="h-8 flex-1 font-semibold text-xs"
                    />
                    <Button
                      type="button"
                      size="xs"
                      variant="destructive"
                      onClick={() =>
                        updateActiveSectionData((p) => ({
                          ...p,
                          links_column: (p.links_column || []).filter(
                            (_: unknown, i: number) => i !== ci
                          ),
                        }))
                      }
                    >
                      ×
                    </Button>
                  </div>
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  {(col.items || []).map((it: any, ii: number) => (
                    <div key={ii} className="flex gap-1.5">
                      <Input
                        value={it.label || ""}
                        placeholder="Label"
                        onChange={(e) =>
                          updateActiveSectionData((p) => {
                            const cols = [...(p.links_column || [])]
                            const items = [...(cols[ci].items || [])]
                            items[ii] = { ...items[ii], label: e.target.value }
                            cols[ci] = { ...cols[ci], items }
                            return { ...p, links_column: cols }
                          })
                        }
                        className="h-7 flex-1 text-xs"
                      />
                      <Input
                        value={it.url || ""}
                        placeholder="#section"
                        onChange={(e) =>
                          updateActiveSectionData((p) => {
                            const cols = [...(p.links_column || [])]
                            const items = [...(cols[ci].items || [])]
                            items[ii] = { ...items[ii], url: e.target.value }
                            cols[ci] = { ...cols[ci], items }
                            return { ...p, links_column: cols }
                          })
                        }
                        className="h-7 w-28 font-mono text-xs"
                      />
                      <Button
                        type="button"
                        size="xs"
                        variant="ghost"
                        onClick={() =>
                          updateActiveSectionData((p) => {
                            const cols = [...(p.links_column || [])]
                            cols[ci] = {
                              ...cols[ci],
                              items: (cols[ci].items || []).filter(
                                (_: unknown, idx2: number) => idx2 !== ii
                              ),
                            }
                            return { ...p, links_column: cols }
                          })
                        }
                      >
                        ×
                      </Button>
                    </div>
                  ))}
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() =>
                      updateActiveSectionData((p) => {
                        const cols = [...(p.links_column || [])]
                        cols[ci] = {
                          ...cols[ci],
                          items: [
                            ...(cols[ci].items || []),
                            { label: "New Link", url: "#" },
                          ],
                        }
                        return { ...p, links_column: cols }
                      })
                    }
                    className="w-full text-[11px]"
                  >
                    + Add Link
                  </Button>
                </div>
              ))}
            </div>
          </>
        )}

        {/* UNIVERSAL SECTION APPEARANCE OVERRIDES */}
        <div className="space-y-2.5 border-t border-border pt-3">
          <div className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
            Section Visibility &amp; Style Overrides
          </div>
          <div className="flex items-center justify-between rounded-md border border-border bg-muted/20 px-3 py-2">
            <span className="text-xs font-medium">
              Hide this section on public page
            </span>
            <Switch
              checked={Boolean(d.hidden)}
              onCheckedChange={(v) =>
                updateActiveSectionData((p) => ({ ...p, hidden: v }))
              }
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <Label className="mb-1 block text-[10px] font-semibold">
                Custom Background Color
              </Label>
              <div className="flex gap-1.5">
                <input
                  type="color"
                  value={d.bg_color || "#ffffff"}
                  onChange={(e) =>
                    updateActiveSectionData((p) => ({
                      ...p,
                      bg_color: e.target.value,
                    }))
                  }
                  className="h-8 w-10 cursor-pointer rounded border border-input p-0.5"
                />
                <Input
                  value={d.bg_color || ""}
                  placeholder="Default"
                  onChange={(e) =>
                    updateActiveSectionData((p) => ({
                      ...p,
                      bg_color: e.target.value,
                    }))
                  }
                  className="h-8 flex-1 font-mono text-xs"
                />
              </div>
            </div>
            <div>
              <Label className="mb-1 block text-[10px] font-semibold">
                Custom Text Color
              </Label>
              <div className="flex gap-1.5">
                <input
                  type="color"
                  value={d.text_color || "#0f172a"}
                  onChange={(e) =>
                    updateActiveSectionData((p) => ({
                      ...p,
                      text_color: e.target.value,
                    }))
                  }
                  className="h-8 w-10 cursor-pointer rounded border border-input p-0.5"
                />
                <Input
                  value={d.text_color || ""}
                  placeholder="Default"
                  onChange={(e) =>
                    updateActiveSectionData((p) => ({
                      ...p,
                      text_color: e.target.value,
                    }))
                  }
                  className="h-8 flex-1 font-mono text-xs"
                />
              </div>
            </div>
          </div>
          {(d.bg_color || d.text_color) && (
            <Button
              type="button"
              size="xs"
              variant="ghost"
              onClick={() =>
                updateActiveSectionData((p) => {
                  const copy = { ...p }
                  delete copy.bg_color
                  delete copy.text_color
                  return copy
                })
              }
              className="text-[11px] text-muted-foreground"
            >
              Reset section colors to template default
            </Button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-3 text-xs">
      <BreadcrumbBar
        parent="Landing Pages"
        title={`Visual Builder — ${page?.title || `Page #${params.id}`}`}
      />

      {/* TOP STUDIO TOOLBAR */}
      <Card className="flex flex-wrap items-center justify-between gap-3 p-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <Button asChild size="xs" variant="outline">
            <Link href="/landing-pages">← Pages</Link>
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold">
                {page?.title || "Landing Page"}
              </span>
              <Badge variant="outline" className="font-mono text-[10px]">
                /lp/{page?.slug}
              </Badge>
            </div>
          </div>
        </div>

        {/* QUICK NAVBAR SHOW / HIDE SWITCH + VIEWPORT CONTROLS + ACTIONS */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            onClick={() => setSelectedTarget("navbar")}
            className="flex cursor-pointer items-center gap-2 rounded-md border border-border bg-muted/30 px-3 py-1.5"
          >
            <i className="ri-layout-top-line text-[#405189]" />
            <span className="text-[11px] font-semibold">
              Navbar:{" "}
              <strong
                className={
                  pageMeta.navbar.enabled
                    ? "text-emerald-600"
                    : "text-muted-foreground"
                }
              >
                {pageMeta.navbar.enabled ? "Shown" : "Off (Hidden)"}
              </strong>
            </span>
            <Switch
              checked={pageMeta.navbar.enabled}
              onCheckedChange={handleQuickToggleNavbar}
              onClick={(e) => e.stopPropagation()}
            />
          </div>

          <div className="inline-flex rounded-md border border-border bg-muted/30 p-0.5">
            {(
              [
                { id: "desktop", icon: "ri-macbook-line", label: "Desktop" },
                { id: "tablet", icon: "ri-tablet-line", label: "Tablet" },
                { id: "mobile", icon: "ri-smartphone-line", label: "Mobile" },
              ] as const
            ).map((vp) => (
              <button
                key={vp.id}
                type="button"
                title={`${vp.label} Preview`}
                onClick={() => setViewport(vp.id)}
                className={`rounded px-2 py-1 text-xs font-medium transition ${
                  viewport === vp.id
                    ? "bg-[#405189] text-white shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <i className={vp.icon} />
              </button>
            ))}
          </div>

          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowAddModal(true)}
            className="h-8 border-[#405189]/40 text-xs font-semibold text-[#405189] hover:bg-[#405189]/10"
          >
            <i className="ri-add-line mr-1" /> Add Section
          </Button>

          <Button
            size="sm"
            disabled={saving}
            onClick={saveCurrentSelection}
            className="h-8 bg-[#0ab39c] text-xs font-semibold text-white hover:bg-[#099885]"
          >
            <i className="ri-save-3-line mr-1" />
            {saving ? "Saving..." : "Save Changes"}
          </Button>

          {page?.slug && (
            <Button
              asChild
              size="sm"
              className="h-8 bg-[#405189] text-xs font-semibold text-white hover:bg-[#364574]"
            >
              <Link href={`/lp/${page.slug}`} target="_blank">
                Live Page ↗
              </Link>
            </Button>
          )}
        </div>
      </Card>

      {/* 3-PANE MODERN STUDIO GRID */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* LEFT PANE: PAGE STRUCTURE & LAYERS */}
        <Card className="flex max-h-[78vh] flex-col gap-0 overflow-hidden p-0 shadow-xs xl:col-span-3">
          <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5">
            <span className="text-xs font-bold uppercase tracking-wide text-[#405189]">
              Page Layers ({sections.length})
            </span>
            <Button
              size="xs"
              variant="ghost"
              onClick={() => setShowAddModal(true)}
              className="h-6 text-[11px] text-[#0ab39c]"
            >
              + Add
            </Button>
          </div>

          <div className="flex-1 space-y-1.5 overflow-y-auto p-2.5">
            {/* Global Navbar Layer */}
            <div
              onClick={() => setSelectedTarget("navbar")}
              className={`flex cursor-pointer items-center justify-between rounded-md border px-2.5 py-2 transition ${
                selectedTarget === "navbar"
                  ? "border-[#405189] bg-[#405189]/10"
                  : "border-border bg-muted/20 hover:bg-muted/40"
              }`}
            >
              <div className="flex items-center gap-2">
                <i className="ri-layout-top-line text-sm text-[#405189]" />
                <div>
                  <div className="font-semibold">Top Navbar</div>
                  <div className="text-[10px] text-muted-foreground">
                    {pageMeta.navbar.enabled
                      ? `${pageMeta.navbar.links.length} links • Editable`
                      : "Hidden by default"}
                  </div>
                </div>
              </div>
              <Badge
                className={`border-0 text-[9px] ${
                  pageMeta.navbar.enabled
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-slate-200 text-slate-600"
                }`}
              >
                {pageMeta.navbar.enabled ? "ON" : "OFF"}
              </Badge>
            </div>

            {/* Global Theme Layer */}
            <div
              onClick={() => setSelectedTarget("theme")}
              className={`flex cursor-pointer items-center justify-between rounded-md border px-2.5 py-2 transition ${
                selectedTarget === "theme"
                  ? "border-[#405189] bg-[#405189]/10"
                  : "border-border bg-muted/20 hover:bg-muted/40"
              }`}
            >
              <div className="flex items-center gap-2">
                <i className="ri-palette-line text-sm text-[#0ab39c]" />
                <div>
                  <div className="font-semibold">Theme &amp; Brand Colors</div>
                  <div className="text-[10px] text-muted-foreground">
                    Global palette &amp; buttons
                  </div>
                </div>
              </div>
              <div className="flex gap-1">
                <span
                  style={{ backgroundColor: pageMeta.theme.primary_color }}
                  className="size-3.5 rounded-full border border-white shadow-2xs"
                />
                <span
                  style={{ backgroundColor: pageMeta.theme.accent_color }}
                  className="size-3.5 rounded-full border border-white shadow-2xs"
                />
              </div>
            </div>

            <div className="pt-2 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Body Sections
            </div>

            {sections.map((sec, idx) => {
              const targetId = `sec:${sec.id}`
              const isSel = selectedTarget === targetId
              const cat = SECTION_CATALOG.find(
                (c) => c.key === sec.section_key
              )
              const parsed = safeParseJson(sec.content_json).data
              return (
                <div
                  key={sec.id}
                  onClick={() => setSelectedTarget(targetId)}
                  className={`group flex cursor-pointer items-center justify-between gap-1.5 rounded-md border px-2.5 py-2 transition ${
                    isSel
                      ? "border-[#0ab39c] bg-[#0ab39c]/10"
                      : "border-border bg-background hover:bg-muted/30"
                  } ${parsed.hidden ? "opacity-55" : ""}`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="font-mono text-[10px] font-bold text-muted-foreground">
                      {idx + 1}
                    </span>
                    <i
                      className={`${cat?.icon || "ri-layout-row-line"} text-sm text-[#405189]`}
                    />
                    <div className="min-w-0">
                      <div className="truncate font-semibold">
                        {cat?.label || sec.section_key}
                      </div>
                      <div className="truncate font-mono text-[10px] text-muted-foreground">
                        {sec.section_key}
                        {parsed.hidden ? " (hidden)" : ""}
                      </div>
                    </div>
                  </div>

                  <div
                    className="flex shrink-0 items-center gap-0.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      title="Move Up"
                      disabled={idx === 0}
                      onClick={() => moveSection(idx, -1)}
                      className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      title="Move Down"
                      disabled={idx === sections.length - 1}
                      onClick={() => moveSection(idx, 1)}
                      className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      title={parsed.hidden ? "Show Section" : "Hide Section"}
                      onClick={() => toggleSectionHidden(sec)}
                      className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      <i
                        className={
                          parsed.hidden ? "ri-eye-off-line" : "ri-eye-line"
                        }
                      />
                    </button>
                    <button
                      type="button"
                      title="Duplicate Section"
                      onClick={() => duplicateSection(sec)}
                      className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      <i className="ri-file-copy-line" />
                    </button>
                    <button
                      type="button"
                      title="Delete Section"
                      onClick={() =>
                        confirmDelete({
                          title: "Delete Landing Page Section?",
                          description: `Are you sure you want to delete section "${cat?.label || sec.section_key}" (#${idx + 1})?`,
                          onConfirm: async () => {
                            await mutateCrmResourceAction({
                                resource: "landing_page_sections",
                                action: "delete",
                                id: sec.id,
                              })
                            toast.success("Section removed")
                            setSelectedTarget("navbar")
                            load(true)
                          },
                        })
                      }
                      className="rounded p-1 text-rose-500 hover:bg-rose-50"
                    >
                      <i className="ri-delete-bin-line" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </Card>

        {/* CENTER PANE: 2-WAY SYNCED VISUAL EDITOR + JSON CODE INSPECTOR */}
        <Card className="flex max-h-[78vh] flex-col gap-0 overflow-hidden p-0 shadow-xs xl:col-span-4">
          <div className="flex items-center justify-between border-b border-border px-3.5 py-2">
            <div className="min-w-0">
              <div className="truncate text-xs font-bold">
                {selectedTarget === "navbar"
                  ? "Top Navigation Bar Settings"
                  : selectedTarget === "theme"
                    ? "Theme & Brand Colors"
                    : activeCatalog?.label || activeSection?.section_key}
              </div>
              <div className="text-[10px] text-muted-foreground">
                2-way synced Visual &amp; JSON Inspector
              </div>
            </div>

            {/* VISUAL | JSON SWITCHER */}
            <div className="inline-flex rounded-md border border-border bg-muted/40 p-0.5">
              <button
                type="button"
                onClick={() => setEditorTab("visual")}
                className={`rounded px-2.5 py-1 text-[11px] font-semibold transition ${
                  editorTab === "visual"
                    ? "bg-[#405189] text-white"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Visual
              </button>
              <button
                type="button"
                onClick={() => setEditorTab("json")}
                className={`rounded px-2.5 py-1 text-[11px] font-semibold transition ${
                  editorTab === "json"
                    ? "bg-[#405189] text-white"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                JSON
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            {editorTab === "json" ? (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <Badge
                    className={`border-0 text-[10px] ${
                      jsonError
                        ? "bg-rose-100 text-rose-700"
                        : "bg-emerald-100 text-emerald-700"
                    }`}
                  >
                    {jsonError ? jsonError : "✓ Valid JSON (Synced with Visual)"}
                  </Badge>
                  <div className="flex gap-1.5">
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => {
                        const p = safeParseJson(jsonBuffer)
                        if (p.ok) {
                          setJsonBuffer(JSON.stringify(p.data, null, 2))
                        }
                      }}
                    >
                      Format JSON
                    </Button>
                    {activeCatalog && (
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() =>
                          updateActiveSectionData(() => ({
                            ...activeCatalog.preset,
                          }))
                        }
                      >
                        Reset Preset
                      </Button>
                    )}
                  </div>
                </div>

                <Textarea
                  rows={22}
                  value={jsonBuffer}
                  onChange={(e) => handleJsonTextChange(e.target.value)}
                  className="font-mono text-xs leading-relaxed"
                />
              </div>
            ) : selectedTarget === "navbar" ? (
              /* NAVBAR VISUAL EDITOR */
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 p-3">
                  <div>
                    <div className="font-bold">Show Top Navigation Bar</div>
                    <p className="text-[10px] text-muted-foreground">
                      Disabled by default. Toggle on to display editable header bar.
                    </p>
                  </div>
                  <Switch
                    checked={pageMeta.navbar.enabled}
                    onCheckedChange={(v) => updateNavbar({ enabled: v })}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <Label className="mb-1 block text-[11px] font-semibold">
                      Navbar Style
                    </Label>
                    <FormSelect
                      value={pageMeta.navbar.style}
                      onValueChange={(val) =>
                        updateNavbar({
                          style: val as LandingNavbarConfig["style"],
                        })
                      }
                      className="h-8 w-full text-xs"
                    >
                      <option value="light">Clean White</option>
                      <option value="glass">Frosted Glass</option>
                      <option value="dark">Midnight Dark</option>
                      <option value="custom">Custom Colors</option>
                    </FormSelect>
                  </div>
                  <div className="flex items-end">
                    <label className="flex h-8 w-full cursor-pointer items-center justify-between rounded-md border border-input px-2.5">
                      <span className="text-[11px] font-medium">
                        Sticky on Scroll
                      </span>
                      <Switch
                        checked={pageMeta.navbar.sticky}
                        onCheckedChange={(v) => updateNavbar({ sticky: v })}
                      />
                    </label>
                  </div>
                </div>

                {pageMeta.navbar.style === "custom" && (
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <Label className="mb-1 block text-[10px] font-semibold">
                        Navbar Background
                      </Label>
                      <input
                        type="color"
                        value={pageMeta.navbar.bg_color}
                        onChange={(e) =>
                          updateNavbar({ bg_color: e.target.value })
                        }
                        className="h-8 w-full cursor-pointer rounded border border-input p-0.5"
                      />
                    </div>
                    <div>
                      <Label className="mb-1 block text-[10px] font-semibold">
                        Navbar Text Color
                      </Label>
                      <input
                        type="color"
                        value={pageMeta.navbar.text_color}
                        onChange={(e) =>
                          updateNavbar({ text_color: e.target.value })
                        }
                        className="h-8 w-full cursor-pointer rounded border border-input p-0.5"
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <Label className="mb-1 block text-[11px] font-semibold">
                      Badge Initials
                    </Label>
                    <Input
                      value={pageMeta.navbar.brand_badge}
                      onChange={(e) =>
                        updateNavbar({ brand_badge: e.target.value })
                      }
                      placeholder="DF"
                      className="h-8 text-xs font-bold"
                    />
                  </div>
                  <div className="col-span-2">
                    <Label className="mb-1 block text-[11px] font-semibold">
                      Brand / University Name
                    </Label>
                    <Input
                      value={pageMeta.navbar.brand_text}
                      onChange={(e) =>
                        updateNavbar({ brand_text: e.target.value })
                      }
                      placeholder="Velzon University"
                      className="h-8 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label className="mb-1 block text-[11px] font-semibold">
                      Subtitle (Optional)
                    </Label>
                    <Input
                      value={pageMeta.navbar.brand_subtitle}
                      onChange={(e) =>
                        updateNavbar({ brand_subtitle: e.target.value })
                      }
                      placeholder="NAAC A+ Accredited"
                      className="h-8 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="mb-1 block text-[11px] font-semibold">
                      Logo Image URL (Optional)
                    </Label>
                    <Input
                      value={pageMeta.navbar.logo_url}
                      onChange={(e) =>
                        updateNavbar({ logo_url: e.target.value })
                      }
                      placeholder="https://.../logo.png"
                      className="h-8 font-mono text-xs"
                    />
                  </div>
                </div>

                {/*Editable Navigation Links*/}
                <div className="space-y-2 border-t border-border pt-3">
                  <div className="flex items-center justify-between">
                    <Label className="text-[11px] font-bold">
                      Navigation Menu Links ({pageMeta.navbar.links.length})
                    </Label>
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() =>
                        updateNavbar({
                          links: [
                            ...pageMeta.navbar.links,
                            { label: "FAQs", url: "#faqs" },
                          ],
                        })
                      }
                    >
                      + Add Link
                    </Button>
                  </div>

                  {pageMeta.navbar.links.map((lnk, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <Input
                        value={lnk.label}
                        placeholder="Label"
                        onChange={(e) => {
                          const links = [...pageMeta.navbar.links]
                          links[idx] = { ...links[idx], label: e.target.value }
                          updateNavbar({ links })
                        }}
                        className="h-8 flex-1 text-xs"
                      />
                      <Input
                        value={lnk.url}
                        placeholder="#section or https://..."
                        onChange={(e) => {
                          const links = [...pageMeta.navbar.links]
                          links[idx] = { ...links[idx], url: e.target.value }
                          updateNavbar({ links })
                        }}
                        className="h-8 w-32 font-mono text-xs"
                      />
                      <Button
                        type="button"
                        size="xs"
                        variant="ghost"
                        disabled={idx === 0}
                        onClick={() => {
                          const links = [...pageMeta.navbar.links]
                          const [m] = links.splice(idx, 1)
                          links.splice(idx - 1, 0, m)
                          updateNavbar({ links })
                        }}
                      >
                        ↑
                      </Button>
                      <Button
                        type="button"
                        size="xs"
                        variant="destructive"
                        onClick={() =>
                          updateNavbar({
                            links: pageMeta.navbar.links.filter(
                              (_, i) => i !== idx
                            ),
                          })
                        }
                      >
                        ×
                      </Button>
                    </div>
                  ))}
                </div>

                {/* Navbar CTA Button */}
                <div className="space-y-2.5 border-t border-border pt-3">
                  <div className="flex items-center justify-between">
                    <Label className="text-[11px] font-bold">
                      Header Action Button (CTA)
                    </Label>
                    <Switch
                      checked={pageMeta.navbar.show_cta}
                      onCheckedChange={(v) => updateNavbar({ show_cta: v })}
                    />
                  </div>
                  {pageMeta.navbar.show_cta && (
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <Label className="mb-1 block text-[10px]">
                          CTA Label
                        </Label>
                        <Input
                          value={pageMeta.navbar.cta_text}
                          onChange={(e) =>
                            updateNavbar({ cta_text: e.target.value })
                          }
                          className="h-8 text-xs"
                        />
                      </div>
                      <div>
                        <Label className="mb-1 block text-[10px]">
                          CTA Link
                        </Label>
                        <Input
                          value={pageMeta.navbar.cta_url}
                          onChange={(e) =>
                            updateNavbar({ cta_url: e.target.value })
                          }
                          className="h-8 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <Label className="mb-1 block text-[10px]">
                          Button Color
                        </Label>
                        <input
                          type="color"
                          value={pageMeta.navbar.cta_bg_color}
                          onChange={(e) =>
                            updateNavbar({ cta_bg_color: e.target.value })
                          }
                          className="h-8 w-full cursor-pointer rounded border border-input p-0.5"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : selectedTarget === "theme" ? (
              /* THEME & BRAND COLORS VISUAL EDITOR */
              <div className="space-y-4">
                <div>
                  <Label className="mb-2 block text-[11px] font-bold">
                    1-Click Curated University Palettes
                  </Label>
                  <div className="grid grid-cols-1 gap-2">
                    {THEME_PALETTES.map((pal) => (
                      <button
                        key={pal.name}
                        type="button"
                        onClick={() =>
                          updateTheme({
                            primary_color: pal.primary_color,
                            accent_color: pal.accent_color,
                            secondary_accent_color: pal.secondary_accent_color,
                          })
                        }
                        className="flex items-center justify-between rounded-md border border-border bg-muted/20 px-3 py-2 text-left hover:bg-muted/50"
                      >
                        <span className="font-semibold text-xs">
                          {pal.name}
                        </span>
                        <span className="flex gap-1.5">
                          <span
                            style={{ backgroundColor: pal.primary_color }}
                            className="size-4 rounded-full border border-white shadow-2xs"
                          />
                          <span
                            style={{ backgroundColor: pal.accent_color }}
                            className="size-4 rounded-full border border-white shadow-2xs"
                          />
                          <span
                            style={{
                              backgroundColor: pal.secondary_accent_color,
                            }}
                            className="size-4 rounded-full border border-white shadow-2xs"
                          />
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3 border-t border-border pt-3">
                  <div>
                    <Label className="mb-1 block text-[11px] font-semibold">
                      Primary Brand Color
                    </Label>
                    <div className="flex gap-2">
                      <input
                        type="color"
                        value={pageMeta.theme.primary_color}
                        onChange={(e) =>
                          updateTheme({ primary_color: e.target.value })
                        }
                        className="h-9 w-12 cursor-pointer rounded border border-input p-0.5"
                      />
                      <Input
                        value={pageMeta.theme.primary_color}
                        onChange={(e) =>
                          updateTheme({ primary_color: e.target.value })
                        }
                        className="h-9 flex-1 font-mono text-xs"
                      />
                    </div>
                  </div>
                  <div>
                    <Label className="mb-1 block text-[11px] font-semibold">
                      Accent / Highlight Color
                    </Label>
                    <div className="flex gap-2">
                      <input
                        type="color"
                        value={pageMeta.theme.accent_color}
                        onChange={(e) =>
                          updateTheme({ accent_color: e.target.value })
                        }
                        className="h-9 w-12 cursor-pointer rounded border border-input p-0.5"
                      />
                      <Input
                        value={pageMeta.theme.accent_color}
                        onChange={(e) =>
                          updateTheme({ accent_color: e.target.value })
                        }
                        className="h-9 flex-1 font-mono text-xs"
                      />
                    </div>
                  </div>
                  <div>
                    <Label className="mb-1 block text-[11px] font-semibold">
                      Secondary Button Accent Color
                    </Label>
                    <div className="flex gap-2">
                      <input
                        type="color"
                        value={pageMeta.theme.secondary_accent_color}
                        onChange={(e) =>
                          updateTheme({
                            secondary_accent_color: e.target.value,
                          })
                        }
                        className="h-9 w-12 cursor-pointer rounded border border-input p-0.5"
                      />
                      <Input
                        value={pageMeta.theme.secondary_accent_color}
                        onChange={(e) =>
                          updateTheme({
                            secondary_accent_color: e.target.value,
                          })
                        }
                        className="h-9 flex-1 font-mono text-xs"
                      />
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              renderSectionVisualFields()
            )}
          </div>

          <div className="flex items-center justify-between border-t border-border bg-muted/20 px-4 py-2.5">
            <span className="text-[10px] text-muted-foreground">
              Click any block in Live Preview to inspect
            </span>
            <Button
              size="sm"
              disabled={saving}
              onClick={saveCurrentSelection}
              className="h-8 bg-[#0ab39c] text-xs font-semibold text-white hover:bg-[#099885]"
            >
              {saving
                ? "Saving..."
                : selectedTarget === "navbar" || selectedTarget === "theme"
                  ? "Save Navbar & Theme"
                  : `Save "${activeSection?.section_key || "Section"}"`}
            </Button>
          </div>
        </Card>

        {/* RIGHT PANE: INTERACTIVE LIVE PREVIEW CANVAS */}
        <Card className="flex max-h-[78vh] flex-col gap-0 overflow-hidden bg-slate-200/70 p-0 shadow-xs xl:col-span-5">
          <div className="flex items-center justify-between border-b border-border bg-background px-3.5 py-2">
            <div className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-rose-400" />
              <span className="size-2.5 rounded-full bg-amber-400" />
              <span className="size-2.5 rounded-full bg-emerald-400" />
              <span className="ml-2 font-mono text-[11px] text-muted-foreground">
                Live Interactive Canvas ({viewport})
              </span>
            </div>
            <span className="text-[10px] text-muted-foreground">
              Click section to edit
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-3">
            <div
              className={`mx-auto overflow-hidden rounded-lg border border-slate-300 bg-white shadow-lg transition-all ${
                viewport === "mobile"
                  ? "max-w-[375px]"
                  : viewport === "tablet"
                    ? "max-w-[768px]"
                    : "w-full"
              }`}
            >
              <LandingPageRenderer
                page={page}
                sections={sections}
                metaOverride={pageMeta}
                builderMode
                selectedTarget={selectedTarget}
                onSelectTarget={(t) => setSelectedTarget(t)}
              />
            </div>
          </div>
        </Card>
      </div>

      {/* VISUAL SECTION LIBRARY MODAL */}
      <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
        <DialogContent className="max-h-[88vh] overflow-y-auto text-xs sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold">
              Add Landing Page Section
            </DialogTitle>
            <DialogDescription className="text-xs">
              Pick a pre-designed Velzon / Modern University block. Every block is customizable via both the Visual Editor and JSON.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3">
            {SECTION_CATALOG.map((entry) => (
              <button
                key={entry.key}
                type="button"
                onClick={() => addSectionFromCatalog(entry)}
                className="flex flex-col items-start gap-1.5 rounded-lg border border-border bg-background p-3 text-left transition hover:border-[#0ab39c] hover:bg-[#0ab39c]/5 hover:shadow-xs"
              >
                <div className="flex w-full items-center justify-between">
                  <span className="inline-flex size-8 items-center justify-center rounded-md bg-[#405189]/10 text-base text-[#405189]">
                    <i className={entry.icon} />
                  </span>
                  <Badge variant="outline" className="font-mono text-[9px]">
                    {entry.key}
                  </Badge>
                </div>
                <div className="font-bold text-xs">{entry.label}</div>
                <p className="text-[10px] leading-snug text-muted-foreground">
                  {entry.desc}
                </p>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {DeleteDialog}
    </div>
  )
}
