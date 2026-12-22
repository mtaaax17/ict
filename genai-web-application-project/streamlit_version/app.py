"""
DineWise - AI-powered smart restaurant menu (Streamlit edition)
Run locally:  streamlit run app.py
Secrets:      create .streamlit/secrets.toml  ->  GROQ_API_KEY = "gsk_..."
              (on Streamlit Community Cloud: App settings -> Secrets)
"""
import os
import urllib.parse
from io import BytesIO

import pandas as pd
import streamlit as st

try:
    import qrcode
except ImportError:  # QR is optional while developing
    qrcode = None

try:
    from groq import Groq
except ImportError:
    Groq = None

st.set_page_config(page_title="DineWise", page_icon="🍃", layout="wide")

# ---------------------------------------------------------------- theme
st.markdown(
    """
    <style>
    .stApp {background:#fbf6ec;}
    h1,h2,h3 {font-family: Georgia, serif; color:#0f3d2e;}
    .card {background:#fffdf8;border:1px solid rgba(15,61,46,.12);border-radius:18px;padding:16px;margin-bottom:12px;}
    .best{background:#d1fae5;color:#065f46;padding:2px 10px;border-radius:999px;font-size:12px;font-weight:700}
    .good{background:#ecfccb;color:#3f6212;padding:2px 10px;border-radius:999px;font-size:12px;font-weight:700}
    .caution{background:#fef3c7;color:#92400e;padding:2px 10px;border-radius:999px;font-size:12px;font-weight:700}
    .avoid{background:#fee2e2;color:#b91c1c;padding:2px 10px;border-radius:999px;font-size:12px;font-weight:700}
    </style>
    """,
    unsafe_allow_html=True,
)

# ---------------------------------------------------------------- menu data
MENU = pd.DataFrame(
    [
        # name, category, price, kcal, protein, carbs, fat, sugar, sodium, fiber, spice, oil, allergens, tags
        ("Clear Chicken Soup", "Starters", 350, 120, 14, 6, 4, 2, 420, 1, 0, 0, "", "soup,light,bland,ginger"),
        ("Garden Vegetable Soup", "Starters", 300, 90, 3, 15, 2, 5, 330, 4, 0, 0, "", "soup,light,bland"),
        ("Chicken Seekh Kebab", "Starters", 650, 310, 28, 6, 19, 2, 720, 1, 2, 1, "", "grilled,high-protein"),
        ("Crispy Chicken Wings", "Starters", 590, 560, 30, 22, 36, 4, 1150, 1, 3, 3, "gluten,egg", "fried"),
        ("Grilled Chicken Salad", "Mains", 790, 340, 38, 14, 14, 5, 360, 6, 0, 1, "", "grilled,light,high-protein"),
        ("Steamed Fish & Veggies", "Mains", 1090, 290, 34, 10, 11, 3, 310, 5, 0, 0, "fish", "steamed,light,high-protein"),
        ("Daal Chawal", "Mains", 520, 430, 16, 72, 8, 3, 380, 9, 0, 1, "", "bland,light"),
        ("Vegetable Khichdi", "Mains", 480, 360, 13, 58, 8, 3, 340, 7, 0, 1, "dairy", "bland,light,probiotic"),
        ("Chicken Karahi", "Mains", 1290, 620, 42, 12, 44, 5, 1050, 3, 3, 3, "", "strong-smell"),
        ("Chicken Biryani", "Mains", 780, 780, 32, 96, 28, 4, 1120, 3, 3, 3, "dairy", "strong-smell"),
        ("Beef Nihari", "Mains", 1150, 840, 46, 22, 62, 3, 1380, 2, 3, 3, "gluten", "red-meat,strong-smell"),
        ("Creamy Alfredo Pasta", "Mains", 990, 810, 34, 78, 40, 6, 1010, 4, 0, 2, "gluten,dairy,egg", "dairy-rich"),
        ("Gulab Jamun", "Desserts", 280, 380, 5, 62, 14, 48, 90, 1, 0, 2, "dairy,gluten,nuts", "dessert,fried"),
        ("Kheer (Sugar-free)", "Desserts", 340, 220, 6, 32, 7, 9, 70, 2, 0, 0, "dairy,nuts", "dessert,bland"),
        ("Fresh Coconut Water", "Drinks", 250, 60, 1, 14, 0, 9, 100, 0, 0, 0, "", "hydrating,light,cooling"),
        ("Ginger Lemon Tea", "Drinks", 180, 12, 0, 3, 0, 1, 5, 0, 0, 0, "", "ginger,hydrating,light,citrus"),
        ("Sweet Lassi", "Drinks", 290, 310, 8, 48, 9, 38, 120, 0, 0, 0, "dairy", "dairy-rich,cooling"),
        ("Cappuccino", "Drinks", 340, 120, 6, 10, 6, 9, 90, 0, 0, 0, "dairy", "caffeine"),
    ],
    columns=["name", "category", "price", "kcal", "protein", "carbs", "fat", "sugar",
             "sodium", "fiber", "spice", "oil", "allergens", "tags"],
)

