// Gets a short-lived token for one voice call, so the API key never leaves the server.
export async function POST() {
  const key = process.env.ELEVENLABS_API_KEY;
  const agentId = process.env.ELEVENLABS_AGENT_ID;
  if (!key || !agentId) {
    return Response.json({ error: "voice is not set up" }, { status: 503 });
  }
  try {
    const url = new URL("https://api.elevenlabs.io/v1/convai/conversation/token");
    url.searchParams.set("agent_id", agentId);
    const response = await fetch(url, {
      headers: { "xi-api-key": key },
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      throw new Error(`ElevenLabs answered ${response.status}: ${await response.text()}`);
    }
    const { token } = (await response.json()) as { token?: unknown };
    if (typeof token !== "string") throw new Error("ElevenLabs sent no token");
    return Response.json({ token }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Could not start a voice call:", error);
    return Response.json({ error: "voice is not available" }, { status: 502 });
  }
}
