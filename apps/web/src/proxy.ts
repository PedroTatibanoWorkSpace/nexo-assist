import { type NextRequest, NextResponse } from "next/server";
import { sessionCookieName } from "./server/auth/session-cookie";

export function proxy(request: NextRequest) {
  if (!request.cookies.has(sessionCookieName)) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|login).*)"],
};
