import KitchenClient from "./KitchenClient";

export const dynamic = "force-dynamic";

export default async function KitchenPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <KitchenClient slug={slug} />;
}
