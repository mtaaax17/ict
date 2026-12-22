import { db } from "@/db";
import {
  diningTables,
  menuItems,
  orderItems,
  orders,
  restaurants,
  reviews,
  serviceRequests,
  staffMembers,
} from "@/db/schema";
import { getRestaurant } from "@/lib/data";
import { isOwner, ownerCookieName } from "@/lib/owner";
import { and, asc, desc, eq, gte, inArray, ne } from "drizzle-orm";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";

const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const restaurant = await isOwner(slug);
  if (!restaurant) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const rid = restaurant.id;

  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const weekStart = new Date(start.getTime() - 6 * 86400000);

  const weekOrders = await db
    .select()
    .from(orders)
    .where(and(eq(orders.restaurantId, rid), gte(orders.createdAt, weekStart), ne(orders.status, "cancelled")));
  const weekItems = weekOrders.length
    ? await db.select().from(orderItems).where(inArray(orderItems.orderId, weekOrders.map((o) => o.id)))
    : [];

  const days: { date: string; label: string; total: number; orders: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(start.getTime() - i * 86400000);
    days.push({ date: dayKey(d), label: d.toLocaleDateString("en", { weekday: "short" }), total: 0, orders: 0 });
  }
  for (const o of weekOrders) {
    const day = days.find((d) => d.date === dayKey(o.createdAt));
    if (day) { day.total += o.total; day.orders += 1; }
  }
  const todayOrders = weekOrders.filter((o) => o.createdAt >= start);
  const todayTotal = todayOrders.reduce((t, o) => t + o.total, 0);
  const online = todayOrders.filter((o) => o.paymentMethod === "online").reduce((t, o) => t + o.total, 0);

  const tally = new Map<string, { name: string; qty: number; revenue: number }>();
  for (const i of weekItems) {
    const t = tally.get(i.name) ?? { name: i.name, qty: 0, revenue: 0 };
    t.qty += i.qty;
    t.revenue += i.qty * i.price;
    tally.set(i.name, t);
  }
  const topItems = Array.from(tally.values()).sort((a, b) => b.qty - a.qty).slice(0, 5);

  const [menu, tables, staff, reviewRows, openReqs, live] = await Promise.all([
    db.select().from(menuItems).where(eq(menuItems.restaurantId, rid)).orderBy(asc(menuItems.id)),
    db.select().from(diningTables).where(eq(diningTables.restaurantId, rid)).orderBy(asc(diningTables.number)),
    db.select().from(staffMembers).where(eq(staffMembers.restaurantId, rid)).orderBy(asc(staffMembers.id)),
    db.select().from(reviews).where(eq(reviews.restaurantId, rid)).orderBy(desc(reviews.createdAt)).limit(30),
    db.select().from(serviceRequests).where(and(eq(serviceRequests.restaurantId, rid), eq(serviceRequests.status, "open"))),
    db.select().from(orders).where(and(eq(orders.restaurantId, rid), inArray(orders.status, ["placed", "preparing", "ready"]))),
  ]);

  const avgRating = reviewRows.length ? reviewRows.reduce((t, r) => t + r.rating, 0) / reviewRows.length : 0;

  return Response.json({
    restaurant: { name: restaurant.name, slug: restaurant.slug, googleReviewUrl: restaurant.googleReviewUrl },
    stats: {
      todayTotal,
      todayOrders: todayOrders.length,
      avgTicket: todayOrders.length ? Math.round(todayTotal / todayOrders.length) : 0,
      online,
      cash: todayTotal - online,
      liveOrders: live.length,
      openRequests: openReqs.length,
      avgRating,
    },
    days,
    topItems,
    menu,
    tables,
    staff,
    reviews: reviewRows,
  });
}

const str = (v: unknown, max = 120) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const int = (v: unknown, def = 0) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 0 ? n : def;
};

