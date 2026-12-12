import { test } from "node:test";
import assert from "node:assert/strict";
import { AnthropicProvider } from "@/lib/ai/anthropic";
import { AiError } from "@/lib/ai/errors";

type Captured = { url: string; body: Record<string, unknown>; headers: Record<string, string> };

function message(overrides: Record<string, unknown>) {
  return {
    id: "msg_test",
    type: "message",
    role: "assistant",
    model: "claude-opus-5-5",
    stop_reason: "end_turn",
    stop_sequence: null,
    usage: { input_tokens: 100, output_tokens: 50, server_tool_use: { web_search_requests: 1, web_fetch_requests: 0 } },
    content: [],
    ...overrides,
  };
}

function fakeFetch(responses: unknown[], captured: Captured[]): typeof fetch {
  let i = 0;
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const headers: Record<string, string> = {};
    new Headers(init?.headers).forEach((value, key) => (headers[key] = value));
    captured.push({ url: String(input), body: JSON.parse(String(init?.body ?? "{}")), headers });
    const body = responses[Math.min(i++, responses.length - 1)];
    return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
}

const config = {
  provider: "anthropic" as const,
  model: "claude-opus-5-5",
  quickModel: "claude-haiku-5-5",
  apiKey: "test-key",
  webResearch: true,
};

test("research continues paused turns and only trusts tool-returned URLs", async () => {
  const captured: Captured[] = [];
  const provider = new AnthropicProvider(config, {
    fetch: fakeFetch(
      [
        message({
          stop_reason: "pause_turn",
          content: [
            { type: "server_tool_use", id: "srv_1", name: "web_search", input: { query: "911 GT3 RS specs" }, caller: { type: "direct" } },
            {
              type: "web_search_tool_result",
              tool_use_id: "srv_1",
              caller: { type: "direct" },
              content: [{ type: "web_search_result", url: "https://newsroom.porsche.com/gt3rs", title: "Porsche", encrypted_content: "x", page_age: null }],
            },
          ],
        }),
        message({
          content: [
            {
              type: "text",
              text: "The 911 GT3 RS makes 518 hp. See also https://not-a-search-result.example.com",
              citations: [
                { type: "web_search_result_location", url: "https://www.caranddriver.com/gt3rs", title: "Car and Driver", cited_text: "518 hp", encrypted_index: "e" },
              ],
            },
          ],
        }),
      ],
      captured,
    ),
  });

  const result = await provider.research({ system: "sys", prompt: "2023 Porsche 911 GT3 RS", maxSearches: 5 });

  assert.equal(captured.length, 2, "paused turn is sent back once");
  assert.equal(captured[0].body.model, "claude-opus-5-5");
  assert.deepEqual(captured[0].body.tools, [{ type: "web_search_20260318", name: "web_search", max_uses: 5 }]);
  assert.equal(captured[0].body.fallbacks, "default");
  assert.match(captured[0].headers["anthropic-beta"] ?? "", /server-side-fallback-2026-07-01/);
  assert.equal((captured[1].body.messages as unknown[]).length, 2, "assistant turn appended for continuation");

  assert.deepEqual(
    result.sources.map((s) => s.url).sort(),
    ["https://newsroom.porsche.com/gt3rs", "https://www.caranddriver.com/gt3rs"],
  );
  assert.ok(!result.sources.some((s) => s.url.includes("not-a-search-result")), "URLs in free text are not sources");
  assert.equal(result.usage.webSearches, 2);
});

test("generateJson sends a JSON-schema output format and parses the reply", async () => {
  const captured: Captured[] = [];
  const provider = new AnthropicProvider(config, {
    fetch: fakeFetch([message({ content: [{ type: "text", text: '{"ok":true}' }] })], captured),
  });
  const schema = { type: "object", additionalProperties: false, required: ["ok"], properties: { ok: { type: "boolean" } } };
  const { data } = await provider.generateJson({ system: "s", prompt: "p", schema, maxTokens: 500 });

  assert.deepEqual(data, { ok: true });
  assert.deepEqual((captured[0].body.output_config as { format: unknown }).format, { type: "json_schema", schema });
  assert.equal(captured[0].body.tools, undefined);
});

test("a schema the API calls too complex is retried once as plain JSON", async () => {
  const captured: Captured[] = [];
  const grammarError = {
    type: "error",
    error: { type: "invalid_request_error", message: "The compiled grammar is too large, which would cause performance issues." },
  };
  const replies = [
    { status: 400, body: grammarError },
    { status: 200, body: message({ content: [{ type: "text", text: '```json\n{"ok":true}\n```' }] }) },
  ];
  let i = 0;
  const provider = new AnthropicProvider(config, {
    fetch: (async (input: RequestInfo | URL, init?: RequestInit) => {
      captured.push({ url: String(input), body: JSON.parse(String(init?.body ?? "{}")), headers: {} });
      const reply = replies[Math.min(i++, replies.length - 1)];
      return new Response(JSON.stringify(reply.body), { status: reply.status, headers: { "content-type": "application/json" } });
    }) as typeof fetch,
  });
  const schema = { type: "object", additionalProperties: false, required: ["ok"], properties: { ok: { type: "boolean" } } };
  const { data } = await provider.generateJson({ system: "s", prompt: "p", schema, maxTokens: 500 });

  assert.deepEqual(data, { ok: true });
  assert.equal(captured.length, 2);
  assert.ok((captured[0].body.output_config as { format?: unknown }).format, "first try enforces the schema");
  assert.equal((captured[1].body.output_config as { format?: unknown }).format, undefined, "retry drops the strict format");
  assert.match(String(captured[1].body.system), /single JSON object/);
});

test("other bad requests are not retried and surface as a provider error", async () => {
  let calls = 0;
  const provider = new AnthropicProvider(config, {
    fetch: (async () => {
      calls++;
      return new Response(JSON.stringify({ type: "error", error: { type: "invalid_request_error", message: "bad model" } }), {
        status: 400,
        headers: { "content-type": "application/json" },
      });
    }) as typeof fetch,
  });
  await assert.rejects(
    provider.generateJson({ system: "s", prompt: "p", schema: {}, maxTokens: 10 }),
    (err: unknown) => err instanceof AiError && err.code === "provider_unavailable",
  );
  assert.equal(calls, 1);
});

test("refusals and truncation surface as typed errors", async () => {
  const refused = new AnthropicProvider(config, {
    fetch: fakeFetch([message({ stop_reason: "refusal", content: [] })], []),
  });
  await assert.rejects(
    refused.generateJson({ system: "s", prompt: "p", schema: {}, maxTokens: 10 }),
    (err: unknown) => err instanceof AiError && err.code === "refused",
  );

  const truncated = new AnthropicProvider(config, {
    fetch: fakeFetch([message({ stop_reason: "max_tokens", content: [{ type: "text", text: '{"ok":' }] })], []),
  });
  await assert.rejects(
    truncated.generateJson({ system: "s", prompt: "p", schema: {}, maxTokens: 10 }),
    (err: unknown) => err instanceof AiError && err.code === "invalid_response",
  );
});

test("models without refusal fallbacks don't get the beta parameters", async () => {
  const captured: Captured[] = [];
  const provider = new AnthropicProvider({ ...config, model: "claude-haiku-5-5" }, {
    fetch: fakeFetch([message({ content: [{ type: "text", text: "{}" }] })], captured),
  });
  await provider.generateJson({ system: "s", prompt: "p", schema: {}, maxTokens: 10 });
  assert.equal(captured[0].body.fallbacks, undefined);
});
