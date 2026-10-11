# GhumDhim — Smart Nepal Travel Planner

MERN stack FYP connecting tourists, hotels, guides, activity providers, and admins.

## Run

```bash
npm run install:all
npm run dev
```

- Frontend: http://localhost:5173  
- API: http://localhost:5000  

Configure `server/.env` from `server/.env.example` (MongoDB, JWT, email, Google OAuth).

### Optional: Python recommendation service

Trained logistic models live under `ml/models/`. Serve them with FastAPI:

```bash
pip install -r ml/requirements.txt
npm run ml:bootstrap   # if labels/models are missing
npm run ml:pipeline
npm run ml:serve       # http://127.0.0.1:8001
```

Set `ML_SERVICE_URL=http://127.0.0.1:8001` in `server/.env` (already in `.env.example`).  
Node uses the Python service when it is up, otherwise falls back to local JSON/rules scoring.  
Health check: `GET /api/ml/health` · Service docs: http://127.0.0.1:8001/docs

Or run everything together:

```bash
npm run dev:ml
```

## Demo accounts

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@ghumdhim.com | Admin1234 |
| Tourist | tourist@ghumdhim.com | Tourist1234 |
| Hotel | hotel@ghumdhim.com | Hotel1234 |
| Guide | guide@ghumdhim.com | Guide1234 |
| Activity | activity@ghumdhim.com | Activity1234 |

Reseed: `npm run seed --prefix server`

## Demo script (happy path)

1. **Tourist** login → `/plan` → recommendations (weather/festivals) → **Generate itinerary** → trip detail (map, daily budget, packing toggles, offline cache).
2. Optional: `/tourist/package` custom package builder.
3. Open a **hotel** → Request booking (+ Chat / Wishlist / Report) → `/tourist/bookings`.
4. **Hotel** login → Bookings → Accept → Invoice → Analytics (room popularity).
5. Tourist requests **reschedule** → Hotel rejects or approves only if room free.
6. Book a **guide** / **activity** / **package** the same way; providers accept from `/guide` or `/provider`.
7. Tourist `/tourist/chat` ↔ messaging; `/tourist/ai` for Q&A; Support tickets with admin replies.
8. Complete booking → tourist **Review**; cancel → refund pending → provider/admin mark processed.
9. **Admin** → users, verifications, bookings/refunds, destinations, **festivals**, **reviews**, **reports**, support, announcements, analytics.

## Modules delivered (Phases 0–8 + polish)

- Auth & RBAC, role dashboards, notifications (deep links), support tickets, cancellation policies  
- Provider ownership, rooms/availability/capacity, verification, business profile  
- Booking lifecycle + policy snapshots + availability-safe reschedule + invoices + refunds + emails  
- Rule-based recommend / feasibility / route / itinerary + festivals + weather API  
- Leaflet maps, budget/expenses/daily breakdown, calendar, packing/docs, wishlist, offline localStorage  
- Socket.IO + REST chat, unread counters  
- Packages (seeded owners), custom package builder, reviews, reports, mock AI assistant  
- Admin festivals/reviews/reports/analytics + provider support pages  

AI assistant uses `server/src/services/ai/mockAssistant.js` (swap later without UI changes).
