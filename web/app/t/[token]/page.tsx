import TrackingView from "@/components/TrackingView";

export const metadata = { title: "Захиалга хянах", robots: { index: false } };

export default async function TrackPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <TrackingView token={token} demo={token === "demo"} />;
}
