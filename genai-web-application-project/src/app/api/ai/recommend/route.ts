import { getMenu, getRestaurant } from "@/lib/data";
import {
  ALLERGENS,
  CONDITIONS,
  buildMealPlan,
  conditionLabel,
  inferConditions,
  type ConditionId,
  type Profile,
} from "@/lib/health";

export const dynamic = "force-dynamic";

const VALID_CONDITIONS = new Set<string>(CONDITIONS.map((c) => c.id));
const VALID_ALLERGENS = new Set<string>(ALLERGENS);

function fallbackNarrative(profile: Profile, plan: ReturnType<typeof buildMealPlan>, restaurant: string) {
  if (!plan.items.length) {
    return `I couldn't find a safe full meal at ${restaurant} for your profile today. Please ask the waiter about a custom preparation.`;
  }
  const names = plan.items.map((p) => p.item.name).join(", ");
  const why =
    profile.mode === "patient" && profile.conditions.length
      ? `Because you told me about ${profile.conditions.map(conditionLabel).join(" and ").toLowerCase()}, I picked dishes that are lighter on oil, salt, sugar and spice where it matters.`
      : "These picks balance protein, fibre and calories so you leave satisfied, not stuffed.";
  return `${why} Your plan: ${names}. Total about ${plan.totals.calories} kcal with ${plan.totals.protein} g protein. Enjoy!`;
}

async function llmNarrative(
  profile: Profile,
  plan: ReturnType<typeof buildMealPlan>,
  restaurant: string,
  note: string,
): Promise<string | null> {
  const key = process.env.GROQ_API_KEY;
  if (!key) return null;
  const facts = plan.items.map((p) => ({
    role: p.role,
    dish: p.item.name,
    kcal: p.item.calories,
    protein_g: p.item.protein,
    sodium_mg: p.item.sodium,
    sugar_g: p.item.sugar,
    oil: p.item.oil,
    spice: p.item.spice,
    why_good: p.evaluation.pros,
  }));
  const system =
    "You are DineWise, a warm, concise restaurant nutrition assistant. You are NOT a doctor. " +
    "Explain, in at most 90 words, why the already-selected dishes suit the diner. Only use the facts provided. " +
    "Never invent dishes or nutrition numbers. End with a one-line reminder to follow their doctor's advice.";
  const user = JSON.stringify({
    restaurant,
    diner: { mode: profile.mode, conditions: profile.conditions.map(conditionLabel), allergies: profile.allergies },
    note,
    selected_meal: facts,
    totals: plan.totals,
  });
  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: process.env.GROQ_MODEL || "llama-3.1-8b-instant",
        temperature: 0.4,
        max_tokens: 220,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    return json.choices?.[0]?.message?.content?.trim() || null;
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const b = body as { slug?: unknown; profile?: Partial<Profile>; note?: unknown };
  if (typeof b.slug !== "string" || !b.profile || typeof b.profile !== "object") {
    return Response.json({ error: "slug and profile are required" }, { status: 400 });
  }
  const note = typeof b.note === "string" ? b.note.slice(0, 300) : "";
  const conditions = new Set<ConditionId>(
    (Array.isArray(b.profile.conditions) ? b.profile.conditions : []).filter((c): c is ConditionId =>
      VALID_CONDITIONS.has(c),
    ),
  );
  for (const c of inferConditions(note)) conditions.add(c);
  const profile: Profile = {
    name: typeof b.profile.name === "string" ? b.profile.name.slice(0, 40) : "",
    mode: b.profile.mode === "patient" || conditions.size > 0 ? "patient" : "healthy",
    conditions: Array.from(conditions),
    allergies: (Array.isArray(b.profile.allergies) ? b.profile.allergies : []).filter(
      (a): a is string => typeof a === "string" && VALID_ALLERGENS.has(a),
    ),
  };

  const restaurant = await getRestaurant(b.slug);
  if (!restaurant) return Response.json({ error: "Restaurant not found" }, { status: 404 });

  const menu = await getMenu(restaurant.id);
  const plan = buildMealPlan(menu, profile);
  const llm = await llmNarrative(profile, plan, restaurant.name, note);
  return Response.json({
    plan: {
      budget: plan.budget,
      totals: plan.totals,
      items: plan.items.map((p) => ({
        id: p.item.id,
        role: p.role,
        score: p.evaluation.score,
        pros: p.evaluation.pros,
      })),
    },
    detectedConditions: profile.conditions,
    narrative: llm ?? fallbackNarrative(profile, plan, restaurant.name),
    source: llm ? "groq-llm" : "rule-engine",
  });
}
