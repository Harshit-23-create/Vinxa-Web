"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Mic,
  History,
  CheckSquare,
  Sparkles,
  Settings,
  X,
  AudioWaveform,
} from "lucide-react";
import { cn } from "@/utils/cn";

export const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/meetings/new", label: "New Meeting", icon: Mic },
  { href: "/meetings", label: "Meeting History", icon: History },
  { href: "/tasks", label: "Tasks", icon: CheckSquare },
  { href: "/assistant", label: "AI Assistant", icon: Sparkles },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

interface SidebarProps {
  mobileOpen: boolean;
  onClose: () => void;
}

export function Sidebar({ mobileOpen, onClose }: SidebarProps) {
  const pathname = usePathname();

  const isActive = (href: string) => {
    if (href === "/meetings") {
      return (
        pathname === "/meetings" ||
        (pathname.startsWith("/meetings/") && pathname !== "/meetings/new")
      );
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const renderNavContent = (showCloseButton: boolean) => (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-2">
          <Link
            href="/dashboard"
            onClick={onClose}
            className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white">
              <AudioWaveform className="h-4 w-4" />
            </span>
            <span className="text-base font-semibold tracking-tight">Vinxa</span>
          </Link>
          {showCloseButton ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close navigation menu"
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          ) : null}
        </div>

        <nav aria-label="Main navigation" className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-primary/12 text-primary dark:bg-primary/15 dark:text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="rounded-lg border border-border/70 bg-muted/30 p-3 text-xs text-muted-foreground space-y-1">
        <p className="font-medium text-foreground">Recording notice</p>
        <p className="leading-relaxed">
          Always confirm participant consent before starting a capture.
        </p>
        <Link
          href="/privacy"
          className="inline-block text-primary hover:underline font-medium"
        >
          Privacy policy
        </Link>
      </div>
    </div>
  );

  return (
    <>
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-border bg-card/70 backdrop-blur-xl z-30">
        {renderNavContent(false)}
      </aside>

      {mobileOpen ? (
        <div className="no-print fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 w-72 border-r border-border bg-card shadow-glass">
            {renderNavContent(true)}
          </aside>
        </div>
      ) : null}
    </>
  );
}
