"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Mic,
  Search,
  MoreVertical,
  Pencil,
  Trash2,
  RotateCw,
  FileText,
  Captions,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  History,
} from "lucide-react";
import type { Meeting } from "@/types";
import { useMeetings } from "@/hooks/useMeetings";
import { useToast } from "@/contexts/ToastContext";
import { ApiError } from "@/services/api";
import { formatDateTime, formatDuration } from "@/utils/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { CapabilityBanner } from "@/components/ui/capability-banner";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

function MeetingHistoryContent() {
  const searchParams = useSearchParams();
  const initialSearch = searchParams.get("search") || "";
  const { toast } = useToast();

  const {
    meetings,
    pagination,
    params,
    loading,
    error,
    unavailable,
    updateParams,
    refetch,
    renameMeeting,
    deleteMeeting,
    retryProcessing,
  } = useMeetings({ page: 1, limit: 10, search: initialSearch });

  const [searchInput, setSearchInput] = useState(initialSearch);
  const [renameTarget, setRenameTarget] = useState<Meeting | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [renaming, setRenaming] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Meeting | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const querySearch = searchParams.get("search") || "";
  useEffect(() => {
    setSearchInput(querySearch);
    updateParams({ search: querySearch, page: 1 });
  }, [querySearch, updateParams]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateParams({ search: searchInput.trim(), page: 1 });
  };

  const handleConfirmRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget || newTitle.trim().length < 2) return;
    setRenaming(true);
    try {
      await renameMeeting(renameTarget.id, newTitle.trim());
      toast({
        variant: "success",
        title: "Meeting renamed",
      });
      setRenameTarget(null);
    } catch (err) {
      const apiErr = err as ApiError;
      toast({
        variant: "error",
        title: "Rename failed",
        description: apiErr.message,
      });
    } finally {
      setRenaming(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteMeeting(deleteTarget.id);
      toast({
        variant: "success",
        title: "Meeting deleted",
      });
      setDeleteTarget(null);
    } catch (err) {
      const apiErr = err as ApiError;
      toast({
        variant: "error",
        title: "Delete failed",
        description: apiErr.message,
      });
    } finally {
      setDeleting(false);
    }
  };

  const handleRetry = async (meetingId: string) => {
    setRetryingId(meetingId);
    try {
      await retryProcessing(meetingId);
      toast({
        variant: "info",
        title: "AI processing re-queued",
      });
    } catch (err) {
      const apiErr = err as ApiError;
      toast({
        variant: "error",
        title: "Retry failed",
        description: apiErr.message,
      });
    } finally {
      setRetryingId(null);
    }
  };

  const statusBadgeVariant = (status: Meeting["status"]) => {
    if (status === "completed") return "success";
    if (status === "processing" || status === "recording") return "secondary";
    if (status === "partial") return "warning";
    return "destructive";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Meeting History
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Browse, search, manage, and inspect recorded meetings.
          </p>
        </div>
        <Button asChild className="gap-2 shrink-0">
          <Link href="/meetings/new">
            <Mic className="h-4 w-4" />
            New Meeting
          </Link>
        </Button>
      </div>

      <CapabilityBanner capability="meetings" featureLabel="Meeting History" />

      {/* Search & Filter Controls */}
      <Card>
        <CardContent className="p-4 sm:p-5">
          <form
            onSubmit={handleSearchSubmit}
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
          >
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by meeting title..."
                aria-label="Search meetings by title"
                className="pl-9"
              />
            </div>

            <Select
              aria-label="Filter by processing status"
              value={params.status || "all"}
              onChange={(e) =>
                updateParams({
                  status: e.target.value === "all" ? undefined : e.target.value,
                  page: 1,
                })
              }
              options={[
                { value: "all", label: "All Statuses" },
                { value: "completed", label: "Completed" },
                { value: "processing", label: "Processing" },
                { value: "recording", label: "Recording" },
                { value: "partial", label: "Partial" },
                { value: "failed", label: "Failed" },
              ]}
            />

            <Input
              type="date"
              aria-label="Filter from date"
              value={params.dateFrom || ""}
              onChange={(e) =>
                updateParams({
                  dateFrom: e.target.value || undefined,
                  page: 1,
                })
              }
            />

            <div className="flex gap-2">
              <Input
                type="date"
                aria-label="Filter to date"
                value={params.dateTo || ""}
                onChange={(e) =>
                  updateParams({
                    dateTo: e.target.value || undefined,
                    page: 1,
                  })
                }
              />
              <Button type="submit" variant="secondary">
                Search
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Results Table / Cards */}
      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-16 rounded-xl" />
          <Skeleton className="h-16 rounded-xl" />
          <Skeleton className="h-16 rounded-xl" />
        </div>
      ) : error ? (
        <ErrorState
          unavailable={unavailable}
          message={error}
          onRetry={() => void refetch()}
        />
      ) : meetings.length === 0 ? (
        <EmptyState
          icon={History}
          title="No meetings match your criteria"
          description="Record a new meeting in Live Meeting Studio or clear your search and date filters."
          action={
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchInput("");
                  updateParams({
                    search: undefined,
                    status: undefined,
                    dateFrom: undefined,
                    dateTo: undefined,
                    page: 1,
                  });
                }}
              >
                Reset Filters
              </Button>
              <Button asChild size="sm">
                <Link href="/meetings/new">Start Meeting</Link>
              </Button>
            </div>
          }
        />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="py-3.5 px-4 font-medium">Meeting</th>
                  <th className="py-3.5 px-4 font-medium">Recorded</th>
                  <th className="py-3.5 px-4 font-medium">Duration</th>
                  <th className="py-3.5 px-4 font-medium">Speakers</th>
                  <th className="py-3.5 px-4 font-medium">Status</th>
                  <th className="py-3.5 px-4 font-medium">Availability</th>
                  <th className="py-3.5 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {meetings.map((meeting) => (
                  <tr
                    key={meeting.id}
                    className="hover:bg-muted/40 transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <Link
                        href={`/meetings/${encodeURIComponent(meeting.id)}`}
                        className="font-medium text-foreground hover:text-primary transition-colors"
                      >
                        {meeting.title}
                      </Link>
                      {meeting.errorMessage ? (
                        <p className="text-xs text-rose-400 mt-0.5">
                          {meeting.errorMessage}
                        </p>
                      ) : null}
                    </td>
                    <td className="py-3.5 px-4 text-muted-foreground whitespace-nowrap">
                      {formatDateTime(meeting.recordedAt)}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs whitespace-nowrap">
                      {formatDuration(meeting.durationSeconds)}
                    </td>
                    <td className="py-3.5 px-4 text-muted-foreground">
                      {meeting.speakerCount}
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge variant={statusBadgeVariant(meeting.status)}>
                        {meeting.status}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap gap-1.5">
                        <Badge
                          variant={meeting.hasTranscript ? "outline" : "warning"}
                        >
                          <Captions className="h-3 w-3" />
                          {meeting.hasTranscript ? "Transcript" : "No Transcript"}
                        </Badge>
                        <Badge variant={meeting.hasNotes ? "outline" : "warning"}>
                          <FileText className="h-3 w-3" />
                          {meeting.hasNotes ? "AI Notes" : "No Notes"}
                        </Badge>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Actions for ${meeting.title}`}
                          >
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem asChild>
                            <Link
                              href={`/meetings/${encodeURIComponent(meeting.id)}`}
                            >
                              <ExternalLink className="h-4 w-4" />
                              Open Details
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => {
                              setRenameTarget(meeting);
                              setNewTitle(meeting.title);
                            }}
                          >
                            <Pencil className="h-4 w-4" />
                            Rename
                          </DropdownMenuItem>
                          {meeting.status === "failed" ||
                          meeting.status === "partial" ? (
                            <DropdownMenuItem
                              disabled={retryingId === meeting.id}
                              onClick={() => void handleRetry(meeting.id)}
                            >
                              <RotateCw className="h-4 w-4" />
                              {retryingId === meeting.id
                                ? "Retrying..."
                                : "Retry AI Processing"}
                            </DropdownMenuItem>
                          ) : null}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => setDeleteTarget(meeting)}
                            className="text-rose-500 focus:text-rose-500"
                          >
                            <Trash2 className="h-4 w-4" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-border px-4 py-3 text-xs text-muted-foreground">
            <span>
              Page {pagination.page} of {Math.max(1, pagination.totalPages)} (
              {pagination.total} total)
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pagination.page <= 1}
                onClick={() => updateParams({ page: pagination.page - 1 })}
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => updateParams({ page: pagination.page + 1 })}
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Rename Dialog */}
      <Dialog
        open={Boolean(renameTarget)}
        onOpenChange={(open) => !open && setRenameTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename Meeting</DialogTitle>
            <DialogDescription>
              Update the meeting title across history, notes, and shared links.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleConfirmRename} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="rename-title">Meeting title</Label>
              <Input
                id="rename-title"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                required
                minLength={2}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRenameTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={renaming || newTitle.trim().length < 2}
              >
                {renaming ? "Saving..." : "Save Title"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete Meeting?"
        description={`This will permanently delete "${deleteTarget?.title}" along with its transcript, AI notes, and share links.`}
        confirmLabel="Delete Meeting"
        destructive
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}

export default function MeetingsHistoryPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
      <MeetingHistoryContent />
    </Suspense>
  );
}
