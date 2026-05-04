/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import { ConnectionState } from '../types';

interface WaveformProps {
  state: ConnectionState;
  inputData: Uint8Array | null;
  outputData: Uint8Array | null;
}

export const Waveform: React.FC<WaveformProps> = ({ state, inputData, outputData }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationId: number;

    const draw = () => {
      const width = canvas.width;
      const height = canvas.height;
      const centerY = height / 2;

      ctx.clearRect(0, 0, width, height);

      // Draw background glow
      const gradient = ctx.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, width / 2);
      gradient.addColorStop(0, 'rgba(64, 58, 255, 0.05)');
      gradient.addColorStop(1, 'transparent');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);

      // Select data based on state
      let data = state === 'speaking' ? outputData : inputData;
      
      // If idle, create a subtle artificial wave
      if (!data || state === 'disconnected' || state === 'connecting') {
        const time = Date.now() / 1000;
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.lineWidth = 2;
        for (let x = 0; x < width; x++) {
          const y = centerY + Math.sin(x * 0.02 + time * 2) * 5;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      } else {
        // Draw real frequency data
        const barWidth = (width / data.length) * 2.5;
        let x = 0;

        ctx.beginPath();
        ctx.strokeStyle = state === 'speaking' ? '#ec4899' : '#06b6d4'; // Pink for speaking, Cyan for listening
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';

        for (let i = 0; i < data.length; i++) {
          const barHeight = (data[i] / 255) * height * 0.8;
          ctx.moveTo(x, centerY - barHeight / 2);
          ctx.lineTo(x, centerY + barHeight / 2);
          x += barWidth + 1;
        }
        ctx.stroke();
      }

      animationId = requestAnimationFrame(draw);
    };

    draw();

    return () => cancelAnimationFrame(animationId);
  }, [state, inputData, outputData]);

  return (
    <div className="relative w-full h-32 flex items-center justify-center overflow-hidden">
      <canvas 
        ref={canvasRef} 
        width={800} 
        height={128} 
        className="w-full h-full opacity-80"
      />
    </div>
  );
};
