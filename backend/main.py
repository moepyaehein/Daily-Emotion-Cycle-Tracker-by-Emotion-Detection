from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import base64
import cv2
import numpy as np
import time
import mediapipe as mp
import json
import sqlite3
import os
from datetime import datetime, date
from collections import defaultdict
from typing import Optional

import torch
import torch.nn.functional as F
import torchvision.transforms as T
import torchvision.models as models

# -----------------------------
# FastAPI setup
# -----------------------------
app = FastAPI(title="MoodCam Backend", version="2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000", "http://127.0.0.1:3000",
        "http://localhost:5173", "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# -----------------------------
# SQLite Database Setup
# -----------------------------
DB_PATH = os.path.join(os.path.dirname(__file__), "emotion_logs.db")

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db()
    conn.execute("""
        CREATE TABLE IF NOT EXISTS emotion_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp TEXT NOT NULL,
            dominant_emotion TEXT NOT NULL,
            confidence REAL NOT NULL,
            probs TEXT NOT NULL,
            person_id INTEGER NOT NULL DEFAULT 1
        )
    """)
    conn.execute("""
        CREATE INDEX IF NOT EXISTS idx_timestamp ON emotion_logs(timestamp)
    """)
    # Lightweight migration for old DB files created before person_id support.
    cols = [r[1] for r in conn.execute("PRAGMA table_info(emotion_logs)").fetchall()]
    if "person_id" not in cols:
        conn.execute("ALTER TABLE emotion_logs ADD COLUMN person_id INTEGER NOT NULL DEFAULT 1")
    conn.execute("""
        CREATE INDEX IF NOT EXISTS idx_timestamp_person ON emotion_logs(timestamp, person_id)
    """)
    conn.commit()
    conn.close()

init_db()

# -----------------------------
# MediaPipe Face Detector
# -----------------------------
mp_face = mp.solutions.face_detection
face_detector = mp_face.FaceDetection(model_selection=0, min_detection_confidence=0.6)

class PredictRequest(BaseModel):
    image: str
    frameId: int | None = None
    multiFace: bool | None = True

class LogRequest(BaseModel):
    emotion: str
    confidence: float
    probs: dict
    person_id: int = 1

def decode_data_url(data_url: str) -> np.ndarray:
    """Converts 'data:image/jpeg;base64,...' -> BGR OpenCV image"""
    if "," in data_url:
        _, b64 = data_url.split(",", 1)
    else:
        b64 = data_url
    img_bytes = base64.b64decode(b64)
    img_arr = np.frombuffer(img_bytes, dtype=np.uint8)
    img = cv2.imdecode(img_arr, cv2.IMREAD_COLOR)
    return img

def clip_box(x, y, w, h, W, H):
    x = max(0, min(x, W - 1))
    y = max(0, min(y, H - 1))
    w = max(1, min(w, W - x))
    h = max(1, min(h, H - y))
    return x, y, w, h

# -----------------------------
# Load trained emotion model
# -----------------------------
DEVICE = "cuda" if torch.cuda.is_available() else "cpu"

with open("weights/class_names.json", "r") as f:
    CLASS_NAMES = json.load(f)

emotion_model = models.resnet18(weights=None)
emotion_model.fc = torch.nn.Linear(emotion_model.fc.in_features, len(CLASS_NAMES))
emotion_model.load_state_dict(torch.load("weights/emotion_resnet18.pt", map_location=DEVICE))
emotion_model.to(DEVICE)
emotion_model.eval()

# Must match training transforms
infer_tf = T.Compose([
    T.ToPILImage(),
    T.Resize((224, 224)),
    T.Grayscale(num_output_channels=3),
    T.ToTensor(),
    T.Normalize([0.5]*3, [0.5]*3),
])

def predict_emotion(face_bgr: np.ndarray):
    """Returns (emotion_label, confidence, probs_dict)"""
    # handle empty crop
    if face_bgr is None or face_bgr.size == 0:
        return "neutral", 0.0, {c: 0.0 for c in CLASS_NAMES}

    face_rgb = cv2.cvtColor(face_bgr, cv2.COLOR_BGR2RGB)
    x = infer_tf(face_rgb).unsqueeze(0).to(DEVICE)

    with torch.no_grad():
        logits = emotion_model(x)
        probs = F.softmax(logits, dim=1).cpu().numpy()[0]

    probs_dict = {CLASS_NAMES[i]: float(probs[i]) for i in range(len(CLASS_NAMES))}
    best_idx = int(np.argmax(probs))
    emotion = CLASS_NAMES[best_idx]
    conf = float(probs[best_idx])
    return emotion, conf, probs_dict

# ============================================================
# ENDPOINTS
# ============================================================

@app.get("/")
def root():
    return {
        "name": "MoodCam Backend",
        "status": "ok",
        "docs": "/docs",
        "health": "/health",
    }

@app.get("/health")
def health():
    return {"ok": True, "device": DEVICE, "classes": CLASS_NAMES}

# ---------- Real-time predict (unchanged) ----------

@app.post("/predict")
def predict(req: PredictRequest):
    ts = time.time()
    img = decode_data_url(req.image)
    if img is None:
        return {"ts": ts, "faces": []}

    H, W = img.shape[:2]
    rgb = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)

    result = face_detector.process(rgb)
    detections = result.detections or []

    faces = []
    for idx, det in enumerate(detections):
        box = det.location_data.relative_bounding_box
        x = int(box.xmin * W)
        y = int(box.ymin * H)
        w = int(box.width * W)
        h = int(box.height * H)
        x, y, w, h = clip_box(x, y, w, h, W, H)

        # Crop face for the model
        face_crop = img[y:y+h, x:x+w]
        emotion, conf, probs = predict_emotion(face_crop)

        faces.append({
            "id": idx + 1,
            "box": [x, y, w, h],
            "emotion": emotion,
            "confidence": float(conf),
            "probs": probs
        })

        if req.multiFace is False:
            break

    return {"ts": ts, "faces": faces}

