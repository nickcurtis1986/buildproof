import type { SupabaseClient } from "@supabase/supabase-js";
import Link from "next/link";
import { categoryLabel, VIDEO_TYPE_LABEL } from "@/lib/config";
import type { Contractor, Lead, Video } from "@/lib/types";
import { thumbUrl } from "@/lib/video";
import DeleteVideoButton from "./DeleteVideoButton";
import LeadCard from "./LeadCard";

/** Midnight on the 1st of this month, Eastern time. */
function monthStart() {
  const ym = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit" }).format(new Date()).slice(0, 7);
  const edt = new Date(`${ym}-01T04:00:00Z`);
  const hour = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "2-digit", hourCycle: "h23" }).format(edt);
  return (hour === "00" ? edt : new Date(`${ym}-01T05:00:00Z`)).toISOString();
}

export default async function Dashboard({ supabase, c }: { supabase: SupabaseClient; c: Contractor }) {
  const [{ data: vids }, { data: leadRows }, { count: monthCount }] = await Promise.all([
    supabase.from("videos").select("*").eq("contractor_id", c.id).order("created_at", { ascending: false }),
    supabase.from("leads").select("id, name, phone, email, service_needed, zip_code, message, status, created_at, videos(title)")
      .eq("contractor_id", c.id).order("created_at", { ascending: false }).limit(100),
    supabase.from("leads").select("id", { count: "exact", head: true }).eq("contractor_id", c.id).neq("status", "spam").gte("created_at", monthStart()),
  ]);
  const videos = (vids ?? []) as (Video & { avg_completion: number })[];
  const leads = (leadRows ?? []) as unknown as Lead[];
  const open = leads.filter((l) => l.status !== "closed" && l.status !== "spam");
  const done = leads.filter((l) => l.status === "closed" || l.status === "spam");
  const sum = (k: "view_count" | "like_count" | "save_count") => videos.reduce((n, v) => n + v[k], 0).toLocaleString("en-US");
  const h2 = "font-display text-xl font-extrabold";

  return (
    <>
      <p className="mt-1 text-sm text-ink-3">{c.business_name}</p>
      {c.status !== "active" && (
        <p role="status" className="mt-4 rounded-2xl border border-red-700/40 bg-red-50 p-4 text-sm font-semibold text-red-800">
          Your page is {c.status === "suspended" ? "suspended" : "waiting for approval"}, so homeowners can&apos;t see it or your videos right now.
        </p>
      )}
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Link href="/account/upload" className="col-span-2 flex min-h-12 items-center justify-center rounded-xl bg-orange font-display font-bold text-ink hover:bg-orange-h">Add a video</Link>
        <Link href="/account/business" className="flex min-h-11 items-center justify-center rounded-xl border-[1.5px] border-rule-mid bg-white text-sm font-semibold">Edit profile</Link>
        <Link href={`/c/${c.slug}`} className="flex min-h-11 items-center justify-center rounded-xl border-[1.5px] border-rule-mid bg-white text-sm font-semibold">View public page</Link>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-rule bg-rule sm:grid-cols-4">
        {[["Leads this month", monthCount ?? 0], ["Video views", sum("view_count")], ["Likes", sum("like_count")], ["Saves", sum("save_count")]].map(([k, v]) => (
          <div key={k} className="flex flex-col-reverse bg-white p-4 text-center">
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-ink-3">{k}</dt>
            <dd className="font-display text-2xl font-extrabold">{v}</dd>
          </div>
        ))}
      </dl>

      <section className="mt-8">
        <h2 className={h2}>Quote requests</h2>
        {open.length ? (
          <ul className="mt-3 space-y-3">{open.map((l) => <LeadCard key={l.id} lead={l} />)}</ul>
        ) : (
          <p className="mt-2 text-sm text-ink-3">{done.length ? "No open requests. Nice work." : "No requests yet. Videos of finished jobs are how homeowners find you, so add one to get started."}</p>
        )}
        {done.length > 0 && (
          <details className="mt-3">
            <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">Closed and spam ({done.length})</summary>
            <ul className="mt-2 space-y-3">{done.map((l) => <LeadCard key={l.id} lead={l} />)}</ul>
          </details>
        )}
        {leads.length === 100 && <p className="mt-3 text-xs text-ink-3">Showing your latest 100 requests.</p>}
      </section>

      <section className="mt-8">
        <h2 className={h2}>Your videos</h2>
        {videos.length ? (
          <ul className="mt-3 space-y-3">
            {videos.map((v) => {
              const thumb = thumbUrl(v.thumbnail_path);
              return (
                <li key={v.id} className="flex gap-3 rounded-2xl border border-rule bg-white p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {thumb ? <img src={thumb} alt="" className="h-28 w-20 shrink-0 rounded-lg bg-sand object-cover" /> : <span className="h-28 w-20 shrink-0 rounded-lg bg-sand" />}
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 font-semibold leading-snug">{v.title}</p>
                    <p className="text-xs text-ink-3">{VIDEO_TYPE_LABEL[v.video_type]} · {categoryLabel(v.category)}</p>
                    {v.status !== "active" && <p className="text-xs font-bold text-red-700">{v.status === "flagged" ? "Hidden while we review it" : v.status === "removed" ? "Removed" : "Processing"}</p>}
                    <p className="mt-1.5 text-sm text-ink-2">{v.view_count} views · {v.like_count} likes · {v.save_count} saves</p>
                    <p className="text-sm text-ink-2">{v.view_count ? `${Math.round(v.avg_completion)}% watched to the end` : "No views yet"}</p>
                    <DeleteVideoButton id={v.id} title={v.title} />
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-ink-3">No videos yet. Add your first one to appear in the feed.</p>
        )}
      </section>
    </>
  );
}
