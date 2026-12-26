import { beforeEach, describe, expect, it, vi } from "vitest";
import { agent, tools as agentTools } from "../../agent/config.mjs";
import { MESSAGES } from "./messages";
import { SPOTS } from "./vehicle-parts";
import type { Part } from "./parts";
import type { TriageReply } from "./triage-reply";
import { createCall, type CallHandlers } from "./voice-call";

const reply = (over: Partial<TriageReply> = {}): TriageReply => ({
  ticket_id: "t1",
  route: "support_queue",
  parts: ["phone_mount"],
  category: "app_bug",
  urgency: "low",
  safety_terms: [],
  summary: "s",
  ...over,
});

function setup(over: Partial<CallHandlers> = {}) {
  const app = {
    send: vi.fn(async () => reply()),
    sendLast: vi.fn(),
    escalate: vi.fn(async () => ({ ok: true })),
    saveTranscript: vi.fn(async () => ({ ok: true })),
    saveVehicle: vi.fn(async () => ({ ok: true })),
    onReply: vi.fn(),
    onHighlight: vi.fn(),
    onVehicle: vi.fn(),
    onParts: vi.fn(),
    onFailed: vi.fn(),
  };
  return { app, call: createCall({ ...app, ...over }) };
}

beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => {}));

describe("the agent's setup", () => {
  it("has the same tools as the app, and waits for their answers", () => {
    expect(agentTools.map((tool) => tool.name).sort()).toEqual(
      Object.keys(setup().call.tools).sort(),
    );
    expect(agentTools.every((tool) => tool.expects_response)).toBe(true);
  });

  it("speaks both languages and needs a token from our server", () => {
    const { conversation_config, platform_settings } = agent([]);
    const languages = [
      conversation_config.agent.language,
      ...Object.keys(conversation_config.language_presets),
    ];
    expect(languages.sort()).toEqual(Object.keys(MESSAGES).sort());
    expect(platform_settings.auth.enable_auth).toBe(true);
  });
});

describe("triage_issue", () => {
  it("files the report, shows it and tells the agent what to say", async () => {
    const { app, call } = setup();
    const result = JSON.parse(await call.tools.triage_issue({ description: "app freezes" }));
    expect(app.send).toHaveBeenCalledWith("app freezes");
    expect(app.onReply).toHaveBeenCalledWith(reply());
    expect(result).toMatchObject({ ticket_id: "t1", route: "support_queue" });
    expect(result.instructions).toContain("support team");
  });

  it("uses what the rider said if the agent sends no description", async () => {
    const { app, call } = setup();
    call.hear("the brake is soft");
    await call.tools.triage_issue({});
    expect(app.send).toHaveBeenCalledWith("the brake is soft");
  });

  it("never lets the agent claim success when the report was not saved", async () => {
    const { app, call } = setup();
    app.send.mockRejectedValue(new Error("down"));
    call.hear("the brake is soft");
    const result = JSON.parse(await call.tools.triage_issue({ description: "brake" }));
    expect(result.error).toContain("did NOT go through");
    expect(app.onFailed).toHaveBeenCalledWith("the brake is soft");
  });

  it("keeps 'a person is taking over' on screen after a later harmless report", async () => {
    const { app, call } = setup();
    app.send.mockResolvedValueOnce(reply({ route: "escalate" }));
    await call.tools.triage_issue({ description: "brakes failed" });
    await call.tools.triage_issue({ description: "also, dark mode please" });
    expect(app.send).toHaveBeenCalledTimes(2);
    expect(app.onReply).toHaveBeenCalledTimes(1);
  });
});

