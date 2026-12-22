"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ALLERGENS,
  CONDITIONS,
  DEFAULT_PROFILE,
  OIL_LABELS,
  SPICE_LABELS,
  calorieBudget,
  evaluate,
  profileSummary,
  type ConditionId,
  type Evaluation,
  type Profile,
  type Verdict,
} from "@/lib/health";
import type { MenuItem } from "@/lib/data";

type Props = {
  restaurant: { name: string; slug: string; tagline: string; cuisine: string };
  menu: MenuItem[];
  initialTable: number | null;
};

type Plan = {
  narrative: string;
  source: string;
  plan: { totals: { calories: number; protein: number; price: number; sodium: number; sugar: number }; items: { id: number; role: string; score: number; pros: string[] }[] };
  detectedConditions: string[];
};

const VERDICT_UI: Record<Verdict, { label: string; cls: string }> = {
  best: { label: "✨ Best for you", cls: "bg-emerald-100 text-emerald-800" },
  good: { label: "👍 Good choice", cls: "bg-lime-100 text-lime-800" },
  caution: { label: "⚠️ In moderation", cls: "bg-amber-100 text-amber-800" },
  avoid: { label: "⛔ Better avoid", cls: "bg-red-100 text-red-700" },
};

const CATEGORY_ORDER = ["Soups & Starters", "Mains", "Sides", "Desserts", "Drinks"];
const STORAGE_KEY = "dinewise_profile_v1";

