import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeftIcon } from "@/components/icons";
import SetupNotice from "@/components/SetupNotice";
import { getViewer } from "@/lib/supabase/server";
import type { Contractor } from "@/lib/types";
import { pageClass } from "@/lib/ui";
import BusinessForm from "./BusinessForm";

export const metadata: Metadata = { title: "Business profile" };

export default async function BusinessPage() {
  const { supabase, user } = await getViewer();
  if (!supabase) return <SetupNotice />;
  if (!user) redirect("/login?next=/account/business");
  const { data: business } = await supabase
    .from("contractors").select("*").eq("owner_id", user.id).order("created_at").limit(1).maybeSingle<Contractor>();
  return (
    <main className={pageClass}>
      <Link href="/account" className="-ml-1 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-ink-2"><ArrowLeftIcon size={18} /> Back</Link>
      <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight">{business ? "Edit business profile" : "Set up your business"}</h1>
      <p className="mt-2 text-sm text-ink-3">This is what homeowners see on your public page, including your phone number.</p>
      <BusinessForm business={business} defaultEmail={user.email ?? ""} />
    </main>
  );
}
