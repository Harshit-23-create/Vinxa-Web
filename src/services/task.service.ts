import type { TaskItem, TaskPriority, TaskStatus } from "@/types";
import { apiClient } from "./api";
import { demoStore, isDemoMode } from "./demo.store";

export interface TaskListParams {
  search?: string;
  status?: TaskStatus | "all";
  priority?: TaskPriority | "all";
  meetingId?: string;
}

export interface TaskListResponse {
  tasks: TaskItem[];
  capabilities: {
    canEdit: boolean;
    canAssign: boolean;
    canSyncJira: boolean;
    canSyncAzureDevOps: boolean;
  };
}

export const taskService = {
  async listTasks(params: TaskListParams = {}): Promise<TaskListResponse> {
    if (isDemoMode()) return demoStore.listTasks(params);
    const query: Record<string, string> = {};
    if (params.search) query.search = params.search;
    if (params.status && params.status !== "all") query.status = params.status;
    if (params.priority && params.priority !== "all") query.priority = params.priority;
    if (params.meetingId) query.meetingId = params.meetingId;

    const res = await apiClient.get<TaskListResponse>("/tasks", { params: query });
    return res.data;
  },

  async updateTask(
    taskId: string,
    payload: Partial<
      Pick<TaskItem, "title" | "description" | "owner" | "dueDate" | "priority" | "status">
    >
  ): Promise<TaskItem> {
    if (isDemoMode()) return demoStore.updateTask(taskId, payload);
    const res = await apiClient.patch<{ task: TaskItem }>(
      `/tasks/${encodeURIComponent(taskId)}`,
      payload
    );
    return res.data.task;
  },

  async syncToJira(taskId: string): Promise<TaskItem> {
    const res = await apiClient.post<{ task: TaskItem }>(
      `/tasks/${encodeURIComponent(taskId)}/sync/jira`
    );
    return res.data.task;
  },

  async syncToAzureDevOps(taskId: string): Promise<TaskItem> {
    const res = await apiClient.post<{ task: TaskItem }>(
      `/tasks/${encodeURIComponent(taskId)}/sync/azure-devops`
    );
    return res.data.task;
  },
};
