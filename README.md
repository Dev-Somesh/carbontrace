# 🌿 CarbonTrace

**A smart, accessible carbon footprint awareness and tracking platform.**

CarbonTrace helps individuals understand, track, and reduce their personal carbon emissions through real-time calculation, personalised insights, and actionable reduction plans.

---

## Features

- **Carbon Calculator** — Add activities across 5 categories (Transport, Energy, Food, Shopping, Waste) and get instant CO₂e estimates
- **Personalised Insights** — Sustainability rating, comparison with global/national/Paris benchmarks, real-world equivalences
- **Activity Tracker** — Persist entries per user, filter by date range, delete entries
- **Action Plan** — Personalised reduction roadmap sorted by your biggest emission sources and chosen ambition level
- **Accessible UI** — Skip links, ARIA labels, visible focus rings, reduced-motion support, semantic HTML

---

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Node.js + Express |
| Security | Helmet, CORS, express-rate-limit, Joi validation |
| Frontend | Vanilla HTML/CSS/JS (no framework dependency) |
| Testing | Jest + Supertest |
| Data | Emission factors from EPA, IPCC AR6, IEA 2023 |

---

## Getting Started

### Prerequisites
- Node.js ≥ 18.0.0
- npm

### Installation

```bash
git clone https://github.com/your-username/carbontrace.git
cd carbontrace

# Install dependencies
npm install

# Copy environment config
cp .env.example .env

# Start development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

### Production
```bash
NODE_ENV=production npm start
```

---

## API Reference

All endpoints return `{ success: boolean, data?: any, error?: string }`.

### `GET /api/health`
Health check.

### `GET /api/catalog`
Returns all valid activity categories, types, emission factors, and units.

### `POST /api/calculate`
Calculate footprint without persisting.

```json
{
  "entries": [
    { "category": "transport", "type": "car_petrol", "quantity": 200 },
    { "category": "food", "type": "beef", "quantity": 2 }
  ],
  "period": "month"
}
```

### `POST /api/calculate/single`
Calculate emissions for one activity.

```json
{ "category": "food", "type": "beef", "quantity": 1 }
```

### `POST /api/track/:userId`
Save entries and get cumulative footprint insights.

### `GET /api/track/:userId?start=YYYY-MM-DD&end=YYYY-MM-DD`
Retrieve tracked entries and footprint summary.

### `DELETE /api/track/:userId/:entryId`
Remove a specific entry.

### `POST /api/insights`
Generate insights from a footprint summary.

```json
{ "total_kg": 300, "by_category": { "transport": 200, "food": 100 }, "period": "month" }
```

### `POST /api/plan`
Get a personalised reduction action plan.

```json
{ "by_category": { "transport": 200, "food": 100 }, "ambition": "medium" }
```
`ambition`: `"low"` | `"medium"` | `"high"`

---

## Emission Categories & Sources

| Category | Types | Source |
|---|---|---|
| Transport | Car (petrol/diesel/EV/hybrid), bus, train, metro, flights, motorcycle, bicycle, walking | EPA / IPCC AR6 |
| Energy | Electricity, natural gas, LPG, coal, solar | IEA 2023 / IPCC |
| Food | Beef, lamb, pork, chicken, fish, eggs, dairy, vegetables, rice, legumes | Our World in Data / Poore & Nemecek 2018 |
| Shopping | Clothing (new/secondhand), electronics, furniture, online delivery | Carbon Trust |
| Waste | Landfill, recycled, composted | WRAP / EPA |

---

## Running Tests

```bash
# Run all tests with coverage
npm test

# Watch mode
npm run test:watch

# Lint
npm run lint
```

Coverage threshold: **70%** across branches, functions, lines, and statements.

---

## Project Structure

```
carbontrace/
├── src/
│   ├── app.js                 # Express app config + middleware
│   ├── server.js              # HTTP server entry point
│   ├── components/
│   │   └── routes.js          # All API route handlers
│   ├── data/
│   │   ├── emissionFactors.js # Emission factors, benchmarks, tips
│   │   └── store.js           # In-memory data store
│   └── utils/
│       ├── calculator.js      # Core calculation logic
│       └── validators.js      # Joi schemas + validation middleware
├── public/
│   ├── index.html             # Single-page frontend
│   ├── styles/main.css        # Design system + responsive layout
│   └── js/app.js              # Frontend JS (vanilla, no framework)
├── tests/
│   ├── calculator.test.js     # Unit tests for calculator
│   ├── api.test.js            # Integration tests for all API routes
│   └── validators.test.js     # Unit tests for validators
├── .env.example
├── .eslintrc.json
├── .gitignore
└── package.json
```

---

## Security Measures

- **Helmet** — Sets secure HTTP headers (CSP, X-Frame-Options, X-Content-Type-Options, etc.)
- **CORS** — Restricts allowed origins via environment config
- **Rate limiting** — 100 requests per 15-minute window per IP
- **Input validation** — Joi schemas validate all request bodies; cross-field category/type pairs validated
- **Body size limit** — Requests capped at 50 KB
- **userId sanitisation** — Strict regex on all user-controlled URL parameters
- **XSS prevention** — Frontend uses `textContent` and DOM-based escaping, never `innerHTML` with raw input
- **No secrets in code** — All config via `.env`

---

## Emission Data References

- IPCC Sixth Assessment Report (AR6), 2021–2022
- IEA CO₂ Emissions from Fuel Combustion, 2023
- EPA Greenhouse Gas Equivalencies Calculator
- Poore & Nemecek (2018) — Science, "Reducing food's environmental impacts"
- Our World in Data — Food and Land Use

---

## Accessibility

- Semantic HTML5 landmarks (`<header>`, `<main>`, `<nav>`, `<footer>`)
- Skip-to-content link
- All interactive elements keyboard-navigable
- `aria-label`, `aria-live`, `aria-current` used throughout
- `prefers-reduced-motion` respected in CSS
- `forced-colors` (high contrast mode) supported
- Form fields have explicit `<label>` associations
- Screen reader-only text via `.sr-only` utility class

---

## License

MIT
