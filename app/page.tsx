import SalonLanding from "@/components/SalonLanding";
import { SERVICES, STYLISTS } from "@/lib/salon-data";
import { getSupabaseClient } from "@/lib/supabase";
import type { Service, Stylist } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let services: Service[] = SERVICES;
  let stylists: Stylist[] = STYLISTS;

  const supabase = getSupabaseClient();
  if (supabase) {
    const [svcRes, styRes] = await Promise.all([
      supabase.from("services").select("*").order("id", { ascending: true }),
      supabase.from("stylists").select("*").order("id", { ascending: true }),
    ]);
    if (svcRes.data?.length) {
      services = svcRes.data.map((r) => ({
        id: r.id,
        category: r.category,
        name: r.name,
        price: Number(r.price),
        durationMin: Number(r.duration_min),
        description: r.description,
        image: r.image,
        alt: r.alt,
      }));
    }
    if (styRes.data?.length) {
      stylists = styRes.data.map((r) => ({
        id: r.id,
        name: r.name,
        specialty: r.specialty,
        experience: r.experience,
        rating: Number(r.rating),
        commissionRate: Number(r.commission_rate ?? 0.4),
        image: r.image,
        alt: r.alt,
      }));
    }
  }

  return <SalonLanding initialServices={services} initialStylists={stylists} />;
}
