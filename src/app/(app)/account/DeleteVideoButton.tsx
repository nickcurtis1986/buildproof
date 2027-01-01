"use client";
import { useState } from "react";
import { deleteVideo } from "./actions";

export default function DeleteVideoButton({ id, title }: { id: string; title: string }) {
  const [step, setStep] = useState<"idle" | "confirm" | "busy">("idle");
  const [error, setError] = useState<string | null>(null);
  async function go() {
    setStep("busy");
    const res = await deleteVideo(id).catch(() => ({ error: "Couldn't reach the server. Please try again." }));
    if ("error" in res) {
      setError(res.error);
      setStep("idle");
    }
  }
  if (step === "idle")
    return (
      <span>
        <button onClick={() => setStep("confirm")} aria-label={`Delete ${title}`} className="min-h-11 text-sm font-semibold text-ink-3 underline">Delete</button>
        {error && <span role="alert" className="ml-2 text-sm font-semibold text-red-700">{error}</span>}
      </span>
    );
  return (
    <span className="flex flex-wrap items-center gap-x-4 text-sm font-semibold">
      <button onClick={go} disabled={step === "busy"} className="min-h-11 text-red-700 underline">{step === "busy" ? "Deleting…" : "Delete for good"}</button>
      {step === "confirm" && <button onClick={() => setStep("idle")} className="min-h-11 underline">Keep it</button>}
    </span>
  );
}
