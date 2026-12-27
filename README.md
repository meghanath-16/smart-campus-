# CampusPulse — Smart Campus Solution

A clean, full-stack **Smart Campus** starter application built with **Node.js + Express** and vanilla **HTML/CSS/JS** (zero frontend build step).

## Features

- **Overview Dashboard**: Live KPI cards, campus power demand vs solar generation chart, recent notices, building comfort snapshot, and maintenance queue preview.
- **Smart Rooms & Labs Booking**: View room capacity, amenities, and open slots by date; book or cancel reservations with server-side double-booking prevention.
- **Maintenance & Helpdesk**: Report campus facility/IT issues with category and priority, filter by status, move tickets across `Open` → `In Progress` → `Resolved`, or delete them.
- **Notices & Announcements**: Publish categorized campus bulletins and pin important updates to the top.
- **Energy & IoT Sensors**: Track simulated building temperature, humidity, occupancy, CO₂ air quality, power draw, and solar offset with one-click telemetry simulation.
- **Transport & Parking**: Manage live parking lot availability (`+1` / `-1` simulation controls) and view electric shuttle routes and ETAs.

## Project Structure

```text
toda22/
├── data/campus.json    # Auto-created seed data store
├── public/
│   ├── index.html      # Dashboard layout & modals
│   ├── styles.css      # Responsive UI styling
│   └── app.js          # Client logic, API integration & SVG charts
├── server.js           # Express REST API & static file server
├── package.json
├── render.yaml         # One-click Render Blueprint config
└── Dockerfile          # Container image config
```

## Run Locally

Requirements: **Node.js 18+**

```bash
npm install
npm start
```

> On Windows PowerShell, if `npm` script execution is blocked, run `npm.cmd install` and `npm.cmd start` (or run `node server.js`).

Then open **http://localhost:3000**.

## REST API Overview

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/health` | Health check for cloud platforms |
| `GET` | `/api/overview` | Aggregated metrics & recent activity |
| `GET` | `/api/rooms?date=YYYY-MM-DD` | Rooms with booked time slots |
| `GET/POST` | `/api/bookings` | List or create reservations |
| `DELETE` | `/api/bookings/:id` | Cancel a reservation |
| `GET/POST` | `/api/issues` | List or report maintenance tickets |
| `PATCH/DELETE` | `/api/issues/:id` | Update ticket status or delete |
| `GET/POST` | `/api/notices` | List or publish announcements |
| `DELETE` | `/api/notices/:id` | Remove an announcement |
| `GET` | `/api/sensors` | Building IoT telemetry & history |
| `POST` | `/api/sensors/simulate` | Generate updated sensor readings |
| `GET` | `/api/transport` | Parking lots & shuttle schedule |
| `PATCH` | `/api/parking/:id` | Adjust lot occupancy (`{ "delta": 1 }`) |

---

## How to Deploy

Because this app uses Express to serve both the API and frontend from a single `PORT`, you can deploy it in minutes on any Node.js host.

### Option 1: Deploy to Render (Free & Recommended)

1. Push this project to a GitHub repository:
   ```bash
   git init
   git add .
   git commit -m "Initial CampusPulse smart campus app"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
2. Sign in to [Render](https://render.com) and click **New +** → **Web Service** (or **Blueprint** to auto-detect `render.yaml`).
3. Connect your GitHub repository and verify settings:
   - **Runtime**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/health`
4. Click **Create Web Service**. Render gives you a live `https://<app-name>.onrender.com` URL.

### Option 2: Deploy to Railway

1. Push the code to GitHub.
2. Go to [Railway](https://railway.app) → **New Project** → **Deploy from GitHub repo**.
3. Select your repository. Railway auto-detects `package.json`, installs dependencies, and runs `npm start`.
4. Open **Settings → Networking → Generate Domain** to get your public URL.

### Option 3: Deploy with Docker

```bash
docker build -t campus-pulse .
docker run -p 3000:3000 campus-pulse
```

You can deploy that container image to **Fly.io**, **Google Cloud Run**, **Azure App Service**, or any VPS.

## Production Upgrade Tips

- **Database Persistence**: This starter stores data in `data/campus.json`. On free cloud tiers with ephemeral disks, edits reset on redeploy/restart. For real production use, swap the `db`/`saveData()` helper in `server.js` for **PostgreSQL**, **MongoDB**, or **SQLite on a persistent volume**.
- **Authentication**: Add login/roles (e.g., JWT or session cookies) so only staff/admins can post pinned notices or resolve tickets.
- **Real IoT Devices**: Point MQTT/HTTP sensor devices (ESP32, Raspberry Pi) at a secured `POST /api/sensors` endpoint instead of the simulator.
