# Промпт для Claude Design — лендинг Raven SAT

Ниже готовый промпт (на английском, так модели дизайна работают точнее). Копируйте целиком блок между линиями.

---

Design a premium, single-page marketing landing page for **Raven SAT** — an online platform for preparing for the digital SAT (the Bluebook-format exam). The landing must feel like an Apple product page: calm, confident, lots of black space, large display typography, restrained gold accents, glass panels, soft motion. It should convert visitors into "Create free account" sign-ups, and also speak to teachers/schools because a classroom product is coming.

## Brand

- **Name:** Raven SAT (wordmark: "Raven" in white/near-black + "SAT" in gold).
- **Logo:** a minimal gold raven silhouette in flight (side profile, beak to the right, small eye cut-out) on a black rounded-square tile (radius ≈ 22% of size). Gold `#D4AF37` on black `#000000`.
- **Personality:** elite but supportive, focused, "quiet luxury", night-study mood. Not childish, not gamified-cartoon. Think "black hoodie, late-night focus, gold result".
- **Tagline used in the product:** "Practice like it's test day."
- **Supporting line:** "Full-length digital SAT tests, a question bank, mistake tracking and an AI tutor. Your progress is saved to your account."
- **Languages:** English and Russian (EN/RU switch in the header). Audience: high-school students in CIS / international students applying to US universities, plus their tutors and schools.

## Color system (use these exact tokens)

Dark theme is the default and the hero of the brand:

| Token | Hex | Use |
|---|---|---|
| bg | `#000000` | page background |
| hero-bg | `#070707` | hero / feature bands |
| surface | `#111112` | cards |
| surface-2 | `#1C1C1E` | raised cards, inputs |
| surface-3 | `#2C2C2E` | tracks, dividers |
| hairline | `rgba(255,255,255,0.08)` | 1px borders |
| hairline-strong | `rgba(255,255,255,0.14)` | hover borders |
| text | `#F5F5F7` | primary text |
| text-2 | `#A1A1A6` | secondary text |
| text-3 | `#6E6E73` | captions |
| **gold** | `#D4AF37` | primary buttons, progress rings, key numbers |
| gold-light | `#F1D27A` | hover, gold text on tinted bg, gradients |
| gold-deep | `#A8842A` | gradient end, pressed |
| gold-soft | `rgba(212,175,55,0.14)` | tinted chips/backgrounds |
| gold-line | `rgba(212,175,55,0.38)` | gold borders, glows |
| on-gold | `#000000` | text on gold buttons |
| good | `#30D158` | correct answers |
| bad | `#FF453A` | wrong answers |
| glass | `rgba(0,0,0,0.78)` + backdrop blur 20px | sticky header |

Light theme (offer as an alternate, toggle in header): bg `#F5F5F7`, surface `#FFFFFF`, text `#1D1D1F`, text-2 `#6E6E73`, gold `#C9A227`, gold text `#8A6A10`, good `#1F9D47`, bad `#D70015`.

Gold is an accent — never more than ~10% of any screen. Use subtle gold gradients (`#F1D27A → #A8842A`) for the logo, avatar circles, score numbers and one glow behind the hero product shot.

## Typography

- Display: **SF Pro Display** (fallback: -apple-system, Inter, Helvetica Neue). Weight 600, tight tracking (-0.03em), hero headline 64–88px desktop / 40px mobile, line-height 1.05.
- Text: **SF Pro Text**, 17px body, text-2 color for paragraphs.
- Serif accent: **New York / Iowan Old Style / Georgia** — used in the product for reading passages; use it for testimonial quotes and one italic word in a headline.
- Numbers (scores, timers) use tabular figures.

## Shape & motion

- Radius: 10px small, 18px cards, 28px large panels, fully pill-shaped buttons (980px).
- Buttons: gold pill with black text (primary), ghost pill with hairline border (secondary). Height 48–56px.
- Cards: surface `#111112`, 1px hairline border, no heavy shadows; gold-bordered variant for highlighted cards.
- Motion: ease `cubic-bezier(0.4,0,0.6,1)`, 200ms; scroll reveals (fade + 16px rise), number count-ups, a slowly filling gold progress ring.

## Product facts to show (all real)

