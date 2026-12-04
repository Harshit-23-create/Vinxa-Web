"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AudioWaveform, AlertCircle, CheckCircle2 } from "lucide-react";
import {
  resetPasswordSchema,
  type ResetPasswordFormValues,
} from "@/schemas/auth.schema";
import { authService } from "@/services/auth.service";
import { ApiError } from "@/services/api";
import { useCapabilities } from "@/contexts/CapabilityContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CapabilityBanner } from "@/components/ui/capability-banner";

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const { capabilities, reportEndpointError } = useCapabilities();
  const [serverError, setServerError] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);

  const resetUnavailable =
    capabilities.passwordReset?.status === "unavailable";

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token, password: "", confirmPassword: "" },
  });

  const onSubmit = async (values: ResetPasswordFormValues) => {
    setServerError(null);
    try {
      await authService.resetPassword(values.token, values.password);
      setCompleted(true);
    } catch (err) {
      const apiErr = err as ApiError;
      reportEndpointError("passwordReset", apiErr, "/auth/reset-password");
      setServerError(apiErr.message || "Unable to reset password.");
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center bg-background p-4 sm:p-6">
      <div className="mx-auto w-full max-w-md space-y-5">
        <Link href="/" className="flex items-center justify-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl vinxa-brand-gradient text-white shadow-glow">
            <AudioWaveform className="h-5 w-5" />
          </span>
          <span className="text-xl font-bold tracking-tight">Vinxa Web</span>
        </Link>

        <CapabilityBanner
          capability="passwordReset"
          featureLabel="Password Reset"
        />

        <Card className="vinxa-glass">
          <CardHeader>
            <CardTitle className="text-xl">Choose a new password</CardTitle>
            <CardDescription>
              Set a strong password for your Vinxa Web account.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!token ? (
              <div className="space-y-4 text-sm">
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-amber-300">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>
                    Missing password reset token. Request a new password reset
                    link first.
                  </span>
                </div>
                <Button asChild className="w-full">
                  <Link href="/forgot-password">Request Reset Link</Link>
                </Button>
              </div>
            ) : completed ? (
              <div className="space-y-4 text-sm">
                <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-emerald-400">
                  <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
                  <span>
                    Your password has been updated. You can now sign in with
                    your new password.
                  </span>
                </div>
                <Button asChild className="w-full">
                  <Link href="/login">Sign in</Link>
                </Button>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit(onSubmit)}
                className="space-y-4"
                noValidate
              >
                <input type="hidden" {...register("token")} />
                {serverError ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{serverError}</span>
                  </div>
                ) : null}

                <div className="space-y-1.5">
                  <Label htmlFor="password">New password</Label>
                  <Input
                    id="password"
                    type="password"
                    autoComplete="new-password"
                    disabled={resetUnavailable}
                    {...register("password")}
                  />
                  {errors.password ? (
                    <p className="text-xs text-rose-400">
                      {errors.password.message}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="confirmPassword">Confirm new password</Label>
                  <Input
                    id="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    disabled={resetUnavailable}
                    {...register("confirmPassword")}
                  />
                  {errors.confirmPassword ? (
                    <p className="text-xs text-rose-400">
                      {errors.confirmPassword.message}
                    </p>
                  ) : null}
                </div>

                <Button
                  type="submit"
                  className="w-full"
                  disabled={isSubmitting || resetUnavailable}
                >
                  {isSubmitting ? "Updating password..." : "Update Password"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <ResetPasswordContent />
    </Suspense>
  );
}
