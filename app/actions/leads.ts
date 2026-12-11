"use server"

import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/prisma"
import { getOptionalSessionContext } from "@/lib/session"
import { safeBigInt, serializeData } from "@/lib/serialize"
import { buildExcelBuffer } from "@/lib/excel"

const DEFAULT_LEAD_COLUMNS = [
  "name",
  "mobile",
  "email",
  "city",
  "state",
  "institute_id",
  "programme_id",
  "faculty_id",
  "lead_source_id",
  "lead_status_id",
  "stage_id",
  "lead_score",
  "lead_assign_to",
  "next_followup_at",
  "created_at",
]

async function queryLeadsInternal(
  params: Record<string, string | undefined> = {}
) {
  const ctx = await getOptionalSessionContext()
  if (!ctx) {
    return { ok: false as const, error: "Unauthorized" }
  }

  const search = (params.search || "").trim()
  const name = (params.name || "").trim()
  const mobile = (params.mobile || "").trim()
  const email = (params.email || "").trim()
  const country = params.country || ""
  const state = params.state || ""
  const city = params.city || ""
  const instituteId =
    params.institute_id ||
    (ctx.currentInstituteId ? String(ctx.currentInstituteId) : "")
  const programmeId = params.programme_id || ""
  const courseId = params.faculty_id || params.programmes || ""
  const sourceId = params.lead_source_id || ""
  const statusId = params.lead_status_id || ""
  const subStatusId = params.lead_sub_status_id || ""
  const pipelineId = params.pipeline_id || ""
  const stageId = params.stage_id || ""
  const assignTo = params.lead_assign_to || ""
  const unassigned = params.unassigned || ""
  const dateFrom = params.date_from || ""
  const dateTo = params.date_to || ""
  const idsParam = params.ids || ""

  const andFilters: Record<string, unknown>[] = [
    { organization_id: BigInt(ctx.orgId) },
  ]

  if (!["root", "sadmin", "admin"].includes(ctx.roleSlug)) {
    if (ctx.roleSlug === "manager") {
      const team = await prisma.teams.findFirst({
        where: { head: ctx.userId, status: 1 },
      })
      const members = (team?.team_member || "")
        .split(",")
        .map((x) => Number(x.trim()))
        .filter((n) => n > 0)
      const teamIds = Array.from(new Set([ctx.userId, ...members])).map((n) =>
        BigInt(n)
      )
      andFilters.push({ lead_assign_to: { in: teamIds } })
    } else {
      andFilters.push({ lead_assign_to: BigInt(ctx.userId) })
    }
  }

  if (idsParam) {
    const idList = idsParam
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => BigInt(s))
    if (idList.length > 0) {
      andFilters.push({ id: { in: idList } })
    }
  }

  if (search) {
    andFilters.push({
      OR: [
        { name: { contains: search } },
        { mobile: { contains: search } },
        { email: { contains: search } },
      ],
    })
  }
  if (name) andFilters.push({ name: { contains: name } })
  if (mobile) andFilters.push({ mobile: { contains: mobile } })
  if (email) andFilters.push({ email: { contains: email } })
  if (country) andFilters.push({ country })
  if (state) andFilters.push({ state })
  if (city) andFilters.push({ city })
  if (instituteId) andFilters.push({ institute_id: BigInt(instituteId) })
  if (programmeId) andFilters.push({ programme_id: BigInt(programmeId) })
  if (courseId) andFilters.push({ faculty_id: BigInt(courseId) })
  if (sourceId) andFilters.push({ lead_source_id: BigInt(sourceId) })
  if (statusId) andFilters.push({ lead_status_id: BigInt(statusId) })
  if (subStatusId) andFilters.push({ lead_sub_status_id: BigInt(subStatusId) })
  if (pipelineId) andFilters.push({ pipeline_id: BigInt(pipelineId) })
  if (stageId) andFilters.push({ stage_id: BigInt(stageId) })
  if (unassigned === "1") {
    andFilters.push({
      OR: [{ lead_assign_to: BigInt(0) }, { lead_assign_to: null }],
    })
  } else if (assignTo) {
    andFilters.push({ lead_assign_to: BigInt(assignTo) })
  }
  if (dateFrom || dateTo) {
    const range: Record<string, Date> = {}
    if (dateFrom) range.gte = new Date(`${dateFrom}T00:00:00`)
    if (dateTo) range.lte = new Date(`${dateTo}T23:59:59`)
    andFilters.push({ created_at: range })
  }

  const leads = await prisma.leads.findMany({
    where: { AND: andFilters },
    orderBy: { id: "desc" },
    take: 500,
  })

  const [
    institutes,
    programs,
    courses,
    sources,
    types,
    campaigns,
    statuses,
    subStatuses,
    pipelines,
    stages,
    users,
    states,
    cities,
    orgs,
    allOrgMobiles,
  ] = await Promise.all([
    prisma.institutes.findMany({
      where: { organization_id: BigInt(ctx.orgId) },
    }),
    prisma.programs.findMany(),
    prisma.products.findMany({ where: { organization_id: ctx.orgId } }),
    prisma.lead_sources.findMany({
      where: { organization_id: BigInt(ctx.orgId) },
    }),
    prisma.lead_types.findMany({
      where: { organization_id: BigInt(ctx.orgId) },
    }),
    prisma.campaigns.findMany({ where: { organization_id: ctx.orgId } }),
    prisma.lead_statuses.findMany({
      where: {
        OR: [{ organization_id: BigInt(ctx.orgId) }, { organization_id: null }],
      },
    }),
    prisma.lead_sub_statuses.findMany({
      where: {
        OR: [{ organization_id: BigInt(ctx.orgId) }, { organization_id: null }],
      },
    }),
    prisma.pipelines.findMany({ where: { organization_id: ctx.orgId } }),
    prisma.pipeline_stages.findMany(),
    prisma.users.findMany({
      select: { id: true, first_name: true, last_name: true },
    }),
    prisma.states.findMany(),
    prisma.cities.findMany(),
    prisma.organizations.findMany({ select: { id: true, name: true } }),
    prisma.leads.findMany({
      where: { organization_id: BigInt(ctx.orgId) },
      select: {
        id: true,
        name: true,
        email: true,
        mobile: true,
        lead_campaign_id: true,
        stage_id: true,
        created_at: true,
      },
      orderBy: { id: "desc" },
    }),
  ])

  const instMap = new Map(institutes.map((i) => [Number(i.id), i.name]))
  const progMap = new Map(programs.map((p) => [Number(p.id), p.name]))
  const courseMap = new Map(courses.map((c) => [c.id, c.name || ""]))
  const srcMap = new Map(sources.map((s) => [Number(s.id), s.name]))
  const typeMap = new Map(types.map((t) => [Number(t.id), t.name]))
  const campMap = new Map(campaigns.map((c) => [c.id, c.name]))
  const statusMap = new Map(
    statuses.map((s) => [
      Number(s.id),
      { name: s.name, color: s.color || "#405189" },
    ])
  )
  const subStatusMap = new Map(subStatuses.map((s) => [Number(s.id), s.name]))
  const pipeMap = new Map(pipelines.map((p) => [p.id, p.name]))
  const stageMap = new Map(stages.map((s) => [s.id, s.name || ""]))
  const userMap = new Map(
    users.map((u) => [
      u.id,
      `${u.first_name || ""} ${u.last_name || ""}`.trim(),
    ])
  )
  const stateMap = new Map(states.map((s) => [String(s.id), s.name || ""]))
  const cityMap = new Map(cities.map((c) => [String(c.id), c.name]))
  const orgMap = new Map(orgs.map((o) => [o.id, o.name || ""]))

  const mobileGroup = new Map<string, typeof allOrgMobiles>()
  for (const row of allOrgMobiles) {
    const arr = mobileGroup.get(row.mobile) || []
    arr.push(row)
    mobileGroup.set(row.mobile, arr)
  }

  const enriched = leads.map((l) => {
    const dupsRaw = (mobileGroup.get(l.mobile) || []).filter(
      (d) => d.id !== l.id
    )
    const dupCount = dupsRaw.length
    const dupBadge = dupCount === 0 ? "P" : dupCount === 1 ? "S" : "T"
    const stInfo = l.lead_status_id
      ? statusMap.get(Number(l.lead_status_id))
      : undefined

    return {
      ...l,
      city_name: l.city ? cityMap.get(l.city) || l.city : "-",
      state_name: l.state ? stateMap.get(l.state) || l.state : "-",
      country_name:
        l.country === "1" || l.country === "India"
          ? "India"
          : l.country || "India",
      organization_name: orgMap.get(Number(l.organization_id)) || "-",
      institute_name: l.institute_id
        ? instMap.get(Number(l.institute_id)) || "-"
        : "-",
      programme_name: l.programme_id
        ? progMap.get(Number(l.programme_id)) || "-"
        : "-",
      faculty_name: l.faculty_id
        ? courseMap.get(Number(l.faculty_id)) || "-"
        : "-",
      lead_source_name: l.lead_source_id
        ? srcMap.get(Number(l.lead_source_id)) || "-"
        : "-",
      lead_campaign_name: l.lead_campaign_id
        ? campMap.get(Number(l.lead_campaign_id)) || "-"
        : "-",
      lead_type_name: l.type_id ? typeMap.get(Number(l.type_id)) || "-" : "-",
      lead_status_name: stInfo?.name || "-",
      lead_status_color: stInfo?.color || "#405189",
      lead_sub_status_name: l.lead_sub_status_id
        ? subStatusMap.get(Number(l.lead_sub_status_id)) || "-"
        : "-",
      pipeline_name: l.pipeline_id
        ? pipeMap.get(Number(l.pipeline_id)) || "-"
        : "-",
      stage_name: l.stage_id ? stageMap.get(Number(l.stage_id)) || "-" : "-",
      assigned_user_name:
        l.lead_assign_to && Number(l.lead_assign_to) > 0
          ? userMap.get(Number(l.lead_assign_to)) ||
            `User #${l.lead_assign_to}`
          : "Unassigned",
      created_by_name:
        l.created_by && Number(l.created_by) > 0
          ? userMap.get(Number(l.created_by)) || `User #${l.created_by}`
          : "System",
      duplicate_count: dupCount,
      duplicate_badge: dupBadge,
      duplicates: dupsRaw.map((d) => ({
        id: Number(d.id),
        name: d.name || "-",
        email: d.email || "-",
        campaign_name: d.lead_campaign_id
          ? campMap.get(Number(d.lead_campaign_id)) || "-"
          : "-",
        stage_name: d.stage_id ? stageMap.get(Number(d.stage_id)) || "-" : "-",
        created_at: d.created_at ? d.created_at.toISOString() : null,
      })),
    }
  })

  const rolePerms = await prisma.lead_settings.findMany({
    where: { organization_id: ctx.orgId, role_slug: ctx.roleSlug },
  })
  const mobPerm = rolePerms.find((p) => p.field === "mobile")
  const emlPerm = rolePerms.find((p) => p.field === "email")
  const isSuper = ["root", "sadmin"].includes(ctx.roleSlug)
  const canViewMobile = isSuper || (mobPerm ? Boolean(mobPerm.can_view) : true)
  const canViewEmail = isSuper || (emlPerm ? Boolean(emlPerm.can_view) : true)
  const canDownload =
    isSuper ||
    (mobPerm ? Boolean(mobPerm.can_download) : ctx.roleSlug !== "operater")

  const maskedItems = enriched.map((r) => ({
    ...r,
    mobile:
      canViewMobile || !r.mobile
        ? r.mobile
        : `${r.mobile.slice(0, 2)}******${r.mobile.slice(-2)}`,
    email:
      canViewEmail || !r.email
        ? r.email
        : r.email.replace(/^(..).*(@.*)$/, "$1***$2"),
  }))

  return {
    ok: true as const,
    maskedItems,
    fieldPermissions: { canViewMobile, canViewEmail, canDownload },
  }
}

