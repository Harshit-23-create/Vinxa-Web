import React from "react";
import Link from "next/link";
import { FileCheck2, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function TermsOfServicePage() {
  return (
    <div className="min-h-screen bg-background text-foreground py-12 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl space-y-8">
        <div className="flex items-center justify-between">
          <Button asChild variant="ghost" size="sm">
            <Link href="/" className="gap-1.5">
              <ArrowLeft className="h-4 w-4" />
              Back to Home
            </Link>
          </Button>
          <Link href="/privacy" className="text-xs text-primary hover:underline">
            Privacy Policy
          </Link>
        </div>

        <div className="vinxa-glass rounded-3xl p-6 sm:p-10 space-y-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-secondary/15 text-secondary">
              <FileCheck2 className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold">Terms of Service</h1>
              <p className="text-xs text-muted-foreground mt-1">
                Vinxa Web Acceptable Use &amp; Responsibilities
              </p>
            </div>
          </div>

          <section className="space-y-2 text-sm text-muted-foreground leading-relaxed">
            <h2 className="text-base font-semibold text-foreground">
              1. Lawful Recording &amp; Notification
            </h2>
            <p>
              You agree to use Vinxa Web only for meetings where all required
              participant notices and consents have been obtained prior to
              capturing audio.
            </p>
          </section>

          <section className="space-y-2 text-sm text-muted-foreground leading-relaxed">
            <h2 className="text-base font-semibold text-foreground">
              2. AI-Generated Outputs
            </h2>
            <p>
              AI summaries, extracted decisions, and action items are provided
              with transcript evidence links to assist verification. Users should
              review critical decisions against the linked transcript before
              acting on them.
            </p>
          </section>

          <section className="space-y-2 text-sm text-muted-foreground leading-relaxed">
            <h2 className="text-base font-semibold text-foreground">
              3. Account Security
            </h2>
            <p>
              You are responsible for safeguarding your credentials and revoking
              shared meeting links when external read-only access is no longer
              required.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
