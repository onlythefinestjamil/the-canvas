/** Models named in the product that this build cannot run. The UI disables them and says why. */
export const UNAVAILABLE_MODELS = [
  {
    id: "sadtalker",
    name: "SadTalker",
    reason: "Talking-head video is not in this build. No photo is uploaded and no request is sent.",
  },
  {
    id: "voice-clone",
    name: "Voice clone",
    reason: "Voice cloning is not in this build. Preset voices only. No sample is uploaded.",
  },
] as const;
