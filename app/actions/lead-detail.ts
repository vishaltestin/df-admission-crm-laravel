"use server"

import { revalidatePath } from "next/cache"
import fs from "node:fs/promises"
import path from "node:path"
import { prisma } from "@/lib/prisma"
import { getOptionalSessionContext } from "@/lib/session"
import { safeBigInt, serializeData } from "@/lib/serialize"

function actionJson(payload: unknown, init?: { status?: number }) {
  const statusCode = init?.status ?? 200
  const serialized = serializeData(payload)
  const obj =
    serialized && typeof serialized === "object" && !Array.isArray(serialized)
      ? (serialized as Record<string, unknown>)
      : { data: serialized }
  const ok = obj.ok !== undefined ? Boolean(obj.ok) : statusCode >= 200 && statusCode < 400
  return JSON.parse(JSON.stringify({ ok, status_code: statusCode, ...obj }))
}
import { computeLeadScoreSummary } from "@/lib/lead-scoring"

export async function getLeadDetailAction(leadIdInput: string | number) {
  const ctx = await getOptionalSessionContext()
  if (!ctx) {
    return actionJson({ error: "Unauthorized" }, { status: 401 })
  }

  const id = String(leadIdInput ?? "")
  const leadId = safeBigInt(id)
  if (!leadId) {
    return actionJson({ error: "Invalid lead ID" }, { status: 400 })
  }

  const lead = await prisma.leads.findFirst({
    where: { id: leadId, organization_id: BigInt(ctx.orgId) },
  })
  if (!lead) {
    return actionJson({ error: "Lead not found" }, { status: 404 })
  }

  const [
    notes,
    events,
    comms,
    timeline,
    docs,
    queries,
    calls,
    appRecord,
    appResponse,
    appForm,
    users,
    registers,
    organization,
    stages,
    verification,
    coupons,
  ] = await Promise.all([
    prisma.lead_notes.findMany({
      where: { lead_id: leadId },
      orderBy: { id: "desc" },
    }),
    prisma.lead_events.findMany({
      where: { lead_id: leadId },
      orderBy: { id: "desc" },
    }),
    prisma.communication_logs.findMany({
      where: { lead_id: leadId },
      orderBy: { id: "desc" },
    }),
    prisma.lead_activity_logs.findMany({
      where: { lead_id: leadId },
      orderBy: { id: "desc" },
    }),
    prisma.lead_documents.findMany({
      where: { lead_id: leadId },
      orderBy: { id: "desc" },
    }),
    prisma.lead_queries.findMany({
      where: { lead_id: Number(leadId) },
      orderBy: { id: "desc" },
    }),
    prisma.call_logs.findMany({
      where: { lead_id: leadId },
      orderBy: { id: "desc" },
    }),
    prisma.lead_applications.findFirst({
      where: { lead_id: leadId },
      orderBy: { id: "desc" },
    }),
    prisma.application_form_responses.findFirst({
      where: { lead_id: Number(leadId) },
      orderBy: { id: "desc" },
    }),
    lead.application_form_id
      ? prisma.application_forms.findUnique({
          where: { id: BigInt(lead.application_form_id) },
        })
      : Promise.resolve(null),
    prisma.users.findMany({
      select: { id: true, first_name: true, last_name: true, email: true },
    }),
    prisma.registers.findMany({
      select: { user_id: true, mobile: true, first_name: true, last_name: true, email: true },
    }),
    prisma.organizations.findUnique({
      where: { id: Number(lead.organization_id) },
    }),
    lead.pipeline_id
      ? prisma.pipeline_stages.findMany({
          where: { lead_pipeline_id: Number(lead.pipeline_id) },
          orderBy: { sort_order: "asc" },
        })
      : prisma.pipeline_stages.findMany({ orderBy: { sort_order: "asc" } }),
    prisma.lead_verifications.findFirst({ where: { lead_id: leadId } }),
    prisma.coupons.findMany({
      where: { organization_id: BigInt(ctx.orgId), status: 1 },
      orderBy: { id: "desc" },
    }),
  ])

  const queryIds = queries.map((q) => q.id)
  const queryMessages = queryIds.length
    ? await prisma.lead_query_messages.findMany({
        where: { query_id: { in: queryIds } },
        orderBy: { id: "asc" },
      })
    : []

  const userMap = new Map(
    users.map((u) => [
      u.id,
      {
        name: `${u.first_name || ""} ${u.last_name || ""}`.trim() || u.email,
        email: u.email,
      },
    ])
  )

  const mappedTimeline = timeline.map((t) => ({
    ...t,
    actor_name: t.user_id
      ? userMap.get(Number(t.user_id))?.name || "System"
      : "System",
  }))
  const mappedDocs = docs.map((d) => ({
    ...d,
    title: d.doc_name || "Document",
    view_url: `/api/leads/${leadId}/document/${d.id}`,
    download_url: `/api/leads/${leadId}/document/${d.id}?download=1`,
    status:
      d.status === 1 ? "approved" : d.status === 2 ? "rejected" : "pending",
  }))
  const mappedQueries = queries.map((q) => ({
    ...q,
    messages: queryMessages.filter((m) => m.query_id === q.id),
  }))

  const stageIdx = Math.max(
    0,
    stages.findIndex((st) => Number(st.id) === Number(lead.stage_id))
  )
  const isFeePaid =
    appRecord?.payment_status === "paid" || appResponse?.payment_status === 1
  const scoreSummary = computeLeadScoreSummary({
    lead,
    stageIndex: stageIdx,
    totalStages: Math.max(1, stages.length),
    notesCount: notes.length,
    callsCount: calls.length,
    eventsCount: events.length,
    commsCount: comms.length,
    docsApprovedCount: docs.filter((d) => d.status === 1).length,
    appFillPct: Number(appResponse?.fill_percentage || 0),
    isFeePaid,
  })

  const regMap = new Map(registers.map((r) => [r.user_id, r]))
  const assignedReg = lead.lead_assign_to
    ? regMap.get(Number(lead.lead_assign_to))
    : undefined
  const assignedUserRow = lead.lead_assign_to
    ? users.find((u) => u.id === Number(lead.lead_assign_to))
    : undefined
  const assignedUser = assignedUserRow
    ? {
        id: assignedUserRow.id,
        first_name: assignedUserRow.first_name || assignedReg?.first_name || "",
        last_name: assignedUserRow.last_name || assignedReg?.last_name || "",
        email: assignedUserRow.email || assignedReg?.email || "-",
        mobile: assignedReg?.mobile || "-",
      }
    : null

  return actionJson(
    serializeData({
      lead,
      organization,
      assignedUser,
      stages,
      notes: notes.map((n) => ({
        ...n,
        creator_name: n.created_by
          ? userMap.get(Number(n.created_by))?.name || "System"
          : "System",
      })),
      events: events.map((ev) => ({
        ...ev,
        owner_name: ev.owner_id
          ? userMap.get(Number(ev.owner_id))?.name || "System"
          : "System",
      })),
      comms,
      commLogs: comms,
      timeline: mappedTimeline,
      activities: mappedTimeline,
      docs: mappedDocs,
      documents: mappedDocs,
      queries: mappedQueries,
      tickets: mappedQueries,
      ticketMessages: queryMessages,
      calls,
      callLogs: calls,
      application: appRecord,
      applicationResponse: appResponse,
      appResponses: appResponse ? [appResponse] : [],
      applicationForm: appForm,
      verification,
      coupons,
      scoreSummary,
    })
  )
}

