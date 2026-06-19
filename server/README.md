# ShadePark — Server

Express API that returns buildings from a PostgreSQL/PostGIS database for a given parking polygon. Used by the ShadePark client to fetch nearby buildings for shade analysis.

## Tech stack

- **Express 5** — HTTP server
- **node-postgres (pg)** — PostgreSQL connection pool
- **PostGIS** — spatial queries (`ST_GeomFromGeoJSON`, `ST_Buffer`, `ST_Intersects`, `ST_AsGeoJSON`)
- **dotenv** — environment variables
- **cors** — configurable CORS for the frontend

## Prerequisites

- Node.js (v18+ recommended)
- PostgreSQL with PostGIS
- `buildings` table populated (see [Dataset preparation pipeline](../README.md#dataset-preparation-pipeline) and [Database setup](../README.md#database-setup-overview) in the root README)

## Run locally

1. **Install dependencies**

   ```bash
   cd server
   npm install
   ```

2. **Environment variables**

   Create a `.env` file in `server/` (or set env in your shell):

   ```env
   DB_HOST=localhost
   DB_PORT=5432
   DB_USER=your_user
   DB_PASSWORD=your_password
   DB_NAME=your_database

   PORT=3001
   FRONTEND_URL=http://localhost:5173
   ```

   - `DB_*` — PostgreSQL connection (required for `/ping` and `/api/buildings`).
   - `PORT` — Server listen port (default 3001).
   - `FRONTEND_URL` — Allowed CORS origin for the client (default `http://localhost:5173`).

3. **Start the server**

   ```bash
   npm run dev
   ```

   Uses `nodemon` to restart on file changes. Server listens on `PORT` (e.g. [http://localhost:3001](http://localhost:3001)).

   For a one-off run without nodemon:

   ```bash
   node server.js
   ```

## Scripts

| Script   | Command          | Description              |
| -------- | ---------------- | ------------------------ |
| **dev**  | `npm run dev`    | Start with nodemon       |
| **test** | `npm run test`   | Placeholder (no tests)   |

## API routes

### `GET /ping`

- **Purpose:** Liveness/readiness; also used by the client to wake a cold backend (avoids `/health`, which ad blockers often block).
- **Response:** `200` with `{ "status": "ok" }` if the DB query succeeds; `500` with `{ "status": "db_error" }` on DB failure.
- **DB:** Runs `SELECT 1` to verify the pool.

### `POST /api/buildings`

- **Purpose:** Return buildings whose geometry intersects a buffer of the given parking polygon (used for shade analysis).
- **Body (JSON):**
  - `parkingPolygon` **(required)** — GeoJSON Polygon, e.g. `{ "type": "Polygon", "coordinates": [ [ [lng, lat], ... ] ] }`.
  - `timeRange` — Optional; ignored by the server. The client sends it for consistency; shade and scoring are done on the client.
- **Success:** `200` with body:
  ```json
  {
    "status": 200,
    "message": "Buildings fetched successfully",
    "data": {
      "count": 42,
      "buildings": [
        {
          "id": 1,
          "height": 10.5,
          "geometry": { "type": "Polygon", "coordinates": [ ... ] }
        }
      ]
    }
  }
  ```
  - `id` — from `buildings.id`
  - `height` — from `buildings.building_height`
  - `geometry` — from `ST_AsGeoJSON(geom)` (parsed to a JS object)
- **Errors:**
  - `400` — missing `parkingPolygon`
  - `500` — DB or other server error

## Database interaction

- **Config:** Connection pool is created in `config/db.js` using `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`.
- **Query (buildings):** Implemented in `models/buildingsModel.js`:
  - Builds a 10 m buffer from the request GeoJSON polygon (`ST_Buffer` on geography, then cast to geometry).
  - Filters with `geom && area` (bounding-box overlap — uses the GIST index) and `ST_Intersects(geom, area)`.
  - Returns `id`, `building_height`, and `ST_AsGeoJSON(geom) AS geometry`.
  - Limit 500 rows.
- **Table:** Expects a PostGIS table `buildings` with at least:
  - `id` (or equivalent primary key)
  - `building_height` (numeric)
  - `geom` (geometry, e.g. MULTIPOLYGON)
- **Spatial index:** A GIST index on `geom` is required for acceptable performance at scale. The query uses `geom && area` so Postgres can use that index; see root README.

The server does not run any shadow or sun calculations; it only returns building geometries and heights. All shade logic lives in the client.
