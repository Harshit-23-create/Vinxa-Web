import type { IntegrationConnection, UserSettings } from "@/types";
import { apiClient, clearAccessToken } from "./api";
import { demoStore, isDemoMode } from "./demo.store";

export interface IntegrationsStatusResponse {
  jira: IntegrationConnection;
  azureDevOps: IntegrationConnection;
}

export const settingsService = {
  async getSettings(): Promise<UserSettings> {
    if (isDemoMode()) return demoStore.getSettings();
    const res = await apiClient.get<{ settings: UserSettings }>("/settings");
    return res.data.settings;
  },

  async updateSettings(payload: Partial<UserSettings>): Promise<UserSettings> {
    if (isDemoMode()) return demoStore.updateSettings(payload);
    const res = await apiClient.patch<{ settings: UserSettings }>(
      "/settings",
      payload
    );
    return res.data.settings;
  },

  async getIntegrations(): Promise<IntegrationsStatusResponse> {
    if (isDemoMode()) return demoStore.getIntegrations();
    const res = await apiClient.get<IntegrationsStatusResponse>("/integrations");
    return res.data;
  },

  async connectJira(payload: {
    baseUrl: string;
    email: string;
    apiToken: string;
    projectKey: string;
  }): Promise<IntegrationConnection> {
    if (isDemoMode()) return demoStore.connectJira(payload);
    const res = await apiClient.post<{ jira: IntegrationConnection }>(
      "/integrations/jira/connect",
      payload
    );
    return res.data.jira;
  },

  async disconnectJira(): Promise<IntegrationConnection> {
    if (isDemoMode()) return demoStore.disconnectJira();
    const res = await apiClient.delete<{ jira: IntegrationConnection }>(
      "/integrations/jira"
    );
    return res.data.jira;
  },

  async connectAzureDevOps(payload: {
    organization: string;
    project: string;
    personalAccessToken: string;
  }): Promise<IntegrationConnection> {
    if (isDemoMode()) return demoStore.connectAzureDevOps(payload);
    const res = await apiClient.post<{ azureDevOps: IntegrationConnection }>(
      "/integrations/azure-devops/connect",
      payload
    );
    return res.data.azureDevOps;
  },

  async disconnectAzureDevOps(): Promise<IntegrationConnection> {
    if (isDemoMode()) return demoStore.disconnectAzureDevOps();
    const res = await apiClient.delete<{ azureDevOps: IntegrationConnection }>(
      "/integrations/azure-devops"
    );
    return res.data.azureDevOps;
  },

  async deleteAccount(confirmation: string): Promise<void> {
    await apiClient.delete("/account", { data: { confirmation } });
    clearAccessToken();
  },
};
