"use client";

import { useState } from "react";
import { beginLikenessUse, consentFlagOn } from "@/lib/consent";

export function ConsentGate() {
  const enabled = consentFlagOn(process.env.NEXT_PUBLIC_CANVAS_VOICE_CONSENT);
  const [consented, setConsented] = useState(false);
  const [message, setMessage] = useState("");
  if (!enabled) return null;

  return (
    <fieldset className="mb-6 rounded-xl border border-border p-4">
      <legend className="px-1 text-sm text-muted">Voice and likeness</legend>
      <p className="text-xs text-muted mb-3">
        This build does not clone a voice or a face. Nothing is uploaded.
      </p>
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          className="mt-1"
          checked={consented}
          onChange={(event) => setConsented(event.target.checked)}
        />
        <span>I am this person, or I have their permission to use their voice and likeness.</span>
      </label>
      <button
        type="button"
        className="mt-3 px-3 py-2 rounded-lg border border-border text-sm disabled:opacity-40 disabled:cursor-not-allowed"
        disabled={!consented}
        onClick={() => setMessage(beginLikenessUse(true, consented).reason)}
      >
        Use a voice or likeness
      </button>
      {message ? (
        <p role="status" className="text-sm mt-2">
          {message}
        </p>
      ) : null}
    </fieldset>
  );
}
