export interface ScoreBreakdownItem {
  label: string
  points: number
  maxPoints: number
  reason: string
}

export interface LeadScoreSummary {
  totalScore: number
  weightCount: number
  grade: "Hot" | "Warm" | "Cold"
  breakdown: ScoreBreakdownItem[]
}

/**
 * Computes a transparent, deterministic Lead Score (0–100) and explains Lead Weight (`lead_weight_count`),
 * aligned with `df-laravel-crm` (`LeadCreationService`, `AutomationRawLeadController`, `LeadController`).
 */
export function computeLeadScoreSummary(params: {
  lead: {
    name?: string | null
    mobile?: string | null
    email?: string | null
    city?: string | number | null
    state?: string | number | null
    institute_id?: bigint | number | string | null
    programme_id?: bigint | number | string | null
    faculty_id?: bigint | number | string | null
    lead_source_id?: bigint | number | string | null
    lead_score?: number | null
    lead_weight_count?: number | null
  }
  stageIndex?: number
  totalStages?: number
  notesCount?: number
  callsCount?: number
  eventsCount?: number
  commsCount?: number
  docsApprovedCount?: number
  appFillPct?: number
  isFeePaid?: boolean
}): LeadScoreSummary {
  const {
    lead,
    stageIndex = 0,
    totalStages = 1,
    notesCount = 0,
    callsCount = 0,
    eventsCount = 0,
    commsCount = 0,
    docsApprovedCount = 0,
    appFillPct = 0,
    isFeePaid = false,
  } = params

  // 1. Profile Completeness (max 25 pts)
  let profilePts = 0
  const profileParts: string[] = []
  if (lead.name && lead.mobile) {
    profilePts += 10
    profileParts.push("Name & Mobile (+10)")
  }
  if (lead.email) {
    profilePts += 5
    profileParts.push("Email (+5)")
  }
  if (lead.state || lead.city) {
    profilePts += 5
    profileParts.push("Location (+5)")
  }
  if (lead.institute_id || lead.programme_id || lead.faculty_id) {
    profilePts += 5
    profileParts.push("Academic Preference (+5)")
  }

  // 2. Pipeline Stage Progression (max 25 pts)
  const safeTotalStages = Math.max(1, totalStages)
  const clampedIdx = Math.max(0, stageIndex)
  const stagePts =
    safeTotalStages > 1
      ? Math.min(25, Math.round(((clampedIdx + 1) / safeTotalStages) * 25))
      : 10

  // 3. Counsellor & Omni-channel Engagement (max 20 pts)
  const rawEngage =
    Math.min(8, notesCount * 4) +
    Math.min(6, callsCount * 3) +
    Math.min(4, eventsCount * 4) +
    Math.min(2, commsCount * 1)
  const engagePts = Math.min(20, rawEngage)

  // 4. Application Form, Fee Payment & Document Verification (max 30 pts)
  let appPts = 0
  if (isFeePaid) {
    appPts += 25
  } else if (appFillPct >= 100) {
    appPts += 18
  } else if (appFillPct > 0) {
    appPts += Math.round((appFillPct / 100) * 15)
  }
  if (docsApprovedCount > 0) {
    appPts = Math.min(30, appPts + 5)
  }

  const computedTotal = Math.min(
    100,
    profilePts + stagePts + engagePts + appPts
  )

  const weightCount = Math.max(1, Number(lead.lead_weight_count ?? 1))
  const totalScore = Math.max(computedTotal, Math.min(100, Number(lead.lead_score ?? 0)))

  const grade: "Hot" | "Warm" | "Cold" =
    totalScore >= 70 || isFeePaid
      ? "Hot"
      : totalScore >= 40
        ? "Warm"
        : "Cold"

  return {
    totalScore,
    weightCount,
    grade,
    breakdown: [
      {
        label: "Profile Completeness",
        points: profilePts,
        maxPoints: 25,
        reason:
          profileParts.length > 0
            ? profileParts.join(", ")
            : "Basic contact fields pending",
      },
      {
        label: "Pipeline Stage Progression",
        points: stagePts,
        maxPoints: 25,
        reason: `Stage ${clampedIdx + 1} of ${safeTotalStages} in admissions pipeline`,
      },
      {
        label: "Counsellor Engagement",
        points: engagePts,
        maxPoints: 20,
        reason: `${notesCount} note(s), ${callsCount} call(s), ${eventsCount} event(s), ${commsCount} message(s)`,
      },
      {
        label: "Application & Verification",
        points: appPts,
        maxPoints: 30,
        reason: isFeePaid
          ? `Application fee paid (${docsApprovedCount} doc verified)`
          : `${appFillPct}% application form filled (${docsApprovedCount} doc verified)`,
      },
    ],
  }
}
