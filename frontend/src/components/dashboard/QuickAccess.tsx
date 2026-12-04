import React from "react";
import Link from "next/link";
import {
  Mic,
  History,
  FileText,
  CheckSquare,
  Sparkles,
  ArrowUpRight,
} from "lucide-react";

interface QuickAccessProps {
  latestNotesMeetingId?: string;
}

export function QuickAccess({ latestNotesMeetingId }: QuickAccessProps) {
  const aiNotesHref = latestNotesMeetingId
    ? `/meetings/${encodeURIComponent(latestNotesMeetingId)}?tab=ai-notes`
    : "/meetings";

  const items = [
    {
      title: "Start a New Meeting",
      description: "Open Live Studio",
      href: "/meetings/new",
      icon: Mic,
    },
    {
      title: "Browse Meeting History",
      description: "Search all sessions",
      href: "/meetings",
      icon: History,
    },
    {
      title: "View AI Notes",
      description: latestNotesMeetingId ? "Latest summary" : "Select a meeting",
      href: aiNotesHref,
      icon: FileText,
    },
    {
      title: "Manage Tasks",
      description: "Review action items",
      href: "/tasks",
      icon: CheckSquare,
    },
    {
      title: "Ask Meeting AI Assistant",
      description: "Transcript Q&A",
      href: "/assistant",
      icon: Sparkles,
    },
  ] as const;

  return (
    <section aria-label="Quick access">
      <div className="flex flex-wrap items-center gap-2">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.title}
              href={item.href}
              className="group inline-flex items-center gap-2 rounded-lg border border-border/80 bg-card px-3 py-2 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-muted/50"
            >
              <Icon className="h-3.5 w-3.5 text-muted-foreground group-hover:text-primary transition-colors" />
              <span>{item.title}</span>
              <ArrowUpRight className="h-3 w-3 text-muted-foreground/70 group-hover:text-foreground transition-colors" />
            </Link>
          );
        })}
      </div>
    </section>
  );
}
