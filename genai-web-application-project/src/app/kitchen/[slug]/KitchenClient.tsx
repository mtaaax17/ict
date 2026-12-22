"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";

type KOrder = {
  id: number;
  tableNumber: number;
  customerName: string;
  status: string;
  notes: string;
  healthNote: string;
  paymentMethod: string;
  total: number;
  createdAt: string;
  items: { id: number; name: string; qty: number }[];
};
type KRequest = { id: number; tableNumber: number; type: string; paymentMethod: string; createdAt: string };
type KData = { restaurant: { name: string }; orders: KOrder[]; requests: KRequest[]; recentServed: KOrder[] };

const NEXT: Record<string, { to: string; label: string }> = {
  placed: { to: "preparing", label: "Start cooking" },
  preparing: { to: "ready", label: "Mark ready" },
  ready: { to: "served", label: "Mark served" },
};

const mins = (iso: string, now: number) => Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));

function beep() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = 880;
    gain.gain.value = 0.08;
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  } catch {
    /* audio blocked */
  }
}

export default function KitchenClient({ slug }: { slug: string }) {
  const [data, setData] = useState<KData | null>(null);
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const seen = useRef<number>(-1);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/kitchen/${slug}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load");
      setData(json);
      setError("");
      const signal = json.orders.length + json.requests.length;
      if (seen.current >= 0 && signal > seen.current) beep();
      seen.current = signal;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    }
  }, [slug]);

  useEffect(() => {
    load();
    const t = setInterval(() => {
      load();
      setNow(Date.now());
    }, 3000);
    return () => clearInterval(t);
  }, [load]);

  const advance = async (o: KOrder) => {
    const next = NEXT[o.status];
    if (!next) return;
    await fetch(`/api/orders/${o.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: next.to }) });
    load();
  };
  const cancel = async (o: KOrder) => {
    if (!confirm(`Cancel order #${o.id}?`)) return;
    await fetch(`/api/orders/${o.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "cancelled" }) });
    load();
  };
  const resolve = async (r: KRequest) => {
    await fetch(`/api/requests/${r.id}`, { method: "PATCH" });
    load();
  };

  if (error && !data) return <div className="grid min-h-screen place-items-center text-lg font-semibold">😕 {error}</div>;
  if (!data) return <div className="grid min-h-screen place-items-center text-forest">Connecting to kitchen…</div>;

  const cols = [
    { key: "placed", title: "🆕 New orders", tone: "bg-amber-50" },
    { key: "preparing", title: "🔥 Cooking", tone: "bg-orange-50" },
    { key: "ready", title: "🛎️ Ready to serve", tone: "bg-emerald-50" },
  ];

  return (
    <div className="min-h-screen bg-forest text-white">
      <header className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-saffron">Kitchen display</p>
          <h1 className="font-display text-2xl font-bold">{data.restaurant.name}</h1>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5"><span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" /> Live</span>
          <Link href="/" className="rounded-full bg-white/10 px-3 py-1.5 hover:bg-white/20">Home</Link>
        </div>
      </header>

      {data.requests.length > 0 && (
        <section className="mx-5 mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {data.requests.map((r) => (
            <div key={r.id} className={`flex items-center justify-between rounded-2xl p-4 text-ink ${r.type === "waiter" ? "pulse bg-saffron" : "bg-white"}`}>
              <div>
                <p className="text-lg font-bold">{r.type === "waiter" ? "🔔 Waiter needed" : "🧾 Bill requested"}</p>
                <p className="text-sm">Table {r.tableNumber}{r.type === "bill" ? ` · ${r.paymentMethod === "online" ? "online" : "cash/card"}` : ""} · {mins(r.createdAt, now)} min ago</p>
              </div>
              <button className="btn btn-primary" onClick={() => resolve(r)}>{r.type === "waiter" ? "Attended" : "Paid ✓"}</button>
            </div>
          ))}
        </section>
      )}

      <div className="grid gap-4 px-5 pb-10 lg:grid-cols-3">
        {cols.map((c) => {
          const list = data.orders.filter((o) => o.status === c.key);
          return (
            <section key={c.key} className="rounded-3xl bg-white/5 p-3">
              <h2 className="px-2 pb-2 font-semibold">{c.title} <span className="ml-1 rounded-full bg-white/15 px-2 text-sm">{list.length}</span></h2>
              <div className="space-y-3">
                {list.map((o) => {
                  const age = mins(o.createdAt, now);
                  return (
                    <div key={o.id} className={`rounded-2xl p-4 text-ink ${c.tone}`}>
                      <div className="flex items-center justify-between">
                        <p className="text-lg font-bold">Table {o.tableNumber} <span className="text-sm font-normal text-ink/60">#{o.id}</span></p>
                        <span className={`chip ${age > 15 ? "bg-red-100 text-red-700" : "bg-white text-ink/70"}`}>⏱ {age} min</span>
                      </div>
                      <ul className="mt-2 space-y-0.5 text-sm font-medium">
                        {o.items.map((i) => <li key={i.id}><b>{i.qty}×</b> {i.name}</li>)}
                      </ul>
                      {o.healthNote && o.healthNote !== "Healthy & fit" && (
                        <p className="mt-2 rounded-lg bg-rose-100 px-2 py-1 text-xs font-semibold text-rose-800">🩺 Diner profile: {o.healthNote}</p>
                      )}
                      {o.notes && <p className="mt-2 rounded-lg bg-white px-2 py-1 text-xs">📝 {o.notes}</p>}
                      <div className="mt-3 flex gap-2">
                        <button className="btn btn-primary flex-1" onClick={() => advance(o)}>{NEXT[o.status].label}</button>
                        {o.status === "placed" && <button className="btn btn-danger" onClick={() => cancel(o)}>Cancel</button>}
                      </div>
                    </div>
                  );
                })}
                {list.length === 0 && <p className="px-2 py-6 text-center text-sm text-white/40">Nothing here</p>}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
