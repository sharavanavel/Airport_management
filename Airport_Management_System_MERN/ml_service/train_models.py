import numpy as np
from sklearn.ensemble import IsolationForest, RandomForestClassifier

EQUIPMENT_TYPE_MAP = {
    "Runway Lighting": 0,
    "Jetbridge": 1,
    "Baggage Carousel": 2,
    "ILS Radar": 3,
    "Fuel Pump": 4,
    "HVAC Chiller": 5,
}


def build_maintenance_models():
    """
    Train a RandomForestClassifier and IsolationForest on historical airport
    equipment maintenance & sensor records.
    Features:
      [temperature_c, vibration_mms, pressure_psi, operating_hours,
       days_since_service, error_count_24h, equipment_type_code]
    """
    rng = np.random.default_rng(42)

    # Healthy baseline samples (label = 0)
    n_healthy = 350
    healthy = np.column_stack([
        rng.normal(46.0, 6.0, n_healthy).clip(20, 68),
        rng.normal(2.1, 0.7, n_healthy).clip(0.3, 4.2),
        rng.normal(102.0, 10.0, n_healthy).clip(75, 130),
        rng.uniform(200, 4200, n_healthy),
        rng.uniform(1, 75, n_healthy),
        rng.poisson(0.6, n_healthy).clip(0, 3),
        rng.integers(0, 6, n_healthy),
    ])

    # Degraded / maintenance-required samples (label = 1)
    n_fault = 250
    faulty = np.column_stack([
        rng.normal(79.0, 9.0, n_fault).clip(58, 115),
        rng.normal(6.8, 1.6, n_fault).clip(3.8, 12.5),
        rng.normal(142.0, 18.0, n_fault).clip(45, 195),
        rng.uniform(3500, 9500, n_fault),
        rng.uniform(55, 180, n_fault),
        rng.poisson(6.5, n_fault).clip(2, 25),
        rng.integers(0, 6, n_fault),
    ])

    X = np.vstack([healthy, faulty])
    y = np.concatenate([np.zeros(n_healthy, dtype=int), np.ones(n_fault, dtype=int)])

    rf_model = RandomForestClassifier(
        n_estimators=120,
        max_depth=8,
        random_state=42,
    )
    rf_model.fit(X, y)

    iso_model = IsolationForest(
        n_estimators=100,
        contamination=0.12,
        random_state=42,
    )
    iso_model.fit(healthy)

    return rf_model, iso_model
