"use client";

import { useCanvasStore } from "@/store/canvas";
import { useEffect, useState } from "react";
import { userFacingError } from "@/lib/user-error";
import { Activity, Cpu, Cloud, DollarSign, TrendingUp } from "lucide-react";

interface HistoryEntry {
  capability: string;
  model: string;
  backend: string;
  cost_usd: number;
  duration_seconds: number;
  timestamp: string;
}

export function CreditDashboard() {
  const { credits, setCredits } = useCanvasStore();
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let cancel = false;
    const load = () => {
      fetch("/api/credits")
        .then(async (res) => {
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            const raw = typeof data?.error === "string" ? data.error : "Could not load generation history.";
            throw new Error(userFacingError(raw));
          }
          return data;
        })
        .then((data) => {
          if (cancel) return;
          setCredits({
            totalGenerations: (data.total_local || 0) + (data.total_api || 0),
            localCount: data.total_local || 0,
            apiCount: data.total_api || 0,
            totalCost: data.total_cost || 0,
          });
          setHistory(Array.isArray(data.entries) ? data.entries : []);
          setPhase("ready");
          setLoadError("");
        })
        .catch((err) => {
          if (cancel) return;
          setPhase("error");
          setLoadError(userFacingError(err instanceof Error ? err.message : "Could not load generation history."));
        });
    };
    load();
    const interval = setInterval(load, 5000);
    return () => {
      cancel = true;
      clearInterval(interval);
    };
  }, [setCredits]);

  const stats = [
    {
      label: "Total Generations",
      value: credits?.totalGenerations ?? 0,
      icon: Activity,
      color: "text-accent",
    },
    {
      label: "Local (Free)",
      value: credits?.localCount ?? 0,
      icon: Cpu,
      color: "text-success",
    },
    {
      label: "API (Paid)",
      value: credits?.apiCount ?? 0,
      icon: Cloud,
      color: "text-accent2",
    },
    {
      label: "Total Cost",
      value: `$${(credits?.totalCost ?? 0).toFixed(2)}`,
      icon: DollarSign,
      color: "text-success",
    },
  ];

  return (
    <div className="glass rounded-2xl p-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-sm font-semibold text-muted uppercase tracking-wider">
          Generation History
        </h2>
        <div className="flex items-center gap-2 text-xs text-muted">
          <TrendingUp className="w-3.5 h-3.5" />
          <span>Auto-refreshing</span>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <div
              key={s.label}
              className="bg-bg rounded-xl p-4 border border-border"
            >
              <div className="flex items-center gap-2 mb-2">
                <Icon className={`w-4 h-4 ${s.color}`} />
                <span className="text-xs text-muted">{s.label}</span>
              </div>
              <div className={`text-2xl font-bold ${s.color}`}>{s.value}</div>
            </div>
          );
        })}
      </div>

      {/* History table */}
      {phase === "loading" && history.length === 0 ? (
        <p className="text-center py-12 text-muted text-sm" role="status">Loading history…</p>
      ) : phase === "error" && history.length === 0 ? (
        <p className="text-center py-12 text-danger text-sm" role="alert">{loadError}</p>
      ) : history.length > 0 ? (
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full text-sm">
            <caption className="sr-only">Recent generations</caption>
            <thead>
              <tr className="text-xs text-muted border-b border-border">
                <th scope="col" className="text-left py-2 px-3">Type</th>
                <th scope="col" className="text-left py-2 px-3">Model</th>
                <th scope="col" className="text-left py-2 px-3">Backend</th>
                <th scope="col" className="text-right py-2 px-3">Cost</th>
                <th scope="col" className="text-right py-2 px-3">Time</th>
              </tr>
            </thead>
            <tbody>
              {history.slice(-20).reverse().map((e, i) => (
                <tr
                  key={i}
                  className="border-b border-border/50 hover:bg-bg/50"
                >
                  <td className="py-2.5 px-3">
                    <span className="text-accent2 capitalize">
                      {e.capability}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-muted">{e.model}</td>
                  <td className="py-2.5 px-3">
                    <span
                      className={`px-2 py-0.5 rounded-md text-xs ${
                        e.backend === "local"
                          ? "bg-success/10 text-success"
                          : "bg-accent2/10 text-accent2"
                      }`}
                    >
                      {e.backend}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-right text-success">
                    ${Number(e.cost_usd || 0).toFixed(2)}
                  </td>
                  <td className="py-2.5 px-3 text-right text-muted">
                    {Number(e.duration_seconds || 0).toFixed(1)}s
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="text-center py-12 text-muted text-sm">
          No generations yet — create something to see history here
        </div>
      )}
    </div>
  );
}