export async function getLeadsAction(
  params: Record<string, string | undefined> = {}
) {
  const res = await queryLeadsInternal(params)
  if (!res.ok) {
    return {
      ok: false,
      error: res.error,
      items: [],
      total: 0,
      fieldPermissions: {
        canViewMobile: true,
        canViewEmail: true,
        canDownload: false,
      },
    }
  }
  return JSON.parse(
    JSON.stringify(
      serializeData({
        ok: true,
        items: res.maskedItems,
        total: res.maskedItems.length,
        fieldPermissions: res.fieldPermissions,
      })
    )
  )
}

export async function exportLeadsAction(
  params: Record<string, string | undefined> = {}
) {
  const res = await queryLeadsInternal(params)
  if (!res.ok) {
    return { ok: false, error: res.error }
  }
  if (!res.fieldPermissions.canDownload) {
    return {
      ok: false,
      error: "Export disabled for your role in Lead Settings",
    }
  }

  const format = params.export === "csv" ? "csv" : "xlsx"

  if (format === "xlsx") {
    const sheetRows = res.maskedItems.map((r) => ({
      ID: Number(r.id),
      Name: r.name || "",
      Mobile: r.mobile || "",
      Email: r.email || "",
      City: r.city_name || "",
      State: r.state_name || "",
      Institute: r.institute_name || "",
      Programme: r.programme_name || "",
      Course: r.faculty_name || "",
      Source: r.lead_source_name || "",
      Status: r.lead_status_name || "",
      "Sub Status": r.lead_sub_status_name || "",
      Pipeline: r.pipeline_name || "",
      Stage: r.stage_name || "",
      Score: Number(r.lead_score || 0),
      Weight: Number(r.lead_weight_count || 1),
      "Assigned To": r.assigned_user_name || "",
      "Created At": r.created_at ? r.created_at.toISOString() : "",
    }))
    const buf = buildExcelBuffer([{ name: "Leads Export", rows: sheetRows }])
    return {
      ok: true,
      fileName: `leads_export_${Date.now()}.xlsx`,
      contentType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      base64: Buffer.from(buf).toString("base64"),
    }
  }

  const headers = [
    "ID",
    "Name",
    "Mobile",
    "Email",
    "City",
    "State",
    "Institute",
    "Program",
    "Course",
    "Source",
    "Status",
    "Sub Status",
    "Pipeline",
    "Stage",
    "Score",
    "Assigned To",
    "Created At",
  ]
  const csvRows = [headers.join(",")]
  for (const r of res.maskedItems) {
    const vals = [
      String(r.id),
      r.name || "",
      r.mobile || "",
      r.email || "",
      r.city_name,
      r.state_name,
      r.institute_name,
      r.programme_name,
      r.faculty_name,
      r.lead_source_name,
      r.lead_status_name,
      r.lead_sub_status_name,
      r.pipeline_name,
      r.stage_name,
      String(r.lead_score || 0),
      r.assigned_user_name,
      r.created_at ? r.created_at.toISOString() : "",
    ].map((v) => `"${String(v).replace(/"/g, '""')}"`)
    csvRows.push(vals.join(","))
  }

  return {
    ok: true,
    fileName: `leads_export_${Date.now()}.csv`,
    contentType: "text/csv;charset=utf-8",
    base64: Buffer.from(csvRows.join("\n"), "utf-8").toString("base64"),
  }
}

