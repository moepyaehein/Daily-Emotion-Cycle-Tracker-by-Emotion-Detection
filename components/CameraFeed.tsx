import React, { useRef, useEffect, useState, useCallback } from 'react';
import { Camera, AlertCircle } from 'lucide-react';
import OverlayCanvas from './OverlayCanvas';
import { predictEmotion } from '../services/mockApi';
import { trackFaces } from '../lib/tracking';
import { smoothFaceData } from '../lib/smoothing';
import { tryLogEmotion } from '../services/emotionLogger';
import { Face, HistoryPoint } from '../lib/types';
import { EMOTIONS } from '../lib/constants';

interface CameraFeedProps {
  isActive: boolean;
  smoothing: number;
  interval: number;
  multiFace: boolean;
  loggingEnabled: boolean;
  onFacesUpdate: (faces: Face[]) => void;
  onHistoryUpdate: (point: HistoryPoint) => void;
}

const CameraFeed: React.FC<CameraFeedProps> = ({
  isActive,
  smoothing,
  interval,
  multiFace,
  loggingEnabled,
  onFacesUpdate,
  onHistoryUpdate
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [faces, setFaces] = useState<Face[]>([]);
  const facesRef = useRef<Face[]>([]); // Mutable ref for loop access
  const frameIdRef = useRef(0);
  const intervalIdRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Initialize Webcam
  // startCamera is exported as a function so users can re-request permissions after denial
  const startCamera = useCallback(async () => {
    try {
      // Check whether we are running in a secure context - getUserMedia requires a secure context
      if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
        setError('Camera requires a secure context (HTTPS) — open this app using https or localhost.');
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user'
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setError(null);
    } catch (err: any) {
      console.error('Camera Error:', err);

      // Friendly, mapped error messages
      const name = err?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setError('Camera access denied. Please allow camera permissions in your browser and OS settings.');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setError('No camera device found. Please attach a camera and try again.');
      } else if (name === 'OverconstrainedError' || name === 'ConstraintNotSatisfiedError') {
        setError('Unable to satisfy the requested camera constraints (resolution/facing mode). Try a different device.');
      } else {
        setError('Camera access error. Please check your permissions and try again.');
      }
    }
  }, []);

  useEffect(() => {
    startCamera();

    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, [startCamera]);

  // Frame Processing Loop
  const captureAndPredict = useCallback(async () => {
    if (!videoRef.current || videoRef.current.readyState !== 4) return;

    // 1. Capture Frame (Offscreen)
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Flip horizontally for mirroring effect matching CSS
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0);

    const imageBase64 = canvas.toDataURL('image/jpeg', 0.5);

    try {
      // 2. Mock API Call
      const response = await predictEmotion({
        image: imageBase64,
        frameId: frameIdRef.current++,
        multiFace
      });

      // 3. Tracking & Smoothing
      // First, match IDs to previous frame
      const trackedFaces = trackFaces(facesRef.current, response.faces);

      // Then, smooth the data using EMA
      const smoothedFaces = smoothFaceData(facesRef.current, trackedFaces, smoothing);

      // 4. Update State
      facesRef.current = smoothedFaces;
      setFaces(smoothedFaces);
      onFacesUpdate(smoothedFaces);

      // 5. Try Logging Emotion Background (throttled inside tryLogEmotion)
      if (isActive && loggingEnabled) {
        tryLogEmotion(smoothedFaces, loggingEnabled);
      }

      // 6. Update History (using first face for demo)
      if (smoothedFaces.length > 0) {
        const primary = smoothedFaces[0];
        const point: HistoryPoint = {
          time: new Date().toLocaleTimeString(),
          ...primary.probs
        };
        onHistoryUpdate(point);
      }

    } catch (e) {
      console.error("Prediction failed", e);
    }
  }, [isActive, loggingEnabled, smoothing, multiFace, onFacesUpdate, onHistoryUpdate]);

  // Handle Loop Timer
  useEffect(() => {
    if (isActive) {
      intervalIdRef.current = setInterval(captureAndPredict, interval);
    } else {
      if (intervalIdRef.current) clearInterval(intervalIdRef.current);
      // Clear faces when stopped
      setFaces([]);
      facesRef.current = [];
      onFacesUpdate([]);
    }

    return () => {
      if (intervalIdRef.current) clearInterval(intervalIdRef.current);
    };
  }, [isActive, interval, captureAndPredict, onFacesUpdate]);

  return (
    <div className="relative w-full h-full bg-black flex items-center justify-center overflow-hidden">
      {error ? (
        <div className="text-center text-red-500 p-6 bg-red-900/20 rounded-xl border border-red-500/50 max-w-xl">
          <AlertCircle className="w-12 h-12 mx-auto mb-4" />
          <p className="mb-2">{error}</p>
          <div className="flex gap-2 justify-center mb-2">
            <button
              onClick={startCamera}
              className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded"
            >
              Retry
            </button>
            <button
              onClick={() => {
                // Try to re-open permissions prompt by calling getUserMedia with a small constraint
                startCamera();
              }}
              className="bg-transparent border border-red-400 text-red-400 px-4 py-2 rounded"
            >
              Re-check
            </button>
          </div>
          <div className="text-xs text-red-200">
            <p className="mb-1">If this persists: check your browser camera permissions (click the lock next to the address) and ensure camera access is enabled in your OS Settings.</p>
            <p>On Windows: Settings → Privacy & security → Camera → Allow desktop apps to access your camera for your browser.</p>
          </div>
        </div>
      ) : (
        <>
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="absolute inset-0 w-full h-full object-cover scale-x-[-1]"
          />

          {/* Overlay Logic */}
          {videoRef.current && (
            <OverlayCanvas
              width={videoRef.current.videoWidth || 640}
              height={videoRef.current.videoHeight || 480}
              faces={faces}
            />
          )}

          {!isActive && (
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-10">
              <div className="text-center">
                <Camera className="w-16 h-16 text-slate-500 mx-auto mb-4 opacity-50" />
                <p className="text-slate-400 font-medium">Session Paused</p>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default CameraFeed;