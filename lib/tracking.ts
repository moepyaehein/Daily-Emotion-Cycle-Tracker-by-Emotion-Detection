import { Face } from './types';

/**
 * Associates new detections with existing tracked faces based on Euclidean distance of box centers.
 * This prevents ID jumping when the API returns new objects.
 */
export const trackFaces = (prevFaces: Face[], newFaces: Face[]): Face[] => {
  if (prevFaces.length === 0) return newFaces;

  const trackedFaces: Face[] = [];
  const usedPrevIndices = new Set<number>();

  newFaces.forEach((newFace) => {
    let minDist = Infinity;
    let matchIndex = -1;

    // Calculate center of new face
    const newCx = newFace.box[0] + newFace.box[2] / 2;
    const newCy = newFace.box[1] + newFace.box[3] / 2;

    // Find closest previous face
    prevFaces.forEach((prevFace, pIndex) => {
      if (usedPrevIndices.has(pIndex)) return;

      const prevCx = prevFace.box[0] + prevFace.box[2] / 2;
      const prevCy = prevFace.box[1] + prevFace.box[3] / 2;

      const dist = Math.sqrt(Math.pow(newCx - prevCx, 2) + Math.pow(newCy - prevCy, 2));

      // Threshold (e.g., 100px) to consider it a match
      if (dist < 150 && dist < minDist) {
        minDist = dist;
        matchIndex = pIndex;
      }
    });

    if (matchIndex !== -1) {
      usedPrevIndices.add(matchIndex);
      // Keep the old ID, but update data
      trackedFaces.push({
        ...newFace,
        id: prevFaces[matchIndex].id,
      });
    } else {
      // No match found, treat as new face (keep API provided ID or generate new)
      trackedFaces.push(newFace);
    }
  });

  return trackedFaces;
};