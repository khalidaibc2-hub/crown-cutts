import { NextResponse } from "next/server";
import { STYLISTS } from "@/lib/salon-data";
import { getSupabaseClient } from "@/lib/supabase";

export async function GET() {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ stylists: STYLISTS, source: "fallback" });
  }

  const { data, error } = await supabase
    .from("stylists")
    .select("*")
    .eq("active", true)
    .order("id", { ascending: true });

  if (error || !data?.length) {
    return NextResponse.json({ stylists: STYLISTS, source: "fallback" });
  }

  const stylists = data.map((r) => ({
    id: r.id,
    name: r.name,
    specialty: r.specialty,
    experience: r.experience,
    rating: Number(r.rating),
    commissionRate: Number(r.commission_rate ?? 0.4),
    image: r.image,
    alt: r.alt,
  }));

  return NextResponse.json({ stylists, source: "supabase" });
}
