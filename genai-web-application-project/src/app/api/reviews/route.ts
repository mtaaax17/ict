import { db } from "@/db";
import { reviews } from "@/db/schema";
import { getRestaurant } from "@/lib/data";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let b: { slug?: unknown; rating?: unknown; comment?: unknown; customerName?: unknown };
  try {
    b = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (typeof b.slug !== "string") return Response.json({ error: "slug required" }, { status: 400 });
  const rating = Number(b.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return Response.json({ error: "Please choose a rating between 1 and 5" }, { status: 400 });
  }
  const restaurant = await getRestaurant(b.slug);
  if (!restaurant) return Response.json({ error: "Restaurant not found" }, { status: 404 });
  const [row] = await db
    .insert(reviews)
    .values({
      restaurantId: restaurant.id,
      rating,
      comment: typeof b.comment === "string" ? b.comment.trim().slice(0, 600) : "",
      customerName: typeof b.customerName === "string" && b.customerName.trim() ? b.customerName.trim().slice(0, 40) : "Guest",
    })
    .returning();
  return Response.json({ id: row.id, googleReviewUrl: restaurant.googleReviewUrl });
}
