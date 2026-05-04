/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Mic, MicOff, Power, ExternalLink, MessageCircle, Clock, Cloud } from 'lucide-react';
import { ConnectionState } from './types';
import { AudioStreamer } from './lib/AudioStreamer';
import { LiveSession } from './lib/LiveSession';
import { Waveform } from './components/Waveform';

export default function App() {
  const [state, setState] = useState<ConnectionState>('disconnected');
  const [inputFreq, setInputFreq] = useState<Uint8Array | null>(null);
  const [outputFreq, setOutputFreq] = useState<Uint8Array | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [transcription, setTranscription] = useState<string>("");
  const [sessionStartTime, setSessionStartTime] = useState<number | null>(null);
  const [elapsedTime, setElapsedTime] = useState<string>("00:00m");

  const audioStreamerRef = useRef<AudioStreamer | null>(null);
  const liveSessionRef = useRef<LiveSession | null>(null);

  useEffect(() => {
    let interval: number;
    if (state !== 'disconnected' && sessionStartTime) {
      interval = window.setInterval(() => {
        const diff = Date.now() - sessionStartTime;
        const mins = Math.floor(diff / 60000);
        const secs = Math.floor((diff % 60000) / 1000);
        setElapsedTime(`${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}m`);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [state, sessionStartTime]);

  const handleToolCall = async (name: string, args: any) => {
    console.log(`Tool Call: ${name}`, args);
    switch (name) {
      case 'openWebsite':
        window.open(args.url, '_blank');
        return { status: "success", info: `Opened ${args.url} baby! 😘` };
      case 'sendWhatsAppMessage':
        const waUrl = `https://wa.me/?text=${encodeURIComponent(args.message)}`;
        window.open(waUrl, '_blank');
        return { status: "success", info: `Message bhej diya baby! ✅` };
      case 'getCurrentTime':
        return { time: new Date().toLocaleTimeString() };
      case 'getWeather':
        const temperatures = [22, 25, 28, 30, 18];
        const conditions = ['clear', 'partly cloudy', 'sunny', 'windy'];
        const temp = temperatures[Math.floor(Math.random() * temperatures.length)];
        const condition = conditions[Math.floor(Math.random() * conditions.length)];
        return { city: args.city, temperature: temp, condition: condition, text: `${args.city} mein abhi ${temp}°C hai aur mausam ${condition} hai baby! 🌤️` };
      default:
        return { error: "Tool not found" };
    }
  };

  const connect = async () => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error("Gemini API key missing. Please check your environment.");
      }

      audioStreamerRef.current = new AudioStreamer((base64) => {
        liveSessionRef.current?.sendAudio(base64);
      });

      liveSessionRef.current = new LiveSession(apiKey, {
        onAudioOutput: (base64) => {
          audioStreamerRef.current?.playAudioChunk(base64);
        },
        onInterruption: () => {
          audioStreamerRef.current?.clearPlayback();
          setTranscription("");
        },
        onStateChange: (newState) => {
          setState(newState);
          if (newState === 'connected' && !sessionStartTime) {
            setSessionStartTime(Date.now());
          }
        },
        onToolCall: handleToolCall,
        onTranscription: (text, isModel) => {
          if (isModel) {
            setTranscription(text);
          }
        }
      });

      await audioStreamerRef.current.start();
      await liveSessionRef.current.connect();
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : String(err));
      setState('disconnected');
    }
  };

  const disconnect = () => {
    liveSessionRef.current?.disconnect();
    audioStreamerRef.current?.stop();
    setState('disconnected');
    setSessionStartTime(null);
    setElapsedTime("00:00m");
    setTranscription("");
  };

  useEffect(() => {
    let animationId: number;
    const updateFreq = () => {
      if (audioStreamerRef.current) {
        setInputFreq(audioStreamerRef.current.getFrequencyData());
        setOutputFreq(audioStreamerRef.current.getOutputFrequencyData());
      }
      animationId = requestAnimationFrame(updateFreq);
    };
    updateFreq();
    return () => cancelAnimationFrame(animationId);
  }, []);

  const getStatusText = () => {
    switch (state) {
      case 'disconnected': return 'Tap to Connect';
      case 'connecting': return 'Connecting...';
      case 'connected': return 'Connected';
      case 'listening': return 'Listening';
      case 'speaking': return 'Speaking';
      case 'processing': return 'Processing';
      default: return '';
    }
  };

  return (
    <div className="fixed inset-0 bg-[#050505] text-white flex flex-col justify-between p-8 md:p-16 overflow-hidden">
      {/* Background Glow */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-0">
        <div className="w-[800px] h-[800px] bg-[radial-gradient(circle,rgba(255,45,122,0.08)_0%,rgba(108,34,189,0.03)_40%,transparent_70%)] rounded-full" />
      </div>

      {/* Header */}
      <header className="z-10 flex justify-between items-start">
        <div className="border-l-2 border-brand-pink pl-5">
          <div className="text-3xl font-extralight tracking-[0.4em] uppercase text-white">Anju Baby</div>
          <div className="text-[10px] tracking-[0.4em] uppercase text-brand-pink mt-1 font-bold">Neural Presence v2.0</div>
        </div>
        {state !== 'disconnected' && (
          <div className="text-[11px] opacity-60 border border-white/20 px-4 py-1.5 rounded-full">
            Session Active: {elapsedTime}
          </div>
        )}
      </header>

      {/* Main Interaction Area */}
      <main className="z-10 flex-grow flex flex-col items-center justify-center relative">
        <div className="relative w-80 h-80 flex items-center justify-center mb-10">
          {/* Orb Outer */}
          <div className="absolute inset-0 border border-white/10 rounded-full shadow-[0_0_60px_rgba(108,34,189,0.15)]" />
          
          <AnimatePresence>
            {state !== 'disconnected' && (
              <motion.div 
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: -20 }}
                exit={{ opacity: 0 }}
                className="absolute top-0 z-30 bg-brand-pink text-white px-3 py-1 rounded-full text-[10px] font-extrabold tracking-wider uppercase shadow-[0_4px_15px_rgba(255,45,122,0.4)]"
              >
                Anju Baby is {getStatusText()}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Orb Inner (The Mic Button/Orb) */}
          <motion.button
            onClick={state === 'disconnected' ? connect : undefined}
            className={`
              z-20 w-48 h-48 rounded-full flex items-center justify-center relative overflow-hidden transition-all duration-700
              ${state === 'disconnected' 
                ? 'bg-white/5 border border-white/10 hover:bg-white/10' 
                : 'bg-gradient-to-br from-brand-pink to-brand-purple border-4 border-white/20 shadow-[0_0_80px_rgba(255,45,122,0.6)]'}
            `}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            {/* Orb Core glow */}
            <div className="absolute inset-0 bg-white opacity-10 blur-2xl rounded-full" />
            
            {state === 'disconnected' ? (
              <Power className="w-12 h-12 text-white/40" />
            ) : (
              <motion.div
                animate={state === 'speaking' ? { scale: [1, 1.1, 1], rotate: [0, 5, -5, 0] } : {}}
                transition={{ duration: 0.5, repeat: Infinity }}
              >
                <Mic className="w-12 h-12 text-white" />
              </motion.div>
            )}
          </motion.button>
        </div>

        {/* Transcription / Dialogue Box */}
        <div className="text-center max-w-2xl px-4 h-32 flex flex-col items-center justify-start">
          <AnimatePresence mode="wait">
            {transcription ? (
              <motion.p 
                key={transcription}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="font-serif italic text-2xl md:text-3xl leading-relaxed text-white mb-2"
              >
                &ldquo;{transcription}&rdquo;
              </motion.p>
            ) : (
              state !== 'disconnected' && (
                <motion.p 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 0.4 }}
                  className="text-xs tracking-[0.2em] uppercase text-white/40"
                >
                  {state === 'listening' ? 'Waiting for your voice baby...' : 'Neural signals initializing...'}
                </motion.p>
              )
            )}
          </AnimatePresence>
          {state === 'processing' && (
            <p className="text-[10px] tracking-widest uppercase text-white/30 mt-2">Processing emotion: Witty / Sassy</p>
          )}
        </div>
      </main>

      {/* Bottom Bar */}
      <footer className="z-10 flex justify-between items-end">
        {/* Visualizer bars */}
        <div className="flex gap-1 items-end h-10 w-32 overflow-hidden">
          {(state === 'speaking' ? outputFreq : inputFreq)?.slice(0, 8).map((val, i) => (
            <motion.div
              key={i}
              initial={{ height: 4 }}
              animate={{ height: Math.max(4, (val / 255) * 40) }}
              className="w-1 bg-brand-pink rounded-t-sm"
            />
          )) || Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="w-1 bg-white/10 h-1 rounded-t-sm" />
          ))}
        </div>

        {state !== 'disconnected' && (
          <button 
            onClick={disconnect}
            className="bg-white/5 border border-white/10 text-[#ff4b4b] px-8 py-3 rounded-full text-[11px] tracking-[0.2em] uppercase font-bold hover:bg-red-500/10 transition-all"
          >
            End Connection
          </button>
        )}

        <div className="text-right hidden sm:block">
          <div className="text-[10px] uppercase text-white/40 tracking-wider mb-1">Connection Strength</div>
          <div className="text-xs font-semibold">98% &bull; Gemini-2.0-Flash</div>
        </div>
      </footer>
      
      {error && (
        <div className="absolute top-4 right-4 bg-red-500/20 border border-red-500/50 p-3 rounded-xl text-[10px] text-red-200 uppercase tracking-widest">
          {error}
        </div>
      )}
    </div>
  );
}
