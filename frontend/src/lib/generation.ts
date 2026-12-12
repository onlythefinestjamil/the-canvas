import { userFacingError } from "./user-error";

export interface GenerationMessage {
  type?: string;
  status?: string;
  message?: string;
  shots?: number;
  duration?: number;
  aspect?: string;
  content_type?: string;
  output_path?: string;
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

/** The engine used to send completion as type "progress" with status "done". Accept both. */
export function applyGenerationMessage(msg: GenerationMessage): AppliedMessage {
  const failed = msg.type === "error" || msg.status === "error";
  if (failed) {
    return { kind: "error", message: userFacingError(msg.message || "Generation failed.") };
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
      progress: {
        status: (msg.status as ProgressPatch["status"]) || "planning",
        message: msg.message || "",
        shot: msg.shots,
        totalShots: msg.shots,
        duration: msg.duration,
        aspect: msg.aspect,
        contentType: msg.content_type,
      },
    };
  }
  return { kind: "ignore" };
}
