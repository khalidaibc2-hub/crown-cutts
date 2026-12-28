export interface SalonInfo {
  name: string;
  tagline: string;
  address: string;
  hours: string;
  phoneDisplay: string;
  whatsapp: string;
  isSample: boolean;
}

export interface CategoryMeta {
  image: string;
  alt: string;
  blurb: string;
}

export interface Service {
  id: number;
  category: string;
  name: string;
  price: number;
  durationMin: number;
  description: string;
  image: string;
  alt: string;
}

export interface Stylist {
  id?: number;
  name: string;
  specialty: string;
  experience: string;
  rating: number;
  commissionRate?: number;
  image: string;
  alt: string;
}

export interface Review {
  name: string;
  service: string;
  stars: number;
  text: string;
}

export interface GalleryItem {
  image: string;
  title: string;
  tag: string;
  alt: string;
}

export interface StatItem {
  value: string;
  label: string;
}

export type BookingStatus = "pending" | "confirmed" | "in_progress" | "completed" | "cancelled";

export interface Booking {
  id: string;
  customer_name: string;
  customer_phone: string;
  service_ids: number[];
  services_summary: string;
  stylist_name: string;
  appointment_date: string;
  time_slot: string;
  total_price: number;
  duration_min: number;
  status: BookingStatus;
  source: "online" | "walk_in";
  notes?: string | null;
  created_at: string;
}

export interface Receipt {
  id: string;
  booking_id: string | null;
  customer_name: string;
  customer_phone: string;
  stylist_name: string;
  services_summary: string;
  subtotal: number;
  discount: number;
  total: number;
  commission_rate: number;
  commission_amount: number;
  payment_method: "cash" | "card" | "transfer";
  created_at: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  visits: number;
  total_spent: number;
  last_visit: string | null;
  notes?: string | null;
}
