import "server-only";
import { getAiConfig } from "@/lib/ai/config";
import { AnthropicProvider } from "@/lib/ai/anthropic";
import { AiError } from "@/lib/ai/errors";
import type { AiProvider } from "@/lib/ai/provider";

/** "quick" uses the cheap model; "default" the main one. */
export function getAiProvider(kind: "quick" | "default" = "default"): AiProvider {
  const config = getAiConfig();
  if (!config) {
    throw new AiError(
      "not_configured",
      "AI isn't configured on this site yet. Add ANTHROPIC_API_KEY to enable it — manual entry still works.",
    );
  }
  return new AnthropicProvider(kind === "quick" ? { ...config, model: config.quickModel } : config);
}
