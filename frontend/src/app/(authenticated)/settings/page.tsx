"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  User as UserIcon,
  Mic,
  Globe,
  ShieldCheck,
  Plug,
  Bell,
  Palette,
  Settings as SettingsIcon,
  Trash2,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import type { IntegrationConnection, UserSettings } from "@/types";
import { RETENTION_OPTIONS, SUPPORTED_LANGUAGES } from "@/constants/config";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/hooks/useTheme";
import { useRecording } from "@/hooks/useRecording";
import { useCapabilities } from "@/contexts/CapabilityContext";
import { useToast } from "@/contexts/ToastContext";
import { ApiError } from "@/services/api";
import { settingsService } from "@/services/settings.service";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { CapabilityBanner } from "@/components/ui/capability-banner";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

const DEFAULT_SETTINGS: UserSettings = {
  profile: { name: "", email: "" },
  audio: {
    preferredMicDeviceId: "",
    noiseSuppression: true,
    echoCancellation: true,
    autoGainControl: true,
  },
  language: { preferredTranscriptionLanguage: "en-US" },
  privacy: {
    retentionDays: 90,
    requireConsentPrompt: true,
    allowModelTraining: false,
  },
  notifications: {
    emailOnSummaryReady: true,
    emailOnTaskAssigned: true,
    inAppToasts: true,
  },
  accessibility: {
    reducedMotion: false,
    highContrastFocus: true,
  },
};

function SettingsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") || "general";

  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();
  const { capabilities, reportEndpointError } = useCapabilities();
  const recording = useRecording();

  const [activeTab, setActiveTab] = useState(initialTab);
  const [settings, setSettings] = useState<UserSettings>({
    ...DEFAULT_SETTINGS,
    profile: { name: user?.name || "", email: user?.email || "" },
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [jira, setJira] = useState<IntegrationConnection>({ connected: false });
  const [azureDevOps, setAzureDevOps] = useState<IntegrationConnection>({
    connected: false,
  });

  // Jira connect form
  const [jiraUrl, setJiraUrl] = useState("");
  const [jiraEmail, setJiraEmail] = useState("");
  const [jiraToken, setJiraToken] = useState("");
  const [jiraProject, setJiraProject] = useState("");

  // Azure DevOps connect form
  const [adoOrg, setAdoOrg] = useState("");
  const [adoProject, setAdoProject] = useState("");
  const [adoPat, setAdoPat] = useState("");

  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const [s, ints] = await Promise.all([
        settingsService.getSettings().catch((err) => {
          reportEndpointError("auth", err as ApiError, "/settings");
          return null;
        }),
        settingsService.getIntegrations().catch((err) => {
          reportEndpointError("integrations", err as ApiError, "/integrations");
          return null;
        }),
      ]);
      if (s) setSettings(s);
      if (ints) {
        setJira(ints.jira ?? { connected: false });
        setAzureDevOps(ints.azureDevOps ?? { connected: false });
      }
    } finally {
      setLoading(false);
    }
  }, [reportEndpointError]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const handleSave = async (patch: Partial<UserSettings>) => {
    setSaving(true);
    try {
      const updated = await settingsService.updateSettings(patch);
      setSettings(updated);
      toast({ variant: "success", title: "Settings saved" });
    } catch (err) {
      const apiErr = err as ApiError;
      toast({
        variant: "error",
        title: "Could not save settings",
        description: apiErr.message,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleConnectJira = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const status = await settingsService.connectJira({
        baseUrl: jiraUrl.trim(),
        email: jiraEmail.trim(),
        apiToken: jiraToken.trim(),
        projectKey: jiraProject.trim(),
      });
      setJira(status);
      setJiraToken("");
      toast({ variant: "success", title: "Jira integration connected" });
    } catch (err) {
      const apiErr = err as ApiError;
      reportEndpointError("integrations", apiErr, "/integrations/jira/connect");
      toast({
        variant: "error",
        title: "Jira connection failed",
        description: apiErr.message,
      });
    }
  };

  const handleDisconnectJira = async () => {
    try {
      const status = await settingsService.disconnectJira();
      setJira(status);
      toast({ variant: "info", title: "Jira disconnected" });
    } catch (err) {
      toast({
        variant: "error",
        title: "Disconnect failed",
        description: (err as ApiError).message,
      });
    }
  };

  const handleConnectAdo = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const status = await settingsService.connectAzureDevOps({
        organization: adoOrg.trim(),
        project: adoProject.trim(),
        personalAccessToken: adoPat.trim(),
      });
      setAzureDevOps(status);
      setAdoPat("");
      toast({
        variant: "success",
        title: "Azure DevOps integration connected",
      });
    } catch (err) {
      const apiErr = err as ApiError;
      reportEndpointError(
        "integrations",
        apiErr,
        "/integrations/azure-devops/connect"
      );
      toast({
        variant: "error",
        title: "Azure DevOps connection failed",
        description: apiErr.message,
      });
    }
  };

  const handleDisconnectAdo = async () => {
    try {
      const status = await settingsService.disconnectAzureDevOps();
      setAzureDevOps(status);
      toast({ variant: "info", title: "Azure DevOps disconnected" });
    } catch (err) {
      toast({
        variant: "error",
        title: "Disconnect failed",
        description: (err as ApiError).message,
      });
    }
  };

  const handleDeleteAccount = async () => {
    setDeletingAccount(true);
    try {
      await settingsService.deleteAccount("DELETE");
      await logout();
      toast({ variant: "info", title: "Account deleted" });
      router.replace("/");
    } catch (err) {
      const apiErr = err as ApiError;
      reportEndpointError("deleteAccount", apiErr, "/account");
      toast({
        variant: "error",
        title: "Account deletion failed",
        description: apiErr.message,
      });
    } finally {
      setDeletingAccount(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
          Settings &amp; Integrations
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Configure account preferences, audio devices, privacy retention, and
          external task trackers.
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="general" className="gap-1.5">
            <SettingsIcon className="h-3.5 w-3.5" /> General
          </TabsTrigger>
          <TabsTrigger value="profile" className="gap-1.5">
            <UserIcon className="h-3.5 w-3.5" /> Profile
          </TabsTrigger>
          <TabsTrigger value="audio" className="gap-1.5">
            <Mic className="h-3.5 w-3.5" /> Audio
          </TabsTrigger>
          <TabsTrigger value="language" className="gap-1.5">
            <Globe className="h-3.5 w-3.5" /> Language
          </TabsTrigger>
          <TabsTrigger value="privacy" className="gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5" /> Privacy
          </TabsTrigger>
          <TabsTrigger value="integrations" className="gap-1.5">
            <Plug className="h-3.5 w-3.5" /> Integrations
          </TabsTrigger>
          <TabsTrigger value="notifications" className="gap-1.5">
            <Bell className="h-3.5 w-3.5" /> Notifications
          </TabsTrigger>
          <TabsTrigger value="appearance" className="gap-1.5">
            <Palette className="h-3.5 w-3.5" /> Appearance
          </TabsTrigger>
        </TabsList>

        {/* General */}
        <TabsContent value="general" className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Workspace Overview</CardTitle>
              <CardDescription>
                Signed in as {user?.email || settings.profile.email}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-5 space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h4 className="font-semibold text-rose-400">
                      Delete Account &amp; Data
                    </h4>
                    <p className="text-xs text-muted-foreground mt-1">
                      Permanently delete your user profile, recorded meetings,
                      transcripts, and AI summaries when supported by the
                      backend.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    disabled={
                      capabilities.deleteAccount?.status === "unavailable"
                    }
                    onClick={() => setDeleteConfirmOpen(true)}
                    className="gap-1.5 shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete Account
                  </Button>
                </div>
                {capabilities.deleteAccount?.status === "unavailable" ? (
                  <p className="text-xs text-amber-400">
                    Account deletion endpoint is unavailable on this backend.
                  </p>
                ) : null}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Profile */}
        <TabsContent value="profile">
          <Card>
            <CardHeader>
              <CardTitle>Profile Information</CardTitle>
              <CardDescription>Update your display name.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 max-w-lg">
              <div className="space-y-1.5">
                <Label htmlFor="profile-name">Full Name</Label>
                <Input
                  id="profile-name"
                  value={settings.profile.name}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      profile: { ...prev.profile, name: e.target.value },
                    }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="profile-email">Email</Label>
                <Input
                  id="profile-email"
                  value={settings.profile.email || user?.email || ""}
                  disabled
                />
              </div>
              <Button
                type="button"
                disabled={saving}
                onClick={() =>
                  void handleSave({ profile: settings.profile })
                }
              >
                {saving ? "Saving..." : "Save Profile"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Audio */}
        <TabsContent value="audio">
          <Card>
            <CardHeader>
              <CardTitle>Audio Preferences</CardTitle>
              <CardDescription>
                Choose your default microphone device and WebRTC capture
                processing.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5 max-w-xl">
              <div className="space-y-1.5">
                <Label htmlFor="pref-mic">Default Microphone Input</Label>
                <Select
                  id="pref-mic"
                  value={settings.audio.preferredMicDeviceId}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      audio: {
                        ...prev.audio,
                        preferredMicDeviceId: e.target.value,
                      },
                    }))
                  }
                  options={
                    recording.devices.length > 0
                      ? recording.devices.map((d) => ({
                          value: d.deviceId,
                          label: d.label,
                        }))
                      : [{ value: "", label: "System Default Microphone" }]
                  }
                />
              </div>

              {(
                [
                  ["noiseSuppression", "Noise Suppression", "Reduce background room noise"],
                  ["echoCancellation", "Echo Cancellation", "Prevent speaker feedback loops"],
                  ["autoGainControl", "Auto Gain Control", "Normalize quiet and loud speakers"],
                ] as const
              ).map(([field, label, desc]) => (
                <div key={field} className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">{label}</p>
                    <p className="text-xs text-muted-foreground">{desc}</p>
                  </div>
                  <Switch
                    aria-label={label}
                    checked={settings.audio[field]}
                    onCheckedChange={(checked) =>
                      setSettings((prev) => ({
                        ...prev,
                        audio: { ...prev.audio, [field]: checked },
                      }))
                    }
                  />
                </div>
              ))}

              <Button
                type="button"
                disabled={saving}
                onClick={() => void handleSave({ audio: settings.audio })}
              >
                {saving ? "Saving..." : "Save Audio Preferences"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Language */}
        <TabsContent value="language">
          <Card>
            <CardHeader>
              <CardTitle>Transcription Language</CardTitle>
              <CardDescription>
                Default spoken language used when creating new live studio
                sessions.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 max-w-md">
              <div className="space-y-1.5">
                <Label htmlFor="pref-lang">Preferred Language</Label>
                <Select
                  id="pref-lang"
                  value={settings.language.preferredTranscriptionLanguage}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      language: {
                        preferredTranscriptionLanguage: e.target.value,
                      },
                    }))
                  }
                  options={SUPPORTED_LANGUAGES.map((l) => ({
                    value: l.code,
                    label: l.label,
                  }))}
                />
              </div>
              <Button
                type="button"
                disabled={saving}
                onClick={() =>
                  void handleSave({ language: settings.language })
                }
              >
                {saving ? "Saving..." : "Save Language"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Privacy */}
        <TabsContent value="privacy">
          <Card>
            <CardHeader>
              <CardTitle>Recording Privacy &amp; Retention</CardTitle>
              <CardDescription>
                Control audio retention windows and consent safeguards.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5 max-w-xl">
              <div className="space-y-1.5">
                <Label htmlFor="retention-days">Retention Period</Label>
                <Select
                  id="retention-days"
                  value={String(settings.privacy.retentionDays)}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      privacy: {
                        ...prev.privacy,
                        retentionDays: Number(e.target.value),
                      },
                    }))
                  }
                  options={RETENTION_OPTIONS.map((r) => ({
                    value: String(r.days),
                    label: r.label,
                  }))}
                />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">
                    Require Consent Confirmation Before Recording
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Enforce explicit participant consent check in Live Studio
                  </p>
                </div>
                <Switch
                  aria-label="Require consent prompt"
                  checked={settings.privacy.requireConsentPrompt}
                  onCheckedChange={(checked) =>
                    setSettings((prev) => ({
                      ...prev,
                      privacy: {
                        ...prev.privacy,
                        requireConsentPrompt: checked,
                      },
                    }))
                  }
                />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">
                    Opt out of AI Model Training
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Keep meeting transcripts strictly excluded from training
                  </p>
                </div>
                <Switch
                  aria-label="Opt in to model training"
                  checked={!settings.privacy.allowModelTraining}
                  onCheckedChange={(optOut) =>
                    setSettings((prev) => ({
                      ...prev,
                      privacy: {
                        ...prev.privacy,
                        allowModelTraining: !optOut,
                      },
                    }))
                  }
                />
              </div>

              <Button
                type="button"
                disabled={saving}
                onClick={() => void handleSave({ privacy: settings.privacy })}
              >
                {saving ? "Saving..." : "Save Privacy Settings"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Integrations */}
        <TabsContent value="integrations" className="space-y-5">
          <CapabilityBanner
            capability="integrations"
            featureLabel="External Integrations"
          />

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Jira */}
            <Card>
              <CardHeader className="flex flex-row items-start justify-between">
                <div>
                  <CardTitle>Jira Cloud / Server</CardTitle>
                  <CardDescription>
                    Sync extracted action items directly to Jira issues.
                  </CardDescription>
                </div>
                <Badge variant={jira.connected ? "success" : "outline"}>
                  {jira.connected ? (
                    <>
                      <CheckCircle2 className="h-3 w-3" /> Connected
                    </>
                  ) : (
                    <>
                      <XCircle className="h-3 w-3" /> Not Connected
                    </>
                  )}
                </Badge>
              </CardHeader>
              <CardContent>
                {jira.connected ? (
                  <div className="space-y-3 text-sm">
                    <p className="text-muted-foreground">
                      Workspace: <strong>{jira.workspaceUrl || "—"}</strong>
                    </p>
                    <p className="text-muted-foreground">
                      Project Key: <strong>{jira.projectKey || "—"}</strong>
                    </p>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      onClick={() => void handleDisconnectJira()}
                    >
                      Disconnect Jira
                    </Button>
                  </div>
                ) : (
                  <form onSubmit={handleConnectJira} className="space-y-3">
                    <div className="space-y-1">
                      <Label htmlFor="jira-url">Jira Site URL</Label>
                      <Input
                        id="jira-url"
                        type="url"
                        placeholder="https://company.atlassian.net"
                        value={jiraUrl}
                        onChange={(e) => setJiraUrl(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="jira-email">Atlassian Email</Label>
                      <Input
                        id="jira-email"
                        type="email"
                        placeholder="you@company.com"
                        value={jiraEmail}
                        onChange={(e) => setJiraEmail(e.target.value)}
                        required
                      />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label htmlFor="jira-key">Project Key</Label>
                        <Input
                          id="jira-key"
                          placeholder="ENG"
                          value={jiraProject}
                          onChange={(e) => setJiraProject(e.target.value)}
                          required
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="jira-token">API Token</Label>
                        <Input
                          id="jira-token"
                          type="password"
                          placeholder="••••••••"
                          value={jiraToken}
                          onChange={(e) => setJiraToken(e.target.value)}
                          required
                        />
                      </div>
                    </div>
                    <Button type="submit" size="sm">
                      Connect Jira
                    </Button>
                  </form>
                )}
              </CardContent>
            </Card>

            {/* Azure DevOps */}
            <Card>
              <CardHeader className="flex flex-row items-start justify-between">
                <div>
                  <CardTitle>Azure DevOps</CardTitle>
                  <CardDescription>
                    Push meeting action items to Azure Boards work items.
                  </CardDescription>
                </div>
                <Badge variant={azureDevOps.connected ? "success" : "outline"}>
                  {azureDevOps.connected ? (
                    <>
                      <CheckCircle2 className="h-3 w-3" /> Connected
                    </>
                  ) : (
                    <>
                      <XCircle className="h-3 w-3" /> Not Connected
                    </>
                  )}
                </Badge>
              </CardHeader>
              <CardContent>
                {azureDevOps.connected ? (
                  <div className="space-y-3 text-sm">
                    <p className="text-muted-foreground">
                      Organization:{" "}
                      <strong>{azureDevOps.accountName || "—"}</strong>
                    </p>
                    <p className="text-muted-foreground">
                      Project: <strong>{azureDevOps.projectKey || "—"}</strong>
                    </p>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      onClick={() => void handleDisconnectAdo()}
                    >
                      Disconnect Azure DevOps
                    </Button>
                  </div>
                ) : (
                  <form onSubmit={handleConnectAdo} className="space-y-3">
                    <div className="space-y-1">
                      <Label htmlFor="ado-org">Organization</Label>
                      <Input
                        id="ado-org"
                        placeholder="my-org"
                        value={adoOrg}
                        onChange={(e) => setAdoOrg(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="ado-project">Project</Label>
                      <Input
                        id="ado-project"
                        placeholder="CorePlatform"
                        value={adoProject}
                        onChange={(e) => setAdoProject(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="ado-pat">Personal Access Token</Label>
                      <Input
                        id="ado-pat"
                        type="password"
                        placeholder="••••••••"
                        value={adoPat}
                        onChange={(e) => setAdoPat(e.target.value)}
                        required
                      />
                    </div>
                    <Button type="submit" size="sm">
                      Connect Azure DevOps
                    </Button>
                  </form>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Notifications */}
        <TabsContent value="notifications">
          <Card>
            <CardHeader>
              <CardTitle>Notification Preferences</CardTitle>
              <CardDescription>
                Choose when Vinxa alerts you about AI summaries and tasks.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5 max-w-xl">
              {(
                [
                  [
                    "emailOnSummaryReady",
                    "Email when AI Summary is Ready",
                    "Receive a digest once post-meeting processing completes",
                  ],
                  [
                    "emailOnTaskAssigned",
                    "Email on Task Assignment",
                    "Notify when an action item is assigned to you",
                  ],
                  [
                    "inAppToasts",
                    "In-App Toast Alerts",
                    "Show live status notifications while working in Vinxa",
                  ],
                ] as const
              ).map(([field, label, desc]) => (
                <div key={field} className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">{label}</p>
                    <p className="text-xs text-muted-foreground">{desc}</p>
                  </div>
                  <Switch
                    aria-label={label}
                    checked={settings.notifications[field]}
                    onCheckedChange={(checked) =>
                      setSettings((prev) => ({
                        ...prev,
                        notifications: {
                          ...prev.notifications,
                          [field]: checked,
                        },
                      }))
                    }
                  />
                </div>
              ))}

              <Button
                type="button"
                disabled={saving}
                onClick={() =>
                  void handleSave({ notifications: settings.notifications })
                }
              >
                {saving ? "Saving..." : "Save Notifications"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Appearance */}
        <TabsContent value="appearance">
          <Card>
            <CardHeader>
              <CardTitle>Theme &amp; Accessibility</CardTitle>
              <CardDescription>
                Switch between dark navy and light mode or customize
                accessibility options.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5 max-w-xl">
              <div className="space-y-2">
                <Label>Color Theme</Label>
                <div className="flex gap-3">
                  <Button
                    type="button"
                    variant={theme === "dark" ? "default" : "outline"}
                    onClick={() => setTheme("dark")}
                  >
                    Dark Navy
                  </Button>
                  <Button
                    type="button"
                    variant={theme === "light" ? "default" : "outline"}
                    onClick={() => setTheme("light")}
                  >
                    Light Mode
                  </Button>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Reduced Motion</p>
                  <p className="text-xs text-muted-foreground">
                    Minimize decorative UI transitions
                  </p>
                </div>
                <Switch
                  aria-label="Reduced motion"
                  checked={settings.accessibility.reducedMotion}
                  onCheckedChange={(checked) =>
                    setSettings((prev) => ({
                      ...prev,
                      accessibility: {
                        ...prev.accessibility,
                        reducedMotion: checked,
                      },
                    }))
                  }
                />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">High-Contrast Focus Ring</p>
                  <p className="text-xs text-muted-foreground">
                    Keep prominent keyboard focus indicators visible
                  </p>
                </div>
                <Switch
                  aria-label="High contrast focus ring"
                  checked={settings.accessibility.highContrastFocus}
                  onCheckedChange={(checked) =>
                    setSettings((prev) => ({
                      ...prev,
                      accessibility: {
                        ...prev.accessibility,
                        highContrastFocus: checked,
                      },
                    }))
                  }
                />
              </div>

              <Button
                type="button"
                disabled={saving}
                onClick={() =>
                  void handleSave({ accessibility: settings.accessibility })
                }
              >
                {saving ? "Saving..." : "Save Accessibility"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Delete Account Confirmation */}
      <ConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        title="Permanently Delete Account?"
        description="This action cannot be undone. All recorded meetings, transcripts, notes, and integrations will be permanently removed."
        confirmLabel="Confirm Permanent Deletion"
        destructive
        loading={deletingAccount}
        onConfirm={handleDeleteAccount}
      />
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
      <SettingsContent />
    </Suspense>
  );
}
