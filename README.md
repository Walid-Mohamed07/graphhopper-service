# Commuter GraphHopper Service

Standalone self-hosted GraphHopper routing for Commuter, with a bounded all-to-all matrix adapter and Swagger UI.

## API Key

Self-hosted GraphHopper requires no GraphHopper API key. The engine and matrix adapter stay on your own server.

GraphHopper's commercial hosted Directions API is separate. To use it, create an account at https://graphhopper.com/dashboard/signup, open the dashboard, create an API client/key, and set `GRAPHHOPPER_API_KEY` in Commuter's `.env.local`. The free hosted plan is non-commercial and has request/location limits; check the current plan before using a 50x50 matrix.

## Requirements

- Docker Engine and Docker Compose v2
- Recommended for the Egypt extract: at least 4 vCPU, 8 GB RAM, and 20 GB free disk
- A Cairo-only PBF is preferable on a smaller VPS

## Run Locally

```powershell
cd D:\NEXTJS\graphhopper-service
docker compose up -d
docker compose logs -f graphhopper
```

The first start downloads Egypt OSM data and imports the routing graph. Wait until `/health` returns HTTP 200.

- Swagger UI: `http://localhost:8991/docs/`
- Matrix: `POST http://localhost:8991/matrix`
- Route: `POST http://localhost:8991/route`
- Graph information: `GET http://localhost:8991/info`

Configure Commuter:

```env
GRAPHHOPPER_URL=http://localhost:8991
```

## VPS

Copy this project to the VPS, review `.env`, then run:

```bash
docker compose pull
docker compose up -d
docker compose logs -f graphhopper
```

Put port 8991 behind HTTPS and authentication before production exposure. Then set Commuter's `GRAPHHOPPER_URL` to that HTTPS origin.

## Matrix Limitation

The GraphHopper open-source web server does not include GraphHopper GmbH's commercial `/matrix` API. This project provides the same basic matrix shape by issuing bounded concurrent `/route` calls inside the private Docker network. A 50x50 request therefore performs 2,450 non-diagonal local routes and is slower than native matrix engines such as OSRM Table, ORS Matrix, or Valhalla `sources_to_targets`.

Tune `MATRIX_CONCURRENCY` conservatively for your VPS. The default is 8.
