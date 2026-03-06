import React, { useMemo } from 'react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { Download, Activity, Settings } from 'lucide-react';
import { Face, EmotionType, HistoryPoint } from '../lib/types';
import { EMOTIONS, EMOTION_COLORS, CAPTURE_INTERVALS } from '../lib/constants';

interface RightPanelProps {
  faces: Face[];
  history: HistoryPoint[];
  isActive: boolean;
  onToggleActive: () => void;
  smoothing: number;
  setSmoothing: (val: number) => void;
  interval: number;
  setIntervalTime: (val: number) => void;
  multiFace: boolean;
  setMultiFace: (val: boolean) => void;
  loggingEnabled: boolean;
  setLoggingEnabled: (val: boolean) => void;
  onExport: () => void;
  onNavigate: () => void;
}

const RightPanel: React.FC<RightPanelProps> = ({
  faces,
  history,
  isActive,
  onToggleActive,
  smoothing,
  setSmoothing,
  interval,
  setIntervalTime,
  multiFace,
  setMultiFace,
  loggingEnabled,
  setLoggingEnabled,
  onExport,
  onNavigate,
}) => {
  // Select the first face for detailed stats if available
  const selectedFace = faces.length > 0 ? faces[0] : null;

  const dominantEmotion = useMemo(() => {
    if (history.length === 0) return 'N/A';
    // Simple logic: check the last history point for the highest value
    const last = history[history.length - 1];
    let max = 0;
    let dom = 'neutral';
    EMOTIONS.forEach(e => {
      if ((last[e] as number) > max) {
        max = last[e] as number;
        dom = e;
      }
    });
    return dom.toUpperCase();
  }, [history]);

  return (
    <div className="flex flex-col h-full bg-slate-900 border-l border-slate-800 p-6 overflow-y-auto w-full md:w-[450px]">

      {/* Header */}
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-cyan-400">
            MoodCam
          </h1>
          <p className="text-slate-400 text-xs mt-1">AI Emotion Analytics</p>
        </div>
        <div className="flex items-center space-x-4">
          <button
            onClick={onNavigate}
            className="text-xs font-semibold px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-md transition-colors border border-slate-700 hover:border-slate-500"
          >
            View Dashboard
          </button>
          <div className={`h-3 w-3 rounded-full ${isActive ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`} />
        </div>
      </div>

      {/* Main Controls */}
      <div className="space-y-4 mb-8">
        <button
          onClick={onToggleActive}
          className={`w-full py-3 rounded-lg font-bold transition-all ${isActive
              ? 'bg-red-500/10 text-red-500 hover:bg-red-500/20 border border-red-500/20'
              : 'bg-blue-600 text-white hover:bg-blue-500 shadow-lg shadow-blue-900/20'
            }`}
        >
          {isActive ? 'Stop Analysis' : 'Start Session'}
        </button>

        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 bg-slate-800/50 rounded-lg border border-slate-700">
            <label className="text-xs text-slate-400 block mb-1">Detect Mode</label>
            <button
              onClick={() => setMultiFace(!multiFace)}
              className="text-xs font-mono bg-slate-700 px-2 py-1 rounded text-slate-200 w-full hover:bg-slate-600 transition"
            >
              {multiFace ? 'Multi-Face' : 'Single Face'}
            </button>
          </div>
          <div className="p-3 bg-slate-800/50 rounded-lg border border-slate-700">
            <label className="text-xs text-slate-400 block mb-1">Interval</label>
            <select
              value={interval}
              onChange={(e) => setIntervalTime(Number(e.target.value))}
              className="bg-slate-700 text-slate-200 text-xs rounded px-2 py-1 w-full border-none outline-none focus:ring-1 focus:ring-blue-500"
            >
              {CAPTURE_INTERVALS.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="p-3 bg-slate-800/50 rounded-lg border border-slate-700">
          <div className="flex justify-between mb-1">
            <label className="text-xs text-slate-400">Smoothing (EMA Alpha)</label>
            <span className="text-xs text-cyan-400 font-mono">{smoothing.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min="0.05"
            max="1.0"
            step="0.05"
            value={smoothing}
            onChange={(e) => setSmoothing(parseFloat(e.target.value))}
            className="w-full h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-500"
          />
          <div className="flex justify-between mt-1 text-[10px] text-slate-500">
            <span>Stable</span>
            <span>Responsive</span>
          </div>
        </div>

        {/* Logging Toggle */}
        <div className="p-3 bg-slate-800/50 rounded-lg border border-slate-700 flex justify-between items-center">
          <div>
            <label className="text-xs text-slate-400 block font-semibold text-white">Auto-Log Emotion</label>
            <span className="text-[10px] text-slate-500">Saves to journal every 10s</span>
          </div>
          <button
            onClick={() => setLoggingEnabled(!loggingEnabled)}
            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-opacity-75 ${loggingEnabled ? 'bg-cyan-500' : 'bg-slate-700'}`}
          >
            <span className="sr-only">Toggle Auto Logging</span>
            <span
              aria-hidden="true"
              className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${loggingEnabled ? 'translate-x-4' : 'translate-x-0'}`}
            />
          </button>
        </div>
      </div>

      {/* Live Stats */}
      {selectedFace ? (
        <div className="mb-8 animate-in fade-in duration-500">
          <h2 className="text-sm font-semibold text-slate-300 mb-4 flex items-center">
            <Activity className="w-4 h-4 mr-2" />
            Live Probability (Face #{selectedFace.id})
          </h2>
          <div className="space-y-3">
            {EMOTIONS.map((emotion) => (
              <div key={emotion} className="flex items-center group">
                <span className="w-16 text-xs font-medium text-slate-400 capitalize group-hover:text-slate-200 transition-colors">
                  {emotion}
                </span>
                <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden mx-2">
                  <div
                    className="h-full rounded-full transition-all duration-300 ease-out"
                    style={{
                      width: `${selectedFace.probs[emotion] * 100}%`,
                      backgroundColor: EMOTION_COLORS[emotion],
                    }}
                  />
                </div>
                <span className="w-10 text-xs text-right text-slate-500 font-mono group-hover:text-slate-300">
                  {(selectedFace.probs[emotion] * 100).toFixed(0)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="mb-8 p-6 text-center border-2 border-dashed border-slate-800 rounded-xl">
          <p className="text-slate-500 text-sm">No faces detected</p>
        </div>
      )}

      {/* Timeline */}
      <div className="flex-1 min-h-[200px] mb-4">
        <h2 className="text-sm font-semibold text-slate-300 mb-4">Emotion Timeline (60s)</h2>
        <div className="h-[200px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={history}>
              <defs>
                <linearGradient id="colorHappy" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={EMOTION_COLORS.happy} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={EMOTION_COLORS.happy} stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="time" hide />
              <YAxis domain={[0, 1]} hide />
              <Tooltip
                contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', fontSize: '12px' }}
                itemStyle={{ padding: 0 }}
              />
              <Area
                type="monotone"
                dataKey="happy"
                stackId="1"
                stroke={EMOTION_COLORS.happy}
                fill="url(#colorHappy)"
                strokeWidth={2}
                animationDuration={300}
              />
              <Area type="monotone" dataKey="sad" stackId="1" stroke={EMOTION_COLORS.sad} fill={EMOTION_COLORS.sad} fillOpacity={0.1} strokeWidth={1} />
              <Area type="monotone" dataKey="angry" stackId="1" stroke={EMOTION_COLORS.angry} fill={EMOTION_COLORS.angry} fillOpacity={0.1} strokeWidth={1} />
              <Area type="monotone" dataKey="surprise" stackId="1" stroke={EMOTION_COLORS.surprise} fill={EMOTION_COLORS.surprise} fillOpacity={0.1} strokeWidth={1} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Footer */}
      <div className="mt-auto pt-6 border-t border-slate-800">
        <button
          onClick={onExport}
          className="flex items-center justify-center w-full py-2 text-xs font-medium text-slate-400 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
        >
          <Download className="w-3 h-3 mr-2" />
          Export JSON Logs
        </button>
        <p className="mt-4 text-[10px] text-center text-slate-600">
          Privacy: Video processing is local. Only analytics are saved in memory.
        </p>
      </div>
    </div>
  );
};

export default RightPanel;