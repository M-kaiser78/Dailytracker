import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("invokeLLM token limits", () => {
  it("maps maxCompletionTokens to max_completion_tokens while preserving maxTokens", async () => {
    vi.stubEnv("BUILT_IN_FORGE_API_KEY", "test-key-not-used");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          id: "test",
          created: 0,
          model: "test",
          choices: [],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { invokeLLM } = await import("../server/_core/llm");

    await invokeLLM({
      model: "unit-test",
      messages: [{ role: "user", content: "test" }],
      maxTokens: 123,
      maxCompletionTokens: 256,
    });

    const request = JSON.parse(fetchMock.mock.calls[0]![1]!.body as string);
    expect(request).toMatchObject({ max_tokens: 123, max_completion_tokens: 256 });
  });

  it("supports snake-case aliases, with aliases taking precedence", async () => {
    vi.stubEnv("BUILT_IN_FORGE_API_KEY", "test-key-not-used");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: "test", created: 0, model: "test", choices: [] }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { invokeLLM } = await import("../server/_core/llm");

    await invokeLLM({
      messages: [{ role: "user", content: "test" }],
      maxTokens: 100,
      max_tokens: 101,
      maxCompletionTokens: 200,
      max_completion_tokens: 201,
    });

    const request = JSON.parse(fetchMock.mock.calls[0]![1]!.body as string);
    expect(request).toMatchObject({ max_tokens: 101, max_completion_tokens: 201 });
  });

  it("sends one request when automatic retries are disabled", async () => {
    vi.stubEnv("BUILT_IN_FORGE_API_KEY", "test-key-not-used");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response("temporarily unavailable", { status: 503, statusText: "Unavailable" }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { invokeLLM } = await import("../server/_core/llm");

    await expect(
      invokeLLM({
        messages: [{ role: "user", content: "test" }],
        maxRetries: 0,
      }),
    ).rejects.toThrow("LLM invoke failed: 503");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
