# Airport Management System (MERN)

Full-stack **MERN** (MongoDB, Express, React, Node.js) Airport Management System:

1. **AI Flight Recommendation System** *(Main Dashboard)*
   - Recommends flights based on ticket price, travel date, preferred airline, departure time, and previous booking preferences.
2. **Predictive Maintenance** *(Inside Employee Login)*
   - Predicts maintenance requirements for airport equipment using historical maintenance records and sensor telemetry (`temperature_c`, `vibration_mms`, `pressure_psi`, `operating_hours`, `days_since_service`, `error_count_24h`).
3. **Smart Runway & Gate Allocation** *(Internal Backend Only)*
   - Allocates non-overlapping gates and runways matching aircraft requirements and availability during flight scheduling (`POST /api/flights`, not exposed in the UI).

---

## Execution Steps in Bash

### 1. Extract & Configure Environment
```bash
unzip Airport_Management_System_MERN.zip
cd Airport_Management_System_MERN
cp .env.example .env
# Edit .env with your MongoDB URI (local mongodb://127.0.0.1:27017/airport_management or MongoDB Atlas)
```

### 2. Install Dependencies
```bash
# Python ML microservice dependencies
py -m pip install -r ml_service/requirements.txt

# Node.js backend & React frontend dependencies
npm --prefix server install
npm --prefix client install
```

### 3. Seed MongoDB (optional — server also auto-seeds on startup)
```bash
npm --prefix server run seed
```

### 4. Start All 3 Services (in 3 terminals)
**Terminal 1 — Python ML Service (Port 5002):**
```bash
cd Airport_Management_System_MERN/ml_service
py app.py
```

**Terminal 2 — Express + MongoDB Backend (Port 5001):**
```bash
cd Airport_Management_System_MERN/server
npm start
```

**Terminal 3 — React Vite Frontend (Port 5173):**
```bash
cd Airport_Management_System_MERN/client
npm run dev
```
Then open `http://localhost:5173` in your browser! *(Or run `npm --prefix client run build` once and access everything directly from Express on `http://127.0.0.1:5001`.)*
