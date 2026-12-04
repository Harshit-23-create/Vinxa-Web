import React from "react";
import { AlertCircle, RefreshCw, ServerOff } from "lucide-react";
import { Button } from "./button";
import { cn } from "@/utils/cn";

interface ErrorStateProps {
  title?: string;
  message: string;
  unavailable?: boolean;
  onRetry?: () => void;
  className?: string;
}

export function ErrorState({
  title,
  message,
  unavailable = false,
  onRetry,
  className,
}: ErrorStateProps) {
  const Icon = unavailable ? ServerOff : AlertCircle;
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-rose-500/30 bg-rose-500/5 p-8 text-center",
        className
      )}
    >
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="text-base font-semibold">
        {title || (unavailable ? "Backend Feature Unavailable" : "Unable to Load Data")}
      </h3>
      <p className="mt-1.5 max-w-lg text-sm text-muted-foreground">{message}</p>
      {onRetry ? (
        <Button onClick={onRetry} variant="outline" size="sm" className="mt-4 gap-2">
          <RefreshCw className="h-3.5 w-3.5" />
          Retry Request
        </Button>
      ) : null}
    </div>
  );
}
