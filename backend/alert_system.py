"""
Alert System for emission threshold monitoring.
Detects current and predicted threshold exceedances.
"""
import numpy as np
import pandas as pd
from typing import Dict, List
from prediction_engine import EmissionPredictor, prepare_features, FEATURE_COLS, TARGETS
from datetime import datetime


REGULATORY_LIMITS = {
    "SO2_emission": {"warning": 400, "critical": 500, "unit": "ppm"},
    "CO2_emission": {"warning": 12.0, "critical": 15.0, "unit": "ton/hour"},
    "NOx_emission": {"warning": 160, "critical": 200, "unit": "ppm"},
}


class AlertSystem:
    def __init__(self, predictor: EmissionPredictor):
        self.predictor = predictor

    def check_current(self, df: pd.DataFrame) -> List[dict]:
        alerts = []
        latest = df.iloc[-1]
        ts = str(latest["timestamp"])

        for target, limits in REGULATORY_LIMITS.items():
            val = latest[target]
            if val >= limits["critical"]:
                alerts.append({
                    "type": "CRITICAL",
                    "target": target,
                    "message": f"{target.replace('_', ' ')} at {val:.1f} {limits['unit']} — EXCEEDS regulatory limit ({limits['critical']} {limits['unit']})",
                    "value": round(float(val), 2),
                    "threshold": limits["critical"],
                    "timestamp": ts,
                })
            elif val >= limits["warning"]:
                alerts.append({
                    "type": "WARNING",
                    "target": target,
                    "message": f"{target.replace('_', ' ')} at {val:.1f} {limits['unit']} — approaching regulatory limit",
                    "value": round(float(val), 2),
                    "threshold": limits["warning"],
                    "timestamp": ts,
                })

        return alerts

    def check_forecast(self, df: pd.DataFrame, horizon_hours: int = 24) -> List[dict]:
        alerts = []
        data = prepare_features(df)
        future = data.tail(horizon_hours)
        X = future[FEATURE_COLS]

        for target in TARGETS:
            preds = self.predictor.models[target].predict(X)
            std = self.predictor.residual_std[target]
            limits = REGULATORY_LIMITS[target]

            for i, (pred, ts) in enumerate(zip(preds, future["timestamp"])):
                upper = pred + 1.96 * std
                hours_ahead = i + 1

                if upper >= limits["critical"]:
                    prob = self._exceedance_probability(pred, std, limits["critical"])
                    alerts.append({
                        "type": "FORECAST_CRITICAL",
                        "target": target,
                        "message": f"{target.replace('_emission', '')} predicted to exceed critical limit in {hours_ahead}h (P={prob:.0%})",
                        "predicted_value": round(float(pred), 2),
                        "upper_bound": round(float(upper), 2),
                        "threshold": limits["critical"],
                        "hours_ahead": hours_ahead,
                        "exceedance_probability": round(prob, 4),
                        "timestamp": str(ts),
                    })
                    break
                elif upper >= limits["warning"]:
                    prob = self._exceedance_probability(pred, std, limits["warning"])
                    if prob > 0.3:
                        alerts.append({
                            "type": "FORECAST_WARNING",
                            "target": target,
                            "message": f"{target.replace('_emission', '')} may approach warning limit in {hours_ahead}h (P={prob:.0%})",
                            "predicted_value": round(float(pred), 2),
                            "upper_bound": round(float(upper), 2),
                            "threshold": limits["warning"],
                            "hours_ahead": hours_ahead,
                            "exceedance_probability": round(prob, 4),
                            "timestamp": str(ts),
                        })
                        break

        return alerts

    def get_compliance_status(self, df: pd.DataFrame) -> Dict[str, dict]:
        latest = df.iloc[-1]
        status = {}
        for target, limits in REGULATORY_LIMITS.items():
            val = latest[target]
            if val >= limits["critical"]:
                level = "CRITICAL"
            elif val >= limits["warning"]:
                level = "WARNING"
            else:
                level = "SAFE"

            margin = (limits["critical"] - val) / limits["critical"] * 100
            status[target] = {
                "current_value": round(float(val), 2),
                "warning_threshold": limits["warning"],
                "critical_threshold": limits["critical"],
                "unit": limits["unit"],
                "status": level,
                "margin_pct": round(float(margin), 2),
            }
        return status

    @staticmethod
    def _exceedance_probability(mean: float, std: float, threshold: float) -> float:
        from scipy.stats import norm
        if std <= 0:
            return 1.0 if mean >= threshold else 0.0
        return float(1 - norm.cdf(threshold, loc=mean, scale=std))