describe("set_vehicle", () => {
  it("shows the bike and saves it with a report made later", async () => {
    const { app, call } = setup();
    call.tools.set_vehicle({ name: " Adventure 1300 ", year: "2025" });
    expect(app.onVehicle).toHaveBeenCalledWith({ name: "Adventure 1300", year: "2025" });
    expect(app.saveVehicle).not.toHaveBeenCalled();
    await call.tools.triage_issue({ description: "x" });
    expect(app.saveVehicle).toHaveBeenCalledWith("t1", "Adventure 1300, 2025");
  });

  it("adds the bike to a report that was filed first", async () => {
    const { app, call } = setup();
    await call.tools.triage_issue({ description: "brakes failed" });
    call.tools.set_vehicle({ name: "Adventure 1300", year: "unknown" });
    expect(app.saveVehicle).toHaveBeenCalledWith("t1", "Adventure 1300");
  });

  it("never stops a report when the bike is missing or can't be saved", async () => {
    const { app, call } = setup({ saveVehicle: vi.fn(async () => Promise.reject(new Error("down"))) });
    expect(JSON.parse(call.tools.set_vehicle({})).error).toContain("carry on");
    expect(app.onVehicle).not.toHaveBeenCalled();
    call.tools.set_vehicle({ name: "Adventure 1300" });
    const result = JSON.parse(await call.tools.triage_issue({ description: "x" }));
    expect(result.ticket_id).toBe("t1");
    expect(app.onFailed).not.toHaveBeenCalled();
  });
});

describe("find_parts", () => {
  it("offers the agent the same parts as the app", () => {
    const tool = agentTools.find(({ name }) => name === "find_parts")!;
    expect(tool.parameters.properties.part.enum).toEqual([...SPOTS]);
  });

  it("shows the parts for the bike the rider named", () => {
    const { app, call } = setup();
    call.tools.set_vehicle({ name: "BMW R1300GS", year: "2025" });
    const result = JSON.parse(call.tools.find_parts({ part: "axle_front" }));
    expect(result.parts.map((part: { number: string }) => part.number)).toContain("36317107642");
    expect(result.instructions).toContain("another model year");
    expect(app.onParts).toHaveBeenCalledWith(
      expect.objectContaining({ spot: "axle_front" }),
    );
  });

  it("gives only the numbers for the rider's year", () => {
    const { app, call } = setup();
    const ask = () => JSON.parse(call.tools.find_parts({ part: "brake_front" }));
    call.tools.set_vehicle({ name: "Kawasaki Z 900" });
    expect(ask().error).toContain("Ask for it");
    call.tools.set_vehicle({ name: "Kawasaki Z 900", year: "2018" });
    expect(ask().error).toContain("no numbers for this vehicle from 2018");
    expect(app.onParts).not.toHaveBeenCalled();
    call.tools.set_vehicle({ name: "Kawasaki Z 900", year: "2023" });
    expect(ask().parts.map((part: { number: string }) => part.number)).toEqual(["43082-0195", "41080-0710-11I"]);
    expect(ask().instructions).not.toContain("another model year");
  });

  it("asks which version it is when two were sold in that year", () => {
    const { call } = setup();
    call.tools.set_vehicle({ name: "VW Tiguan", year: "2024" });
    const result = JSON.parse(call.tools.find_parts({ part: "brake_front" }));
    expect(result.instructions).toContain("First ask which one");
    expect(result.parts.every((part: { version: unknown }) => part.version)).toBe(true);
  });

  it("says that an electric car has no oil filter instead of sending the rider to a dealer", () => {
    const { app, call } = setup();
    call.tools.set_vehicle({ name: "Skoda Elroq", year: "2025" });
    const { error } = JSON.parse(call.tools.find_parts({ part: "oil_filter" }));
    expect(error).toContain("The Skoda Elroq has no such part");
    expect(error).not.toContain("no numbers");
    expect(app.onParts).not.toHaveBeenCalled();
  });

  it("gives no numbers without a known bike and part", () => {
    const { app, call } = setup();
    expect(JSON.parse(call.tools.find_parts({ part: "headlight" })).error).toContain("which vehicle");
    call.tools.set_vehicle({ name: "BMW R 1300 GS" });
    expect(JSON.parse(call.tools.find_parts({ part: "tyre_rear" })).error).toContain("no numbers");
    call.tools.set_vehicle({ name: "Yamaha MT-09" });
    expect(JSON.parse(call.tools.find_parts({ part: "headlight" })).error).toContain("Never guess");
    expect(JSON.parse(call.tools.find_parts({ part: "wing" })).error).toContain("Unknown part");
    expect(app.onParts).not.toHaveBeenCalled();
  });
});

