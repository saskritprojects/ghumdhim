# GhumDhim Python recommendation service

FastAPI microservice that ranks destinations, hotels, guides, and activities using the trained logistic models in `ml/models/`.

## Install

```bash
pip install -r ml/requirements.txt
```

Train models first if `ml/models/*.json` are missing:

```bash
npm run ml:bootstrap
npm run ml:pipeline
```

## Run

```bash
npm run ml:serve
```

Service: http://localhost:8001  
Docs: http://localhost:8001/docs  
Health: http://localhost:8001/health

## Wire into Node API

In `server/.env`:

```env
ML_SERVICE_URL=http://127.0.0.1:8001
```

Restart the Node server. Planning / recommend routes will call this service when available, and fall back to local JSON inference if it is down.

## Example

```bash
curl -X POST http://127.0.0.1:8001/v1/score ^
  -H "Content-Type: application/json" ^
  -d "{\"entity\":\"destination\",\"prefs\":{\"interests\":[\"trekking\"],\"budget\":50000,\"days\":5},\"items\":[{\"id\":\"1\",\"name\":\"Pokhara\",\"category\":\"nature\",\"rating\":4.8,\"isPopular\":true,\"estimatedDailyBudget\":4500}]}"
```
