import { getToken } from "next-auth/jwt";
import { NextResponse, type NextRequest } from "next/server";

const isSecureCookie =
  process.env.SECURE_COOKIES === "true" ||
  (process.env.NEXTAUTH_URL ?? "").startsWith("https://");

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/api/auth")) {
    return NextResponse.next();
  }

  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
    secureCookie: isSecureCookie,
  });

  if (pathname === "/change-password") {
    if (!token) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
    return NextResponse.next();
  }

  if (token?.mustChangePassword) {
    return NextResponse.redirect(new URL("/change-password", request.url));
  }

  if (pathname === "/login") {
    if (token) {
      const target =
        token.role === "ADMIN" || token.role === "CASHIER"
          ? "/admin"
          : "/customer";
      return NextResponse.redirect(new URL(target, request.url));
    }
    return NextResponse.next();
  }

  if (pathname.startsWith("/admin")) {
    if (!token) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
    if (token.role !== "ADMIN" && token.role !== "CASHIER") {
      return NextResponse.redirect(new URL("/customer", request.url));
    }
    if (
      token.role === "CASHIER" &&
      pathname !== "/admin" &&
      pathname !== "/admin/pos" &&
      pathname !== "/admin/billing" &&
      pathname !== "/admin/billing/history" &&
      pathname !== "/admin/invoices"
    ) {
      return NextResponse.redirect(new URL("/admin", request.url));
    }
  }

  if (pathname.startsWith("/customer")) {
    if (!token) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/customer/:path*", "/login", "/change-password"],
};
