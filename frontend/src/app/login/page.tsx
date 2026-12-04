"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AudioWaveform, AlertCircle, Lock, Sparkles } from "lucide-react";
import { loginSchema, type LoginFormValues } from "@/schemas/auth.schema";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/contexts/ToastContext";
import { ApiError } from "@/services/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CapabilityBanner } from "@/components/ui/capability-banner";
import { ThemeToggle } from "@/components/layout/ThemeToggle";

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, loginDemo, isAuthenticated, loading, clearSessionExpiredFlag } =
    useAuth();
  const { toast } = useToast();
  const [serverError, setServerError] = useState<string | null>(null);

  const nextPath = searchParams.get("next") || "/dashboard";
  const reason = searchParams.get("reason");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  useEffect(() => {
    if (!loading && isAuthenticated) {
      router.replace(nextPath.startsWith("/") ? nextPath : "/dashboard");
    }
  }, [isAuthenticated, loading, nextPath, router]);

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    if (
      values.email.toLowerCase() === "demo@vinxa.ai" &&
      values.password === "Demo1234!"
    ) {
      loginDemo();
      clearSessionExpiredFlag();
      toast({
        variant: "info",
        title: "Signed in to Demo Mode",
        description: "Exploring Vinxa Web with local sample workspace data.",
      });
      router.replace(nextPath.startsWith("/") ? nextPath : "/dashboard");
      return;
    }
    try {
      await login(values);
      clearSessionExpiredFlag();
      toast({
        variant: "success",
        title: "Signed in",
        description: "Welcome back to Vinxa Web.",
      });
      router.replace(nextPath.startsWith("/") ? nextPath : "/dashboard");
    } catch (err) {
      const apiErr = err as ApiError;
      setServerError(apiErr.message || "Invalid email or password.");
    }
  };

  const handleDemoLogin = () => {
    loginDemo();
    clearSessionExpiredFlag();
    toast({
      variant: "info",
      title: "Signed in to Demo Mode",
      description: "Exploring Vinxa Web with local sample workspace data.",
    });
    router.replace(nextPath.startsWith("/") ? nextPath : "/dashboard");
  };

  return (
    <div className="min-h-screen flex flex-col justify-center bg-background p-4 sm:p-6">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <div className="mx-auto w-full max-w-md space-y-5">
        <Link href="/" className="flex items-center justify-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl vinxa-brand-gradient text-white shadow-glow">
            <AudioWaveform className="h-5 w-5" />
          </span>
          <span className="text-xl font-bold tracking-tight">Vinxa Web</span>
        </Link>

        <CapabilityBanner capability="auth" featureLabel="Authentication" />

        {reason === "session_expired" ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-300"
          >
            <Lock className="h-4 w-4 shrink-0 mt-0.5" />
            <span>Your previous session expired. Please sign in again to continue.</span>
          </div>
        ) : null}

        <Card className="vinxa-glass">
          <CardHeader>
            <CardTitle className="text-xl">Sign in to your account</CardTitle>
            <CardDescription>
              Access your live meeting studio, transcripts, and AI assistant.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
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
                <Label htmlFor="email">Email address</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@company.com"
                  aria-invalid={Boolean(errors.email)}
                  {...register("email")}
                />
                {errors.email ? (
                  <p className="text-xs text-rose-400">{errors.email.message}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Password</Label>
                  <Link
                    href="/forgot-password"
                    className="text-xs text-primary hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  aria-invalid={Boolean(errors.password)}
                  {...register("password")}
                />
                {errors.password ? (
                  <p className="text-xs text-rose-400">
                    {errors.password.message}
                  </p>
                ) : null}
              </div>

              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? "Signing in..." : "Sign in"}
              </Button>
            </form>

            <div className="mt-5 space-y-3 border-t border-border pt-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>No backend running? Try local Demo Mode</span>
                <code className="rounded bg-muted px-1.5 py-0.5 text-[11px]">
                  demo@vinxa.ai
                </code>
              </div>
              <Button
                type="button"
                variant="outline"
                className="w-full gap-2"
                onClick={handleDemoLogin}
              >
                <Sparkles className="h-4 w-4 text-primary" />
                Sign in with Demo Account
              </Button>
            </div>

            <p className="mt-5 text-center text-xs text-muted-foreground">
              Don&apos;t have an account?{" "}
              <Link
                href="/register"
                className="font-medium text-primary hover:underline"
              >
                Create an account
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <LoginFormContent />
    </Suspense>
  );
}
