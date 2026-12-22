import { db } from "@/db";
import {
  diningTables,
  menuItems,
  orders,
  orderItems,
  restaurants,
  reviews,
  staffMembers,
} from "@/db/schema";
import { eq } from "drizzle-orm";

type Seed = {
  name: string; description: string; category: string; emoji: string; price: number; prepMinutes: number;
  calories: number; protein: number; carbs: number; fat: number; sugar: number; sodium: number; fiber: number;
  spice: number; oil: number; isVeg: boolean; allergens: string; tags: string;
};

const S = "Soups & Starters";
const M = "Mains";
const SD = "Sides";
const D = "Desserts";
const DR = "Drinks";

const MENU: Seed[] = [
  { name: "Clear Chicken Soup", description: "Slow-simmered broth with shredded chicken, ginger and pepper.", category: S, emoji: "🍲", price: 350, prepMinutes: 8, calories: 120, protein: 14, carbs: 6, fat: 4, sugar: 2, sodium: 420, fiber: 1, spice: 0, oil: 0, isVeg: false, allergens: "", tags: "soup,light,bland,ginger" },
  { name: "Garden Vegetable Soup", description: "Seasonal vegetables in a light herb broth.", category: S, emoji: "🥣", price: 300, prepMinutes: 8, calories: 90, protein: 3, carbs: 15, fat: 2, sugar: 5, sodium: 330, fiber: 4, spice: 0, oil: 0, isVeg: true, allergens: "", tags: "soup,light,bland" },
  { name: "Hot & Sour Soup", description: "Peppery, tangy soup with chicken and mushrooms.", category: S, emoji: "🍜", price: 380, prepMinutes: 10, calories: 160, protein: 12, carbs: 14, fat: 6, sugar: 3, sodium: 980, fiber: 2, spice: 2, oil: 1, isVeg: false, allergens: "soy,egg", tags: "soup,processed,strong-smell" },
  { name: "Chicken Seekh Kebab", description: "Minced chicken skewers grilled over charcoal.", category: S, emoji: "🍢", price: 650, prepMinutes: 18, calories: 310, protein: 28, carbs: 6, fat: 19, sugar: 2, sodium: 720, fiber: 1, spice: 2, oil: 1, isVeg: false, allergens: "", tags: "grilled,high-protein" },
  { name: "Crispy Chicken Wings", description: "Double-fried wings tossed in hot sauce.", category: S, emoji: "🍗", price: 590, prepMinutes: 15, calories: 560, protein: 30, carbs: 22, fat: 36, sugar: 4, sodium: 1150, fiber: 1, spice: 3, oil: 3, isVeg: false, allergens: "gluten,egg", tags: "fried,strong-smell" },
  { name: "Fruit Chaat", description: "Seasonal fruits with a squeeze of lime and chaat masala.", category: S, emoji: "🍉", price: 320, prepMinutes: 5, calories: 140, protein: 2, carbs: 33, fat: 1, sugar: 22, sodium: 190, fiber: 5, spice: 1, oil: 0, isVeg: true, allergens: "", tags: "raw,hydrating,citrus" },
  { name: "Grilled Chicken Salad", description: "Herb chicken breast, greens, cucumber, olive oil & lemon dressing.", category: M, emoji: "🥗", price: 790, prepMinutes: 14, calories: 340, protein: 38, carbs: 14, fat: 14, sugar: 5, sodium: 360, fiber: 6, spice: 0, oil: 1, isVeg: false, allergens: "", tags: "grilled,light,high-protein,raw" },
  { name: "Steamed Fish & Veggies", description: "Fillet of river fish steamed with lemon, herbs and vegetables.", category: M, emoji: "🐟", price: 1090, prepMinutes: 20, calories: 290, protein: 34, carbs: 10, fat: 11, sugar: 3, sodium: 310, fiber: 5, spice: 0, oil: 0, isVeg: false, allergens: "fish", tags: "steamed,light,high-protein" },
  { name: "Daal Chawal", description: "Yellow lentils tempered gently with cumin, served over rice.", category: M, emoji: "🍛", price: 520, prepMinutes: 12, calories: 430, protein: 16, carbs: 72, fat: 8, sugar: 3, sodium: 380, fiber: 9, spice: 0, oil: 1, isVeg: true, allergens: "", tags: "bland,light" },
  { name: "Vegetable Khichdi", description: "Comfort rice-and-lentil porridge with a light ghee finish.", category: M, emoji: "🥘", price: 480, prepMinutes: 12, calories: 360, protein: 13, carbs: 58, fat: 8, sugar: 3, sodium: 340, fiber: 7, spice: 0, oil: 1, isVeg: true, allergens: "dairy", tags: "bland,light,probiotic" },
  { name: "Grilled Chicken Tikka", description: "Yogurt-marinated chicken leg, charred in the tandoor.", category: M, emoji: "🍖", price: 890, prepMinutes: 22, calories: 420, protein: 44, carbs: 8, fat: 23, sugar: 3, sodium: 780, fiber: 1, spice: 2, oil: 1, isVeg: false, allergens: "dairy", tags: "grilled,high-protein" },
  { name: "Chicken Karahi", description: "Wok-cooked chicken in tomato, ginger and green chilli.", category: M, emoji: "🍲", price: 1290, prepMinutes: 25, calories: 620, protein: 42, carbs: 12, fat: 44, sugar: 5, sodium: 1050, fiber: 3, spice: 3, oil: 3, isVeg: false, allergens: "", tags: "strong-smell" },
  { name: "Chicken Biryani", description: "Fragrant basmati layered with spiced chicken and fried onions.", category: M, emoji: "🍚", price: 780, prepMinutes: 20, calories: 780, protein: 32, carbs: 96, fat: 28, sugar: 4, sodium: 1120, fiber: 3, spice: 3, oil: 3, isVeg: false, allergens: "dairy", tags: "strong-smell" },
  { name: "Beef Nihari", description: "Overnight slow-cooked beef shank stew with rich oil-laden gravy.", category: M, emoji: "🥩", price: 1150, prepMinutes: 15, calories: 840, protein: 46, carbs: 22, fat: 62, sugar: 3, sodium: 1380, fiber: 2, spice: 3, oil: 3, isVeg: false, allergens: "gluten", tags: "red-meat,strong-smell" },
  { name: "Creamy Alfredo Pasta", description: "Fettuccine in parmesan cream sauce with chicken.", category: M, emoji: "🍝", price: 990, prepMinutes: 17, calories: 810, protein: 34, carbs: 78, fat: 40, sugar: 6, sodium: 1010, fiber: 4, spice: 0, oil: 2, isVeg: false, allergens: "gluten,dairy,egg", tags: "dairy-rich" },
  { name: "Zinger Burger", description: "Crispy fried chicken fillet, mayo, lettuce, sesame bun.", category: M, emoji: "🍔", price: 690, prepMinutes: 12, calories: 740, protein: 31, carbs: 62, fat: 38, sugar: 9, sodium: 1260, fiber: 3, spice: 2, oil: 3, isVeg: false, allergens: "gluten,egg,soy", tags: "fried,processed" },
  { name: "Palak Paneer", description: "Cottage cheese cubes in silky spinach gravy.", category: M, emoji: "🥬", price: 740, prepMinutes: 16, calories: 380, protein: 20, carbs: 12, fat: 28, sugar: 4, sodium: 640, fiber: 5, spice: 1, oil: 2, isVeg: true, allergens: "dairy", tags: "dairy-rich" },
  { name: "Plain Boiled Rice", description: "Steamed basmati rice.", category: SD, emoji: "🍚", price: 200, prepMinutes: 6, calories: 210, protein: 4, carbs: 46, fat: 0, sugar: 0, sodium: 5, fiber: 1, spice: 0, oil: 0, isVeg: true, allergens: "", tags: "bland,light" },
  { name: "Whole Wheat Roti", description: "Tandoor-baked whole wheat flatbread.", category: SD, emoji: "🫓", price: 60, prepMinutes: 5, calories: 110, protein: 4, carbs: 22, fat: 1, sugar: 1, sodium: 120, fiber: 4, spice: 0, oil: 0, isVeg: true, allergens: "gluten", tags: "whole-grain,light" },
  { name: "Masala Fries", description: "Crinkle-cut fries dusted in chaat masala.", category: SD, emoji: "🍟", price: 320, prepMinutes: 10, calories: 420, protein: 5, carbs: 52, fat: 22, sugar: 1, sodium: 640, fiber: 4, spice: 1, oil: 3, isVeg: true, allergens: "", tags: "fried" },
  { name: "Gulab Jamun", description: "Milk-solid dumplings in rose sugar syrup.", category: D, emoji: "🍩", price: 280, prepMinutes: 4, calories: 380, protein: 5, carbs: 62, fat: 14, sugar: 48, sodium: 90, fiber: 1, spice: 0, oil: 2, isVeg: true, allergens: "dairy,gluten,nuts", tags: "dessert,fried" },
  { name: "Kheer (Sugar-free)", description: "Creamy rice pudding sweetened with dates.", category: D, emoji: "🍮", price: 340, prepMinutes: 4, calories: 220, protein: 6, carbs: 32, fat: 7, sugar: 9, sodium: 70, fiber: 2, spice: 0, oil: 0, isVeg: true, allergens: "dairy,nuts", tags: "dessert,bland" },
  { name: "Chocolate Lava Cake", description: "Warm molten-centre chocolate cake with vanilla ice cream.", category: D, emoji: "🍫", price: 520, prepMinutes: 10, calories: 520, protein: 7, carbs: 60, fat: 28, sugar: 42, sodium: 210, fiber: 3, spice: 0, oil: 1, isVeg: true, allergens: "gluten,dairy,egg", tags: "dessert,dairy-rich" },
  { name: "Fresh Coconut Water", description: "Chilled, straight from the nariyal.", category: DR, emoji: "🥥", price: 250, prepMinutes: 2, calories: 60, protein: 1, carbs: 14, fat: 0, sugar: 9, sodium: 100, fiber: 0, spice: 0, oil: 0, isVeg: true, allergens: "", tags: "hydrating,light,cooling" },
  { name: "Ginger Lemon Tea", description: "Hot infusion of fresh ginger, honey-free, with a splash of lemon.", category: DR, emoji: "🍵", price: 180, prepMinutes: 4, calories: 12, protein: 0, carbs: 3, fat: 0, sugar: 1, sodium: 5, fiber: 0, spice: 0, oil: 0, isVeg: true, allergens: "", tags: "ginger,hydrating,light,citrus" },
  { name: "Mint Cucumber Cooler", description: "Muddled mint, cucumber and soda, no sugar added.", category: DR, emoji: "🥒", price: 260, prepMinutes: 3, calories: 25, protein: 0, carbs: 6, fat: 0, sugar: 2, sodium: 15, fiber: 1, spice: 0, oil: 0, isVeg: true, allergens: "", tags: "hydrating,light,cooling" },
  { name: "Sweet Lassi", description: "Thick yogurt shake with sugar and cardamom.", category: DR, emoji: "🥛", price: 290, prepMinutes: 3, calories: 310, protein: 8, carbs: 48, fat: 9, sugar: 38, sodium: 120, fiber: 0, spice: 0, oil: 0, isVeg: true, allergens: "dairy", tags: "dairy-rich,cooling,probiotic" },
  { name: "Cappuccino", description: "Double espresso with steamed milk foam.", category: DR, emoji: "☕", price: 340, prepMinutes: 5, calories: 120, protein: 6, carbs: 10, fat: 6, sugar: 9, sodium: 90, fiber: 0, spice: 0, oil: 0, isVeg: true, allergens: "dairy", tags: "caffeine" },
];

