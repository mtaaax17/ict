import { db } from "@/db";
import { serviceRequests } from "@/db/schema";
import { getRestaurant } from "@/lib/data";
import { and, eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let b: { slug?: unknown; tableNumber?: unknown; type?: unknown; paymentMethod?: unknown };
  try {
    b = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (typeof b.slug !== "string") return Response.json({ error: "slug required" }, { status: 400 });
  const table = Number(b.tableNumber);
  if (!Number.isInteger(table) || table < 1) return Response.json({ error: "Valid table number required" }, { status: 400 });
  if (b.type !== "waiter" && b.type !== "bill") return Response.json({ error: "Invalid type" }, { status: 400 });
  const restaurant = await getRestaurant(b.slug);
  if (!restaurant) return Response.json({ error: "Restaurant not found" }, { status: 404 });

  const existing = await db
    .select()
    .from(serviceRequests)
    .where(
      and(
        eq(serviceRequests.restaurantId, restaurant.id),
        eq(serviceRequests.tableNumber, table),
        eq(serviceRequests.type, b.type),
        eq(serviceRequests.status, "open"),
      ),
    )
    .limit(1);
  if (existing.length) return Response.json({ id: existing[0].id, duplicate: true });

  const [row] = await db
    .insert(serviceRequests)
    .values({
      restaurantId: restaurant.id,
      tableNumber: table,
      type: b.type,
      paymentMethod: b.paymentMethod === "online" ? "online" : b.type === "bill" ? "cash" : "",
    })
    .returning();
  return Response.json({ id: row.id });
}
