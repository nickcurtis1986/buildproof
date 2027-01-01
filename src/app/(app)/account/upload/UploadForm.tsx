"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { orderedCategories, VIDEO_TYPE_LABEL } from "@/lib/config";
import { getBrowserClient } from "@/lib/supabase/client";
import { fieldClass, labelClass } from "@/lib/ui";
import { captureThumbnail, readDuration, THUMB_BUCKET, uploadFile, validateVideoFile, VIDEO_BUCKET } from "@/lib/video";

type Props = { contractorId: string; slug: string; defaultCategory: string; defaultCity: string; defaultZip: string };
type Uploaded = { storage_path: string; thumbnail_path: string | null; duration_seconds: number };

// Customer review videos are left out on purpose: they only come from customers, through review invites.
const TYPES = ["project", "before_after", "walkthrough"] as const;

/** Some phones never produce a frame. Give up after a few seconds and publish without a thumbnail. */
const tryThumbnail = (file: File) =>
  Promise.race([captureThumbnail(file).catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), 8000))]);

export default function UploadForm({ contractorId, slug, defaultCategory, defaultCity, defaultZip }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "checking" | "uploading" | "saving" | "done">("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  // Kept so that a retry after a failed save doesn't upload the same video twice.
  const uploaded = useRef<Uploaded | null>(null);
  const busy = state === "uploading" || state === "saving";

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  useEffect(() => {
    if (!busy) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = ""; // so picking the same file again still works
    if (!f) return;
    setError(null);
    setState("checking");
    const problem = await validateVideoFile(f);
    setState("idle");
    if (problem) return setError(problem);
    uploaded.current = null;
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const supabase = getBrowserClient();
    if (!file || !supabase) return;
    const form = new FormData(e.currentTarget);
    const text = (k: string) => String(form.get(k) ?? "").trim();
    setError(null);
    setProgress(0);
    setState("uploading");
    try {
      if (!uploaded.current) {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) throw new Error("You've been signed out. Sign in again, then retry.");
        const id = crypto.randomUUID();
        const [thumb, seconds] = await Promise.all([tryThumbnail(file), readDuration(file)]);
        const storage_path = `${contractorId}/${id}.${file.type === "video/quicktime" ? "mov" : "mp4"}`;
        await uploadFile({ bucket: VIDEO_BUCKET, path: storage_path, file, accessToken: session.access_token, onProgress: setProgress });
        let thumbnail_path: string | null = null;
        if (thumb) {
          const path = `${contractorId}/${id}.jpg`;
          await uploadFile({ bucket: THUMB_BUCKET, path, file: thumb, accessToken: session.access_token })
            .then(() => { thumbnail_path = path; }, () => {});
        }
        uploaded.current = { storage_path, thumbnail_path, duration_seconds: Math.min(60, Math.round(seconds * 10) / 10) };
      }
      setState("saving");
      const { error: dbError } = await supabase.from("videos").insert({
        ...uploaded.current,
        contractor_id: contractorId,
        title: text("title"),
        description: text("description") || null,
        video_type: text("video_type"),
        category: text("category"),
        city: text("city") || null,
        zip_code: text("zip_code"),
        status: "active",
      });
      if (dbError) {
        console.error("publish failed", dbError.message);
        throw new Error("The video uploaded, but publishing failed. Press Publish to try again.");
      }
      setState("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      setState("idle");
    }
  }

  function another() {
    uploaded.current = null;
    setFile(null);
    setPreview(null);
    setProgress(0);
    setState("idle");
  }

  if (state === "done") {
    return (
      <div role="status" className="mt-8 rounded-2xl border border-rule bg-white p-6 text-center">
        <p className="font-display text-xl font-extrabold text-green">Your video is live</p>
        <p className="mt-2 text-sm text-ink-3">Homeowners can now find it in the feed and on your page.</p>
        <div className="mt-5 grid gap-3">
          <Link href={`/c/${slug}`} className="flex min-h-12 items-center justify-center rounded-xl bg-orange font-bold text-ink">See it on your page</Link>
          <button onClick={another} className="min-h-12 rounded-xl border-[1.5px] border-rule-mid font-semibold">Add another video</button>
          <Link href="/account" className="flex min-h-11 items-center justify-center text-sm font-semibold underline">Back to dashboard</Link>
        </div>
      </div>
    );
  }

  const pick = "flex min-h-14 cursor-pointer items-center justify-center rounded-xl px-3 text-center font-bold has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-orange-text";
  const accept = "video/mp4,video/quicktime";
  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-5">
      {preview && <video key={preview} src={preview} controls playsInline muted className="mx-auto max-h-[60dvh] rounded-2xl bg-ink" />}
      {!busy && (
        <div className="grid grid-cols-2 gap-3">
          <label className={`${pick} ${file ? "border-[1.5px] border-rule-mid bg-white" : "bg-orange text-ink"}`}>
            {file ? "Choose a different one" : "Choose a video"}
            <input type="file" accept={accept} onChange={onPick} className="sr-only" />
          </label>
          <label className={`${pick} border-[1.5px] border-rule-mid bg-white`}>
            Record a video
            <input type="file" accept={accept} capture="environment" onChange={onPick} className="sr-only" />
          </label>
        </div>
      )}
      {state === "checking" && <p role="status" className="text-sm text-ink-3">Checking your video…</p>}

      {file && (
        <fieldset disabled={busy} className="space-y-5">
          <div>
            <label htmlFor="v-title" className={labelClass}>Title</label>
            <input id="v-title" name="title" required minLength={2} maxLength={120} placeholder="Full roof replacement after storm damage" className={fieldClass} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="v-cat" className={labelClass}>Service</label>
              <select id="v-cat" name="category" required defaultValue={defaultCategory} className={fieldClass}>
                {orderedCategories().map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="v-type" className={labelClass}>Type</label>
              <select id="v-type" name="video_type" defaultValue="project" className={fieldClass}>
                {TYPES.map((t) => <option key={t} value={t}>{VIDEO_TYPE_LABEL[t]}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-[1fr_120px] gap-3">
            <div>
              <label htmlFor="v-city" className={labelClass}>Town of the job</label>
              <input id="v-city" name="city" required maxLength={80} defaultValue={defaultCity} className={fieldClass} />
            </div>
            <div>
              <label htmlFor="v-zip" className={labelClass}>ZIP code</label>
              <input id="v-zip" name="zip_code" required inputMode="numeric" pattern="\d{5}" maxLength={5} defaultValue={defaultZip} className={fieldClass} />
            </div>
          </div>
          <div>
            <label htmlFor="v-desc" className={labelClass}>Description (optional)</label>
            <textarea id="v-desc" name="description" rows={3} maxLength={1000} placeholder="What was the problem, and what did you do?" className={fieldClass} />
          </div>
        </fieldset>
      )}

      {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
      {busy && (
        <div>
          <div role="progressbar" aria-label="Upload progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} className="h-3 overflow-hidden rounded-full bg-sand">
            <div className="h-full rounded-full bg-orange transition-[width]" style={{ width: `${progress}%` }} />
          </div>
          <p className="mt-2 text-sm text-ink-3">{state === "saving" || progress === 100 ? "Finishing up…" : `Uploading ${progress}%. Keep this page open.`}</p>
        </div>
      )}
      {file && !busy && <button className="min-h-12 w-full rounded-xl bg-orange font-display text-base font-bold text-ink hover:bg-orange-h">Publish video</button>}
    </form>
  );
}
