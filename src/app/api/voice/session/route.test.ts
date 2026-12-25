import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

beforeEach(() => {
  vi.stubEnv("ELEVENLABS_API_KEY", "secret-key");
  vi.stubEnv("ELEVENLABS_AGENT_ID", "agent_1");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("POST /api/voice/session", () => {
  it("returns only the token", async () => {
    const fetchMock = vi.fn(async (url: URL, init: RequestInit) => {
      expect(url.searchParams.get("agent_id")).toBe("agent_1");
      expect(init.headers).toEqual({ "xi-api-key": "secret-key" });
      return Response.json({ token: "abc", conversation_id: "c" });
    });
    vi.stubGlobal("fetch", fetchMock);
    const response = await POST();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ token: "abc" });
  });

  it("says voice is not set up when the key or agent is missing", async () => {
    vi.stubEnv("ELEVENLABS_AGENT_ID", "");
    expect((await POST()).status).toBe(503);
  });

  it("does not pass ElevenLabs' error details to the browser", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("quota for secret-key", { status: 401 })));
    const response = await POST();
    expect(response.status).toBe(502);
    expect(await response.text()).not.toContain("secret-key");
  });
});
