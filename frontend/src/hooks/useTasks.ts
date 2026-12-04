"use client";

import { useCallback, useEffect, useState } from "react";
import type { TaskItem } from "@/types";
import { ApiError } from "@/services/api";
import {
  taskService,
  type TaskListParams,
  type TaskListResponse,
} from "@/services/task.service";
import { useCapabilities } from "@/contexts/CapabilityContext";

export function useTasks(initialParams: TaskListParams = {}) {
  const [params, setParams] = useState<TaskListParams>(initialParams);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [taskCapabilities, setTaskCapabilities] = useState<
    TaskListResponse["capabilities"]
  >({
    canEdit: false,
    canAssign: false,
    canSyncJira: false,
    canSyncAzureDevOps: false,
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState<boolean>(false);
  const { reportEndpointError } = useCapabilities();

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    setError(null);
    setUnavailable(false);
    try {
      const res = await taskService.listTasks(params);
      setTasks(res.tasks ?? []);
      setTaskCapabilities(
        res.capabilities ?? {
          canEdit: false,
          canAssign: false,
          canSyncJira: false,
          canSyncAzureDevOps: false,
        }
      );
    } catch (err) {
      const apiErr = err as ApiError;
      reportEndpointError("tasks", apiErr, "/tasks");
      if (apiErr.isEndpointUnavailable || apiErr.isNetworkError) {
        setUnavailable(true);
      }
      setError(apiErr.message || "Failed to load tasks.");
      setTasks([]);
    } finally {
      setLoading(false);
    }
  }, [params, reportEndpointError]);

  useEffect(() => {
    void fetchTasks();
  }, [fetchTasks]);

  const updateParams = useCallback((next: Partial<TaskListParams>) => {
    setParams((prev) => ({ ...prev, ...next }));
  }, []);

  const updateTask = useCallback(
    async (
      taskId: string,
      payload: Partial<
        Pick<
          TaskItem,
          "title" | "description" | "owner" | "dueDate" | "priority" | "status"
        >
      >
    ) => {
      const updated = await taskService.updateTask(taskId, payload);
      setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
      return updated;
    },
    []
  );

  const syncJira = useCallback(async (taskId: string) => {
    const updated = await taskService.syncToJira(taskId);
    setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
    return updated;
  }, []);

  const syncAzureDevOps = useCallback(async (taskId: string) => {
    const updated = await taskService.syncToAzureDevOps(taskId);
    setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
    return updated;
  }, []);

  return {
    tasks,
    taskCapabilities,
    params,
    loading,
    error,
    unavailable,
    updateParams,
    refetch: fetchTasks,
    updateTask,
    syncJira,
    syncAzureDevOps,
  };
}
