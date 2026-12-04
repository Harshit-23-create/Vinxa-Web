import type { TaskItem, TaskPriority, TaskStatus } from "@/types";
import { apiClient } from "./api";
import { demoStore, isDemoMode } from "./demo.store";
import { mapBackendActionItem } from "./meeting.service";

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
    if (params.search) query.q = params.search;
    if (params.status && params.status !== "all") query.status = params.status;
    if (params.priority && params.priority !== "all")
      query.priority = params.priority;
    if (params.meetingId) query.meetingId = params.meetingId;

    const res = await apiClient.get<{
      tasks?: TaskItem[];
      actionItems?: Parameters<typeof mapBackendActionItem>[0][];
      capabilities?: TaskListResponse["capabilities"];
    }>("/action-items", { params: query });

    const tasks = res.data.tasks
      ? res.data.tasks
      : (res.data.actionItems ?? []).map(mapBackendActionItem);

    return {
      tasks,
      capabilities: res.data.capabilities ?? {
        canEdit: true,
        canAssign: true,
        canSyncJira: false,
        canSyncAzureDevOps: false,
      },
    };
  },

  async updateTask(
    taskId: string,
    payload: Partial<
      Pick<
        TaskItem,
        "title" | "description" | "owner" | "dueDate" | "priority" | "status"
      >
    >
  ): Promise<TaskItem> {
    if (isDemoMode()) return demoStore.updateTask(taskId, payload);
    const body: Record<string, unknown> = {};
    if (payload.title !== undefined) body.text = payload.title;
    if (payload.owner !== undefined) body.owner = payload.owner || null;
    if (payload.dueDate !== undefined) body.dueDate = payload.dueDate || null;
    if (payload.priority !== undefined) body.priority = payload.priority;
    if (payload.status !== undefined) body.status = payload.status;

    const res = await apiClient.patch<{
      task?: TaskItem;
      actionItem?: Parameters<typeof mapBackendActionItem>[0];
    }>(`/action-items/${encodeURIComponent(taskId)}`, body);

    return res.data.task
      ? res.data.task
      : mapBackendActionItem(res.data.actionItem!);
  },

  async syncToJira(taskId: string): Promise<TaskItem> {
    const res = await apiClient.post<{ task: TaskItem }>(
      `/action-items/${encodeURIComponent(taskId)}/sync/jira`
    );
    return res.data.task;
  },

  async syncToAzureDevOps(taskId: string): Promise<TaskItem> {
    const res = await apiClient.post<{ task: TaskItem }>(
      `/action-items/${encodeURIComponent(taskId)}/sync/azure-devops`
    );
    return res.data.task;
  },
};
