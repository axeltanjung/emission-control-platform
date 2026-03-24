"""
SHAP-based Explainability Module.
Computes feature importance and per-prediction explanations.
"""
import numpy as np
import pandas as pd
import shap
from typing import Dict, List
from prediction_engine import EmissionPredictor, FEATURE_COLS, TARGETS, prepare_features


FEATURE_LABELS = {
    "ore_feed_tph": "Ore Feed Rate (tph)",
    "ore_grade_cu": "Copper Grade (%)",
    "ore_grade_au": "Gold Grade (g/t)",
    "sulfur_content": "Sulfur Content (%)",
    "moisture_content": "Moisture (%)",
    "particle_size": "Particle Size (μm)",
    "furnace_temperature": "Furnace Temp (°C)",
    "oxygen_enrichment": "O₂ Enrichment (%)",
    "fuel_rate": "Fuel Rate (Nm³/h)",
    "air_flow_rate": "Air Flow (Nm³/h)",
    "slag_ratio": "Slag Ratio (%)",
    "residence_time": "Residence Time (min)",
    "scrubber_efficiency": "Scrubber Eff. (%)",
    "esp_efficiency": "ESP Efficiency (%)",
    "maintenance_encoded": "Maintenance Status",
    "filter_condition": "Filter Condition",
    "ambient_temperature": "Ambient Temp (°C)",
    "humidity": "Humidity (%)",
    "wind_speed": "Wind Speed (m/s)",
    "hour_of_day": "Hour of Day",
    "day_of_year": "Day of Year",
}


class ExplainabilityEngine:
    def __init__(self, predictor: EmissionPredictor):
        self.predictor = predictor
        self.explainers: Dict[str, shap.TreeExplainer] = {}
        self.background_data = None

    def initialize(self, df: pd.DataFrame, sample_size: int = 200):
        data = prepare_features(df)
        X = data[FEATURE_COLS]
        self.background_data = X.sample(min(sample_size, len(X)), random_state=42)

        for target in TARGETS:
            self.explainers[target] = shap.TreeExplainer(
                self.predictor.models[target],
                data=self.background_data,
            )

    def get_global_importance(self) -> Dict[str, List[dict]]:
        results = {}
        for target in TARGETS:
            explainer = self.explainers[target]
            shap_values = explainer.shap_values(self.background_data)
            mean_abs = np.abs(shap_values).mean(axis=0)

            importance = []
            sorted_idx = np.argsort(mean_abs)[::-1]
            for idx in sorted_idx:
                feat = FEATURE_COLS[idx]
                importance.append({
                    "feature": feat,
                    "label": FEATURE_LABELS.get(feat, feat),
                    "importance": round(float(mean_abs[idx]), 4),
                })
            results[target] = importance
        return results

    def explain_single(self, params: dict) -> Dict[str, List[dict]]:
        row = {}
        for col in FEATURE_COLS:
            if col == "maintenance_encoded":
                row[col] = 1 if params.get("maintenance_status", "normal") == "degraded" else 0
            elif col == "hour_of_day":
                row[col] = params.get("hour_of_day", 12)
            elif col == "day_of_year":
                row[col] = params.get("day_of_year", 180)
            else:
                row[col] = params.get(col, 0)

        X = pd.DataFrame([row])[FEATURE_COLS]
        results = {}
        for target in TARGETS:
            sv = self.explainers[target].shap_values(X)[0]
            contributions = []
            sorted_idx = np.argsort(np.abs(sv))[::-1]
            for idx in sorted_idx[:10]:
                feat = FEATURE_COLS[idx]
                contributions.append({
                    "feature": feat,
                    "label": FEATURE_LABELS.get(feat, feat),
                    "shap_value": round(float(sv[idx]), 4),
                    "feature_value": round(float(X.iloc[0, idx]), 4),
                })
            results[target] = contributions
        return results