CONDITIONS = {
    "heart": "❤️ Heart condition", "bp": "🩺 High blood pressure", "diabetes": "🍬 Diabetes / sugar",
    "cholesterol": "🧈 High cholesterol", "stomach": "🤢 Upset stomach", "nausea": "🤮 Nausea",
    "acidity": "🔥 Acidity / GERD", "kidney": "🫘 Kidney care", "weightloss": "⚖️ Weight loss",
}
ALLERGENS = ["gluten", "dairy", "nuts", "egg", "fish", "shellfish", "soy"]


# ---------------------------------------------------------------- ML-style scoring engine
def evaluate(row, conditions, allergies):
    """Explainable rule-based scoring (0-100) of one dish for a patient profile."""
    tags = set(row.tags.split(","))
    algs = set(a for a in row.allergens.split(",") if a)
    score, pros, cons = 72, [], []
    blocked = bool(algs & set(allergies))
    if blocked:
        cons.append("Contains " + ", ".join(sorted(algs & set(allergies))) + " (your allergy)")

    for c in conditions:
        if c == "heart":
            if row.oil >= 2: score -= 18; cons.append("Oily/fried - hard on the heart")
            if row.sodium > 900: score -= 12; cons.append("High salt")
            if row.fiber >= 6: score += 8; pros.append("Fibre-rich")
            if tags & {"grilled", "light", "soup"}: score += 8; pros.append("Light cooking style")
        elif c == "bp":
            if row.sodium > 1000: score -= 24; cons.append(f"Very high sodium ({row.sodium} mg)")
            elif row.sodium > 700: score -= 12; cons.append(f"High sodium ({row.sodium} mg)")
            elif row.sodium < 400: score += 8; pros.append(f"Low sodium ({row.sodium} mg)")
        elif c == "diabetes":
            if row.sugar > 15: score -= 28; cons.append(f"High sugar ({row.sugar} g)")
            elif row.sugar > 8: score -= 12; cons.append(f"Moderate sugar ({row.sugar} g)")
            elif row.sugar <= 4: score += 8; pros.append("Low sugar")
            if row.carbs > 70: score -= 14; cons.append("Heavy on carbs")
            if row.fiber >= 6: score += 8; pros.append("Fibre slows sugar spikes")
        elif c == "cholesterol":
            if "fried" in tags or row.oil >= 3: score -= 18; cons.append("Deep-fried / very oily")
            if row.fat > 28: score -= 10; cons.append("High fat")
            if tags & {"grilled", "steamed"}: score += 8; pros.append("Grilled / steamed")
        elif c == "stomach":
            if row.spice >= 2: score -= 22; cons.append("Too spicy")
            if row.oil >= 2: score -= 16; cons.append("Oily")
            if tags & {"bland", "light"}: score += 14; pros.append("Bland and gentle")
        elif c == "nausea":
            if row.oil >= 2: score -= 18; cons.append("Greasy")
            if row.spice >= 2: score -= 16; cons.append("Strong spice")
            if tags & {"ginger", "hydrating"}: score += 14; pros.append("Settles nausea")
            if tags & {"bland", "light"}: score += 12; pros.append("Light and easy")
        elif c == "acidity":
            score -= row.spice * 8
            if row.oil >= 2: score -= 14; cons.append("Oily food worsens reflux")
            if "caffeine" in tags: score -= 18; cons.append("Caffeine triggers acidity")
            if tags & {"bland", "light"}: score += 10; pros.append("Low-acid choice")
        elif c == "kidney":
            if row.sodium > 800: score -= 18; cons.append("High sodium")
            if row.protein > 40: score -= 12; cons.append("Very high protein")
        elif c == "weightloss":
            if row.kcal > 700: score -= 20; cons.append(f"Heavy ({row.kcal} kcal)")
            elif row.kcal < 350: score += 8; pros.append(f"Light ({row.kcal} kcal)")
            if row.protein >= 25 and row.kcal < 550: score += 10; pros.append("Lean protein")

    score = max(0, min(100, score))
    verdict = "best" if score >= 78 else "good" if score >= 58 else "caution" if score >= 40 else "avoid"
    if blocked:
        verdict, score = "avoid", min(score, 10)
    return score, verdict, list(dict.fromkeys(pros))[:3], list(dict.fromkeys(cons))[:3]


