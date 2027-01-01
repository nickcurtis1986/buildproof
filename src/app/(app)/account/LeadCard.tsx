"use client";
import { useState } from "react";
import type { Lead, LeadStatus } from "@/lib/types";
import { updateLeadStatus } from "./actions";

const LABEL: Record<LeadStatus, string> = { new: "New", viewed: "Viewed", responded: "Responded", closed: "Closed", spam: "Spam" };

export default function LeadCard({ lead }: { lead: Lead }) {
  const [status, setStatus] = useState(lead.status);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function change(next: LeadStatus) {
    const before = status;
    setStatus(next);
    setBusy(true);
    setError(null);
    const res = await updateLeadStatus(lead.id, next).catch(() => ({ error: "Couldn't reach the server. Please try again." }));
    setBusy(false);
    if ("error" in res) {
      setStatus(before);
      setError(res.error);
    }
  }

  const when = new Date(lead.created_at).toLocaleString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const action = "flex min-h-11 flex-1 items-center justify-center rounded-xl border-[1.5px] border-rule-mid text-sm font-bold hover:border-ink";
  return (
    <li className={`rounded-2xl border bg-white p-4 ${status === "new" ? "border-orange" : "border-rule"}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="break-words font-display text-lg font-bold">{lead.name}</p>
          <p className="text-xs text-ink-3">{[when, lead.zip_code && `ZIP ${lead.zip_code}`, lead.service_needed].filter(Boolean).join(" · ")}</p>
        </div>
        <label>
          <span className="sr-only">Status of the request from {lead.name}</span>
          <select value={status} disabled={busy} onChange={(e) => change(e.target.value as LeadStatus)} className="min-h-11 rounded-xl border-[1.5px] border-rule-mid bg-canvas px-2 text-sm font-semibold">
            {Object.entries(LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
      </div>
      {lead.message && <p className="mt-3 whitespace-pre-line break-words text-sm text-ink-2">{lead.message}</p>}
      {lead.videos && <p className="mt-2 text-xs text-ink-3">Came from your video “{lead.videos.title}”</p>}
      <div className="mt-3 flex gap-2">
        {lead.phone && <a href={`tel:${lead.phone.replace(/[^\d+]/g, "")}`} className={action}>Call {lead.phone}</a>}
        {lead.email && <a href={`mailto:${encodeURIComponent(lead.email)}`} className={action}>Email</a>}
      </div>
      {error && <p role="alert" className="mt-2 text-sm font-semibold text-red-700">{error}</p>}
    </li>
  );
}
