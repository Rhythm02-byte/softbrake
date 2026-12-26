// The voice agent's setup, kept in the repo so it can be reviewed and rebuilt.
// scripts/setup_agent.mjs sends it to ElevenLabs. Tool names and parameters must match
// src/lib/voice-call.ts; voice-call.test.ts checks that.
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const parts = Object.keys(JSON.parse(read("../src/lib/parts.json")).labels);

const spareParts = [
  "headlight", "brake_front", "tyre_front", "axle_front", "oil_filter", "chain", "brake_rear", "tyre_rear", "axle_rear",
];

const clientTool = (name, description, properties) => ({
  type: "client",
  name,
  description,
  // Blocking: the agent waits for the app's answer instead of assuming success.
  expects_response: true,
  // Longer than the app's own 20 s limit, so the app's fail-safe answer gets through.
  response_timeout_secs: 25,
  parameters: { type: "object", required: Object.keys(properties), properties },
});

export const tools = [
  {
    ...clientTool(
      "triage_issue",
      "Files the rider's problem as a support report and says what happens next. Call it as soon as the rider has described a problem.",
      {
        description: {
          type: "string",
          description: "The problem in the rider's own words and language, with every detail they gave.",
        },
      },
    ),
    pre_tool_speech: "force", // sorting takes a few seconds, so say a holding line first
  },
  clientTool(
    "set_vehicle",
    "Notes which motorcycle or car the caller has. Call it as soon as they have named it, and again if they correct it.",
    {
      name: { type: "string", description: "Make and model in their usual spelling, with digits, for example 'Kawasaki Z 900'. Only what the rider said: never add or guess a part of the name." },
      year: { type: "string", description: "The model year with four digits, or 'unknown'." },
    },
  ),
  clientTool(
    "show_part",
    "Highlights one part on the 3D model in the app. Use it only when the rider named that exact part.",
    { part: { type: "string", description: "The part to highlight.", enum: parts } },
  ),
  clientTool(
    "find_parts",
    "Looks up which original parts fit the rider's motorcycle or car and shows their numbers on the screen. Call set_vehicle first. Use it when the rider asks which part, model or number they need.",
    {
      part: {
        type: "string",
        description: "The part. Brake covers pads and discs; axle covers its bolts and nuts.",
        enum: spareParts,
      },
    },
  ),
  clientTool(
    "escalate_to_human",
    "Hands the rider's report to a person. Use it whenever the rider asks for a person.",
    {
      ticket_id: {
        type: "string",
        description: "The ticket_id from triage_issue, or 'none' if no report was filed yet.",
      },
      reason: { type: "string", description: "Why a person is needed, in the rider's own words." },
    },
  ),
];

const systemTool = (name, params = {}) => ({
  type: "system",
  name,
  description: "", // empty: ElevenLabs' default description
  params: { system_tool_type: name, ...params },
});

export const agent = (toolIds) => ({
  name: "Rider Voice Support",
  conversation_config: {
    agent: {
      language: "en",
      first_message: "Hi, I'm Nico, your AI assistant, and I'm here to help with your bike. Which bike do you ride, what year is it, and what's wrong?",
      prompt: {
        prompt: read("./prompt.md"),
        tool_ids: toolIds,
        built_in_tools: {
          end_call: systemTool("end_call"),
          language_detection: systemTool("language_detection"),
        },
      },
    },
    language_presets: {
      de: {
        overrides: {
          agent: {
            language: "de",
            first_message: "Hi, ich bin Nico, deine KI-Assistenz, und ich helfe dir mit deinem Motorrad. Was fährst du, welches Baujahr, und was ist los?",
          },
        },
      },
    },
    // The free plan has about 15 minutes a month, so calls are short and few.
    conversation: { max_duration_seconds: 180 },
    turn: { turn_timeout: 10, silence_end_call_timeout: 30 },
  },
  platform_settings: {
    // Calls need a token from our server, so nobody else can use up the minutes.
    auth: { enable_auth: true },
    call_limits: { agent_concurrency_limit: 1, daily_limit: 20, bursting_enabled: false },
    // No audio is kept. Transcripts stay for a week to check test calls.
    privacy: { record_voice: false, retention_days: 7 },
    // Lets the app open the call in the language chosen on screen.
    overrides: { conversation_config_override: { agent: { language: true } } },
  },
});
