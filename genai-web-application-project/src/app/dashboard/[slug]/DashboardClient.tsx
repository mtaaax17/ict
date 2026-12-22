"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";

type Item = {
  id: number; name: string; category: string; emoji: string; price: number; prepMinutes: number; calories: number;
  protein: number; available: boolean; isVeg: boolean;
};
type Dash = {
  restaurant: { name: string; slug: string; googleReviewUrl: string };
  stats: { todayTotal: number; todayOrders: number; avgTicket: number; online: number; cash: number; liveOrders: number; openRequests: number; avgRating: number };
  days: { date: string; label: string; total: number; orders: number }[];
  topItems: { name: string; qty: number; revenue: number }[];
  menu: Item[];
  tables: { id: number; number: number; seats: number }[];
  staff: { id: number; name: string; role: string; shift: string; tables: string }[];
  reviews: { id: number; customerName: string; rating: number; comment: string; postedToGoogle: boolean; createdAt: string }[];
};

const TABS = [
  ["overview", "📈 Overview"],
  ["menu", "🍽️ Menu"],
  ["tables", "🪑 Tables & QR"],
  ["staff", "👥 Staff"],
  ["reviews", "⭐ Reviews"],
] as const;

const EMPTY_ITEM = {
  name: "", category: "Mains", price: "", prepMinutes: "15", emoji: "🍽️", calories: "", protein: "", carbs: "", fat: "",
  sugar: "", sodium: "", fiber: "", spice: "0", oil: "0", isVeg: false, allergens: "", tags: "", description: "",
};