export const DEMO_SLUG = "saffron-and-sage";

export async function ensureSeeded() {
  const existing = await db.select().from(restaurants).where(eq(restaurants.slug, DEMO_SLUG)).limit(1);
  if (existing.length) return existing[0];

  const [r] = await db
    .insert(restaurants)
    .values({
      slug: DEMO_SLUG,
      name: "Saffron & Sage",
      tagline: "Desi soul. Mindful plates.",
      cuisine: "Pakistani · Continental · Healthy",
      googleReviewUrl: "https://www.google.com/maps/search/?api=1&query=Saffron+and+Sage+restaurant",
      ownerPin: "1234",
    })
    .returning();

  await db.insert(menuItems).values(MENU.map((m) => ({ ...m, restaurantId: r.id })));
  await db.insert(diningTables).values(
    Array.from({ length: 10 }, (_, i) => ({ restaurantId: r.id, number: i + 1, seats: i % 3 === 0 ? 2 : i % 3 === 1 ? 4 : 6 })),
  );
  await db.insert(staffMembers).values([
    { restaurantId: r.id, name: "Ayesha Khan", role: "Manager", shift: "Full day", tables: "" },
    { restaurantId: r.id, name: "Bilal Ahmed", role: "Waiter", shift: "Evening", tables: "1-4" },
    { restaurantId: r.id, name: "Sara Malik", role: "Waiter", shift: "Evening", tables: "5-8" },
    { restaurantId: r.id, name: "Chef Imran", role: "Head Chef", shift: "Full day", tables: "" },
    { restaurantId: r.id, name: "Hamza Ali", role: "Cashier", shift: "Evening", tables: "" },
  ]);
  await db.insert(reviews).values([
    { restaurantId: r.id, customerName: "Maryam", rating: 5, comment: "As a diabetic I loved that the app flagged the sugar in dessert and suggested a sugar-free kheer!", postedToGoogle: true },
    { restaurantId: r.id, customerName: "Usman", rating: 5, comment: "Ordering from the table was so quick. Food arrived exactly in the estimated time.", postedToGoogle: false },
    { restaurantId: r.id, customerName: "Fatima", rating: 4, comment: "Great healthy options, the allergy shield saved me from the nuts.", postedToGoogle: false },
  ]);

  // Historical sales so the dashboard has a meaningful chart.
  const items = await db.select().from(menuItems).where(eq(menuItems.restaurantId, r.id));
  const now = Date.now();
  for (let d = 6; d >= 0; d--) {
    const count = 6 + ((d * 5) % 7) + (d === 0 ? 0 : 4);
    for (let k = 0; k < count; k++) {
      const picks = [items[(d * 7 + k * 3) % items.length], items[(d * 5 + k * 11 + 2) % items.length]];
      const total = picks.reduce((t, p) => t + p.price, 0);
      const created = new Date(now - d * 86400000 - k * 1800000);
      const [o] = await db
        .insert(orders)
        .values({
          restaurantId: r.id,
          tableNumber: 1 + ((d + k) % 10),
          customerName: "Guest",
          status: "served",
          total,
          paymentMethod: k % 2 ? "online" : "cash",
          paymentStatus: "paid",
          createdAt: created,
        })
        .returning();
      await db.insert(orderItems).values(
        picks.map((p) => ({ orderId: o.id, menuItemId: p.id, name: p.name, qty: 1, price: p.price, calories: p.calories })),
      );
    }
  }
  return r;
}
