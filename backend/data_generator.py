"""
Synthetic Data Generator for Mining Smelter Emissions.
Generates 6-12 months of hourly operational data with realistic
physical relationships, seasonal patterns, and anomaly scenarios.
"""
import numpy as np
import pandas as pd
from datetime import datetime, timedelta


class SmelterDataGenerator:
    def __init__(self, seed: int = 42):
        self.rng = np.random.default_rng(seed)
        self.regulatory_limits = {
            "SO2_ppm": 500,
            "CO2_tph": 15.0,
            "NOx_ppm": 200,
        }

    def generate(self, start_date: str = "2025-04-01", months: int = 9) -> pd.DataFrame:
        start = pd.Timestamp(start_date)
        hours = months * 30 * 24
        timestamps = pd.date_range(start, periods=hours, freq="h")
        n = len(timestamps)

        hour_of_day = np.array([t.hour for t in timestamps])
        day_of_year = np.array([t.dayofyear for t in timestamps])

        diurnal = np.sin(2 * np.pi * hour_of_day / 24)
        seasonal = np.sin(2 * np.pi * day_of_year / 365)

        maintenance_status = self._generate_maintenance_events(n)
        degraded = (maintenance_status == "degraded").astype(float)

        ore_feed_tph = 120 + 20 * diurnal + 10 * seasonal + self.rng.normal(0, 5, n)
        ore_feed_tph = np.clip(ore_feed_tph, 60, 200)

        ore_grade_cu = 1.2 + 0.3 * seasonal + self.rng.normal(0, 0.15, n)
        ore_grade_cu = np.clip(ore_grade_cu, 0.3, 3.0)

        ore_grade_au = 0.5 + 0.1 * seasonal + self.rng.normal(0, 0.05, n)
        ore_grade_au = np.clip(ore_grade_au, 0.05, 1.5)

        sulfur_content = 3.5 + 0.8 * seasonal + 0.5 * (ore_grade_cu - 1.2) + self.rng.normal(0, 0.3, n)
        sulfur_content = np.clip(sulfur_content, 0.5, 8.0)

        moisture_content = 6.0 + 2.0 * seasonal + 1.5 * np.sin(2 * np.pi * day_of_year / 365 + np.pi / 4) + self.rng.normal(0, 0.8, n)
        moisture_content = np.clip(moisture_content, 1.0, 15.0)

        particle_size = 75 + 15 * self.rng.standard_normal(n) + 5 * degraded * self.rng.standard_normal(n)
        particle_size = np.clip(particle_size, 20, 200)

        furnace_temperature = 1250 + 50 * diurnal + 30 * seasonal - 20 * (moisture_content - 6) / 6 + self.rng.normal(0, 15, n)
        furnace_temperature += 80 * degraded
        furnace_temperature = np.clip(furnace_temperature, 1050, 1500)

        oxygen_enrichment = 25 + 3 * diurnal + self.rng.normal(0, 1.5, n)
        oxygen_enrichment = np.clip(oxygen_enrichment, 21, 40)

        fuel_rate = 800 + 100 * (ore_feed_tph - 120) / 40 + 50 * (moisture_content - 6) / 6 + self.rng.normal(0, 30, n)
        fuel_rate += 150 * degraded
        fuel_rate = np.clip(fuel_rate, 400, 1500)

        air_flow_rate = 5000 + 500 * (ore_feed_tph - 120) / 40 + 200 * diurnal + self.rng.normal(0, 150, n)
        air_flow_rate = np.clip(air_flow_rate, 3000, 8000)

        slag_ratio = 30 + 5 * (ore_grade_cu - 1.2) + 3 * (furnace_temperature - 1250) / 100 + self.rng.normal(0, 2, n)
        slag_ratio = np.clip(slag_ratio, 15, 55)

        residence_time = 45 + 10 * (1 - (ore_feed_tph - 60) / 140) + self.rng.normal(0, 3, n)
        residence_time = np.clip(residence_time, 20, 90)

        scrubber_base = 92 - 8 * degraded
        scrubber_efficiency = scrubber_base + self.rng.normal(0, 1.5, n)
        scrubber_efficiency = np.clip(scrubber_efficiency, 60, 99)

        esp_base = 95 - 10 * degraded
        esp_efficiency = esp_base + self.rng.normal(0, 1.0, n)
        esp_efficiency = np.clip(esp_efficiency, 65, 99.5)

        filter_condition = 0.9 - 0.3 * degraded + self.rng.normal(0, 0.05, n)
        filter_condition = np.clip(filter_condition, 0.1, 1.0)

        ambient_temperature = 28 + 8 * seasonal + 5 * diurnal + self.rng.normal(0, 2, n)
        humidity = 65 + 15 * seasonal + self.rng.normal(0, 5, n)
        humidity = np.clip(humidity, 20, 100)
        wind_speed = 3 + 2 * np.abs(self.rng.standard_normal(n)) + 1.5 * diurnal
        wind_speed = np.clip(wind_speed, 0.5, 20)

        so2_raw = (
            50
            + 80 * (sulfur_content / 3.5)
            + 40 * (fuel_rate / 800)
            + 30 * (furnace_temperature - 1250) / 100
            + 15 * (ore_feed_tph - 120) / 40
            - 10 * (oxygen_enrichment - 25) / 5
            + 20 * (moisture_content - 6) / 6
        )
        so2_scrubbed = so2_raw * (1 - scrubber_efficiency / 100)
        so2_emission = so2_scrubbed + self.rng.normal(0, 8, n)
        lag_noise = np.roll(self.rng.normal(0, 3, n), 2)
        so2_emission += lag_noise
        so2_emission += 200 * degraded * self.rng.uniform(0.5, 1.5, n)
        so2_emission = np.clip(so2_emission, 5, 1200)

        co2_emission = (
            2.0
            + 5.0 * (fuel_rate / 800)
            + 2.0 * (ore_feed_tph / 120)
            + 1.5 * (furnace_temperature - 1250) / 200
            + 0.5 * (1 - oxygen_enrichment / 40)
            + self.rng.normal(0, 0.3, n)
        )
        co2_emission += 3.0 * degraded * self.rng.uniform(0.5, 1.5, n)
        co2_emission = np.clip(co2_emission, 1.0, 30.0)

        nox_raw = (
            40
            + 50 * (furnace_temperature - 1250) / 200
            + 25 * (fuel_rate / 800)
            + 15 * (air_flow_rate / 5000)
            + 10 * (oxygen_enrichment - 25) / 5
            + self.rng.normal(0, 5, n)
        )
        nox_emission = nox_raw * (1 - (esp_efficiency - 80) / 100)
        nox_emission += 80 * degraded * self.rng.uniform(0.5, 1.5, n)
        nox_emission = np.clip(nox_emission, 10, 600)

        df = pd.DataFrame({
            "timestamp": timestamps,
            "ore_feed_tph": np.round(ore_feed_tph, 2),
            "ore_grade_cu": np.round(ore_grade_cu, 3),
            "ore_grade_au": np.round(ore_grade_au, 3),
            "sulfur_content": np.round(sulfur_content, 3),
            "moisture_content": np.round(moisture_content, 2),
            "particle_size": np.round(particle_size, 1),
            "furnace_temperature": np.round(furnace_temperature, 1),
            "oxygen_enrichment": np.round(oxygen_enrichment, 2),
            "fuel_rate": np.round(fuel_rate, 1),
            "air_flow_rate": np.round(air_flow_rate, 1),
            "slag_ratio": np.round(slag_ratio, 2),
            "residence_time": np.round(residence_time, 1),
            "scrubber_efficiency": np.round(scrubber_efficiency, 2),
            "esp_efficiency": np.round(esp_efficiency, 2),
            "maintenance_status": maintenance_status,
            "filter_condition": np.round(filter_condition, 3),
            "ambient_temperature": np.round(ambient_temperature, 1),
            "humidity": np.round(humidity, 1),
            "wind_speed": np.round(wind_speed, 2),
            "SO2_emission": np.round(so2_emission, 2),
            "CO2_emission": np.round(co2_emission, 3),
            "NOx_emission": np.round(nox_emission, 2),
        })
        return df

    def _generate_maintenance_events(self, n: int) -> np.ndarray:
        status = np.full(n, "normal", dtype=object)
        i = 0
        while i < n:
            normal_duration = int(self.rng.exponential(500))
            i += normal_duration
            if i >= n:
                break
            degraded_duration = int(self.rng.integers(24, 168))
            end = min(i + degraded_duration, n)
            status[i:end] = "degraded"
            i = end
        return status


if __name__ == "__main__":
    gen = SmelterDataGenerator()
    df = gen.generate()
    df.to_csv("smelter_data.csv", index=False)
    print(f"Generated {len(df)} rows")
    print(df.describe())
