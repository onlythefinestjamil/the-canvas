"use client";

import { useCanvasStore } from "@/store/canvas";
import dynamic from "next/dynamic";
import { useEffect } from "react";
import {
  fetchCredits,
  streamGeneration,
  type GenerationRequest,
} from "@/lib/api";
import { applyGenerationMessage } from "@/lib/generation";
import { userFacingError } from "@/lib/user-error";
import { streamFailureMessage } from "@/lib/connection";
import { GeneratePanel } from "@/components/GeneratePanel";
import { PreviewPanel } from "@/components/PreviewPanel";
import { Header } from "@/components/Header";
import { LocalGate } from "@/components/LocalGate";

const CreditDashboard = dynamic(
  () => import("@/components/CreditDashboard").then((mod) => mod.CreditDashboard),
  { loading: () => <p className="mt-8 text-sm text-muted" role="status">Loading history…</p> },
);

export default function HomePage() {
  const {
    description,
    quality,
    voiceover,
    captions,
    voice,
    setProgress,
    setOutput,
    setGenerating,
    setCredits,
  } = useCanvasStore();

  // Load credits on mount
  useEffect(() => {
    fetchCredits()
      .then(setCredits)
      .catch(() => {});
  }, [setCredits]);

  const handleGenerate = async () => {
    if (!description.trim()) return;

    setGenerating(true);
    setProgress({ status: "planning", message: "Parsing your prompt..." });
    setOutput(null);

    const req: GenerationRequest = {
      description,
      quality,
      voice,
      voiceover,
      captions: captions === "none" ? null : captions,
    };
    let finished = false;
    try {
      await streamGeneration(req, (raw) => {
        const applied = applyGenerationMessage(raw as Parameters<typeof applyGenerationMessage>[0]);
        if (applied.kind === "progress") {
          setProgress(applied.progress);
        } else if (applied.kind === "done") {
          finished = true;
          setProgress({ status: "done", message: "Complete!" });
          setOutput(applied.outputPath);
          fetchCredits().then(setCredits).catch(() => {});
        } else if (applied.kind === "error") {
          finished = true;
          setProgress({ status: "error", message: applied.message, error: applied.message });
        }
      });
      if (!finished) {
        setProgress({
          status: "error",
          message: "The engine closed the stream before it finished.",
          error: "The engine closed the stream before it finished.",
        });
      }
    } catch (err) {
      const name = err instanceof Error ? err.name : "";
      const online = typeof navigator === "undefined" || navigator.onLine;
      const message = streamFailureMessage(online, name)
        || userFacingError(err instanceof Error ? err.message : "Generation failed.");
      setProgress({ status: "error", message, error: message });
    } finally {
      setGenerating(false);
    }
  };

  return (
    <LocalGate>
    <div className="min-h-screen bg-bg">
      <Header />
      <main id="studio-main" className="max-w-7xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left: Generation Controls */}
          <div className="space-y-6">
            <GeneratePanel onGenerate={handleGenerate} />
          </div>

          {/* Right: Real-time Preview + Output */}
          <div className="space-y-6">
            <PreviewPanel />
          </div>
        </div>

        {/* Bottom: Credits & History */}
        <div className="mt-8">
          <CreditDashboard />
        </div>
      </main>
    </div>
    </LocalGate>
  );
}
