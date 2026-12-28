import AdminPOS from "@/components/AdminPOS";
import { SERVICES, STYLISTS } from "@/lib/salon-data";

export const dynamic = "force-dynamic";

export default function AdminPage() {
  return <AdminPOS initialServices={SERVICES} initialStylists={STYLISTS} />;
}
