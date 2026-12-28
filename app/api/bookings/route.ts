import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";
import { getMemoryStore, makeId, upsertMemoryCustomer } from "@/lib/memory-store";
import type { Booking } from "@/lib/types";

export async function GET() {
  const supabase = getSupabaseClient();
  if (!supabase) {
    const store = getMemoryStore();
    return NextResponse.json({ bookings: store.bookings, source: "memory" });
  }

  const { data, error } = await supabase
    .from("bookings")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ bookings: data ?? [], source: "supabase" });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const customerName = String(body.customer_name || "").trim();
    const customerPhone = String(body.customer_phone || "").trim();
    const serviceIds = Array.isArray(body.service_ids) ? body.service_ids.map(Number) : [];
    const servicesSummary = String(body.services_summary || "").trim();
    const stylistName = String(body.stylist_name || "Any available stylist").trim();
    const appointmentDate =
      String(body.appointment_date || "").trim() || new Date().toISOString().slice(0, 10);
    const timeSlot = String(body.time_slot || "Walk-in").trim();
    const totalPrice = Number(body.total_price || 0);
    const durationMin = Number(body.duration_min || 30);
    const source = body.source === "walk_in" ? "walk_in" : "online";
    const status = body.status || (source === "walk_in" ? "confirmed" : "pending");
    const notes = body.notes ? String(body.notes).trim() : null;

    if (!customerName || !customerPhone) {
      return NextResponse.json(
        { error: "Customer name and phone are required." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      const store = getMemoryStore();
      const booking: Booking = {
        id: makeId("bk"),
        customer_name: customerName,
        customer_phone: customerPhone,
        service_ids: serviceIds,
        services_summary: servicesSummary || "Custom Service",
        stylist_name: stylistName,
        appointment_date: appointmentDate,
        time_slot: timeSlot,
        total_price: totalPrice,
        duration_min: durationMin,
        status,
        source,
        notes,
        created_at: new Date().toISOString(),
      };
      store.bookings.unshift(booking);
      upsertMemoryCustomer(customerName, customerPhone, 0);
      return NextResponse.json({ booking, source: "memory" }, { status: 201 });
    }

    const { data, error } = await supabase
      .from("bookings")
      .insert({
        customer_name: customerName,
        customer_phone: customerPhone,
        service_ids: serviceIds,
        services_summary: servicesSummary || "Custom Service",
        stylist_name: stylistName,
        appointment_date: appointmentDate,
        time_slot: timeSlot,
        total_price: totalPrice,
        duration_min: durationMin,
        status,
        source,
        notes,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Best-effort CRM upsert
    await supabase
      .from("customers")
      .upsert(
        {
          name: customerName,
          phone: customerPhone,
          last_visit: new Date().toISOString(),
        },
        { onConflict: "phone" }
      );

    return NextResponse.json({ booking: data, source: "supabase" }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid request" },
      { status: 400 }
    );
  }
}
