import { z } from "zod";

export const taskEditSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Task title must be at least 2 characters.")
    .max(200, "Task title cannot exceed 200 characters."),
  description: z.string().trim().max(1000).optional(),
  owner: z.string().trim().max(100).optional(),
  dueDate: z.string().optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]),
  status: z.enum(["pending", "in_progress", "completed"]),
});

export type TaskEditValues = z.infer<typeof taskEditSchema>;
