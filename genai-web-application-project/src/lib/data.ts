import { db } from "@/db";
import { menuItems, restaurants } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { ensureSeeded } from "./seed";

export type MenuItem = typeof menuItems.$inferSelect;
export type Restaurant = typeof restaurants.$inferSelect;

export async function getRestaurant(slug: string): Promise<Restaurant | null> {
  await ensureSeeded();
  const rows = await db.select().from(restaurants).where(eq(restaurants.slug, slug)).limit(1);
  return rows[0] ?? null;
}

export async function getMenu(restaurantId: number): Promise<MenuItem[]> {
  return db.select().from(menuItems).where(eq(menuItems.restaurantId, restaurantId)).orderBy(asc(menuItems.id));
}
