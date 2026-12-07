import { clerkMiddleware } from "@clerk/nextjs/server"
import { NextResponse } from "next/server"

// Guest mode: without Clerk keys the proxy is a no-op so the aggregator keeps working.
const clerkOn = Boolean(process.env.CLERK_SECRET_KEY && process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY)
export default clerkOn ? clerkMiddleware() : () => NextResponse.next()

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
}
