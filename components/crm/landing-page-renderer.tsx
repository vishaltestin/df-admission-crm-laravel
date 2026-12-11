"use client"

import * as React from "react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"
import { submitLandingPageLeadAction } from "@/app/actions/public-lp"

export interface LandingNavbarLink {
  label: string
  url: string
}

export interface LandingNavbarConfig {
  enabled: boolean
  sticky: boolean
  style: "light" | "dark" | "glass" | "custom"
  brand_badge: string
  brand_text: string
  brand_subtitle: string
  logo_url: string
  bg_color: string
  text_color: string
  show_cta: boolean
  cta_text: string
  cta_url: string
  cta_bg_color: string
  links: LandingNavbarLink[]
}

export interface LandingThemeConfig {
  primary_color: string
  accent_color: string
  secondary_accent_color: string
}

export interface LandingPageMeta {
  navbar: LandingNavbarConfig
  theme: LandingThemeConfig
}

export const DEFAULT_NAVBAR_LINKS: LandingNavbarLink[] = [
  { label: "Home", url: "#hero" },
  { label: "Services", url: "#services" },
  { label: "Features", url: "#features" },
  { label: "Plans", url: "#plans" },
  { label: "Reviews", url: "#reviews" },
  { label: "Team", url: "#team" },
  { label: "Contact", url: "#contact" },
]

export function getDefaultLandingMeta(pageTitle?: string): LandingPageMeta {
  return {
    navbar: {
      // Explicitly OFF / hidden by default per requirement
      enabled: false,
      sticky: true,
      style: "light",
      brand_badge: "DF",
      brand_text: pageTitle || "Velzon Admissions Portal",
      brand_subtitle: "",
      logo_url: "",
      bg_color: "#ffffff",
      text_color: "#1e293b",
      show_cta: true,
      cta_text: "Apply Now",
      cta_url: "#contact",
      cta_bg_color: "#0ab39c",
      links: DEFAULT_NAVBAR_LINKS,
    },
    theme: {
      primary_color: "#405189",
      accent_color: "#0ab39c",
      secondary_accent_color: "#f06548",
    },
  }
}

export function parseLandingPageMeta(
  rawMeta: unknown,
  pageTitle?: string
): LandingPageMeta {
  const defaults = getDefaultLandingMeta(pageTitle)
  if (!rawMeta) return defaults

  try {
    const parsed =
      typeof rawMeta === "string" ? JSON.parse(rawMeta || "{}") : rawMeta
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return defaults
    }
    const obj = parsed as Record<string, unknown>
    const navRaw =
      obj.navbar && typeof obj.navbar === "object"
        ? (obj.navbar as Record<string, unknown>)
        : {}
    const themeRaw =
      obj.theme && typeof obj.theme === "object"
        ? (obj.theme as Record<string, unknown>)
        : {}

    const links = Array.isArray(navRaw.links)
      ? navRaw.links
          .map((item) => {
            if (!item || typeof item !== "object") return null
            const rec = item as Record<string, unknown>
            return {
              label: String(rec.label || "Link"),
              url: String(rec.url || "#"),
            }
          })
          .filter((x): x is LandingNavbarLink => Boolean(x))
      : defaults.navbar.links

    return {
      navbar: {
        // Default FALSE unless explicitly enabled === true
        enabled: navRaw.enabled === true,
        sticky: navRaw.sticky !== false,
        style:
          navRaw.style === "dark" ||
          navRaw.style === "glass" ||
          navRaw.style === "custom"
            ? navRaw.style
            : "light",
        brand_badge: String(
          navRaw.brand_badge ?? defaults.navbar.brand_badge
        ),
        brand_text: String(navRaw.brand_text || defaults.navbar.brand_text),
        brand_subtitle: String(navRaw.brand_subtitle || ""),
        logo_url: String(navRaw.logo_url || ""),
        bg_color: String(navRaw.bg_color || defaults.navbar.bg_color),
        text_color: String(navRaw.text_color || defaults.navbar.text_color),
        show_cta: navRaw.show_cta !== false,
        cta_text: String(navRaw.cta_text || defaults.navbar.cta_text),
        cta_url: String(navRaw.cta_url || defaults.navbar.cta_url),
        cta_bg_color: String(
          navRaw.cta_bg_color || defaults.navbar.cta_bg_color
        ),
        links,
      },
      theme: {
        primary_color: String(
          themeRaw.primary_color || defaults.theme.primary_color
        ),
        accent_color: String(
          themeRaw.accent_color || defaults.theme.accent_color
        ),
        secondary_accent_color: String(
          themeRaw.secondary_accent_color ||
            defaults.theme.secondary_accent_color
        ),
      },
    }
  } catch {
    return defaults
  }
}

