import { notFound } from "next/navigation";
import AdminPreview from "@/components/admin/AdminPreview";

export default function AdminPreviewPage() {
  // Зөвхөн жишээ өгөгдөлтэй: хөгжүүлэлт болон DEMO=1 байршуулалтад нээлттэй
  if (process.env.NODE_ENV !== "development" && process.env.DEMO !== "1") notFound();
  return <AdminPreview />;
}
