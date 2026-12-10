import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import type { AiConfig } from "@/lib/ai/config";
import { AiError } from "@/lib/ai/errors";
import {
  addUsage,
  emptyUsage,
  type AiProvider,
  type AiUsage,
  type JsonResult,
  type ResearchResult,
  type SourceRef,
} from "@/lib/ai/provider";

type BetaMessage = Anthropic.Beta.Messages.BetaMessage;
type BetaMessageParam = Anthropic.Beta.Messages.BetaMessageParam;

const RESEARCH_TIMEOUT_MS = 75_000;
const JSON_TIMEOUT_MS = 45_000;
const MAX_PAUSE_CONTINUATIONS = 3;

// Models that accept server-side refusal fallbacks (`fallbacks: "default"`).
const FALLBACK_CAPABLE_MODELS = new Set([
  "claude-opus-5-5",
  "claude-opus-5",
  "claude-sonnet-5-5",
  "claude-fable-5-1",
  "claude-fable-5-2",
]);
const FALLBACK_BETA = "server-side-fallback-2026-07-01";

function usageOf(message: BetaMessage): AiUsage {
  return {
    inputTokens:
      (message.usage.input_tokens ?? 0) +
      (message.usage.cache_creation_input_tokens ?? 0) +
      (message.usage.cache_read_input_tokens ?? 0),
    outputTokens: message.usage.output_tokens ?? 0,
    webSearches: message.usage.server_tool_use?.web_search_requests ?? 0,
  };
}

function toAiError(err: unknown): AiError {
  if (err instanceof AiError) return err;
  if (err instanceof Anthropic.APIConnectionTimeoutError) {
    return new AiError("timeout", "The AI provider took too long to respond. Please try again.");
  }
  if (err instanceof Anthropic.RateLimitError) {
    return new AiError("rate_limited", "The AI provider is rate limiting requests. Wait a minute and try again.");
  }
  if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
    return new AiError("not_configured", "The AI API key was rejected. Check ANTHROPIC_API_KEY.");
  }
  if (err instanceof Anthropic.BadRequestError) {
    console.error("Anthropic rejected the request:", err.message);
    return new AiError("provider_unavailable", "The AI provider rejected the request configuration.");
  }
  if (err instanceof Anthropic.APIConnectionError || err instanceof Anthropic.InternalServerError) {
    return new AiError("provider_unavailable", "The AI provider is unavailable right now. Please try again shortly.");
  }
  if (err instanceof Anthropic.APIError) {
    console.error("Anthropic API error:", err.status, err.message);
    return new AiError("provider_unavailable", "The AI provider returned an error. Please try again.");
  }
  console.error("Unexpected AI error:", err);
  return new AiError("unknown", "Something went wrong while contacting the AI provider.");
}

function assertUsable(message: BetaMessage): void {
  if (message.stop_reason === "refusal") {
    throw new AiError("refused", "The AI declined this request. Fill in the details manually.");
  }
  if (message.stop_reason === "max_tokens") {
    throw new AiError("invalid_response", "The AI response was cut off. Please try again.");
  }
}

/** A 400 saying the schema is too complex for the API's grammar compiler. */
function isGrammarTooLarge(err: unknown): boolean {
  return err instanceof Anthropic.BadRequestError && /grammar/i.test(err.message);
}

/** Models sometimes wrap JSON in a ```json fence when not held to a grammar. */
function stripCodeFence(text: string): string {
  const match = text.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1] : text;
}

function collectText(message: BetaMessage): string {
  return message.content
    .filter((block): block is Anthropic.Beta.Messages.BetaTextBlock => block.type === "text")
    .map((block) => block.text)
    .join("")
    .trim();
}

