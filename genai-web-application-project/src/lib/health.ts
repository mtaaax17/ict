// DineWise health engine: explainable, deterministic scoring of dishes against a diner's profile.
// Used on the client (instant badges) and on the server (AI meal planner grounding).

export type ConditionId =
  | "heart"
  | "bp"
  | "diabetes"
  | "cholesterol"
  | "stomach"
  | "nausea"
  | "acidity"
  | "kidney"
  | "weightloss";

export const CONDITIONS: { id: ConditionId; label: string; emoji: string; hint: string }[] = [
  { id: "heart", label: "Heart condition", emoji: "❤️", hint: "Low oil, low salt, high fibre" },
  { id: "bp", label: "High blood pressure", emoji: "🩺", hint: "Low sodium picks" },
  { id: "diabetes", label: "Diabetes / sugar", emoji: "🍬", hint: "Low sugar & slow carbs" },
  { id: "cholesterol", label: "High cholesterol", emoji: "🧈", hint: "Less fried & fatty food" },
  { id: "stomach", label: "Upset stomach", emoji: "🤢", hint: "Bland, light & gentle" },
  { id: "nausea", label: "Nausea", emoji: "🤮", hint: "Light, cool, non-greasy" },
  { id: "acidity", label: "Acidity / GERD", emoji: "🔥", hint: "No spice, no caffeine" },
  { id: "kidney", label: "Kidney care", emoji: "🫘", hint: "Low salt, moderate protein" },
  { id: "weightloss", label: "Weight loss", emoji: "⚖️", hint: "Lean & lower calorie" },
];

export const ALLERGENS = ["gluten", "dairy", "nuts", "egg", "fish", "shellfish", "soy"] as const;

export type Profile = {
  name: string;
  mode: "healthy" | "patient";
  conditions: ConditionId[];
  allergies: string[];
};

export const DEFAULT_PROFILE: Profile = {
  name: "",
  mode: "healthy",
  conditions: [],
  allergies: [],
};

export type NutriItem = {
  id: number;
  name: string;
  category: string;
  price: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  sugar: number;
  sodium: number;
  fiber: number;
  spice: number;
  oil: number;
  allergens: string;
  tags: string;
  available: boolean;
};

export type Verdict = "best" | "good" | "caution" | "avoid";

export type Evaluation = {
  score: number;
  verdict: Verdict;
  pros: string[];
  cons: string[];
  blocked: boolean;
};

const csv = (s: string) =>
  s
    .split(",")
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean);

export const OIL_LABELS = ["Non-oily", "Light oil", "Oily", "Very oily"];
export const SPICE_LABELS = ["Not spicy", "Mild", "Spicy", "Very spicy"];

