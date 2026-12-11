"use server"

import { prisma } from "@/lib/prisma"
import { getOptionalSessionContext } from "@/lib/session"
import { serializeData } from "@/lib/serialize"

export async function getNotificationsAction(filterType: string = "all") {
  const ctx = await getOptionalSessionContext()
  if (!ctx) {
    return { unreadCount: 0, totalCount: 0, items: [] }
  }

  const baseWhere: Record<string, unknown> = {
    organization_id: BigInt(ctx.orgId),
  }

  const [unreadCount, totalCount, items] = await Promise.all([
    prisma.notifications.count({
      where: { ...baseWhere, is_read: 0 },
    }),
    prisma.notifications.count({
      where: baseWhere,
    }),
    prisma.notifications.findMany({
      where:
        filterType === "message" || filterType === "alert"
          ? { ...baseWhere, type: filterType }
          : baseWhere,
      orderBy: { id: "desc" },
      take: 25,
    }),
  ])

  return JSON.parse(
    JSON.stringify(
      serializeData({
        unreadCount,
        totalCount,
        items,
      })
    )
  )
}

export async function mutateNotificationsAction(body: {
  action: string
  id?: string | number
  ids?: Array<string | number>
}) {
  const ctx = await getOptionalSessionContext()
  if (!ctx) {
    return { ok: false, error: "Unauthorized" }
  }

  const action = String(body.action || "")
  const now = new Date()

  if (action === "read" && body.id) {
    await prisma.notifications.update({
      where: { id: BigInt(body.id) },
      data: { is_read: 1, read_at: now, updated_at: now },
    })
  } else if (action === "read_bulk" && Array.isArray(body.ids)) {
    const ids = body.ids.map((n: number | string) => BigInt(n))
    if (ids.length > 0) {
      await prisma.notifications.updateMany({
        where: { id: { in: ids } },
        data: { is_read: 1, read_at: now, updated_at: now },
      })
    }
  } else if (action === "read_all") {
    await prisma.notifications.updateMany({
      where: { organization_id: BigInt(ctx.orgId), is_read: 0 },
      data: { is_read: 1, read_at: now, updated_at: now },
    })
  } else if (action === "delete" && body.id) {
    await prisma.notifications.delete({
      where: { id: BigInt(body.id) },
    })
  }

  return { ok: true }
}