export async function createLeadAction(body: Record<string, unknown>) {
  const ctx = await getOptionalSessionContext()
  if (!ctx) {
    return { ok: false, error: "Unauthorized" }
  }

  const now = new Date()
  const defaultPipe = await prisma.pipelines.findFirst({
    where: { organization_id: ctx.orgId },
    orderBy: [{ is_default: "desc" }, { id: "asc" }],
  })
  const firstStage = defaultPipe
    ? await prisma.pipeline_stages.findFirst({
        where: { lead_pipeline_id: defaultPipe.id },
        orderBy: { sort_order: "asc" },
      })
    : null
  const firstStatus = await prisma.lead_statuses.findFirst({
    where: {
      OR: [{ organization_id: BigInt(ctx.orgId) }, { organization_id: null }],
    },
    orderBy: { sort_order: "asc" },
  })
  const firstSubStatus = firstStatus
    ? await prisma.lead_sub_statuses.findFirst({
        where: { lead_status_id: firstStatus.id },
        orderBy: { sort_order: "asc" },
      })
    : null

  const ownerId =
    body.lead_assign_to !== undefined && body.lead_assign_to !== ""
      ? Number(body.lead_assign_to)
      : ctx.userId

  const lead = await prisma.leads.create({
    data: {
      name: String(body.name || "").trim() || "Unnamed Lead",
      mobile: String(body.mobile || "").trim(),
      alternate_mobile: body.alternate_mobile
        ? String(body.alternate_mobile).trim()
        : null,
      email: body.email ? String(body.email).trim() : null,
      state: body.state ? String(body.state) : null,
      city: body.city ? String(body.city) : null,
      country: body.country ? String(body.country) : "1",
      organization_id: BigInt(ctx.orgId),
      institute_id: body.institute_id
        ? BigInt(String(body.institute_id))
        : ctx.currentInstituteId
          ? BigInt(ctx.currentInstituteId)
          : null,
      programme_id: body.programme_id
        ? BigInt(String(body.programme_id))
        : null,
      faculty_id: body.faculty_id ? BigInt(String(body.faculty_id)) : null,
      application_form_id: body.application_form_id
        ? Number(body.application_form_id)
        : null,
      lead_source_id:
        body.source || body.lead_source_id
          ? BigInt(String(body.source || body.lead_source_id))
          : null,
      type_id:
        body.medium || body.type_id
          ? BigInt(String(body.medium || body.type_id))
          : null,
      lead_campaign_id:
        body.campaign || body.lead_campaign_id
          ? BigInt(String(body.campaign || body.lead_campaign_id))
          : null,
      lead_marketing_event: body.lead_marketing_event
        ? Number(body.lead_marketing_event)
        : null,
      pipeline_id: body.pipeline_id
        ? BigInt(String(body.pipeline_id))
        : defaultPipe
          ? BigInt(defaultPipe.id)
          : null,
      stage_id: body.stage_id
        ? BigInt(String(body.stage_id))
        : firstStage
          ? BigInt(firstStage.id)
          : null,
      lead_status_id: body.lead_status_id
        ? BigInt(String(body.lead_status_id))
        : (firstStatus?.id ?? null),
      lead_sub_status_id: body.lead_sub_status_id
        ? BigInt(String(body.lead_sub_status_id))
        : (firstSubStatus?.id ?? null),
      lead_score: Number(body.lead_score ?? 50),
      lead_weight_count: Number(body.lead_weight_count ?? 5),
      lead_assign_to: BigInt(ownerId),
      created_by: BigInt(ctx.userId),
      lead_registration_date: now,
      extra_fields_json: body.extra_fields
        ? JSON.stringify(body.extra_fields)
        : JSON.stringify({ upload_via: body.upload_via || "email" }),
      created_at: now,
      updated_at: now,
    },
  })

  await prisma.lead_activity_logs.create({
    data: {
      organization_id: BigInt(ctx.orgId),
      lead_id: lead.id,
      user_id: BigInt(ctx.userId),
      action: "lead_created",
      description: `Lead ${lead.name} created via ${
        body.upload_via === "whatsapp" ? "Quick Add (WhatsApp)" : "CRM Form"
      }`,
      created_at: now,
      updated_at: now,
    },
  })

  await prisma.notifications.create({
    data: {
      organization_id: BigInt(ctx.orgId),
      user_id: BigInt(ownerId || ctx.userId),
      type: "alert",
      title: `New Lead Added: ${lead.name}`,
      body: `Mobile: ${lead.mobile}${lead.email ? ` | Email: ${lead.email}` : ""}`,
      url: `/leads/${lead.id}`,
      is_read: 0,
      created_at: now,
      updated_at: now,
    },
  })

  revalidatePath("/leads")
  return serializeData({ ok: true, lead })
}

