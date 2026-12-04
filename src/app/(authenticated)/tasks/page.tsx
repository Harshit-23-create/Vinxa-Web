"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  CheckSquare,
  Search,
  ExternalLink,
  Pencil,
  RotateCcw,
  Check,
  RefreshCw,
} from "lucide-react";
import type { TaskItem, TaskPriority, TaskStatus } from "@/types";
import { useTasks } from "@/hooks/useTasks";
import { useToast } from "@/contexts/ToastContext";
import { ApiError } from "@/services/api";
import { formatTimestamp } from "@/utils/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { CapabilityBanner } from "@/components/ui/capability-banner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export default function TasksPage() {
  const { toast } = useToast();
  const {
    tasks,
    taskCapabilities,
    params,
    loading,
    error,
    unavailable,
    updateParams,
    refetch,
    updateTask,
    syncJira,
    syncAzureDevOps,
  } = useTasks();

  const [editTarget, setEditTarget] = useState<TaskItem | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editOwner, setEditOwner] = useState("");
  const [editDueDate, setEditDueDate] = useState("");
  const [editPriority, setEditPriority] = useState<TaskPriority>("medium");
  const [editStatus, setEditStatus] = useState<TaskStatus>("pending");
  const [saving, setSaving] = useState(false);
  const [syncingId, setSyncingId] = useState<string | null>(null);

  const openEdit = (task: TaskItem) => {
    setEditTarget(task);
    setEditTitle(task.title);
    setEditDesc(task.description || "");
    setEditOwner(task.owner || "");
    setEditDueDate(task.dueDate || "");
    setEditPriority(task.priority);
    setEditStatus(task.status);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget || editTitle.trim().length < 2) return;
    setSaving(true);
    try {
      await updateTask(editTarget.id, {
        title: editTitle.trim(),
        description: editDesc.trim() || undefined,
        owner: editOwner.trim() || undefined,
        dueDate: editDueDate || undefined,
        priority: editPriority,
        status: editStatus,
      });
      toast({ variant: "success", title: "Task updated" });
      setEditTarget(null);
    } catch (err) {
      const apiErr = err as ApiError;
      toast({
        variant: "error",
        title: "Update failed",
        description: apiErr.message,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleComplete = async (task: TaskItem) => {
    const nextStatus: TaskStatus =
      task.status === "completed" ? "pending" : "completed";
    try {
      await updateTask(task.id, { status: nextStatus });
      toast({
        variant: "success",
        title: nextStatus === "completed" ? "Task completed" : "Task reopened",
      });
    } catch (err) {
      const apiErr = err as ApiError;
      toast({
        variant: "error",
        title: "Action failed",
        description: apiErr.message,
      });
    }
  };

  const handleSync = async (
    taskId: string,
    provider: "jira" | "azure-devops"
  ) => {
    setSyncingId(`${taskId}-${provider}`);
    try {
      if (provider === "jira") {
        await syncJira(taskId);
      } else {
        await syncAzureDevOps(taskId);
      }
      toast({
        variant: "success",
        title:
          provider === "jira"
            ? "Synced with Jira"
            : "Synced with Azure DevOps",
      });
    } catch (err) {
      const apiErr = err as ApiError;
      toast({
        variant: "error",
        title: "Sync failed",
        description: apiErr.message,
      });
    } finally {
      setSyncingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
          Action Items &amp; Tasks
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Track assigned and unassigned meeting action items, verify transcript
          evidence, and sync to connected trackers.
        </p>
      </div>

      <CapabilityBanner capability="tasks" featureLabel="Task Management" />

      {/* Search & Filters */}
      <Card>
        <CardContent className="p-4 sm:p-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={params.search || ""}
              onChange={(e) => updateParams({ search: e.target.value })}
              placeholder="Search tasks by title or owner..."
              aria-label="Search tasks"
              className="pl-9"
            />
          </div>
          <Select
            aria-label="Filter tasks by status"
            value={params.status || "all"}
            onChange={(e) =>
              updateParams({
                status: e.target.value as TaskStatus | "all",
              })
            }
            options={[
              { value: "all", label: "All Statuses" },
              { value: "pending", label: "Pending" },
              { value: "in_progress", label: "In Progress" },
              { value: "completed", label: "Completed" },
            ]}
          />
          <Select
            aria-label="Filter tasks by priority"
            value={params.priority || "all"}
            onChange={(e) =>
              updateParams({
                priority: e.target.value as TaskPriority | "all",
              })
            }
            options={[
              { value: "all", label: "All Priorities" },
              { value: "urgent", label: "Urgent" },
              { value: "high", label: "High" },
              { value: "medium", label: "Medium" },
              { value: "low", label: "Low" },
            ]}
          />
        </CardContent>
      </Card>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
        </div>
      ) : error ? (
        <ErrorState
          unavailable={unavailable}
          message={error}
          onRetry={() => void refetch()}
        />
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="No action items found"
          description="Action items extracted from your recorded meetings will appear here."
        />
      ) : (
        <div className="space-y-3">
          {tasks.map((task) => {
            const canEdit = task.canEdit ?? taskCapabilities.canEdit;
            return (
              <Card key={task.id}>
                <CardContent className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={
                          task.status === "completed"
                            ? "success"
                            : task.status === "in_progress"
                            ? "secondary"
                            : "warning"
                        }
                      >
                        {task.status.replace("_", " ")}
                      </Badge>
                      <Badge
                        variant={
                          task.priority === "urgent" || task.priority === "high"
                            ? "destructive"
                            : "outline"
                        }
                      >
                        {task.priority}
                      </Badge>
                      {task.meetingTitle ? (
                        <Link
                          href={`/meetings/${encodeURIComponent(task.meetingId)}`}
                          className="text-xs text-primary hover:underline inline-flex items-center gap-1"
                        >
                          {task.meetingTitle}
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      ) : null}
                    </div>

                    <h3
                      className={`text-base font-semibold ${
                        task.status === "completed"
                          ? "line-through text-muted-foreground"
                          : ""
                      }`}
                    >
                      {task.title}
                    </h3>

                    {task.description ? (
                      <p className="text-sm text-muted-foreground">
                        {task.description}
                      </p>
                    ) : null}

                    <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                      <span>Owner: {task.owner || "Unassigned"}</span>
                      <span>Due: {task.dueDate || "No deadline"}</span>
                      {task.evidence?.[0] ? (
                        <Link
                          href={`/meetings/${encodeURIComponent(
                            task.meetingId
                          )}?segment=${encodeURIComponent(
                            task.evidence[0].segmentId
                          )}`}
                          className="text-primary hover:underline font-mono"
                        >
                          Evidence @ {formatTimestamp(task.evidence[0].startTime)}
                        </Link>
                      ) : null}
                    </div>

                    {/* External Sync Status */}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Badge
                        variant={task.jiraSync?.synced ? "success" : "outline"}
                      >
                        Jira:{" "}
                        {task.jiraSync?.synced
                          ? task.jiraSync.externalId || "Synced"
                          : "Not synced"}
                      </Badge>
                      <Badge
                        variant={
                          task.azureDevOpsSync?.synced ? "success" : "outline"
                        }
                      >
                        Azure DevOps:{" "}
                        {task.azureDevOpsSync?.synced
                          ? task.azureDevOpsSync.externalId || "Synced"
                          : "Not synced"}
                      </Badge>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button
                      type="button"
                      variant={
                        task.status === "completed" ? "outline" : "secondary"
                      }
                      size="sm"
                      disabled={!canEdit}
                      onClick={() => void handleToggleComplete(task)}
                      className="gap-1.5"
                    >
                      {task.status === "completed" ? (
                        <>
                          <RotateCcw className="h-3.5 w-3.5" /> Reopen
                        </>
                      ) : (
                        <>
                          <Check className="h-3.5 w-3.5" /> Complete
                        </>
                      )}
                    </Button>

                    {canEdit ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openEdit(task)}
                        className="gap-1.5"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                    ) : null}

                    {taskCapabilities.canSyncJira ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={syncingId === `${task.id}-jira`}
                        onClick={() => void handleSync(task.id, "jira")}
                        className="gap-1.5"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Sync Jira
                      </Button>
                    ) : null}

                    {taskCapabilities.canSyncAzureDevOps ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={syncingId === `${task.id}-azure-devops`}
                        onClick={() => void handleSync(task.id, "azure-devops")}
                        className="gap-1.5"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Sync ADO
                      </Button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Edit Task Dialog */}
      <Dialog
        open={Boolean(editTarget)}
        onOpenChange={(open) => !open && setEditTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Action Item</DialogTitle>
            <DialogDescription>
              Update ownership, deadline, priority, or status.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="task-title">Title</Label>
              <Input
                id="task-title"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                required
                minLength={2}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="task-desc">Description</Label>
              <Textarea
                id="task-desc"
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                rows={3}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="task-owner">Assigned Owner</Label>
                <Input
                  id="task-owner"
                  value={editOwner}
                  onChange={(e) => setEditOwner(e.target.value)}
                  placeholder="Name or email"
                  disabled={!taskCapabilities.canAssign}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="task-due">Due Date</Label>
                <Input
                  id="task-due"
                  type="date"
                  value={editDueDate}
                  onChange={(e) => setEditDueDate(e.target.value)}
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="task-priority">Priority</Label>
                <Select
                  id="task-priority"
                  value={editPriority}
                  onChange={(e) =>
                    setEditPriority(e.target.value as TaskPriority)
                  }
                  options={[
                    { value: "low", label: "Low" },
                    { value: "medium", label: "Medium" },
                    { value: "high", label: "High" },
                    { value: "urgent", label: "Urgent" },
                  ]}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="task-status">Status</Label>
                <Select
                  id="task-status"
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as TaskStatus)}
                  options={[
                    { value: "pending", label: "Pending" },
                    { value: "in_progress", label: "In Progress" },
                    { value: "completed", label: "Completed" },
                  ]}
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save Changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