export interface LandingSectionRecord {
  id: string | number
  section_key: string
  content_json: string
  sort_order?: number
}

interface ContactLeadFormValues {
  name: string
  mobile: string
  email: string
  city: string
  message: string
}

export function LandingPageRenderer({
  page,
  sections,
  metaOverride,
  builderMode = false,
  selectedTarget,
  onSelectTarget,
}: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  page: any
  sections: LandingSectionRecord[]
  metaOverride?: LandingPageMeta
  builderMode?: boolean
  selectedTarget?: string
  onSelectTarget?: (target: string) => void
}) {
  const [annualBilling, setAnnualBilling] = React.useState(false)
  const [openFaq, setOpenFaq] = React.useState<string>("left-0")
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false)
  const [submitted, setSubmitted] = React.useState(false)

  const contactForm = useForm<ContactLeadFormValues>({
    defaultValues: {
      name: "",
      mobile: "",
      email: "",
      city: "",
      message: "",
    },
  })

  const meta = React.useMemo(
    () => metaOverride || parseLandingPageMeta(page?.meta, page?.title),
    [metaOverride, page?.meta, page?.title]
  )
  const { navbar, theme } = meta

  async function onSubmitLead(vals: ContactLeadFormValues) {
    if (builderMode) {
      toast.info(
        "Preview Mode: On the live /lp page, submitting this form creates a CRM Lead."
      )
      return
    }
    const res = await submitLandingPageLeadAction({
      name: vals.name,
      mobile: vals.mobile,
      email: vals.email,
      city: vals.city,
      description: vals.message,
      campaign: page?.campaign_id ? String(page.campaign_id) : undefined,
      page_slug: page?.slug || "",
      upload_via: "landing_page",
    })
    if (res.ok) {
      setSubmitted(true)
      contactForm.reset()
      toast.success("Thank you! Our admissions team will contact you shortly.")
    } else {
      toast.error("Could not submit inquiry. Please check your mobile number.")
    }
  }

  const navBgStyle: React.CSSProperties =
    navbar.style === "dark"
      ? { backgroundColor: "#0f172a", color: "#f8fafc" }
      : navbar.style === "custom"
        ? { backgroundColor: navbar.bg_color, color: navbar.text_color }
        : navbar.style === "glass"
          ? {
              backgroundColor: "rgba(255,255,255,0.86)",
              color: "#1e293b",
              backdropFilter: "blur(12px)",
            }
          : { backgroundColor: "#ffffff", color: "#1e293b" }

  return (
    <div className="min-h-screen bg-white text-slate-800">
      {/* OPTIONAL EDITABLE NAVBAR (OFF BY DEFAULT) */}
      {navbar.enabled && (
        <header
          onClick={
            builderMode && onSelectTarget
              ? (e) => {
                  e.stopPropagation()
                  onSelectTarget("navbar")
                }
              : undefined
          }
          style={navBgStyle}
          className={`${
            navbar.sticky ? "sticky top-0 z-40" : "relative"
          } border-b border-slate-200/70 transition ${
            builderMode
              ? `cursor-pointer ${
                  selectedTarget === "navbar"
                    ? "ring-2 ring-inset ring-[#0ab39c]"
                    : "hover:ring-2 hover:ring-inset hover:ring-[#405189]/40"
                }`
              : ""
          }`}
        >
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5">
            <div className="flex items-center gap-2.5">
              {navbar.logo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={navbar.logo_url}
                  alt={navbar.brand_text}
                  className="h-8 w-auto max-w-[140px] rounded object-contain"
                />
              ) : (
                <span
                  style={{ backgroundColor: theme.primary_color }}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-xs font-extrabold text-white"
                >
                  {navbar.brand_badge || "DF"}
                </span>
              )}
              <div>
                <div className="text-base font-bold leading-tight">
                  {navbar.brand_text || page?.title || "Admissions Portal"}
                </div>
                {navbar.brand_subtitle && (
                  <div className="text-[10px] opacity-70">
                    {navbar.brand_subtitle}
                  </div>
                )}
              </div>
            </div>

            <nav className="hidden items-center gap-6 text-xs font-semibold md:flex">
              {navbar.links.map((lnk, idx) => (
                <a
                  key={idx}
                  href={lnk.url || "#"}
                  onClick={
                    builderMode ? (e) => e.preventDefault() : undefined
                  }
                  className="opacity-85 transition hover:opacity-100"
                >
                  {lnk.label}
                </a>
              ))}
            </nav>

            <div className="flex items-center gap-2">
              {navbar.show_cta && (
                <a
                  href={navbar.cta_url || "#contact"}
                  onClick={
                    builderMode ? (e) => e.preventDefault() : undefined
                  }
                  style={{
                    backgroundColor: navbar.cta_bg_color || theme.accent_color,
                  }}
                  className="rounded-md px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:opacity-95"
                >
                  {navbar.cta_text || "Apply Now"}
                </a>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  setMobileMenuOpen((v) => !v)
                }}
                aria-label="Toggle navigation menu"
                className="inline-flex h-8 w-8 items-center justify-center rounded border border-current/20 md:hidden"
              >
                <i
                  className={
                    mobileMenuOpen ? "ri-close-line" : "ri-menu-line"
                  }
                />
              </button>
            </div>
          </div>

          {mobileMenuOpen && (
            <div className="border-t border-slate-200/30 px-4 py-3 md:hidden">
              <div className="flex flex-col gap-2 text-xs font-semibold">
                {navbar.links.map((lnk, idx) => (
                  <a
                    key={idx}
                    href={lnk.url || "#"}
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-1"
                  >
                    {lnk.label}
                  </a>
                ))}
              </div>
            </div>
          )}
        </header>
      )}

      {/* DYNAMIC ORDERED LANDING PAGE SECTIONS */}
      {sections.map((sec) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        let data: any = {}
        try {
          data =
            typeof sec.content_json === "string"
              ? JSON.parse(sec.content_json || "{}")
              : sec.content_json || {}
        } catch {
          data = {}
        }

        // Skip hidden sections on live public page; show dimmed in builder mode
        if (data.hidden && !builderMode) {
          return null
        }

        const secTarget = `sec:${sec.id}`
        const isSelected = builderMode && selectedTarget === secTarget
        const customSectionStyle: React.CSSProperties = {
          ...(data.bg_color ? { backgroundColor: data.bg_color } : {}),
          ...(data.text_color ? { color: data.text_color } : {}),
        }

        const wrapSection = (node: React.ReactNode) => {
          if (!builderMode) return <React.Fragment key={sec.id}>{node}</React.Fragment>
          return (
            <div
              key={sec.id}
              onClick={(e) => {
                e.stopPropagation()
                onSelectTarget?.(secTarget)
              }}
              className={`group/sec relative cursor-pointer transition ${
                data.hidden ? "opacity-45 grayscale" : ""
              } ${
                isSelected
                  ? "ring-2 ring-inset ring-[#0ab39c]"
                  : "hover:ring-2 hover:ring-inset hover:ring-[#405189]/40"
              }`}
            >
              <div
                className={`pointer-events-none absolute top-2 right-2 z-30 flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow ${
                  isSelected
                    ? "bg-[#0ab39c]"
                    : "bg-[#405189]/90 opacity-0 group-hover/sec:opacity-100"
                }`}
              >
                <span>{sec.section_key}</span>
                {data.hidden && <span>• Hidden</span>}
              </div>
              {node}
            </div>
          )
        }

        switch (sec.section_key) {
          case "hero": {
            const isLeft = data.align === "left" || Boolean(data.image_url)
            return wrapSection(
              <section
                id="hero"
                style={customSectionStyle}
                className={`relative overflow-hidden px-4 py-16 md:py-24 ${
                  data.bg_color
                    ? ""
                    : "bg-gradient-to-br from-[#eef2ff] via-white to-[#ecfdf5]"
                }`}
              >
                <div
                  className={`mx-auto max-w-6xl ${
                    isLeft && data.image_url
                      ? "grid items-center gap-10 md:grid-cols-12"
                      : ""
                  }`}
                >
                  <div
                    className={
                      isLeft && data.image_url
                        ? "text-left md:col-span-7"
                        : isLeft
                          ? "max-w-3xl text-left"
                          : "mx-auto max-w-4xl text-center"
                    }
                  >
                    <span
                      style={{
                        backgroundColor: `${theme.accent_color}18`,
                        color: theme.accent_color,
                      }}
                      className="inline-block rounded-full px-3.5 py-1 text-xs font-semibold"
                    >
                      {data.eyebrow ||
                        page?.slug?.toUpperCase() ||
                        "ADMISSIONS OPEN"}
                    </span>
                    <h1
                      className="mt-4 text-3xl font-extrabold leading-tight tracking-tight md:text-5xl"
                      style={
                        data.text_color ? { color: data.text_color } : undefined
                      }
                    >
                      {data.title ||
                        "The better way to manage your admissions with Velzon"}
                    </h1>
                    <p
                      className={`mt-4 max-w-2xl text-sm opacity-80 md:text-base ${
                        isLeft ? "" : "mx-auto"
                      }`}
                    >
                      {data.subtitle ||
                        "Fully responsive, multipurpose university admissions & student engagement portal."}
                    </p>
                    <div
                      className={`mt-7 flex flex-wrap gap-3 ${
                        isLeft ? "justify-start" : "justify-center"
                      }`}
                    >
                      {(data.primary_btn?.text ?? "Get Started") && (
                        <a
                          href={data.primary_btn?.url || "#contact"}
                          style={{ backgroundColor: theme.primary_color }}
                          className="rounded-md px-6 py-3 text-xs font-semibold text-white shadow-md transition hover:opacity-95"
                        >
                          {data.primary_btn?.text || "Get Started"} →
                        </a>
                      )}
                      {data.secondary_btn?.text !== "" && (
                        <a
                          href={data.secondary_btn?.url || "#plans"}
                          style={{
                            backgroundColor: theme.secondary_accent_color,
                          }}
                          className="rounded-md px-6 py-3 text-xs font-semibold text-white shadow-md transition hover:opacity-95"
                        >
                          {data.secondary_btn?.text || "View Plans"}
                        </a>
                      )}
                    </div>
                  </div>

                  {data.image_url && (
                    <div className="md:col-span-5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={data.image_url}
                        alt={data.title || "Hero visual"}
                        className="w-full rounded-2xl border border-slate-200/80 object-cover shadow-xl"
                      />
                    </div>
                  )}
                </div>
              </section>
            )
          }

          case "trusted":
            return wrapSection(
              <section
                style={customSectionStyle}
                className="border-y border-slate-100 bg-slate-50/70 px-4 py-8"
              >
                <div className="mx-auto max-w-6xl text-center">
                  <p className="mb-5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    {data.heading ||
                      "Trusted by top global recruiters & partner universities"}
                  </p>
                  <div className="grid grid-cols-2 items-center gap-4 sm:grid-cols-3 md:grid-cols-6">
                    {(
                      data.logos || [
                        "Amazon",
                        "Walmart",
                        "Lenovo",
                        "PayPal",
                        "Shopify",
                        "Verizon",
                      ]
                    ).map(
                      // eslint-disable-next-line @typescript-eslint/no-explicit-any
                      (logo: any, i: number) => {
                        const label =
                          typeof logo === "string" && !logo.includes("/")
                            ? logo
                            : [
                                "Amazon",
                                "Walmart",
                                "Lenovo",
                                "PayPal",
                                "Shopify",
                                "Verizon",
                              ][i % 6]
                        return (
                          <div
                            key={i}
                            className="rounded-md border border-slate-200/70 bg-white px-4 py-2.5 text-sm font-bold tracking-wide text-slate-500 shadow-2xs"
                          >
                            {label}
                          </div>
                        )
                      }
                    )}
                  </div>
                </div>
              </section>
            )

          case "services":
            return wrapSection(
              <section
                id="services"
                style={customSectionStyle}
                className="px-4 py-16"
              >
                <div className="mx-auto max-w-6xl">
                  <div className="mx-auto mb-10 max-w-2xl text-center">
                    <span
                      style={{ color: theme.accent_color }}
                      className="text-xs font-bold uppercase tracking-wider"
                    >
                      {data.eyebrow || "Our Services"}
                    </span>
                    <h2 className="mt-1 text-2xl font-bold">{data.title}</h2>
                    <p className="mt-2 text-xs opacity-75">{data.subtitle}</p>
                  </div>
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {(data.items || []).map((item: any, idx: number) => (
                      <div
                        key={idx}
                        className="group rounded-xl border border-slate-200 bg-white p-5 text-slate-800 transition hover:shadow-md"
                      >
                        <div
                          style={{
                            backgroundColor: `${theme.accent_color}1a`,
                            color: theme.accent_color,
                          }}
                          className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-lg text-xl"
                        >
                          <i className={item.icon || "ri-star-smile-line"} />
                        </div>
                        <h3 className="text-sm font-bold text-slate-900">
                          {item.title}
                        </h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                          {item.description}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            )

          case "features_top":
            return wrapSection(
              <section
                id="features"
                style={customSectionStyle}
                className="bg-slate-900 px-4 py-16 text-white"
              >
                <div className="mx-auto grid max-w-6xl items-center gap-8 md:grid-cols-2">
                  <div>
                    <span
                      style={{ color: theme.accent_color }}
                      className="text-xs font-bold uppercase tracking-wider"
                    >
                      {data.eyebrow || "Core Capabilities"}
                    </span>
                    <h2 className="mt-2 text-2xl font-bold">{data.title}</h2>
                    <p className="mt-3 text-xs leading-relaxed opacity-80">
                      {data.description}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {(data.stats || []).map((st: any, idx: number) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-white/10 bg-white/5 p-5 text-center"
                      >
                        <div
                          style={{ color: theme.accent_color }}
                          className="text-2xl font-extrabold"
                        >
                          {st.value}
                        </div>
                        <div className="mt-1 text-xs opacity-80">
                          {st.label}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            )

          case "cta":
            return wrapSection(
              <section
                style={{
                  backgroundColor: data.bg_color || theme.primary_color,
                  color: data.text_color || "#ffffff",
                }}
                className="px-4 py-12"
              >
                <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 text-center md:flex-row md:text-left">
                  <div>
                    <h3 className="text-xl font-bold">{data.title}</h3>
                    {data.subtitle && (
                      <p className="mt-1 text-xs opacity-85">{data.subtitle}</p>
                    )}
                  </div>
                  <a
                    href={data.cta_url || "#contact"}
                    style={{ backgroundColor: theme.accent_color }}
                    className="shrink-0 rounded-md px-6 py-2.5 text-xs font-semibold text-white shadow transition hover:opacity-95"
                  >
                    {data.cta_text || "Get Started"} →
                  </a>
                </div>
              </section>
            )

          case "features_bottom":
            return wrapSection(
              <section
                style={customSectionStyle}
                className="bg-slate-50 px-4 py-16"
              >
                <div className="mx-auto max-w-5xl text-center">
                  <span
                    style={{ color: theme.primary_color }}
                    className="text-xs font-bold uppercase tracking-wider"
                  >
                    {data.eyebrow || "Highlights"}
                  </span>
                  <h2 className="mt-1 text-2xl font-bold">{data.title}</h2>
                  <p className="mx-auto mt-2 max-w-2xl text-xs opacity-75">
                    {data.description}
                  </p>
                  <div className="mt-6 flex flex-wrap justify-center gap-3">
                    {(data.bullets || []).map((b: string, i: number) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 shadow-2xs"
                      >
                        <i
                          style={{ color: theme.accent_color }}
                          className="ri-checkbox-circle-fill"
                        />
                        {b}
                      </span>
                    ))}
                  </div>
                </div>
              </section>
            )

          case "plans":
            return wrapSection(
              <section
                id="plans"
                style={customSectionStyle}
                className="px-4 py-16"
              >
                <div className="mx-auto max-w-6xl">
                  <div className="text-center">
                    <h2 className="text-2xl font-bold">{data.title}</h2>
                    <p className="mt-1 text-xs opacity-75">{data.subtitle}</p>
                    <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-slate-100 p-1 text-xs">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setAnnualBilling(false)
                        }}
                        style={
                          !annualBilling
                            ? {
                                backgroundColor: theme.primary_color,
                                color: "#fff",
                              }
                            : undefined
                        }
                        className={`rounded-full px-4 py-1.5 font-semibold ${
                          !annualBilling ? "text-white" : "text-slate-600"
                        }`}
                      >
                        Semester / Monthly
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setAnnualBilling(true)
                        }}
                        style={
                          annualBilling
                            ? {
                                backgroundColor: theme.accent_color,
                                color: "#fff",
                              }
                            : undefined
                        }
                        className={`rounded-full px-4 py-1.5 font-semibold ${
                          annualBilling ? "text-white" : "text-slate-600"
                        }`}
                      >
                        Annual (Save 20%)
                      </button>
                    </div>
                  </div>
                  <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {(data.plans || []).map((pl: any, idx: number) => (
                      <div
                        key={idx}
                        className={`rounded-xl border bg-white p-6 text-slate-800 shadow-xs ${
                          idx === 1
                            ? "border-[#0ab39c] ring-2 ring-[#0ab39c]/20"
                            : "border-slate-200"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <h3 className="text-base font-bold text-slate-900">
                              {pl.name}
                            </h3>
                            <span className="text-[11px] text-slate-500">
                              {pl.tag}
                            </span>
                          </div>
                          <span
                            style={{
                              backgroundColor: `${theme.primary_color}18`,
                              color: theme.primary_color,
                            }}
                            className="flex h-10 w-10 items-center justify-center rounded-lg text-lg"
                          >
                            <i className={pl.icon || "ri-medal-line"} />
                          </span>
                        </div>
                        <div className="my-5 text-3xl font-extrabold text-slate-900">
                          {pl.currency_symbol || "₹"}
                          {annualBilling ? pl.annual : pl.monthly}
                          <span className="text-xs font-normal text-slate-400">
                            /{annualBilling ? "yr" : "sem"}
                          </span>
                        </div>
                        <ul className="space-y-2 border-t border-slate-100 pt-4 text-xs">
                          {(pl.features || []).map((f: string, fi: number) => (
                            <li key={fi} className="flex items-center gap-2">
                              <i
                                style={{ color: theme.accent_color }}
                                className="ri-check-line font-bold"
                              />
                              <span>{f}</span>
                            </li>
                          ))}
                          {(pl.disabled || []).map((d: string, di: number) => (
                            <li
                              key={`d-${di}`}
                              className="flex items-center gap-2 text-slate-400 line-through"
                            >
                              <i className="ri-close-line text-rose-400" />
                              <span>{d}</span>
                            </li>
                          ))}
                        </ul>
                        <a
                          href={pl.cta_url || "#contact"}
                          style={{ backgroundColor: theme.primary_color }}
                          className="mt-6 block w-full rounded-md py-2.5 text-center text-xs font-semibold text-white transition hover:opacity-95"
                        >
                          {pl.cta_text || "Get Started"}
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            )

          case "faqs":
            return wrapSection(
              <section
                id="faqs"
                style={customSectionStyle}
                className="bg-slate-50 px-4 py-16"
              >
                <div className="mx-auto max-w-6xl">
                  <div className="mb-8 text-center">
                    <h2 className="text-2xl font-bold">{data.title}</h2>
                    <p className="mt-1 text-xs opacity-75">{data.subtitle}</p>
                  </div>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {(["left", "right"] as const).map((side) => (
                      <div key={side} className="space-y-2.5">
                        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                        {(data[side] || []).map((faq: any, i: number) => {
                          const key = `${side}-${i}`
                          const isOpen = openFaq === key
                          return (
                            <div
                              key={key}
                              className="rounded-lg border border-slate-200 bg-white text-slate-800"
                            >
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setOpenFaq(isOpen ? "" : key)
                                }}
                                className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold text-slate-800"
                              >
                                <span>{faq.q}</span>
                                <span>{isOpen ? "−" : "+"}</span>
                              </button>
                              {isOpen && (
                                <div className="border-t border-slate-100 px-4 py-3 text-xs leading-relaxed text-slate-600">
                                  {faq.a}
                                </div>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            )

          case "reviews":
            return wrapSection(
              <section
                id="reviews"
                style={{
                  backgroundColor: data.bg_color || theme.primary_color,
                  color: data.text_color || "#ffffff",
                }}
                className="px-4 py-16"
              >
                <div className="mx-auto max-w-5xl text-center">
                  <i
                    style={{ color: theme.accent_color }}
                    className="ri-double-quotes-l text-3xl"
                  />
                  <h2 className="mt-2 text-2xl font-bold">{data.headline}</h2>
                  <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {(data.slides || []).map((sl: any, i: number) => (
                      <div
                        key={i}
                        className="rounded-xl border border-white/15 bg-white/10 p-5 text-left"
                      >
                        <p className="text-xs italic leading-relaxed opacity-95">
                          “{sl.text}”
                        </p>
                        <div className="mt-4 border-t border-white/10 pt-2.5">
                          <div className="text-xs font-bold">{sl.author}</div>
                          <div className="text-[11px] opacity-75">
                            {sl.meta}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            )

          case "counter":
            return wrapSection(
              <section
                style={customSectionStyle}
                className="border-b border-slate-100 px-4 py-12"
              >
                <div className="mx-auto grid max-w-5xl grid-cols-2 gap-6 text-center md:grid-cols-4">
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  {(data.counters || []).map((c: any, idx: number) => (
                    <div key={idx}>
                      <div
                        style={{ color: theme.primary_color }}
                        className="text-3xl font-extrabold"
                      >
                        {c.target}
                        {c.suffix || ""}
                      </div>
                      <div className="mt-1 text-xs opacity-75">{c.label}</div>
                    </div>
                  ))}
                </div>
              </section>
            )

          case "work_process":
            return wrapSection(
              <section
                style={customSectionStyle}
                className="px-4 py-16"
              >
                <div className="mx-auto max-w-5xl text-center">
                  <span
                    style={{ color: theme.accent_color }}
                    className="text-xs font-bold uppercase tracking-wider"
                  >
                    {data.eyebrow || "Work Process"}
                  </span>
                  <h2 className="mt-1 text-2xl font-bold">{data.title}</h2>
                  <p className="mt-1 text-xs opacity-75">{data.subtitle}</p>
                  <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {(data.steps || []).map((st: any, idx: number) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-slate-200 bg-white p-6 text-slate-800"
                      >
                        <div
                          style={{
                            backgroundColor: `${theme.primary_color}18`,
                            color: theme.primary_color,
                          }}
                          className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full text-xl"
                        >
                          <i className={st.icon || "ri-check-double-line"} />
                        </div>
                        <h3 className="text-sm font-bold text-slate-900">
                          {st.title}
                        </h3>
                        <p className="mt-1 text-xs text-slate-500">{st.desc}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            )

          case "team":
            return wrapSection(
              <section
                id="team"
                style={customSectionStyle}
                className="bg-slate-50 px-4 py-16"
              >
                <div className="mx-auto max-w-6xl text-center">
                  <h2 className="text-2xl font-bold">{data.title}</h2>
                  <p className="mt-1 text-xs opacity-75">{data.subtitle}</p>
                  <div className="mt-8 grid grid-cols-2 gap-5 md:grid-cols-4">
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {(data.members || []).map((m: any, idx: number) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-slate-200 bg-white p-5 text-slate-800 shadow-2xs"
                      >
                        {m.avatar_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={m.avatar_url}
                            alt={m.name}
                            className="mx-auto h-16 w-16 rounded-full object-cover"
                          />
                        ) : (
                          <div
                            style={{ backgroundColor: theme.primary_color }}
                            className="mx-auto flex h-16 w-16 items-center justify-center rounded-full text-lg font-bold text-white"
                          >
                            {(m.name || "U")
                              .split(" ")
                              .map((w: string) => w[0])
                              .join("")
                              .slice(0, 2)}
                          </div>
                        )}
                        <h4 className="mt-3 text-sm font-bold text-slate-900">
                          {m.name}
                        </h4>
                        <p className="text-xs text-slate-500">{m.role}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            )

          case "video_banner":
            return wrapSection(
              <section
                style={customSectionStyle}
                className="bg-slate-900 px-4 py-16 text-white"
              >
                <div className="mx-auto max-w-5xl text-center">
                  <span
                    style={{ color: theme.accent_color }}
                    className="text-xs font-bold uppercase tracking-wider"
                  >
                    {data.eyebrow || "Campus Tour"}
                  </span>
                  <h2 className="mt-1 text-2xl font-bold">
                    {data.title || "Experience Campus Life"}
                  </h2>
                  {data.subtitle && (
                    <p className="mx-auto mt-2 max-w-2xl text-xs opacity-80">
                      {data.subtitle}
                    </p>
                  )}
                  {data.video_url ? (
                    <div className="mt-8 aspect-video overflow-hidden rounded-2xl border border-white/15 bg-black shadow-2xl">
                      <iframe
                        src={data.video_url}
                        title={data.title || "Campus Video"}
                        className="h-full w-full"
                        allowFullScreen
                      />
                    </div>
                  ) : (
                    <div className="mt-8 flex aspect-video items-center justify-center rounded-2xl border border-dashed border-white/25 bg-white/5 text-xs opacity-75">
                      Add an embed video URL in the Visual Editor to display campus tour video
                    </div>
                  )}
                </div>
              </section>
            )

          case "contact":
            return wrapSection(
              <section
                id="contact"
                style={customSectionStyle}
                className="px-4 py-16"
              >
                <div className="mx-auto grid max-w-6xl gap-8 md:grid-cols-12">
                  <div className="space-y-4 md:col-span-5">
                    <h2 className="text-2xl font-bold">
                      {data.title || "Get In Touch"}
                    </h2>
                    <p className="text-xs leading-relaxed opacity-75">
                      {data.subtitle}
                    </p>
                    <div className="space-y-2 pt-2 text-xs opacity-85">
                      {(data.addresses || []).map((addr: string, i: number) => (
                        <div key={i} className="flex items-start gap-2">
                          <i
                            style={{ color: theme.accent_color }}
                            className="ri-map-pin-line mt-0.5"
                          />
                          <span>{addr}</span>
                        </div>
                      ))}
                      {data.phone && (
                        <div className="flex items-center gap-2">
                          <i
                            style={{ color: theme.accent_color }}
                            className="ri-phone-line"
                          />
                          <span>{data.phone}</span>
                        </div>
                      )}
                      {data.email && (
                        <div className="flex items-center gap-2">
                          <i
                            style={{ color: theme.accent_color }}
                            className="ri-mail-line"
                          />
                          <span>{data.email}</span>
                        </div>
                      )}
                      {data.hours && (
                        <div className="flex items-center gap-2">
                          <i
                            style={{ color: theme.accent_color }}
                            className="ri-time-line"
                          />
                          <span>{data.hours}</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-6 text-slate-800 shadow-sm md:col-span-7">
                    {submitted ? (
                      <div
                        style={{ color: theme.accent_color }}
                        className="py-8 text-center text-sm font-semibold"
                      >
                        ✓ Thank you! Your inquiry has been recorded in our Admissions CRM.
                      </div>
                    ) : (
                      <form
                        onSubmit={contactForm.handleSubmit(onSubmitLead)}
                        onClick={(e) => builderMode && e.stopPropagation()}
                        className="space-y-3 text-xs"
                      >
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <Input
                            required
                            placeholder="Your Full Name *"
                            {...contactForm.register("name", {
                              required: true,
                            })}
                            className="h-9 border-slate-300 bg-white text-xs text-slate-900"
                          />
                          <Input
                            required
                            placeholder="Mobile Number *"
                            {...contactForm.register("mobile", {
                              required: true,
                            })}
                            className="h-9 border-slate-300 bg-white text-xs text-slate-900"
                          />
                          <Input
                            type="email"
                            placeholder="Email Address"
                            {...contactForm.register("email")}
                            className="h-9 border-slate-300 bg-white text-xs text-slate-900"
                          />
                          <Input
                            placeholder="City"
                            {...contactForm.register("city")}
                            className="h-9 border-slate-300 bg-white text-xs text-slate-900"
                          />
                        </div>
                        <Textarea
                          rows={3}
                          placeholder="Your Message / Preferred Program..."
                          {...contactForm.register("message")}
                          className="border-slate-300 bg-white text-xs text-slate-900"
                        />
                        <Button
                          type="submit"
                          style={{ backgroundColor: theme.accent_color }}
                          className="h-10 px-6 font-semibold text-white hover:opacity-95"
                        >
                          {data.submit_text || "Send Inquiry"}
                        </Button>
                      </form>
                    )}
                  </div>
                </div>
              </section>
            )

          case "footer":
            return wrapSection(
              <footer
                style={customSectionStyle}
                className="bg-slate-900 px-4 py-12 text-xs text-slate-400"
              >
                <div className="mx-auto grid max-w-6xl gap-8 md:grid-cols-4">
                  <div>
                    <div className="text-base font-bold text-white">
                      {data.brand_title || page?.title || "Velzon"}
                    </div>
                    <p className="mt-2 leading-relaxed">{data.desc}</p>
                  </div>
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  {(data.links_column || []).map((col: any, ci: number) => (
                    <div key={ci}>
                      <h5 className="mb-3 font-semibold text-white">
                        {col.title}
                      </h5>
                      <ul className="space-y-2">
                        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                        {(col.items || []).map((it: any, ii: number) => (
                          <li key={ii}>
                            <a href={it.url || "#"} className="hover:text-white">
                              {it.label}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
                <div className="mx-auto mt-8 max-w-6xl border-t border-slate-800 pt-6 text-center text-[11px]">
                  {data.copyright ||
                    `© ${new Date().getFullYear()} ${page?.title || "Digital Fueled LMS CRM"}. All rights reserved.`}
                </div>
              </footer>
            )

          default:
            return null
        }
      })}
    </div>
  )
}