export async function storeLeadAction(payload: Record<string, unknown>) {
  const ctx = await getOptionalSessionContext()
  const name = String(payload.name || "").trim()
  const mobile = String(payload.mobile || "").trim()
  const uploadVia = payload.upload_via ? String(payload.upload_via).trim() : null
  const email = payload.email ? String(payload.email).trim() : null

  const errors: Record<string, string[]> = {}
  if (!name) errors.name = ["The name field is required."]
  if (!mobile) errors.mobile = ["The mobile field is required."]
  if (uploadVia === "email" && !email) {
    errors.email = ["The email field is required when upload_via is email."]
  }

  if (Object.keys(errors).length > 0) {
    const firstMsg = Object.values(errors)[0][0]
    return { ok: false, status: false, message: firstMsg, errors }
  }

  const orgId =
    Number(payload.organization_id) > 0
      ? Number(payload.organization_id)
      : ctx?.orgId || 1
  const now = new Date()

  const defaultPipe = await prisma.pipelines.findFirst({
    where: { organization_id: orgId },
    orderBy: [{ is_default: "desc" }, { id: "asc" }],
  })
  const resolvedPipeId =
    safeBigInt(payload.pipeline_id) ??
    (defaultPipe ? BigInt(defaultPipe.id) : null)

  const firstStage = resolvedPipeId
    ? await prisma.pipeline_stages.findFirst({
        where: { lead_pipeline_id: Number(resolvedPipeId) },
        orderBy: { sort_order: "asc" },
      })
    : null

  const firstStatus = await prisma.lead_statuses.findFirst({
    where: {
      OR: [{ organization_id: BigInt(orgId) }, { organization_id: null }],
    },
    orderBy: { sort_order: "asc" },
  })

  const extraMeta: Record<string, string> = {}
  if (payload.qualification) {
    extraMeta.qualification = String(payload.qualification)
  }
  if (uploadVia) {
    extraMeta.upload_via = uploadVia
  }

  const appFormId =
    Number(payload.application_form_id) > 0
      ? Number(payload.application_form_id)
      : null

  const assignTo =
    safeBigInt(payload.lead_assign_to) ??
    (ctx?.userId ? BigInt(ctx.userId) : BigInt(0))

  const lead = await prisma.leads.create({
    data: {
      name: name.slice(0, 150),
      mobile: mobile.slice(0, 20),
      email,
      state: payload.state ? String(payload.state) : null,
      city: payload.city ? String(payload.city) : null,
      country: payload.country ? String(payload.country) : "80",
      organization_id: BigInt(orgId),
      lead_assign_to: assignTo,
      institute_id: safeBigInt(payload.institute_id),
      programme_id: safeBigInt(payload.programme_id),
      faculty_id: safeBigInt(payload.faculty_id),
      application_form_id: appFormId,
      lead_source_id: safeBigInt(payload.source ?? payload.lead_source_id),
      lead_campaign_id: safeBigInt(
        payload.campaign ?? payload.lead_campaign_id
      ),
      type_id: safeBigInt(payload.medium ?? payload.type_id),
      lead_marketing_event:
        Number(payload.event_id ?? payload.lead_marketing_event) > 0
          ? Number(payload.event_id ?? payload.lead_marketing_event)
          : null,
      pipeline_id: resolvedPipeId,
      stage_id: firstStage ? BigInt(firstStage.id) : null,
      lead_status_id: firstStatus?.id ?? null,
      lead_score: 45,
      lead_weight_count: 5,
      lead_registration_date: now,
      extra_fields_json: JSON.stringify({
        ...extraMeta,
        upload_via: uploadVia,
      }),
      created_at: now,
      updated_at: now,
    },
  })

  if (appFormId) {
    await prisma.lead_applications.create({
      data: {
        lead_id: lead.id,
        application_form: appFormId,
        application_score: 0,
        payment_status: "pending",
        created_at: now,
      },
    })
    await prisma.application_form_responses.create({
      data: {
        lead_form_id: BigInt(appFormId),
        lead_id: Number(lead.id),
        organization_id: orgId,
        assigned_to: Number(assignTo),
        response_json: JSON.stringify({
          name,
          mobile,
          email: email || "",
          country: payload.country ? String(payload.country) : "80",
          state: payload.state ? String(payload.state) : "",
          city: payload.city ? String(payload.city) : "",
          institute: payload.institute_id ? String(payload.institute_id) : "",
          programme: payload.programme_id ? String(payload.programme_id) : "",
          course: payload.faculty_id ? String(payload.faculty_id) : "",
        }),
        fill_percentage: 20,
        current_step: 1,
        status: "draft",
        created_at: now,
        updated_at: now,
      },
    })
  }

  await prisma.lead_activity_logs.create({
    data: {
      organization_id: BigInt(orgId),
      lead_id: lead.id,
      user_id: ctx?.userId ? BigInt(ctx.userId) : null,
      action: "api_lead_created",
      description: `Lead ${name} created via Lead Create Modal`,
      created_at: now,
      updated_at: now,
    },
  })

  revalidatePath("/leads")
  return serializeData({
    ok: true,
    status: true,
    message: "Lead created successfully",
    lead_id: lead.id,
  })
}

