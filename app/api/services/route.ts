import { NextResponse } from "next/server";
import { SERVICES } from "@/lib/salon-data";
import { getSupabaseClient } from "@/lib/supabase";

export async function GET() {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ services: SERVICES, source: "fallback" });
  }

  const { data, error } = await supabase
    .from("services")
    .select("*")
    .eq("active", true)
    .order("id", { ascending: true });

  if (error || !data?.length) {
    return NextResponse.json({ services: SERVICES, source: "fallback" });
  }

  const services = data.map((r) => ({
    id: r.id,
    category: r.category,
    name: r.name,
    price: Number(r.price),
    durationMin: Number(r.duration_min),
    description: r.description,
    image: r.image,
    alt: r.alt,
  }));

  return NextResponse.json({ services, source: "supabase" });
}
