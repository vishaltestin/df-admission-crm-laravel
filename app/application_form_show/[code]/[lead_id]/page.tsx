"use client"

import * as React from "react"
import { useParams } from "next/navigation"
import { useForm, Controller } from "react-hook-form"
import { toast } from "sonner"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { FormSelect } from "@/components/ui/form-select"
import { DatePicker } from "@/components/ui/date-time-picker"
import {
  getPublicApplicationAction,
  getPublicApplicationCitiesAction,
  submitPublicApplicationAction,
} from "@/app/actions/public-application"
import { handleOtpAction } from "@/app/actions/otp"

interface PortalFormValues {
  name: string
  mobile: string
  email: string
  dob: string
  gender: string
  category: string
  father_name: string
  country: string
  state: string
  city: string
  pincode: string
  institute_id: string
  programme_id: string
  course_id: string
  qualification: string
  passing_year: string
  board_university: string
  percentage: string
}

const PASSING_YEARS = Array.from({ length: 14 }, (_, idx) =>
  String(2027 - idx)
)

export default function PublicApplicationFormPage() {
  const params = useParams<{ code: string; lead_id: string }>()
  const [loading, setLoading] = React.useState(true)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [form, setForm] = React.useState<any>(null)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [prefilledLead, setPrefilledLead] = React.useState<any>(null)
  const [overrideAsNewStudent, setOverrideAsNewStudent] = React.useState(false)

  // Lookups returned by getPublicApplicationAction Server Action
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [countries, setCountries] = React.useState<any[]>([])
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [states, setStates] = React.useState<any[]>([])
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [cities, setCities] = React.useState<any[]>([])
  const [citiesLoading, setCitiesLoading] = React.useState(false)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [institutes, setInstitutes] = React.useState<any[]>([])
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [programs, setPrograms] = React.useState<any[]>([])
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [courses, setCourses] = React.useState<any[]>([])

  // OTP & Verification
  const [otpInput, setOtpInput] = React.useState("")
  const [otpSent, setOtpSent] = React.useState(false)
  const [otpVerified, setOtpVerified] = React.useState(false)
  const [emailOtpInput, setEmailOtpInput] = React.useState("")
  const [emailOtpSent, setEmailOtpSent] = React.useState(false)
  const [emailVerified, setEmailVerified] = React.useState(false)

  // Coupon & Submission state
  const [couponCode, setCouponCode] = React.useState("")
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [appliedCoupon, setAppliedCoupon] = React.useState<any>(null)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [submitted, setSubmitted] = React.useState<any>(null)
  const [submitting, setSubmitting] = React.useState(false)
  const [savingDraft, setSavingDraft] = React.useState(false)

  const formMethods = useForm<PortalFormValues>({
    defaultValues: {
      name: "",
      mobile: "",
      email: "",
      dob: "",
      gender: "Male",
      category: "General",
      father_name: "",
      country: "80",
      state: "",
      city: "",
      pincode: "",
      institute_id: "",
      programme_id: "",
      course_id: "",
      qualification: "12th / Intermediate",
      passing_year: "2026",
      board_university: "",
      percentage: "",
    },
  })

  const { register, control, watch, setValue, reset, handleSubmit, getValues } =
    formMethods

  const watchedCountry = watch("country")
  const watchedState = watch("state")
  const watchedCity = watch("city")
  const watchedInstitute = watch("institute_id")
  const watchedProgram = watch("programme_id")
  const watchedMobile = watch("mobile")
  const watchedEmail = watch("email")

  React.useEffect(() => {
    setLoading(true)
    getPublicApplicationAction({
      code: params.code,
      lead_id: params.lead_id,
    })
      .then((d) => {
        setForm(d.form || null)
        const lk = d.lookups || {}
        const cList = lk.countries || []
        const sList = lk.states || []
        const iList = lk.institutes || []
        const pList = lk.programs || []
        const crList = lk.courses || []

        setCountries(cList)
        setStates(sList)
        setInstitutes(iList)
        setPrograms(pList)
        setCourses(crList)

        const defCountry = String(
          d.defaultCountry || cList[0]?.id || "80"
        )
        const defInst = iList[0]?.id ? String(iList[0].id) : ""

        // Parse existing draft if any
        let existingObj: Record<string, unknown> = {}
        if (d.existingResponse?.response_json) {
          try {
            existingObj = JSON.parse(d.existingResponse.response_json || "{}")
            if (Array.isArray(existingObj)) existingObj = {}
          } catch {
            existingObj = {}
          }
        }

        if (d.lead) {
          setPrefilledLead(d.lead)
          const matchLookupId = (
            val: unknown,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            list: any[]
          ): string => {
            const raw = String(val || "").trim()
            if (!raw) return ""
            const byId = list.find((item) => String(item.id) === raw)
            if (byId) return String(byId.id)
            const byName = list.find(
              (item) =>
                String(item.name || "").toLowerCase() === raw.toLowerCase()
            )
            return byName ? String(byName.id) : raw
          }

          const leadCountry =
            matchLookupId(existingObj.country || d.lead.country, cList) ||
            defCountry
          const leadState = matchLookupId(
            existingObj.state || d.lead.state,
            sList
          )

          reset({
            name: String(existingObj.name || d.lead.name || ""),
            mobile: String(existingObj.mobile || d.lead.mobile || ""),
            email: String(existingObj.email || d.lead.email || ""),
            dob: String(existingObj.dob || ""),
            gender: String(existingObj.gender || "Male"),
            category: String(existingObj.category || "General"),
            father_name: String(existingObj.father_name || ""),
            country: leadCountry,
            state: leadState,
            city: String(existingObj.city || d.lead.city || ""),
            pincode: String(existingObj.pincode || ""),
            institute_id: String(
              existingObj.institute_id || d.lead.institute_id || defInst
            ),
            programme_id: String(
              existingObj.programme_id || d.lead.programme_id || ""
            ),
            course_id: String(
              existingObj.course_id || d.lead.faculty_id || ""
            ),
            qualification: String(
              existingObj.qualification || "12th / Intermediate"
            ),
            passing_year: String(existingObj.passing_year || "2026"),
            board_university: String(existingObj.board_university || ""),
            percentage: String(existingObj.percentage || ""),
          })
          if (d.lead.is_verified || Number(d.existingResponse?.otp_verified) === 1) {
            setOtpVerified(true)
          }
          if (Number(d.existingResponse?.email_verified) === 1) {
            setEmailVerified(true)
          }
        } else {
          reset({
            name: "",
            mobile: "",
            email: "",
            dob: "",
            gender: "Male",
            category: "General",
            father_name: "",
            country: defCountry,
            state: "",
            city: "",
            pincode: "",
            institute_id: defInst,
            programme_id: "",
            course_id: "",
            qualification: "12th / Intermediate",
            passing_year: "2026",
            board_university: "",
            percentage: "",
          })
        }
      })
      .finally(() => setLoading(false))
  }, [params.code, params.lead_id, reset])

  // Cascading States for Selected Country
  const statesForCountry = React.useMemo(() => {
    if (!watchedCountry) return states
    const filtered = states.filter(
      (s) => String(s.country_id) === String(watchedCountry)
    )
    return filtered
  }, [states, watchedCountry])

  // Cascading Cities when State changes
  React.useEffect(() => {
    if (!watchedState || !/^\d+$/.test(String(watchedState))) {
      setCities([])
      return
    }
    let cancelled = false
    setCitiesLoading(true)
    getPublicApplicationCitiesAction(watchedState)
      .then((d) => {
        if (!cancelled) {
          setCities(d.cities || [])
        }
      })
      .catch(() => {
        if (!cancelled) setCities([])
      })
      .finally(() => {
        if (!cancelled) setCitiesLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [watchedState])

  // Cascading Programmes for Selected Institute
  const programsForInstitute = React.useMemo(() => {
    if (!watchedInstitute) return programs
    const filtered = programs.filter(
      (p) => !p.institute_id || String(p.institute_id) === String(watchedInstitute)
    )
    return filtered.length > 0 ? filtered : programs
  }, [programs, watchedInstitute])

  // Cascading Courses for Selected Programme
  const coursesForProgram = React.useMemo(() => {
    if (!watchedProgram) return courses
    const filtered = courses.filter(
      (c) => !c.program_id || String(c.program_id) === String(watchedProgram)
    )
    return filtered.length > 0 ? filtered : courses
  }, [courses, watchedProgram])

  const feesBase = Number(form?.fees || 0)
  const taxPct = Number(form?.tax || 0)
  const totalBase = Number(
    form?.total_amount ?? feesBase + (feesBase * taxPct) / 100
  )
  const discount = React.useMemo(() => {
    if (!appliedCoupon) return 0
    const raw =
      appliedCoupon.type === "percent"
        ? Math.round((totalBase * Number(appliedCoupon.value)) / 100)
        : Number(appliedCoupon.value)
    return appliedCoupon.max_discount
      ? Math.min(raw, Number(appliedCoupon.max_discount))
      : raw
  }, [appliedCoupon, totalBase])
  const payable = Math.max(0, totalBase - discount)

  function clearPrefilledLead() {
    setOverrideAsNewStudent(true)
    setPrefilledLead(null)
    setOtpVerified(false)
    setOtpSent(false)
    setEmailVerified(false)
    setEmailOtpSent(false)
    const defCountry = String(countries[0]?.id || "80")
    const defInst = institutes[0]?.id ? String(institutes[0].id) : ""
    reset({
      name: "",
      mobile: "",
      email: "",
      dob: "",
      gender: "Male",
      category: "General",
      father_name: "",
      country: defCountry,
      state: "",
      city: "",
      pincode: "",
      institute_id: defInst,
      programme_id: "",
      course_id: "",
      qualification: "12th / Intermediate",
      passing_year: "2026",
      board_university: "",
      percentage: "",
    })
    toast.info("Cleared pre-filled lead — filling as a new applicant")
  }

  async function submitApplication(
    values: PortalFormValues,
    mode: "submit" | "save_draft"
  ) {
    if (mode === "submit") {
      if (!values.name.trim() || !values.mobile.trim()) {
        toast.error("Please enter your Full Name and Mobile Number")
        return
      }
      if (!values.country) {
        toast.error("Please select your Country")
        return
      }
      setSubmitting(true)
    } else {
      setSavingDraft(true)
    }

    const countryObj = countries.find(
      (c) => String(c.id) === String(values.country)
    )
    const stateObj = states.find((s) => String(s.id) === String(values.state))
    const cityObj = cities.find(
      (ct) =>
        String(ct.id) === String(values.city) ||
        String(ct.name).toLowerCase() === String(values.city).toLowerCase()
    )
    const instObj = institutes.find(
      (i) => String(i.id) === String(values.institute_id)
    )
    const progObj = programs.find(
      (p) => String(p.id) === String(values.programme_id)
    )
    const courseObj = courses.find(
      (c) => String(c.id) === String(values.course_id)
    )

    try {
      const out = await submitPublicApplicationAction({
        action: mode,
        code: params.code,
        lead_id: overrideAsNewStudent ? "0" : params.lead_id,
        ...values,
        otp_verified: otpVerified,
        email_verified: emailVerified,
        answers: {
          ...values,
          country_name: countryObj?.name || "",
          state_name: stateObj?.name || "",
          city_name: cityObj?.name || values.city || "",
          institute_name: instObj?.name || "",
          programme_name: progObj?.name || "",
          program_preference:
            courseObj?.name || progObj?.name || instObj?.name || "",
          course_name: courseObj?.name || "",
          otp_verified: otpVerified,
          email_verified: emailVerified,
        },
        coupon_code: appliedCoupon?.code || "",
      })
      if (out.ok) {
        if (mode === "save_draft") {
          toast.success(
            `Application draft saved (#${out.id})! You can complete submission anytime.`
          )
        } else {
          toast.success("Application submitted successfully!")
          setSubmitted({
            ...out,
            summary: {
              ...values,
              country_name: countryObj?.name || values.country,
              state_name: stateObj?.name || values.state,
              city_name: cityObj?.name || values.city,
              institute_name: instObj?.name || "-",
              programme_name: progObj?.name || "-",
              course_name: courseObj?.name || "-",
            },
          })
        }
      } else {
        toast.error(out.error || "Submission failed")
      }
    } finally {
      setSubmitting(false)
      setSavingDraft(false)
    }
  }

  if (loading && !form) {
    return (
      <div className="min-h-screen bg-slate-50 py-10 px-4">
        <div className="mx-auto max-w-4xl space-y-4">
          <Card className="gap-3 border-slate-200 bg-white p-6 shadow-xs">
            <Skeleton className="h-6 w-64" />
            <Skeleton className="h-4 w-96" />
          </Card>
          <Card className="gap-4 border-slate-200 bg-white p-6 shadow-xs">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {Array.from({ length: 9 }).map((_, i) => (
                <div key={i} className="space-y-1.5">
                  <Skeleton className="h-3.5 w-28" />
                  <Skeleton className="h-9 w-full" />
                </div>
              ))}
            </div>
            <Skeleton className="h-10 w-full rounded" />
          </Card>
        </div>
      </div>
    )
  }

  if (!form) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <Card className="max-w-md border-slate-200 bg-white p-6 text-center shadow-xs">
          <h2 className="text-base font-bold text-slate-800">
            Application Form Not Found
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            No active admission form matches code <code>{params.code}</code>.
          </p>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-100 py-8 px-4">
      <Card className="mx-auto max-w-4xl gap-0 overflow-hidden border-slate-200 bg-white py-0 shadow-md">
        {/* PORTAL HEADER */}
        <div className="bg-gradient-to-r from-[#405189] to-[#2a3760] px-6 py-5 text-white">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-medium uppercase tracking-wider text-white/80">
                Online Admission Portal • Code:{" "}
                <span className="font-mono font-bold text-white">
                  {form.unique_code}
                </span>
              </div>
              <h1 className="mt-1 text-xl font-bold">
                {form.title || form.form_name}
              </h1>
              {form.description && (
                <p className="mt-1 text-xs text-white/85">{form.description}</p>
              )}
            </div>
            <div className="rounded-lg bg-white/10 px-3.5 py-2 text-right backdrop-blur-xs">
              <div className="text-[10px] uppercase tracking-wider text-white/75">
                Application Fee
              </div>
              <div className="text-lg font-bold text-emerald-300">
                ₹{payable.toLocaleString("en-IN")}
              </div>
              <div className="text-[10px] text-white/75">
                Incl. {taxPct}% GST via{" "}
                <span className="uppercase">{form.gateway || "razorpay"}</span>
              </div>
            </div>
          </div>
        </div>

        {submitted ? (
          <div className="space-y-5 p-8 text-xs text-slate-800">
            <div className="text-center">
              <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-100 text-2xl font-bold text-emerald-700">
                ✓
              </div>
              <h2 className="mt-3 text-lg font-bold text-slate-900">
                Application Submitted Successfully!
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                Application ID <strong>#{submitted.id}</strong> • Linked Student
                Lead <strong>#{submitted.leadId}</strong> • Fee Paid:{" "}
                <strong className="text-emerald-700">
                  ₹{Number(submitted.finalAmount || 0).toLocaleString("en-IN")}
                </strong>
              </p>
            </div>

            {submitted.summary && (
              <div className="mx-auto max-w-2xl rounded-lg border border-slate-200 bg-slate-50 p-4">
                <h4 className="mb-2.5 border-b border-slate-200 pb-1.5 text-xs font-bold uppercase tracking-wide text-[#405189]">
                  Submitted Student Receipt Summary
                </h4>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <span className="text-slate-500">Applicant Name:</span>{" "}
                    <strong className="text-slate-900">
                      {submitted.summary.name}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Mobile:</span>{" "}
                    <strong className="font-mono text-slate-900">
                      {submitted.summary.mobile}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Email:</span>{" "}
                    <strong className="text-slate-900">
                      {submitted.summary.email || "-"}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Location:</span>{" "}
                    <strong className="text-slate-900">
                      {[
                        submitted.summary.city_name,
                        submitted.summary.state_name,
                        submitted.summary.country_name,
                      ]
                        .filter(Boolean)
                        .join(", ") || "-"}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Institute:</span>{" "}
                    <strong className="text-slate-900">
                      {submitted.summary.institute_name}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Programme / Course:</span>{" "}
                    <strong className="text-slate-900">
                      {submitted.summary.programme_name}
                      {submitted.summary.course_name &&
                      submitted.summary.course_name !== "-"
                        ? ` — ${submitted.summary.course_name}`
                        : ""}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Qualification:</span>{" "}
                    <strong className="text-slate-900">
                      {submitted.summary.qualification} (
                      {submitted.summary.percentage || "-"}%)
                    </strong>
                  </div>
                </div>
              </div>
            )}

            <div className="flex justify-center gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => window.print()}
              >
                Print Receipt
              </Button>
              <Button
                type="button"
                onClick={() => {
                  setSubmitted(null)
                  clearPrefilledLead()
                }}
                className="bg-[#405189] text-white hover:bg-[#364574]"
              >
                Submit Another Student Application
              </Button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit((vals) => submitApplication(vals, "submit"))}
            className="space-y-6 p-6 text-xs text-slate-800"
          >
            {/* Pre-filled Lead Banner with 1-Click Reset for New Student */}
            {prefilledLead && !overrideAsNewStudent && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-sky-900">
                <div>
                  <span className="font-semibold">
                    Pre-filled from Lead #{prefilledLead.id} (
                    {prefilledLead.name})
                  </span>
                  <span className="ml-1.5 text-[11px] text-sky-700">
                    — Editing the mobile/email automatically creates or links a separate student profile!
                  </span>
                </div>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={clearPrefilledLead}
                  className="border-sky-300 bg-white text-[11px] text-sky-800 hover:bg-sky-100"
                >
                  Clear &amp; Fill as New Student
                </Button>
              </div>
            )}

            {/* SECTION 1: PERSONAL & CONTACT INFORMATION */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 border-b border-slate-200 pb-1.5">
                <Badge className="bg-[#405189] text-[10px] text-white">1</Badge>
                <h3 className="text-xs font-bold uppercase tracking-wide text-[#405189]">
                  Personal &amp; Contact Information
                </h3>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                <div>
                  <Label className="mb-1 block text-xs font-semibold text-slate-800">
                    Applicant Full Name *
                  </Label>
                  <Input
                    required
                    placeholder="Enter student full name"
                    {...register("name", { required: true })}
                    className="h-9 border-slate-300 bg-white text-xs text-slate-900"
                  />
                </div>

                <div>
                  <Label className="mb-1 block text-xs font-semibold text-slate-800">
                    Mobile Number *
                  </Label>
                  <div className="flex gap-1.5">
                    <Input
                      required
                      placeholder="10-digit mobile number"
                      {...register("mobile", {
                        required: true,
                        onChange: () => setOtpVerified(false),
                      })}
                      className="h-9 flex-1 border-slate-300 bg-white text-xs text-slate-900"
                    />
                    {!otpVerified && (
                      <Button
                        type="button"
                        onClick={async () => {
                          if (!watchedMobile) {
                            toast.error("Enter mobile number first")
                            return
                          }
                          const d = await handleOtpAction({
                            action: "send",
                            type: "mobile",
                            recipient: watchedMobile,
                            organization_id: form.organization_id || 1,
                          })
                          if (d.ok) {
                            setOtpSent(true)
                            toast.success(`OTP Sent (Demo: ${d.demo_otp})`)
                          }
                        }}
                        className="h-9 bg-slate-800 px-2.5 text-[11px] font-semibold text-white hover:bg-slate-700"
                      >
                        {otpSent ? "Resend" : "Send OTP"}
                      </Button>
                    )}
                  </div>
                  {otpSent && !otpVerified && (
                    <div className="mt-1.5 flex gap-1.5">
                      <Input
                        placeholder="6-digit OTP"
                        value={otpInput}
                        onChange={(e) => setOtpInput(e.target.value)}
                        className="h-8 flex-1 border-emerald-400 bg-white font-mono text-xs text-slate-900"
                      />
                      <Button
                        type="button"
                        size="sm"
                        onClick={async () => {
                          const d = await handleOtpAction({
                            action: "verify",
                            recipient: watchedMobile,
                            otp_code: otpInput,
                          })
                          if (d.ok && d.verified) {
                            setOtpVerified(true)
                            toast.success("Mobile verified!")
                          } else {
                            toast.error(d.error || "Invalid OTP")
                          }
                        }}
                        className="h-8 bg-emerald-600 px-2.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                      >
                        Verify
                      </Button>
                    </div>
                  )}
                  {otpVerified && (
                    <div className="mt-1 text-[11px] font-semibold text-emerald-600">
                      ✓ Mobile Verified via OTP
                    </div>
                  )}
                </div>

                <div>
                  <Label className="mb-1 block text-xs font-semibold text-slate-800">
                    Email Address *
                  </Label>
                  <div className="flex gap-1.5">
                    <Input
                      required
                      type="email"
                      placeholder="student@example.com"
                      {...register("email", {
                        required: true,
                        onChange: () => setEmailVerified(false),
                      })}
                      className="h-9 flex-1 border-slate-300 bg-white text-xs text-slate-900"
                    />
                    {!emailVerified && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={async () => {
                          if (!watchedEmail) {
                            toast.error("Enter email address first")
                            return
                          }
                          const d = await handleOtpAction({
                            action: "send",
                            type: "email",
                            recipient: watchedEmail,
                            organization_id: form.organization_id || 1,
                          })
                          if (d.ok) {
                            setEmailOtpSent(true)
                            toast.success(
                              `Email Code Sent (Demo: ${d.demo_otp})`
                            )
                          }
                        }}
                        className="h-9 border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {emailOtpSent ? "Resend" : "Verify"}
                      </Button>
                    )}
                  </div>
                  {emailOtpSent && !emailVerified && (
                    <div className="mt-1.5 flex gap-1.5">
                      <Input
                        placeholder="6-digit Email OTP"
                        value={emailOtpInput}
                        onChange={(e) => setEmailOtpInput(e.target.value)}
                        className="h-8 flex-1 border-emerald-400 bg-white font-mono text-xs text-slate-900"
                      />
                      <Button
                        type="button"
                        size="sm"
                        onClick={async () => {
                          const d = await handleOtpAction({
                            action: "verify",
                            recipient: watchedEmail,
                            otp_code: emailOtpInput,
                          })
                          if (d.ok && d.verified) {
                            setEmailVerified(true)
                            toast.success("Email verified!")
                          } else {
                            toast.error(d.error || "Invalid Email OTP")
                          }
                        }}
                        className="h-8 bg-emerald-600 px-2.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                      >
                        Confirm
                      </Button>
                    </div>
                  )}
                  {emailVerified && (
                    <div className="mt-1 text-[11px] font-semibold text-emerald-600">
                      ✓ Email Verified
                    </div>
                  )}
                </div>

                <div>
                  <Label className="mb-1 block text-xs font-semibold text-slate-800">
                    Date of Birth
                  </Label>
                  <Controller
                    control={control}
                    name="dob"
                    render={({ field }) => (
                      <DatePicker
                        value={field.value}
                        onChange={field.onChange}
                        placeholder="Select Date of Birth"
                        className="border-slate-300 bg-white text-slate-900"
                      />
                    )}
                  />
                </div>

                <div>
                  <Label className="mb-1 block text-xs font-semibold text-slate-800">
                    Gender
                  </Label>
                  <Controller
                    control={control}
                    name="gender"
                    render={({ field }) => (
                      <FormSelect
                        value={field.value}
                        onValueChange={field.onChange}
                        className="h-9 w-full border-slate-300 bg-white text-xs text-slate-900"
                      >
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </FormSelect>
                    )}
                  />
                </div>

                <div>
                  <Label className="mb-1 block text-xs font-semibold text-slate-800">
                    Category
                  </Label>
                  <Controller
                    control={control}
                    name="category"
                    render={({ field }) => (
                      <FormSelect
                        value={field.value}
                        onValueChange={field.onChange}
                        className="h-9 w-full border-slate-300 bg-white text-xs text-slate-900"
                      >
                        <option value="General">General</option>
                        <option value="OBC">OBC</option>
                        <option value="SC">SC</option>
                        <option value="ST">ST</option>
                        <option value="EWS">EWS</option>
                      </FormSelect>
                    )}
                  />
                </div>

                <div className="sm:col-span-3">
                  <Label className="mb-1 block text-xs font-semibold text-slate-800">
                    Father&apos;s / Guardian&apos;s Name
                  </Label>
                  <Input
                    placeholder="Enter Father's or Guardian's Full Name"
                    {...register("father_name")}
                    className="h-9 border-slate-300 bg-white text-xs text-slate-900"
                  />
                </div>
              </div>
            </div>

            {/* SECTION 2: CASCADING COUNTRY -> STATE -> CITY */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 border-b border-slate-200 pb-1.5">
                <Badge className="bg-[#405189] text-[10px] text-white">2</Badge>
                <h3 className="text-xs font-bold uppercase tracking-wide text-[#405189]">
                  Address &amp; Domicile Details (Country, State &amp; City)
                </h3>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-4">
                <div>
                  <Label className="mb-1 block text-xs font-semibold text-slate-800">
                    Country *
                  </Label>
                  <Controller
                    control={control}
                    name="country"
                    render={({ field }) => (
                      <FormSelect
                        value={field.value}
                        onValueChange={(val) => {
                          field.onChange(val)
                          setValue("state", "")
                          setValue("city", "")
                        }}
                        placeholder="Select Country"
                        className="h-9 w-full border-slate-300 bg-white text-xs text-slate-900"
                      >
                        <option value="">Select Country</option>
                        {countries.map((c) => (
                          <option key={c.id} value={String(c.id)}>
                            {c.name}
                          </option>
                        ))}
                      </FormSelect>
                    )}
                  />
                </div>

                <div>
                  <Label className="mb-1 block text-xs font-semibold text-slate-800">
                    State / Province *
                  </Label>
                  {statesForCountry.length > 0 ? (
                    <Controller
                      control={control}
                      name="state"
                      render={({ field }) => (
                        <FormSelect
                          value={field.value}
                          onValueChange={(val) => {
                            field.onChange(val)
                            setValue("city", "")
                          }}
                          placeholder="Select State"
                          className="h-9 w-full border-slate-300 bg-white text-xs text-slate-900"
                        >
                          <option value="">Select State</option>
                          {statesForCountry.map((st) => (
                            <option key={st.id} value={String(st.id)}>
                              {st.name}
                            </option>
                          ))}
                        </FormSelect>
                      )}
                    />
                  ) : (
                    <Input
                      placeholder="Enter State / Province"
                      {...register("state")}
                      className="h-9 border-slate-300 bg-white text-xs text-slate-900"
                    />
                  )}
                </div>

                <div>
                  <Label className="mb-1 block text-xs font-semibold text-slate-800">
                    City / District *
                  </Label>
                  {cities.length > 0 ? (
                    <Controller
                      control={control}
                      name="city"
                      render={({ field }) => {
                        const matchedOption = cities.some(
                          (ct) =>
                            String(ct.id) === String(field.value) ||
                            String(ct.name) === String(field.value)
                        )
                        return (
                          <FormSelect
                            value={field.value}
                            onValueChange={field.onChange}
                            placeholder={
                              citiesLoading ? "Loading cities..." : "Select City"
                            }
                            className="h-9 w-full border-slate-300 bg-white text-xs text-slate-900"
                          >
                            <option value="">Select City</option>
                            {!matchedOption && watchedCity && (
                              <option value={watchedCity}>{watchedCity}</option>
                            )}
                            {cities.map((ct) => (
                              <option key={ct.id} value={String(ct.id)}>
                                {ct.name}
                              </option>
                            ))}
                          </FormSelect>
                        )
                      }}
                    />
                  ) : (
                    <Input
                      placeholder={
                        citiesLoading
                          ? "Loading cities..."
                          : "Select state or enter city"
                      }
                      {...register("city")}
                      className="h-9 border-slate-300 bg-white text-xs text-slate-900"
                    />
                  )}
                </div>

                <div>
                  <Label className="mb-1 block text-xs font-semibold text-slate-800">
                    PIN / Postal Code
                  </Label>
                  <Input
                    placeholder="e.g. 110001"
                    {...register("pincode")}
                    className="h-9 border-slate-300 bg-white text-xs text-slate-900"
                  />
                </div>
              </div>
            </div>

            {/* SECTION 3: PROGRAMME & INSTITUTE PREFERENCE */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 border-b border-slate-200 pb-1.5">
                <Badge className="bg-[#405189] text-[10px] text-white">3</Badge>
                <h3 className="text-xs font-bold uppercase tracking-wide text-[#405189]">
                  Institute, Programme &amp; Course Preference
                </h3>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                <div>
                  <Label className="mb-1 block text-xs font-semibold text-slate-800">
                    Preferred Institute / Campus *
                  </Label>
                  <Controller
                    control={control}
                    name="institute_id"
                    render={({ field }) => (
                      <FormSelect
                        value={field.value}
                        onValueChange={(val) => {
                          field.onChange(val)
                          setValue("programme_id", "")
                          setValue("course_id", "")
                        }}
                        placeholder="Select Institute"
                        className="h-9 w-full border-slate-300 bg-white text-xs text-slate-900"
                      >
                        <option value="">Select Institute</option>
                        {institutes.map((inst) => (
                          <option key={inst.id} value={String(inst.id)}>
                            {inst.name}
                          </option>
                        ))}
                      </FormSelect>
                    )}
                  />
                </div>

                <div>
                  <Label className="mb-1 block text-xs font-semibold text-slate-800">
                    Preferred Programme *
                  </Label>
                  <Controller
                    control={control}
                    name="programme_id"
                    render={({ field }) => (
                      <FormSelect
                        value={field.value}
                        onValueChange={(val) => {
                          field.onChange(val)
                          setValue("course_id", "")
                        }}
                        placeholder="Select Programme"
                        className="h-9 w-full border-slate-300 bg-white text-xs text-slate-900"
                      >
                        <option value="">Select Programme</option>
                        {programsForInstitute.map((p) => (
                          <option key={p.id} value={String(p.id)}>
                            {p.name}
                          </option>
                        ))}
                      </FormSelect>
                    )}
                  />
                </div>

                <div>
                  <Label className="mb-1 block text-xs font-semibold text-slate-800">
                    Course / Specialization *
                  </Label>
                  <Controller
                    control={control}
                    name="course_id"
                    render={({ field }) => (
                      <FormSelect
                        value={field.value}
                        onValueChange={field.onChange}
                        placeholder="Select Course"
                        className="h-9 w-full border-slate-300 bg-white text-xs text-slate-900"
                      >
                        <option value="">Select Course / Specialization</option>
                        {coursesForProgram.map((c) => (
                          <option key={c.id} value={String(c.id)}>
                            {c.name}
                          </option>
                        ))}
                      </FormSelect>
                    )}
                  />
                </div>
              </div>
            </div>

            {/* SECTION 4: ACADEMIC QUALIFICATION */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 border-b border-slate-200 pb-1.5">
                <Badge className="bg-[#405189] text-[10px] text-white">4</Badge>
                <h3 className="text-xs font-bold uppercase tracking-wide text-[#405189]">
                  Academic Qualification Details
                </h3>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-4">
                <div>
                  <Label className="mb-1 block text-xs font-semibold text-slate-800">
                    Highest Qualification *
                  </Label>
                  <Controller
                    control={control}
                    name="qualification"
                    render={({ field }) => (
                      <FormSelect
                        value={field.value}
                        onValueChange={field.onChange}
                        className="h-9 w-full border-slate-300 bg-white text-xs text-slate-900"
                      >
                        <option value="10th / High School">
                          10th / High School
                        </option>
                        <option value="12th / Intermediate">
                          12th / Intermediate
                        </option>
                        <option value="Diploma">Polytechnic / Diploma</option>
                        <option value="Undergraduate">
                          Undergraduate (Bachelor&apos;s)
                        </option>
                        <option value="Postgraduate">
                          Postgraduate (Master&apos;s)
                        </option>
                      </FormSelect>
                    )}
                  />
                </div>

                <div>
                  <Label className="mb-1 block text-xs font-semibold text-slate-800">
                    Year of Passing
                  </Label>
                  <Controller
                    control={control}
                    name="passing_year"
                    render={({ field }) => (
                      <FormSelect
                        value={field.value}
                        onValueChange={field.onChange}
                        className="h-9 w-full border-slate-300 bg-white text-xs text-slate-900"
                      >
                        {PASSING_YEARS.map((yr) => (
                          <option key={yr} value={yr}>
                            {yr}
                          </option>
                        ))}
                      </FormSelect>
                    )}
                  />
                </div>

                <div>
                  <Label className="mb-1 block text-xs font-semibold text-slate-800">
                    Board / University
                  </Label>
                  <Input
                    placeholder="e.g. CBSE / ICSE / Delhi University"
                    {...register("board_university")}
                    className="h-9 border-slate-300 bg-white text-xs text-slate-900"
                  />
                </div>

                <div>
                  <Label className="mb-1 block text-xs font-semibold text-slate-800">
                    Percentage / CGPA *
                  </Label>
                  <Input
                    required
                    placeholder="e.g. 86.5%"
                    {...register("percentage", { required: true })}
                    className="h-9 border-slate-300 bg-white text-xs text-slate-900"
                  />
                </div>
              </div>
            </div>

            {/* COUPON & FEE SUMMARY */}
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-1 gap-2">
                  <Input
                    placeholder="Have a Scholarship / Promo Code? (e.g. WELCOME20)"
                    value={couponCode}
                    onChange={(e) =>
                      setCouponCode(e.target.value.toUpperCase())
                    }
                    className="h-9 max-w-xs border-slate-300 bg-white font-mono text-xs uppercase text-slate-900"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={async () => {
                      if (!couponCode) return
                      const d = await getPublicApplicationAction({
                        code: params.code,
                        lead_id: params.lead_id,
                        coupon: couponCode,
                      })
                      if ("coupon" in d && d.coupon) {
                        setAppliedCoupon(d.coupon)
                        toast.success(`Coupon ${d.coupon.code} applied!`)
                      } else {
                        setAppliedCoupon(null)
                        toast.error(
                          ("couponError" in d && d.couponError) ||
                            "Invalid or expired coupon"
                        )
                      }
                    }}
                    className="h-9 border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-100"
                  >
                    Apply Coupon
                  </Button>
                </div>

                <div className="text-right">
                  <div className="text-[11px] text-slate-600">
                    Base ₹{feesBase.toLocaleString("en-IN")} + {taxPct}% GST ={" "}
                    <strong>₹{totalBase.toLocaleString("en-IN")}</strong>
                    {discount > 0 && (
                      <span className="ml-2 font-semibold text-emerald-700">
                        (Coupon −₹{discount.toLocaleString("en-IN")})
                      </span>
                    )}
                  </div>
                  <div className="text-sm font-bold text-slate-900">
                    Net Payable:{" "}
                    <span className="text-emerald-700">
                      ₹{payable.toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* ACTION BAR: SAVE DRAFT + PAY & SUBMIT */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <Button
                type="button"
                variant="outline"
                disabled={savingDraft || submitting}
                onClick={() => submitApplication(getValues(), "save_draft")}
                className="h-10 border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                {savingDraft ? "Saving Draft..." : "Save as Draft"}
              </Button>

              <Button
                type="submit"
                disabled={submitting || savingDraft}
                className="h-10 bg-[#0ab39c] px-6 text-sm font-bold text-white hover:bg-[#099885]"
              >
                {submitting
                  ? "Submitting Application..."
                  : payable > 0
                    ? `Pay ₹${payable.toLocaleString("en-IN")} & Submit Application`
                    : "Submit Application"}
              </Button>
            </div>
          </form>
        )}
      </Card>
    </div>
  )
}