/** URLs returned by the search tool itself or cited by the API — never free-form model text. */
function collectSources(messages: BetaMessage[]): SourceRef[] {
  const byUrl = new Map<string, SourceRef>();
  const add = (url: string, title: string | null | undefined) => {
    if (!/^https?:\/\//i.test(url) || byUrl.has(url)) return;
    byUrl.set(url, { url, title: (title ?? "").slice(0, 200) || new URL(url).hostname });
  };

  for (const message of messages) {
    for (const block of message.content) {
      if (block.type === "web_search_tool_result" && Array.isArray(block.content)) {
        for (const result of block.content) add(result.url, result.title);
      }
      if (block.type === "text" && block.citations) {
        for (const citation of block.citations) {
          if (citation.type === "web_search_result_location") add(citation.url, citation.title);
        }
      }
    }
  }
  return Array.from(byUrl.values());
}

export class AnthropicProvider implements AiProvider {
  readonly name = "anthropic";
  readonly model: string;
  readonly supportsWebResearch: boolean;
  private readonly client: Anthropic;

  constructor(config: AiConfig, options: { fetch?: typeof fetch } = {}) {
    this.model = config.model;
    this.supportsWebResearch = config.webResearch;
    this.client = new Anthropic({ apiKey: config.apiKey, maxRetries: 1, fetch: options.fetch });
  }

  private fallbackParams() {
    return FALLBACK_CAPABLE_MODELS.has(this.model)
      ? { betas: [FALLBACK_BETA], fallbacks: "default" as const }
      : {};
  }

  async research({
    system,
    prompt,
    maxSearches,
    effort = "medium",
  }: {
    system: string;
    prompt: string;
    maxSearches: number;
    effort?: "low" | "medium";
  }): Promise<ResearchResult> {
    try {
      const messages: BetaMessageParam[] = [{ role: "user", content: prompt }];
      const responses: BetaMessage[] = [];
      let usage = emptyUsage();

      for (let turn = 0; turn <= MAX_PAUSE_CONTINUATIONS; turn++) {
        const response = await this.client.beta.messages.create(
          {
            model: this.model,
            max_tokens: 8000,
            system,
            messages,
            tools: [{ type: "web_search_20260318", name: "web_search", max_uses: maxSearches }],
            output_config: { effort },
            ...this.fallbackParams(),
          },
          { timeout: RESEARCH_TIMEOUT_MS },
        );
        responses.push(response);
        usage = addUsage(usage, usageOf(response));

        // Long server-tool turns can pause; send the turn back to continue it.
        if (response.stop_reason === "pause_turn") {
          messages.push({ role: "assistant", content: response.content });
          continue;
        }
        assertUsable(response);
        break;
      }

      const text = collectText(responses[responses.length - 1]);
      if (!text) throw new AiError("invalid_response", "The AI research step returned no findings.");
      return { text, sources: collectSources(responses), usage };
    } catch (err) {
      throw toAiError(err);
    }
  }

  private createJson({
    system,
    prompt,
    maxTokens,
    schema,
  }: {
    system: string;
    prompt: string;
    maxTokens: number;
    /** Present: the API enforces it as a grammar. Absent: free-form text. */
    schema?: Record<string, unknown>;
  }) {
    return this.client.beta.messages.create(
      {
        model: this.model,
        max_tokens: maxTokens,
        system,
        messages: [{ role: "user", content: prompt }],
        output_config: schema ? { effort: "low", format: { type: "json_schema", schema } } : { effort: "low" },
        ...this.fallbackParams(),
      },
      { timeout: JSON_TIMEOUT_MS },
    );
  }

  async generateJson({
    system,
    prompt,
    schema,
    maxTokens,
  }: {
    system: string;
    prompt: string;
    schema: Record<string, unknown>;
    maxTokens: number;
  }): Promise<JsonResult> {
    try {
      let response: BetaMessage;
      try {
        response = await this.createJson({ system, prompt, maxTokens, schema });
      } catch (err) {
        if (!isGrammarTooLarge(err)) throw err;
        // The API refused to compile the schema into a grammar. Ask for the
        // same JSON as plain text instead; the caller validates it either way.
        console.error("Structured output schema was rejected; retrying without a strict format:", (err as Error).message);
        response = await this.createJson({
          system: `${system}\n\nReply with a single JSON object and nothing else (no code fences, no commentary) that matches this JSON schema:\n${JSON.stringify(schema)}`,
          prompt,
          maxTokens,
        });
      }
      assertUsable(response);

      try {
        return { data: JSON.parse(stripCodeFence(collectText(response))), usage: usageOf(response) };
      } catch {
        throw new AiError("invalid_response", "The AI returned malformed data. Please try again.");
      }
    } catch (err) {
      throw toAiError(err);
    }
  }
}
