import { db } from "@/db";
import { menuItems, orderItems, orders, restaurants, serviceRequests } from "@/db/schema";
import { and, eq, inArray } from "drizzle-orm";

export const dynamic = "force-dynamic";

const STATUSES = ["placed", "preparing", "ready", "served", "cancelled"];

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const orderId = Number(id);
  if (!Number.isInteger(orderId)) return Response.json({ error: "Bad id" }, { status: 400 });

  const [order] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
  if (!order) return Response.json({ error: "Order not found" }, { status: 404 });
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, orderId));
  const [rest] = await db.select().from(restaurants).where(eq(restaurants.id, order.restaurantId)).limit(1);
  const requests = await db
    .select()
    .from(serviceRequests)
    .where(
      and(
        eq(serviceRequests.restaurantId, order.restaurantId),
        eq(serviceRequests.tableNumber, order.tableNumber),
        eq(serviceRequests.status, "open"),
      ),
    );

  const prepRows = items.length
    ? await db.select({ id: menuItems.id, prep: menuItems.prepMinutes }).from(menuItems).where(inArray(menuItems.id, items.map((i) => i.menuItemId)))
    : [];
  const maxPrep = Math.max(5, ...prepRows.map((p) => p.prep));
  const queue = await db
    .select({ id: orders.id })
    .from(orders)
    .where(and(eq(orders.restaurantId, order.restaurantId), inArray(orders.status, ["placed", "preparing"])));
  const ahead = queue.filter((q) => q.id < order.id).length;
  const elapsed = Math.floor((Date.now() - order.createdAt.getTime()) / 60000);
  let eta = 0;
  if (order.status === "placed") eta = maxPrep + Math.min(ahead, 6) * 2;
  else if (order.status === "preparing") eta = Math.max(2, maxPrep - elapsed);

  return Response.json({
    order,
    items,
    restaurant: rest ? { name: rest.name, slug: rest.slug, googleReviewUrl: rest.googleReviewUrl } : null,
    openRequests: requests.map((r) => r.type),
    etaMinutes: eta,
    ahead,
  });
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const orderId = Number(id);
  if (!Number.isInteger(orderId)) return Response.json({ error: "Bad id" }, { status: 400 });
  let body: { status?: unknown; paymentStatus?: unknown; paymentMethod?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const patch: Partial<typeof orders.$inferInsert> = {};
  if (typeof body.status === "string") {
    if (!STATUSES.includes(body.status)) return Response.json({ error: "Invalid status" }, { status: 400 });
    patch.status = body.status;
  }
  if (body.paymentStatus === "paid" || body.paymentStatus === "unpaid") patch.paymentStatus = body.paymentStatus;
  if (body.paymentMethod === "cash" || body.paymentMethod === "online") patch.paymentMethod = body.paymentMethod;
  if (!Object.keys(patch).length) return Response.json({ error: "Nothing to update" }, { status: 400 });
  await db.update(orders).set(patch).where(eq(orders.id, orderId));
  return Response.json({ ok: true });
}