# ---------- Emotion Logging ----------

@app.post("/log")
def log_emotion(req: LogRequest):
    """Save a single emotion snapshot to the database."""
    ts = datetime.now().isoformat()
    conn = get_db()
    conn.execute(
        "INSERT INTO emotion_logs (timestamp, dominant_emotion, confidence, probs, person_id) VALUES (?, ?, ?, ?, ?)",
        (ts, req.emotion, req.confidence, json.dumps(req.probs), req.person_id)
    )
    conn.commit()
    conn.close()
    return {"ok": True, "timestamp": ts, "person_id": req.person_id}

@app.get("/logs")
def get_logs(
    date: Optional[str] = Query(None, description="Date in YYYY-MM-DD format"),
    person_id: Optional[int] = Query(None, description="Tracked face/person ID"),
):
    """Retrieve emotion logs for a given date (defaults to today)."""
    if date is None:
        date = datetime.now().strftime("%Y-%m-%d")

    conn = get_db()
    if person_id is None:
        rows = conn.execute(
            "SELECT * FROM emotion_logs WHERE timestamp LIKE ? ORDER BY timestamp ASC",
            (f"{date}%",)
        ).fetchall()
    else:
        rows = conn.execute(
            "SELECT * FROM emotion_logs WHERE timestamp LIKE ? AND person_id = ? ORDER BY timestamp ASC",
            (f"{date}%", person_id)
        ).fetchall()
    conn.close()

    logs = []
    for r in rows:
        logs.append({
            "id": r["id"],
            "timestamp": r["timestamp"],
            "dominant_emotion": r["dominant_emotion"],
            "confidence": r["confidence"],
            "probs": json.loads(r["probs"]),
            "person_id": r["person_id"],
        })

    return {"date": date, "person_id": person_id, "count": len(logs), "logs": logs}

@app.get("/stats/persons")
def list_persons(date: Optional[str] = Query(None, description="Date in YYYY-MM-DD format")):
    """List tracked person IDs that have logs on a given date."""
    if date is None:
        date = datetime.now().strftime("%Y-%m-%d")

    conn = get_db()
    rows = conn.execute(
        """
        SELECT person_id, COUNT(*) as snapshots
        FROM emotion_logs
        WHERE timestamp LIKE ?
        GROUP BY person_id
        ORDER BY person_id ASC
        """,
        (f"{date}%",)
    ).fetchall()
    conn.close()

    persons = [{"person_id": r["person_id"], "snapshots": r["snapshots"]} for r in rows]
    return {"date": date, "persons": persons}

