export type EmotionType = 'angry' | 'disgust' | 'fear' | 'happy' | 'sad' | 'surprise' | 'neutral';

export interface EmotionProbs {
  angry: number;
  disgust: number;
  fear: number;
  happy: number;
  sad: number;
  surprise: number;
  neutral: number;
}

export interface Face {
  id: number;
  box: [number, number, number, number]; // [x, y, w, h]
  emotion: EmotionType;
  confidence: number;
  probs: EmotionProbs;
}

export interface ApiRequest {
  image: string; // base64
  frameId: number;
  multiFace: boolean;
}

export interface ApiResponse {
  ts: number;
  faces: Face[];
}

export interface SessionStats {
  dominantEmotion: EmotionType;
  avgConfidence: number;
  frameCount: number;
}

export interface HistoryPoint {
  time: string;
  [key: string]: number | string; // Dynamic keys for emotions
}

export interface EmotionLogEntry {
  id: number;
  timestamp: string;
  dominant_emotion: EmotionType;
  confidence: number;
  probs: EmotionProbs;
  person_id: number;
}

export interface HourlyBreakdown {
  hour: string;
  count: number;
  avg_probs: Partial<EmotionProbs>;
}

export interface DailyStats {
  date: string;
  total_snapshots: number;
  emotion_percentages: Partial<Record<EmotionType, number>>;
  dominant_emotion: EmotionType | null;
  happiest_time: string | null;
  avg_confidence: number;
  hourly_breakdown: HourlyBreakdown[];
}

export interface InsightData {
  date: string;
  trend: 'more_positive' | 'less_positive' | 'stable' | 'no_data';
  summary: string;
  tips: string[];
  emotion_flow: { time: string; emotion: EmotionType }[];
}

export interface PersonStat {
  person_id: number;
  snapshots: number;
}
