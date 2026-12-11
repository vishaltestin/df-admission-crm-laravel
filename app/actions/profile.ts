"use server"

import bcrypt from "bcryptjs"
import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/prisma"
import { serializeData } from "@/lib/serialize"
import { getSessionContext } from "@/lib/session"

export async function getProfileAction() {
  const ctx = await getSessionContext()
  if (!ctx) return { ok: false, error: "Unauthorized" }

  const [user, register] = await Promise.all([
    prisma.users.findUnique({ where: { id: ctx.userId } }),
    prisma.registers.findFirst({ where: { user_id: ctx.userId } }),
  ])

  return serializeData({
    ok: true,
    first_name: user?.first_name || "",
    last_name: user?.last_name || "",
    email: user?.email || "",
    mobile: register?.mobile || "",
    role: ctx.roleName,
    organization: ctx.currentOrgName,
  })
}

export async function updateProfileAction(body: {
  first_name?: string
  last_name?: string
  mobile?: string
  new_password?: string
}) {
  const ctx = await getSessionContext()
  if (!ctx) return { ok: false, error: "Unauthorized" }

  const now = new Date()

  await prisma.users.update({
    where: { id: ctx.userId },
    data: {
      first_name: body.first_name ?? "",
      last_name: body.last_name ?? "",
      ...(body.new_password
        ? { password: await bcrypt.hash(String(body.new_password), 10) }
        : {}),
      updated_at: now,
    },
  })

  if (body.mobile !== undefined) {
    const reg = await prisma.registers.findFirst({
      where: { user_id: ctx.userId },
    })
    if (reg) {
      await prisma.registers.update({
        where: { id: reg.id },
        data: { mobile: String(body.mobile).slice(0, 12), updated_at: now },
      })
    }
  }

  revalidatePath("/profile")
  return { ok: true }
}