export async function bulkMutateLeadsAction(body: Record<string, unknown>) {
  const ctx = await getOptionalSessionContext()
  if (!ctx) {
    return { ok: false, error: "Unauthorized" }
  }

  const action = String(body.action || "")
  const rawIds: Array<string | number> = Array.isArray(body.ids)
    ? body.ids
    : String(body.ids || "")
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean)

  const ids = rawIds
    .map((id) => safeBigInt(id))
    .filter((id): id is bigint => id !== null && id > BigInt(0))

  if (ids.length === 0) {
    return { ok: false, error: "No valid leads selected" }
  }

  const now = new Date()

  if (action === "delete") {
    await prisma.leads.deleteMany({
      where: { id: { in: ids }, organization_id: BigInt(ctx.orgId) },
    })
    revalidatePath("/leads")
    return {
      ok: true,
      message: `${ids.length} lead(s) deleted successfully.`,
    }
  }

  if (action === "reassign") {
    const newOwner = BigInt(String(body.reassign_to || 0))
    const reassignType =
      body.reassign_type === "remove_and_add" ? "remove_and_add" : "add_owner"
    await prisma.leads.updateMany({
      where: { id: { in: ids }, organization_id: BigInt(ctx.orgId) },
      data: { lead_assign_to: newOwner, updated_at: now },
    })
    for (const lid of ids) {
      if (newOwner > BigInt(0)) {
        await prisma.lead_assignment_logs.create({
          data: {
            lead_id: lid,
            organization_id: BigInt(ctx.orgId),
            assigned_to: newOwner,
            rule_type: reassignType,
            is_reassign: true,
            notes:
              reassignType === "remove_and_add"
                ? "Previous owner removed & new owner assigned"
                : "Owner added via Re-assign Leads",
            created_at: now,
            updated_at: now,
          },
        })
      }
      await prisma.lead_activity_logs.create({
        data: {
          organization_id: BigInt(ctx.orgId),
          lead_id: lid,
          user_id: BigInt(ctx.userId),
          action: "bulk_reassigned",
          description: `Lead reassigned to user #${newOwner} (${
            reassignType === "remove_and_add" ? "Remove & Add" : "Add Owner"
          })`,
          created_at: now,
          updated_at: now,
        },
      })
    }
    revalidatePath("/leads")
    return {
      ok: true,
      message: `${ids.length} lead(s) reassigned successfully.`,
    }
  }

  if (action === "stage") {
    const data: Record<string, unknown> = { updated_at: now }
    if (body.lead_status_id)
      data.lead_status_id = BigInt(String(body.lead_status_id))
    if (body.lead_sub_status_id)
      data.lead_sub_status_id = BigInt(String(body.lead_sub_status_id))
    if (body.stage_id) data.stage_id = BigInt(String(body.stage_id))
    if (body.followup_date)
      data.next_followup_at = new Date(String(body.followup_date))

    await prisma.leads.updateMany({
      where: { id: { in: ids }, organization_id: BigInt(ctx.orgId) },
      data,
    })

    for (const lid of ids) {
      await prisma.lead_activity_logs.create({
        data: {
          organization_id: BigInt(ctx.orgId),
          lead_id: lid,
          user_id: BigInt(ctx.userId),
          action: "bulk_stage_update",
          description: `Stage/Status updated in bulk${
            body.stage_note ? `: ${body.stage_note}` : ""
          }`,
          created_at: now,
          updated_at: now,
        },
      })
    }

    revalidatePath("/leads")
    return {
      ok: true,
      message: `Stage updated for ${ids.length} lead(s).`,
    }
  }

  if (action === "pipeline") {
    const pipelineId = safeBigInt(body.pipeline_id)
    if (!pipelineId) {
      return { ok: false, error: "Please select a target pipeline" }
    }
    const firstStage = await prisma.pipeline_stages.findFirst({
      where: { lead_pipeline_id: Number(pipelineId) },
      orderBy: { sort_order: "asc" },
    })

    await prisma.leads.updateMany({
      where: { id: { in: ids }, organization_id: BigInt(ctx.orgId) },
      data: {
        pipeline_id: pipelineId,
        stage_id: firstStage ? BigInt(firstStage.id) : undefined,
        updated_at: now,
      },
    })

    revalidatePath("/leads")
    return {
      ok: true,
      message: `${ids.length} lead(s) moved to pipeline.`,
    }
  }

  if (action === "data_update") {
    const data: Record<string, unknown> = { updated_at: now }
    if (body.institute_id) data.institute_id = BigInt(String(body.institute_id))
    if (body.programme_id) data.programme_id = BigInt(String(body.programme_id))
    if (body.course_id) data.faculty_id = BigInt(String(body.course_id))
    if (body.state_id) data.state = String(body.state_id)
    if (body.city_id) data.city = String(body.city_id)

    await prisma.leads.updateMany({
      where: { id: { in: ids }, organization_id: BigInt(ctx.orgId) },
      data,
    })

    revalidatePath("/leads")
    return {
      ok: true,
      message: `Data updated for ${ids.length} lead(s).`,
    }
  }

  if (action === "email" || action === "sms" || action === "whatsapp") {
    const targetLeads = await prisma.leads.findMany({
      where: { id: { in: ids }, organization_id: BigInt(ctx.orgId) },
    })

    for (const l of targetLeads) {
      const toAddr = action === "email" ? l.email || l.mobile : l.mobile
      await prisma.communication_logs.create({
        data: {
          organization_id: ctx.orgId,
          lead_id: l.id,
          channel: action,
          sent_by: BigInt(ctx.userId),
          to: toAddr,
          subject: String(body.subject || `${action.toUpperCase()} Broadcast`),
          content: String(
            body.message ||
              body.email_body ||
              body.sms_body ||
              body.wa_body ||
              ""
          ),
          status: "sent",
          sent_at: now,
          created_at: now,
          updated_at: now,
        },
      })
      await prisma.lead_activity_logs.create({
        data: {
          organization_id: BigInt(ctx.orgId),
          lead_id: l.id,
          user_id: BigInt(ctx.userId),
          action: `bulk_${action}`,
          description: `Bulk ${action.toUpperCase()} sent to ${toAddr}`,
          created_at: now,
          updated_at: now,
        },
      })
    }

    return {
      ok: true,
      message: `Bulk ${action.toUpperCase()} dispatched to ${targetLeads.length} lead(s).`,
    }
  }

  if (action === "event") {
    for (const lid of ids) {
      await prisma.lead_events.create({
        data: {
          lead_id: lid,
          subject: String(body.subject || "Follow up"),
          description: body.description ? String(body.description) : null,
          start_at: body.start_at ? new Date(String(body.start_at)) : now,
          end_at: body.end_at ? new Date(String(body.end_at)) : null,
          owner_id: BigInt(String(body.owner_id || ctx.userId)),
          event_type: String(body.event_type || "phone_call"),
          created_at: now,
          updated_at: now,
        },
      })
      if (body.start_at) {
        await prisma.leads.update({
          where: { id: lid },
          data: {
            next_followup_at: new Date(String(body.start_at)),
            updated_at: now,
          },
        })
      }
    }
    revalidatePath("/calendar")
    return {
      ok: true,
      message: `Follow-up event scheduled for ${ids.length} lead(s).`,
    }
  }

  if (action === "facebook" || action === "google") {
    const audienceName = String(body.audience_name || "CRM Custom Audience")
    for (const lid of ids) {
      await prisma.lead_activity_logs.create({
        data: {
          organization_id: BigInt(ctx.orgId),
          lead_id: lid,
          user_id: BigInt(ctx.userId),
          action: `sync_${action}`,
          description: `Synced to ${
            action === "facebook"
              ? "Facebook Custom Audience"
              : "Google Ads Customer Match"
          }: "${audienceName}"`,
          created_at: now,
          updated_at: now,
        },
      })
    }
    return {
      ok: true,
      message: `${ids.length} lead(s) synced to ${
        action === "facebook" ? "Facebook" : "Google Ads"
      } audience "${audienceName}".`,
    }
  }

  return { ok: false, error: "Unsupported bulk action" }
}

