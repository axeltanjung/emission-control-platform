"""
FastAPI Application — ESG Emission Prediction & Control System.
"""
import os
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import Dict, Optional, List
import pandas as pd
import numpy as np

from data_generator import SmelterDataGenerator
from prediction_engine import EmissionPredictor, prepare_features, FEATURE_COLS, TARGETS
from explainability import ExplainabilityEngine
from simulation_engine import SimulationEngine
from optimization_engine import OptimizationEngine
from alert_system import AlertSystem

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

data_store: Dict = {}


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Generating synthetic smelter data...")
    gen = SmelterDataGenerator(seed=42)
    df = gen.generate(months=9)
    data_store["df"] = df

    logger.info("Training prediction models...")
    predictor = EmissionPredictor()
    metrics = predictor.train(df)
    data_store["predictor"] = predictor
    logger.info(f"Model metrics: {metrics}")

    logger.info("Initializing SHAP explainability...")
    explainer = ExplainabilityEngine(predictor)
    explainer.initialize(df)
    data_store["explainer"] = explainer

    data_store["simulator"] = SimulationEngine(predictor)
    data_store["optimizer"] = OptimizationEngine(predictor)
    data_store["alerts"] = AlertSystem(predictor)

    logger.info("System ready.")
    yield
    data_store.clear()


