"use client";

import React from "react";
import Link from "next/link";
import { Mic, Sparkles, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface DashboardHeaderProps {
  userName?: string | null;
  isDemoSession: boolean;
}

export function DashboardHeader({
  userName,
  isDemoSession,
}: DashboardHeaderProps) {
  const cleanName = userName?.replace(/\s*\(Demo\)\s*/i, "").trim() || "there";
  const todayLabel = new Date().toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  return (
    <div className="flex flex-col gap-4 border-b border-border/70 pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-[26px]">
            Welcome back, {cleanName}
          </h1>
          {isDemoSession ? (
            <Badge variant="warning" className="text-[11px] font-medium">
              Demo Workspace · Sample Data
            </Badge>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted-foreground">
          <span>Here&apos;s where your recent calls, notes, and follow-ups stand.</span>
          <span aria-hidden="true" className="hidden sm:inline text-border">
            ·
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <Calendar className="h-3.5 w-3.5" />
            {todayLabel}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <Button asChild variant="outline" size="sm" className="h-9 gap-1.5">
          <Link href="/assistant">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            Ask Vinxa
          </Link>
        </Button>
        <Button asChild size="sm" className="h-9 gap-1.5">
          <Link href="/meetings/new">
            <Mic className="h-3.5 w-3.5" />
            Start New Meeting
          </Link>
        </Button>
      </div>
    </div>
  );
}
