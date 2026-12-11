import createMiddleware from "next-intl/middleware";
import {NextResponse, type NextRequest} from "next/server";
import {routing} from "@/i18n/routing";
import {checkAdminProxy} from "@/lib/admin-auth";

const localize = createMiddleware(routing);

export default async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === "/admin" || request.nextUrl.pathname.startsWith("/admin/")) {
    return (await checkAdminProxy(request)) ?? NextResponse.next();
  }
  return localize(request);
}

export const config = {
  matcher: ["/admin/:path*", "/((?!api(?:/|$)|admin(?:/|$)|_next|_vercel|.*\\..*).*)"],
};
