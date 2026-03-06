import { Face, EmotionProbs, EmotionType } from './types';
import { EMOTIONS } from './constants';

/**
 * Applies Exponential Moving Average to smooth probability jitter.
 * Formula: New = Old * (1 - alpha) + Current * alpha
 * Alpha 1.0 = No smoothing (instant updates)
 * Alpha 0.1 = Heavy smoothing
 */
export const smoothFaceData = (
  prevFaces: Face[],
  newFaces: Face[],
  alpha: number
): Face[] => {
  const smoothedFaces = newFaces.map((newFace) => {
    const prevFace = prevFaces.find((p) => p.id === newFace.id);

    if (!prevFace) {
      return newFace;
    }

    const smoothedProbs = {} as EmotionProbs;
    let maxProb = -1;
    let dominant: EmotionType = 'neutral';

    EMOTIONS.forEach((emotion) => {
      const oldVal = prevFace.probs[emotion];
      const newVal = newFace.probs[emotion];
      
      const smoothedVal = (oldVal * (1 - alpha)) + (newVal * alpha);
      smoothedProbs[emotion] = smoothedVal;

      if (smoothedVal > maxProb) {
        maxProb = smoothedVal;
        dominant = emotion;
      }
    });

    // Also smooth the bounding box slightly to reduce jitter
    const smoothedBox: [number, number, number, number] = [
        prevFace.box[0] * (1 - alpha) + newFace.box[0] * alpha,
        prevFace.box[1] * (1 - alpha) + newFace.box[1] * alpha,
        prevFace.box[2] * (1 - alpha) + newFace.box[2] * alpha,
        prevFace.box[3] * (1 - alpha) + newFace.box[3] * alpha,
    ];

    return {
      ...newFace,
      box: smoothedBox,
      probs: smoothedProbs,
      emotion: dominant,
      confidence: parseFloat(maxProb.toFixed(2)),
    };
  });

  return smoothedFaces;
};