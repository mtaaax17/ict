import { db } from "@/db";
import { menuItems, orderItems, orders } from "@/db/schema";
import { getRestaurant } from "@/lib/data";
import { and, eq, inArray } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const b = body as {
    slug?: unknown;
    tableNumber?: unknown;
    customerName?: unknown;
    notes?: unknown;
    healthNote?: unknown;
    paymentMethod?: unknown;
    items?: unknown;
  };
  if (typeof b.slug !== "string") return Response.json({ error: "slug required" }, { status: 400 });
  const table = Number(b.tableNumber);
  if (!Number.isInteger(table) || table < 1 || table > 999) {
    return Response.json({ error: "Please enter a valid table number" }, { status: 400 });
  }
  if (!Array.isArray(b.items) || b.items.length === 0 || b.items.length > 40) {
    return Response.json({ error: "Your cart is empty" }, { status: 400 });
  }
  const lines = b.items
    .map((i) => ({ id: Number((i as { id: unknown }).id), qty: Number((i as { qty: unknown }).qty) }))
    .filter((i) => Number.isInteger(i.id) && Number.isInteger(i.qty) && i.qty > 0 && i.qty <= 20);
  if (!lines.length) return Response.json({ error: "Invalid items" }, { status: 400 });

  const restaurant = await getRestaurant(b.slug);
  if (!restaurant) return Response.json({ error: "Restaurant not found" }, { status: 404 });

  const dbItems = await db
    .select()
    .from(menuItems)
    .where(and(eq(menuItems.restaurantId, restaurant.id), inArray(menuItems.id, lines.map((l) => l.id))));
  const byId = new Map(dbItems.map((i) => [i.id, i]));
  let total = 0;
  const rows: { menuItemId: number; name: string; qty: number; price: number; calories: number }[] = [];
  for (const l of lines) {
    const item = byId.get(l.id);
    if (!item) return Response.json({ error: "An item no longer exists" }, { status: 400 });
    if (!item.available) return Response.json({ error: `${item.name} just became unavailable` }, { status: 409 });
    total += item.price * l.qty;
    rows.push({ menuItemId: item.id, name: item.name, qty: l.qty, price: item.price, calories: item.calories });
  }

  const [order] = await db
    .insert(orders)
    .values({
      restaurantId: restaurant.id,
      tableNumber: table,
      customerName: typeof b.customerName === "string" && b.customerName.trim() ? b.customerName.trim().slice(0, 40) : "Guest",
      notes: typeof b.notes === "string" ? b.notes.slice(0, 300) : "",
      healthNote: typeof b.healthNote === "string" ? b.healthNote.slice(0, 300) : "",
      paymentMethod: b.paymentMethod === "online" ? "online" : "cash",
      total,
    })
    .returning();
  await db.insert(orderItems).values(rows.map((r) => ({ ...r, orderId: order.id })));
  return Response.json({ id: order.id });
}
