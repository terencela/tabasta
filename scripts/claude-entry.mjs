// Bundled into extension/src/vendor/claude.js by scripts/build.mjs.
import Anthropic from "@anthropic-ai/sdk";

export const MODEL = "claude-opus-5-6";

export class AskError extends Error {}

/** Asks for the model's details only. That is free. Returns "ok", "bad", "nomodel" or "unknown". */
export async function checkKey(apiKey) {
  try {
    await new Anthropic({ apiKey, dangerouslyAllowBrowser: true, timeout: 15_000, maxRetries: 1 }).models.retrieve(MODEL);
    return "ok";
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) return "bad";
    if (err instanceof Anthropic.PermissionDeniedError || err instanceof Anthropic.NotFoundError) return "nomodel";
    return "unknown";
  }
}

/** One question to Claude, answered as JSON that follows `schema`. */
export async function askJSON({ apiKey, system, prompt, schema, effort = "medium" }) {
  // The key is the user's own and stays in this browser's extension storage.
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true, timeout: 180_000 });
  let message;
  try {
    message = await client.beta.messages
      .stream({
        model: MODEL,
        max_tokens: 32_000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort, format: { type: "json_schema", schema } },
        system,
        messages: [{ role: "user", content: prompt }],
      })
      .finalMessage();
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) throw new AskError("Claude didn't accept your key. Check it in Settings.");
    if (err instanceof Anthropic.PermissionDeniedError) throw new AskError("Your Claude account can't use this model yet. Check your plan in the Claude Console.");
    if (err instanceof Anthropic.RateLimitError) throw new AskError("Claude is busy with your account. Wait a minute, then try again.");
    if (err instanceof Anthropic.APIConnectionError) throw new AskError("No connection to Claude. Check your internet, then try again.");
    if (err instanceof Anthropic.APIError) throw new AskError(`Claude couldn't answer (${err.status ?? "no status"}). Try again.`);
    throw err;
  }
  if (message.stop_reason !== "end_turn") throw new AskError("Claude stopped before finishing this one. Try again.");
  const text = message.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  try {
    return JSON.parse(text);
  } catch {
    throw new AskError("Claude's answer arrived incomplete. Try again.");
  }
}
