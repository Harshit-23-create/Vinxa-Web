"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, CheckSquare, Calendar, User } from "lucide-react";
import type { TaskItem } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DashboardEmptyState } from "./DashboardEmptyState";

interface PendingActionItemsProps {
  tasks: TaskItem[];
  onToggleComplete?: (task: TaskItem) => Promise<void>;
}

export function PendingActionItems({
  tasks,
  onToggleComplete,
}: PendingActionItemsProps) {
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const priorityBadge = (priority: TaskItem["priority"]) => {
    if (priority === "urgent" || priority === "high") {
      return <Badge variant="destructive">{priority}</Badge>;
    }
    if (priority === "medium") {
      return <Badge variant="warning">{priority}</Badge>;
    }
    return <Badge variant="outline">{priority}</Badge>;
  };

  const handleToggle = async (task: TaskItem) => {
    if (!onToggleComplete || !task.canEdit) return;
    setUpdatingId(task.id);
    try {
      await onToggleComplete(task);
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <Card className="flex flex-col">
      <CardHeader className="flex flex-row items-center justify-between gap-3 border-b border-border/60 pb-4">
        <div>
          <CardTitle className="text-base font-semibold">
            Pending Action Items
          </CardTitle>
          <CardDescription className="mt-0.5">
            Assigned tasks and open follow-ups
          </CardDescription>
        </div>
        <Button asChild variant="ghost" size="sm" className="shrink-0">
          <Link href="/tasks" className="gap-1.5 text-xs font-medium">
            Tasks
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Button>
      </CardHeader>

      <CardContent className="flex-1 p-5">
        {tasks.length === 0 ? (
          <DashboardEmptyState
            icon={CheckSquare}
            title="No pending action items"
            description="Open action items extracted from your meetings will appear here."
          />
        ) : (
          <div className="space-y-2.5">
            {tasks.slice(0, 6).map((task) => {
              const isCompleted = task.status === "completed";
              return (
                <div
                  key={task.id}
                  className="group flex items-start gap-3 rounded-xl border border-border/80 bg-muted/25 p-3.5 transition-colors hover:border-primary/35 hover:bg-muted/45"
                >
                  {task.canEdit && onToggleComplete ? (
                    <button
                      type="button"
                      disabled={updatingId === task.id}
                      onClick={() => void handleToggle(task)}
                      aria-label={
                        isCompleted
                          ? `Reopen task ${task.title}`
                          : `Complete task ${task.title}`
                      }
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                        isCompleted
                          ? "border-emerald-500 bg-emerald-500 text-white"
                          : "border-border bg-background hover:border-primary"
                      }`}
                    >
                      {isCompleted ? <Check className="h-3.5 w-3.5" /> : null}
                    </button>
                  ) : null}

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/meetings/${encodeURIComponent(task.meetingId)}`}
                        className={`text-sm font-medium leading-snug hover:text-primary transition-colors ${
                          isCompleted
                            ? "line-through text-muted-foreground"
                            : "text-foreground"
                        }`}
                      >
                        {task.title}
                      </Link>
                      {priorityBadge(task.priority)}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <User className="h-3 w-3" />
                        {task.owner || "Unassigned"}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {task.dueDate || "No due date"}
                      </span>
                      <span className="capitalize text-[11px] text-muted-foreground/80">
                        {task.status.replace("_", " ")}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
