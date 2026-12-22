"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type OrderData = {
  order: {
    id: number;
    tableNumber: number;
    status: string;
    total: number;
    customerName: string;
    paymentMethod: string;
    paymentStatus: string;
    notes: string;
    createdAt: string;
  };
  items: { id: number; name: string; qty: number; price: number; calories: number }[];
  restaurant: { name: string; slug: string; googleReviewUrl: string } | null;
  openRequests: string[];
  etaMinutes: number;
  ahead: number;
};

const STEPS = [
  { key: "placed", label: "Order received", icon: "📝" },
  { key: "preparing", label: "Being prepared", icon: "👨‍🍳" },
  { key: "ready", label: "Ready to serve", icon: "🛎️" },
  { key: "served", label: "Served. Enjoy!", icon: "😋" },
];

export default function OrderClient({ id }: { id: string }) {
  const [data, setData] = useState<OrderData | null>(null);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [payment, setPayment] = useState<"cash" | "online">("cash");
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [reviewDone, setReviewDone] = useState<{ url: string; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/orders/${id}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load");
      setData(json);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    }
  }, [id]);

  useEffect(() => {
    load();
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [load]);

  const flash = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 2800);
  };

  if (error && !data) {
    return (
      <div className="grid min-h-screen place-items-center p-6 text-center">
        <div><p className="text-xl font-bold">😕 {error}</p><Link href="/" className="btn btn-primary mt-4">Go home</Link></div>
      </div>
    );
  }
  if (!data) return <div className="grid min-h-screen place-items-center text-forest">Loading your order…</div>;

  const { order, restaurant } = data;
  const stepIdx = Math.max(0, STEPS.findIndex((s) => s.key === order.status));
  const cancelled = order.status === "cancelled";
  const menuHref = restaurant ? `/r/${restaurant.slug}?table=${order.tableNumber}` : "/";

  const request = async (type: "waiter" | "bill") => {
    if (!restaurant) return;
    const res = await fetch("/api/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug: restaurant.slug, tableNumber: order.tableNumber, type, paymentMethod: payment }),
    });
    flash(res.ok ? (type === "waiter" ? "🔔 Waiter is on the way" : "🧾 Bill requested, please wait a moment") : "Could not send request");
    load();
  };

  const submitReview = async () => {
    if (!restaurant) return;
    if (!rating) return flash("Please choose a star rating");
    const res = await fetch("/api/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug: restaurant.slug, rating, comment, customerName: order.customerName }),
    });
    const json = await res.json();
    if (!res.ok) return flash(json.error || "Could not submit review");
    setReviewDone({ url: json.googleReviewUrl, text: `${"⭐".repeat(rating)} ${comment}`.trim() });
  };

  const postToGoogle = async () => {
    if (!reviewDone) return;
    try {
      await navigator.clipboard.writeText(reviewDone.text);
      flash("Review copied. Paste it on Google!");
    } catch {
      /* clipboard may be blocked */
    }
    if (reviewDone.url) window.open(reviewDone.url, "_blank", "noopener");
  };

  return (
    <div className="mx-auto max-w-xl space-y-4 px-4 pb-16 pt-6">
      <div className="flex items-center justify-between">
        <Link href={menuHref} className="text-sm font-semibold text-forest-2">← Back to menu</Link>
        <span className="chip bg-mist text-forest">Table {order.tableNumber}</span>
      </div>

      <section className="hero-bg rounded-3xl p-6 text-white">
        <p className="text-sm text-white/70">{restaurant?.name} · Order #{order.id}</p>
        {cancelled ? (
          <h1 className="font-display mt-1 text-3xl font-bold">Order cancelled</h1>
        ) : (
          <>
            <h1 className="font-display mt-1 text-3xl font-bold">{STEPS[stepIdx].icon} {STEPS[stepIdx].label}</h1>
            {data.etaMinutes > 0 && order.status !== "served" && (
              <p className="mt-2 text-saffron-2">⏱ About <b>{data.etaMinutes} min</b> to go{data.ahead > 0 && order.status === "placed" ? ` · ${data.ahead} order(s) ahead` : ""}</p>
            )}
          </>
        )}
        {!cancelled && (
          <div className="mt-5 flex items-center">
            {STEPS.map((s, i) => (
              <div key={s.key} className="flex flex-1 items-center last:flex-none">
                <div className={`grid h-9 w-9 place-items-center rounded-full text-sm font-bold ${i <= stepIdx ? "bg-saffron text-forest" : "bg-white/15 text-white/60"} ${i === stepIdx && order.status !== "served" ? "pulse" : ""}`}>{i < stepIdx ? "✓" : i + 1}</div>
                {i < STEPS.length - 1 && <div className={`mx-1 h-1 flex-1 rounded ${i < stepIdx ? "bg-saffron" : "bg-white/15"}`} />}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card p-5">
        <h2 className="font-semibold">Your items</h2>
        <ul className="mt-2 divide-y divide-forest/10 text-sm">
          {data.items.map((i) => (
            <li key={i.id} className="flex justify-between py-2"><span>{i.qty} × {i.name}</span><span>Rs {i.qty * i.price}</span></li>
          ))}
        </ul>
        <div className="mt-2 flex justify-between border-t border-forest/10 pt-3 font-bold"><span>Total</span><span>Rs {order.total}</span></div>
        <p className="mt-1 text-xs text-ink/60">
          {data.items.reduce((t, i) => t + i.qty * i.calories, 0)} kcal total · Payment: {order.paymentMethod === "online" ? "Online" : "At table"} ·{" "}
          <b className={order.paymentStatus === "paid" ? "text-emerald-700" : "text-amber-700"}>{order.paymentStatus === "paid" ? "Paid ✓" : "Unpaid"}</b>
        </p>
      </section>

      {!cancelled && (
        <section className="card space-y-3 p-5">
          <h2 className="font-semibold">Need something?</h2>
          <div className="flex gap-2">
            <button className="btn btn-accent flex-1" onClick={() => request("waiter")} disabled={data.openRequests.includes("waiter")}>
              {data.openRequests.includes("waiter") ? "🔔 Waiter notified" : "🔔 Call waiter"}
            </button>
            <Link href={menuHref} className="btn btn-ghost flex-1">➕ Order more</Link>
          </div>
          {order.paymentStatus !== "paid" && (
            <div className="rounded-2xl bg-cream p-3">
              <p className="text-sm font-semibold">Ready to pay?</p>
              <div className="mt-2 flex gap-2 text-sm">
                {(["cash", "online"] as const).map((p) => (
                  <button key={p} onClick={() => setPayment(p)} className={`btn flex-1 ${payment === p ? "btn-primary" : "btn-ghost"}`}>{p === "cash" ? "💵 Cash / card" : "📱 Online"}</button>
                ))}
              </div>
              <button className="btn btn-primary mt-2 w-full" onClick={() => request("bill")} disabled={data.openRequests.includes("bill")}>
                {data.openRequests.includes("bill") ? "🧾 Bill on its way…" : "🧾 Request bill"}
              </button>
            </div>
          )}
        </section>
      )}

      {(order.status === "served" || order.paymentStatus === "paid") && (
        <section className="card p-5">
          <h2 className="font-display text-xl font-bold text-forest">How was your meal?</h2>
          {reviewDone ? (
            <div className="pop mt-2 space-y-3">
              <p className="text-sm">Thank you! 💚 Your feedback was shared with the owner.</p>
              {rating >= 4 && (
                <button className="btn btn-accent w-full" onClick={postToGoogle}>⭐ Also post on Google (copies your review)</button>
              )}
            </div>
          ) : (
            <>
              <div className="mt-2 flex gap-1 text-3xl">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button key={s} onClick={() => setRating(s)} className={s <= rating ? "text-saffron" : "text-stone-300"} aria-label={`${s} stars`}>★</button>
                ))}
              </div>
              <textarea className="input mt-3" rows={3} maxLength={600} placeholder="Compliments, suggestions, or what we could do better…" value={comment} onChange={(e) => setComment(e.target.value)} />
              <button className="btn btn-primary mt-3 w-full" onClick={submitReview}>Submit review</button>
            </>
          )}
        </section>
      )}

      {toast && <div className="pop fixed left-1/2 top-4 z-50 -translate-x-1/2 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white shadow-xl">{toast}</div>}
    </div>
  );
}
