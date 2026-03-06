# MoodCam

MoodCam is a real-time facial emotion detection web app.
It captures webcam frames in the browser, sends them to a FastAPI backend, detects faces, predicts emotions with a trained ResNet-18 model, and shows live + daily analytics.

## What This Project Includes

- Frontend (Vite + React + TypeScript)
- Backend API (FastAPI + MediaPipe + OpenCV + PyTorch)
- Emotion logging to SQLite
- Daily analytics dashboard (distribution, hourly heatmap, insights)
- Training pipeline for FER-2013 images

## Main Features

- Real-time webcam emotion detection
- Single-face and multi-face mode
- EMA smoothing for stable live probabilities
- Face tracking between frames
- Auto logging snapshots to local database
- Dashboard with:
  - Dominant emotion
  - Happiest hour
  - Daily trend
  - Emotion distribution
  - Hourly emotion mix (100% stacked)
  - Habit insight text + tips

## Emotion Classes

- angry
- disgust
- fear
- happy
- neutral
- sad
- surprise

## Tech Stack

### Frontend

- React 19
- TypeScript
- Vite
- Recharts
- Lucide icons

### Backend

- FastAPI
- MediaPipe (face detection)
- OpenCV
- PyTorch + torchvision
- SQLite (`backend/emotion_logs.db`)

### Training

- torchvision ResNet-18 transfer learning
- FER-2013 image folders (`training/data/train`, `training/data/test`)

## Project Structure

```text
moodcam/
  backend/
    main.py
    emotion_logs.db
    weights/
  components/
  services/
  lib/
  training/
    train_fer2013_images.py
    data/
    out/
```

## Setup and Run

## 1. Frontend

From project root:

```powershell
npm install
npm run dev
```

Frontend URL:

- `http://localhost:5173`

## 2. Backend

From project root:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --port 8000
```

Backend URL:

- `http://localhost:8000`

Note:

- In some Windows environments, `--reload` may fail due process/permission issues. If that happens, run without `--reload`.

## Environment Variable

Create `.env.local` in root (already present in this project):

```env
VITE_API_URL=http://localhost:8000
```

## API Endpoints

- `GET /health`
  - backend status, device, classes
- `POST /predict`
  - input: base64 image frame
  - output: detected faces + emotion probabilities
- `POST /log`
  - stores one snapshot (emotion, confidence, probs)
- `GET /logs?date=YYYY-MM-DD`
  - raw snapshots for day
- `GET /stats/daily?date=YYYY-MM-DD`
  - daily aggregates + hourly breakdown
- `GET /stats/insights?date=YYYY-MM-DD`
  - trend + summary + tips + emotion flow

## What Is a Snapshot?

A snapshot is one saved emotion record in DB.
When auto-log is enabled, frontend sends a log roughly every 10 seconds (throttled and confidence-filtered).

## Daily Trend Logic (Current)

`/stats/insights` computes trend by splitting the day snapshots into two halves and comparing average emotional balance score.

Score per snapshot:

```text
score = happy + surprise - angry - fear - sad - disgust
```

Trend result:

- `more_positive`: second-half average score is higher by more than 0.05
- `less_positive`: second-half average score is lower by more than 0.05
- `stable`: difference is within +/-0.05

## Charts: Why Percentages Can Differ

- Emotion Distribution donut uses dominant-label frequency (winner per snapshot).
- Hourly Heatmap uses average probabilities per hour.

So values can differ and still be correct.

## Training (Optional)

From `training/`:

```powershell
pip install -r requirements.txt
python train_fer2013_images.py
```

Outputs:

- `training/out/emotion_resnet18.pt`
- `training/out/class_names.json`

For backend inference, weights should exist in:

- `backend/weights/emotion_resnet18.pt`
- `backend/weights/class_names.json`

## Troubleshooting

- Camera not opening:
  - Use `localhost`/`127.0.0.1` or HTTPS (secure context requirement)
  - Check browser + OS camera permissions
- Empty dashboard:
  - Ensure session is running and auto-log is enabled
  - Select date that has logs
- Backend not reachable from frontend:
  - Verify `.env.local` `VITE_API_URL`
  - Verify backend running on port 8000
