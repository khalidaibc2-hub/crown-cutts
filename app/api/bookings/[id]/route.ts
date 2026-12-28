import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";
import { getMemoryStore } from "@/lib/memory-store";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await req.json();
  const status = body.status ? String(body.status) : undefined;
  const stylistName = body.stylist_name ? String(body.stylist_name) : undefined;

  const supabase = getSupabaseClient();
  if (!supabase) {
    const store = getMemoryStore();
    const target = store.bookings.find((b) => b.id === id);
    if (!target) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }
    if (status) target.status = status as typeof target.status;
    if (stylistName) target.stylist_name = stylistName;
    return NextResponse.json({ booking: target, source: "memory" });
  }

  const updates: Record<string, string> = {};
  if (status) updates.status = status;
  if (stylistName) updates.stylist_name = stylistName;

  const { data, error } = await supabase
    .from("bookings")
    .update(updates)
    .eq("id", id)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ booking: data, source: "supabase" });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const supabase = getSupabaseClient();
  if (!supabase) {
    const store = getMemoryStore();
    store.bookings = store.bookings.filter((b) => b.id !== id);
    return NextResponse.json({ ok: true, source: "memory" });
  }

  const { error } = await supabase.from("bookings").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true, source: "supabase" });
}
