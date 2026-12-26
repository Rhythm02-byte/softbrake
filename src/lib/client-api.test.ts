import { afterEach, expect, it, vi } from "vitest";
import { sendReport } from "./client-api";

afterEach(() => void vi.unstubAllGlobals());

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

it("sends the same words again with the same id, until an answer arrives", async () => {
  const ids: string[] = [];
  let online = false;
  vi.stubGlobal("fetch", async (_url: string, { body }: { body: string }) => {
    ids.push(JSON.parse(body).id);
    if (!online) throw new Error("offline");
    return Response.json({});
  });
  await expect(sendReport("soft brake")).rejects.toThrow();
  await expect(sendReport("another problem")).rejects.toThrow();
  online = true;
  await sendReport(" soft brake ");
  await sendReport("soft brake"); // a new report, after the first one was answered
  expect(ids[0]).toMatch(UUID);
  expect(ids[2]).toBe(ids[0]);
  expect(new Set(ids).size).toBe(3);
});
