import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const restaurants = pgTable("restaurants", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  tagline: text("tagline").notNull().default(""),
  cuisine: text("cuisine").notNull().default(""),
  googleReviewUrl: text("google_review_url").notNull().default(""),
  ownerPin: text("owner_pin").notNull().default("1234"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const menuItems = pgTable("menu_items", {
  id: serial("id").primaryKey(),
  restaurantId: integer("restaurant_id").notNull(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  category: text("category").notNull(),
  emoji: text("emoji").notNull().default("🍽️"),
  price: integer("price").notNull(),
  prepMinutes: integer("prep_minutes").notNull().default(15),
  calories: integer("calories").notNull().default(0),
  protein: integer("protein").notNull().default(0),
  carbs: integer("carbs").notNull().default(0),
  fat: integer("fat").notNull().default(0),
  sugar: integer("sugar").notNull().default(0),
  sodium: integer("sodium").notNull().default(0),
  fiber: integer("fiber").notNull().default(0),
  spice: integer("spice").notNull().default(0),
  oil: integer("oil").notNull().default(0),
  isVeg: boolean("is_veg").notNull().default(false),
  available: boolean("available").notNull().default(true),
  allergens: text("allergens").notNull().default(""),
  tags: text("tags").notNull().default(""),
});

export const diningTables = pgTable("dining_tables", {
  id: serial("id").primaryKey(),
  restaurantId: integer("restaurant_id").notNull(),
  number: integer("number").notNull(),
  seats: integer("seats").notNull().default(4),
});

export const staffMembers = pgTable("staff_members", {
  id: serial("id").primaryKey(),
  restaurantId: integer("restaurant_id").notNull(),
  name: text("name").notNull(),
  role: text("role").notNull(),
  shift: text("shift").notNull().default("Evening"),
  tables: text("tables").notNull().default(""),
});

export const orders = pgTable("orders", {
  id: serial("id").primaryKey(),
  restaurantId: integer("restaurant_id").notNull(),
  tableNumber: integer("table_number").notNull(),
  customerName: text("customer_name").notNull().default("Guest"),
  status: text("status").notNull().default("placed"), // placed | preparing | ready | served | cancelled
  total: integer("total").notNull().default(0),
  notes: text("notes").notNull().default(""),
  healthNote: text("health_note").notNull().default(""),
  paymentMethod: text("payment_method").notNull().default("cash"),
  paymentStatus: text("payment_status").notNull().default("unpaid"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const orderItems = pgTable("order_items", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull(),
  menuItemId: integer("menu_item_id").notNull(),
  name: text("name").notNull(),
  qty: integer("qty").notNull(),
  price: integer("price").notNull(),
  calories: integer("calories").notNull().default(0),
});

export const serviceRequests = pgTable("service_requests", {
  id: serial("id").primaryKey(),
  restaurantId: integer("restaurant_id").notNull(),
  tableNumber: integer("table_number").notNull(),
  type: text("type").notNull(), // waiter | bill
  paymentMethod: text("payment_method").notNull().default(""),
  status: text("status").notNull().default("open"), // open | done
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const reviews = pgTable("reviews", {
  id: serial("id").primaryKey(),
  restaurantId: integer("restaurant_id").notNull(),
  customerName: text("customer_name").notNull().default("Guest"),
  rating: integer("rating").notNull(),
  comment: text("comment").notNull().default(""),
  postedToGoogle: boolean("posted_to_google").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
