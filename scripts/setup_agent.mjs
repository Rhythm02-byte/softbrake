// Creates the voice agent in your ElevenLabs account, or updates it if it exists.
//   npm run agent:setup
// Needs ELEVENLABS_API_KEY in .env.local. Saves ELEVENLABS_AGENT_ID there after creating.
import { readFileSync, writeFileSync } from "node:fs";
import { agent, tools } from "../agent/config.mjs";

const ENV_FILE = new URL("../.env.local", import.meta.url);
const key = process.env.ELEVENLABS_API_KEY;
const agentId = process.env.ELEVENLABS_AGENT_ID;

if (!key) {
  console.error("ELEVENLABS_API_KEY is empty. Add it to .env.local first (see .env.example).");
  process.exit(1);
}

async function api(method, path, body) {
  const response = await fetch(`https://api.elevenlabs.io/v1/convai/${path}`, {
    method,
    headers: { "xi-api-key": key, "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(`${method} ${path}: ${response.status} ${await response.text()}`);
  }
  return response.json();
}

try {
  // Match by name, so running this again never leaves duplicates behind.
  const existing = new Map();
  let cursor;
  do {
    const query = new URLSearchParams({ page_size: "100", ...(cursor && { cursor }) });
    const page = await api("GET", `tools?${query}`);
    for (const { id, tool_config } of page.tools) {
      if (tool_config.type === "client") existing.set(tool_config.name, id);
    }
    cursor = page.has_more ? page.next_cursor : null;
  } while (cursor);

  const toolIds = [];
  for (const tool_config of tools) {
    const id = existing.get(tool_config.name);
    const saved = id
      ? await api("PATCH", `tools/${id}`, { tool_config })
      : await api("POST", "tools", { tool_config });
    toolIds.push(saved.id);
    console.log(`${id ? "updated" : "created"} tool ${tool_config.name}`);
  }

  if (agentId) {
    await api("PATCH", `agents/${agentId}`, agent(toolIds));
    console.log(`updated agent ${agentId}`);
  } else {
    const { agent_id } = await api("POST", "agents/create", agent(toolIds));
    const env = readFileSync(ENV_FILE, "utf8");
    const line = `ELEVENLABS_AGENT_ID=${agent_id}`;
    writeFileSync(
      ENV_FILE,
      /^ELEVENLABS_AGENT_ID=.*$/m.test(env)
        ? env.replace(/^ELEVENLABS_AGENT_ID=.*$/m, line)
        : `${env.trimEnd()}\n${line}\n`,
    );
    console.log(`created agent ${agent_id} and saved its ID in .env.local`);
  }
  console.log("Done. Restart `npm run dev` if it is running.");
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
