import test from "node:test";
import assert from "node:assert/strict";

const { messageForCode, textForEngineError } = await import("../../frontend/src/lib/engine-codes.ts");

test("engine failures show our sentence for a code, never the message", () => {
  assert.equal(messageForCode("need_description"), "Describe what you want to create.");
  assert.equal(messageForCode("Traceback (most recent call last)"), "Generation failed. Try again.");
  const text = textForEngineError({
    code: "generation_failed",
    message: "RuntimeError: prompt secret scene at generate (/app/web_ui.py:1:1)",
  });
  assert.equal(text, "Generation failed. Try again.");
  assert.equal(text.includes("secret scene"), false);
  assert.equal(text.includes("web_ui"), false);
});
