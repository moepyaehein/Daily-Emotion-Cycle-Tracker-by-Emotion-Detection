import React, { useRef, useEffect } from 'react';
import { Face } from '../lib/types';
import { EMOTION_COLORS } from '../lib/constants';

interface OverlayCanvasProps {
  width: number;
  height: number;
  faces: Face[];
}

const OverlayCanvas: React.FC<OverlayCanvasProps> = ({ width, height, faces }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear previous frame
    ctx.clearRect(0, 0, width, height);

    faces.forEach((face) => {
      const [x, y, w, h] = face.box;
      const color = EMOTION_COLORS[face.emotion];

      // Draw Box
      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = 4;
      
      ctx.beginPath();
      // Round rect roughly
      ctx.roundRect(x, y, w, h, 12);
      ctx.stroke();

      // Reset shadow for text
      ctx.shadowBlur = 0;

      // Draw Label Background
      ctx.fillStyle = color;
      const text = `${face.emotion.toUpperCase()} ${(face.confidence * 100).toFixed(0)}%`;
      ctx.font = 'bold 16px Inter, sans-serif';
      const textMetrics = ctx.measureText(text);
      const textWidth = textMetrics.width + 16;
      const textHeight = 28;

      ctx.beginPath();
      ctx.roundRect(x, y - textHeight - 8, textWidth, textHeight, 6);
      ctx.fill();

      // Draw Text
      ctx.fillStyle = '#ffffff';
      ctx.fillText(text, x + 8, y - 16);
      
      // Draw ID (small)
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.font = '12px Inter, sans-serif';
      ctx.fillText(`ID: ${face.id}`, x, y + h + 15);
    });
  }, [faces, width, height]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className="absolute top-0 left-0 w-full h-full pointer-events-none"
    />
  );
};

export default OverlayCanvas;