export default function DashboardClient({ slug }: { slug: string }) {
  const [data, setData] = useState<Dash | null>(null);
  const [auth, setAuth] = useState<"loading" | "yes" | "no">("loading");
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("overview");
  const [pin, setPin] = useState("");
  const [msg, setMsg] = useState("");
  const [origin, setOrigin] = useState("");
  const [newItem, setNewItem] = useState(EMPTY_ITEM);
  const [showAdd, setShowAdd] = useState(false);
  const [newTable, setNewTable] = useState({ number: "", seats: "4" });
  const [newStaff, setNewStaff] = useState({ name: "", role: "Waiter", shift: "Evening", tables: "" });
  const [gUrl, setGUrl] = useState("");

  const flash = (m: string) => {
    setMsg(m);
    setTimeout(() => setMsg(""), 2600);
  };

  const load = useCallback(async () => {
    const res = await fetch(`/api/owner/${slug}`, { cache: "no-store" });
    if (res.status === 401) return setAuth("no");
    if (!res.ok) return;
    const json: Dash = await res.json();
    setData(json);
    setGUrl((g) => g || json.restaurant.googleReviewUrl);
    setAuth("yes");
  }, [slug]);

  useEffect(() => {
    setOrigin(window.location.origin);
    load();
  }, [load]);

  useEffect(() => {
    if (auth !== "yes") return;
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, [auth, load]);

  const act = async (body: Record<string, unknown>, ok?: string) => {
    const res = await fetch(`/api/owner/${slug}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const json = await res.json();
    if (!res.ok) {
      flash(json.error || "Something went wrong");
      return false;
    }
    if (ok) flash(ok);
    await load();
    return true;
  };

  const login = async () => {
    const res = await fetch(`/api/owner/${slug}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "login", pin }) });
    const json = await res.json();
    if (!res.ok) return flash(json.error || "Login failed");
    await load();
  };

  if (auth === "loading") return <div className="grid min-h-screen place-items-center text-forest">Loading dashboard…</div>;

  if (auth === "no" || !data) {
    return (
      <div className="hero-bg grid min-h-screen place-items-center p-6">
        <div className="card pop w-full max-w-sm p-7 text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-forest text-2xl">🔐</div>
          <h1 className="font-display mt-4 text-2xl font-bold text-forest">Owner dashboard</h1>
          <p className="mt-1 text-sm text-ink/60">Enter your restaurant PIN. Demo PIN: <b>1234</b></p>
          <input className="input mt-4 text-center text-lg tracking-[0.4em]" type="password" inputMode="numeric" maxLength={8} value={pin} onChange={(e) => setPin(e.target.value)} onKeyDown={(e) => e.key === "Enter" && login()} placeholder="••••" />
          <button className="btn btn-primary mt-3 w-full" onClick={login}>Unlock</button>
          <Link href="/" className="mt-3 block text-sm text-forest-2">← Back home</Link>
          {msg && <p className="mt-3 text-sm font-semibold text-red-600">{msg}</p>}
        </div>
      </div>
    );
  }

  const { stats, days } = data;
  const maxDay = Math.max(1, ...days.map((d) => d.total));
  const categories = Array.from(new Set(data.menu.map((m) => m.category)));
  const field = (k: keyof typeof EMPTY_ITEM, label: string, type = "text", cls = "") => (
    <label className={`block text-xs font-semibold text-ink/70 ${cls}`}>
      {label}
      <input className="input mt-1" type={type} value={String(newItem[k])} onChange={(e) => setNewItem({ ...newItem, [k]: e.target.value })} />
    </label>
  );

  return (
    <div className="min-h-screen">
      <header className="bg-forest text-white no-print">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4">
          <div>
            <p className="text-xs uppercase tracking-widest text-saffron">Owner dashboard</p>
            <h1 className="font-display text-2xl font-bold">{data.restaurant.name}</h1>
          </div>
          <div className="flex flex-wrap gap-2 text-sm">
            <Link href={`/kitchen/${slug}`} className="btn !bg-white/10 text-white hover:!bg-white/20">👨‍🍳 Kitchen screen{stats.liveOrders ? ` (${stats.liveOrders})` : ""}</Link>
            <Link href={`/r/${slug}?table=5`} className="btn !bg-white/10 text-white hover:!bg-white/20">📱 Diner view</Link>
            <button className="btn btn-accent" onClick={async () => { await act({ action: "logout" }); setAuth("no"); setData(null); }}>Log out</button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4">
          {TABS.map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className={`whitespace-nowrap rounded-t-xl px-4 py-2.5 text-sm font-semibold ${tab === k ? "bg-cream text-forest" : "text-white/70 hover:text-white"}`}>{l}</button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 p-5">
        {tab === "overview" && (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                ["Today's sales", `Rs ${stats.todayTotal.toLocaleString()}`, "💰"],
                ["Orders today", String(stats.todayOrders), "🧾"],
                ["Avg. ticket", `Rs ${stats.avgTicket}`, "📊"],
                ["Avg. rating", stats.avgRating ? stats.avgRating.toFixed(1) + " ★" : "-", "⭐"],
              ].map(([k, v, e]) => (
                <div key={k} className="card p-4"><p className="text-2xl">{e}</p><p className="mt-1 text-2xl font-bold text-forest">{v}</p><p className="text-xs text-ink/60">{k}</p></div>
              ))}
            </div>
            <div className="grid gap-4 lg:grid-cols-3">
              <section className="card p-5 lg:col-span-2">
                <h2 className="font-semibold">Last 7 days · sales</h2>
                <div className="mt-4 flex h-44 items-end gap-3">
                  {days.map((d) => (
                    <div key={d.date} className="flex flex-1 flex-col items-center gap-1">
                      <span className="text-[10px] text-ink/60">{d.total ? `${Math.round(d.total / 100) / 10}k` : ""}</span>
                      <div className="w-full rounded-t-lg bg-gradient-to-t from-forest to-forest-2" style={{ height: `${Math.max(4, (d.total / maxDay) * 100)}%` }} title={`${d.orders} orders`} />
                      <span className="text-xs font-medium">{d.label}</span>
                    </div>
                  ))}
                </div>
              </section>
              <section className="card p-5">
                <h2 className="font-semibold">Live right now</h2>
                <div className="mt-3 space-y-2 text-sm">
                  <p className="flex justify-between rounded-xl bg-amber-50 p-3"><span>🔥 Orders in kitchen</span><b>{stats.liveOrders}</b></p>
                  <p className="flex justify-between rounded-xl bg-rose-50 p-3"><span>🔔 Waiter / bill requests</span><b>{stats.openRequests}</b></p>
                  <p className="flex justify-between rounded-xl bg-mist p-3"><span>📱 Online today</span><b>Rs {stats.online}</b></p>
                  <p className="flex justify-between rounded-xl bg-mist p-3"><span>💵 Cash today</span><b>Rs {stats.cash}</b></p>
                </div>
              </section>
            </div>
            <section className="card p-5">
              <h2 className="font-semibold">🏆 Best sellers (7 days)</h2>
              <ul className="mt-3 divide-y divide-forest/10 text-sm">
                {data.topItems.map((t, i) => (
                  <li key={t.name} className="flex items-center justify-between py-2"><span>{i + 1}. {t.name}</span><span className="text-ink/60">{t.qty} sold · Rs {t.revenue.toLocaleString()}</span></li>
                ))}
                {data.topItems.length === 0 && <li className="py-2 text-ink/50">No sales yet.</li>}
              </ul>
            </section>
          </>
        )}

        {tab === "menu" && (
          <>
            <div className="flex items-center justify-between">
              <p className="text-sm text-ink/70">Edit prices, prep time and availability. Changes appear on diners&apos; menus instantly.</p>
              <button className="btn btn-primary" onClick={() => setShowAdd(!showAdd)}>{showAdd ? "Close" : "+ Add dish"}</button>
            </div>
            {showAdd && (
              <section className="card pop space-y-3 p-5">
                <h2 className="font-semibold">New dish</h2>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  {field("name", "Name", "text", "col-span-2")}
                  <label className="block text-xs font-semibold text-ink/70">Category
                    <select className="input mt-1" value={newItem.category} onChange={(e) => setNewItem({ ...newItem, category: e.target.value })}>
                      {Array.from(new Set(["Soups & Starters", "Mains", "Sides", "Desserts", "Drinks", ...categories])).map((c) => <option key={c}>{c}</option>)}
                    </select>
                  </label>
                  {field("emoji", "Emoji")}
                  {field("price", "Price (Rs)", "number")}
                  {field("prepMinutes", "Prep (min)", "number")}
                  {field("description", "Description", "text", "col-span-2")}
                </div>
                <p className="text-xs font-semibold text-forest-2">🧠 Nutrition data powers the AI health match</p>
                <div className="grid grid-cols-3 gap-3 md:grid-cols-6">
                  {field("calories", "Calories", "number")}{field("protein", "Protein g", "number")}{field("carbs", "Carbs g", "number")}
                  {field("fat", "Fat g", "number")}{field("sugar", "Sugar g", "number")}{field("sodium", "Sodium mg", "number")}
                  {field("fiber", "Fibre g", "number")}
                  <label className="block text-xs font-semibold text-ink/70">Spice (0-3)
                    <select className="input mt-1" value={newItem.spice} onChange={(e) => setNewItem({ ...newItem, spice: e.target.value })}>{[0, 1, 2, 3].map((n) => <option key={n}>{n}</option>)}</select>
                  </label>
                  <label className="block text-xs font-semibold text-ink/70">Oil (0-3)
                    <select className="input mt-1" value={newItem.oil} onChange={(e) => setNewItem({ ...newItem, oil: e.target.value })}>{[0, 1, 2, 3].map((n) => <option key={n}>{n}</option>)}</select>
                  </label>
                  {field("allergens", "Allergens (csv)", "text", "col-span-2")}
                  {field("tags", "Tags (csv: grilled, fried, light…)", "text", "col-span-3")}
                </div>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={newItem.isVeg} onChange={(e) => setNewItem({ ...newItem, isVeg: e.target.checked })} /> Vegetarian</label>
                <button className="btn btn-primary" onClick={async () => { if (await act({ action: "addItem", ...newItem }, "Dish added")) { setNewItem(EMPTY_ITEM); setShowAdd(false); } }}>Save dish</button>
              </section>
            )}
            <section className="card overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="bg-mist text-left text-xs uppercase text-forest"><tr><th className="p-3">Dish</th><th className="p-3">Price (Rs)</th><th className="p-3">Prep (min)</th><th className="p-3">Nutrition</th><th className="p-3">Available</th><th className="p-3" /></tr></thead>
                <tbody>
                  {data.menu.map((m) => (
                    <tr key={m.id} className="border-t border-forest/10">
                      <td className="p-3"><span className="mr-2">{m.emoji}</span><b>{m.name}</b><span className="block text-xs text-ink/50">{m.category}</span></td>
                      <td className="p-3"><input className="input !w-24" type="number" min={0} defaultValue={m.price} onBlur={(e) => Number(e.target.value) !== m.price && act({ action: "updateItem", id: m.id, price: e.target.value }, "Price updated")} /></td>
                      <td className="p-3"><input className="input !w-20" type="number" min={1} defaultValue={m.prepMinutes} onBlur={(e) => Number(e.target.value) !== m.prepMinutes && act({ action: "updateItem", id: m.id, prepMinutes: e.target.value }, "Prep time updated")} /></td>
                      <td className="p-3 text-xs text-ink/60">{m.calories} kcal · {m.protein}g P</td>
                      <td className="p-3">
                        <button onClick={() => act({ action: "updateItem", id: m.id, available: !m.available }, m.available ? "Marked sold out" : "Back on the menu")} className={`relative h-6 w-11 rounded-full transition ${m.available ? "bg-emerald-500" : "bg-stone-300"}`} aria-label="toggle availability">
                          <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${m.available ? "left-[22px]" : "left-0.5"}`} />
                        </button>
                      </td>
                      <td className="p-3"><button className="btn btn-danger !px-3 !py-1" onClick={() => confirm(`Delete ${m.name}?`) && act({ action: "deleteItem", id: m.id }, "Dish deleted")}>Delete</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </>
        )}

        {tab === "tables" && (
          <>
            <section className="card no-print flex flex-wrap items-end gap-3 p-5">
              <label className="text-xs font-semibold">Table #<input className="input mt-1 !w-24" type="number" value={newTable.number} onChange={(e) => setNewTable({ ...newTable, number: e.target.value })} /></label>
              <label className="text-xs font-semibold">Seats<input className="input mt-1 !w-24" type="number" value={newTable.seats} onChange={(e) => setNewTable({ ...newTable, seats: e.target.value })} /></label>
              <button className="btn btn-primary" onClick={async () => { if (await act({ action: "addTable", ...newTable }, "Table added")) setNewTable({ number: "", seats: "4" }); }}>Add table</button>
              <button className="btn btn-ghost ml-auto" onClick={() => window.print()}>🖨️ Print all QR codes</button>
            </section>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
              {data.tables.map((t) => (
                <div key={t.id} className="card p-4 text-center">
                  <p className="font-display text-lg font-bold text-forest">Table {t.number}</p>
                  {origin && <div className="mx-auto mt-2 w-fit rounded-xl bg-white p-2"><QRCodeSVG value={`${origin}/r/${slug}?table=${t.number}`} size={120} fgColor="#0f3d2e" /></div>}
                  <p className="mt-1 text-xs text-ink/60">Scan to see the smart menu · {t.seats} seats</p>
                  <button className="no-print mt-2 text-xs font-semibold text-red-600" onClick={() => confirm(`Remove table ${t.number}?`) && act({ action: "deleteTable", id: t.id })}>Remove</button>
                </div>
              ))}
            </div>
          </>
        )}

        {tab === "staff" && (
          <>
            <section className="card flex flex-wrap items-end gap-3 p-5">
              <label className="text-xs font-semibold">Name<input className="input mt-1" value={newStaff.name} onChange={(e) => setNewStaff({ ...newStaff, name: e.target.value })} /></label>
              <label className="text-xs font-semibold">Role
                <select className="input mt-1" value={newStaff.role} onChange={(e) => setNewStaff({ ...newStaff, role: e.target.value })}>{["Waiter", "Head Chef", "Cook", "Cashier", "Manager", "Cleaner"].map((r) => <option key={r}>{r}</option>)}</select>
              </label>
              <label className="text-xs font-semibold">Shift
                <select className="input mt-1" value={newStaff.shift} onChange={(e) => setNewStaff({ ...newStaff, shift: e.target.value })}>{["Morning", "Evening", "Night", "Full day"].map((r) => <option key={r}>{r}</option>)}</select>
              </label>
              <label className="text-xs font-semibold">Tables<input className="input mt-1 !w-28" placeholder="e.g. 1-4" value={newStaff.tables} onChange={(e) => setNewStaff({ ...newStaff, tables: e.target.value })} /></label>
              <button className="btn btn-primary" onClick={async () => { if (await act({ action: "addStaff", ...newStaff }, "Staff added")) setNewStaff({ name: "", role: "Waiter", shift: "Evening", tables: "" }); }}>Add staff</button>
            </section>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {data.staff.map((s) => (
                <div key={s.id} className="card flex items-center gap-3 p-4">
                  <span className="grid h-11 w-11 place-items-center rounded-full bg-forest font-bold text-white">{s.name[0]}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{s.name}</p>
                    <p className="text-xs text-ink/60">{s.role} · {s.shift}{s.tables ? ` · Tables ${s.tables}` : ""}</p>
                  </div>
                  <button className="text-xs font-semibold text-red-600" onClick={() => confirm(`Remove ${s.name}?`) && act({ action: "deleteStaff", id: s.id }, "Staff removed")}>Remove</button>
                </div>
              ))}
            </div>
          </>
        )}

        {tab === "reviews" && (
          <>
            <section className="card flex flex-wrap items-end gap-3 p-5">
              <label className="min-w-[260px] flex-1 text-xs font-semibold">Your Google review link
                <input className="input mt-1" value={gUrl} onChange={(e) => setGUrl(e.target.value)} placeholder="https://g.page/r/…/review" />
              </label>
              <button className="btn btn-primary" onClick={() => act({ action: "updateRestaurant", googleReviewUrl: gUrl }, "Google link saved")}>Save</button>
            </section>
            <div className="space-y-3">
              {data.reviews.map((r) => (
                <div key={r.id} className="card flex flex-wrap items-start justify-between gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-saffron">{"★".repeat(r.rating)}<span className="text-stone-300">{"★".repeat(5 - r.rating)}</span> <b className="ml-2 text-ink">{r.customerName}</b> <span className="text-xs text-ink/50">{new Date(r.createdAt).toLocaleDateString()}</span></p>
                    <p className="mt-1 text-sm">{r.comment || <i className="text-ink/40">No comment</i>}</p>
                  </div>
                  {r.postedToGoogle ? (
                    <span className="chip bg-emerald-100 text-emerald-800">✓ On Google</span>
                  ) : (
                    <button className="btn btn-accent" onClick={async () => {
                      try { await navigator.clipboard.writeText(`${"⭐".repeat(r.rating)} ${r.comment}`); } catch { /* ignore */ }
                      if (gUrl) window.open(gUrl, "_blank", "noopener");
                      act({ action: "markPosted", id: r.id }, "Review copied. Paste it on Google!");
                    }}>Post to Google</button>
                  )}
                </div>
              ))}
              {data.reviews.length === 0 && <p className="card p-6 text-center text-ink/60">No reviews yet.</p>}
            </div>
          </>
        )}
      </main>
      {msg && <div className="pop fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white shadow-xl">{msg}</div>}
    </div>
  );
}
