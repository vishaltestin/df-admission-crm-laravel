"use client"

import * as React from "react"
import { useParams } from "next/navigation"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { LandingPageRenderer } from "@/components/crm/landing-page-renderer"
import { getPublicLandingPageAction } from "@/app/actions/public-lp"

export default function PublicLandingPage() {
  const params = useParams<{ slug: string }>()
  const [loading, setLoading] = React.useState(true)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [page, setPage] = React.useState<any>(null)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [sections, setSections] = React.useState<any[]>([])

  React.useEffect(() => {
    setLoading(true)
    getPublicLandingPageAction(params.slug || "")
      .then((d) => {
        setPage(d.page || null)
        setSections(d.sections || [])
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [params.slug])

  if (loading && !page) {
    return (
      <div className="min-h-screen bg-white px-4 py-16">
        <div className="mx-auto max-w-4xl space-y-6 text-center">
          <Skeleton className="mx-auto h-6 w-44 rounded-full" />
          <Skeleton className="mx-auto h-12 w-3/4" />
          <Skeleton className="mx-auto h-5 w-2/3" />
          <div className="flex justify-center gap-3 pt-2">
            <Skeleton className="h-10 w-36 rounded-md" />
            <Skeleton className="h-10 w-36 rounded-md" />
          </div>
        </div>
      </div>
    )
  }

  if (!page) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <Card className="max-w-md border-slate-200 bg-white p-6 text-center shadow-xs">
          <h2 className="text-base font-bold text-slate-800">
            Landing Page Not Found
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            No published landing page matches <code>/lp/{params.slug}</code>.
          </p>
        </Card>
      </div>
    )
  }

  return <LandingPageRenderer page={page} sections={sections} />
}
