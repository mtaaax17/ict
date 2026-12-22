import { db } from "@/db";
import { orderItems, orders, serviceRequests } from "@/db/schema";
import { getRestaurant } from "@/lib/data";
import { and, asc, desc, eq, inArray } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const restaurant = await getRestaurant(slug);
  if (!restaurant) return Response.json({ error: "Restaurant not found" }, { status: 404 });

  const active = await db
    .select()
    .from(orders)
    .where(and(eq(orders.restaurantId, restaurant.id), inArray(orders.status, ["placed", "preparing", "ready"])))
    .orderBy(asc(orders.createdAt));
  const items = active.length
    ? await db.select().from(orderItems).where(inArray(orderItems.orderId, active.map((o) => o.id)))
    : [];
  const requests = await db
    .select()
    .from(serviceRequests)
    .where(and(eq(serviceRequests.restaurantId, restaurant.id), eq(serviceRequests.status, "open")))
    .orderBy(asc(serviceRequests.createdAt));
  const recent = await db
    .select()
    .from(orders)
    .where(and(eq(orders.restaurantId, restaurant.id), eq(orders.status, "served")))
    .orderBy(desc(orders.createdAt))
    .limit(5);

  return Response.json({
    restaurant: { name: restaurant.name },
    orders: active.map((o) => ({ ...o, items: items.filter((i) => i.orderId === o.id) })),
    requests,
    recentServed: recent,
  });
}
