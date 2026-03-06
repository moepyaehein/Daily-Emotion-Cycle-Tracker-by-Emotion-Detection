import { ApiRequest, ApiResponse } from "../lib/types";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

/**
 * Calls the Python FastAPI backend for face detection + emotion prediction.
 * Keeps the same function name/signature so your UI code stays unchanged.
 */
export const predictEmotion = async (data: ApiRequest): Promise<ApiResponse> => {
  const res = await fetch(`${API_URL}/predict`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      image: data.image,
      frameId: data.frameId ?? 0,
      multiFace: data.multiFace ?? true,
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Backend /predict failed (${res.status}): ${text}`);
  }

  // Python returns: { ts: number, faces: [...] }
  // Your frontend expects: { ts: number, faces: [...] }
  return res.json();
};
