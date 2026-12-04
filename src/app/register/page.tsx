"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AudioWaveform, AlertCircle, Sparkles } from "lucide-react";
import {
  registerSchema,
  type RegisterFormValues,
} from "@/schemas/auth.schema";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/contexts/ToastContext";
import { ApiError } from "@/services/api";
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
import { ThemeToggle } from "@/components/layout/ThemeToggle";

export default function RegisterPage() {
  const router = useRouter();
  const { register: registerUser, loginDemo, isAuthenticated, loading } =
    useAuth();
  const { toast } = useToast();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  useEffect(() => {
    if (!loading && isAuthenticated) {
      router.replace("/dashboard");
    }
  }, [isAuthenticated, loading, router]);

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      await registerUser({
        name: values.name,
        email: values.email,
        password: values.password,
        acceptPrivacy: values.acceptPrivacy,
        recordingConsentAck: values.recordingConsentAck,
      });
      toast({
        variant: "success",
        title: "Account created",
        description: "Welcome to Vinxa Web.",
      });
      router.replace("/dashboard");
    } catch (err) {
      const apiErr = err as ApiError;
      setServerError(apiErr.message || "Registration failed.");
    }
  };

  const handleDemoStart = () => {
    const { name, email } = getValues();
    loginDemo({
      name: name?.trim() || undefined,
      email: email?.trim() || undefined,
    });
    toast({
      variant: "info",
      title: "Started Demo Session",
      description: "Exploring Vinxa Web with local sample workspace data.",
    });
    router.replace("/dashboard");
  };

  return (
    <div className="min-h-screen flex flex-col justify-center bg-background p-4 sm:p-6 py-10">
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

        <CapabilityBanner capability="auth" featureLabel="Registration" />

        <Card className="vinxa-glass">
          <CardHeader>
            <CardTitle className="text-xl">Create your Vinxa account</CardTitle>
            <CardDescription>
              Start transcribing meetings with evidence-linked AI notes.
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
                <Label htmlFor="name">Full name</Label>
                <Input
                  id="name"
                  type="text"
                  autoComplete="name"
                  placeholder="Alex Rivera"
                  aria-invalid={Boolean(errors.name)}
                  {...register("name")}
                />
                {errors.name ? (
                  <p className="text-xs text-rose-400">{errors.name.message}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="email">Work email</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="alex@company.com"
                  aria-invalid={Boolean(errors.email)}
                  {...register("email")}
                />
                {errors.email ? (
                  <p className="text-xs text-rose-400">{errors.email.message}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Min 8 chars, uppercase & number"
                  aria-invalid={Boolean(errors.password)}
                  {...register("password")}
                />
                {errors.password ? (
                  <p className="text-xs text-rose-400">
                    {errors.password.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="confirmPassword">Confirm password</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Repeat password"
                  aria-invalid={Boolean(errors.confirmPassword)}
                  {...register("confirmPassword")}
                />
                {errors.confirmPassword ? (
                  <p className="text-xs text-rose-400">
                    {errors.confirmPassword.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-2.5 pt-1 text-xs">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 rounded border-border accent-primary"
                    {...register("acceptPrivacy")}
                  />
                  <span className="text-muted-foreground">
                    I accept the{" "}
                    <Link href="/privacy" className="text-primary hover:underline">
                      Privacy Policy
                    </Link>{" "}
                    and{" "}
                    <Link href="/terms" className="text-primary hover:underline">
                      Terms of Service
                    </Link>
                    .
                  </span>
                </label>
                {errors.acceptPrivacy ? (
                  <p className="text-xs text-rose-400">
                    {errors.acceptPrivacy.message}
                  </p>
                ) : null}

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 rounded border-border accent-primary"
                    {...register("recordingConsentAck")}
                  />
                  <span className="text-muted-foreground">
                    I agree to obtain participant consent before recording any
                    meeting audio in Vinxa Web.
                  </span>
                </label>
                {errors.recordingConsentAck ? (
                  <p className="text-xs text-rose-400">
                    {errors.recordingConsentAck.message}
                  </p>
                ) : null}
              </div>

              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? "Creating account..." : "Create Account"}
              </Button>
            </form>

            <div className="mt-5 space-y-2.5 border-t border-border pt-4">
              <p className="text-center text-xs text-muted-foreground">
                Want to explore without a backend server?
              </p>
              <Button
                type="button"
                variant="outline"
                className="w-full gap-2"
                onClick={handleDemoStart}
              >
                <Sparkles className="h-4 w-4 text-primary" />
                Continue with Demo Account
              </Button>
            </div>

            <p className="mt-5 text-center text-xs text-muted-foreground">
              Already have an account?{" "}
              <Link
                href="/login"
                className="font-medium text-primary hover:underline"
              >
                Sign in
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