- **Full-length practice tests** in Bluebook style: Reading & Writing 54 + Math 44 questions, 2 h 14 min; half test 67 min; single R&W module (27 q, 32 min) and Math module (22 q, 35 min); custom drills by skill. Save & exit any time, resume later.
- **Question bank: 3,120 questions** across **8 domains / 26 skills** (Craft & Structure, Information & Ideas, Standard English Conventions, Expression of Ideas, Algebra, Advanced Math, Problem-Solving & Data Analysis, Geometry & Trigonometry), each with easy / medium / hard difficulty and explanations.
- **Scaled scoring 400–1600** (200–800 per section) with difficulty-weighted scoring.
- **Mistake notebook** — every wrong answer is collected automatically.
- **Second Chance** — retry your mistakes before seeing the answers, then check.
- **Strengths & Weaknesses analytics** — accuracy per skill, score history chart, daily activity streak.
- **AI Tutor** — explains any question step by step, accepts a photo of a problem, answers in English or Russian.
- **Personal dashboard** — goal score (e.g. 1500), days until the SAT, streak, latest score ring.
- **Account & sync** — sign up, progress saved in the cloud, avatar, dark/light theme, EN/RU.
- **Coming soon — Raven Classroom** (our own Google-Classroom-style space): teachers create classes, invite students by code, assign tests and drills with deadlines, see each student's progress, scores and weak skills in one gradebook, leave comments. Present it as a "Coming soon" section with a waitlist for schools/tutors.

## Page structure

1. **Sticky glass header** — logo, links (Features, How it works, Classroom, FAQ), EN/RU toggle, theme toggle, "Sign in" (ghost) and "Start free" (gold pill).
2. **Hero** — headline "Practice like it's *test day.*" (italic serif on "test day"), subline about full-length digital SAT practice with real scoring, two CTAs ("Start free" / "See how it works"), trust line ("3,120 questions · 26 skills · AI tutor"). Right side / below: a tilted dark laptop + phone mockup of the dashboard: greeting "Good evening, Amir", "Aim for **1500**", a gold progress ring with "1380 latest", "92 days until your SAT", "7-day streak". Soft gold radial glow behind the mockup. Optional moody photo of a student in a black hoodie studying at night.
3. **Stats strip** — 3,120 questions · 26 skills · 2 h 14 min full test · 400–1600 scaled score (count-up animation).
4. **Feature bento grid** (6 tiles, mixed sizes): Bluebook-style tests (mock of a test screen with timer `32:00`, question navigator, "Mark for review"), Question bank (filter chips by domain/difficulty), Mistake notebook + Second Chance, Analytics (bar chart per skill, line chart of scores in gold), AI Tutor (chat bubble explaining a math step, photo upload icon), Progress sync across devices.
5. **How it works** — 3 steps: Take a diagnostic test → Fix your weak skills with targeted drills and the tutor → Track your score climb to your goal.
6. **Test-day experience** — full-width dark band showing the distraction-free test runner (reading passage in serif on the left, question and A–D choices on the right, timer at top). Copy: "Feels exactly like Bluebook."
7. **Raven Classroom — coming soon** — teacher view mockup: class list, assignment card "Practice Test 3 · due Fri", gradebook table with student avatars, scores, weak-skill chips. CTA "Join the waitlist" (email field + gold button). Badge "Coming soon" in gold-soft.
8. **Testimonials** — 3 cards with student avatar circles (gold-gradient initials), serif italic quotes, score improvement badge (e.g. "1210 → 1450").
9. **Pricing teaser** — "Free while in beta" card with what's included; schools/tutors card "Classroom — contact us".
10. **FAQ** — accordion: Is it like the real digital SAT? How is the score calculated? Does it work on phone? Is my progress saved? Russian language? When is Classroom launching?
11. **Final CTA** — big black band with the gold raven logo, "Your 1500 starts tonight." + "Create free account".
12. **Footer** — logo, short description, links, language switch, © Raven SAT.

## Responsiveness

Desktop 1440, tablet 834, mobile 390. On mobile: single column, hero mockup becomes a phone screenshot, bento becomes stacked cards, header collapses to logo + "Start free" + menu.

## Avoid

Bright multicolor palettes, purple/blue SaaS gradients, cartoon illustrations, stock "happy students with books" photos, heavy drop shadows, more than one accent color, cluttered layouts.

---

## Справка (для вас, не для промпта)

- Цвета взяты из `src/styles.css` (`:root` и `[data-theme='light']`), логотип из `public/favicon.svg`.
- В продукте есть фото `src/assets/student-1..3.jpg` (студент в чёрном худи) — можно приложить к промпту как референс настроения.
- Скриншоты дашборда и теста с запущенного сайта (http://localhost:8000) тоже стоит приложить — Claude Design точнее повторит стиль.
