import { SignUp } from "@clerk/nextjs"
import { notFound } from "next/navigation"
import { clerkConfigured } from "@/lib/auth"

export default function Page() {
  if (!clerkConfigured()) notFound()
  return <div className="flex min-h-screen items-center justify-center"><SignUp /></div>
}
