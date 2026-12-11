import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

const PUBLIC_PREFIXES = [
  "/login",
  "/password",
  "/lp",
  "/webform",
  "/application_form_show",
  "/api/auth",
  "/api/webhook",
  "/api/leads/add",
  "/api/leads/store",
]

function hasSessionCookie(request: NextRequest): boolean {
  return Boolean(
    request.cookies.get("authjs.session-token")?.value ||
      request.cookies.get("__Secure-authjs.session-token")?.value ||
      request.cookies.get("next-auth.session-token")?.value ||
      request.cookies.get("__Secure-next-auth.session-token")?.value
  )
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Allow external webhook / auth / public lead capture API routes directly
  if (pathname.startsWith("/api/")) {
    return NextResponse.next()
  }

  const isPublic = PUBLIC_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  )
  const isAuthenticated = hasSessionCookie(request)

  if (pathname === "/login" && isAuthenticated && request.method === "GET") {
    return NextResponse.redirect(new URL("/dashboard", request.url))
  }

  if (!isPublic && !isAuthenticated) {
    // Allow Server Action POSTs only if authenticated or on public prefixes
    const loginUrl = new URL("/login", request.url)
    if (pathname !== "/") {
      loginUrl.searchParams.set("callbackUrl", pathname)
    }
    return NextResponse.redirect(loginUrl)
  }

  return NextResponse.next()
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
}
