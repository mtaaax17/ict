import { notFound } from "next/navigation";
import { getMenu, getRestaurant } from "@/lib/data";
import MenuClient from "./MenuClient";

export const dynamic = "force-dynamic";

export default async function RestaurantPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ table?: string }>;
}) {
  const { slug } = await params;
  const { table } = await searchParams;
  const restaurant = await getRestaurant(slug);
  if (!restaurant) notFound();
  const menu = await getMenu(restaurant.id);
  const t = Number(table);
  return (
    <MenuClient
      restaurant={{ name: restaurant.name, slug: restaurant.slug, tagline: restaurant.tagline, cuisine: restaurant.cuisine }}
      menu={menu}
      initialTable={Number.isInteger(t) && t > 0 ? t : null}
    />
  );
}
