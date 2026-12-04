"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  AudioWaveform,
  Mic,
  MonitorSpeaker,
  CheckSquare,
  Share2,
  ShieldCheck,
  ArrowRight,
  SearchCheck,
  FileText,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/layout/ThemeToggle";

const DEMO_TABS = [
  {
    id: "studio",
    label: "Live Meeting Studio",
    title: "Dual-Source Audio Capture & Live Diarization",
    description:
      "Capture your microphone and shared browser tab audio simultaneously. Stream MediaRecorder audio chunks over WebSocket for low-latency interim and final transcript segments.",
    highlights: [
      "Separate mic & shared-tab controls with live RMS waveform",
      "Interim + final transcript streaming with deduplication",
      "Explicit participant consent confirmation before every session",
    ],
  },
  {
    id: "notes",
    label: "Evidence-Linked Notes",
    title: "Decisions & Action Items Backed by Exact Quotes",
    description:
      "Every AI-generated decision, action item, and unresolved question links directly to the originating speaker segment and timestamp in the transcript.",
    highlights: [
      "Click any evidence badge to jump directly to that transcript moment",
      "Export clean Markdown or print-ready PDF meeting reports",
      "Retry AI processing cleanly if a run encounters partial errors",
    ],
  },
  {
    id: "rag",
    label: "Meeting AI Assistant",
    title: "Ask Questions Across Transcripts with Zero Fabrication",
    description:
      "Query past meetings using retrieval-augmented generation. Vinxa cites exact timestamps and clearly states when supporting transcript evidence is insufficient.",
    highlights: [
      "Clickable timestamp citations per answer",
      "Streaming responses with persistent conversation history",
      "Strict no-hallucination insufficient-evidence guardrails",
    ],
  },
] as const;

