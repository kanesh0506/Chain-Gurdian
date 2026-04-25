demo video link : https://drive.google.com/file/d/1nm9v49JnP5X7yKhdkyqHBUcifsCKacR1/view?usp=sharing

# ChainGuardian — Autonomous Supply Chain Disruption Resolver

**ChainGuardian** is an AI-powered workflow engine for supply chain disruption management. When a disruption occurs (delayed shipment, missing customs document, damaged goods, port hold), the system uses Google Gemini as the central reasoning engine ("Crisis Orchestrator") to parse, classify, and autonomously execute a multi-step resolution workflow.



## Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment

Copy `.env.example` to `.env` and add your Gemini API key:

```bash
cp .env.example .env
```

Edit `.env` and set your `GEMINI_API_KEY`:
- Get a free API key at: https://aistudio.google.com/app/apikey
- The free tier is sufficient for testing

### 3. Start Server

```bash
npm start
```

### 4. Open Application

Navigate to: **http://localhost:3000**

---

## Demo Scenario

The primary demo scenario demonstrates ChainGuardian's AI analyzing a complex multi-issue disruption:

### Input
```
Hey, just to let u know — vessel docked at Port Klang around 6am but container X772 got flagged by customs. they're saying the FDA cert is missing or expired. also the dock guys reported 2 pallets at the back got water damage, looks like a leak somewhere. ETA to clear is unknown right now. gonna keep u posted. — Ahmad, Freight Ops
```

### Expected GLM Reasoning Flow (7 steps)
1. Parse input → identify issues: [customs hold, water damage] → severity: CRITICAL
2. `get_container_details(X772)` → finds PROD-001 + PROD-003
3. `check_inventory(PROD-001)` → 2 days remaining — CRITICAL
4. `check_inventory(PROD-003)` → 1 day remaining — CRITICAL
5. `search_document("FDA Certificate", "PROD-001")` → finds FDA-CERT-PROD001-2026 (VALID)
6. `send_email_reply(Ahmad)` + `freeze_orders(PROD-003)`
7. `find_alternative_supplier(PROD-001)` → returns suppliers + `send_notification`
8. → RESOLVED

### How to Launch
1. Open the app at http://localhost:3000
2. Go to **Ingest** page
3. Click **Demo Scenarios** tab
4. Click **Launch** on "Container X772 — Customs Hold + Water Damage"
5. Watch the live reasoning stream on the Incident Detail page

---

## API Endpoints

| Method | Endpoint | Description |
|--------|-----------|-------------|
| GET | `/api/dashboard-stats` | Get dashboard KPIs |
| GET | `/api/incidents` | List all incidents |
| GET | `/api/incidents/:id` | Get incident detail |
| POST | `/api/ingest` | Create new incident from text |
| POST | `/api/incidents/:id/human-response` | Submit human response |
| POST | `/api/upload` | Upload document (PDF/DOCX/TXT) |
| GET | `/api/inventory` | Get all inventory items |
| GET | `/api/containers` | Get all containers |

---

## Socket.IO Events

### Server Emits
- `reasoning_step` — New AI reasoning step
- `tool_executing` — Tool execution started
- `tool_result` — Tool execution completed
- `incident_updated` — Incident status changed
- `human_input_required` — AI needs human input
- `live_event` — General system event

### Client Emits
- `join_incident` — Join incident room for updates
- `leave_incident` — Leave incident room

---

## Folder Structure

```
chainguardian/
├── backend/
│   ├── server.js              # Express + Socket.IO entry point
│   ├── store.js              # In-memory state store
│   ├── geminiOrchestrator.js # Core GLM reasoning engine
│   ├── workflowEngine.js     # Tool executor
│   ├── mockApis/
│   │   ├── inventoryApi.js   # Mock inventory operations
│   │   ├── erpApi.js       # Mock container lookup
│   │   ├── documentApi.js  # Mock document search
│   │   ├── supplierApi.js  # Mock supplier search
│   │   └── notificationApi.js # Mock notifications
│   └── routes/
│       ├── incidents.js     # Incident CRUD
│       ├── ingest.js       # Text ingestion
│       └── upload.js     # File upload
└── frontend/
    ├── index.html          # Single-page app
    ├── style.css        # Design system
    └── app.js          # Client logic
```

---

## Tech Stack

- **Runtime**: Node.js
- **AI Engine**: Google Gemini (`gemini-2.0-flash`)
- **Backend**: Express.js, Socket.IO
- **Frontend**: Vanilla HTML + CSS + JavaScript
- **File Parsing**: pdf-parse, mammoth

---

## License

MIT