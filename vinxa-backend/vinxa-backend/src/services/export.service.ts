import { ActionItem } from '../models/ActionItem';
import { Highlight } from '../models/Highlight';
import { MeetingIntelligence } from '../models/MeetingIntelligence';
import { Speaker } from '../models/Speaker';
import { TranscriptSegment } from '../models/TranscriptSegment';
import type { ExportFormat } from '../modules/intelligence.schema';
import { getOwnedMeeting, toMeetingResponse } from './meeting.service';

function formatMs(ms: number): string {
  const totalSec = Math.floor(Math.max(0, ms) / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

function safeFileSlug(title: string) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'meeting';
}

export async function exportMeeting(meetingId: string, ownerId: string, format: ExportFormat) {
  const meetingDoc = await getOwnedMeeting(meetingId, ownerId);
  const meeting = toMeetingResponse(meetingDoc);

  const [speakers, segments, highlights, notes, actionItems] = await Promise.all([
    Speaker.find({ meetingId, ownerId }).sort({ streamNumber: 1, speakerNumber: 1 }).lean(),
    TranscriptSegment.find({ meetingId }).sort({ startMs: 1, _id: 1 }).lean(),
    Highlight.find({ meetingId, ownerId }).sort({ timestampMs: 1, _id: 1 }).lean(),
    MeetingIntelligence.findOne({ meetingId }).lean(),
    ActionItem.find({ meetingId, ownerId }).sort({ createdAt: 1 }).lean(),
  ]);

  const slug = safeFileSlug(meeting.title);

  if (format === 'json') {
    return {
      contentType: 'application/json; charset=utf-8',
      filename: `${slug}.json`,
      body: JSON.stringify(
        {
          meeting,
          speakers: speakers.map((s) => ({
            id: String(s._id),
            streamNumber: s.streamNumber,
            speakerNumber: s.speakerNumber,
            source: s.source,
            label: s.label,
            segmentCount: s.segmentCount,
            totalDurationMs: s.totalDurationMs,
          })),
          notes: notes
            ? {
                status: notes.status,
                summary: notes.summary,
                keyPoints: notes.keyPoints,
                highlights: notes.highlights,
                decisions: notes.decisions,
                actions: notes.actions,
                suggestions: notes.suggestions,
                unresolvedQuestions: notes.unresolvedQuestions,
                userNotes: notes.userNotes,
                version: notes.version,
              }
            : null,
          actionItems: actionItems.map((a) => ({
            id: String(a._id),
            text: a.text,
            owner: a.owner,
            deadline: a.deadline,
            dueDate: a.dueDate,
            status: a.status,
            priority: a.priority,
          })),
          highlights: highlights.map((h) => ({
            id: String(h._id),
            timestampMs: h.timestampMs,
            title: h.title,
            note: h.note,
            tags: h.tags,
          })),
          transcript: segments.map((s) => ({
            id: String(s._id),
            streamNumber: s.streamNumber,
            source: s.source,
            speaker: s.speaker,
            speakerLabel: s.speakerLabel,
            startMs: s.startMs,
            endMs: s.endMs,
            text: s.text,
          })),
        },
        null,
        2,
      ),
    };
  }

  if (format === 'txt') {
    const lines: string[] = [
      `MEETING: ${meeting.title}`,
      `Status: ${meeting.status}`,
      `Duration: ${formatMs(meeting.durationMs)}`,
      ...(meeting.agenda ? [`Agenda: ${meeting.agenda}`] : []),
      '',
    ];
    if (notes) {
      lines.push('=== SUMMARY ===', notes.summary || '(None)', '');
      if (notes.keyPoints?.length) {
        lines.push('=== KEY POINTS ===', ...notes.keyPoints.map((p) => `- ${p}`), '');
      }
      if (notes.decisions?.length) {
        lines.push('=== DECISIONS ===', ...notes.decisions.map((d) => `- ${d.text}`), '');
      }
    }
    if (actionItems.length) {
      lines.push(
        '=== ACTION ITEMS ===',
        ...actionItems.map(
          (a) => `- [${a.status}] ${a.text}${a.owner ? ` (Owner: ${a.owner})` : ''}${a.deadline ? ` [Due: ${a.deadline}]` : ''}`,
        ),
        '',
      );
    }
    if (highlights.length) {
      lines.push(
        '=== BOOKMARKS / HIGHLIGHTS ===',
        ...highlights.map((h) => `- [${formatMs(h.timestampMs)}] ${h.title ? `${h.title}: ` : ''}${h.note}`),
        '',
      );
    }
    lines.push(
      '=== TRANSCRIPT ===',
      ...segments.map((s) => `[${formatMs(s.startMs)}] ${s.speakerLabel ?? (s.speaker != null ? `Speaker ${s.speaker + 1}` : 'Speaker')}: ${s.text}`),
    );
    return {
      contentType: 'text/plain; charset=utf-8',
      filename: `${slug}.txt`,
      body: lines.join('\n'),
    };
  }

  // Default: Markdown (.md)
  const md: string[] = [
    `# ${meeting.title}`,
    '',
    `- **Status:** ${meeting.status}`,
    `- **Duration:** ${formatMs(meeting.durationMs)}`,
    `- **Language:** ${meeting.language}`,
    ...(meeting.agenda ? [`- **Agenda:** ${meeting.agenda}`] : []),
    '',
  ];
  if (notes) {
    md.push('## Summary', '', notes.summary || '_No summary available._', '');
    if (notes.keyPoints?.length) {
      md.push('## Key Discussion Points', '', ...notes.keyPoints.map((p) => `- ${p}`), '');
    }
    if (notes.decisions?.length) {
      md.push('## Confirmed Decisions', '', ...notes.decisions.map((d) => `- ${d.text}`), '');
    }
    if (notes.suggestions?.length) {
      md.push('## Suggestions & Ideas', '', ...notes.suggestions.map((s) => `- ${s.text}`), '');
    }
    if (notes.unresolvedQuestions?.length) {
      md.push('## Unresolved Questions', '', ...notes.unresolvedQuestions.map((q) => `- ${q}`), '');
    }
    if (notes.userNotes) {
      md.push('## Personal Notes', '', notes.userNotes, '');
    }
  }
  if (actionItems.length) {
    md.push(
      '## Action Items',
      '',
      ...actionItems.map(
        (a) =>
          `- [${a.status === 'completed' ? 'x' : ' '}] **${a.text}**${a.owner ? ` — _${a.owner}_` : ''}${a.deadline ? ` (Due: ${a.deadline})` : ''}`,
      ),
      '',
    );
  }
  if (highlights.length) {
    md.push(
      '## Timestamped Highlights',
      '',
      ...highlights.map((h) => `- **${formatMs(h.timestampMs)}**${h.title ? ` — ${h.title}` : ''}: ${h.note}`),
      '',
    );
  }
  md.push(
    '## Transcript',
    '',
    ...(segments.length
      ? segments.map(
          (s) =>
            `**[${formatMs(s.startMs)}] ${s.speakerLabel ?? (s.speaker != null ? `Speaker ${s.speaker + 1}` : 'Speaker')}:** ${s.text}`,
        )
      : ['_No transcript recorded._']),
  );

  return {
    contentType: 'text/markdown; charset=utf-8',
    filename: `${slug}.md`,
    body: md.join('\n'),
  };
}