# ---------------------------------------------------------------- GenAI layer (Groq)
def get_api_key():
    try:
        return st.secrets["GROQ_API_KEY"]
    except Exception:
        return os.getenv("GROQ_API_KEY", "")


def ai_explain(profile_text, picks, note):
    """Prompt-engineered, grounded explanation. Falls back gracefully without an API key."""
    key = get_api_key()
    if not key or Groq is None:
        return None
    system = (
        "You are DineWise, a warm and concise restaurant nutrition assistant. You are NOT a doctor. "
        "Explain in at most 90 words why the already-selected dishes suit the diner. "
        "Use ONLY the facts provided. Never invent dishes or numbers. "
        "End with a one-line reminder to follow their doctor's advice."
    )
    user = f"Diner profile: {profile_text}\nDiner note: {note or 'none'}\nSelected dishes: {picks}"
    try:
        client = Groq(api_key=key)
        out = client.chat.completions.create(
            model="llama-3.1-8b-instant", temperature=0.4, max_tokens=220,
            messages=[{"role": "system", "content": system}, {"role": "user", "content": user}],
        )
        return out.choices[0].message.content.strip()
    except Exception as exc:  # network, quota, invalid key...
        st.warning(f"AI service unavailable, showing rule-based advice instead ({type(exc).__name__}).")
        return None


# ---------------------------------------------------------------- UI
st.title("🍃 DineWise")
st.caption("Scan. Tell us how you feel. Eat what loves you back.")

with st.sidebar:
    st.header("Your profile")
    name = st.text_input("First name", max_chars=40)
    mode = st.radio("How are you today?", ["💪 Healthy & fit", "🩺 I have a health condition"])
    conds, allergies = [], []
    if mode.startswith("🩺"):
        conds = st.multiselect("Conditions", list(CONDITIONS), format_func=CONDITIONS.get)
        allergies = st.multiselect("Allergies", ALLERGENS)
    veg = st.checkbox("🌱 Vegetarian only (no chicken/fish/beef)")
    table = st.number_input("Table number", min_value=1, max_value=99, value=5)
    st.divider()
    st.caption("Guidance only. Not medical advice.")

df = MENU.copy()
if veg:
    df = df[~df.name.str.contains("Chicken|Fish|Beef|Seekh", regex=True)]

results = df.apply(lambda r: evaluate(r, conds, allergies), axis=1, result_type="expand")
df[["score", "verdict", "pros", "cons"]] = results
patient = mode.startswith("🩺")
if patient:
    df = df.sort_values("score", ascending=False)

tab_menu, tab_ai, tab_cart, tab_qr = st.tabs(["📋 Smart menu", "🧠 AI meal planner", "🛒 Cart & meter", "🔳 QR code"])

if "cart" not in st.session_state:
    st.session_state.cart = {}

with tab_menu:
    cat = st.selectbox("Category", ["All"] + sorted(df.category.unique()))
    shown = df if cat == "All" else df[df.category == cat]
    for _, r in shown.iterrows():
        c1, c2 = st.columns([4, 1])
        with c1:
            badge = f"<span class='{r.verdict}'>{r.verdict.upper()} · {r.score}%</span>" if patient else ""
            st.markdown(
                f"<div class='card'><b>{r['name']}</b> &nbsp; {badge}<br>"
                f"🔥 {r.kcal} kcal · 💪 {r.protein} g protein · 🫒 oil {r.oil}/3 · 🌶️ spice {r.spice}/3 · Rs {r.price}"
                + ("".join(f"<br>✅ {p}" for p in r.pros) if patient else "")
                + ("".join(f"<br>❌ {c}" for c in r.cons) if patient else "")
                + "</div>",
                unsafe_allow_html=True,
            )
        with c2:
            if st.button("Add +", key=f"add_{r['name']}"):
                st.session_state.cart[r["name"]] = st.session_state.cart.get(r["name"], 0) + 1
                st.toast(f"Added {r['name']}")

