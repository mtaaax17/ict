import Link from "next/link";
import { DEMO_SLUG, ensureSeeded } from "@/lib/seed";

export const dynamic = "force-dynamic";

const FEATURES = [
  { e: "🧠", t: "AI Health Match", d: "Every dish is scored for your heart, BP, sugar, stomach, nausea & more, with plain-English reasons." },
  { e: "🛡️", t: "Allergy Shield", d: "Dishes with your allergens are locked out automatically. No more guessing." },
  { e: "🥗", t: "Smart Meal Planner", d: "One tap builds a complete starter + main + drink within your calorie budget." },
  { e: "📊", t: "Live Meal Meter", d: "Your cart shows calories, protein, sodium and sugar and warns you before you order." },
  { e: "👨‍🍳", t: "Kitchen Screen", d: "Orders, waiter calls and bill requests flow to a live kitchen display in seconds." },
  { e: "⭐", t: "Review to Google", d: "Happy diners are nudged to post their review on Google in one tap." },
];

const STEPS = [
  { n: "1", t: "Scan the table QR", d: "No app download, the menu opens instantly in the browser." },
  { n: "2", t: "Tell us how you feel", d: "Healthy & fit, or a patient? Pick conditions and allergies once." },
  { n: "3", t: "Get AI picks", d: "Best, good, careful and avoid tags with calories, protein, oil and spice." },
  { n: "4", t: "Order & track", d: "Order from your seat, watch it cook, call the waiter, request the bill." },
];

export default async function Home() {
  await ensureSeeded();
  const demo = `/r/${DEMO_SLUG}?table=5`;
  return (
    <main>
      <header className="hero-bg text-white">
        <nav className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
          <div className="flex items-center gap-2 text-xl font-bold">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-saffron text-lg text-forest">🍃</span>
            <span className="font-display">DineWise</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Link href={`/kitchen/${DEMO_SLUG}`} className="hidden rounded-full px-3 py-1.5 text-white/80 hover:text-white sm:block">Kitchen screen</Link>
            <Link href={`/dashboard/${DEMO_SLUG}`} className="btn btn-accent">Owner dashboard</Link>
          </div>
        </nav>

        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-20 pt-10 md:grid-cols-2 md:pt-16">
          <div>
            <span className="chip bg-white/10 text-saffron-2">AI + ML · Generative AI · Restaurant tech</span>
            <h1 className="font-display mt-4 text-4xl font-bold leading-tight sm:text-6xl">
              Scan. Tell us how you feel.
              <span className="block text-saffron">Eat what loves you back.</span>
            </h1>
            <p className="mt-5 max-w-lg text-lg text-white/80">
              DineWise turns every restaurant menu into a personal nutritionist. Diners get dishes picked for their health.
              Owners get a complete digital restaurant: orders, kitchen, bills, sales and reviews.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={demo} className="btn btn-accent !px-6 !py-3 !text-base">Try the diner demo →</Link>
              <Link href={`/dashboard/${DEMO_SLUG}`} className="btn !border !border-white/30 !px-6 !py-3 !text-base text-white hover:bg-white/10">Owner dashboard (PIN 1234)</Link>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-sm">
            <div className="card pop rotate-2 p-5 text-ink">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-forest-2">Table 5 · Saffron &amp; Sage</p>
                  <p className="font-display text-lg font-bold">Your AI picks</p>
                </div>
                <span className="chip bg-mist text-forest">❤️ Heart · 🩺 BP</span>
              </div>
              {[
                { e: "🐟", n: "Steamed Fish & Veggies", v: "Best match", c: "bg-emerald-100 text-emerald-800", m: "290 kcal · 34g protein" },
                { e: "🍲", n: "Clear Chicken Soup", v: "Best match", c: "bg-emerald-100 text-emerald-800", m: "120 kcal · low oil" },
                { e: "🥩", n: "Beef Nihari", v: "Avoid", c: "bg-red-100 text-red-700", m: "1380 mg sodium · very oily" },
              ].map((d) => (
                <div key={d.n} className="mt-3 flex items-center gap-3 rounded-xl bg-cream p-3">
                  <span className="text-2xl">{d.e}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{d.n}</p>
                    <p className="text-xs text-ink/60">{d.m}</p>
                  </div>
                  <span className={`chip ${d.c}`}>{d.v}</span>
                </div>
              ))}
            </div>
            <div className="card absolute -bottom-6 -left-4 -rotate-3 bg-saffron-2 px-4 py-3 text-sm font-semibold">
              ⏱ Ready in ~12 min
            </div>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-5 py-16">
        <h2 className="font-display text-3xl font-bold text-forest">How it works</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s) => (
            <div key={s.n} className="card p-5">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-forest font-bold text-white">{s.n}</span>
              <h3 className="mt-3 font-semibold">{s.t}</h3>
              <p className="mt-1 text-sm text-ink/70">{s.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-mist/70 py-16">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="font-display text-3xl font-bold text-forest">Everything diners and owners need</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.t} className="card p-5">
                <div className="text-3xl">{f.e}</div>
                <h3 className="mt-2 font-semibold">{f.t}</h3>
                <p className="mt-1 text-sm text-ink/70">{f.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16">
        <div className="card flex flex-col items-start justify-between gap-6 bg-forest p-8 text-white sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-2xl font-bold">Ready for the live demo?</h2>
            <p className="mt-1 text-white/75">Open three tabs: diner, kitchen and owner, and watch an order travel across all three.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={demo} className="btn btn-accent">Diner</Link>
            <Link href={`/kitchen/${DEMO_SLUG}`} className="btn !bg-white/15 text-white hover:!bg-white/25">Kitchen</Link>
            <Link href={`/dashboard/${DEMO_SLUG}`} className="btn !bg-white/15 text-white hover:!bg-white/25">Owner</Link>
          </div>
        </div>
        <p className="mt-6 text-center text-xs text-ink/50">
          DineWise provides general nutrition guidance, not medical advice. Always follow your doctor.
        </p>
      </section>
    </main>
  );
}
