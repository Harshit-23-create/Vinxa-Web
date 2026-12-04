import React from "react";
import Link from "next/link";
import { ShieldCheck, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function PrivacyPolicyPage() {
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
          <Link href="/terms" className="text-xs text-primary hover:underline">
            Terms of Service
          </Link>
        </div>

        <div className="vinxa-glass rounded-3xl p-6 sm:p-10 space-y-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15 text-primary">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold">
                Privacy Policy &amp; Recording Consent
              </h1>
              <p className="text-xs text-muted-foreground mt-1">
                Vinxa Web Transparency &amp; Data Protection Commitment
              </p>
            </div>
          </div>

          <section className="space-y-2 text-sm text-muted-foreground leading-relaxed">
            <h2 className="text-base font-semibold text-foreground">
              1. Explicit Recording Consent Requirement
            </h2>
            <p>
              Vinxa Web requires explicit consent confirmation before any
              microphone or shared browser tab recording begins. Meeting
              organizers are responsible for informing all participants when
              transcription or recording is active, in accordance with
              applicable local laws and organizational policies.
            </p>
          </section>

          <section className="space-y-2 text-sm text-muted-foreground leading-relaxed">
            <h2 className="text-base font-semibold text-foreground">
              2. Audio Capture &amp; Streaming
            </h2>
            <p>
              Audio is captured locally in your browser using standard WebRTC
              MediaDevices APIs (<code>getUserMedia</code> and{" "}
              <code>getDisplayMedia</code>) only when you explicitly start a
              recording session. You can pause or stop audio capture at any
              moment.
            </p>
          </section>

          <section className="space-y-2 text-sm text-muted-foreground leading-relaxed">
            <h2 className="text-base font-semibold text-foreground">
              3. Retention, Sharing &amp; Access Controls
            </h2>
            <p>
              Configurable retention periods and read-only public share links
              can be managed from Settings and the Meeting Share dialog. Public
              shared notes never expose private account details, and share
              tokens can be revoked or expired at any time.
            </p>
          </section>

          <section className="space-y-2 text-sm text-muted-foreground leading-relaxed">
            <h2 className="text-base font-semibold text-foreground">
              4. Credential &amp; Token Security
            </h2>
            <p>
              Vinxa Web never stores authentication secrets or integration API
              keys in insecure browser storage. Authenticated requests use
              HttpOnly session cookies or short-lived in-memory access tokens.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
