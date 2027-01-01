import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeftIcon } from "@/components/icons";
import SetupNotice from "@/components/SetupNotice";
import { getViewer } from "@/lib/supabase/server";
import type { Contractor } from "@/lib/types";
import { pageClass } from "@/lib/ui";
import UploadForm from "./UploadForm";

export const metadata: Metadata = { title: "Add a video" };

export default async function UploadPage() {
  const { supabase, user } = await getViewer();
  if (!supabase) return <SetupNotice />;
  if (!user) redirect("/login?next=/account/upload");
  const { data: c } = await supabase
    .from("contractors").select("*").eq("owner_id", user.id).order("created_at").limit(1).maybeSingle<Contractor>();
  if (!c) redirect("/account/business");
  return (
    <main className={pageClass}>
      <Link href="/account" className="-ml-1 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-ink-2"><ArrowLeftIcon size={18} /> Dashboard</Link>
      <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight">Add a video</h1>
      <p className="mt-2 text-sm text-ink-3">Show a real job you finished. Up to 60 seconds and 100 MB, MP4 or MOV. Upright video looks best.</p>
      <UploadForm contractorId={c.id} slug={c.slug} defaultCategory={c.categories[0] ?? ""} defaultCity={c.city ?? ""} defaultZip={c.service_zips[0] ?? ""} />
    </main>
  );
}