export async function POST(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  let b: Record<string, unknown>;
  try {
    b = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (b.action === "login") {
    const restaurant = await getRestaurant(slug);
    if (!restaurant) return Response.json({ error: "Restaurant not found" }, { status: 404 });
    if (str(b.pin, 20) !== restaurant.ownerPin) return Response.json({ error: "Incorrect PIN" }, { status: 401 });
    (await cookies()).set(ownerCookieName(slug), restaurant.ownerPin, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 12,
    });
    return Response.json({ ok: true });
  }
  if (b.action === "logout") {
    (await cookies()).delete(ownerCookieName(slug));
    return Response.json({ ok: true });
  }

  const restaurant = await isOwner(slug);
  if (!restaurant) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const rid = restaurant.id;

  switch (b.action) {
    case "updateItem": {
      const id = int(b.id, -1);
      const patch: Partial<typeof menuItems.$inferInsert> = {};
      if (b.price !== undefined) patch.price = int(b.price);
      if (b.prepMinutes !== undefined) patch.prepMinutes = Math.max(1, int(b.prepMinutes, 10));
      if (typeof b.available === "boolean") patch.available = b.available;
      if (b.name !== undefined && str(b.name)) patch.name = str(b.name);
      if (!Object.keys(patch).length) return Response.json({ error: "Nothing to update" }, { status: 400 });
      await db.update(menuItems).set(patch).where(and(eq(menuItems.id, id), eq(menuItems.restaurantId, rid)));
      return Response.json({ ok: true });
    }
    case "addItem": {
      const name = str(b.name);
      const category = str(b.category);
      if (!name || !category) return Response.json({ error: "Name and category are required" }, { status: 400 });
      const price = int(b.price, -1);
      if (price < 0) return Response.json({ error: "Enter a valid price" }, { status: 400 });
      await db.insert(menuItems).values({
        restaurantId: rid,
        name,
        category,
        price,
        description: str(b.description, 300),
        emoji: str(b.emoji, 4) || "🍽️",
        prepMinutes: Math.max(1, int(b.prepMinutes, 15)),
        calories: int(b.calories),
        protein: int(b.protein),
        carbs: int(b.carbs),
        fat: int(b.fat),
        sugar: int(b.sugar),
        sodium: int(b.sodium),
        fiber: int(b.fiber),
        spice: Math.min(3, int(b.spice)),
        oil: Math.min(3, int(b.oil)),
        isVeg: b.isVeg === true,
        allergens: str(b.allergens, 100).toLowerCase(),
        tags: str(b.tags, 120).toLowerCase(),
      });
      return Response.json({ ok: true });
    }
    case "deleteItem":
      await db.delete(menuItems).where(and(eq(menuItems.id, int(b.id, -1)), eq(menuItems.restaurantId, rid)));
      return Response.json({ ok: true });
    case "addTable": {
      const number = int(b.number, -1);
      if (number < 1) return Response.json({ error: "Enter a valid table number" }, { status: 400 });
      const dup = await db.select().from(diningTables).where(and(eq(diningTables.restaurantId, rid), eq(diningTables.number, number))).limit(1);
      if (dup.length) return Response.json({ error: "Table already exists" }, { status: 409 });
      await db.insert(diningTables).values({ restaurantId: rid, number, seats: Math.max(1, int(b.seats, 4)) });
      return Response.json({ ok: true });
    }
    case "deleteTable":
      await db.delete(diningTables).where(and(eq(diningTables.id, int(b.id, -1)), eq(diningTables.restaurantId, rid)));
      return Response.json({ ok: true });
    case "addStaff": {
      const name = str(b.name, 60);
      const role = str(b.role, 40);
      if (!name || !role) return Response.json({ error: "Name and role are required" }, { status: 400 });
      await db.insert(staffMembers).values({ restaurantId: rid, name, role, shift: str(b.shift, 30) || "Evening", tables: str(b.tables, 40) });
      return Response.json({ ok: true });
    }
    case "deleteStaff":
      await db.delete(staffMembers).where(and(eq(staffMembers.id, int(b.id, -1)), eq(staffMembers.restaurantId, rid)));
      return Response.json({ ok: true });
    case "markPosted":
      await db.update(reviews).set({ postedToGoogle: true }).where(and(eq(reviews.id, int(b.id, -1)), eq(reviews.restaurantId, rid)));
      return Response.json({ ok: true });
    case "updateRestaurant": {
      const url = str(b.googleReviewUrl, 400);
      if (url && !/^https?:\/\//i.test(url)) return Response.json({ error: "Enter a valid http(s) link" }, { status: 400 });
      await db.update(restaurants).set({ googleReviewUrl: url }).where(eq(restaurants.id, rid));
      return Response.json({ ok: true });
    }
    default:
      return Response.json({ error: "Unknown action" }, { status: 400 });
  }
}