# ---------- Daily Statistics ----------

@app.get("/stats/daily")
def daily_stats(
    date: Optional[str] = Query(None, description="Date in YYYY-MM-DD format"),
    person_id: Optional[int] = Query(None, description="Tracked face/person ID"),
):
    """Compute daily emotion analytics for a given date."""
    if date is None:
        date = datetime.now().strftime("%Y-%m-%d")

    conn = get_db()
    if person_id is None:
        rows = conn.execute(
            "SELECT * FROM emotion_logs WHERE timestamp LIKE ? ORDER BY timestamp ASC",
            (f"{date}%",)
        ).fetchall()
    else:
        rows = conn.execute(
            "SELECT * FROM emotion_logs WHERE timestamp LIKE ? AND person_id = ? ORDER BY timestamp ASC",
            (f"{date}%", person_id)
        ).fetchall()
    conn.close()

    if not rows:
        return {
            "date": date,
            "total_snapshots": 0,
            "emotion_percentages": {},
            "dominant_emotion": None,
            "happiest_time": None,
            "avg_confidence": 0,
            "hourly_breakdown": []
        }

    # --- Count dominant emotion occurrences ---
    emotion_counts = defaultdict(int)
    total_confidence = 0.0
    hourly_data = defaultdict(lambda: {"count": 0, "probs_sum": defaultdict(float)})

    for r in rows:
        emotion_counts[r["dominant_emotion"]] += 1
        total_confidence += r["confidence"]

        # Parse hour from timestamp
        try:
            ts = datetime.fromisoformat(r["timestamp"])
            hour = ts.hour
        except:
            hour = 0

        probs = json.loads(r["probs"])
        hourly_data[hour]["count"] += 1
        for emo, val in probs.items():
            hourly_data[hour]["probs_sum"][emo] += val

    total = len(rows)

    # Emotion percentages
    emotion_percentages = {emo: round(count / total * 100, 1) for emo, count in emotion_counts.items()}

    # Dominant emotion
    dominant_emotion = max(emotion_counts, key=emotion_counts.get)

    # Happiest time — hour with highest avg "happy" probability
    happiest_hour = None
    max_happy_avg = -1
    for hour, data in hourly_data.items():
        if data["count"] > 0:
            happy_avg = data["probs_sum"].get("happy", 0) / data["count"]
            if happy_avg > max_happy_avg:
                max_happy_avg = happy_avg
                happiest_hour = hour

    happiest_time = f"{happiest_hour:02d}:00" if happiest_hour is not None else None

    # Hourly breakdown
    hourly_breakdown = []
    for hour in sorted(hourly_data.keys()):
        data = hourly_data[hour]
        avg_probs = {}
        for emo, total_val in data["probs_sum"].items():
            avg_probs[emo] = round(total_val / data["count"], 3)
        hourly_breakdown.append({
            "hour": f"{hour:02d}:00",
            "count": data["count"],
            "avg_probs": avg_probs
        })

    return {
        "date": date,
        "total_snapshots": total,
        "emotion_percentages": emotion_percentages,
        "dominant_emotion": dominant_emotion,
        "happiest_time": happiest_time,
        "avg_confidence": round(total_confidence / total, 3),
        "hourly_breakdown": hourly_breakdown
    }

# ---------- Habit Insights ----------

