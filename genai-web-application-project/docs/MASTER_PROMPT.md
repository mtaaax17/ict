# DineWise - Master Prompt (paste into any AI coding assistant)

> **Role:** You are a senior full-stack + GenAI engineer and UI/UX designer.
> **Task:** Build **DineWise**, an AI-powered smart restaurant menu system, as a deployable **Python + Streamlit** app
> (`app.py`, `requirements.txt`) for a university Machine Learning / Generative AI project.

## 1. Problem statement
People eat out more than ever, but menus say nothing about *who* the food is good for. Patients with heart disease, high BP,
diabetes, nausea or stomach problems, and people with allergies, guess, and sometimes get hurt. Restaurants still run on
paper menus, shouted orders and manual billing.

## 2. Solution
Every table has a **QR code**. Scanning it opens the restaurant's digital menu. The diner states whether they are
**Healthy & Fit** or a **Patient** (heart, BP, diabetes, cholesterol, upset stomach, nausea, acidity, kidney, weight loss,
plus allergies). The AI scores every dish, explains why, and builds a complete meal. The restaurant gets a full operating
system: cart, live order tracking, kitchen screen, waiter call, bill request, and an owner dashboard.

## 3. Theme & design language
- Name: **DineWise**. Tagline: *"Scan. Tell us how you feel. Eat what loves you back."*
- Palette: forest green `#0F3D2E`, cream `#FBF6EC`, saffron `#F4A62A`, sage `#A8C3A0`, coral `#E4572E`.
- Serif display headings (Georgia), clean sans body, rounded cards, soft shadows, emoji food tiles, mobile-first.
- Traffic-light health badges: ✨ Best (green), 👍 Good (lime), ⚠️ Moderate (amber), ⛔ Avoid (red), 🚫 Allergy.

## 4. Diner features
1. Account/profile saved once (name, mode, conditions, allergies).
2. Menu opens via QR (`?table=5`); table number is remembered.
3. **Healthy mode:** the normal menu with calories, protein, oil and spice levels.
4. **Patient mode:** each dish gets a **0-100 match score**, a verdict, ✓ reasons and ✕ warnings,
   sorted best-first, with a "hide dishes to avoid" toggle.
5. Per dish: price, description, calories, protein, carbs, fat, sugar, fibre, sodium, oil level
   (non-oily → very oily), spice level, allergens, prep time, veg/non-veg.
6. **Ask DineWise AI:** free text ("I feel nauseous and my sugar is high") is parsed into conditions; the AI
   builds a Starter + Main + Drink (+ Treat) within a calorie budget and explains it.
7. **Meal Meter** in the cart: live calories / sodium / sugar bars against personal limits, with warnings.
8. Order with notes ("less oil"), pay at table or online, see **estimated wait time**.
9. **Live order tracking:** Received → Cooking → Ready → Served.
10. 🔔 **Call waiter** and 🧾 **Request bill** (cash/online) buttons that notify the kitchen screen instantly.
11. Post-meal **review**; 4-5★ reviews get a one-tap "Post on Google".

## 5. Restaurant features
- **Kitchen screen:** live columns New / Cooking / Ready, timers, diner health notes (so the chef can reduce oil or salt),
  waiter and bill alerts with a beep.
- **Owner dashboard (PIN):** today's sales, orders, average ticket, 7-day chart, best sellers, online vs cash;
  menu manager (price, prep time, **availability toggle**, add/delete dish with nutrition fields); tables with
  **printable QR codes**; staff and shifts; reviews inbox with **Post to Google**.

## 6. AI / ML design (explain this in the viva)
- **Explainable scoring engine (ML-style feature rules):** inputs = nutrition vector
  `[kcal, protein, carbs, fat, sugar, sodium, fibre, oil, spice, tags, allergens]` × patient condition vector.
  Output = score, verdict, reasons. Deterministic, transparent, and medically conservative.
