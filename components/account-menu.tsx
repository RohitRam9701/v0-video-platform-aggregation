"use client";

import { useState } from "react";
import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { LogIn, Users, ArrowLeftRight } from "lucide-react";
import { useProfile } from "@/components/profile-provider";
import { FamilyManager } from "@/components/family-manager";

export function AccountMenu() {
  const { me, leaveProfile } = useProfile();
  const [familyOpen, setFamilyOpen] = useState(false);
  if (!me) return null;

  if (me.mode === "guest") {
    return <span className="hidden text-xs text-muted-foreground lg:inline" title="Accounts need Clerk and a database to be configured on this deployment">Guest mode</span>;
  }
  if (me.mode === "signed_out") {
    return <Button asChild size="sm" variant="outline" className="gap-1.5"><Link href="/sign-in"><LogIn className="size-4" />Sign in</Link></Button>;
  }
  const p = me.activeProfile;
  return (
    <div className="flex items-center gap-1.5">
      {p && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="gap-1.5" aria-label="Profile menu"><span className="text-lg">{p.avatar}</span><span className="hidden max-w-24 truncate md:inline">{p.name}</span></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>{p.name}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => void leaveProfile()}><ArrowLeftRight className="size-4" />Switch profile</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setFamilyOpen(true)}><Users className="size-4" />Family profiles</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <UserButton />
      <FamilyManager open={familyOpen} onOpenChange={setFamilyOpen} />
    </div>
  );
}
