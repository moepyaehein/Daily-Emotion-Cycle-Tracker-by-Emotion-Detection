import { Face } from "../lib/types";
import { LOG_INTERVAL_MS } from "../lib/constants";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

let lastLogTime = 0;

/**
 * Triggers a background POST /log to save the current dominant emotion.
 * Throttled to prevent spamming the backend.
 */
export const tryLogEmotion = async (faces: Face[], isEnabled: boolean) => {
  if (!isEnabled || faces.length === 0) return;

  const now = Date.now();
  if (now - lastLogTime < LOG_INTERVAL_MS) {
    return; // Wait longer before logging again
  }

  const validFaces = faces.filter((face) => face.confidence >= 0.3);
  if (validFaces.length === 0) return;

  try {
    lastLogTime = now; // update optimistically

    await Promise.allSettled(
      validFaces.map((face) =>
        fetch(`${API_URL}/log`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            emotion: face.emotion,
            confidence: face.confidence,
            probs: face.probs,
            person_id: face.id,
          }),
        })
      )
    );
    console.debug(`[EmotionLogger] Logged ${validFaces.length} face snapshot(s)`);
  } catch (error) {
    console.warn(`[EmotionLogger] Failed to log emotion:`, error);
  }
};
