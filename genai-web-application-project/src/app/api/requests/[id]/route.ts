import { db } from "@/db";
import { orders, serviceRequests } from "@/db/schema";
import { and, eq, ne } from "drizzle-orm";

export const dynamic = "force-dynamic";

// Kitchen / waiter marks a request as done. Completing a bill request settles the table's orders.
export async function PATCH(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const reqId = Number(id);
  if (!Number.isInteger(reqId)) return Response.json({ error: "Bad id" }, { status: 400 });
  const [row] = await db.select().from(serviceRequests).where(eq(serviceRequests.id, reqId)).limit(1);
  if (!row) return Response.json({ error: "Not found" }, { status: 404 });
  await db.update(serviceRequests).set({ status: "done" }).where(eq(serviceRequests.id, reqId));
  if (row.type === "bill") {
    await db
      .update(orders)
      .set({ paymentStatus: "paid", paymentMethod: row.paymentMethod || "cash" })
      .where(
        and(
          eq(orders.restaurantId, row.restaurantId),
          eq(orders.tableNumber, row.tableNumber),
          eq(orders.paymentStatus, "unpaid"),
          ne(orders.status, "cancelled"),
        ),
      );
  }
  return Response.json({ ok: true });
}
