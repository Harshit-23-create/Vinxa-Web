import { z } from "zod";

export const profileSettingsSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(80, "Name is too long."),
});

export const jiraConnectSchema = z.object({
  baseUrl: z
    .string()
    .trim()
    .url("Enter a valid Jira URL (e.g. https://company.atlassian.net)."),
  email: z.string().trim().email("Enter your Jira account email."),
  apiToken: z.string().trim().min(6, "API token is required."),
  projectKey: z
    .string()
    .trim()
    .min(2, "Project key is required.")
    .max(20, "Project key is too long."),
});

export const azureDevOpsConnectSchema = z.object({
  organization: z.string().trim().min(2, "Organization name is required."),
  project: z.string().trim().min(2, "Project name is required."),
  personalAccessToken: z.string().trim().min(6, "PAT is required."),
});

export type ProfileSettingsValues = z.infer<typeof profileSettingsSchema>;
export type JiraConnectValues = z.infer<typeof jiraConnectSchema>;
export type AzureDevOpsConnectValues = z.infer<typeof azureDevOpsConnectSchema>;
