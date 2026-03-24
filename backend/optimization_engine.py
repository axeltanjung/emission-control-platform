"""
Optimization Engine for emission minimization.
Uses SciPy to find optimal operational parameters.
"""
import numpy as np
from scipy.optimize import minimize, differential_evolution
from typing import Dict, Optional
from prediction_engine import EmissionPredictor, FEATURE_COLS, TARGETS


COST_RATES = {
    "fuel_rate": 15000,
    "oxygen_enrichment": 25000,
    "scrubber_efficiency": 50000,
}

DECISION_VARS = {
    "oxygen_enrichment": (21, 38),
    "fuel_rate": (500, 1200),
    "scrubber_efficiency": (75, 98),
}

FIXED_DEFAULTS = {
    "ore_feed_tph": 120,
    "ore_grade_cu": 1.2,
    "ore_grade_au": 0.5,
    "sulfur_content": 3.5,
    "moisture_content": 6.0,
    "particle_size": 75,
    "furnace_temperature": 1250,
    "air_flow_rate": 5000,
    "slag_ratio": 30,
    "residence_time": 45,
    "esp_efficiency": 95,
    "filter_condition": 0.9,
    "ambient_temperature": 28,
    "humidity": 65,
    "wind_speed": 3,
    "maintenance_encoded": 0,
    "hour_of_day": 12,
    "day_of_year": 180,
}


REGULATORY_LIMITS = {
    "SO2_emission": 500,
    "CO2_emission": 15.0,
    "NOx_emission": 200,
}


class OptimizationEngine:
    def __init__(self, predictor: EmissionPredictor):
        self.predictor = predictor

    def optimize(
        self,
        current_params: Optional[Dict] = None,
        production_target_tph: float = 100,
        emission_weights: Optional[Dict[str, float]] = None,
    ) -> dict:
        if emission_weights is None:
            emission_weights = {"SO2_emission": 0.4, "CO2_emission": 0.3, "NOx_emission": 0.3}

        base = {**FIXED_DEFAULTS}
        if current_params:
            base.update(current_params)

        bounds = [DECISION_VARS[k] for k in DECISION_VARS]
        decision_keys = list(DECISION_VARS.keys())

        current_vals = [base.get(k, (b[0] + b[1]) / 2) for k, b in zip(decision_keys, bounds)]
        current_emissions = self._predict(base)
        current_cost = self._compute_cost(current_vals, decision_keys)

        def objective(x):
            params = base.copy()
            for i, key in enumerate(decision_keys):
                params[key] = x[i]

            emissions = self._predict(params)
            emission_score = sum(
                emission_weights.get(t, 0.33) * emissions[t] / REGULATORY_LIMITS[t]
                for t in TARGETS
            )

            cost = self._compute_cost(x, decision_keys)
            cost_normalized = cost / 1e8

            penalty = 0
            for t in TARGETS:
                if emissions[t] > REGULATORY_LIMITS[t]:
                    penalty += 10 * (emissions[t] / REGULATORY_LIMITS[t] - 1) ** 2

            return emission_score + 0.1 * cost_normalized + penalty

        result = differential_evolution(
            objective,
            bounds=bounds,
            seed=42,
            maxiter=200,
            tol=1e-6,
            polish=True,
        )

        optimal_params = base.copy()
        for i, key in enumerate(decision_keys):
            optimal_params[key] = result.x[i]

        optimal_emissions = self._predict(optimal_params)
        optimal_cost = self._compute_cost(result.x, decision_keys)

        recommendations = {}
        for i, key in enumerate(decision_keys):
            recommendations[key] = {
                "current": round(current_vals[i], 2),
                "optimal": round(result.x[i], 2),
                "change": round(result.x[i] - current_vals[i], 2),
                "unit": self._get_unit(key),
            }

        emission_reduction = {}
        for t in TARGETS:
            curr = current_emissions[t]
            opt = optimal_emissions[t]
            reduction_pct = ((curr - opt) / curr) * 100 if curr > 0 else 0
            emission_reduction[t] = {
                "current": round(curr, 2),
                "optimized": round(opt, 2),
                "reduction_pct": round(reduction_pct, 2),
                "unit": "ppm" if t != "CO2_emission" else "ton/hour",
            }

        compliance = {}
        for t in TARGETS:
            limit = REGULATORY_LIMITS[t]
            compliance[t] = {
                "limit": limit,
                "optimized_value": round(optimal_emissions[t], 2),
                "compliant": optimal_emissions[t] < limit,
                "margin_pct": round((1 - optimal_emissions[t] / limit) * 100, 2),
            }

        return {
            "recommendations": recommendations,
            "emission_reduction": emission_reduction,
            "compliance": compliance,
            "cost_analysis": {
                "current_cost_per_hour": f"Rp {int(current_cost):,}",
                "optimal_cost_per_hour": f"Rp {int(optimal_cost):,}",
                "cost_difference": f"Rp {int(optimal_cost - current_cost):,}",
                "current_cost_raw": int(current_cost),
                "optimal_cost_raw": int(optimal_cost),
            },
            "optimization_score": round(1 - result.fun, 4),
            "converged": result.success,
        }

    def _predict(self, params: dict) -> Dict[str, float]:
        import pandas as pd
        row = {col: params.get(col, 0) for col in FEATURE_COLS}
        X = pd.DataFrame([row])[FEATURE_COLS]
        return {t: float(self.predictor.models[t].predict(X)[0]) for t in TARGETS}

    def _compute_cost(self, x, keys) -> float:
        cost = 0
        for i, key in enumerate(keys):
            rate = COST_RATES.get(key, 0)
            mid = (DECISION_VARS[key][0] + DECISION_VARS[key][1]) / 2
            cost += rate * abs(x[i] - mid) * 100
        return cost

    def _get_unit(self, key: str) -> str:
        units = {
            "oxygen_enrichment": "%",
            "fuel_rate": "Nm³/h",
            "scrubber_efficiency": "%",
        }
        return units.get(key, "")
