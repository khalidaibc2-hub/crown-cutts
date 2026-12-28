import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";
import { getMemoryStore, makeId, upsertMemoryCustomer } from "@/lib/memory-store";
import { STYLISTS } from "@/lib/salon-data";
import type { Receipt } from "@/lib/types";

function getCommissionRate(stylistName: string): number {
  const match = STYLISTS.find((s) => s.name === stylistName);
  return match?.commissionRate ?? 0.4;
}

export async function GET() {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ receipts: getMemoryStore().receipts, source: "memory" });
  }

  const { data, error } = await supabase
    .from("receipts")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ receipts: data ?? [], source: "supabase" });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const customerName = String(body.customer_name || "").trim();
    const customerPhone = String(body.customer_phone || "").trim();
    const stylistName = String(body.stylist_name || "Any available stylist").trim();
    const servicesSummary = String(body.services_summary || "").trim();
    const subtotal = Math.max(0, Number(body.subtotal || 0));
    const discount = Math.max(0, Math.min(subtotal, Number(body.discount || 0)));
    const total = subtotal - discount;
    const paymentMethod =
      body.payment_method === "card" || body.payment_method === "transfer"
        ? body.payment_method
        : "cash";
    const bookingId = body.booking_id ? String(body.booking_id) : null;

    const commissionRate =
      typeof body.commission_rate === "number"
        ? body.commission_rate
        : getCommissionRate(stylistName);
    const commissionAmount = Math.round(total * commissionRate);

    if (!customerName || total < 0) {
      return NextResponse.json({ error: "Invalid receipt payload" }, { status: 400 });
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      const store = getMemoryStore();
      const receipt: Receipt = {
        id: makeId("rc"),
        booking_id: bookingId,
        customer_name: customerName,
        customer_phone: customerPhone,
        stylist_name: stylistName,
        services_summary: servicesSummary || "Salon Service",
        subtotal,
        discount,
        total,
        commission_rate: commissionRate,
        commission_amount: commissionAmount,
        payment_method: paymentMethod,
        created_at: new Date().toISOString(),
      };
      store.receipts.unshift(receipt);
      if (bookingId) {
        const bk = store.bookings.find((b) => b.id === bookingId);
        if (bk) bk.status = "completed";
      }
      if (customerPhone) {
        upsertMemoryCustomer(customerName, customerPhone, total);
      }
      return NextResponse.json({ receipt, source: "memory" }, { status: 201 });
    }

    const { data, error } = await supabase
      .from("receipts")
      .insert({
        booking_id: bookingId,
        customer_name: customerName,
        customer_phone: customerPhone,
        stylist_name: stylistName,
        services_summary: servicesSummary || "Salon Service",
        subtotal,
        discount,
        total,
        commission_rate: commissionRate,
        commission_amount: commissionAmount,
        payment_method: paymentMethod,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (bookingId) {
      await supabase.from("bookings").update({ status: "completed" }).eq("id", bookingId);
    }

    return NextResponse.json({ receipt: data, source: "supabase" }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid request" },
      { status: 400 }
    );
  }
}