export async function getLeadPreferencesAction() {
  const ctx = await getOptionalSessionContext()
  if (!ctx) {
    return {
      columns: DEFAULT_LEAD_COLUMNS,
      savedFilters: [],
    }
  }

  const [colSetting, savedFilters] = await Promise.all([
    prisma.lead_column_settings.findFirst({
      where: {
        organization_id: BigInt(ctx.orgId),
        user_id: BigInt(ctx.userId),
      },
    }),
    prisma.lead_saved_filters.findMany({
      where: {
        organization_id: ctx.orgId,
        user_id: BigInt(ctx.userId),
      },
      orderBy: [{ is_default: "desc" }, { id: "desc" }],
    }),
  ])

  let columns = DEFAULT_LEAD_COLUMNS
  if (colSetting?.columns_json) {
    try {
      const parsed = JSON.parse(colSetting.columns_json)
      if (Array.isArray(parsed) && parsed.length > 0) {
        columns = parsed
      }
    } catch {
      // keep default
    }
  }

  return serializeData({ columns, savedFilters })
}

export async function mutateLeadPreferencesAction(
  body: Record<string, unknown>
) {
  const ctx = await getOptionalSessionContext()
  if (!ctx) {
    return { ok: false, error: "Unauthorized" }
  }

  const action = String(body.action || "")
  const now = new Date()

  if (action === "save_columns" && Array.isArray(body.columns)) {
    const existing = await prisma.lead_column_settings.findFirst({
      where: {
        organization_id: BigInt(ctx.orgId),
        user_id: BigInt(ctx.userId),
      },
    })

    if (existing) {
      await prisma.lead_column_settings.update({
        where: { id: existing.id },
        data: {
          columns_json: JSON.stringify(body.columns),
          updated_at: now,
        },
      })
    } else {
      await prisma.lead_column_settings.create({
        data: {
          organization_id: BigInt(ctx.orgId),
          user_id: BigInt(ctx.userId),
          columns_json: JSON.stringify(body.columns),
          created_at: now,
          updated_at: now,
        },
      })
    }
    return { ok: true }
  }

  if (action === "save_filter") {
    const name = String(body.name || "").trim()
    if (!name) {
      return { ok: false, error: "Filter name required" }
    }
    const created = await prisma.lead_saved_filters.create({
      data: {
        organization_id: ctx.orgId,
        user_id: BigInt(ctx.userId),
        institute_id: ctx.currentInstituteId
          ? BigInt(ctx.currentInstituteId)
          : null,
        name,
        filters_json: JSON.stringify(body.filters || {}),
        is_default: Boolean(body.is_default),
        created_at: now,
        updated_at: now,
      },
    })
    return serializeData({ ok: true, filter: created })
  }

  if (action === "make_default" && body.id) {
    await prisma.lead_saved_filters.updateMany({
      where: { organization_id: ctx.orgId, user_id: BigInt(ctx.userId) },
      data: { is_default: false },
    })
    await prisma.lead_saved_filters.update({
      where: { id: BigInt(String(body.id)) },
      data: { is_default: true, updated_at: now },
    })
    return { ok: true }
  }

  if (action === "delete_filter" && body.id) {
    await prisma.lead_saved_filters.delete({
      where: { id: BigInt(String(body.id)) },
    })
    return { ok: true }
  }

  return { ok: false, error: "Invalid action" }
}
