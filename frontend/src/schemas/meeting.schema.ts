import { z } from "zod";

export const createMeetingSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Meeting title must be at least 2 characters.")
    .max(140, "Meeting title cannot exceed 140 characters."),
  agenda: z
    .string()
    .trim()
    .max(1000, "Agenda cannot exceed 1000 characters.")
    .optional(),
  language: z.string().min(2),
  captureMic: z.boolean(),
  captureTab: z.boolean(),
  consentConfirmed: z.literal(true, {
    errorMap: () => ({
      message: "Confirm participant recording consent before starting.",
    }),
  }),
});

export const renameMeetingSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Title must be at least 2 characters.")
    .max(140, "Title cannot exceed 140 characters."),
});

export type CreateMeetingValues = z.infer<typeof createMeetingSchema>;
export type RenameMeetingValues = z.infer<typeof renameMeetingSchema>;
