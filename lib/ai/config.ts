import "server-only";

export type AiProviderName = "anthropic";

export interface AiConfig {
  provider: AiProviderName;
  model: string;
  apiKey: string;
  webResearch: boolean;
}

export const DEFAULT_ANTHROPIC_MODEL = "claude-opus-5-5";

/** Null when AI isn't configured; every AI feature then degrades to manual entry. */
export function getAiConfig(): AiConfig | null {
  const provider = (process.env.AI_PROVIDER?.trim().toLowerCase() || "anthropic") as AiProviderName;
  if (provider !== "anthropic") {
    console.error(`Unsupported AI_PROVIDER "${provider}"; AI features are disabled.`);
    return null;
  }

  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) return null;

  return {
    provider,
    model: process.env.AI_MODEL?.trim() || DEFAULT_ANTHROPIC_MODEL,
    apiKey,
    webResearch: process.env.AI_WEB_RESEARCH?.trim().toLowerCase() !== "false",
  };
}

export function isAiConfigured(): boolean {
  return getAiConfig() !== null;
}
