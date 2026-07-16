# ShadePark

ShadePark is a prototype web application that evaluates shade conditions in parking areas using surrounding building data. Users draw a parking polygon on a map; the system fetches nearby buildings from a spatial database and computes how much of the parking area is in sun or shade over a selected time range.

Currently the dataset only contains buildings from **Kozhikode** (Kerala, India).

![ShadePark screenshots](https://github.com/Anaskp/shadepark/blob/main/screenshots.png?raw=true)  

## Repository structure

```
shadepark/
├── client/     # React + Vite frontend (MapLibre, shadow analysis UI)
├── server/     # Express API + PostgreSQL/PostGIS integration
└── README.md   # This file
```

## System workflow

1. **Map** — The client loads a MapLibre map (ESRI World Imagery). User can jump to current location or zoom in.
2. **Draw** — User taps “Select Parking Area”, zooms in (required zoom &gt; 17), then clicks to add polygon vertices. Clicking near the first point closes the polygon.
3. **Time range** — User taps “Done” and selects a from/to time (e.g. 09:00–14:00). Default is current time to 5 hours later.
4. **Buildings** — Client sends the parking polygon (and time range) to the backend. The server queries PostgreSQL/PostGIS for buildings whose geometry intersects a 10 m buffer of the polygon (limit 500).
5. **Shade analysis** — Client uses [SunCalc](https://github.com/mourner/suncalc) and building heights to project shadows at 15-minute intervals over the time range. It builds a “swept” area (building + shadow + sides) per building per timestamp, unions them, and scores a grid of cells over the parking polygon by the fraction of time each cell spends in shade.
6. **Visualization** — The map shows a colour gradient over the parking area: red = more sun, green = more shade. An optional legend explains the score (% time in shade).
7. **Change time** — After analysis, user can tap “Change Time” to pick a new time window for the same parking polygon. Buildings are reused from memory (no second API call); only shade is recomputed.

The time range is used only on the client for shadow and score computation; the server returns buildings by spatial intersection only.

## Dataset preparation pipeline

The building data is prepared **outside** this repository. The workflow below documents how the Kozhikode dataset was produced.

### Data source

- **Source:** [GOBS (Geospatial Open Building Data)](https://gobs.aeee.in/)
- **File:** `KERALA.csv.gz` (after download and decompression: `KERALA.csv`)

### Prerequisites

- [xsv](https://github.com/BurntSushi/xsv) — CSV toolkit (headers, select, search)
- [GDAL](https://gdal.org/) (e.g. `ogr2ogr`) — Geospatial conversion and DB import

### Step 1: Inspect CSV

```bash
xsv headers KERALA.csv
```

### Step 2: Reduce columns

Keep only the columns needed for geometry and height:

```bash
xsv select latitude,longitude,geometry,building_height,district_name KERALA.csv > KERALA_REDUCED.csv
```

### Step 3: Filter by district

Filter rows for Kozhikode (dataset uses `Kozhikode_further` in the source):

```bash
xsv search -s district_name Kozhikode_further KERALA_REDUCED.csv > KERALA_KOZHIKODE_FURTHER.csv
```

### Step 4: Drop district column

```bash
xsv select latitude,longitude,geometry,building_height KERALA_KOZHIKODE_FURTHER.csv > KOZHIKODE_REDUCED.csv
```

### Step 5: Convert CSV to GeoJSON

```bash
ogr2ogr \
  -f GeoJSON \
  kozhikode.geojson \
  KOZHIKODE_REDUCED.csv \
  -oo GEOM_POSSIBLE_NAMES=geometry \
  -oo KEEP_GEOM_COLUMNS=NO \
  -a_srs EPSG:4326
```

Output: `kozhikode.geojson` (WGS84), ready for database import.

## Database setup overview

The application expects a **PostgreSQL** database with **PostGIS** and a `buildings` table populated from the prepared GeoJSON.

### Import into PostgreSQL/PostGIS

```bash
ogr2ogr \
  -f PostgreSQL \
  "PG:host=HOST port=PORT dbname=DB user=USER password=PASSWORD sslmode=require" \
  kozhikode.geojson \
  -nln buildings \
  -nlt MULTIPOLYGON \
  -lco GEOMETRY_NAME=geom
```

Replace `HOST`, `PORT`, `DB`, `USER`, and `PASSWORD` with your values. For local dev without SSL you can use `sslmode=disable`.

Expected table:

- `geom` — PostGIS geometry (MULTIPOLYGON)
- `building_height` — used for shadow length
- (other columns as created by ogr2ogr from GeoJSON properties)

The server reads `id`, `building_height`, and `ST_AsGeoJSON(geom)` (see `server/models/buildingsModel.js`).

### Spatial index

Create a GIST index on the geometry column for fast spatial queries:

```sql
CREATE INDEX IF NOT EXISTS buildings_geom_idx
ON buildings
USING GIST (geom);
```

The API query must filter on `geom` (geometry) using a bounding-box overlap (`&&`) before `ST_Intersects` — casting `geom::geography` in the `WHERE` clause prevents Postgres from using this index. See `server/models/buildingsModel.js`.

### Server configuration

Set environment variables (e.g. in `.env` in `server/`):

- `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`
- `PORT` — API server port (default 3001)
- `FRONTEND_URL` — allowed CORS origin (e.g. `http://localhost:5173`)

See [server/README.md](server/README.md) for running the backend and [client/README.md](client/README.md) for the frontend.

## Limitations

- **Single region** — Only Kozhikode buildings are in the current dataset.
- **Single day** — Shade is computed for one day (today) over the selected time window; no multi-day or date picker.
- **No persistence** — Drawn polygons and analysis results are not saved to the database; refresh clears state. The client keeps buildings in memory for “Change Time” within the same session.
- **Building geometry** — Expects building footprints and heights; no roof form or trees.

## Future improvements

- Extend dataset to more districts/regions using the same pipeline.
- Add date selection for shadow analysis.
- Optional persistence of parking areas or results (e.g. backend + DB or export).
- Consider additional factors (e.g. trees, awnings) if data becomes available.
