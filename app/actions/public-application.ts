"use server"

import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/prisma"
import { safeBigInt, serializeData } from "@/lib/serialize"

function parseCountriesConfig(raw: string | null | undefined): {
  countries: string[]
  states: string[]
  default_country: string
} {
  try {
    const parsed = JSON.parse(raw || "[]")
    if (Array.isArray(parsed)) {
      const list = parsed.map(String).filter(Boolean)
      return {
        countries: list,
        states: [],
        default_country: list.includes("80") ? "80" : list[0] || "80",
      }
    }
    if (parsed && typeof parsed === "object") {
      const obj = parsed as Record<string, unknown>
      const countries = Array.isArray(obj.countries)
        ? obj.countries.map(String).filter(Boolean)
        : []
      const states = Array.isArray(obj.states)
        ? obj.states.map(String).filter(Boolean)
        : []
      const default_country = String(
        obj.default_country ||
          (countries.includes("80") ? "80" : countries[0] || "80")
      )
      return { countries, states, default_country }
    }
  } catch {
    // ignore malformed json
  }
  return { countries: [], states: [], default_country: "80" }
}

function parseInstitutesConfig(raw: string | null | undefined): {
  institutes: string[]
  programs: string[]
} {
  try {
    const parsed = JSON.parse(raw || "[]")
    if (Array.isArray(parsed)) {
      return { institutes: parsed.map(String).filter(Boolean), programs: [] }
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

function normalizePhoneTail(mobile: string | null | undefined): string {
  const digits = String(mobile || "").replace(/\D+/g, "")
  return digits.length >= 10 ? digits.slice(-10) : digits
}

export async function getPublicApplicationCitiesAction(
  stateIdInput: string | number
) {
  const stateNum = Number(stateIdInput)
  const cities =
    Number.isFinite(stateNum) && stateNum > 0
      ? await prisma.cities.findMany({
          where: { state_id: stateNum },
          orderBy: { name: "asc" },
          take: 500,
        })
      : []
  return serializeData({ cities })
}

export async function getPublicApplicationAction(params: {
  code?: string
  lead_id?: string | number
  coupon?: string
}) {
  const code = String(params.code || "")
  const leadIdParam = String(params.lead_id || "0")
  const couponCode = String(params.coupon || "")
  const now = new Date()

  const form = await prisma.application_forms.findFirst({
    where: { unique_code: code },
  })
  if (!form) {
    return JSON.parse(
      JSON.stringify({ ok: false, error: "Application form not found", form: null })
    )
  }

  const orgId = Number(form.organization_id || 1) || 1
  const cc = parseCountriesConfig(form.allowed_countries)
  const ic = parseInstitutesConfig(form.allowed_institutes)

  const [allCountries, allStates, allInstitutes, allPrograms, allCourses] =
    await Promise.all([
      prisma.countries.findMany({ orderBy: { name: "asc" } }),
      prisma.states.findMany({ orderBy: { name: "asc" } }),
      prisma.institutes.findMany({
        where: { organization_id: BigInt(orgId) },
        orderBy: { name: "asc" },
      }),
      prisma.programs.findMany({ orderBy: { name: "asc" } }),
      prisma.products.findMany({
        where: { organization_id: orgId },
        orderBy: { name: "asc" },
      }),
    ])

  const countries =
    cc.countries.length > 0
      ? allCountries.filter((c) => cc.countries.includes(String(c.id)))
      : allCountries

  const allowedCountryIds = new Set(countries.map((c) => Number(c.id)))
  const statesForCountries = allStates.filter((s) =>
    allowedCountryIds.has(Number(s.country_id))
  )
  const states =
    cc.states.length > 0
      ? statesForCountries.filter((s) => cc.states.includes(String(s.id)))
      : statesForCountries

  const institutes =
    ic.institutes.length > 0
      ? allInstitutes.filter((i) => ic.institutes.includes(String(i.id)))
      : allInstitutes

  const programs =
    ic.programs.length > 0
      ? allPrograms.filter((p) => ic.programs.includes(String(p.id)))
      : allPrograms

  let lead = null
  let existingResponse = null
  const parsedLeadId = safeBigInt(leadIdParam)
  if (parsedLeadId && parsedLeadId > BigInt(0)) {
    lead = await prisma.leads.findUnique({ where: { id: parsedLeadId } })
    existingResponse = await prisma.application_form_responses.findFirst({
      where: {
        lead_form_id: form.id,
        lead_id: Number(parsedLeadId),
      },
      orderBy: { id: "desc" },
    })
  }

  let coupon = null
  let couponError: string | null = null
  if (couponCode) {
    const found = await prisma.coupons.findFirst({
      where: {
        organization_id: BigInt(orgId),
        code: couponCode.trim().toUpperCase(),
        status: 1,
      },
    })
    if (!found) {
      couponError = "Invalid or inactive coupon code"
    } else if (
      (found.start_at && now < found.start_at) ||
      (found.end_at && now > found.end_at)
    ) {
      couponError = "Coupon is expired or not yet active"
    } else if (
      found.usage_limit !== null &&
      found.usage_limit !== undefined &&
      found.used_count >= found.usage_limit
    ) {
      couponError = "Coupon usage limit has been reached"
    } else if (
      found.min_amount &&
      Number(form.total_amount || 0) < Number(found.min_amount)
    ) {
      couponError = `Minimum fee of ₹${Number(found.min_amount)} required`
    } else {
      coupon = found
    }
  }

  return JSON.parse(
    JSON.stringify(
      serializeData({
        ok: true,
        form,
        lead,
        existingResponse,
        coupon,
        couponError,
        defaultCountry: cc.default_country || "80",
        lookups: {
          countries: countries.length > 0 ? countries : allCountries,
          states: states.length > 0 ? states : statesForCountries,
          institutes: institutes.length > 0 ? institutes : allInstitutes,
          programs: programs.length > 0 ? programs : allPrograms,
          courses: allCourses,
        },
      })
    )
  )
}

export async function submitPublicApplicationAction(
  body: Record<string, unknown>
) {
  const form = await prisma.application_forms.findFirst({
    where: { unique_code: String(body.code || "") },
  })
  if (!form) {
    return { ok: false, error: "Form not found" }
  }

  const now = new Date()
  const orgId = Number(form.organization_id || 1) || 1
  const isDraft = body.action === "save_draft"

  const rawAnswers: Record<string, unknown> =
    body.answers && typeof body.answers === "object"
      ? { ...(body.answers as Record<string, unknown>) }
      : {}

  const submittedName = String(
    body.name || rawAnswers.name || "Applicant"
  ).trim()
  const submittedMobile = String(
    body.mobile || rawAnswers.mobile || ""
  ).trim()
  const submittedEmail = String(body.email || rawAnswers.email || "").trim()
  const submittedCountry = String(
    body.country || rawAnswers.country || ""
  ).trim()
  const submittedState = String(body.state || rawAnswers.state || "").trim()
  const submittedCity = String(body.city || rawAnswers.city || "").trim()
  const submittedInstituteId = safeBigInt(
    body.institute_id || rawAnswers.institute_id
  )
  const submittedProgramId = safeBigInt(
    body.programme_id || rawAnswers.programme_id || rawAnswers.program_id
  )
  const submittedCourseId = safeBigInt(body.course_id || rawAnswers.course_id)

  if (!isDraft && (!submittedName || !submittedMobile)) {
    return {
      ok: false,
      error: "Applicant Full Name and Mobile Number are required",
    }
  }

  const parsedUrlLeadId = safeBigInt(body.lead_id)
  let resolvedLead = null

  if (parsedUrlLeadId && parsedUrlLeadId > BigInt(0)) {
    const urlLead = await prisma.leads.findUnique({
      where: { id: parsedUrlLeadId },
    })
    if (urlLead) {
      const urlPhoneTail = normalizePhoneTail(urlLead.mobile)
      const subPhoneTail = normalizePhoneTail(submittedMobile)
      const sameMobile =
        Boolean(urlPhoneTail && subPhoneTail) && urlPhoneTail === subPhoneTail
      const sameEmail =
        Boolean(urlLead.email && submittedEmail) &&
        urlLead.email!.trim().toLowerCase() === submittedEmail.toLowerCase()

      if (sameMobile || sameEmail || (!submittedMobile && !submittedEmail)) {
        resolvedLead = urlLead
      }
    }
  }

  if (!resolvedLead && (submittedMobile || submittedEmail)) {
    const phoneTail = normalizePhoneTail(submittedMobile)
    const orFilters: Array<Record<string, unknown>> = []
    if (phoneTail.length >= 10) {
      orFilters.push({ mobile: { contains: phoneTail } })
    } else if (submittedMobile) {
      orFilters.push({ mobile: submittedMobile })
    }
    if (submittedEmail) {
      orFilters.push({ email: submittedEmail })
    }

    if (orFilters.length > 0) {
      resolvedLead = await prisma.leads.findFirst({
        where: {
          organization_id: BigInt(orgId),
          OR: orFilters,
        },
        orderBy: { id: "desc" },
      })
    }
  }

  let leadId = 0
  const otpVerified = Boolean(body.otp_verified || rawAnswers.otp_verified)
  const emailVerified = Boolean(
    body.email_verified || rawAnswers.email_verified
  )

  if (resolvedLead) {
    leadId = Number(resolvedLead.id)
    const nextWeight = isDraft
      ? Number(resolvedLead.lead_weight_count || 1)
      : Number(resolvedLead.lead_weight_count || 1) + 1
    await prisma.leads.update({
      where: { id: resolvedLead.id },
      data: {
        name: submittedName || resolvedLead.name,
        mobile: submittedMobile || resolvedLead.mobile,
        email: submittedEmail || resolvedLead.email,
        country: submittedCountry || resolvedLead.country,
        state: submittedState || resolvedLead.state,
        city: submittedCity || resolvedLead.city,
        institute_id: submittedInstituteId ?? resolvedLead.institute_id,
        programme_id: submittedProgramId ?? resolvedLead.programme_id,
        faculty_id: submittedCourseId ?? resolvedLead.faculty_id,
        application_form_id: Number(form.id),
        lead_weight_count: nextWeight,
        lead_score: Math.max(
          Number(resolvedLead.lead_score || 0),
          isDraft ? 45 : 75
        ),
        updated_at: now,
      },
    })
  } else if (submittedMobile || submittedName) {
    const defaultPipeline = await prisma.pipelines.findFirst({
      where: { organization_id: orgId },
      orderBy: [{ is_default: "desc" }, { id: "asc" }],
    })
    const firstStage = defaultPipeline
      ? await prisma.pipeline_stages.findFirst({
          where: { lead_pipeline_id: defaultPipeline.id },
          orderBy: { sort_order: "asc" },
        })
      : null

    const newLead = await prisma.leads.create({
      data: {
        organization_id: BigInt(orgId),
        name: submittedName || "Applicant",
        mobile: submittedMobile || "-",
        email: submittedEmail || null,
        country: submittedCountry || "80",
        state: submittedState || null,
        city: submittedCity || null,
        institute_id: submittedInstituteId ?? null,
        programme_id: submittedProgramId ?? null,
        faculty_id: submittedCourseId ?? null,
        application_form_id: Number(form.id),
        pipeline_id: defaultPipeline ? BigInt(defaultPipeline.id) : null,
        stage_id: firstStage ? BigInt(firstStage.id) : null,
        lead_assign_to: BigInt(0),
        lead_weight_count: 1,
        lead_score: isDraft ? 45 : 75,
        lead_registration_date: now,
        created_at: now,
        updated_at: now,
      },
    })
    leadId = Number(newLead.id)
  }

  const completeAnswers: Record<string, unknown> = {
    ...rawAnswers,
    name: submittedName,
    mobile: submittedMobile,
    email: submittedEmail,
    country: submittedCountry,
    state: submittedState,
    city: submittedCity,
    institute_id: submittedInstituteId ? String(submittedInstituteId) : "",
    programme_id: submittedProgramId ? String(submittedProgramId) : "",
    course_id: submittedCourseId ? String(submittedCourseId) : "",
    otp_verified: otpVerified,
    email_verified: emailVerified,
  }

  const keyFields = [
    completeAnswers.name,
    completeAnswers.mobile,
    completeAnswers.email,
    completeAnswers.country,
    completeAnswers.state,
    completeAnswers.city,
    completeAnswers.institute_id,
    completeAnswers.programme_id,
    completeAnswers.qualification,
    completeAnswers.percentage,
  ]
  const filledCount = keyFields.filter(
    (v) => v !== undefined && v !== null && String(v).trim() !== ""
  ).length
  const computedFillPct = isDraft
    ? Math.max(
        15,
        Math.min(95, Math.round((filledCount / keyFields.length) * 100))
      )
    : 100

  const totalBase = Number(form.total_amount || 0)
  let discount = 0
  let appliedCouponId: bigint | null = null

  if (!isDraft && body.coupon_code) {
    const c = await prisma.coupons.findFirst({
      where: {
        organization_id: BigInt(orgId),
        code: String(body.coupon_code).trim().toUpperCase(),
        status: 1,
      },
    })
    const validWindow =
      c &&
      (!c.start_at || now >= c.start_at) &&
      (!c.end_at || now <= c.end_at) &&
      (c.usage_limit === null ||
        c.usage_limit === undefined ||
        c.used_count < c.usage_limit) &&
      (!c.min_amount || totalBase >= Number(c.min_amount))

    if (c && validWindow) {
      discount =
        c.type === "percent"
          ? Math.round((totalBase * Number(c.value)) / 100)
          : Number(c.value)
      if (c.max_discount && discount > Number(c.max_discount)) {
        discount = Number(c.max_discount)
      }
      discount = Math.min(totalBase, discount)
      appliedCouponId = c.id
      await prisma.coupons.update({
        where: { id: c.id },
        data: { used_count: (c.used_count || 0) + 1 },
      })
    }
  }
  const finalAmount = isDraft ? 0 : Math.max(0, totalBase - discount)

  const existingDraft =
    leadId > 0
      ? await prisma.application_form_responses.findFirst({
          where: {
            lead_form_id: form.id,
            lead_id: leadId,
            status: "draft",
          },
          orderBy: { id: "desc" },
        })
      : null

  const responseData = {
    lead_form_id: form.id,
    organization_id: orgId,
    lead_id: leadId,
    response_json: JSON.stringify(completeAnswers),
    current_step: isDraft ? 2 : 4,
    fill_percentage: computedFillPct,
    otp_verified: otpVerified ? 1 : 0,
    email_verified: emailVerified ? 1 : 0,
    payment_amount: Math.round(finalAmount),
    payment_method: isDraft ? null : String(form.gateway || "razorpay"),
    payment_status: isDraft ? 0 : 1,
    status: isDraft ? "draft" : "submitted",
    updated_at: now,
  }

  const resp = existingDraft
    ? await prisma.application_form_responses.update({
        where: { id: existingDraft.id },
        data: responseData,
      })
    : await prisma.application_form_responses.create({
        data: {
          ...responseData,
          created_at: now,
        },
      })

  if (leadId > 0) {
    const appFormTinyInt = Math.min(127, Number(form.id))
    const existingLeadApp = await prisma.lead_applications.findFirst({
      where: {
        lead_id: BigInt(leadId),
        application_form: appFormTinyInt,
      },
    })
    const appPayload = {
      lead_id: BigInt(leadId),
      application_form: appFormTinyInt,
      application_score: computedFillPct,
      payment_status: isDraft ? ("pending" as const) : ("paid" as const),
      payment_method: isDraft ? null : String(form.gateway || "razorpay"),
    }
    if (existingLeadApp) {
      await prisma.lead_applications.update({
        where: { id: existingLeadApp.id },
        data: appPayload,
      })
    } else {
      await prisma.lead_applications.create({
        data: {
          ...appPayload,
          created_at: now,
        },
      })
    }
  }

  if (!isDraft && appliedCouponId) {
    await prisma.coupon_usages.create({
      data: {
        organization_id: BigInt(orgId),
        coupon_id: appliedCouponId,
        lead_id: leadId > 0 ? BigInt(leadId) : null,
        application_id: resp.id,
        used_at: now,
        discount_amount: discount,
        order_amount: totalBase,
        meta_json: JSON.stringify({
          portal: "application_form_show",
          code: form.unique_code,
        }),
        created_at: now,
      },
    })
  }

  revalidatePath(`/application_form_submissions/${form.id}`)
  if (leadId > 0) revalidatePath(`/leads/${leadId}`)

  return JSON.parse(
    JSON.stringify(
      serializeData({
        ok: true,
        id: resp.id,
        leadId,
        finalAmount,
        status: resp.status,
        applicant: {
          name: submittedName,
          mobile: submittedMobile,
          email: submittedEmail,
        },
      })
    )
  )
}
