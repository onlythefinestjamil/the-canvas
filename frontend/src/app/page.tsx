"use client";

import { useCanvasStore } from "@/store/canvas";
import { useEffect, useRef } from "react";
import {
  createWebSocket,
  sendGenerationRequest,
  fetchCredits,
  getApiToken,
  type GenerationRequest,
} from "@/lib/api";
import { applyGenerationMessage } from "@/lib/generation";
import { GeneratePanel } from "@/components/GeneratePanel";
import { PreviewPanel } from "@/components/PreviewPanel";
import { CreditDashboard } from "@/components/CreditDashboard";
import { Header } from "@/components/Header";

export default function HomePage() {
  const {
    description,
    quality,
    voiceover,
    captions,
    voice,
    isGenerating,
    setProgress,
    setOutput,
    setGenerating,
    setCredits,
  } = useCanvasStore();

  const wsRef = useRef<WebSocket | null>(null);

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

    const ws = createWebSocket();
    wsRef.current = ws;

    ws.onopen = () => {
      const req: GenerationRequest = {
        description,
        quality,
        voice,
        voiceover,
        captions: captions === "none" ? null : captions,
      };
      void getApiToken()
        .then((token) => sendGenerationRequest(ws, req, token))
        .catch((err: unknown) => {
          const message = err instanceof Error ? err.message : String(err);
          setProgress({ status: "error", message, error: message });
          setGenerating(false);
          ws.close();
        });
    };

    ws.onmessage = (event) => {
      const applied = applyGenerationMessage(JSON.parse(event.data));
      if (applied.kind === "progress") {
        setProgress(applied.progress);
      } else if (applied.kind === "done") {
        setProgress({ status: "done", message: "Complete!" });
        setOutput(applied.outputPath);
        setGenerating(false);
        fetchCredits().then(setCredits).catch(() => {});
        ws.close();
      } else if (applied.kind === "error") {
        setProgress({ status: "error", message: applied.message, error: applied.message });
        setGenerating(false);
        ws.close();
      }
    };

    ws.onerror = () => {
      setProgress({ status: "error", message: "Connection lost", error: "WebSocket error" });
      setGenerating(false);
    };

    ws.onclose = () => {
      if (isGenerating) {
        setGenerating(false);
      }
    };
  };

  return (
    <div className="min-h-screen bg-bg">
      <Header />
      <main className="max-w-7xl mx-auto px-6 py-8">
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
  );
}