describe("the assistant", () => {
  it("says in every greeting that it is an AI", () => {
    const { agent: main, language_presets } = agent([]).conversation_config;
    expect(main.first_message).toMatch(/Nico.*\bAI\b/);
    expect(language_presets.de.overrides.agent.first_message).toMatch(/Nico.*\bKI\b/);
  });
});

describe("show_part", () => {
  it("highlights a known part and rejects anything else", () => {
    const { app, call } = setup();
    expect(JSON.parse(call.tools.show_part({ part: "brake_front" }))).toEqual({ ok: true });
    expect(app.onHighlight).toHaveBeenCalledWith(["brake_front"]);
    expect(JSON.parse(call.tools.show_part({ part: "wing" })).error).toContain("Unknown part");
    expect(app.onHighlight).toHaveBeenCalledTimes(1);
  });

  // In the first real call the agent used both tools at once, and triage answered last.
  it("keeps the part the rider named when triage answers later with both", async () => {
    const parts: Part[] = ["brake_front", "brake_rear"];
    const { app, call } = setup({ send: vi.fn(async () => reply({ parts })) });
    const filed = call.tools.triage_issue({ description: "front brake feels soft" });
    call.tools.show_part({ part: "brake_front" });
    await filed;
    expect(app.onReply).toHaveBeenCalledWith(reply({ parts }));
    expect(app.onHighlight).toHaveBeenLastCalledWith(["brake_front"]);
  });

  it("keeps the rider's correction from front to rear when a person takes over", async () => {
    const { app, call } = setup({
      send: vi.fn(async () => reply({ route: "support_queue", parts: ["brake_front"] })),
    });
    await call.tools.triage_issue({ description: "My front brake is soft" });
    call.tools.show_part({ part: "brake_rear" });
    await call.tools.escalate_to_human({ reason: "asked" });
    expect(app.onReply).toHaveBeenCalledTimes(2);
    expect(app.onHighlight.mock.invocationCallOrder.at(-1)).toBeGreaterThan(app.onReply.mock.invocationCallOrder.at(-1)!);
    expect(app.onHighlight).toHaveBeenLastCalledWith(["brake_rear"]);
  });

  it("does not carry a named end over to the next report", async () => {
    const { app, call } = setup({ send: vi.fn(async () => reply({ parts: ["tyre_front"] })) });
    call.tools.show_part({ part: "tyre_rear" });
    await call.tools.triage_issue({ description: "The front tyre is flat too" });
    expect(app.onHighlight).toHaveBeenCalledTimes(1);
  });

  it("does not let a named part hide what triage found", async () => {
    const { app, call } = setup({ send: vi.fn(async () => reply({ parts: ["tyre_front", "tyre_rear"] })) });
    call.tools.show_part({ part: "phone_mount" });
    await call.tools.triage_issue({ description: "my tyre is flat" });
    expect(app.onHighlight).toHaveBeenCalledTimes(1);
  });
});

describe("escalate_to_human", () => {
  it("escalates the real ticket, even if the agent misspells its number", async () => {
    const { app, call } = setup();
    await call.tools.triage_issue({ description: "x" });
    await call.tools.escalate_to_human({ ticket_id: "wrong", reason: "wants a person" });
    expect(app.escalate).toHaveBeenCalledWith("t1");
    expect(app.onReply).toHaveBeenLastCalledWith(reply({ route: "escalate" }));
  });

  it("files a report first if there is none yet", async () => {
    const { app, call } = setup();
    call.hear("give me a person");
    await call.tools.escalate_to_human({ ticket_id: "none", reason: "asked" });
    expect(app.send).toHaveBeenCalledWith("give me a person");
    expect(app.escalate).toHaveBeenCalledWith("t1");
  });

  it("reports a failure as a failure", async () => {
    const { app, call } = setup();
    await call.tools.triage_issue({ description: "x" });
    app.escalate.mockRejectedValue(new Error("down"));
    const result = JSON.parse(await call.tools.escalate_to_human({ reason: "asked" }));
    expect(result.error).toContain("did NOT go through");
    expect(app.onFailed).toHaveBeenCalled();
  });
});