export function evaluate(item: NutriItem, profile: Profile): Evaluation {
  const tags = csv(item.tags);
  const allergens = csv(item.allergens);
  const pros: string[] = [];
  const cons: string[] = [];
  let score = 72;
  let blocked = false;

  const has = (t: string) => tags.includes(t);

  for (const a of profile.allergies) {
    if (allergens.includes(a.toLowerCase())) {
      blocked = true;
      cons.push(`Contains ${a} - your allergy`);
    }
  }

  if (profile.mode === "patient") {
    for (const c of profile.conditions) {
      switch (c) {
        case "heart":
          if (item.oil >= 2) { score -= 18; cons.push("Oily or fried - hard on the heart"); }
          if (item.sodium > 900) { score -= 12; cons.push("High salt content"); }
          if (item.fat > 30) { score -= 10; cons.push("High fat"); }
          if (has("red-meat")) { score -= 6; cons.push("Red meat - eat sparingly"); }
          if (item.fiber >= 6) { score += 8; pros.push("Fibre-rich, heart friendly"); }
          if (has("grilled") || has("light") || has("soup")) { score += 8; pros.push("Light cooking style"); }
          if (item.oil === 0) { score += 4; }
          break;
        case "bp":
          if (item.sodium > 1000) { score -= 24; cons.push(`Very high sodium (${item.sodium} mg)`); }
          else if (item.sodium > 700) { score -= 12; cons.push(`High sodium (${item.sodium} mg)`); }
          else if (item.sodium < 400) { score += 8; pros.push(`Low sodium (${item.sodium} mg)`); }
          if (has("pickled") || has("processed")) { score -= 8; cons.push("Salty / processed"); }
          break;
        case "diabetes":
          if (item.sugar > 15) { score -= 28; cons.push(`High sugar (${item.sugar} g)`); }
          else if (item.sugar > 8) { score -= 12; cons.push(`Moderate sugar (${item.sugar} g)`); }
          else if (item.sugar <= 4) { score += 8; pros.push("Low sugar"); }
          if (item.carbs > 70) { score -= 14; cons.push(`Heavy on carbs (${item.carbs} g)`); }
          if (item.fiber >= 6) { score += 8; pros.push("Fibre slows sugar spikes"); }
          if (item.protein >= 25) { score += 6; pros.push("Good protein balance"); }
          if (has("dessert")) { score -= 8; }
          break;
        case "cholesterol":
          if (has("fried") || item.oil >= 3) { score -= 18; cons.push("Deep-fried / very oily"); }
          if (item.fat > 28) { score -= 10; cons.push("High fat"); }
          if (has("dairy-rich")) { score -= 8; cons.push("Rich in saturated fat (cream / butter)"); }
          if (item.fiber >= 6) { score += 8; pros.push("Fibre helps lower cholesterol"); }
          if (has("grilled") || has("steamed")) { score += 8; pros.push("Grilled / steamed"); }
          break;
        case "stomach":
          if (item.spice >= 2) { score -= 22; cons.push("Too spicy for a sensitive stomach"); }
          else if (item.spice === 1) { score -= 6; }
          if (item.oil >= 2) { score -= 16; cons.push("Oily food can irritate the stomach"); }
          if (has("raw")) { score -= 10; cons.push("Raw ingredients"); }
          if (has("bland") || has("light")) { score += 14; pros.push("Bland and gentle on the stomach"); }
          if (has("soup") || has("probiotic")) { score += 6; pros.push("Soothing / easy to digest"); }
          break;
        case "nausea":
          if (item.oil >= 2) { score -= 18; cons.push("Greasy - can worsen nausea"); }
          if (item.spice >= 2) { score -= 16; cons.push("Strong spice can trigger nausea"); }
          if (has("strong-smell")) { score -= 8; cons.push("Strong aroma"); }
          if (has("ginger") || has("hydrating")) { score += 14; pros.push("Settles nausea & hydrates"); }
          if (has("bland") || has("light")) { score += 12; pros.push("Light and easy to keep down"); }
          if (item.calories > 650) { score -= 8; cons.push("Heavy meal"); }
          break;
        case "acidity":
          if (item.spice >= 1) { score -= item.spice * 8; if (item.spice >= 2) cons.push("Spice triggers acid reflux"); }
          if (item.oil >= 2) { score -= 14; cons.push("Oily food worsens reflux"); }
          if (has("caffeine")) { score -= 18; cons.push("Caffeine triggers acidity"); }
          if (has("citrus")) { score -= 10; cons.push("Citrus is acidic"); }
          if (has("bland") || has("light")) { score += 10; pros.push("Gentle, low-acid choice"); }
          if (has("cooling")) { score += 8; pros.push("Cooling for the stomach"); }
          break;
        case "kidney":
          if (item.sodium > 800) { score -= 18; cons.push("High sodium - strains kidneys"); }
          if (item.protein > 40) { score -= 12; cons.push("Very high protein load"); }
          if (item.sodium < 400) { score += 8; pros.push("Kidney friendly sodium level"); }
          break;
        case "weightloss":
          if (item.calories > 700) { score -= 20; cons.push(`Heavy (${item.calories} kcal)`); }
          else if (item.calories > 500) { score -= 8; }
          else if (item.calories < 350) { score += 8; pros.push(`Light (${item.calories} kcal)`); }
          if (item.protein >= 25 && item.calories < 550) { score += 10; pros.push("Lean protein, keeps you full"); }
          if (item.oil >= 2) { score -= 8; }
          if (item.sugar > 15) { score -= 8; cons.push("Sugary"); }
          break;
      }
    }
  }

  score = Math.max(0, Math.min(100, score));
  let verdict: Verdict = score >= 78 ? "best" : score >= 58 ? "good" : score >= 40 ? "caution" : "avoid";
  if (blocked) {
    verdict = "avoid";
    score = Math.min(score, 10);
  }
  return {
    score,
    verdict,
    pros: Array.from(new Set(pros)).slice(0, 3),
    cons: Array.from(new Set(cons)).slice(0, 3),
    blocked,
  };
}

