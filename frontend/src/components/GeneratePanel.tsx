"use client";

import { useCanvasStore } from "@/store/canvas";
import { UNAVAILABLE_MODELS } from "@/lib/unavailable-models";
import { ConsentGate } from "@/components/ConsentGate";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

const PRESETS = [
  { label: t("create.preset.ad"), text: "30-second ad for a streetwear clothing brand. Model wearing the latest drop, urban backdrop, cinematic lighting." },
  { label: t("create.preset.music"), text: "60-second music video for a hip hop track. High energy, neon visuals, beat-synced cuts." },
  { label: t("create.preset.anime"), text: "2-minute anime episode about a young warrior discovering their powers. Cel-shaded, dramatic angles." },
  { label: t("create.preset.game"), text: "60-second video game trailer cinematic. Epic orchestral score, gameplay footage mixed with cinematics." },
  { label: t("create.preset.animation"), text: "45-second animated short film about a robot learning to paint. Colorful, whimsical, 2D animation style." },
  { label: t("create.preset.tiktok"), text: "15-second vertical TikTok product showcase. Fast cuts, trending style, vertical format." },
  { label: t("create.preset.realEstate"), text: "60-second luxury real estate property tour. Smooth camera movements, golden hour lighting." },
  { label: t("create.preset.food"), text: "30-second food ad for a restaurant. Close-up shots, steam, appetizing colors." },
];

const QUALITIES = [
  { value: "high", label: t("create.qualityHigh"), desc: t("create.qualityHighDesc") },
  { value: "fast", label: t("create.qualityFast"), desc: t("create.qualityFastDesc") },
] as const;

const CAPTION_STYLES = [
  { value: "none", label: t("create.captionsNone") },
  { value: "bold", label: t("create.captionsBold") },
  { value: "hud", label: t("create.captionsHud") },
  { value: "clean", label: t("create.captionsClean") },
] as const;

export function GeneratePanel({ onGenerate }: { onGenerate: () => void }) {
  const {
    description,
    setDescription,
    quality,
    setQuality,
    voiceover,
    setVoiceover,
    captions,
    setCaptions,
    voice,
    setVoice,
    isGenerating,
  } = useCanvasStore();

  return (
    <div className="glass rounded-2xl p-6 glow-accent">
      <h2 className="text-sm font-semibold text-muted uppercase tracking-wider mb-4">
        {t("create.heading")}
      </h2>

      {/* Presets */}
      <div className="flex flex-wrap gap-2 mb-5">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => setDescription(p.text)}
            className="px-3 py-1.5 rounded-full text-xs border border-border bg-bg hover:border-accent hover:text-white text-muted transition-all"
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Description */}
      <div className="mb-5">
        <label className="block text-sm text-muted mb-2" htmlFor="studio-prompt">
          {t("create.promptLabel")}
        </label>
        <textarea
          id="studio-prompt"
          data-testid="prompt"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={t("create.placeholder")}
          className="w-full bg-bg border border-border rounded-xl p-4 text-sm text-white placeholder:text-muted/50 resize-y min-h-[120px] focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition-all"
        />
      </div>

      {/* Quality */}
      <div className="mb-5">
        <label className="block text-sm text-muted mb-2">{t("create.quality")}</label>
        <div className="grid grid-cols-2 gap-2">
          {QUALITIES.map((q) => (
            <button
              key={q.value}
              type="button"
              aria-pressed={quality === q.value}
              onClick={() => setQuality(q.value)}
              className={cn(
                "p-3 rounded-xl border text-left transition-all",
                quality === q.value
                  ? "border-accent bg-accent/10"
                  : "border-border bg-bg hover:border-accent/50"
              )}
            >
              <div className="text-sm font-medium text-white">{q.label}</div>
              <div className="text-xs text-muted mt-0.5">{q.desc}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Voiceover toggle */}
      <div className="mb-5">
        <label className="block text-sm text-muted mb-2">{t("create.voiceover")}</label>
        <div className="flex gap-2">
          <button
            type="button"
            aria-pressed={voiceover}
            onClick={() => setVoiceover(true)}
            className={cn(
              "flex-1 py-2.5 rounded-xl border text-sm transition-all",
              voiceover
                ? "border-accent bg-accent/10 text-white"
                : "border-border bg-bg text-muted hover:border-accent/50"
            )}
          >
            {t("create.on")}
          </button>
          <button
            type="button"
            aria-pressed={!voiceover}
            onClick={() => setVoiceover(false)}
            className={cn(
              "flex-1 py-2.5 rounded-xl border text-sm transition-all",
              !voiceover
                ? "border-accent bg-accent/10 text-white"
                : "border-border bg-bg text-muted hover:border-accent/50"
            )}
          >
            {t("create.off")}
          </button>
        </div>
      </div>

      {/* Voice selector (only if voiceover on) */}
      {voiceover && (
        <div className="mb-5">
          <label className="block text-sm text-muted mb-2" htmlFor="studio-voice">{t("create.voice")}</label>
          <select
            id="studio-voice"
            value={voice}
            onChange={(e) => setVoice(e.target.value)}
            className="w-full bg-bg border border-border rounded-xl p-2.5 text-sm text-white focus:outline-none focus:border-accent"
          >
            <option value="af_heart">{t("voice.heart")}</option>
            <option value="af_bella">{t("voice.bella")}</option>
            <option value="af_sky">{t("voice.sky")}</option>
            <option value="am_adam">{t("voice.adam")}</option>
            <option value="am_michael">{t("voice.michael")}</option>
          </select>
        </div>
      )}

      {/* Captions */}
      <div className="mb-6">
        <label className="block text-sm text-muted mb-2">{t("create.captions")}</label>
        <div className="grid grid-cols-4 gap-2">
          {CAPTION_STYLES.map((c) => (
            <button
              key={c.value}
              type="button"
              aria-pressed={captions === c.value}
              onClick={() => setCaptions(c.value)}
              className={cn(
                "py-2 rounded-xl border text-sm transition-all",
                captions === c.value
                  ? "border-accent bg-accent/10 text-white"
                  : "border-border bg-bg text-muted hover:border-accent/50"
              )}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <ConsentGate />

      <div className="mb-6">
        <p className="block text-sm text-muted mb-2" id="unavailable-label">
          {t("create.unavailable")}
        </p>
        <ul className="space-y-2" aria-labelledby="unavailable-label">
          {UNAVAILABLE_MODELS.map((model) => (
            <li key={model.id} className="rounded-xl border border-border bg-bg p-3 opacity-70">
              <button
                type="button"
                disabled
                aria-describedby={`${model.id}-reason`}
                className="text-sm font-medium text-white disabled:cursor-not-allowed"
              >
                {model.name}
              </button>
              <p id={`${model.id}-reason`} className="text-xs text-muted mt-1">
                {model.reason}
              </p>
            </li>
          ))}
        </ul>
      </div>

      {/* Generate button */}
      <button
        type="button"
        data-testid="generate"
        onClick={onGenerate}
        disabled={isGenerating || !description.trim()}
        aria-busy={isGenerating}
        className={cn(
          "w-full py-4 rounded-xl font-bold text-base transition-all",
          isGenerating || !description.trim()
            ? "opacity-40 cursor-not-allowed gradient-btn text-white"
            : "gradient-btn text-white hover:opacity-90 active:scale-[0.98]"
        )}
      >
        {isGenerating ? t("create.generating") : t("create.generate")}
      </button>
    </div>
  );
}