INSIGHT_TIPS = {
    "happy": [
        "You're having a great day! Keep doing what you're doing 😊",
        "Your positive energy is strong — consider journaling what made you happy today.",
    ],
    "sad": [
        "It seems like a tough day. Try taking a short walk or listening to uplifting music 🎵",
        "Reach out to a friend or loved one — connection helps lift mood.",
    ],
    "angry": [
        "Stress levels seem high. Try deep breathing: inhale 4s, hold 4s, exhale 4s 🧘",
        "Consider stepping away from the screen for 5-10 minutes to reset.",
    ],
    "fear": [
        "Feeling anxious? Try grounding exercises — name 5 things you can see around you.",
        "A warm drink and a short break can help calm nervous energy ☕",
    ],
    "surprise": [
        "Lots of surprises today! Embrace the unexpected and stay curious 🌟",
    ],
    "disgust": [
        "Something seems to be bothering you. Take a moment to identify what it is.",
        "Try shifting your environment — open a window, change your workspace, or play calming music.",
    ],
    "neutral": [
        "Your mood has been steady today. Consider adding a fun activity to boost energy!",
        "A stable mood is great for productivity — take advantage of your focus time 💪",
    ],
}

@app.get("/stats/insights")
def get_insights(
    date: Optional[str] = Query(None, description="Date in YYYY-MM-DD format"),
    person_id: Optional[int] = Query(None, description="Tracked face/person ID"),
):
    """Generate habit-level insights and tips based on daily emotion patterns."""
    if date is None:
        date = datetime.now().strftime("%Y-%m-%d")

    conn = get_db()
    if person_id is None:
        rows = conn.execute(
            "SELECT * FROM emotion_logs WHERE timestamp LIKE ? ORDER BY timestamp ASC",
            (f"{date}%",)
        ).fetchall()
    else:
        rows = conn.execute(
            "SELECT * FROM emotion_logs WHERE timestamp LIKE ? AND person_id = ? ORDER BY timestamp ASC",
            (f"{date}%", person_id)
        ).fetchall()
    conn.close()

    if not rows:
        return {
            "date": date,
            "trend": "no_data",
            "summary": "No emotion data recorded for this day yet. Start a session to begin tracking!",
            "tips": [],
            "emotion_flow": []
        }

    # Count emotions
    emotion_counts = defaultdict(int)
    for r in rows:
        emotion_counts[r["dominant_emotion"]] += 1

    total = len(rows)
    dominant = max(emotion_counts, key=emotion_counts.get)

    # Trend analysis based on weighted emotional balance score
    mid = total // 2
    first_half_score = 0.0
    second_half_score = 0.0

    for i, r in enumerate(rows):
        probs = json.loads(r["probs"])
        score = (
            probs.get("happy", 0)
            + probs.get("surprise", 0)
            - probs.get("angry", 0)
            - probs.get("fear", 0)
            - probs.get("sad", 0)
            - probs.get("disgust", 0)
        )
        if i < mid:
            first_half_score += score
        else:
            second_half_score += score

    first_avg = first_half_score / max(mid, 1)
    second_avg = second_half_score / max(total - mid, 1)

    if second_avg > first_avg + 0.05:
        trend = "more_positive"
    elif first_avg > second_avg + 0.05:
        trend = "less_positive"
    else:
        trend = "stable"

    # Generate summary
    pct = round(emotion_counts[dominant] / total * 100)
    summary_templates = {
        "more_positive": f"Your emotional balance shifted more positive as the day went on. You were mostly {dominant} ({pct}% of the time).",
        "less_positive": f"Your emotional balance shifted less positive later in the day. You were mostly {dominant} ({pct}% of the time). Consider a calming reset before ending the day.",
        "stable": f"Your emotional balance stayed fairly stable today. You were mostly {dominant} ({pct}% of the time).",
    }

    # Pick tips based on the dominant emotion
    tips = INSIGHT_TIPS.get(dominant, INSIGHT_TIPS["neutral"])
    selected_tips = tips[:2] if len(tips) >= 2 else tips

    # Emotion flow — simplified timeline of dominant emotions
    emotion_flow = []
    for r in rows:
        try:
            ts = datetime.fromisoformat(r["timestamp"])
            time_str = ts.strftime("%H:%M")
        except:
            time_str = "??:??"
        emotion_flow.append({"time": time_str, "emotion": r["dominant_emotion"]})

    return {
        "date": date,
        "trend": trend,
        "summary": summary_templates[trend],
        "tips": selected_tips,
        "emotion_flow": emotion_flow
    }
