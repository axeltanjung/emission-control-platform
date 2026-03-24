"""
ML Prediction Engine for emission forecasting.
Trains LightGBM models for SO2, CO2, NOx with confidence intervals.
"""
import numpy as np
import pandas as pd
import lightgbm as lgb
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_absolute_error, r2_score
import joblib
import os
from typing import Dict, Tuple, Optional


FEATURE_COLS = [
    "ore_feed_tph", "ore_grade_cu", "ore_grade_au", "sulfur_content",
    "moisture_content", "particle_size", "furnace_temperature",
    "oxygen_enrichment", "fuel_rate", "air_flow_rate", "slag_ratio",
    "residence_time", "scrubber_efficiency", "esp_efficiency",
    "maintenance_encoded", "filter_condition", "ambient_temperature",
    "humidity", "wind_speed", "hour_of_day", "day_of_year",
]

TARGETS = ["SO2_emission", "CO2_emission", "NOx_emission"]

MODEL_DIR = os.path.join(os.path.dirname(__file__), "models")


def prepare_features(df: pd.DataFrame) -> pd.DataFrame:
    data = df.copy()
    data["maintenance_encoded"] = (data["maintenance_status"] == "degraded").astype(int)
    data["hour_of_day"] = pd.to_datetime(data["timestamp"]).dt.hour
    data["day_of_year"] = pd.to_datetime(data["timestamp"]).dt.dayofyear
    return data


class EmissionPredictor:
    def __init__(self):
        self.models: Dict[str, lgb.LGBMRegressor] = {}
        self.residual_std: Dict[str, float] = {}
        self.metrics: Dict[str, Dict[str, float]] = {}

    def train(self, df: pd.DataFrame) -> Dict[str, Dict[str, float]]:
        data = prepare_features(df)
        X = data[FEATURE_COLS]

        for target in TARGETS:
            y = data[target]
            X_train, X_test, y_train, y_test = train_test_split(
                X, y, test_size=0.2, random_state=42
            )

            model = lgb.LGBMRegressor(
                n_estimators=500,
                learning_rate=0.05,
                max_depth=8,
                num_leaves=63,
                subsample=0.8,
                colsample_bytree=0.8,
                reg_alpha=0.1,
                reg_lambda=0.1,
                random_state=42,
                verbose=-1,
            )
            model.fit(
                X_train, y_train,
                eval_set=[(X_test, y_test)],
                callbacks=[lgb.early_stopping(50, verbose=False)],
            )

            preds = model.predict(X_test)
            residuals = y_test.values - preds
            self.residual_std[target] = float(np.std(residuals))

            mae = mean_absolute_error(y_test, preds)
            r2 = r2_score(y_test, preds)
            self.metrics[target] = {"mae": round(mae, 4), "r2": round(r2, 4)}
            self.models[target] = model

        return self.metrics

    def predict(self, df: pd.DataFrame, horizon_hours: int = 24) -> Dict[str, dict]:
        data = prepare_features(df)
        last_rows = data.tail(horizon_hours)
        X = last_rows[FEATURE_COLS]

        results = {}
        for target in TARGETS:
            model = self.models[target]
            preds = model.predict(X)
            std = self.residual_std[target]

            results[target] = {
                "timestamps": last_rows["timestamp"].dt.strftime("%Y-%m-%dT%H:%M:%S").tolist(),
                "predictions": preds.tolist(),
                "lower_bound": (preds - 1.96 * std).tolist(),
                "upper_bound": (preds + 1.96 * std).tolist(),
                "mean": float(np.mean(preds)),
                "std": float(std),
            }
        return results

    def predict_single(self, params: dict) -> Dict[str, dict]:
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
            pred = float(self.models[target].predict(X)[0])
            std = self.residual_std[target]
            results[target] = {
                "prediction": pred,
                "lower_bound": pred - 1.96 * std,
                "upper_bound": pred + 1.96 * std,
            }
        return results

    def save(self, path: str = MODEL_DIR):
        os.makedirs(path, exist_ok=True)
        for target, model in self.models.items():
            joblib.dump(model, os.path.join(path, f"{target}_model.pkl"))
        joblib.dump(self.residual_std, os.path.join(path, "residual_std.pkl"))
        joblib.dump(self.metrics, os.path.join(path, "metrics.pkl"))

    def load(self, path: str = MODEL_DIR):
        for target in TARGETS:
            self.models[target] = joblib.load(os.path.join(path, f"{target}_model.pkl"))
        self.residual_std = joblib.load(os.path.join(path, "residual_std.pkl"))
        self.metrics = joblib.load(os.path.join(path, "metrics.pkl"))
