import { EmotionType } from './types';

export const EMOTIONS: EmotionType[] = ['angry', 'disgust', 'fear', 'happy', 'sad', 'surprise', 'neutral'];

export const EMOTION_COLORS: Record<EmotionType, string> = {
  angry: '#ef4444',    // red-500
  disgust: '#84cc16',  // lime-500
  fear: '#a855f7',     // purple-500
  happy: '#eab308',    // yellow-500
  sad: '#3b82f6',      // blue-500
  surprise: '#f97316', // orange-500
  neutral: '#94a3b8',  // slate-400
};

export const EMOTION_EMOJIS: Record<EmotionType, string> = {
  angry: '😠',
  disgust: '🤢',
  fear: '😨',
  happy: '😊',
  sad: '😢',
  surprise: '😲',
  neutral: '😐',
};

export const LOG_INTERVAL_MS = 10000; // Log snap every 10 seconds

export const CAPTURE_INTERVALS = [
  { label: 'Fast (250ms)', value: 250 },
  { label: 'Normal (500ms)', value: 500 },
  { label: 'Slow (1000ms)', value: 1000 },
];