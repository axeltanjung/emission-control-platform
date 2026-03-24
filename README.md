# ESG AI Platform — Emission Prediction & Control System for Mining Smelter

## Quick Start

### Docker (Recommended)
```bash
cd emission-control-platform
docker compose up --build
```
- Frontend: http://localhost:3000
- Backend API: http://localhost:8000/api/health

### Local Development

**Backend:**
```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```

## Architecture

```
emission-control-platform/
├── backend/
│   ├── main.py                  # FastAPI application
│   ├── data_generator.py        # Synthetic smelter data (9 months hourly)
│   ├── prediction_engine.py     # LightGBM models for SO2, CO2, NOx
│   ├── explainability.py        # SHAP feature importance
│   ├── simulation_engine.py     # Monte Carlo simulation (1000+ runs)
│   ├── optimization_engine.py   # SciPy differential evolution optimizer
│   ├── alert_system.py          # Threshold monitoring & forecast alerts
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── pages/               # 7 pages (Dashboard, Forecast, etc.)
│   │   ├── components/ui.jsx    # Shared UI components
│   │   ├── api.js               # API client
│   │   ├── hooks.js             # React hooks
│   │   └── App.jsx              # Shell + routing
│   ├── Dockerfile
│   └── nginx.conf
└── docker-compose.yml
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/health | Health check |
| GET | /api/dashboard | KPIs, trends, compliance |
| GET | /api/forecast?horizon=48 | Emission predictions with CI |
| POST | /api/simulate | Monte Carlo simulation |
| GET | /api/drivers | SHAP feature importance |
| POST | /api/scenario | What-if scenario analysis |
| POST | /api/optimize | Find optimal parameters |
| GET | /api/alerts | Current + forecast alerts |
| GET | /api/timeseries?hours=720 | Historical time-series |

## Deployment

### Render
1. Create two services: Web Service (backend) + Static Site (frontend)
2. Backend: set build command `pip install -r requirements.txt`, start `uvicorn main:app --host 0.0.0.0 --port 8000`
3. Frontend: set build command `npm run build`, publish dir `dist`
4. Update `vite.config.js` proxy to point to backend URL

### Railway
1. Create project, add backend + frontend services from subdirectories
2. Railway auto-detects Dockerfiles
3. Set `PORT` env var for backend if needed

### VPS
```bash
git clone <repo>
cd emission-control-platform
docker compose up -d --build
```
