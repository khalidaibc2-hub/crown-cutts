import { NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";
import { getMemoryStore } from "@/lib/memory-store";

export async function GET() {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ customers: getMemoryStore().customers, source: "memory" });
  }

  const { data, error } = await supabase
    .from("customers")
    .select("*")
    .order("total_spent", { ascending: false })
    .limit(200);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ customers: data ?? [], source: "supabase" });
}