with tab_ai:
    note = st.text_input("Tell DineWise how you feel (optional)", max_chars=300,
                         placeholder="e.g. I feel nauseous and my sugar is high")
    if st.button("Build my meal", type="primary"):
        budget = 650 if "weightloss" in conds else 750 if {"diabetes", "heart"} & set(conds) else 850 if patient else 1100
        plan, kcal = [], 0
        for role, cats in [("Starter", ["Starters"]), ("Main", ["Mains"]), ("Drink", ["Drinks"]), ("Treat", ["Desserts"])]:
            pool = df[(df.category.isin(cats)) & (df.verdict != "avoid") & (df.score >= (70 if role == "Treat" else 58))]
            pool = pool.sort_values("score", ascending=False)
            for _, r in pool.iterrows():
                if kcal + r.kcal <= budget:
                    plan.append((role, r)); kcal += r.kcal
                    break
        if not plan:
            st.error("No safe full meal found. Please ask the waiter for a custom preparation.")
        else:
            picks = "; ".join(f"{role}: {r['name']} ({r.kcal} kcal, {r.protein}g protein)" for role, r in plan)
            profile_text = ", ".join(CONDITIONS[c] for c in conds) or "healthy"
            text = ai_explain(profile_text, picks, note) or (
                f"Picked for {profile_text}: {picks}. Total about {kcal} kcal. Follow your doctor's advice."
            )
            st.success(text)
            st.dataframe(pd.DataFrame([{"Role": role, "Dish": r["name"], "kcal": r.kcal, "Protein g": r.protein,
                                        "Match %": r.score, "Rs": r.price} for role, r in plan]), hide_index=True)
            if st.button("Add this meal to cart"):
                for _, r in plan:
                    st.session_state.cart[r["name"]] = 1
                st.rerun()

with tab_cart:
    if not st.session_state.cart:
        st.info("Your cart is empty.")
    else:
        rows = df[df.name.isin(st.session_state.cart)].copy()
        rows["qty"] = rows.name.map(st.session_state.cart)
        total = int((rows.price * rows.qty).sum())
        st.dataframe(rows[["name", "qty", "price", "kcal", "protein", "sodium", "sugar"]], hide_index=True)
        kc, sod, sug = int((rows.kcal * rows.qty).sum()), int((rows.sodium * rows.qty).sum()), int((rows.sugar * rows.qty).sum())
        m1, m2, m3, m4 = st.columns(4)
        m1.metric("Calories", kc); m2.metric("Sodium mg", sod); m3.metric("Sugar g", sug); m4.metric("Total Rs", total)
        if patient and (sod > 800 or sug > 15 or (rows.verdict == "avoid").any()):
            st.warning("Heads up: your cart contains items that may not suit your profile.")
        pay = st.radio("Payment", ["Pay at table", "Pay online"], horizontal=True)
        c1, c2, c3 = st.columns(3)
        if c1.button("✅ Place order", type="primary"):
            st.balloons(); st.success(f"Order sent to the kitchen for table {table}. Estimated ~15 min.")
            st.session_state.cart = {}
        if c2.button("🔔 Call waiter"):
            st.info(f"Waiter notified at table {table}.")
        if c3.button("🧾 Request bill"):
            st.info(f"Bill requested ({pay}).")

with tab_qr:
    base = st.text_input("Deployed app URL", "https://your-app.streamlit.app")
    link = f"{base}/?table={int(table)}"
    st.code(link)
    if qrcode:
        img = qrcode.make(link)
        buf = BytesIO(); img.save(buf, format="PNG")
        st.image(buf.getvalue(), caption=f"Scan for table {int(table)}", width=240)
        st.download_button("Download QR (PNG)", buf.getvalue(), file_name=f"table_{int(table)}_qr.png", mime="image/png")
    else:
        st.warning("Install the 'qrcode[pil]' package to generate QR codes.")
    st.caption("Use the printed QR on the poster so the examiners can open the live app.")
