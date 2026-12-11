"use server"

import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/prisma"
import { safeBigInt, serializeData } from "@/lib/serialize"

function normalizePhoneTail(mobile: string | null | undefined): string {
  const digits = String(mobile || "").replace(/\D+/g, "")
  return digits.length >= 10 ? digits.slice(-10) : digits
}

export async function getPublicLandingPageAction(slugInput: string) {
  const slug = String(slugInput || "").trim()
  const page =
    (await prisma.landing_pages.findFirst({ where: { slug } })) ||
    (slug
      ? null
      : await prisma.landing_pages.findFirst({
          where: { status: 1 },
          orderBy: { id: "asc" },
        }))

  if (!page) {
    return { ok: false, page: null, sections: [] }
  }

  const sections = await prisma.landing_page_sections.findMany({
    where: { page_id: page.id },
    orderBy: { sort_order: "asc" },
  })
  return serializeData({ ok: true, page, sections })
}

export async function submitLandingPageLeadAction(
  payload: Record<string, unknown>
) {
  const mobile = String(payload.mobile || "").trim()
  const name = String(payload.name || "API Lead").trim()
  if (!mobile) {
    return { ok: false, status: false, message: "mobile is required" }
  }

  const orgId =
    Number(payload.organization_id) > 0 ? Number(payload.organization_id) : 1
  const now = new Date()

  const extraMeta: Record<string, string> = {}
  for (const k of [
    "source",
    "medium",
    "campaign",
    "upload_via",
    "source_type",
    "description",
    "page_slug",
  ]) {
    if (payload[k]) extraMeta[k] = String(payload[k])
  }

  const phoneTail = normalizePhoneTail(mobile)
  const existingLead =
    phoneTail.length >= 10
      ? await prisma.leads.findFirst({
          where: {
            organization_id: BigInt(orgId),
            mobile: { contains: phoneTail },
          },
          orderBy: { id: "desc" },
        })
      : null

  if (existingLead) {
    const nextWeight = Number(existingLead.lead_weight_count || 1) + 1
    const updated = await prisma.leads.update({
      where: { id: existingLead.id },
      data: {
        lead_weight_count: nextWeight,
        email:
          existingLead.email ||
          (payload.email ? String(payload.email) : null),
        city:
          existingLead.city || (payload.city ? String(payload.city) : null),
        updated_at: now,
      },
    })

    await prisma.lead_activity_logs.create({
      data: {
        organization_id: BigInt(orgId),
        lead_id: updated.id,
        action: "repeat_inquiry",
        description: `Repeat inquiry received for ${name} (${mobile}) — Lead Weight incremented to ${nextWeight}${
          extraMeta.page_slug ? ` via LP /lp/${extraMeta.page_slug}` : ""
        }`,
        created_at: now,
        updated_at: now,
      },
    })

    revalidatePath("/leads")
    return serializeData({
      ok: true,
      status: true,
      message: "Repeat inquiry recorded and Lead Weight incremented",
      lead_id: updated.id,
      lead_weight_count: nextWeight,
    })
  }

  const explicitPipeId = safeBigInt(payload.pipeline_id)
  const defaultPipe = explicitPipeId
    ? null
    : await prisma.pipelines.findFirst({
        where: { organization_id: orgId },
        orderBy: [{ is_default: "desc" }, { id: "asc" }],
      })

  const resolvedPipeId =
    explicitPipeId ?? (defaultPipe ? BigInt(defaultPipe.id) : null)

  const explicitStageId = safeBigInt(payload.stage_id)
  const firstStage =
    !explicitStageId && resolvedPipeId
      ? await prisma.pipeline_stages.findFirst({
          where: { lead_pipeline_id: Number(resolvedPipeId) },
          orderBy: { sort_order: "asc" },
        })
      : null

  const explicitStatusId = safeBigInt(payload.lead_status_id)
  const firstStatus = explicitStatusId
    ? null
    : await prisma.lead_statuses.findFirst({
        where: {
          OR: [{ organization_id: BigInt(orgId) }, { organization_id: null }],
        },
        orderBy: { sort_order: "asc" },
      })

  const lead = await prisma.leads.create({
    data: {
      name,
      mobile,
      alternate_mobile: payload.alternate_mobile
        ? String(payload.alternate_mobile)
        : null,
      email: payload.email ? String(payload.email) : null,
      city: payload.city ? String(payload.city) : null,
      state: payload.state ? String(payload.state) : null,
      country: payload.country ? String(payload.country) : "80",
      organization_id: BigInt(orgId),
      institute_id: safeBigInt(payload.institute_id),
      programme_id: safeBigInt(payload.programme_id),
      faculty_id: safeBigInt(payload.faculty_id),
      lead_source_id: safeBigInt(payload.lead_source_id),
      lead_campaign_id: safeBigInt(payload.lead_campaign_id),
      lead_marketing_event:
        Number(payload.lead_marketing_event) > 0
          ? Number(payload.lead_marketing_event)
          : null,
      pipeline_id: resolvedPipeId,
      stage_id:
        explicitStageId ?? (firstStage ? BigInt(firstStage.id) : null),
      lead_status_id: explicitStatusId ?? firstStatus?.id ?? null,
      lead_sub_status_id: safeBigInt(payload.lead_sub_status_id),
      lead_assign_to:
        safeBigInt(payload.lead_assign_to, BigInt(0)) ?? BigInt(0),
      lead_score: Number.isFinite(Number(payload.lead_score))
        ? Number(payload.lead_score)
        : 35,
      lead_weight_count: 1,
      lead_registration_date: now,
      extra_fields_json:
        Object.keys(extraMeta).length > 0 ? JSON.stringify(extraMeta) : null,
      created_at: now,
      updated_at: now,
    },
  })

  await prisma.lead_activity_logs.create({
    data: {
      organization_id: BigInt(orgId),
      lead_id: lead.id,
      action: "api_lead_created",
      description: `Lead ${name} captured via Landing Page${
        extraMeta.page_slug ? ` (/lp/${extraMeta.page_slug})` : ""
      }`,
      created_at: now,
      updated_at: now,
    },
  })

  revalidatePath("/leads")
  return serializeData({
    ok: true,
    status: true,
    message: "Lead captured successfully",
    lead_id: lead.id,
    lead_weight_count: 1,
  })
}
