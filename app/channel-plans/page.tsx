"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, Crown, LockKeyhole, Users } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ChannelPlansPage() {
  const [type, setType] = useState<"personal" | "community">("personal");
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setType(params.get("type") === "community" ? "community" : "personal");
  }, []);
  const isCommunity = type === "community";

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-6 px-5 py-10">
      <Button variant="ghost" className="w-fit" onClick={() => window.history.back()}>
        <ArrowLeft className="mr-2 size-4" />Back to channel management
      </Button>
      <div className="flex items-center gap-3">
        <span className="flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
          {isCommunity ? <Users className="size-6" /> : <Crown className="size-6" />}
        </span>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">OmniVid channel plans</p>
          <h1 className="text-2xl font-bold">Add more {isCommunity ? "Community" : "Personal"} channels</h1>
        </div>
      </div>
      <section className="rounded-2xl border border-border bg-card p-5">
        <h2 className="text-lg font-semibold">Free allowance</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Each profile can create up to {isCommunity ? "2 Community channels" : "3 Personal channels"} for free.
          This allowance is counted per profile, across Normal and Adult modes.
        </p>
        <div className="mt-4 rounded-xl bg-muted/50 p-4">
          <h3 className="font-semibold">Additional channel access</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Paid channel packs and pricing will be shown here after OmniVid's payment system is configured.
            No charge can be made from this page yet.
          </p>
          <Button className="mt-4" disabled>
            <LockKeyhole className="mr-2 size-4" />Payments coming soon
          </Button>
        </div>
      </section>
      <section className="rounded-xl border border-border p-4">
        <h2 className="text-sm font-semibold">Separate channel systems</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Personal channel upgrades do not add Community channels. Community channel upgrades do not add Personal channels.
          Each profile has its own allowance and channel ownership.
        </p>
      </section>
    </main>
  );
}