export default function LandingPage() {
  const { isAuthenticated } = useAuth();
  const [activeTab, setActiveTab] = useState<(typeof DEMO_TABS)[number]["id"]>(
    "studio"
  );
  const currentDemo =
    DEMO_TABS.find((t) => t.id === activeTab) ?? DEMO_TABS[0];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl vinxa-brand-gradient text-white shadow-glow">
              <AudioWaveform className="h-5 w-5" />
            </span>
            <span className="text-lg font-bold tracking-tight">Vinxa Web</span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm text-muted-foreground">
            <a href="#capabilities" className="hover:text-foreground transition-colors">
              Capabilities
            </a>
            <a href="#interactive-tour" className="hover:text-foreground transition-colors">
              Product Tour
            </a>
            <Link href="/privacy" className="hover:text-foreground transition-colors">
              Privacy &amp; Consent
            </Link>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle />
            {isAuthenticated ? (
              <Button asChild size="sm">
                <Link href="/dashboard" className="gap-1.5">
                  Open Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/login">Sign in</Link>
                </Button>
                <Button asChild size="sm">
                  <Link href="/register">Get Started</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden py-16 sm:py-24">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 -top-32 mx-auto h-96 max-w-4xl rounded-full bg-gradient-to-tr from-vinxa-purple/25 via-vinxa-blue/20 to-transparent blur-3xl"
          />
          <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="mx-auto max-w-3xl space-y-6"
            >
              <Badge className="px-3 py-1 text-xs">
                Real-Time Meeting Transcription &amp; Intelligence
              </Badge>
              <h1 className="text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl leading-[1.1]">
                Turn live conversations into{" "}
                <span className="bg-gradient-to-r from-violet-400 via-indigo-400 to-sky-400 bg-clip-text text-transparent">
                  evidence-backed decisions
                </span>
              </h1>
              <p className="text-base sm:text-lg text-muted-foreground leading-relaxed">
                Vinxa captures microphone and shared browser tab audio, streams
                speaker-labeled live transcripts over WebSocket, extracts
                action items with transcript citations, and lets your team query
                meetings through a grounded AI assistant.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <Button asChild size="lg" className="gap-2">
                  <Link href={isAuthenticated ? "/meetings/new" : "/register"}>
                    {isAuthenticated ? "Launch Live Studio" : "Create Free Account"}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <a href="#interactive-tour">Explore Interactive Tour</a>
                </Button>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Interactive Product Tour (explicitly labeled as interactive preview) */}
        <section id="interactive-tour" className="py-12 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="vinxa-glass rounded-3xl p-6 sm:p-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-5">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                    Interactive Product Walkthrough
                  </p>
                  <h2 className="text-xl font-bold mt-1">
                    Inspect the Vinxa Workflow
                  </h2>
                </div>
                <div className="flex flex-wrap gap-2" role="tablist" aria-label="Product demo views">
                  {DEMO_TABS.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={activeTab === tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-all ${
                        activeTab === tab.id
                          ? "vinxa-brand-gradient text-white shadow-glow"
                          : "bg-muted text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-6 grid gap-8 lg:grid-cols-5 items-center">
                <div className="lg:col-span-3 space-y-4">
                  <h3 className="text-2xl font-bold">{currentDemo.title}</h3>
                  <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                    {currentDemo.description}
                  </p>
                  <ul className="space-y-2.5 pt-2">
                    {currentDemo.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-sm">
                        <span className="mt-1 h-2 w-2 rounded-full bg-primary shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="lg:col-span-2 rounded-2xl border border-border bg-background/70 p-5 space-y-4">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Architecture Guarantees</span>
                    <Badge variant="outline">Zero-Fabrication UI</Badge>
                  </div>
                  <div className="space-y-3 text-xs">
                    <div className="rounded-xl border border-border bg-card p-3">
                      <p className="font-semibold text-foreground">
                        Real Browser Media Capture
                      </p>
                      <p className="text-muted-foreground mt-1">
                        Uses standard Web Audio API, getUserMedia, getDisplayMedia,
                        and MediaRecorder streams.
                      </p>
                    </div>
                    <div className="rounded-xl border border-border bg-card p-3">
                      <p className="font-semibold text-foreground">
                        Capability-Aware Backend Layer
                      </p>
                      <p className="text-muted-foreground mt-1">
                        Probes endpoint availability and shows honest status
                        states whenever a service is offline.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Capabilities Grid */}
        <section id="capabilities" className="py-12 sm:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-10">
              <h2 className="text-2xl sm:text-3xl font-bold">
                Built for end-to-end meeting workflows
              </h2>
              <p className="mt-2 text-muted-foreground text-sm sm:text-base">
                Every module is engineered for operational reliability,
                keyboard accessibility, and transparent consent.
              </p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  icon: Mic,
                  title: "Microphone & Device Control",
                  desc: "Select specific input microphones, test permissions, and monitor real-time audio levels.",
                },
                {
                  icon: MonitorSpeaker,
                  title: "Browser Tab Audio Capture",
                  desc: "Capture remote participants from browser-based calls alongside your local microphone.",
                },
                {
                  icon: FileText,
                  title: "Structured AI Notes",
                  desc: "Review executive summaries, confirmed decisions, highlights, and unresolved questions.",
                },
                {
                  icon: CheckSquare,
                  title: "Action Items & External Sync",
                  desc: "Track task owners, due dates, priorities, and optional Jira or Azure DevOps sync.",
                },
                {
                  icon: SearchCheck,
                  title: "RAG Meeting Assistant",
                  desc: "Ask questions about past meetings and verify every answer against cited transcript timestamps.",
                },
                {
                  icon: Share2,
                  title: "Controlled Read-Only Sharing",
                  desc: "Generate revocable, expiring public share links and export Markdown or print-ready PDFs.",
                },
              ].map((cap) => {
                const Icon = cap.icon;
                return (
                  <div
                    key={cap.title}
                    className="rounded-2xl border border-border bg-card/75 p-6 space-y-3"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 text-primary">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="font-semibold text-base">{cap.title}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {cap.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-8">
        <div className="mx-auto flex max-w-7xl flex-col sm:flex-row items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary" />
            <span>Vinxa Web — Consent-First Meeting Intelligence</span>
          </div>
          <div className="flex items-center gap-5">
            <Link href="/privacy" className="hover:text-foreground">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-foreground">
              Terms of Service
            </Link>
            <Link href="/login" className="hover:text-foreground">
              Sign in
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
