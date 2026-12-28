import crypto from "crypto";
import type { Booking, Customer, Receipt } from "./types";

interface StoreState {
  bookings: Booking[];
  receipts: Receipt[];
  customers: Customer[];
}

const today = new Date().toISOString().slice(0, 10);

const globalForStore = globalThis as unknown as { __salonStore?: StoreState };

function initStore(): StoreState {
  return {
    bookings: [
      {
        id: "bk-demo-1001",
        customer_name: "Ahmed Khan",
        customer_phone: "03001234567",
        service_ids: [1, 5],
        services_summary: "Signature Haircut, Beard Trim & Shape",
        stylist_name: "Mr Wali",
        appointment_date: today,
        time_slot: "2:00 PM",
        total_price: 2200,
        duration_min: 70,
        status: "confirmed",
        source: "online",
        notes: "Low skin fade on sides",
        created_at: new Date(Date.now() - 1000 * 60 * 90).toISOString(),
      },
      {
        id: "bk-demo-1002",
        customer_name: "Usman Tariq",
        customer_phone: "03219876543",
        service_ids: [13],
        services_summary: "Gentleman's Package",
        stylist_name: "Mr Irfan",
        appointment_date: today,
        time_slot: "3:00 PM",
        total_price: 2500,
        duration_min: 75,
        status: "in_progress",
        source: "walk_in",
        notes: null,
        created_at: new Date(Date.now() - 1000 * 60 * 40).toISOString(),
      },
      {
        id: "bk-demo-1003",
        customer_name: "Bilal Siddiqui",
        customer_phone: "03335558899",
        service_ids: [9],
        services_summary: "Global Hair Colour",
        stylist_name: "Mr Wali",
        appointment_date: today,
        time_slot: "5:00 PM",
        total_price: 4500,
        duration_min: 90,
        status: "pending",
        source: "online",
        notes: "Natural dark brown shade",
        created_at: new Date(Date.now() - 1000 * 60 * 15).toISOString(),
      },
    ],
    receipts: [
      {
        id: "rc-demo-2001",
        booking_id: null,
        customer_name: "Zain Malik",
        customer_phone: "03017771122",
        stylist_name: "Mr Wali",
        services_summary: "Skin Fade, Royal Hot Towel Shave",
        subtotal: 2200,
        discount: 200,
        total: 2000,
        commission_rate: 0.4,
        commission_amount: 800,
        payment_method: "cash",
        created_at: new Date(Date.now() - 1000 * 60 * 180).toISOString(),
      },
    ],
    customers: [
      {
        id: "cu-demo-3001",
        name: "Zain Malik",
        phone: "03017771122",
        visits: 4,
        total_spent: 8500,
        last_visit: new Date(Date.now() - 1000 * 60 * 180).toISOString(),
        notes: "Prefers afternoon slots",
      },
      {
        id: "cu-demo-3002",
        name: "Ahmed Khan",
        phone: "03001234567",
        visits: 2,
        total_spent: 4400,
        last_visit: new Date(Date.now() - 1000 * 60 * 90).toISOString(),
        notes: "Low skin fade",
      },
    ],
  };
}

export function getMemoryStore(): StoreState {
  if (!globalForStore.__salonStore) {
    globalForStore.__salonStore = initStore();
  }
  return globalForStore.__salonStore;
}

export function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

export function upsertMemoryCustomer(name: string, phone: string, spentDelta: number) {
  const store = getMemoryStore();
  const existing = store.customers.find((c) => c.phone === phone);
  if (existing) {
    existing.name = name || existing.name;
    if (spentDelta > 0) {
      existing.visits += 1;
      existing.total_spent += spentDelta;
    }
    existing.last_visit = new Date().toISOString();
    return existing;
  }
  const created: Customer = {
    id: makeId("cu"),
    name,
    phone,
    visits: spentDelta > 0 ? 1 : 0,
    total_spent: spentDelta,
    last_visit: new Date().toISOString(),
    notes: null,
  };
  store.customers.unshift(created);
  return created;
}