app = FastAPI(
    title="ESG Emission Control Platform",
    description="AI-powered emission prediction, simulation, and optimization for mining smelters",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ScenarioRequest(BaseModel):
    fuel_rate: float = Field(800, ge=400, le=1500)
    oxygen_enrichment: float = Field(25, ge=21, le=40)
    scrubber_efficiency: float = Field(92, ge=60, le=99)
    furnace_temperature: float = Field(1250, ge=1050, le=1500)
    ore_feed_tph: float = Field(120, ge=60, le=200)
    sulfur_content: float = Field(3.5, ge=0.5, le=8)
    moisture_content: float = Field(6, ge=1, le=15)
    esp_efficiency: float = Field(95, ge=65, le=99.5)


class SimulationRequest(BaseModel):
    n_simulations: int = Field(1000, ge=100, le=10000)
    fuel_rate_mean: Optional[float] = None
    fuel_rate_std: Optional[float] = None
    oxygen_enrichment_mean: Optional[float] = None
    oxygen_enrichment_std: Optional[float] = None
    scrubber_efficiency_mean: Optional[float] = None
    scrubber_efficiency_std: Optional[float] = None
    sulfur_content_mean: Optional[float] = None
    sulfur_content_std: Optional[float] = None


class OptimizationRequest(BaseModel):
    current_fuel_rate: float = Field(800)
    current_oxygen_enrichment: float = Field(25)
    current_scrubber_efficiency: float = Field(92)
    production_target_tph: float = Field(100, ge=50, le=200)
    so2_weight: float = Field(0.4, ge=0, le=1)
    co2_weight: float = Field(0.3, ge=0, le=1)
    nox_weight: float = Field(0.3, ge=0, le=1)


@app.get("/api/health")
async def health():
    return {"status": "healthy", "models_loaded": "predictor" in data_store}


@app.get("/api/dashboard")
async def dashboard():
    df = data_store["df"]
    alerts_engine = data_store["alerts"]

    last_24h = df.tail(24)
    latest = df.iloc[-1]

    compliance = alerts_engine.get_compliance_status(df)
    current_alerts = alerts_engine.check_current(df)

    kpis = {
        "SO2_current": round(float(latest["SO2_emission"]), 2),
        "CO2_current": round(float(latest["CO2_emission"]), 3),
        "NOx_current": round(float(latest["NOx_emission"]), 2),
        "SO2_24h_avg": round(float(last_24h["SO2_emission"].mean()), 2),
        "CO2_24h_avg": round(float(last_24h["CO2_emission"].mean()), 3),
        "NOx_24h_avg": round(float(last_24h["NOx_emission"].mean()), 2),
        "furnace_temperature": round(float(latest["furnace_temperature"]), 1),
        "fuel_rate": round(float(latest["fuel_rate"]), 1),
        "scrubber_efficiency": round(float(latest["scrubber_efficiency"]), 1),
        "ore_feed_tph": round(float(latest["ore_feed_tph"]), 1),
    }

    trend_hours = 168
    trend = df.tail(trend_hours)
    trend_data = {
        "timestamps": trend["timestamp"].dt.strftime("%Y-%m-%dT%H:%M:%S").tolist(),
        "SO2": trend["SO2_emission"].round(2).tolist(),
        "CO2": trend["CO2_emission"].round(3).tolist(),
        "NOx": trend["NOx_emission"].round(2).tolist(),
        "furnace_temperature": trend["furnace_temperature"].round(1).tolist(),
        "fuel_rate": trend["fuel_rate"].round(1).tolist(),
    }

    return {
        "kpis": kpis,
        "compliance": compliance,
        "alerts": current_alerts,
        "trend": trend_data,
    }


@app.get("/api/forecast")
async def forecast(horizon: int = 48):
    horizon = min(horizon, 168)
    predictor = data_store["predictor"]
    df = data_store["df"]
    alerts_engine = data_store["alerts"]

    predictions = predictor.predict(df, horizon_hours=horizon)
    forecast_alerts = alerts_engine.check_forecast(df, horizon_hours=horizon)

    thresholds = {
        "SO2_emission": {"warning": 400, "critical": 500},
        "CO2_emission": {"warning": 12.0, "critical": 15.0},
        "NOx_emission": {"warning": 160, "critical": 200},
    }

    return {
        "predictions": predictions,
        "alerts": forecast_alerts,
        "thresholds": thresholds,
    }


@app.post("/api/simulate")
async def simulate(req: SimulationRequest):
    simulator = data_store["simulator"]

    overrides = {}
    if req.fuel_rate_mean is not None:
        overrides["fuel_rate"] = (req.fuel_rate_mean, req.fuel_rate_std or 60)
    if req.oxygen_enrichment_mean is not None:
        overrides["oxygen_enrichment"] = (req.oxygen_enrichment_mean, req.oxygen_enrichment_std or 2)
    if req.scrubber_efficiency_mean is not None:
        overrides["scrubber_efficiency"] = (req.scrubber_efficiency_mean, req.scrubber_efficiency_std or 2)
    if req.sulfur_content_mean is not None:
        overrides["sulfur_content"] = (req.sulfur_content_mean, req.sulfur_content_std or 0.5)

    results = simulator.run(
        n_simulations=req.n_simulations,
        overrides=overrides if overrides else None,
    )
    return results


@app.get("/api/drivers")
async def drivers():
    explainer = data_store["explainer"]
    return explainer.get_global_importance()


@app.post("/api/scenario")
async def scenario(req: ScenarioRequest):
    predictor = data_store["predictor"]
    explainer = data_store["explainer"]

    params = req.model_dump()
    params["ore_grade_cu"] = 1.2
    params["ore_grade_au"] = 0.5
    params["particle_size"] = 75
    params["air_flow_rate"] = 5000
    params["slag_ratio"] = 30
    params["residence_time"] = 45
    params["filter_condition"] = 0.9
    params["ambient_temperature"] = 28
    params["humidity"] = 65
    params["wind_speed"] = 3
    params["maintenance_status"] = "normal"
    params["hour_of_day"] = 12
    params["day_of_year"] = 180

    predictions = predictor.predict_single(params)
    contributions = explainer.explain_single(params)

    base_fuel = 800
    base_oxy = 25
    base_scrub = 92
    hourly_cost = (
        abs(req.fuel_rate - base_fuel) * 15000
        + abs(req.oxygen_enrichment - base_oxy) * 25000
        + abs(req.scrubber_efficiency - base_scrub) * 50000
    )

    compliance = {}
    limits = {"SO2_emission": 500, "CO2_emission": 15.0, "NOx_emission": 200}
    for t in TARGETS:
        pred = predictions[t]["prediction"]
        lim = limits[t]
        compliance[t] = {
            "value": round(pred, 2),
            "limit": lim,
            "compliant": pred < lim,
            "margin_pct": round((1 - pred / lim) * 100, 2),
        }

    return {
        "predictions": predictions,
        "contributions": contributions,
        "cost_per_hour": f"Rp {int(hourly_cost):,}",
        "cost_raw": int(hourly_cost),
        "compliance": compliance,
    }


@app.post("/api/optimize")
async def optimize(req: OptimizationRequest):
    optimizer = data_store["optimizer"]
    current_params = {
        "fuel_rate": req.current_fuel_rate,
        "oxygen_enrichment": req.current_oxygen_enrichment,
        "scrubber_efficiency": req.current_scrubber_efficiency,
    }
    weights = {
        "SO2_emission": req.so2_weight,
        "CO2_emission": req.co2_weight,
        "NOx_emission": req.nox_weight,
    }
    result = optimizer.optimize(
        current_params=current_params,
        production_target_tph=req.production_target_tph,
        emission_weights=weights,
    )
    return result


@app.get("/api/alerts")
async def alerts():
    df = data_store["df"]
    alerts_engine = data_store["alerts"]

    current = alerts_engine.check_current(df)
    forecast = alerts_engine.check_forecast(df, horizon_hours=24)
    compliance = alerts_engine.get_compliance_status(df)

    return {
        "current_alerts": current,
        "forecast_alerts": forecast,
        "compliance": compliance,
    }


@app.get("/api/model-metrics")
async def model_metrics():
    predictor = data_store["predictor"]
    return predictor.metrics


@app.get("/api/timeseries")
async def timeseries(hours: int = 720):
    df = data_store["df"]
    hours = min(hours, len(df))
    subset = df.tail(hours)

    return {
        "timestamps": subset["timestamp"].dt.strftime("%Y-%m-%dT%H:%M:%S").tolist(),
        "SO2_emission": subset["SO2_emission"].round(2).tolist(),
        "CO2_emission": subset["CO2_emission"].round(3).tolist(),
        "NOx_emission": subset["NOx_emission"].round(2).tolist(),
        "furnace_temperature": subset["furnace_temperature"].round(1).tolist(),
        "fuel_rate": subset["fuel_rate"].round(1).tolist(),
        "scrubber_efficiency": subset["scrubber_efficiency"].round(2).tolist(),
        "ore_feed_tph": subset["ore_feed_tph"].round(2).tolist(),
        "sulfur_content": subset["sulfur_content"].round(3).tolist(),
    }
