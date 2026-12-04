export interface StreamHandle {
  meetingId: string;
  sessionId: string;
  userId?: string;
  end(code: number, reason: string): Promise<void>;
  pause?(): Promise<void>;
  emit?(event: { type: string; [key: string]: unknown }): void;
}

// Handles stay registered until finalization completes. State is per process: run a single instance.
const streams = new Set<StreamHandle>();

async function endWhere(match: (handle: StreamHandle) => boolean, code: number, reason: string) {
  await Promise.all([...streams].filter(match).map((handle) => handle.end(code, reason)));
}

export function registerStream(handle: StreamHandle, supersededCode: number) {
  void endWhere((other) => other.meetingId === handle.meetingId, supersededCode, 'Replaced by a newer connection');
  streams.add(handle);
  return () => void streams.delete(handle);
}

export const endMeetingStreams = (meetingId: string, code: number, reason: string) =>
  endWhere((handle) => handle.meetingId === meetingId, code, reason);

export async function pauseMeetingStreams(meetingId: string) {
  await Promise.all(
    [...streams]
      .filter((handle) => handle.meetingId === meetingId && handle.pause)
      .map((handle) => handle.pause!()),
  );
}

export function emitToMeetingStreams(meetingId: string, event: { type: string; [key: string]: unknown }) {
  for (const handle of streams) {
    if (handle.meetingId === meetingId && handle.emit) {
      handle.emit(event);
    }
  }
}

export const endSessionStreams = (sessionId: string, code: number, reason: string) =>
  endWhere((handle) => handle.sessionId === sessionId, code, reason);

export const endUserStreams = (userId: string, code: number, reason: string) =>
  endWhere((handle) => handle.userId === userId, code, reason);

export const endAllStreams = (code: number, reason: string) => endWhere(() => true, code, reason);

export const activeStreamCount = () => streams.size;