export default function MenuClient({ restaurant, menu, initialTable }: Props) {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [ready, setReady] = useState(false);
  const [editing, setEditing] = useState(false);
  const [table, setTable] = useState<string>(initialTable ? String(initialTable) : "");
  const [cart, setCart] = useState<Record<number, number>>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [category, setCategory] = useState("All");
  const [vegOnly, setVegOnly] = useState(false);
  const [hideUnsafe, setHideUnsafe] = useState(false);
  const [toast, setToast] = useState("");
  const [note, setNote] = useState("");
  const [plan, setPlan] = useState<Plan | null>(null);
  const [planLoading, setPlanLoading] = useState(false);
  const [customer, setCustomer] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [payment, setPayment] = useState<"cash" | "online">("cash");
  const [placing, setPlacing] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setProfile({ ...DEFAULT_PROFILE, ...(JSON.parse(raw) as Profile) });
      if (!initialTable) {
        const t = localStorage.getItem("dinewise_table");
        if (t) setTable(t);
      }
    } catch {
      /* ignore corrupted storage */
    }
    setReady(true);
  }, [initialTable]);

  const flash = useCallback((m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 2800);
  }, []);

  const saveProfile = (p: Profile) => {
    setProfile(p);
    setPlan(null);
    setEditing(false);
    if (p.name && !customer) setCustomer(p.name);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
    } catch {
      /* storage unavailable */
    }
  };

  const evals = useMemo(() => {
    const m = new Map<number, Evaluation>();
    if (profile) for (const i of menu) m.set(i.id, evaluate(i, profile));
    return m;
  }, [menu, profile]);

  const isPatient = profile?.mode === "patient";
  const categories = useMemo(() => {
    const set = new Set(menu.map((m) => m.category));
    return ["All", ...CATEGORY_ORDER.filter((c) => set.has(c)), ...Array.from(set).filter((c) => !CATEGORY_ORDER.includes(c))];
  }, [menu]);

  const visible = useMemo(() => {
    let list = menu.filter((i) => (category === "All" || i.category === category) && (!vegOnly || i.isVeg));
    if (hideUnsafe && isPatient) list = list.filter((i) => (evals.get(i.id)?.verdict ?? "good") !== "avoid");
    if (isPatient) {
      list = [...list].sort((a, b) => {
        if (a.available !== b.available) return a.available ? -1 : 1;
        return (evals.get(b.id)?.score ?? 0) - (evals.get(a.id)?.score ?? 0);
      });
    }
    return list;
  }, [menu, category, vegOnly, hideUnsafe, isPatient, evals]);

  const cartLines = useMemo(
    () => menu.filter((m) => cart[m.id]).map((m) => ({ item: m, qty: cart[m.id] })),
    [menu, cart],
  );
  const count = cartLines.reduce((t, l) => t + l.qty, 0);
  const total = cartLines.reduce((t, l) => t + l.qty * l.item.price, 0);
  const meter = cartLines.reduce(
    (t, l) => ({
      calories: t.calories + l.qty * l.item.calories,
      protein: t.protein + l.qty * l.item.protein,
      sodium: t.sodium + l.qty * l.item.sodium,
      sugar: t.sugar + l.qty * l.item.sugar,
      fat: t.fat + l.qty * l.item.fat,
    }),
    { calories: 0, protein: 0, sodium: 0, sugar: 0, fat: 0 },
  );
  const prep = cartLines.length ? Math.max(...cartLines.map((l) => l.item.prepMinutes)) : 0;
  const budget = profile ? calorieBudget(profile) : 1100;
  const sodiumLimit = profile && isPatient && profile.conditions.some((c) => ["bp", "heart", "kidney"].includes(c)) ? 800 : 1500;
  const sugarLimit = profile && isPatient && profile.conditions.includes("diabetes") ? 15 : 35;
  const warnings: string[] = [];
  if (meter.calories > budget) warnings.push(`Calories (${meter.calories}) exceed your suggested ${budget} kcal per meal.`);
  if (meter.sodium > sodiumLimit) warnings.push(`Sodium is ${meter.sodium} mg, above the ${sodiumLimit} mg suggested for you.`);
  if (meter.sugar > sugarLimit) warnings.push(`Sugar is ${meter.sugar} g, above the ${sugarLimit} g suggested for you.`);
  for (const l of cartLines) {
    const e = evals.get(l.item.id);
    if (isPatient && e && e.verdict === "avoid") warnings.push(`${l.item.name} is flagged "avoid" for your profile.`);
  }

  const add = (id: number, d = 1) =>
    setCart((c) => {
      const q = Math.max(0, (c[id] ?? 0) + d);
      const next = { ...c };
      if (q === 0) delete next[id];
      else next[id] = Math.min(q, 20);
      return next;
    });

  const askAI = async () => {
    if (!profile) return;
    setPlanLoading(true);
    try {
      const res = await fetch("/api/ai/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: restaurant.slug, profile, note }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "AI is unavailable");
      setPlan(json as Plan);
      const detected = (json as Plan).detectedConditions as ConditionId[];
      const merged = Array.from(new Set([...(profile.conditions ?? []), ...detected]));
      if (merged.length !== profile.conditions.length) {
        saveProfile({ ...profile, mode: "patient", conditions: merged });
        setPlan(json as Plan);
        flash("Added conditions from your message to your profile");
      }
    } catch (e) {
      flash(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setPlanLoading(false);
    }
  };

  const addPlan = () => {
    if (!plan) return;
    setCart((c) => {
      const n = { ...c };
      for (const p of plan.plan.items) n[p.id] = Math.max(n[p.id] ?? 0, 1);
      return n;
    });
    flash("AI meal added to your cart");
    setCartOpen(true);
  };

  const tableNum = Number(table);
  const tableOk = Number.isInteger(tableNum) && tableNum > 0;

  const persistTable = (v: string) => {
    setTable(v);
    try {
      localStorage.setItem("dinewise_table", v);
    } catch {
      /* ignore */
    }
  };

  const callService = async (type: "waiter" | "bill") => {
    if (!tableOk) return flash("Please enter your table number first");
    const res = await fetch("/api/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug: restaurant.slug, tableNumber: tableNum, type, paymentMethod: payment }),
    });
    flash(res.ok ? (type === "waiter" ? "🔔 Waiter has been notified" : "🧾 Bill requested") : "Could not send request");
  };

  const placeOrder = async () => {
    if (!tableOk) return flash("Please enter your table number");
    setPlacing(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: restaurant.slug,
          tableNumber: tableNum,
          customerName: customer || profile?.name || "Guest",
          notes: orderNotes,
          healthNote: profile ? profileSummary(profile) : "",
          paymentMethod: payment,
          items: cartLines.map((l) => ({ id: l.item.id, qty: l.qty })),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not place order");
      router.push(`/order/${json.id}`);
    } catch (e) {
      flash(e instanceof Error ? e.message : "Something went wrong");
      setPlacing(false);
    }
  };

  if (!ready) return <div className="grid min-h-screen place-items-center text-forest">Loading menu…</div>;

  return (
    <div className="pb-28">
      {(!profile || editing) && <Onboarding initial={profile ?? DEFAULT_PROFILE} onSave={saveProfile} onClose={profile ? () => setEditing(false) : undefined} />}

      <header className="hero-bg text-white">
        <div className="mx-auto max-w-3xl px-4 pb-6 pt-4">
          <div className="flex items-center justify-between">
            <a href="/" className="flex items-center gap-2 text-sm font-semibold text-white/80">🍃 <span className="font-display">DineWise</span></a>
            <div className="flex items-center gap-2 text-xs">
              <label className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-1.5">
                Table
                <input
                  value={table}
                  onChange={(e) => persistTable(e.target.value.replace(/\D/g, "").slice(0, 3))}
                  placeholder="#"
                  inputMode="numeric"
                  className="w-9 rounded bg-transparent text-center font-bold text-saffron outline-none placeholder:text-white/40"
                />
              </label>
              <button onClick={() => callService("waiter")} className="rounded-full bg-saffron px-3 py-1.5 font-semibold text-forest">🔔 Waiter</button>
              <button onClick={() => callService("bill")} className="rounded-full bg-white/15 px-3 py-1.5 font-semibold">🧾 Bill</button>
            </div>
          </div>
          <h1 className="font-display mt-5 text-3xl font-bold">{restaurant.name}</h1>
          <p className="text-white/75">{restaurant.tagline} · {restaurant.cuisine}</p>
        </div>
      </header>

      <main className="mx-auto -mt-3 max-w-3xl space-y-4 px-4">
        {profile && (
          <section className="card flex items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-forest-2">
                {isPatient ? "Health-aware menu" : "Healthy & fit"}{profile.name ? ` · ${profile.name}` : ""}
              </p>
              <p className="truncate text-sm font-medium">{profileSummary(profile)}</p>
            </div>
            <button className="btn btn-ghost shrink-0" onClick={() => setEditing(true)}>Change</button>
          </section>
        )}

        {profile && (
          <section className="card overflow-hidden">
            <div className="bg-gradient-to-r from-forest to-forest-2 p-4 text-white">
              <p className="font-display text-lg font-bold">🧠 Ask DineWise AI</p>
              <p className="text-sm text-white/80">Tell it how you feel today, or just tap Build my meal.</p>
            </div>
            <div className="space-y-3 p-4">
              <div className="flex gap-2">
                <input
                  className="input"
                  maxLength={300}
                  placeholder={isPatient ? "e.g. I feel nauseous and my sugar is high" : "e.g. high protein dinner after the gym"}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && askAI()}
                />
                <button className="btn btn-primary shrink-0" disabled={planLoading} onClick={askAI}>{planLoading ? "Thinking…" : "Build my meal"}</button>
              </div>
              {plan && (
                <div className="pop space-y-3">
                  <p className="rounded-xl bg-mist p-3 text-sm leading-relaxed">{plan.narrative}</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {plan.plan.items.map((p) => {
                      const item = menu.find((m) => m.id === p.id);
                      if (!item) return null;
                      return (
                        <div key={p.id} className="flex items-center gap-3 rounded-xl border border-forest/10 bg-white p-2.5">
                          <span className="text-2xl">{item.emoji}</span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold">{item.name}</p>
                            <p className="text-xs text-ink/60">{p.role} · {item.calories} kcal</p>
                          </div>
                          <span className="chip bg-emerald-100 text-emerald-800">{p.score}</span>
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="text-ink/70">
                      <b>{plan.plan.totals.calories}</b> kcal · <b>{plan.plan.totals.protein}</b> g protein · Rs {plan.plan.totals.price}
                    </span>
                    <button className="btn btn-accent" onClick={addPlan} disabled={!plan.plan.items.length}>Add this meal to cart</button>
                  </div>
                  <p className="text-[11px] text-ink/50">{plan.source === "groq-llm" ? "Explained by Groq LLM · grounded in menu data" : "Explained by DineWise rule engine"}</p>
                </div>
              )}
            </div>
          </section>
        )}

        <div className="sticky top-0 z-10 -mx-4 space-y-2 bg-cream/95 px-4 py-3 backdrop-blur">
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {categories.map((c) => (
              <button
                key={c}
                onClick={() => setCategory(c)}
                className={`btn shrink-0 !py-1.5 ${category === c ? "btn-primary" : "btn-ghost"}`}
              >
                {c}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-4 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={vegOnly} onChange={(e) => setVegOnly(e.target.checked)} /> 🌱 Vegetarian</label>
            {isPatient && (
              <label className="flex items-center gap-2"><input type="checkbox" checked={hideUnsafe} onChange={(e) => setHideUnsafe(e.target.checked)} /> Hide dishes to avoid</label>
            )}
          </div>
        </div>

        <div className="space-y-3">
          {visible.map((item) => {
            const ev = evals.get(item.id);
            const qty = cart[item.id] ?? 0;
            const showHealth = isPatient && ev;
            return (
              <article key={item.id} className={`card p-4 ${!item.available ? "opacity-60" : ""} ${showHealth && ev.verdict === "avoid" ? "border-red-200" : ""}`}>
                <div className="flex gap-3">
                  <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-saffron-2 to-mist text-3xl">{item.emoji}</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold leading-tight">
                        <span className={`mr-1.5 inline-block h-2.5 w-2.5 rounded-sm border ${item.isVeg ? "border-green-600 bg-green-500" : "border-red-600 bg-red-500"}`} />
                        {item.name}
                      </h3>
                      <span className="shrink-0 font-bold text-forest">Rs {item.price}</span>
                    </div>
                    <p className="mt-0.5 text-sm text-ink/65">{item.description}</p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                  <span className="chip bg-orange-50 text-orange-800">🔥 {item.calories} kcal</span>
                  <span className="chip bg-sky-50 text-sky-800">💪 {item.protein}g protein</span>
                  <span className="chip bg-stone-100 text-stone-700">🫒 {OIL_LABELS[item.oil]}</span>
                  <span className="chip bg-rose-50 text-rose-700">🌶️ {SPICE_LABELS[item.spice]}</span>
                  <span className="chip bg-stone-100 text-stone-700">⏱ {item.prepMinutes} min</span>
                </div>
                <details className="mt-2 text-xs text-ink/70">
                  <summary className="cursor-pointer font-semibold text-forest-2">Full nutrition</summary>
                  <div className="mt-1 grid grid-cols-3 gap-1 sm:grid-cols-6">
                    {[["Carbs", `${item.carbs}g`], ["Fat", `${item.fat}g`], ["Sugar", `${item.sugar}g`], ["Fibre", `${item.fiber}g`], ["Sodium", `${item.sodium}mg`], ["Allergens", item.allergens || "none"]].map(([k, v]) => (
                      <div key={k} className="rounded-lg bg-cream p-1.5"><p className="text-[10px] uppercase text-ink/50">{k}</p><p className="font-semibold">{v}</p></div>
                    ))}
                  </div>
                </details>

                {showHealth && (
                  <div className="mt-3 rounded-xl bg-cream p-3">
                    <div className="flex items-center justify-between">
                      <span className={`chip ${ev.blocked ? "bg-red-100 text-red-700" : VERDICT_UI[ev.verdict].cls}`}>{ev.blocked ? "🚫 Contains your allergen" : VERDICT_UI[ev.verdict].label}</span>
                      <span className="text-xs font-semibold text-ink/60">Match {ev.score}%</span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/10">
                      <div className={`h-full ${ev.score >= 78 ? "bg-emerald-500" : ev.score >= 58 ? "bg-lime-500" : ev.score >= 40 ? "bg-amber-500" : "bg-red-500"}`} style={{ width: `${ev.score}%` }} />
                    </div>
                    {(ev.pros.length > 0 || ev.cons.length > 0) && (
                      <ul className="mt-2 space-y-0.5 text-xs">
                        {ev.pros.map((p) => <li key={p} className="text-emerald-800">✓ {p}</li>)}
                        {ev.cons.map((p) => <li key={p} className="text-red-700">✕ {p}</li>)}
                      </ul>
                    )}
                  </div>
                )}

                <div className="mt-3 flex justify-end">
                  {!item.available ? (
                    <span className="chip bg-stone-200 text-stone-600">Sold out today</span>
                  ) : qty === 0 ? (
                    <button className="btn btn-primary" onClick={() => add(item.id)}>Add +</button>
                  ) : (
                    <div className="flex items-center gap-3 rounded-full bg-mist px-2 py-1">
                      <button className="grid h-8 w-8 place-items-center rounded-full bg-white font-bold" onClick={() => add(item.id, -1)}>−</button>
                      <span className="w-4 text-center font-bold">{qty}</span>
                      <button className="grid h-8 w-8 place-items-center rounded-full bg-forest font-bold text-white" onClick={() => add(item.id)}>+</button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
          {visible.length === 0 && <p className="card p-6 text-center text-ink/60">No dishes match these filters.</p>}
        </div>
        <p className="pb-4 text-center text-xs text-ink/50">Nutrition values are estimates. DineWise is not a substitute for medical advice.</p>
      </main>

      {count > 0 && !cartOpen && (
        <div className="fixed inset-x-0 bottom-0 z-20 p-3">
          <button onClick={() => setCartOpen(true)} className="pop mx-auto flex w-full max-w-3xl items-center justify-between rounded-2xl bg-forest px-5 py-4 font-semibold text-white shadow-2xl">
            <span className="flex items-center gap-2"><span className="grid h-7 w-7 place-items-center rounded-full bg-saffron text-sm text-forest">{count}</span> View cart</span>
            <span>Rs {total}</span>
          </button>
        </div>
      )}

      {cartOpen && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/50 sm:items-center" onClick={() => setCartOpen(false)}>
          <div className="pop max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-paper p-5 sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-forest">Your order</h2>
              <button className="btn btn-ghost !px-3 !py-1" onClick={() => setCartOpen(false)}>Close</button>
            </div>
            {cartLines.length === 0 ? (
              <p className="py-8 text-center text-ink/60">Your cart is empty.</p>
            ) : (
              <>
                <ul className="mt-3 divide-y divide-forest/10">
                  {cartLines.map((l) => (
                    <li key={l.item.id} className="flex items-center gap-3 py-2.5">
                      <span className="text-2xl">{l.item.emoji}</span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{l.item.name}</p>
                        <p className="text-xs text-ink/60">Rs {l.item.price} · {l.item.calories} kcal</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button className="grid h-7 w-7 place-items-center rounded-full bg-mist font-bold" onClick={() => add(l.item.id, -1)}>−</button>
                        <span className="w-4 text-center text-sm font-bold">{l.qty}</span>
                        <button className="grid h-7 w-7 place-items-center rounded-full bg-forest font-bold text-white" onClick={() => add(l.item.id)}>+</button>
                      </div>
                    </li>
                  ))}
                </ul>

                <div className="mt-3 rounded-2xl bg-cream p-3">
                  <p className="text-xs font-bold uppercase tracking-wide text-forest-2">📊 Meal meter</p>
                  <div className="mt-2 space-y-2">
                    <Meter label="Calories" value={meter.calories} max={budget} unit="kcal" />
                    <Meter label="Sodium" value={meter.sodium} max={sodiumLimit} unit="mg" />
                    <Meter label="Sugar" value={meter.sugar} max={sugarLimit} unit="g" />
                    <p className="text-xs text-ink/70">Protein: <b>{meter.protein} g</b> · Fat: <b>{meter.fat} g</b> · Est. ready in <b>~{prep + 2} min</b></p>
                  </div>
                  {warnings.length > 0 && (
                    <ul className="mt-2 space-y-1 rounded-xl bg-amber-50 p-2.5 text-xs text-amber-900">
                      {warnings.slice(0, 4).map((w) => <li key={w}>⚠️ {w}</li>)}
                    </ul>
                  )}
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2">
                  <input className="input" placeholder="Your name" value={customer} onChange={(e) => setCustomer(e.target.value)} maxLength={40} />
                  <input className="input" placeholder="Table #" inputMode="numeric" value={table} onChange={(e) => persistTable(e.target.value.replace(/\D/g, "").slice(0, 3))} />
                </div>
                <textarea className="input mt-2" rows={2} maxLength={300} placeholder="Special requests (e.g. less oil, no salt)" value={orderNotes} onChange={(e) => setOrderNotes(e.target.value)} />
                <div className="mt-3 flex gap-2 text-sm">
                  {(["cash", "online"] as const).map((p) => (
                    <button key={p} onClick={() => setPayment(p)} className={`btn flex-1 ${payment === p ? "btn-primary" : "btn-ghost"}`}>
                      {p === "cash" ? "💵 Pay at table" : "📱 Pay online"}
                    </button>
                  ))}
                </div>
                <button className="btn btn-accent mt-4 w-full !py-3 !text-base" disabled={placing} onClick={placeOrder}>
                  {placing ? "Sending to kitchen…" : `Place order · Rs ${total}`}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {toast && <div className="pop fixed left-1/2 top-4 z-50 -translate-x-1/2 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white shadow-xl">{toast}</div>}
    </div>
  );
}

function Meter({ label, value, max, unit }: { label: string; value: number; max: number; unit: string }) {
  const pct = Math.min(100, Math.round((value / max) * 100));
  const over = value > max;
  return (
    <div>
      <div className="flex justify-between text-xs"><span>{label}</span><span className={over ? "font-bold text-red-600" : ""}>{value} / {max} {unit}</span></div>
      <div className="mt-0.5 h-2 overflow-hidden rounded-full bg-black/10">
        <div className={`h-full rounded-full transition-all ${over ? "bg-red-500" : pct > 75 ? "bg-amber-500" : "bg-emerald-500"}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function Onboarding({ initial, onSave, onClose }: { initial: Profile; onSave: (p: Profile) => void; onClose?: () => void }) {
  const [step, setStep] = useState<"mode" | "details">(initial.mode === "patient" && onClose ? "details" : "mode");
  const [p, setP] = useState<Profile>(initial);
  const toggle = <T extends string>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-forest/80 backdrop-blur-sm sm:items-center">
      <div className="pop max-h-[94vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-paper p-6 sm:rounded-3xl">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-forest-2">🍃 DineWise profile</p>
            <h2 className="font-display mt-1 text-2xl font-bold text-forest">{step === "mode" ? "How are you today?" : "Tell us about your health"}</h2>
          </div>
          {onClose && <button className="btn btn-ghost !px-3 !py-1" onClick={onClose}>✕</button>}
        </div>

        <input className="input mt-4" placeholder="Your first name (optional)" maxLength={40} value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} />

        {step === "mode" ? (
          <div className="mt-4 grid gap-3">
            <button className="card p-5 text-left transition hover:border-forest" onClick={() => onSave({ ...p, mode: "healthy", conditions: [] })}>
              <span className="text-3xl">💪</span>
              <p className="mt-1 text-lg font-bold">I&apos;m healthy &amp; fit</p>
              <p className="text-sm text-ink/65">Show me the full menu with calories and protein.</p>
            </button>
            <button className="card p-5 text-left transition hover:border-forest" onClick={() => { setP({ ...p, mode: "patient" }); setStep("details"); }}>
              <span className="text-3xl">🩺</span>
              <p className="mt-1 text-lg font-bold">I have a health condition</p>
              <p className="text-sm text-ink/65">AI will pick and flag dishes that are safe for me.</p>
            </button>
          </div>
        ) : (
          <>
            <p className="mt-4 text-sm font-semibold">Select all that apply</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {CONDITIONS.map((c) => {
                const on = p.conditions.includes(c.id);
                return (
                  <button key={c.id} onClick={() => setP({ ...p, conditions: toggle(p.conditions, c.id) })} className={`rounded-2xl border p-3 text-left text-sm transition ${on ? "border-forest bg-forest text-white" : "border-forest/15 bg-white hover:bg-mist"}`}>
                    <span className="text-lg">{c.emoji}</span> <span className="font-semibold">{c.label}</span>
                    <span className={`block text-[11px] ${on ? "text-white/70" : "text-ink/55"}`}>{c.hint}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-4 text-sm font-semibold">Allergies</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {ALLERGENS.map((a) => {
                const on = p.allergies.includes(a);
                return (
                  <button key={a} onClick={() => setP({ ...p, allergies: toggle(p.allergies, a) })} className={`chip !px-3 !py-1.5 capitalize ${on ? "bg-coral text-white" : "bg-stone-100 text-stone-700"}`}>
                    {on ? "🚫" : "+"} {a}
                  </button>
                );
              })}
            </div>
            <div className="mt-6 flex gap-2">
              <button className="btn btn-ghost" onClick={() => setStep("mode")}>Back</button>
              <button className="btn btn-primary flex-1" onClick={() => onSave({ ...p, mode: "patient" })}>Show my personalised menu</button>
            </div>
            <p className="mt-3 text-center text-[11px] text-ink/50">Saved only on this device. Guidance only, not medical advice.</p>
          </>
        )}
      </div>
    </div>
  );
}
