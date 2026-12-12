const COPY: Record<string, string> = {
  need_description: "Describe what you want to create.",
  description_too_long: "That description is too long. Keep it under 4000 characters.",
  bad_quality: "Choose high or fast quality.",
  bad_voice: "That voice id is not allowed.",
  bad_captions: "Choose a caption style of bold, hud, clean, or none.",
  request_too_large: "That request is too large.",
  invalid_json: "The request was not valid JSON.",
  unauthorized: "Sign in to use the studio.",
  rate_limited: "Too many generation requests. Wait a minute and try again.",
  generation_failed: "Generation failed. Try again.",
  unavailable: "The engine is unavailable.",
  not_found: "That file is not available.",
  content_refused: "That prompt is not allowed. Change it and try again.",
  too_many_jobs: "A generation is already running. Wait for it to finish.",
  duration_too_long: "That video is longer than this install allows.",
  resolution_too_high: "That resolution is larger than this install allows.",
  timed_out: "Generation took too long and was stopped.",
  cancelled: "Generation was cancelled.",
};

/** Sentences we wrote. Engine exception text is never shown. */
export function messageForCode(code: unknown): string {
  const sentence = typeof code === "string" ? COPY[code] : undefined;
  return sentence || "Generation failed. Try again.";
}

export function textForEngineError(msg: { code?: unknown; message?: unknown }): string {
  void msg.message;
  return messageForCode(msg.code);
}