export async function mutateLeadDetailAction(leadIdInput: string | number, bodyInput: Record<string, unknown> = {}) {
  const ctx = await getOptionalSessionContext()
  if (!ctx) {
    return actionJson({ error: "Unauthorized" }, { status: 401 })
  }

  const id = String(leadIdInput ?? "")
  const leadId = safeBigInt(id)
  if (!leadId) {
    return actionJson({ error: "Invalid lead ID" }, { status: 400 })
  }
  const lead = await prisma.leads.findFirst({
    where: { id: leadId, organization_id: BigInt(ctx.orgId) },
  })
  if (!lead) {
    return actionJson({ error: "Lead not found" }, { status: 404 })
  }

  const body = JSON.parse(JSON.stringify(bodyInput ?? {}))
  revalidatePath(`/leads/${id}`)
  const action = String(body.action || "")
  const now = new Date()

  if (action === "add_note") {
    const noteText = String(body.note || "").trim()
    if (!noteText) {
      return actionJson({ error: "Note is required" }, { status: 400 })
    }
    const created = await prisma.lead_notes.create({
      data: {
        lead_id: leadId,
        note: noteText,
        created_by: BigInt(ctx.userId),
        created_at: now,
        updated_at: now,
      },
    })
    await prisma.lead_activity_logs.create({
      data: {
        organization_id: BigInt(ctx.orgId),
        lead_id: leadId,
        user_id: BigInt(ctx.userId),
        action: "note_added",
        description: `Note added: "${noteText.slice(0, 80)}"`,
        created_at: now,
        updated_at: now,
      },
    })
    return actionJson(serializeData({ ok: true, note: created }))
  }

  if (action === "change_stage") {
    const updateData: Record<string, unknown> = {
      updated_at: now,
      lead_score: Math.min(100, (lead.lead_score || 35) + 5),
    }
    if (body.stage_id !== undefined && body.stage_id !== "")
      updateData.stage_id = safeBigInt(body.stage_id)
    if (body.lead_status_id !== undefined && body.lead_status_id !== "")
      updateData.lead_status_id = safeBigInt(body.lead_status_id)
    if (body.lead_sub_status_id !== undefined)
      updateData.lead_sub_status_id = body.lead_sub_status_id
        ? safeBigInt(body.lead_sub_status_id)
        : null
    if (body.type_id !== undefined && body.type_id !== "")
      updateData.type_id = safeBigInt(body.type_id)
    if (body.followup_date)
      updateData.next_followup_at = new Date(body.followup_date)

    await prisma.leads.update({
      where: { id: leadId },
      data: updateData,
    })

    if (body.stage_note) {
      await prisma.lead_notes.create({
        data: {
          lead_id: leadId,
          note: String(body.stage_note),
          created_by: BigInt(ctx.userId),
          created_at: now,
          updated_at: now,
        },
      })
    }

    await prisma.lead_activity_logs.create({
      data: {
        organization_id: BigInt(ctx.orgId),
        lead_id: leadId,
        user_id: BigInt(ctx.userId),
        action: "stage_changed",
        description: `Lead stage / status updated${body.stage_note ? ` — "${body.stage_note}"` : ""}`,
        created_at: now,
        updated_at: now,
      },
    })

    return actionJson({ ok: true, message: "Lead stage updated." })
  }

  if (action === "add_event") {
    const startAt = body.start_at ? new Date(body.start_at) : now
    const ev = await prisma.lead_events.create({
      data: {
        lead_id: leadId,
        subject: String(body.subject || "Follow up"),
        description: body.description ? String(body.description) : null,
        start_at: startAt,
        end_at: body.end_at ? new Date(body.end_at) : null,
        owner_id: BigInt(body.owner_id || ctx.userId),
        event_type: String(body.event_type || "phone_call"),
        created_at: now,
        updated_at: now,
      },
    })
    await prisma.leads.update({
      where: { id: leadId },
      data: { next_followup_at: startAt, updated_at: now },
    })
    await prisma.lead_activity_logs.create({
      data: {
        organization_id: BigInt(ctx.orgId),
        lead_id: leadId,
        user_id: BigInt(ctx.userId),
        action: "event_scheduled",
        description: `Scheduled ${body.event_type || "phone_call"}: "${ev.subject}"`,
        created_at: now,
        updated_at: now,
      },
    })
    return actionJson(serializeData({ ok: true, event: ev }))
  }

  if (action === "communicate") {
    const channel = String(body.channel || "email")
    const toAddr =
      channel === "email" ? lead.email || lead.mobile : lead.mobile
    const appLink = body.application_link
      ? String(body.application_link)
      : `/application_form_show/default/${lead.id}`
    const rawContent = String(body.message || "").trim()
    const content = rawContent
      .replace(/\{lead_name\}|\{customer_name\}/gi, lead.name || "Student")
      .replace(/\{lead_mobile\}/gi, lead.mobile || "")
      .replace(/\{lead_email\}/gi, lead.email || "")
      .replace(/\{application_link\}/gi, appLink)
      .replace(/\{user_name\}/gi, ctx.fullName || "Admissions Team")
      .replace(/\{company_name\}/gi, ctx.currentOrgName || "University")
      .replace(/\{date\}/gi, now.toLocaleDateString("en-IN"))

    const comm = await prisma.communication_logs.create({
      data: {
        organization_id: ctx.orgId,
        lead_id: leadId,
        channel,
        sent_by: BigInt(ctx.userId),
        to: toAddr,
        subject: body.subject ? String(body.subject) : `${channel.toUpperCase()} Message`,
        content,
        status: "sent",
        sent_at: now,
        created_at: now,
        updated_at: now,
      },
    })

    await prisma.lead_communication_logs.create({
      data: {
        lead_id: leadId,
        channel,
        direction: "outbound",
        purpose: body.subject ? String(body.subject) : "counselling",
        created_at: now,
      },
    })

    await prisma.lead_activity_logs.create({
      data: {
        organization_id: BigInt(ctx.orgId),
        lead_id: leadId,
        user_id: BigInt(ctx.userId),
        action: `${channel}_sent`,
        description: `Sent ${channel.toUpperCase()} to ${toAddr}${body.from_email ? ` (from ${body.from_email})` : ""}`,
        created_at: now,
        updated_at: now,
      },
    })

    return actionJson(serializeData({ ok: true, comm }))
  }

  if (action === "reassign") {
    const newOwner = Number(body.reassign_to || 0)
    const reassignType =
      body.reassign_type === "remove_and_add" ? "remove_and_add" : "add_owner"
    const prevOwner = lead.lead_assign_to ? BigInt(lead.lead_assign_to) : null

    await prisma.leads.update({
      where: { id: leadId },
      data: { lead_assign_to: BigInt(newOwner), updated_at: now },
    })

    if (newOwner > 0) {
      await prisma.lead_assignment_logs.create({
        data: {
          lead_id: leadId,
          organization_id: BigInt(ctx.orgId),
          lead_source_id: lead.lead_source_id ?? null,
          assigned_to: BigInt(newOwner),
          previous_assigned_to: prevOwner && prevOwner > BigInt(0) ? prevOwner : null,
          rule_type: reassignType,
          is_reassign: true,
          notes:
            reassignType === "remove_and_add"
              ? "Previous owner removed & new owner assigned"
              : "Owner added via Re-assign Lead",
          created_at: now,
          updated_at: now,
        },
      })
    }

    await prisma.lead_activity_logs.create({
      data: {
        organization_id: BigInt(ctx.orgId),
        lead_id: leadId,
        user_id: BigInt(ctx.userId),
        action: "lead_reassigned",
        description: `Lead reassigned to counsellor #${newOwner} (${reassignType === "remove_and_add" ? "Remove & Add" : "Add Owner"})`,
        created_at: now,
        updated_at: now,
      },
    })
    if (newOwner > 0) {
      await prisma.notifications.create({
        data: {
          organization_id: BigInt(ctx.orgId),
          user_id: BigInt(newOwner),
          type: "alert",
          title: `Lead Assigned: ${lead.name}`,
          body: `You have been assigned lead ${lead.name} (${lead.mobile}).`,
          url: `/leads/${lead.id}`,
          is_read: 0,
          created_at: now,
          updated_at: now,
        },
      })
    }
    return actionJson({ ok: true })
  }

  if (action === "assign_application_form" && body.application_form_id) {
    const formId = Number(body.application_form_id)
    await prisma.leads.update({
      where: { id: leadId },
      data: { application_form_id: formId, updated_at: now },
    })
    const existingApp = await prisma.lead_applications.findFirst({
      where: { lead_id: leadId },
    })
    if (existingApp) {
      await prisma.lead_applications.update({
        where: { id: existingApp.id },
        data: { application_form: formId },
      })
    } else {
      await prisma.lead_applications.create({
        data: {
          lead_id: leadId,
          application_form: formId,
          application_score: 0,
          payment_status: "pending",
          created_at: now,
        },
      })
    }
    await prisma.lead_activity_logs.create({
      data: {
        organization_id: BigInt(ctx.orgId),
        lead_id: leadId,
        user_id: BigInt(ctx.userId),
        action: "application_form_assigned",
        description: `Assigned Application Form #${formId} to lead`,
        created_at: now,
        updated_at: now,
      },
    })
    return actionJson({ ok: true })
  }

  if (action === "update_pipeline") {
    const pipelineId = Number(body.pipeline_id)
    const firstStage = await prisma.pipeline_stages.findFirst({
      where: { lead_pipeline_id: pipelineId },
      orderBy: { sort_order: "asc" },
    })
    await prisma.leads.update({
      where: { id: leadId },
      data: {
        pipeline_id: BigInt(pipelineId),
        stage_id: body.stage_id
          ? BigInt(body.stage_id)
          : firstStage
            ? BigInt(firstStage.id)
            : lead.stage_id,
        updated_at: now,
      },
    })
    await prisma.lead_activity_logs.create({
      data: {
        organization_id: BigInt(ctx.orgId),
        lead_id: leadId,
        user_id: BigInt(ctx.userId),
        action: "pipeline_updated",
        description: `Pipeline changed to #${pipelineId}`,
        created_at: now,
        updated_at: now,
      },
    })
    return actionJson({ ok: true })
  }

  if (action === "update_source") {
    await prisma.leads.update({
      where: { id: leadId },
      data: {
        lead_source_id: BigInt(body.source_id),
        updated_at: now,
      },
    })
    await prisma.lead_activity_logs.create({
      data: {
        organization_id: BigInt(ctx.orgId),
        lead_id: leadId,
        user_id: BigInt(ctx.userId),
        action: "source_updated",
        description: `Lead source updated`,
        created_at: now,
        updated_at: now,
      },
    })
    return actionJson({ ok: true })
  }

  if (action === "update_details") {
    let nextExtraJson = lead.extra_fields_json
    if (body.description !== undefined) {
      let existingExtra: Record<string, unknown> = {}
      try {
        existingExtra = lead.extra_fields_json
          ? JSON.parse(lead.extra_fields_json)
          : {}
      } catch {
        existingExtra = {}
      }
      const descStr = String(body.description || "").trim()
      if (descStr) {
        existingExtra.description = descStr
      } else {
        delete existingExtra.description
      }
      nextExtraJson =
        Object.keys(existingExtra).length > 0
          ? JSON.stringify(existingExtra)
          : null
    }

    const updatedLead = await prisma.leads.update({
      where: { id: leadId },
      data: {
        name: body.name ? String(body.name) : lead.name,
        mobile: body.mobile ? String(body.mobile) : lead.mobile,
        alternate_mobile:
          body.alternate_mobile !== undefined
            ? String(body.alternate_mobile || "") || null
            : lead.alternate_mobile,
        email:
          body.email !== undefined
            ? String(body.email || "") || null
            : lead.email,
        country:
          body.country !== undefined
            ? String(body.country || "") || null
            : lead.country,
        state:
          body.state !== undefined
            ? String(body.state || "") || null
            : lead.state,
        city:
          body.city !== undefined
            ? String(body.city || "") || null
            : lead.city,
        institute_id:
          body.institute_id !== undefined
            ? safeBigInt(body.institute_id)
            : lead.institute_id,
        programme_id:
          body.programme_id !== undefined
            ? safeBigInt(body.programme_id)
            : lead.programme_id,
        faculty_id:
          body.faculty_id !== undefined
            ? safeBigInt(body.faculty_id)
            : lead.faculty_id,
        pipeline_id:
          body.pipeline_id !== undefined && body.pipeline_id !== ""
            ? safeBigInt(body.pipeline_id)
            : lead.pipeline_id,
        stage_id:
          body.stage_id !== undefined && body.stage_id !== ""
            ? safeBigInt(body.stage_id)
            : lead.stage_id,
        lead_status_id:
          body.lead_status_id !== undefined && body.lead_status_id !== ""
            ? safeBigInt(body.lead_status_id)
            : lead.lead_status_id,
        lead_sub_status_id:
          body.lead_sub_status_id !== undefined
            ? body.lead_sub_status_id
              ? safeBigInt(body.lead_sub_status_id)
              : null
            : lead.lead_sub_status_id,
        lead_source_id:
          body.lead_source_id !== undefined
            ? safeBigInt(body.lead_source_id)
            : lead.lead_source_id,
        type_id:
          body.type_id !== undefined
            ? safeBigInt(body.type_id)
            : lead.type_id,
        lead_campaign_id:
          body.lead_campaign_id !== undefined
            ? safeBigInt(body.lead_campaign_id)
            : lead.lead_campaign_id,
        lead_marketing_event:
          body.lead_marketing_event !== undefined
            ? body.lead_marketing_event
              ? Number(body.lead_marketing_event)
              : null
            : lead.lead_marketing_event,
        application_form_id:
          body.application_form_id !== undefined
            ? body.application_form_id
              ? Number(body.application_form_id)
              : null
            : lead.application_form_id,
        lead_assign_to:
          body.lead_assign_to !== undefined && body.lead_assign_to !== ""
            ? safeBigInt(body.lead_assign_to)
            : lead.lead_assign_to,
        next_followup_at:
          body.next_followup_at !== undefined
            ? body.next_followup_at
              ? new Date(String(body.next_followup_at))
              : null
            : lead.next_followup_at,
        extra_fields_json: nextExtraJson,
        updated_at: now,
      },
    })

    const recalc = computeLeadScoreSummary({ lead: updatedLead })
    if (recalc.totalScore !== updatedLead.lead_score) {
      await prisma.leads.update({
        where: { id: leadId },
        data: { lead_score: recalc.totalScore },
      })
    }

    await prisma.lead_activity_logs.create({
      data: {
        organization_id: BigInt(ctx.orgId),
        lead_id: leadId,
        user_id: BigInt(ctx.userId),
        action: "details_updated",
        description: `Lead profile details updated`,
        created_at: now,
        updated_at: now,
      },
    })
    return actionJson({ ok: true })
  }

  if (action === "call_now") {
    const call = await prisma.call_logs.create({
      data: {
        lead_id: leadId,
        agent_id: BigInt(ctx.userId),
        direction: "outbound",
        duration: 95,
        summary: `IVR click-to-call initiated to ${lead.mobile} by ${ctx.fullName}`,
        notes: body.notes ? String(body.notes) : "Outbound counselling call connected",
        created_at: now,
        updated_at: now,
      },
    })
    await prisma.lead_activity_logs.create({
      data: {
        organization_id: BigInt(ctx.orgId),
        lead_id: leadId,
        user_id: BigInt(ctx.userId),
        action: "ivr_call_placed",
        description: `Placed outbound click-to-call to ${lead.mobile}`,
        created_at: now,
        updated_at: now,
      },
    })
    return actionJson(
      serializeData({
        ok: true,
        message: `Outbound IVR call initiated to ${lead.mobile}! Call logged.`,
        call,
      })
    )
  }

  if (action === "apply_coupon" || action === "validate_coupon") {
    const code = String(body.coupon_code || body.code || "")
      .trim()
      .toUpperCase()
    const baseAmount = Number(body.base_amount ?? body.amount ?? 0)

    const coupon = await prisma.coupons.findFirst({
      where: {
        organization_id: BigInt(ctx.orgId),
        code,
        status: 1,
      },
    })

    if (!coupon) {
      return actionJson(
        { ok: false, error: "Invalid or expired coupon code." },
        { status: 400 }
      )
    }

    if (
      (coupon.start_at && now < coupon.start_at) ||
      (coupon.end_at && now > coupon.end_at)
    ) {
      return actionJson(
        { ok: false, error: `Coupon ${code} is outside its active validity window.` },
        { status: 400 }
      )
    }

    if (
      coupon.usage_limit !== null &&
      coupon.usage_limit !== undefined &&
      coupon.used_count >= coupon.usage_limit
    ) {
      return actionJson(
        { ok: false, error: `Coupon ${code} has reached its maximum usage limit.` },
        { status: 400 }
      )
    }

    const minAmount = coupon.min_amount ? Number(coupon.min_amount) : 0
    if (baseAmount < minAmount) {
      return actionJson(
        {
          ok: false,
          error: `Minimum payable amount of ₹${minAmount} required for ${code}.`,
        },
        { status: 400 }
      )
    }

    let discount =
      coupon.type === "percent"
        ? (baseAmount * Number(coupon.value)) / 100
        : Number(coupon.value)

    if (coupon.max_discount && discount > Number(coupon.max_discount)) {
      discount = Number(coupon.max_discount)
    }
    discount = Math.min(baseAmount, Math.round(discount * 100) / 100)
    const finalAmount = Math.max(0, Math.round((baseAmount - discount) * 100) / 100)

    return actionJson(
      serializeData({
        ok: true,
        valid: true,
        coupon_id: Number(coupon.id),
        code: coupon.code,
        discount,
        finalAmount,
        coupon: {
          ...coupon,
          discount_type: coupon.type === "percent" ? "percentage" : "fixed",
          discount_value: Number(coupon.value),
        },
      })
    )
  }

  if (action === "save_payment" || action === "mark_payment_done") {
    const method = String(body.payment_method || "online")
    const finalAmount = Math.round(Number(body.final_amount ?? body.amount ?? 0))
    const discountAmount = Number(body.discount_amount || 0)

    const existingApp = await prisma.lead_applications.findFirst({
      where: { lead_id: leadId },
    })

    if (existingApp) {
      await prisma.lead_applications.update({
        where: { id: existingApp.id },
        data: {
          payment_status: "paid",
          payment_method: method,
          application_score: 100,
        },
      })
    } else {
      await prisma.lead_applications.create({
        data: {
          lead_id: leadId,
          application_form: 1,
          application_score: 100,
          payment_status: "paid",
          payment_method: method,
          created_at: now,
        },
      })
    }

    const existingResp = await prisma.application_form_responses.findFirst({
      where: { lead_id: Number(leadId) },
    })
    let defaultFormId = lead.application_form_id
      ? BigInt(lead.application_form_id)
      : null
    if (!defaultFormId) {
      const af = await prisma.application_forms.findFirst({
        where: { organization_id: ctx.orgId },
      })
      defaultFormId = af?.id ?? BigInt(1)
    }

    if (existingResp) {
      await prisma.application_form_responses.update({
        where: { id: existingResp.id },
        data: {
          payment_amount: finalAmount,
          payment_method: method,
          payment_status: 1,
          fill_percentage: 100,
          current_step: 4,
          status: "approved",
          updated_at: now,
        },
      })
    } else {
      await prisma.application_form_responses.create({
        data: {
          lead_form_id: defaultFormId,
          response_json: JSON.stringify({ applicant: lead.name, mobile: lead.mobile }),
          fill_percentage: 100,
          email_verified: 1,
          otp_verified: 1,
          lead_id: Number(leadId),
          payment_amount: finalAmount,
          payment_method: method,
          payment_status: 1,
          organization_id: ctx.orgId,
          assigned_to: Number(lead.lead_assign_to || ctx.userId),
          current_step: 4,
          status: "approved",
          created_at: now,
          updated_at: now,
        },
      })
    }

    if (body.coupon_id) {
      await prisma.coupons.update({
        where: { id: BigInt(body.coupon_id) },
        data: { used_count: { increment: 1 } },
      })
      await prisma.coupon_usages.create({
        data: {
          organization_id: BigInt(ctx.orgId),
          coupon_id: BigInt(body.coupon_id),
          lead_id: leadId,
          used_by_user_id: BigInt(ctx.userId),
          used_at: now,
          discount_amount: discountAmount,
          order_amount: finalAmount,
          created_at: now,
        },
      })
    }

    await prisma.lead_activity_logs.create({
      data: {
        organization_id: BigInt(ctx.orgId),
        lead_id: leadId,
        user_id: BigInt(ctx.userId),
        action: "payment_received",
        description: `Payment of ₹${finalAmount} marked Paid via ${method.toUpperCase()}`,
        created_at: now,
        updated_at: now,
      },
    })

    return actionJson({ ok: true })
  }

  if (action === "upload_document" || action === "upload_doc") {
    const docType = String(body.doc_type || "other").trim() || "other"
    const typeLabels: Record<string, string> = {
      aadhaar: "Aadhaar Card",
      pan: "PAN Card",
      photo: "Passport Photograph",
      marksheet: "Academic Marksheet",
      signature: "Applicant Signature",
      other: "Supporting Document",
    }
    const rawFileName = String(body.file_name || `${docType}.pdf`).replace(
      /[^a-zA-Z0-9._-]+/g,
      "_"
    )
    const ext = (rawFileName.split(".").pop() || "pdf").toLowerCase()
    const allowedExts = ["pdf", "jpg", "jpeg", "png", "webp"]
    if (!allowedExts.includes(ext)) {
      return actionJson(
        { error: "Allowed formats: PDF, JPG, JPEG, PNG, WEBP" },
        { status: 400 }
      )
    }

    const docName =
      String(body.doc_name || body.title || "").trim() ||
      typeLabels[docType] ||
      rawFileName

    let savedSize = Number(body.file_size || 0)
    const storedRelPath = `/uploads/documents/${leadId}_${Date.now()}_${rawFileName}`

    if (body.file_base64 && typeof body.file_base64 === "string") {
      const base64Clean = body.file_base64.includes(",")
        ? body.file_base64.split(",")[1]
        : body.file_base64
      const buf = Buffer.from(base64Clean, "base64")
      if (buf.byteLength > 5 * 1024 * 1024) {
        return actionJson(
          { error: "File size exceeds maximum 5 MB limit" },
          { status: 400 }
        )
      }
      savedSize = buf.byteLength
      const uploadDir = path.resolve(process.cwd(), "public/uploads/documents")
      await fs.mkdir(uploadDir, { recursive: true })
      await fs.writeFile(
        path.resolve(process.cwd(), `public${storedRelPath}`),
        buf
      )
    }

    const doc = await prisma.lead_documents.create({
      data: {
        organization_id: ctx.orgId,
        lead_id: leadId,
        doc_type: docType,
        doc_name: docName,
        file_path: storedRelPath,
        file_ext: ext,
        file_size: BigInt(savedSize || 128000),
        uploaded_by: BigInt(ctx.userId),
        status: 0,
        created_at: now,
        updated_at: now,
      },
    })

    await prisma.lead_activity_logs.create({
      data: {
        organization_id: BigInt(ctx.orgId),
        lead_id: leadId,
        user_id: BigInt(ctx.userId),
        action: "document_uploaded",
        description: `Uploaded document "${docName}" (${typeLabels[docType] || docType})`,
        created_at: now,
        updated_at: now,
      },
    })

    return actionJson(serializeData({ ok: true, doc }))
  }

  if (action === "delete_document" && body.doc_id) {
    const docId = BigInt(body.doc_id)
    const existing = await prisma.lead_documents.findFirst({
      where: { id: docId, lead_id: leadId, organization_id: ctx.orgId },
    })
    if (existing?.file_path) {
      const publicRoot = path.resolve(process.cwd(), "public")
      const fullPath = path.resolve(
        publicRoot,
        existing.file_path.replace(/^\/+/, "")
      )
      if (fullPath.startsWith(publicRoot)) {
        await fs.unlink(fullPath).catch(() => {})
      }
    }
    await prisma.lead_documents.deleteMany({
      where: { id: docId, lead_id: leadId, organization_id: ctx.orgId },
    })
    await prisma.lead_activity_logs.create({
      data: {
        organization_id: BigInt(ctx.orgId),
        lead_id: leadId,
        user_id: BigInt(ctx.userId),
        action: "document_deleted",
        description: `Deleted document "${existing?.doc_name || `#${docId}`}"`,
        created_at: now,
        updated_at: now,
      },
    })
    return actionJson({ ok: true })
  }

  if (action === "create_ticket") {
    const q = await prisma.lead_queries.create({
      data: {
        lead_id: Number(leadId),
        query_code: `TKT-2026-${Math.floor(1000 + Math.random() * 9000)}`,
        subject: String(body.subject || "General Support Query"),
        category: body.category || "general",
        priority: body.priority || "medium",
        status: "open",
        assigned_to: Number(lead.lead_assign_to || ctx.userId),
        created_by: "admin",
        created_at: now,
        updated_at: now,
      },
    })
    if (body.message) {
      await prisma.lead_query_messages.create({
        data: {
          query_id: q.id,
          sender_type: "admin",
          sender_id: ctx.userId,
          message: String(body.message),
          created_at: now,
        },
      })
    }
    return actionJson(serializeData({ ok: true, ticket: q }))
  }

  if (action === "reply_ticket" && body.query_id) {
    const msg = await prisma.lead_query_messages.create({
      data: {
        query_id: Number(body.query_id),
        sender_type: "admin",
        sender_id: ctx.userId,
        message: String(body.message || ""),
        created_at: now,
      },
    })
    if (body.status) {
      await prisma.lead_queries.update({
        where: { id: Number(body.query_id) },
        data: {
          status: body.status,
          closed_at: body.status === "closed" ? now : undefined,
          updated_at: now,
        },
      })
    }
    return actionJson(serializeData({ ok: true, msg }))
  }

  if (action === "change_pipeline_stage" && body.stage_id) {
    const nextStageId = BigInt(body.stage_id)
    await prisma.leads.update({
      where: { id: leadId },
      data: {
        stage_id: nextStageId,
        lead_score: Math.min(100, Math.max(lead.lead_score || 35, 45) + 5),
        updated_at: now,
      },
    })
    await prisma.lead_activity_logs.create({
      data: {
        organization_id: BigInt(ctx.orgId),
        lead_id: leadId,
        user_id: BigInt(ctx.userId),
        action: "pipeline_stage_changed",
        description: `Moved lead to pipeline stage "${body.stage_name || body.stage_id}"`,
        created_at: now,
        updated_at: now,
      },
    })
    return actionJson({ ok: true })
  }

  if (action === "delete_note" && body.note_id) {
    await prisma.lead_notes.delete({ where: { id: BigInt(body.note_id) } })
    return actionJson({ ok: true })
  }

  if (action === "event_status" && body.event_id) {
    const ev = await prisma.lead_events.findUnique({
      where: { id: BigInt(body.event_id) },
    })
    await prisma.lead_events.update({
      where: { id: BigInt(body.event_id) },
      data: {
        description: `${ev?.description || ""} [Completed]`.trim(),
        end_at: now,
        updated_at: now,
      },
    })
    return actionJson({ ok: true })
  }

  if (action === "verify_doc" && body.doc_id) {
    const rawStatus = body.status
    const numericStatus =
      rawStatus === 1 || rawStatus === "1" || rawStatus === "approved"
        ? 1
        : rawStatus === 2 || rawStatus === "2" || rawStatus === "rejected"
          ? 2
          : 0
    const updatedDoc = await prisma.lead_documents.update({
      where: { id: BigInt(body.doc_id) },
      data: { status: numericStatus, updated_at: now },
    })
    if (numericStatus === 1) {
      await prisma.leads.update({
        where: { id: leadId },
        data: {
          lead_score: Math.min(100, (lead.lead_score || 40) + 5),
          updated_at: now,
        },
      })
    }
    await prisma.lead_activity_logs.create({
      data: {
        organization_id: BigInt(ctx.orgId),
        lead_id: leadId,
        user_id: BigInt(ctx.userId),
        action: "document_verified",
        description: `Document "${updatedDoc.doc_name || `#${body.doc_id}`}" marked ${
          numericStatus === 1
            ? "APPROVED"
            : numericStatus === 2
              ? "REJECTED"
              : "PENDING"
        }`,
        created_at: now,
        updated_at: now,
      },
    })
    return actionJson({ ok: true })
  }

  if (action === "ticket_status" && body.query_id) {
    await prisma.lead_queries.update({
      where: { id: Number(body.query_id) },
      data: {
        status: body.status === "closed" ? "closed" : "open",
        closed_at: body.status === "closed" ? now : undefined,
        updated_at: now,
      },
    })
    return actionJson({ ok: true })
  }

  return actionJson({ error: "Unknown action" }, { status: 400 })
}

export async function deleteLeadDetailAction(leadIdInput: string | number) {
  const ctx = await getOptionalSessionContext()
  if (!ctx) {
    return actionJson({ error: "Unauthorized" }, { status: 401 })
  }
  const id = String(leadIdInput ?? "")
  const leadId = safeBigInt(id)
  if (!leadId) {
    return actionJson({ error: "Invalid lead ID" }, { status: 400 })
  }
  await prisma.leads.deleteMany({
    where: { id: leadId, organization_id: BigInt(ctx.orgId) },
  })
  return actionJson({ ok: true })
}

export async function uploadLeadDocumentFormAction(leadIdInput: string | number, formData: FormData) {
  const file = formData.get("file")
  const docType = String(formData.get("doc_type") || "other")
  const docName = String(formData.get("doc_name") || "")
  if (!(file instanceof File)) {
    return { ok: false, error: "Please attach a document file" }
  }
  const arrayBuf = await file.arrayBuffer()
  const base64 = Buffer.from(arrayBuf).toString("base64")
  return mutateLeadDetailAction(leadIdInput, {
    action: "upload_document",
    doc_type: docType,
    doc_name: docName,
    file_name: file.name,
    file_size: file.size,
    file_base64: base64,
  })
}
