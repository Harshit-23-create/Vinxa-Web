"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AudioWaveform, AlertCircle, CheckCircle2, ArrowLeft } from "lucide-react";
import {
  forgotPasswordSchema,
  type ForgotPasswordFormValues,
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

export default function ForgotPasswordPage() {
  const { capabilities, reportEndpointError } = useCapabilities();
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const resetUnavailable =
    capabilities.passwordReset?.status === "unavailable";

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = async (values: ForgotPasswordFormValues) => {
    setServerError(null);
    setSuccessMsg(null);
    try {
      const res = await authService.forgotPassword(values.email);
      setSuccessMsg(
        res.message ||
          "If an account exists for that email, reset instructions have been sent."
      );
    } catch (err) {
      const apiErr = err as ApiError;
      reportEndpointError("passwordReset", apiErr, "/auth/forgot-password");
      setServerError(apiErr.message || "Unable to send password reset request.");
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
            <CardTitle className="text-xl">Reset your password</CardTitle>
            <CardDescription>
              Enter your account email and we&apos;ll send you a reset link if
              password reset is enabled on your server.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {successMsg ? (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm space-y-3">
                <div className="flex items-start gap-2.5 text-emerald-400">
                  <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
                  <p>{successMsg}</p>
                </div>
                <Button asChild variant="outline" size="sm" className="w-full">
                  <Link href="/login">Return to Sign in</Link>
                </Button>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit(onSubmit)}
                className="space-y-4"
                noValidate
              >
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
                  <Label htmlFor="email">Account email</Label>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@company.com"
                    disabled={resetUnavailable}
                    aria-invalid={Boolean(errors.email)}
                    {...register("email")}
                  />
                  {errors.email ? (
                    <p className="text-xs text-rose-400">
                      {errors.email.message}
                    </p>
                  ) : null}
                </div>

                <Button
                  type="submit"
                  className="w-full"
                  disabled={isSubmitting || resetUnavailable}
                >
                  {isSubmitting
                    ? "Sending request..."
                    : resetUnavailable
                    ? "Password Reset Unavailable"
                    : "Send Reset Link"}
                </Button>
              </form>
            )}

            <div className="mt-5 text-center">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Sign in
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
