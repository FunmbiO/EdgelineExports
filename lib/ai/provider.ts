import "server-only";

export interface AiUsage {
  inputTokens: number;
  outputTokens: number;
  webSearches: number;
}

export interface SourceRef {
  url: string;
  title: string;
}

export interface ResearchResult {
  /** Plain-text brief written by the model. */
  text: string;
  /** URLs that actually came back from the provider's search tool (not model-written). */
  sources: SourceRef[];
  usage: AiUsage;
}

export interface JsonResult {
  data: unknown;
  usage: AiUsage;
}

/**
 * Everything the app needs from an AI vendor. Swapping vendors means
 * implementing this interface; callers never import a vendor SDK directly.
 */
export interface AiProvider {
  readonly name: string;
  readonly model: string;
  readonly supportsWebResearch: boolean;
  research(input: { system: string; prompt: string; maxSearches: number; effort?: "low" | "medium" }): Promise<ResearchResult>;
  generateJson(input: {
    system: string;
    prompt: string;
    schema: Record<string, unknown>;
    maxTokens: number;
  }): Promise<JsonResult>;
}

export function emptyUsage(): AiUsage {
  return { inputTokens: 0, outputTokens: 0, webSearches: 0 };
}

export function addUsage(a: AiUsage, b: AiUsage): AiUsage {
  return {
    inputTokens: a.inputTokens + b.inputTokens,
    outputTokens: a.outputTokens + b.outputTokens,
    webSearches: a.webSearches + b.webSearches,
  };
}
