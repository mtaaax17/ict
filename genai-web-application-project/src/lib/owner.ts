import { cookies } from "next/headers";
import { getRestaurant } from "./data";

export function ownerCookieName(slug: string) {
  return `dw_owner_${slug}`;
}

export async function isOwner(slug: string) {
  const restaurant = await getRestaurant(slug);
  if (!restaurant) return null;
  const jar = await cookies();
  const pin = jar.get(ownerCookieName(slug))?.value;
  return pin && pin === restaurant.ownerPin ? restaurant : null;
}
