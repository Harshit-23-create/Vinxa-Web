"use client";

import React from "react";
import { Mic, RefreshCw, CheckCircle2, AlertTriangle } from "lucide-react";
import type {
  AudioInputDevice,
  PermissionStateStatus,
} from "@/hooks/useRecording";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

interface AudioDeviceSelectorProps {
  devices: AudioInputDevice[];
  selectedMicId: string;
  onSelectMic: (deviceId: string) => void;
  micPermission: PermissionStateStatus;
  disabled?: boolean;
  onRefresh: () => void;
  onTestMic: () => void;
}

export function AudioDeviceSelector({
  devices,
  selectedMicId,
  onSelectMic,
  micPermission,
  disabled,
  onRefresh,
  onTestMic,
}: AudioDeviceSelectorProps) {
  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor="mic-select" className="flex items-center gap-1.5">
          <Mic className="h-3.5 w-3.5 text-primary" />
          Microphone Device
        </Label>
        {micPermission === "granted" ? (
          <Badge variant="success" className="text-[11px]">
            <CheckCircle2 className="h-3 w-3" />
            Permission Granted
          </Badge>
        ) : micPermission === "denied" ? (
          <Badge variant="destructive" className="text-[11px]">
            <AlertTriangle className="h-3 w-3" />
            Permission Denied
          </Badge>
        ) : (
          <Badge variant="outline" className="text-[11px]">
            Permission Prompt
          </Badge>
        )}
      </div>

      <div className="flex gap-2">
        <Select
          id="mic-select"
          value={selectedMicId}
          disabled={disabled || devices.length === 0}
          onChange={(e) => onSelectMic(e.target.value)}
          options={
            devices.length > 0
              ? devices.map((d) => ({
                  value: d.deviceId,
                  label: d.label,
                }))
              : [{ value: "", label: "No microphone devices detected" }]
          }
        />
        <Button
          type="button"
          variant="outline"
          size="icon"
          disabled={disabled}
          onClick={onRefresh}
          aria-label="Refresh audio devices"
          title="Refresh audio devices"
        >
          <RefreshCw className="h-4 w-4" />
        </Button>
      </div>

      {micPermission !== "granted" ? (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={disabled}
          onClick={onTestMic}
          className="w-full"
        >
          Grant &amp; Test Microphone Permission
        </Button>
      ) : null}
    </div>
  );
}
