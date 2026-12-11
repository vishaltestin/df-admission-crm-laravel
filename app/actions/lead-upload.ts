"use server"

import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/prisma"
import { getOptionalSessionContext } from "@/lib/session"
import { safeBigInt, serializeData } from "@/lib/serialize"
import {
  buildCsvString,
  buildExcelBuffer,
  parseSpreadsheetBytes,
  parseSpreadsheetText,
} from "@/lib/excel"
import { computeLeadScoreSummary } from "@/lib/lead-scoring"

export async function getLeadUploadLogsAction() {
  const ctx = await getOptionalSessionContext()
  if (!ctx) {
    return { ok: false, error: "Unauthorized", logs: [] }
  }

  const logs = await prisma.lead_uploads.findMany({
    where: { organization_id: BigInt(ctx.orgId) },
    orderBy: { id: "desc" },
    take: 100,
  })

  return serializeData({ ok: true, logs })
}

export async function downloadLeadUploadSampleAction(params: {
  primary_key?: string
  format?: "xlsx" | "csv" | string
}) {
  const primaryKey = params.primary_key === "email" ? "email" : "mobile"
  const format = params.format === "csv" ? "csv" : "xlsx"

  const sampleRows = [
    {
      name: "Aryan Malhotra",
      mobile: "9810900101",
      alternate_mobile: "9810900199",
      email: "aryan.malhotra@example.com",
      country: "India",
      state: "Delhi",
      city: "New Delhi",
      lead_source: "Google Ads",
      registration_attempt: "Yes",
      description: "B.Tech CSE 2026 inquiry — requested scholarship brochure",
    },
    {
      name: "Sneha Nair",
      mobile: "9820900102",
      alternate_mobile: "",
      email: "sneha.nair@example.com",
      country: "India",
      state: "Maharashtra",
      city: "Mumbai",
      lead_source: "Website Enquiry",
      registration_attempt: "Yes",
      description: "MBA Business Analytics — evening counselling preferred",
    },
    {
      name: "Vikrant Singh",
      mobile: "9845900103",
      alternate_mobile: "",
      email: "vikrant.singh@example.com",
      country: "India",
      state: "Karnataka",
      city: "Bengaluru",
      lead_source: "Facebook Lead Ads",
      registration_attempt: "No",
      description: "BBA Honors 2026 — campus hostel inquiry",
    },
  ]

  if (format === "csv") {
    const csv = buildCsvString(sampleRows)
    return {
      ok: true,
      fileName: `df_crm_leads_sample_${primaryKey}.csv`,
      contentType: "text/csv;charset=utf-8",
      base64: Buffer.from(csv, "utf-8").toString("base64"),
    }
  }

  const ctx = await getOptionalSessionContext()
  const orgId = ctx?.orgId || 1
  const [institutes, sources, states] = await Promise.all([
    prisma.institutes.findMany({
      where: { organization_id: BigInt(orgId) },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.lead_sources.findMany({
      where: { organization_id: BigInt(orgId) },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.states.findMany({
      where: { country_id: 80 },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
      take: 40,
    }),
  ])

  const guideRows = [
    {
      Rule: "Primary Deduplication Key",
      Requirement: `${primaryKey.toUpperCase()} is mandatory and used to detect existing student inquiries`,
    },
    {
      Rule: "Duplicate / Repeat Inquiries",
      Requirement:
        "Existing leads increment Weight (+1) automatically; select 'Update Existing Leads' to also update profile fields",
    },
    {
      Rule: "Available Institutes",
      Requirement:
        institutes.map((i) => i.name).join(" | ") || "Configure in Institutes",
    },
    {
      Rule: "Available Lead Sources",
      Requirement:
        sources.map((s) => s.name).join(" | ") || "Direct / Website",
    },
    {
      Rule: "Sample Indian States",
      Requirement: states
        .map((s) => s.name)
        .filter(Boolean)
        .slice(0, 15)
        .join(", "),
    },
  ]

  const xlsxBuf = buildExcelBuffer([
    { name: "Leads Upload Template", rows: sampleRows },
    { name: "Instructions & Valid Values", rows: guideRows },
  ])

  return {
    ok: true,
    fileName: `df_crm_leads_template_${primaryKey}.xlsx`,
    contentType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    base64: Buffer.from(xlsxBuf).toString("base64"),
  }
}

export async function uploadLeadsBatchAction(body: Record<string, unknown>) {
  const ctx = await getOptionalSessionContext()
  if (!ctx) {
    return { ok: false, error: "Unauthorized" }
  }

  const fileName = String(body.file_name || `leads_batch_${Date.now()}.xlsx`)
  const primaryKey = body.primary_key === "email" ? "email" : "mobile"
  const uploadAction = body.upload_action === "update" ? "update" : "create"
  const instituteId = safeBigInt(body.institute_id)
  const programmeId = safeBigInt(body.programme_id || body.program_id)
  const courseId = safeBigInt(body.course_id || body.faculty_id)
  const defaultSourceId = safeBigInt(body.lead_source_id || body.source_id)
  const assignTo =
    safeBigInt(body.lead_assign_to || body.assign_to, BigInt(0)) ?? BigInt(0)

  let parsedRows: Array<Record<string, string>> = []

  if (Array.isArray(body.rows) && body.rows.length > 0) {
    parsedRows = body.rows.map((r: Record<string, unknown>) => {
      const clean: Record<string, string> = {}
      for (const [k, v] of Object.entries(r || {})) {
        clean[k.trim().toLowerCase()] = String(v ?? "").trim()
      }
      return clean
    })
  } else if (body.file_base64 && typeof body.file_base64 === "string") {
    const raw = body.file_base64.includes(",")
      ? body.file_base64.split(",")[1]
      : body.file_base64
    const buf = Buffer.from(raw, "base64")
    parsedRows = parseSpreadsheetBytes(buf).rows
  } else if (body.csv_text && typeof body.csv_text === "string") {
    parsedRows = parseSpreadsheetText(body.csv_text).rows
  }

  if (parsedRows.length === 0) {
    return { ok: false, error: "No valid spreadsheet rows found to import." }
  }

  const now = new Date()
  const [defaultPipe, firstStatus, countries, states, cities, sources] =
    await Promise.all([
      prisma.pipelines.findFirst({
        where: { organization_id: ctx.orgId },
        orderBy: [{ is_default: "desc" }, { id: "asc" }],
      }),
      prisma.lead_statuses.findFirst({
        where: {
          OR: [
            { organization_id: BigInt(ctx.orgId) },
            { organization_id: null },
          ],
        },
        orderBy: { sort_order: "asc" },
      }),
      prisma.countries.findMany({ select: { id: true, name: true } }),
      prisma.states.findMany({ select: { id: true, name: true } }),
      prisma.cities.findMany({ select: { id: true, name: true } }),
      prisma.lead_sources.findMany({
        where: { organization_id: BigInt(ctx.orgId) },
        select: { id: true, name: true },
      }),
    ])

  const firstStage = defaultPipe
    ? await prisma.pipeline_stages.findFirst({
        where: { lead_pipeline_id: defaultPipe.id },
        orderBy: { sort_order: "asc" },
      })
    : null

  const matchLookupId = (
    raw: string | undefined,
    list: Array<{ id: number | bigint; name?: string | null }>
  ): string | null => {
    const v = String(raw || "").trim()
    if (!v) return null
    const found = list.find(
      (item) =>
        String(item.id) === v ||
        String(item.name || "")
          .trim()
          .toLowerCase() === v.toLowerCase()
    )
    return found ? String(found.id) : v
  }

  let validRows = 0
  let updatedRows = 0
  let duplicateRows = 0
  let failedRows = 0
  const totalRows = parsedRows.length

  for (const rowObj of parsedRows) {
    const mobile = (rowObj.mobile || rowObj.phone || "").replace(/\s+/g, "")
    const email = (rowObj.email || "").trim()
    const name = (rowObj.name || "Uploaded Student").trim()

    if (primaryKey === "mobile" && !mobile) {
      failedRows++
      continue
    }
    if (primaryKey === "email" && !email) {
      failedRows++
      continue
    }

    const exists =
      primaryKey === "email"
        ? await prisma.leads.findFirst({
            where: { organization_id: BigInt(ctx.orgId), email },
          })
        : await prisma.leads.findFirst({
            where: { organization_id: BigInt(ctx.orgId), mobile },
          })

    const resolvedCountry =
      matchLookupId(rowObj.country || "India", countries) || "80"
    const resolvedState = matchLookupId(rowObj.state, states)
    const resolvedCity = matchLookupId(rowObj.city, cities)
    const rowSourceMatch = rowObj.lead_source
      ? sources.find(
          (s) =>
            String(s.name || "")
              .trim()
              .toLowerCase() === rowObj.lead_source.toLowerCase()
        )
      : null
    const resolvedSourceId = rowSourceMatch
      ? BigInt(rowSourceMatch.id)
      : defaultSourceId

    if (exists) {
      const nextWeight = Math.max(1, Number(exists.lead_weight_count || 1)) + 1
      if (uploadAction === "update") {
        await prisma.leads.update({
          where: { id: exists.id },
          data: {
            name: rowObj.name ? name : exists.name,
            mobile: mobile || exists.mobile,
            alternate_mobile:
              rowObj.alternate_mobile || exists.alternate_mobile,
            email: email || exists.email,
            country: resolvedCountry || exists.country,
            state: resolvedState || exists.state,
            city: resolvedCity || exists.city,
            institute_id: instituteId ?? exists.institute_id,
            programme_id: programmeId ?? exists.programme_id,
            faculty_id: courseId ?? exists.faculty_id,
            lead_source_id: resolvedSourceId ?? exists.lead_source_id,
            lead_assign_to:
              assignTo > BigInt(0) ? assignTo : exists.lead_assign_to,
            lead_weight_count: nextWeight,
            updated_at: now,
          },
        })
        updatedRows++
      } else {
        await prisma.leads.update({
          where: { id: exists.id },
          data: {
            lead_weight_count: nextWeight,
            updated_at: now,
          },
        })
        duplicateRows++
      }

      await prisma.lead_activity_logs.create({
        data: {
          organization_id: BigInt(ctx.orgId),
          lead_id: exists.id,
          user_id: BigInt(ctx.userId),
          action: "repeat_inquiry_upload",
          description: `Repeat bulk upload hit (${fileName}) — Weight incremented to ${nextWeight}x`,
          created_at: now,
          updated_at: now,
        },
      })
      continue
    }

    const extraObj: Record<string, string> = {}
    if (rowObj.description) extraObj.description = rowObj.description
    if (rowObj.registration_attempt)
      extraObj.registration_attempt = rowObj.registration_attempt

    const initialScore = computeLeadScoreSummary({
      lead: {
        name,
        mobile,
        email,
        state: resolvedState,
        city: resolvedCity,
        institute_id: instituteId,
        programme_id: programmeId,
        faculty_id: courseId,
      },
      stageIndex: 0,
      totalStages: 5,
    }).totalScore

    await prisma.leads.create({
      data: {
        name,
        mobile: mobile || "0000000000",
        alternate_mobile: rowObj.alternate_mobile || null,
        email: email || null,
        city: resolvedCity,
        state: resolvedState,
        country: resolvedCountry,
        organization_id: BigInt(ctx.orgId),
        institute_id: instituteId,
        programme_id: programmeId,
        faculty_id: courseId,
        lead_source_id: resolvedSourceId,
        pipeline_id: defaultPipe ? BigInt(defaultPipe.id) : null,
        stage_id: firstStage ? BigInt(firstStage.id) : null,
        lead_status_id: firstStatus?.id ?? null,
        lead_assign_to: assignTo,
        created_by: BigInt(ctx.userId),
        lead_score: initialScore,
        lead_weight_count: 1,
        extra_fields_json:
          Object.keys(extraObj).length > 0 ? JSON.stringify(extraObj) : null,
        lead_registration_date: now,
        created_at: now,
        updated_at: now,
      },
    })
    validRows++
  }

  const inst = instituteId
    ? await prisma.institutes.findUnique({ where: { id: instituteId } })
    : null
  const prog = programmeId
    ? await prisma.programs.findUnique({ where: { id: programmeId } })
    : null
  const crs = courseId
    ? await prisma.products.findUnique({ where: { id: Number(courseId) } })
    : null

  const log = await prisma.lead_uploads.create({
    data: {
      organization_id: BigInt(ctx.orgId),
      user_id: BigInt(ctx.userId),
      file_name: fileName,
      file_path: `/uploads/leads/${fileName}`,
      total_rows: totalRows,
      valid_rows: validRows + updatedRows,
      duplicate_rows: duplicateRows,
      failed_rows: failedRows,
      status: "completed",
      upload_type: primaryKey,
      institute: inst?.name || "-",
      program: prog?.name || "-",
      course: crs?.name || "-",
      started_at: now,
      completed_at: now,
      created_at: now,
      updated_at: now,
    },
  })

  revalidatePath("/leads")
  revalidatePath("/leads/upload/logs")

  return serializeData({
    ok: true,
    log,
    total: totalRows,
    success: validRows,
    updated: updatedRows,
    duplicate: duplicateRows,
    failed: failedRows,
    summary: `Processed ${totalRows} rows: ${validRows} created, ${updatedRows} updated, ${duplicateRows} duplicates (Weight +1), ${failedRows} invalid.`,
  })
}
