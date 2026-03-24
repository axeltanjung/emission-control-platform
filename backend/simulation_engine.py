"""
Monte Carlo Simulation Engine.
Simulates emission distributions under operational uncertainty.
"""
import numpy as np
import pandas as pd
from typing import Dict, Optional
from prediction_engine import EmissionPredictor, FEATURE_COLS, TARGETS


DEFAULT_PARAMS = {
    "ore_feed_tph": (120, 15),
    "ore_grade_cu": (1.2, 0.2),
    "ore_grade_au": (0.5, 0.08),
    "sulfur_content": (3.5, 0.5),
    "moisture_content": (6.0, 1.5),
    "particle_size": (75, 12),
    "furnace_temperature": (1250, 40),
    "oxygen_enrichment": (25, 2),
    "fuel_rate": (800, 60),
    "air_flow_rate": (5000, 300),
    "slag_ratio": (30, 3),
    "residence_time": (45, 5),
    "scrubber_efficiency": (92, 2),
    "esp_efficiency": (95, 1.5),
    "filter_condition": (0.9, 0.05),
    "ambient_temperature": (28, 4),
    "humidity": (65, 10),
    "wind_speed": (3, 1.5),
}


class SimulationEngine:
    def __init__(self, predictor: EmissionPredictor):
        self.predictor = predictor

    def run(
        self,
        n_simulations: int = 1000,
        overrides: Optional[Dict[str, tuple]] = None,
        maintenance_degraded_prob: float = 0.05,
        seed: int = 42,
    ) -> Dict[str, dict]:
        rng = np.random.default_rng(seed)
        params = {**DEFAULT_PARAMS}
        if overrides:
            params.update(overrides)

        rows = []
        for _ in range(n_simulations):
            row = {}
            for col, (mean, std) in params.items():
                row[col] = rng.normal(mean, std)
            row["maintenance_encoded"] = int(rng.random() < maintenance_degraded_prob)
            row["hour_of_day"] = rng.integers(0, 24)
            row["day_of_year"] = rng.integers(1, 366)
            rows.append(row)

        sim_df = pd.DataFrame(rows)
        for col in FEATURE_COLS:
            if col not in sim_df.columns:
                sim_df[col] = 0

        X = sim_df[FEATURE_COLS]
        results = {}
        for target in TARGETS:
            preds = self.predictor.models[target].predict(X)
            results[target] = {
                "mean": round(float(np.mean(preds)), 4),
                "std": round(float(np.std(preds)), 4),
                "min": round(float(np.min(preds)), 4),
                "max": round(float(np.max(preds)), 4),
                "p50": round(float(np.percentile(preds, 50)), 4),
                "p90": round(float(np.percentile(preds, 90)), 4),
                "p95": round(float(np.percentile(preds, 95)), 4),
                "p99": round(float(np.percentile(preds, 99)), 4),
                "histogram": self._compute_histogram(preds),
                "values": [round(float(v), 2) for v in preds],
            }
        return results

    def _compute_histogram(self, values: np.ndarray, bins: int = 40) -> dict:
        counts, edges = np.histogram(values, bins=bins)
        return {
            "counts": counts.tolist(),
            "bin_edges": [round(float(e), 2) for e in edges],
        }
