"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isCategory } from "@/lib/config";
import { getAdminClient } from "@/lib/supabase/admin";
import { createClient, getViewer } from "@/lib/supabase/server";
import { LEAD_STATUSES, type LeadStatus } from "@/lib/types";
import { THUMB_BUCKET, VIDEO_BUCKET } from "@/lib/video";

type Result = { error: string } | { ok: true };

export async function signOut() {
  const supabase = await createClient();
  await supabase?.auth.signOut();
  redirect("/");
}

function slugify(name: string) {
  const s = name.normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f'’]/g, "").replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-").slice(0, 60).replace(/^-+|-+$/g, "");
  return s || "contractor";
}

/** Creates the signed-in person's business profile, or updates it if it exists. */
export async function saveBusiness(form: FormData): Promise<Result> {
  const { supabase, user, profile } = await getViewer();
  if (!supabase || !user) return { error: "Please sign in again." };
  const text = (k: string, max: number) => String(form.get(k) ?? "").trim().slice(0, max);

  const business_name = text("business_name", 120);
  const email = text("email", 200);
  const phone = text("phone", 30);
  const city = text("city", 80);
  const categories = [...new Set(form.getAll("categories"))].filter(isCategory);
  const zipWords = text("service_zips", 2000).split(/[\s,;]+/).filter(Boolean);
  const badZip = zipWords.find((z) => !/^\d{5}$/.test(z));
  const service_zips = [...new Set(zipWords)];
  let website: string | null = text("website", 300) || null;

  if (business_name.length < 2) return { error: "Please add your business name." };
  if (!categories.length) return { error: "Choose at least one service." };
  if (phone.replace(/\D/g, "").length < 10) return { error: "Please add a phone number with area code." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Please add a valid email. Quote requests are sent there." };
  if (!city) return { error: "Please add the town you're based in." };
  if (badZip) return { error: `"${badZip}" isn't a 5-digit ZIP code.` };
  if (!service_zips.length) return { error: "Add at least one ZIP code you serve." };
  if (service_zips.length > 100) return { error: "You can list up to 100 ZIP codes." };
  if (website) {
    if (!/^https?:\/\//i.test(website)) website = `https://${website}`;
    if (!URL.canParse(website) || !new URL(website).hostname.includes(".")) return { error: "That website address doesn't look right." };
  }

  const row = {
    business_name, email, phone, city, website, categories, service_zips,
    state: text("state", 2).toUpperCase() || null,
    bio: text("bio", 2000) || null,
    license_number: text("license_number", 60) || null,
  };

  const { data: existing } = await supabase.from("contractors").select("id, slug").eq("owner_id", user.id).order("created_at").limit(1).maybeSingle();
  if (existing) {
    const { error } = await supabase.from("contractors").update(row).eq("id", existing.id);
    if (error) return saveFailed(error.message);
    revalidatePath(`/c/${existing.slug}`);
  } else {
    const base = slugify(business_name);
    let error;
    for (let i = 0; i < 5; i++) {
      const slug = i === 0 ? base : `${base}-${Math.random().toString(36).slice(2, 6)}`;
      ({ error } = await supabase.from("contractors").insert({ ...row, slug, owner_id: user.id }));
      if (error?.code !== "23505") break; // 23505 = that web address is taken, try another
    }
    if (error) return saveFailed(error.message);
    if (profile?.role !== "contractor" && profile?.role !== "admin") {
      await supabase.from("profiles").update({ role: "contractor" }).eq("id", user.id);
    }
  }
  revalidatePath("/account", "layout");
  return { ok: true };
}

function saveFailed(message: string): Result {
  console.error("saveBusiness failed", message);
  return { error: "Couldn't save your profile. Please try again." };
}

export async function updateLeadStatus(leadId: string, status: LeadStatus): Promise<Result> {
  const supabase = await createClient();
  if (!supabase || !LEAD_STATUSES.includes(status)) return { error: "Couldn't update that lead." };
  // Row Level Security only lets the contractor who received the lead change it.
  const { data, error } = await supabase.from("leads").update({ status }).eq("id", leadId).select("id");
  if (error || !data?.length) return { error: "Couldn't update that lead. Please try again." };
  revalidatePath("/account");
  return { ok: true };
}

export async function deleteVideo(videoId: string): Promise<Result> {
  const { supabase, user } = await getViewer();
  if (!supabase || !user) return { error: "Please sign in again." };
  const { data: video } = await supabase
    .from("videos").select("id, storage_path, thumbnail_path, contractor_id, contractors!inner(owner_id)")
    .eq("id", videoId).eq("contractors.owner_id", user.id).maybeSingle();
  if (!video) return { error: "That video was already removed." };
  const { error } = await supabase.from("videos").delete().eq("id", video.id);
  if (error) return { error: "Couldn't delete that video. Please try again." };

  // The admin client skips storage rules, so only ever touch files in this contractor's own folder.
  const own = (p: string | null): p is string => !!p && p.startsWith(`${video.contractor_id}/`) && !p.includes("..");
  const admin = getAdminClient();
  if (admin && own(video.storage_path)) await admin.storage.from(VIDEO_BUCKET).remove([video.storage_path]);
  if (admin && own(video.thumbnail_path)) await admin.storage.from(THUMB_BUCKET).remove([video.thumbnail_path]);
  revalidatePath("/account");
  return { ok: true };
}
