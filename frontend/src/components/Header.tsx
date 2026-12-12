"use client";

import { useCanvasStore } from "@/store/canvas";
import { useCallback, useEffect, useState } from "react";
import { fetchCredits } from "@/lib/api";
import { engineLink, type LinkKind } from "@/lib/connection";
import { t } from "@/i18n";
import Link from "next/link";

export function Header() {
  const { credits, setCredits } = useCanvasStore();
  const [kind, setKind] = useState<LinkKind>("ready");

  const checkEngine = useCallback(() => {
    const online = navigator.onLine;
    if (!online) {
      setKind("offline");
      return;
    }
    fetch("/api/health", { cache: "no-store" })
      .then((res) => setKind(engineLink(true, res.status)))
      .catch(() => setKind(engineLink(navigator.onLine, null)));
  }, []);

  useEffect(() => {
    const onChange = () => checkEngine();
    window.addEventListener("online", onChange);
    window.addEventListener("offline", onChange);
    queueMicrotask(onChange);
    fetchCredits()
      .then(setCredits)
      .catch(() => {});
    return () => {
      window.removeEventListener("online", onChange);
      window.removeEventListener("offline", onChange);
    };
  }, [checkEngine, setCredits]);

  const linkText = kind === "offline" ? t("link.offline") : kind === "engine-down" ? t("link.engineDown") : null;

  return (
    <header className="border-b border-border bg-bg2/50 backdrop-blur-md sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
        {/* Logo */}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl gradient-btn flex items-center justify-center text-white font-bold text-lg">
            C
          </div>
          <div>
            <h1 className="font-bold text-lg gradient-text">
              <Link href="/">{t("gate.title")}</Link>
            </h1>
            <p className="text-xs text-muted">{t("header.subtitle")}</p>
          </div>
          <Link href="/privacy" className="text-xs text-muted underline">
            {t("header.privacy")}
          </Link>
          <Link href="/terms" className="text-xs text-muted underline">
            {t("header.terms")}
          </Link>
        </div>

        {/* Status badges */}
        <div className="flex items-center gap-4">
          {/* Backend status */}
          <div className="flex items-center gap-2 text-xs">
            <div
              className={`w-2 h-2 rounded-full ${
                kind === "ready" ? "bg-success shadow-[0_0_8px_#28e5a0]" : "bg-danger"
              }`}
            />
            <span className="text-muted">
              {kind === "ready" ? t("header.engineOnline") : t("header.engineUnreachable")}
            </span>
          </div>

          {/* Credits */}
          {credits && (
            <div className="flex items-center gap-3 text-xs">
              <div className="px-3 py-1.5 rounded-lg bg-card border border-border">
                <span className="text-muted">{t("header.generations")}</span>
                <span className="text-white font-semibold">
                  {credits.totalGenerations}
                </span>
              </div>
              <div className="px-3 py-1.5 rounded-lg bg-card border border-border">
                <span className="text-muted">{t("header.cost")}</span>
                <span className="text-success font-semibold">
                  ${credits.totalCost.toFixed(2)}
                </span>
              </div>
              {credits.apiCount > 0 && (
                <div className="px-3 py-1.5 rounded-lg bg-card border border-border">
                  <span className="text-muted">{t("header.local")}</span>
                  <span className="text-success">
                    {credits.localCount}
                  </span>
                  <span className="text-muted">{t("header.api")}</span>
                  <span className="text-accent2">
                    {credits.apiCount}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      {linkText && (
        <div className="border-t border-border bg-bg px-6 py-2 flex items-center justify-between gap-4" role="status">
          <p className="text-sm text-white">{linkText}</p>
          <button
            type="button"
            onClick={checkEngine}
            className="px-3 py-1.5 rounded-lg border border-border text-xs text-white hover:border-accent"
          >
            {t("header.reconnect")}
          </button>
        </div>
      )}
    </header>
  );
}