describe("transcript", () => {
  it("is shared once there is a ticket, and again after each sentence", async () => {
    const { app, call } = setup();
    call.hear("What happened?", "agent");
    call.hear("the app freezes");
    expect(app.saveTranscript).not.toHaveBeenCalled();
    await call.tools.triage_issue({ description: "the app freezes" });
    call.hear("Support has your report.", "agent");
    await vi.waitFor(() => expect(app.saveTranscript).toHaveBeenCalledTimes(2));
    const at = expect.stringMatching(/^\d{4}-\d\d-\d\dT.*Z$/);
    expect(app.saveTranscript).toHaveBeenLastCalledWith("t1", [
      { role: "agent", text: "What happened?", at },
      { role: "user", text: "the app freezes", at },
      { role: "agent", text: "Support has your report.", at },
    ]);
  });

  it("never files the agent's own words as the rider's report", async () => {
    const { app, call } = setup();
    call.hear("What happened?", "agent");
    await call.end();
    expect(app.send).not.toHaveBeenCalled();
  });

  it("does not break the call when it can't be saved", async () => {
    const { app, call } = setup();
    app.saveTranscript.mockRejectedValue(new Error("down"));
    call.hear("the app freezes");
    const result = JSON.parse(await call.tools.triage_issue({ description: "x" }));
    expect(result.ticket_id).toBe("t1");
    expect(app.onFailed).not.toHaveBeenCalled();
  });
});

describe("when the page closes during a call", () => {
  it("sends the rider's words if nothing was filed", () => {
    const { app, call } = setup();
    call.hear("the brake");
    call.hear("How can I help?", "agent");
    call.hear("is soft");
    call.leave();
    expect(app.sendLast).toHaveBeenCalledExactlyOnceWith("the brake is soft");
  });

  it("sends nothing if the report is filed, or the rider said nothing", async () => {
    const { app, call } = setup();
    call.leave();
    call.hear("the brake is soft");
    await call.tools.triage_issue({ description: "soft brake" });
    call.leave();
    expect(app.sendLast).not.toHaveBeenCalled();
  });

  it("sends a report that is still on its way again, in the same words", async () => {
    const { app, call } = setup();
    app.send.mockReturnValue(new Promise(() => {}));
    call.hear("my brake is kind of soft");
    void call.tools.triage_issue({ description: "soft brake" });
    call.leave();
    expect(app.sendLast).toHaveBeenCalledExactlyOnceWith("soft brake");
  });

  it("sends the rider's words if the agent's report failed", async () => {
    const { app, call } = setup();
    app.send.mockRejectedValue(new Error("down"));
    call.hear("the brake is soft");
    await call.tools.triage_issue({ description: "brake" });
    call.leave();
    expect(app.sendLast).toHaveBeenCalledExactlyOnceWith("the brake is soft");
  });
});

describe("when the call ends", () => {
  it("files the rider's words if the agent never did", async () => {
    const { app, call } = setup();
    call.hear("my brakes");
    call.hear("don't work");
    await call.end();
    await call.end();
    expect(app.send).toHaveBeenCalledTimes(1);
    expect(app.send).toHaveBeenCalledWith("my brakes don't work");
  });

  it("does not file twice when a report is still on its way", async () => {
    const { app, call } = setup();
    call.hear("my brakes don't work");
    const tool = call.tools.triage_issue({ description: "brakes" });
    await call.end();
    await tool;
    expect(app.send).toHaveBeenCalledTimes(1);
  });

  it("files nothing if the rider said nothing", async () => {
    const { app, call } = setup();
    await call.end();
    expect(app.send).not.toHaveBeenCalled();
  });

  it("hands the words back to the rider if they can't be saved", async () => {
    const { app, call } = setup();
    app.send.mockRejectedValue(new Error("down"));
    call.hear("my brakes don't work");
    await call.end();
    expect(app.onFailed).toHaveBeenCalledWith("my brakes don't work");
  });
});