- **GenAI layer:** Groq `llama-3.1-8b-instant` (or Gemini / OpenAI) writes the friendly explanation.
- **Prompt engineering:** system prompt gives the persona, forbids medical claims and invented dishes,
  sets a word limit and a disclaimer. User prompt is **structured JSON** of the already-selected dishes (grounding),
  so the LLM only *explains*, and the rules *decide*. This is a RAG-style pattern that prevents hallucination.
- **NLP step:** keyword/intent extraction turns free text into condition tags.
- **Fallback:** if the API fails or no key exists, the rule engine writes the answer, so the app never breaks.
- **Future ML:** train a model on diner choices and ratings to personalise further.

## 7. Technical requirements
- Python, Streamlit, pandas, `groq` SDK, `qrcode[pil]`.
- Input validation (length limits, allowed values), `try/except` around every API call, friendly error messages.
- API key only in `st.secrets["GROQ_API_KEY"]` or environment variables; never hardcoded; `.gitignore` contains
  `.streamlit/secrets.toml` and `.env`.
- Clean modular code with docstrings; `requirements.txt` pinned to minimum versions.
- GitHub repository + deployment on **Streamlit Community Cloud** (add the key in App settings → Secrets).

## 8. Wow-factor extras (pick as time allows)
- 🛡️ **Allergy Shield:** allergen dishes are locked automatically.
- 🔄 **Smart swaps:** "Try Steamed Fish instead of Karahi, saves 330 kcal and 740 mg sodium".
- 🥗 **Calorie-budget meal builder** with a macro donut chart.
- 🌡️ **Mood check-in:** "feeling nauseous today?" changes the ranking temporarily.
- 🗣️ **Voice input** and **Urdu/English** toggle.
- 👨‍👩‍👧 **Family mode:** several profiles at one table, with dishes that suit everyone.
- 📸 **Report upload:** read a blood-sugar or BP number and set limits automatically (OCR).
- 🌍 **Eco badge** and **sharing plates** suggestions; **loyalty points** for healthy orders.
- 🔔 **WhatsApp / SMS** "your order is ready".

## 9. Deliverables
`app.py`, `requirements.txt`, GitHub link, live URL, printed poster + PDF, live demo and viva.

---

# Poster checklist (A1/A2, full colour)
1. **Header:** university logo, title *DineWise - AI Smart Menu*, group members + registration numbers.
2. **Problem → Objectives → Solution** (three short blocks with icons).
3. **Architecture diagram:**
   `Diner phone → QR scan → Streamlit UI → [Profile + Menu data] → Health scoring engine → Groq LLM (prompt-engineered)
   → Meal plan + explanation → Cart → Kitchen screen / Owner dashboard → Reviews → Google`.
4. **Tech stack:** Python, Streamlit, pandas, Groq (Llama 3.1), qrcode, GitHub, Streamlit Cloud.
5. **Screenshots:** profile selection, patient menu with badges, AI meal plan, cart meter, kitchen screen, dashboard.
6. **Results:** e.g. "Flagged 100% of allergen dishes; cut average sodium of a BP patient's meal by 55%".
7. **Real-world applications:** restaurants, hospitals' cafeterias, hotels, university canteens, airlines.
8. **Future work:** OCR of medical reports, wearable integration, multilingual voice, payment gateway.
9. **Big QR code** (bottom-right) linking to the live app, with the text "Scan to try it!".

# Viva cheat-sheet
- *Why rules + LLM instead of only an LLM?* Safety and explainability: rules decide, the LLM only explains, which reduces hallucination.
- *How do you protect the API key?* Streamlit secrets or environment variables, never committed to Git.
- *What if the API is down?* A rule-based fallback keeps the app working.
- *What is prompt engineering here?* Persona, constraints, grounding with structured JSON, word limit, disclaimer.
- *How is it ML?* Feature vectors, scoring, and a planned learning loop from ratings.
