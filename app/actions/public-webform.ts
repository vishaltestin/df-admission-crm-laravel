"use server"

import { headers } from "next/headers"
import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/prisma"
import { safeBigInt, serializeData } from "@/lib/serialize"

function normalizePhoneTail(mobile: string | null | undefined): string {
  const digits = String(mobile || "").replace(/\D+/g, "")
  return digits.length >= 10 ? digits.slice(-10) : digits
}

export async function getPublicWebformAction(formIdInput: string) {
  const formId = String(formIdInput || "").trim()
  const form = await prisma.web_forms.findFirst({ where: { form_id: formId } })
  if (!form) {
    return { ok: false, form: null, attributes: [] }
  }

  await prisma.web_forms.update({
    where: { id: form.id },
    data: { view_count: { increment: 1 } },
  })

  const orgId = form.organization_id || 1
  const [attributes, countries, states, cities, institutes, programs, courses] =
    await Promise.all([
      prisma.web_form_attributes.findMany({
        where: { web_form_id: form.id },
        orderBy: { sort_order: "asc" },
      }),
      prisma.countries.findMany({ orderBy: { name: "asc" } }),
      prisma.states.findMany({ orderBy: { name: "asc" } }),
      prisma.cities.findMany({ orderBy: { name: "asc" } }),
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

  return JSON.parse(
    JSON.stringify(
      serializeData({
        ok: true,
        form,
        attributes,
        countries,
        states,
        cities,
        institutes,
        programs,
        courses,
      })
    )
  )
}

export async function submitPublicWebformAction(body: Record<string, unknown>) {
  try {
    const form = await prisma.web_forms.findFirst({
      where: { form_id: String(body.form_id || "") },
    })
    const now = new Date()
    const orgId = form?.organization_id || 1

    const extraObj: Record<string, unknown> =
      typeof body.extra === "object" && body.extra !== null
        ? { ...(body.extra as Record<string, unknown>) }
        : {}

    const submittedName = String(
      body.name || extraObj.name || "WebForm Student"
    ).trim()
    const submittedMobile = String(
      body.mobile || extraObj.mobile || ""
    ).trim()
    const submittedEmail =
      body.email || extraObj.email
        ? String(body.email || extraObj.email).trim()
        : null

    if (form) {
      await prisma.web_forms.update({
        where: { id: form.id },
        data: { submit_count: { increment: 1 } },
      })
    }

    let linkedLeadId: bigint | null = null

    if (!form || form.create_lead) {
      const phoneTail = normalizePhoneTail(submittedMobile)
      const existingLead =
        phoneTail.length >= 10
          ? await prisma.leads.findFirst({
              where: {
                organization_id: BigInt(orgId),
                mobile: { contains: phoneTail },
              },
              orderBy: { id: "desc" },
            })
          : submittedEmail
            ? await prisma.leads.findFirst({
                where: {
                  organization_id: BigInt(orgId),
                  email: submittedEmail,
                },
                orderBy: { id: "desc" },
              })
            : null

      if (existingLead) {
        linkedLeadId = existingLead.id
        await prisma.leads.update({
          where: { id: existingLead.id },
          data: {
            lead_weight_count: Number(existingLead.lead_weight_count || 1) + 1,
            email: existingLead.email || submittedEmail,
            city:
              body.city || extraObj.city
                ? String(body.city || extraObj.city)
                : existingLead.city,
            state:
              body.state || extraObj.state
                ? String(body.state || extraObj.state)
                : existingLead.state,
            updated_at: now,
          },
        })
      } else {
        const firstStatus = await prisma.lead_statuses.findFirst({
          where: {
            OR: [
              { organization_id: BigInt(orgId) },
              { organization_id: null },
            ],
          },
          orderBy: { sort_order: "asc" },
        })

        const createdLead = await prisma.leads.create({
          data: {
            organization_id: BigInt(orgId),
            name: submittedName,
            mobile: submittedMobile,
            email: submittedEmail,
            city:
              body.city || extraObj.city
                ? String(body.city || extraObj.city)
                : null,
            state:
              body.state || extraObj.state
                ? String(body.state || extraObj.state)
                : null,
            country:
              body.country || extraObj.country
                ? String(body.country || extraObj.country)
                : "India",
            institute_id:
              safeBigInt(body.institute_id) ?? safeBigInt(extraObj.institute),
            programme_id:
              safeBigInt(body.programme_id) ?? safeBigInt(extraObj.programme),
            lead_source_id: form?.lead_source_id
              ? BigInt(form.lead_source_id)
              : null,
            lead_campaign_id: form?.lead_campaign_id
              ? BigInt(form.lead_campaign_id)
              : null,
            pipeline_id: form?.pipeline_id ? BigInt(form.pipeline_id) : null,
            type_id: form?.type_id ? BigInt(form.type_id) : null,
            lead_status_id: firstStatus?.id ?? null,
            application_form_id: form?.application_form_id
              ? Number(form.application_form_id)
              : null,
            extra_fields_json: Object.keys(extraObj).length
              ? JSON.stringify(extraObj)
              : null,
            lead_assign_to: BigInt(0),
            lead_weight_count: 1,
            lead_score: 30,
            lead_registration_date: now,
            created_at: now,
            updated_at: now,
          },
        })
        linkedLeadId = createdLead.id
      }
    }

    if (form) {
      const hdrs = await headers()
      const ipAddress =
        hdrs.get("x-forwarded-for")?.split(",")[0]?.trim()?.slice(0, 64) || null

      await prisma.web_form_submissions.create({
        data: {
          web_form_id: form.id,
          form_code: form.form_id || String(form.id),
          organization_id: orgId,
          lead_id: linkedLeadId,
          applicant_name: submittedName || null,
          applicant_mobile: submittedMobile || null,
          applicant_email: submittedEmail,
          otp_verified: Boolean(body.otp_verified),
          payload_json: JSON.stringify({
            ...extraObj,
            name: submittedName,
            mobile: submittedMobile,
            email: submittedEmail || "",
            otp_verified: Boolean(body.otp_verified),
          }),
          ip_address: ipAddress,
          created_at: now,
        },
      })
      revalidatePath(`/webforms/${form.id}/submissions`)
    }

    revalidatePath("/leads")
    return JSON.parse(
      JSON.stringify(
        serializeData({
          ok: true,
          lead_id: linkedLeadId,
          action: form?.submit_success_action || "message",
          redirect_url:
            form?.submit_success_action === "redirect"
              ? form.submit_success_content
              : null,
          message:
            form?.submit_success_action === "redirect"
              ? "Redirecting..."
              : form?.submit_success_content ||
                "Thanks for your time. Our team will contact you soon.",
        })
      )
    )
  } catch (err) {
    const message = err instanceof Error ? err.message : "Submission failed"
    return JSON.parse(JSON.stringify({ ok: false, error: message }))
  }
}
