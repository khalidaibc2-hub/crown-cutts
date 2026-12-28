"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Scissors,
  Users,
  Receipt as ReceiptIcon,
  CalendarClock,
  UserPlus,
  LogOut,
  Lock,
  Printer,
  CheckCircle2,
  Percent,
} from "lucide-react";
import { SALON, formatRs } from "@/lib/salon-data";
import type { Booking, BookingStatus, Customer, Receipt, Service, Stylist } from "@/lib/types";

type Tab = "queue" | "walkin" | "billing" | "commissions" | "crm";

interface Props {
  initialServices: Service[];
  initialStylists: Stylist[];
}

export default function AdminPOS({ initialServices, initialStylists }: Props) {
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);

  const [tab, setTab] = useState<Tab>("queue");
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [dataSource, setDataSource] = useState<string>("loading");

  // Walk-in form
  const [walkName, setWalkName] = useState("");
  const [walkPhone, setWalkPhone] = useState("");
  const [walkStylist, setWalkStylist] = useState(initialStylists[0]?.name || "Any available stylist");
  const [walkServiceIds, setWalkServiceIds] = useState<number[]>([]);
  const [walkMsg, setWalkMsg] = useState<string | null>(null);

  // Billing / POS form
  const [billBookingId, setBillBookingId] = useState<string | null>(null);
  const [billName, setBillName] = useState("");
  const [billPhone, setBillPhone] = useState("");
  const [billStylist, setBillStylist] = useState(initialStylists[0]?.name || "Any available stylist");
  const [billSummary, setBillSummary] = useState("");
  const [billSubtotal, setBillSubtotal] = useState(0);
  const [billDiscount, setBillDiscount] = useState(0);
  const [billMethod, setBillMethod] = useState<"cash" | "card" | "transfer">("cash");
  const [billMsg, setBillMsg] = useState<string | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<Receipt | null>(null);

  // CRM search
  const [crmQuery, setCrmQuery] = useState("");

  useEffect(() => {
    fetch("/api/admin/auth")
      .then((r) => r.json())
      .then((d) => {
        setAuthenticated(Boolean(d.authenticated));
        setAuthChecked(true);
      })
      .catch(() => setAuthChecked(true));
  }, []);

  const loadAll = async () => {
    const [bRes, rRes, cRes] = await Promise.all([
      fetch("/api/bookings"),
      fetch("/api/receipts"),
      fetch("/api/customers"),
    ]);
    if (bRes.ok) {
      const b = await bRes.json();
      setBookings(b.bookings || []);
      setDataSource(b.source || "memory");
    }
    if (rRes.ok) {
      const r = await rRes.json();
      setReceipts(r.receipts || []);
    }
    if (cRes.ok) {
      const c = await cRes.json();
      setCustomers(c.customers || []);
    }
  };

  useEffect(() => {
    if (authenticated) loadAll();
  }, [authenticated]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const res = await fetch("/api/admin/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      setAuthError(d.error || "Invalid passcode.");
      return;
    }
    setPassword("");
    setAuthenticated(true);
  };

  const handleLogout = async () => {
    await fetch("/api/admin/auth", { method: "DELETE" });
    setAuthenticated(false);
  };

  const updateStatus = async (id: string, status: BookingStatus) => {
    const res = await fetch(`/api/bookings/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setBookings((prev) => prev.map((b) => (b.id === id ? { ...b, status } : b)));
    }
  };

  const sendToBilling = (b: Booking) => {
    setBillBookingId(b.id);
    setBillName(b.customer_name);
    setBillPhone(b.customer_phone);
    setBillStylist(b.stylist_name);
    setBillSummary(b.services_summary);
    setBillSubtotal(b.total_price);
    setBillDiscount(0);
    setBillMsg(null);
    setTab("billing");
  };

  const handleAddWalkIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setWalkMsg(null);
    const picked = initialServices.filter((s) => walkServiceIds.includes(s.id));
    if (!walkName.trim() || !walkPhone.trim() || !picked.length) {
      setWalkMsg("Please enter client name, phone, and select at least one service.");
      return;
    }
    const total = picked.reduce((a, s) => a + s.price, 0);
    const mins = picked.reduce((a, s) => a + s.durationMin, 0);
    const res = await fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customer_name: walkName.trim(),
        customer_phone: walkPhone.trim(),
        service_ids: walkServiceIds,
        services_summary: picked.map((s) => s.name).join(", "),
        stylist_name: walkStylist,
        appointment_date: new Date().toISOString().slice(0, 10),
        time_slot: new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }),
        total_price: total,
        duration_min: mins,
        source: "walk_in",
        status: "in_progress",
      }),
    });
    if (res.ok) {
      setWalkName("");
      setWalkPhone("");
      setWalkServiceIds([]);
      setWalkMsg("Walk-in added to the active queue.");
      await loadAll();
      setTab("queue");
    } else {
      const errData = await res.json().catch(() => ({}));
      setWalkMsg(errData.error || "Could not add walk-in. Check Supabase permissions.");
    }
  };

  const selectedStylistRate = useMemo(() => {
    const match = initialStylists.find((s) => s.name === billStylist);
    return match?.commissionRate ?? 0.4;
  }, [billStylist, initialStylists]);

  const billTotal = Math.max(0, billSubtotal - billDiscount);
  const billCommission = Math.round(billTotal * selectedStylistRate);

  const handleCreateReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    setBillMsg(null);
    if (!billName.trim() || billSubtotal <= 0) {
      setBillMsg("Please enter a customer name and subtotal.");
      return;
    }
    const res = await fetch("/api/receipts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        booking_id: billBookingId,
        customer_name: billName.trim(),
        customer_phone: billPhone.trim(),
        stylist_name: billStylist,
        services_summary: billSummary.trim() || "Salon Service",
        subtotal: billSubtotal,
        discount: billDiscount,
        payment_method: billMethod,
        commission_rate: selectedStylistRate,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setActiveReceipt(data.receipt);
      setBillBookingId(null);
      setBillName("");
      setBillPhone("");
      setBillSummary("");
      setBillSubtotal(0);
      setBillDiscount(0);
      setBillMsg("Receipt saved and staff commission calculated.");
      await loadAll();
    }
  };

  const totalRevenue = useMemo(
    () => receipts.reduce((a, r) => a + Number(r.total || 0), 0),
    [receipts]
  );
  const totalCommission = useMemo(
    () => receipts.reduce((a, r) => a + Number(r.commission_amount || 0), 0),
    [receipts]
  );
  const pendingCount = useMemo(
    () => bookings.filter((b) => b.status === "pending" || b.status === "confirmed").length,
    [bookings]
  );

  const commissionByStylist = useMemo(() => {
    const map = new Map<string, { jobs: number; revenue: number; commission: number; rate: number }>();
    initialStylists.forEach((st) => {
      map.set(st.name, { jobs: 0, revenue: 0, commission: 0, rate: st.commissionRate ?? 0.4 });
    });
    receipts.forEach((r) => {
      const cur = map.get(r.stylist_name) || {
        jobs: 0,
        revenue: 0,
        commission: 0,
        rate: Number(r.commission_rate || 0.4),
      };
      cur.jobs += 1;
      cur.revenue += Number(r.total || 0);
      cur.commission += Number(r.commission_amount || 0);
      map.set(r.stylist_name, cur);
    });
    return Array.from(map.entries());
  }, [receipts, initialStylists]);

  const filteredCustomers = useMemo(() => {
    const q = crmQuery.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) => c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q)
    );
  }, [customers, crmQuery]);

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <p style={{ color: "var(--muted)" }}>Loading POS...</p>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <form
          onSubmit={handleLogin}
          className="glass w-full max-w-md rounded-3xl p-8 space-y-6"
          style={{ border: "1px solid rgba(212,175,55,0.28)" }}
        >
          <div className="text-center space-y-2">
            <div
              className="mx-auto flex h-14 w-14 items-center justify-center rounded-full"
              style={{
                background: "rgba(212,175,55,0.14)",
                border: "1px solid rgba(212,175,55,0.4)",
                color: "var(--gold)",
              }}
            >
              <Lock size={24} />
            </div>
            <h1 className="text-2xl font-bold gold-text">Admin POS Access</h1>
            <p className="text-sm" style={{ color: "var(--muted)" }}>
              {SALON.name} · Protected Management Dashboard
            </p>
          </div>
          <label className="block space-y-2">
            <span className="text-xs uppercase tracking-wider" style={{ color: "var(--muted)" }}>
              Staff Passcode
            </span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter admin passcode"
              className="w-full rounded-xl px-4 py-3 text-sm outline-none"
              style={{
                background: "rgba(255,255,255,0.05)",
                border: "1px solid rgba(212,175,55,0.25)",
                color: "#fff",
              }}
            />
          </label>
          {authError && <p className="text-sm text-red-400">{authError}</p>}
          <button type="submit" className="btn-gold w-full">
            Unlock Dashboard
          </button>
          <div className="text-center">
            <Link href="/" className="text-xs underline" style={{ color: "var(--muted)" }}>
              ← Back to Salon Website
            </Link>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-16">
      {/* Header */}
      <header className="sticky top-0 z-30 glass" style={{ borderBottom: "1px solid rgba(212,175,55,0.2)" }}>
        <div className="wrap py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="ring-frame flat">
              <span className="disc">
                <Scissors size={16} />
              </span>
            </span>
            <div>
              <p className="font-bold tracking-wide text-sm md:text-base">{SALON.name} · POS</p>
              <p className="text-xs" style={{ color: "var(--gold)" }}>
                Source: {dataSource === "supabase" ? "Supabase PostgreSQL" : "In-Memory Demo Mode"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/" className="glass px-4 py-2 rounded-full text-xs font-semibold">
              View Website
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="glass px-4 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5"
            >
              <LogOut size={14} /> Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="wrap py-8 space-y-8">
        {/* KPI Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="glass rounded-2xl p-5">
            <p className="text-xs uppercase tracking-wider" style={{ color: "var(--muted)" }}>
              Total Revenue
            </p>
            <p className="text-2xl font-bold gold-text mt-1">{formatRs(totalRevenue)}</p>
          </div>
          <div className="glass rounded-2xl p-5">
            <p className="text-xs uppercase tracking-wider" style={{ color: "var(--muted)" }}>
              Active Queue
            </p>
            <p className="text-2xl font-bold mt-1">{pendingCount}</p>
          </div>
          <div className="glass rounded-2xl p-5">
            <p className="text-xs uppercase tracking-wider" style={{ color: "var(--muted)" }}>
              Receipts Issued
            </p>
            <p className="text-2xl font-bold mt-1">{receipts.length}</p>
          </div>
          <div className="glass rounded-2xl p-5">
            <p className="text-xs uppercase tracking-wider" style={{ color: "var(--muted)" }}>
              Staff Commissions
            </p>
            <p className="text-2xl font-bold gold-text mt-1">{formatRs(totalCommission)}</p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "queue", label: "Queue", icon: CalendarClock },
              { id: "walkin", label: "Walk-In", icon: UserPlus },
              { id: "billing", label: "POS Billing", icon: ReceiptIcon },
              { id: "commissions", label: "Commissions", icon: Percent },
              { id: "crm", label: "CRM Clients", icon: Users },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`${active ? "btn-gold" : "glass"} px-4 py-2.5 rounded-full text-sm font-semibold flex items-center gap-2`}
              >
                <Icon size={16} />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: APPOINTMENTS QUEUE */}
        {tab === "queue" && (
          <div className="glass rounded-3xl p-6 overflow-x-auto">
            <h2 className="text-xl font-bold mb-4">Appointments &amp; Walk-In Queue</h2>
            <table className="w-full text-sm text-left border-collapse min-w-[700px]">
              <thead>
                <tr style={{ borderBottom: "1px solid rgba(212,175,55,0.2)", color: "var(--muted)" }}>
                  <th className="py-3 pr-4">Client</th>
                  <th className="py-3 pr-4">Services</th>
                  <th className="py-3 pr-4">Stylist</th>
                  <th className="py-3 pr-4">Time</th>
                  <th className="py-3 pr-4">Total</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {bookings.map((b) => (
                  <tr
                    key={b.id}
                    style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}
                  >
                    <td className="py-3 pr-4">
                      <p className="font-semibold">{b.customer_name}</p>
                      <p className="text-xs" style={{ color: "var(--muted)" }}>
                        {b.customer_phone} · {b.source === "walk_in" ? "Walk-in" : "Online"}
                      </p>
                    </td>
                    <td className="py-3 pr-4 max-w-[220px]">{b.services_summary}</td>
                    <td className="py-3 pr-4">{b.stylist_name}</td>
                    <td className="py-3 pr-4 whitespace-nowrap">
                      {b.appointment_date} · {b.time_slot}
                    </td>
                    <td className="py-3 pr-4 font-semibold gold-text">{formatRs(b.total_price)}</td>
                    <td className="py-3 pr-4">
                      <select
                        value={b.status}
                        onChange={(e) => updateStatus(b.id, e.target.value as BookingStatus)}
                        className="rounded-lg px-2 py-1 text-xs"
                        style={{
                          background: "rgba(255,255,255,0.07)",
                          border: "1px solid rgba(212,175,55,0.25)",
                          color: "#fff",
                        }}
                      >
                        <option value="pending" className="text-black">Pending</option>
                        <option value="confirmed" className="text-black">Confirmed</option>
                        <option value="in_progress" className="text-black">In Chair</option>
                        <option value="completed" className="text-black">Completed</option>
                        <option value="cancelled" className="text-black">Cancelled</option>
                      </select>
                    </td>
                    <td className="py-3">
                      <button
                        type="button"
                        onClick={() => sendToBilling(b)}
                        className="btn-gold px-3 py-1.5 rounded-full text-xs font-semibold"
                      >
                        Bill Now
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 2: WALK-IN ENTRY */}
        {tab === "walkin" && (
          <form onSubmit={handleAddWalkIn} className="glass rounded-3xl p-6 space-y-5 max-w-3xl">
            <h2 className="text-xl font-bold">Add Walk-In Client</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <label className="space-y-1.5">
                <span className="text-xs uppercase" style={{ color: "var(--muted)" }}>Client Name *</span>
                <input
                  type="text"
                  value={walkName}
                  onChange={(e) => setWalkName(e.target.value)}
                  className="w-full rounded-xl px-4 py-2.5 text-sm"
                  style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(212,175,55,0.25)", color: "#fff" }}
                />
              </label>
              <label className="space-y-1.5">
                <span className="text-xs uppercase" style={{ color: "var(--muted)" }}>Phone *</span>
                <input
                  type="tel"
                  value={walkPhone}
                  onChange={(e) => setWalkPhone(e.target.value)}
                  className="w-full rounded-xl px-4 py-2.5 text-sm"
                  style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(212,175,55,0.25)", color: "#fff" }}
                />
              </label>
            </div>
            <label className="block space-y-1.5">
              <span className="text-xs uppercase" style={{ color: "var(--muted)" }}>Assign Stylist</span>
              <select
                value={walkStylist}
                onChange={(e) => setWalkStylist(e.target.value)}
                className="w-full rounded-xl px-4 py-2.5 text-sm"
                style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(212,175,55,0.25)", color: "#fff" }}
              >
                {initialStylists.map((st) => (
                  <option key={st.name} value={st.name} className="text-black">
                    {st.name}
                  </option>
                ))}
              </select>
            </label>
            <div>
              <p className="text-xs uppercase mb-2" style={{ color: "var(--muted)" }}>Select Services *</p>
              <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-2">
                {initialServices.map((s) => {
                  const on = walkServiceIds.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() =>
                        setWalkServiceIds((prev) =>
                          prev.includes(s.id) ? prev.filter((x) => x !== s.id) : [...prev, s.id]
                        )
                      }
                      className="rounded-xl p-3 text-left text-xs transition"
                      style={{
                        background: on ? "rgba(212,175,55,0.2)" : "rgba(255,255,255,0.04)",
                        border: on ? "1px solid var(--gold)" : "1px solid rgba(255,255,255,0.08)",
                      }}
                    >
                      <p className="font-semibold">{s.name}</p>
                      <p className="gold-text mt-0.5">{formatRs(s.price)}</p>
                    </button>
                  );
                })}
              </div>
            </div>
            {walkMsg && <p className="text-sm text-amber-300">{walkMsg}</p>}
            <button type="submit" className="btn-gold">
              Add Walk-In to Chair
            </button>
          </form>
        )}

        {/* TAB 3: POS BILLING & RECEIPTS */}
        {tab === "billing" && (
          <div className="grid lg:grid-cols-2 gap-6">
            <form onSubmit={handleCreateReceipt} className="glass rounded-3xl p-6 space-y-4">
              <h2 className="text-xl font-bold">Checkout &amp; Generate Receipt</h2>
              <div className="grid sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-xs uppercase" style={{ color: "var(--muted)" }}>Client Name</span>
                  <input
                    type="text"
                    value={billName}
                    onChange={(e) => setBillName(e.target.value)}
                    className="w-full rounded-xl px-3 py-2 text-sm"
                    style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(212,175,55,0.25)", color: "#fff" }}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs uppercase" style={{ color: "var(--muted)" }}>Phone</span>
                  <input
                    type="tel"
                    value={billPhone}
                    onChange={(e) => setBillPhone(e.target.value)}
                    className="w-full rounded-xl px-3 py-2 text-sm"
                    style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(212,175,55,0.25)", color: "#fff" }}
                  />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="text-xs uppercase" style={{ color: "var(--muted)" }}>Services</span>
                <input
                  type="text"
                  value={billSummary}
                  onChange={(e) => setBillSummary(e.target.value)}
                  placeholder="e.g. Signature Haircut, Beard Trim"
                  className="w-full rounded-xl px-3 py-2 text-sm"
                  style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(212,175,55,0.25)", color: "#fff" }}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs uppercase" style={{ color: "var(--muted)" }}>Stylist</span>
                <select
                  value={billStylist}
                  onChange={(e) => setBillStylist(e.target.value)}
                  className="w-full rounded-xl px-3 py-2 text-sm"
                  style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(212,175,55,0.25)", color: "#fff" }}
                >
                  {initialStylists.map((st) => (
                    <option key={st.name} value={st.name} className="text-black">
                      {st.name} ({Math.round((st.commissionRate ?? 0.4) * 100)}%)
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-3 gap-3">
                <label className="space-y-1">
                  <span className="text-xs uppercase" style={{ color: "var(--muted)" }}>Subtotal (PKR)</span>
                  <input
                    type="number"
                    min={0}
                    value={billSubtotal}
                    onChange={(e) => setBillSubtotal(Number(e.target.value))}
                    className="w-full rounded-xl px-3 py-2 text-sm"
                    style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(212,175,55,0.25)", color: "#fff" }}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs uppercase" style={{ color: "var(--muted)" }}>Discount</span>
                  <input
                    type="number"
                    min={0}
                    value={billDiscount}
                    onChange={(e) => setBillDiscount(Number(e.target.value))}
                    className="w-full rounded-xl px-3 py-2 text-sm"
                    style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(212,175,55,0.25)", color: "#fff" }}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs uppercase" style={{ color: "var(--muted)" }}>Payment</span>
                  <select
                    value={billMethod}
                    onChange={(e) => setBillMethod(e.target.value as "cash" | "card" | "transfer")}
                    className="w-full rounded-xl px-3 py-2 text-sm"
                    style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(212,175,55,0.25)", color: "#fff" }}
                  >
                    <option value="cash" className="text-black">Cash</option>
                    <option value="card" className="text-black">Card</option>
                    <option value="transfer" className="text-black">Transfer</option>
                  </select>
                </label>
              </div>
              <div className="rounded-2xl p-4 flex items-center justify-between" style={{ background: "rgba(212,175,55,0.1)", border: "1px solid rgba(212,175,55,0.3)" }}>
                <div>
                  <p className="text-xs" style={{ color: "var(--muted)" }}>Auto Staff Commission ({Math.round(selectedStylistRate * 100)}%)</p>
                  <p className="font-bold gold-text">{formatRs(billCommission)}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs" style={{ color: "var(--muted)" }}>Net Payable</p>
                  <p className="text-xl font-bold">{formatRs(billTotal)}</p>
                </div>
              </div>
              {billMsg && (
                <p className="text-sm flex items-center gap-1.5 text-emerald-400">
                  <CheckCircle2 size={16} /> {billMsg}
                </p>
              )}
              <button type="submit" className="btn-gold w-full">
                Issue Receipt &amp; Mark Paid
              </button>
            </form>

            <div className="glass rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold">Recent Receipts</h2>
                {activeReceipt && (
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="glass px-3 py-1.5 rounded-full text-xs flex items-center gap-1.5"
                  >
                    <Printer size={14} /> Print
                  </button>
                )}
              </div>
              <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                {receipts.map((r) => (
                  <div
                    key={r.id}
                    onClick={() => setActiveReceipt(r)}
                    className="rounded-2xl p-4 cursor-pointer transition"
                    style={{
                      background:
                        activeReceipt?.id === r.id
                          ? "rgba(212,175,55,0.14)"
                          : "rgba(255,255,255,0.04)",
                      border: "1px solid rgba(212,175,55,0.2)",
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{r.customer_name}</span>
                      <span className="font-bold gold-text">{formatRs(r.total)}</span>
                    </div>
                    <p className="text-xs mt-1" style={{ color: "var(--muted)" }}>
                      {r.services_summary} · {r.stylist_name}
                    </p>
                    <p className="text-xs mt-1" style={{ color: "var(--gold)" }}>
                      Commission: {formatRs(r.commission_amount)} ({Math.round(r.commission_rate * 100)}%) · {r.payment_method.toUpperCase()}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: STAFF COMMISSIONS */}
        {tab === "commissions" && (
          <div className="glass rounded-3xl p-6">
            <h2 className="text-xl font-bold mb-4">Staff Commission Auto-Calculation</h2>
            <div className="grid md:grid-cols-3 gap-4">
              {commissionByStylist.map(([stylistName, stat]) => (
                <div
                  key={stylistName}
                  className="rounded-2xl p-5 space-y-2"
                  style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(212,175,55,0.22)" }}
                >
                  <p className="font-bold text-lg">{stylistName}</p>
                  <p className="text-xs" style={{ color: "var(--muted)" }}>
                    Rate: {Math.round(stat.rate * 100)}% · Completed Bills: {stat.jobs}
                  </p>
                  <div className="pt-2 flex justify-between text-sm">
                    <span style={{ color: "var(--muted)" }}>Revenue Generated</span>
                    <span>{formatRs(stat.revenue)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-bold">
                    <span style={{ color: "var(--muted)" }}>Commission Earned</span>
                    <span className="gold-text">{formatRs(stat.commission)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 5: CRM */}
        {tab === "crm" && (
          <div className="glass rounded-3xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold">Client CRM Directory</h2>
              <input
                type="search"
                value={crmQuery}
                onChange={(e) => setCrmQuery(e.target.value)}
                placeholder="Search name or phone..."
                className="rounded-full px-4 py-2 text-sm w-64"
                style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(212,175,55,0.25)", color: "#fff" }}
              />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse min-w-[540px]">
                <thead>
                  <tr style={{ borderBottom: "1px solid rgba(212,175,55,0.2)", color: "var(--muted)" }}>
                    <th className="py-3 pr-4">Client</th>
                    <th className="py-3 pr-4">Phone</th>
                    <th className="py-3 pr-4">Visits</th>
                    <th className="py-3 pr-4">Total Spent</th>
                    <th className="py-3">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCustomers.map((c) => (
                    <tr key={c.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                      <td className="py-3 pr-4 font-semibold">{c.name}</td>
                      <td className="py-3 pr-4">{c.phone}</td>
                      <td className="py-3 pr-4">{c.visits}</td>
                      <td className="py-3 pr-4 gold-text font-semibold">{formatRs(c.total_spent)}</td>
                      <td className="py-3" style={{ color: "var(--muted)" }}>{c.notes || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