export type MealPlan = {
  items: { item: NutriItem; evaluation: Evaluation; role: string }[];
  totals: { calories: number; protein: number; carbs: number; fat: number; sodium: number; sugar: number; price: number };
  budget: number;
};

const ROLE_ORDER: { role: string; categories: string[]; minScore: number }[] = [
  { role: "Starter", categories: ["Soups & Starters"], minScore: 58 },
  { role: "Main", categories: ["Mains"], minScore: 40 },
  { role: "Side", categories: ["Sides"], minScore: 70 },
  { role: "Drink", categories: ["Drinks"], minScore: 58 },
  { role: "Treat", categories: ["Desserts"], minScore: 70 },
];

export function calorieBudget(profile: Profile) {
  if (profile.mode !== "patient") return 1100;
  if (profile.conditions.includes("weightloss")) return 650;
  if (profile.conditions.includes("diabetes") || profile.conditions.includes("heart")) return 750;
  return 850;
}

export function buildMealPlan(items: NutriItem[], profile: Profile): MealPlan {
  const budget = calorieBudget(profile);
  const available = items.filter((i) => i.available);
  const picked: MealPlan["items"] = [];
  let calories = 0;

  for (const slot of ROLE_ORDER) {
    const ranked = available
      .filter((i) => slot.categories.includes(i.category))
      .map((item) => ({ item, evaluation: evaluate(item, profile) }))
      .filter((x) => !x.evaluation.blocked && x.evaluation.score >= slot.minScore)
      .sort((a, b) => b.evaluation.score - a.evaluation.score || a.item.calories - b.item.calories);
    const choice = ranked.find((r) => calories + r.item.calories <= budget);
    if (choice) {
      picked.push({ ...choice, role: slot.role });
      calories += choice.item.calories;
    }
  }

  const totals = picked.reduce(
    (t, p) => ({
      calories: t.calories + p.item.calories,
      protein: t.protein + p.item.protein,
      carbs: t.carbs + p.item.carbs,
      fat: t.fat + p.item.fat,
      sodium: t.sodium + p.item.sodium,
      sugar: t.sugar + p.item.sugar,
      price: t.price + p.item.price,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0, sodium: 0, sugar: 0, price: 0 },
  );
  return { items: picked, totals, budget };
}

// Maps free text ("I feel sick and my sugar is high") to conditions.
export function inferConditions(text: string): ConditionId[] {
  const t = text.toLowerCase();
  const map: [RegExp, ConditionId][] = [
    [/heart|cardiac|chest/, "heart"],
    [/\bbp\b|blood pressure|hypertens/, "bp"],
    [/sugar|diabet|insulin/, "diabetes"],
    [/cholesterol/, "cholesterol"],
    [/stomach|tummy|diarr|loose|gastro|indigest/, "stomach"],
    [/nause|vomit|queasy|sick/, "nausea"],
    [/acid|gerd|reflux|heartburn/, "acidity"],
    [/kidney|renal/, "kidney"],
    [/weight|diet|lose fat|slim/, "weightloss"],
  ];
  return map.filter(([re]) => re.test(t)).map(([, c]) => c);
}

export function conditionLabel(id: string) {
  return CONDITIONS.find((c) => c.id === id)?.label ?? id;
}

export function profileSummary(profile: Profile) {
  if (profile.mode === "healthy") return "Healthy & fit";
  const parts = profile.conditions.map(conditionLabel);
  if (profile.allergies.length) parts.push(`Allergy: ${profile.allergies.join(", ")}`);
  return parts.join(" · ") || "Patient (no condition selected)";
}
