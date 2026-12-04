import type { MeetingDetail, PublicSharedMeeting } from "@/types";
import { formatDateTime, formatDuration, formatTimestamp } from "./format";

export function buildMeetingMarkdown(
  meeting:
    | Pick<MeetingDetail, "title" | "recordedAt" | "durationSeconds" | "speakerCount" | "notes">
    | PublicSharedMeeting,
  segments?: Array<{ speaker: string; startTime: number; text: string }>
): string {
  const lines: string[] = [];
  lines.push(`# ${meeting.title}`);
  lines.push("");
  lines.push(`- **Recorded:** ${formatDateTime(meeting.recordedAt)}`);
  lines.push(`- **Duration:** ${formatDuration(meeting.durationSeconds)}`);
  lines.push(`- **Speakers:** ${meeting.speakerCount}`);
  lines.push("");

  const notes = meeting.notes;
  if (notes) {
    if (notes.summary) {
      lines.push("## Executive Summary");
      lines.push(notes.summary);
      lines.push("");
    }
    if (notes.keyPoints?.length) {
      lines.push("## Key Highlights");
      notes.keyPoints.forEach((pt) => lines.push(`- ${pt}`));
      lines.push("");
    }
    if (notes.decisions?.length) {
      lines.push("## Confirmed Decisions");
      notes.decisions.forEach((d) => {
        lines.push(`- **${d.title}**${d.rationale ? ` — ${d.rationale}` : ""}`);
      });
      lines.push("");
    }
    if (notes.actionItems?.length) {
      lines.push("## Action Items");
      notes.actionItems.forEach((t) => {
        const owner = t.owner ? ` (Owner: ${t.owner})` : "";
        const due = t.dueDate ? ` [Due: ${t.dueDate}]` : "";
        lines.push(`- [${t.status === "completed" ? "x" : " "}] ${t.title}${owner}${due}`);
      });
      lines.push("");
    }
    if (notes.unresolvedQuestions?.length) {
      lines.push("## Unresolved Questions");
      notes.unresolvedQuestions.forEach((q) => lines.push(`- ${q.question}`));
      lines.push("");
    }
  }

  if (segments?.length) {
    lines.push("## Transcript");
    segments.forEach((s) => {
      lines.push(`- **[${formatTimestamp(s.startTime)}] ${s.speaker}:** ${s.text}`);
    });
    lines.push("");
  }

  return lines.join("\n");
}

export function downloadMarkdownFile(filename: string, content: string): void {
  const safeName = filename.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 80) || "meeting-notes";
  const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${safeName}.md`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function triggerPdfPrintExport(): void {
  if (typeof window !== "undefined") {
    window.print();
  }
}
