# ShadePark — Client

React frontend for ShadePark: map UI, parking polygon drawing, time range selection, and client-side shade analysis visualization.

## Tech stack

- **React 19** + **Vite 7**
- **MapLibre GL JS** — map and drawing
- **Tailwind CSS 4** — styling
- **SunCalc** — sun position for shadow projection
- **polygon-clipping** — swept-area unions and grid clipping
- **Axios** — API requests
- **Lucide React** — icons

## Prerequisites

- Node.js (v18+ recommended)
- npm or yarn

## Run locally

1. **Install dependencies**

   ```bash
   cd client
   npm install
   ```

2. **Configure backend URL (optional)**

   The client calls the API using `VITE_BACKEND_URI`. If not set, it defaults to `http://localhost:5001`. The server typically runs on port **3001**, so for local dev create a `.env` in `client/`:

   ```env
   VITE_BACKEND_URI=http://localhost:3001
   ```

3. **Start the dev server**

   ```bash
   npm run dev
   ```

   Vite serves the app (default: [http://localhost:5173](http://localhost:5173)). Hot reload is enabled.

4. **Run the backend**

   Ensure the [server](../server/README.md) is running and the database is set up, or building fetch and shade analysis will fail.

## Scripts

| Script     | Command        | Description                    |
| --------- | -------------- | ------------------------------ |
| **dev**   | `npm run dev`  | Start Vite dev server          |
| **build** | `npm run build`| Production build (`dist/`)     |
| **preview** | `npm run preview` | Serve production build locally |
| **lint**  | `npm run lint` | Run ESLint                     |

## Main behaviour

- **App** — Renders `MapView` and pings `GET /ping` on load (e.g. to wake a hosted backend).
- **Map** — MapLibre with ESRI World Imagery; initial center from browser geolocation or fallback coordinates; zoom 18.
- **Current location** — Button triggers geolocation, flies map to user location, and places a marker.
- **Select Parking Area** — Enters drawing mode (zoom &gt; 17 required). User adds points by clicking; preview line to cursor; click near first point to close polygon. Cancel / Undo last point / Done.
- **Done** — Builds GeoJSON polygon and opens time range sheet (from/to). On submit, calls `POST /api/buildings` with `{ parkingPolygon, timeRange }`, then runs client-side shadow and score computation and draws the result on the map.
- **Change Time** — After a heatmap is shown, user can open the time sheet again for the same polygon. Buildings are reused from in-memory cache; only shade is recomputed (no API call).
- **Debug** — URL params `?debug=all|building-fill|building-outline|swept-area` and `?time=0..23` enable extra layers and fix a single hour (skips time sheet).

No server-side rendering; the app is a single-page client that expects the backend and PostGIS dataset to be available.
