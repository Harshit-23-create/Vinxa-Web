"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  LogOut,
  Menu,
  Search,
  Settings,
  User as UserIcon,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useCapabilities } from "@/contexts/CapabilityContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ThemeToggle } from "./ThemeToggle";

interface TopbarProps {
  onOpenMobileMenu: () => void;
}

export function Topbar({ onOpenMobileMenu }: TopbarProps) {
  const router = useRouter();
  const { user, isDemoSession, logout } = useAuth();
  const { backendReachable } = useCapabilities();
  const [searchValue, setSearchValue] = useState("");

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchValue.trim();
    if (!q) {
      router.push("/meetings");
      return;
    }
    router.push(`/meetings?search=${encodeURIComponent(q)}`);
  };

  const handleLogout = async () => {
    await logout();
    router.replace("/login");
  };

  const initials =
    user?.name
      ?.split(" ")
      .map((p) => p[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || "VX";

  return (
    <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-border bg-background/80 px-4 sm:px-6 backdrop-blur-xl">
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="lg:hidden shrink-0"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </Button>

        <form onSubmit={handleSearch} className="relative w-full max-w-md">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            placeholder="Search meetings by title..."
            aria-label="Search meetings"
            className="pl-9 h-9 bg-card/80"
          />
        </form>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2">
        {isDemoSession ? (
          <Badge variant="warning" className="hidden sm:inline-flex">
            Demo Mode
          </Badge>
        ) : null}
        <ThemeToggle />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="System notifications"
            >
              <Bell className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-72 p-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
              System Status
            </p>
            <div className="flex items-start gap-2.5 rounded-lg bg-muted/50 p-2.5 text-xs">
              {backendReachable === false ? (
                <>
                  <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-foreground">
                      Backend Disconnected
                    </p>
                    <p className="text-muted-foreground mt-0.5">
                      Waiting for Vinxa API connection.
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-foreground">
                      Session Active
                    </p>
                    <p className="text-muted-foreground mt-0.5">
                      Real-time notifications appear here when meetings finish
                      processing.
                    </p>
                  </div>
                </>
              )}
            </div>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              className="flex items-center gap-2 rounded-xl px-2 py-1.5 h-9"
              aria-label="User profile menu"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg vinxa-brand-gradient text-xs font-semibold text-white">
                {initials}
              </span>
              <span className="hidden md:inline-block max-w-[140px] truncate text-sm font-medium">
                {user?.name || "Account"}
              </span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <div className="px-2.5 py-2">
              <p className="text-sm font-semibold truncate">
                {user?.name || "Vinxa User"}
              </p>
              <p className="text-xs text-muted-foreground truncate">
                {user?.email || ""}
              </p>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/settings" className="w-full">
                <UserIcon className="h-4 w-4" />
                Profile &amp; Preferences
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/settings?tab=integrations" className="w-full">
                <Settings className="h-4 w-4" />
                Integrations
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => void handleLogout()}
              className="text-rose-500 focus:text-rose-500"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
