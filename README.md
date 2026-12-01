# SIH26019 — National Digital Platform for Research, Policy Innovation, and Evidence-Based Land Governance

Starter project for the SIH26019 team. The frontend and backend are separate. The backend uses Node.js, Express, MongoDB Atlas, Mongoose, and JWT. The frontend is plain HTML, CSS, and JavaScript.

## 1. Requirements

- Node.js 18+ (Node.js 20 LTS recommended)
- npm (included with Node.js)
- MongoDB Atlas account and a database connection string
- Git

> This is a Node.js project, so `package.json` is the dependency/requirements file. A Python `requirements.txt` is not applicable.

## 2. Folder structure

```text
SIH26019-Land-Governance/
├── .github/
│   └── workflows/deploy.yml
├── backend/
│   ├── config/
│   │   ├── config.example.json
│   │   └── config.json              # create locally; ignored by Git
│   ├── src/
│   │   ├── config/loadConfig.js
│   │   ├── middleware/auth.js
│   │   ├── models/AuditLog.js
│   │   ├── models/Policy.js
│   │   ├── models/User.js
│   │   ├── routes/analyticsRoutes.js
│   │   ├── routes/authRoutes.js
│   │   ├── routes/policyRoutes.js
│   │   ├── services/auditService.js
│   │   └── server.js
│   ├── scripts/seed.js
│   └── package.json
├── frontend/
│   ├── index.html
│   ├── dashboard.html
│   ├── css/style.css
│   └── js/
│       ├── api.js
│       ├── app.js
│       └── map-charts.js
├── .gitignore
└── README.md
```

## 3. First-time setup

### Backend

```bash
cd backend
npm install
```

Copy `config/config.example.json` to `config/config.json`, then edit the local copy:

- `mongodbUri`: MongoDB Atlas or local connection string
- `jwtSecret`: long random secret (do not share or commit it)
- `port`: backend port
- `jwtExpiresIn`: JWT lifetime (default `"8h"`)
- `frontendOrigin`: frontend origin (or comma-separated origins) used by CORS

For hosted deployments without `config.json`, `loadConfig.js` also reads `PORT`, `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, and `FRONTEND_ORIGIN` from environment variables.

Run the server:

```bash
npm run dev
```

The API runs at `http://localhost:5000` by default. Health check: `GET http://localhost:5000/api/health`.

Seed sample records in the database:

```bash
npm run seed
```

If your database already has earlier sample records without GIS coordinates or metrics, you can sync the 16 illustrative GIS records without deleting other documents:

```bash
node scripts/seed.js --upsert-demo
```

The seed script inserts clearly labelled **illustrative demo data** across Indian districts. It is not official land-record data.

### Frontend

Open `frontend/index.html` using VS Code Live Server, or serve the `frontend` folder with any static file server. After signing in on `index.html`, use the **GIS & Analytics** navigation link (`frontend/dashboard.html`) to view the Leaflet map and Chart.js visualizations. The default API URL is `http://localhost:5000`; change it in `frontend/js/api.js` if your backend uses another URL.

Demo login:
- Email: `admin@example.com`
- Password: `Admin@123`
- Role: `admin`

The seed script creates this demo user only when it runs. Change the password and JWT secret before any shared/public deployment.

## 4. API summary

All policy and analytics routes require `Authorization: Bearer <token>`.

| Method | Endpoint | Purpose | Roles |
|---|---|---|---|
| POST | `/api/auth/login` | Login and receive JWT | Public |
| GET | `/api/policies` | List/search policies | Any logged-in user |
| GET | `/api/policies/:id` | Read one policy | Any logged-in user |
| POST | `/api/policies` | Create policy | admin, researcher |
| PUT | `/api/policies/:id` | Update policy | admin, researcher |
| DELETE | `/api/policies/:id` | Delete policy | admin |
| GET | `/api/analytics` | Aggregated KPIs & breakdowns (`summary` alias) | Any logged-in user |
| GET | `/api/analytics/geojson` | GeoJSON FeatureCollection for Leaflet map | Any logged-in user |
| GET | `/api/health` | Server health | Public |

- Policy list supports `?search=keyword&state=Maharashtra&district=Pune&category=Digital+Records&status=Draft`.
- Analytics endpoints support optional `?state=`, `?status=`, and `?category=` filters.
- Policies optionally accept `metrics` (`affectedHectares`, `activeDisputes`, `climateRiskScore`) and GeoJSON `location` (`{ type: "Point", coordinates: [longitude, latitude] }`).

## 5. Team ownership and hand-off

### Member 1 — Backend & Database (current starter owner)
- Own `backend/config`, `backend/src`, and `backend/scripts`.
- Maintain the MongoDB schema, authentication, roles, policy CRUD, audit logging, and seed data.
- Keep credentials only in local `backend/config/config.json`. Never commit this file.

### Member 2 — Frontend CRUD & Simulator
- Own `frontend/`.
- Extend the starter login and policy list/create/update/delete interface.
- Add Knowledge Hub, Workspace, and policy simulation features as separate JS/CSS files where practical.
- Use `frontend/js/api.js` for API requests. Do not duplicate the API base URL or token handling.

### Member 3 — GIS, Analytics & Deployment
- Add the analytics aggregation endpoint in a separate route file, e.g. `backend/src/routes/analyticsRoutes.js`, and register it in `server.js`.
- Add Leaflet.js map and Chart.js visualizations in separate frontend modules.
- Coordinate Git merges and deployment. Configure production secrets through the hosting provider's secret/configuration facility; do not upload `config.json`.

## 6. Suggested Git workflow

```bash
git checkout -b feature/member-1-backend
# make and test changes
git add .
git commit -m "Set up backend API and database"
git push -u origin feature/member-1-backend
```

Each member should work on their own feature branch and open a pull request into `main`. Avoid editing the same files simultaneously. Member 3 should merge only after reviewing and testing the changes.

## 7. Important implementation notes

- Passwords are stored as bcrypt hashes, never plain text.
- JWT authentication is required for policy CRUD.
- Role checks are enforced on the server, not just hidden in the UI.
- Create, update, and delete actions generate audit-log entries.
- This is a development starter, not a production-ready land-record system. Add validation, rate limiting, HTTPS, backups, stronger account provisioning, and security review before deployment.
- Do not put real personal landholder information into the demo database.
