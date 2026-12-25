import { PartsPreview } from "./PartsPreview";

// Development page: check each highlight without going through triage.
export default function BikePage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 p-6">
      <h1 className="text-2xl font-semibold">Vehicle parts preview</h1>
      <PartsPreview />
    </main>
  );
}
