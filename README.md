# EcoTrack AI – Forest Management and Monitoring System

EcoTrack AI is a full-stack MERN (MongoDB, Express.js, React.js, Node.js) enterprise web application for forest conservation, wildlife tracking, Leaflet GIS mapping, incident/fire/patrol/inspection operations, document management, analytics, and Google Gemini AI assistance (English & తెలుగు).

## Tech Stack

- **Frontend:** React 18, JavaScript, Bootstrap 5, Bootstrap Icons, Chart.js (`react-chartjs-2`), Leaflet + OpenStreetMap, jsPDF + jspdf-autotable, `react-markdown`, Axios, Vite
- **Backend:** Node.js, Express.js, Multer, `express-rate-limit`, `@google/genai` (Google Gemini SDK), Node `crypto` (AES-256-GCM)
- **Database:** Local or hosted MongoDB (`mongodb://127.0.0.1:27017/ecotrack_ai`) with Mongoose
- **Authentication:** JWT (`jsonwebtoken`) and `bcryptjs` with Role-Based Access Control (`admin`, `officer`, `ranger`, `citizen`)

## Implemented Modules (All 20 Views)

1. **Dashboard** – Enterprise KPIs, interactive Chart.js charts, embedded GIS map preview, active fires, notifications, and quick actions.
2. **EcoTrack AI Assistant** – Google Gemini chat grounded in MongoDB with English & Telugu (`తెలుగు`) auto-detection and manual selection.
3. **Forest Management** – Full CRUD, search, filters, sorting, pagination + AI Forest Condition Analysis.
4. **Wildlife Management** – Full CRUD, conservation filters + AI Wildlife Analysis.
5. **GIS Map Management** – Leaflet + OpenStreetMap, layer toggles, click-to-add Point, manual Lat/Lng preview, browser GPS ("Use Current Location"), Polygon/LineString drawing, GeoJSON import/export.
6. **Forest Incident Management** – Full CRUD, officer assignment, and read-only **"Analyze with AI"** modal.
7. **Fire Management** – Full CRUD, auto-notifications + AI Fire Alert Analysis.
8. **Patrol Management** – Full CRUD + AI Patrol & Inspection Analysis.
9. **Inspections** – Full CRUD, compliance scores, filters, sorting, pagination.
10. **Forest Officers** – Full CRUD, ranks, shifts, assigned forest.
11. **Citizen Incident Reporting** – Authenticated & public (`/public-report`) reporting with tracking codes.
12. **Citizen Report Tracking** – Public (`/public-track`) & authenticated tracking lookup.
13. **Reports & Analytics** – Date-range, forest, category, and severity filters; 8 MongoDB-backed Chart.js charts; CSV & jsPDF exports; AI Report Assistant.
14. **Document Management** – Multer PDF/image upload (max 10 MB), sorting, inline PDF/image preview, secure JWT download, disk cleanup.
15. **Notifications** – Topbar dropdown panel + full notifications view with unread tracking.
16. **User Management (Super Admin)** – Account creation, role assignment, activation toggle.
17. **AI Configuration (Super Admin)** – **Settings → AI Configuration → API Key Management** (`/ai-config` or `/settings?tab=ai`) with AES-256-GCM encrypted MongoDB storage, live key testing, masked key display, and zero-restart key updates.
18. **Settings & Audit Logs** – Light/Dark theme, MongoDB organization settings, and searchable/filterable system audit trail.
19. **User Profile** – Profile & password management.
20. **Authentication** – Login & citizen registration.

## Demo Login Credentials (Auto-Seeded)

| Role | Email | Password |
| --- | --- | --- |
| Super Admin (`admin`) | `admin@ecotrack.org` | `Password@123` |
| Officer (`officer`) | `officer@ecotrack.org` | `Password@123` |
| Ranger (`ranger`) | `ranger@ecotrack.org` | `Password@123` |
| Citizen (`citizen`) | `citizen@ecotrack.org` | `Password@123` |

## Local Setup & Run Commands

```powershell
# 1. Backend (port 5000)
cd c:\Users\Aarohan\Desktop\ecotrack\backend
npm install
npm run dev

# 2. Frontend (port 5173)
cd c:\Users\Aarohan\Desktop\ecotrack\frontend
npm install
npm run dev
```

## Render Backend Environment Variables

Configure these environment variables in your Render backend service:

- `MONGODB_URI` – MongoDB connection string
- `JWT_SECRET` – Strong random secret for signing JWT tokens
- `JWT_EXPIRE` – Token expiration (e.g. `7d`)
- `NODE_ENV` – `production`
- `GEMINI_API_KEY` – *(Optional fallback)* Google AI Studio API key when no DB key is saved
- `GEMINI_MODEL` – `gemini-3.5-flash-lite`
- `AI_ENABLED` – `true`
- `GEMINI_KEY_ENCRYPTION_SECRET` – **Required one-time 32+ char random secret** used for AES-256-GCM encryption of Gemini keys saved from the website. **Keep this secret unchanged after deployment**, as changing or losing it makes previously encrypted keys in MongoDB unreadable.
