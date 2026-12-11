"use server"

import bcrypt from "bcryptjs"
import { prisma } from "@/lib/prisma"

export async function requestPasswordResetAction(emailInput: string) {
  const now = new Date()
  const email = String(emailInput || "")
    .trim()
    .toLowerCase()

  const user = await prisma.users.findFirst({ where: { email } })
  if (!user) {
    return {
      ok: false,
      error: "No CRM user found with that email address.",
    }
  }

  const token = `RST-${Math.random().toString(36).slice(2, 10).toUpperCase()}-${Date.now().toString(36)}`
  await prisma.password_reset_tokens.upsert({
    where: { email },
    update: { token, created_at: now },
    create: { email, token, created_at: now },
  })

  return {
    ok: true,
    resetUrl: `/password/reset/${token}`,
    token,
  }
}

export async function resetPasswordAction(payload: {
  code?: string
  token?: string
  password: string
}) {
  const now = new Date()
  const token = String(payload.code || payload.token || "").trim()
  const password = String(payload.password || "")

  if (password.length < 6) {
    return {
      ok: false,
      error: "Password must be at least 6 characters.",
    }
  }

  const rec = await prisma.password_reset_tokens.findFirst({
    where: { token },
  })
  if (!rec) {
    return {
      ok: false,
      error: "Invalid or expired reset link.",
    }
  }

  const hashed = await bcrypt.hash(password, 10)
  await prisma.users.updateMany({
    where: { email: rec.email },
    data: { password: hashed, updated_at: now },
  })
  await prisma.password_reset_tokens.delete({ where: { email: rec.email } })

  return { ok: true }
}
