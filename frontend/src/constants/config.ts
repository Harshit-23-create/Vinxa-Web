export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME || "Vinxa Web";
export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";
export const WS_BASE_URL =
  process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:5000";
export const WS_TRANSPORT =
  (process.env.NEXT_PUBLIC_WS_TRANSPORT as "auto" | "socketio" | "native") ||
  "auto";

export const SUPPORTED_LANGUAGES = [
  { code: "en-US", label: "English (US)" },
  { code: "en-GB", label: "English (UK)" },
  { code: "es-ES", label: "Spanish" },
  { code: "fr-FR", label: "French" },
  { code: "de-DE", label: "German" },
  { code: "hi-IN", label: "Hindi" },
  { code: "ja-JP", label: "Japanese" },
  { code: "pt-BR", label: "Portuguese (Brazil)" },
  { code: "auto", label: "Auto-detect" },
] as const;

export const RETENTION_OPTIONS = [
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
  { days: 365, label: "1 year" },
  { days: -1, label: "Keep until deleted" },
] as const;

export const ASSISTANT_SUGGESTED_QUESTIONS = [
  "What did we decide about pricing?",
  "Who is responsible for the backend?",
  "What deadlines were discussed?",
  "What are the unresolved issues?",
  "Summarize the last meeting.",
] as const;
