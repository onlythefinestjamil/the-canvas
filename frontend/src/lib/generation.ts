import { textForEngineError } from "./engine-codes";

export interface GenerationMessage {
  type?: string;
  status?: string;
  message?: string;
  shots?: number;
  duration?: number;
  aspect?: string;
  content_type?: string;
  output_path?: string;
  code?: string;
}

export interface ProgressPatch {
  status: "idle" | "planning" | "generating" | "done" | "error";
  message?: string;
  shot?: number;
  totalShots?: number;
  duration?: number;
  aspect?: string;
  contentType?: string;
  error?: string;
}

export type AppliedMessage =
  | { kind: "progress"; progress: ProgressPatch }
  | { kind: "done"; outputPath: string | null }
  | { kind: "error"; message: string }
  | { kind: "ignore" };

function progressPatch(msg: GenerationMessage): ProgressPatch {
  const progress: ProgressPatch = {
    status: (msg.status as ProgressPatch["status"]) || "planning",
    message: msg.message || "",
  };
  if (msg.shots !== undefined) {
    progress.shot = msg.shots;
    progress.totalShots = msg.shots;
  }
  if (msg.duration !== undefined) progress.duration = msg.duration;
  if (msg.aspect !== undefined) progress.aspect = msg.aspect;
  if (msg.content_type !== undefined) progress.contentType = msg.content_type;
  return progress;
}

/** The engine used to send completion as type "progress" with status "done". Accept both. */
export function applyGenerationMessage(msg: GenerationMessage): AppliedMessage {
  const failed = msg.type === "error" || msg.status === "error";
  if (failed) {
    return { kind: "error", message: textForEngineError(msg) };
  }
  if (msg.type === "done" || msg.status === "done") {
    return { kind: "done", outputPath: msg.output_path || null };
  }
  if (msg.type === "heartbeat") {
    return { kind: "progress", progress: { status: "generating" } };
  }
  if (msg.type === "progress") {
    return {
      kind: "progress",
      progress: progressPatch(msg),
    };
  }
  return { kind: "ignore" };
}
