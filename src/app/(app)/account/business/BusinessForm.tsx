"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { orderedCategories } from "@/lib/config";
import type { Contractor } from "@/lib/types";
import { fieldClass, labelClass } from "@/lib/ui";
import { saveBusiness } from "../actions";

export default function BusinessForm({ business: b, defaultEmail }: { business: Contractor | null; defaultEmail: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await saveBusiness(new FormData(e.currentTarget)).catch(() => ({ error: "Couldn't reach the server. Please try again." }));
    if ("error" in res) {
      setError(res.error);
      setBusy(false);
    } else router.push("/account");
  }

  const hint = "mt-1.5 text-xs text-ink-3";
  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-5">
      <div>
        <label htmlFor="b-name" className={labelClass}>Business name</label>
        <input id="b-name" name="business_name" required minLength={2} maxLength={120} defaultValue={b?.business_name} autoComplete="organization" className={fieldClass} />
      </div>
      <fieldset>
        <legend className={labelClass}>Services you offer</legend>
        <div className="flex flex-wrap gap-2">
          {orderedCategories().map((c) => (
            <label key={c.id} className="flex min-h-11 cursor-pointer items-center rounded-full border-[1.5px] border-rule-mid bg-white px-4 text-sm font-semibold has-checked:border-ink has-checked:bg-ink has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-orange-text">
              <input type="checkbox" name="categories" value={c.id} defaultChecked={b?.categories.includes(c.id)} className="sr-only" />
              {c.label}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid grid-cols-[1fr_96px] gap-3">
        <div>
          <label htmlFor="b-city" className={labelClass}>Town</label>
          <input id="b-city" name="city" required maxLength={80} defaultValue={b?.city ?? ""} placeholder="Cherry Hill" autoComplete="address-level2" className={fieldClass} />
        </div>
        <div>
          <label htmlFor="b-state" className={labelClass}>State</label>
          <select id="b-state" name="state" defaultValue={b?.state ?? "NJ"} className={fieldClass}>
            <option>NJ</option><option>PA</option><option>DE</option>
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="b-zips" className={labelClass}>ZIP codes you serve</label>
        <textarea id="b-zips" name="service_zips" required rows={2} defaultValue={b?.service_zips.join(", ")} placeholder="08002, 08003, 08034" className={fieldClass} />
        <p className={hint}>Separate them with commas or spaces. Homeowners in these ZIP codes will find your videos.</p>
      </div>
      <div>
        <label htmlFor="b-phone" className={labelClass}>Business phone</label>
        <input id="b-phone" name="phone" type="tel" required defaultValue={b?.phone ?? ""} autoComplete="tel" className={fieldClass} />
      </div>
      <div>
        <label htmlFor="b-email" className={labelClass}>Email for quote requests</label>
        <input id="b-email" name="email" type="email" required defaultValue={b?.email ?? defaultEmail} autoComplete="email" className={fieldClass} />
      </div>
      <div>
        <label htmlFor="b-license" className={labelClass}>License or registration number (optional)</label>
        <input id="b-license" name="license_number" maxLength={60} defaultValue={b?.license_number ?? ""} className={fieldClass} />
        <p className={hint}>Shown on your page. The Verified badge is only added after BuildProof checks your license and insurance.</p>
      </div>
      <div>
        <label htmlFor="b-web" className={labelClass}>Website (optional)</label>
        <input id="b-web" name="website" inputMode="url" maxLength={300} defaultValue={b?.website ?? ""} placeholder="yourbusiness.com" autoComplete="url" className={fieldClass} />
      </div>
      <div>
        <label htmlFor="b-bio" className={labelClass}>About your business (optional)</label>
        <textarea id="b-bio" name="bio" rows={5} maxLength={2000} defaultValue={b?.bio ?? ""} placeholder="What you do best, how long you've been at it, who does the work…" className={fieldClass} />
      </div>
      {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
      <button disabled={busy} className="min-h-12 w-full rounded-xl bg-orange font-display text-base font-bold text-ink hover:bg-orange-h disabled:opacity-60">
        {busy ? "Saving…" : b ? "Save changes" : "Create business profile"}
      </button>
    </form>
  );
}
