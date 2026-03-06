import React, { useState, useCallback } from 'react';
import CameraFeed from './components/CameraFeed';
import RightPanel from './components/RightPanel';
import DashboardPage from './components/DashboardPage';
import { Face, HistoryPoint } from './lib/types';

const App: React.FC = () => {
  const [isActive, setIsActive] = useState(false);
  const [smoothing, setSmoothing] = useState(0.3); // Default alpha
  const [intervalTime, setIntervalTime] = useState(500); // Default 500ms
  const [multiFace, setMultiFace] = useState(false);
  const [loggingEnabled, setLoggingEnabled] = useState(true);
  const [currentPage, setCurrentPage] = useState<'live' | 'dashboard'>('live');

  // State lifted up for sharing between video and panel
  const [currentFaces, setCurrentFaces] = useState<Face[]>([]);
  const [history, setHistory] = useState<HistoryPoint[]>([]);

  // Callbacks
  const handleFacesUpdate = useCallback((faces: Face[]) => {
    setCurrentFaces(faces);
  }, []);

  const handleHistoryUpdate = useCallback((point: HistoryPoint) => {
    setHistory(prev => {
      const newHistory = [...prev, point];
      // Keep last 60 points (approx 30-60s depending on interval)
      if (newHistory.length > 60) return newHistory.slice(newHistory.length - 60);
      return newHistory;
    });
  }, []);

  const handleExport = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(history, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", "emotion_session_log.json");
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  if (currentPage === 'dashboard') {
    return <DashboardPage onBack={() => setCurrentPage('live')} />;
  }

  return (
    <div className="flex flex-col md:flex-row h-screen w-screen overflow-hidden bg-slate-950 text-slate-200">

      {/* Left: Camera Area */}
      <main className="flex-1 relative order-2 md:order-1 h-[50vh] md:h-auto">
        <CameraFeed
          isActive={isActive}
          smoothing={smoothing}
          interval={intervalTime}
          multiFace={multiFace}
          loggingEnabled={loggingEnabled}
          onFacesUpdate={handleFacesUpdate}
          onHistoryUpdate={handleHistoryUpdate}
        />
      </main>

      {/* Right: Controls & Analytics */}
      <aside className="order-1 md:order-2 h-[50vh] md:h-auto w-full md:w-auto relative z-20 shadow-2xl">
        <RightPanel
          faces={currentFaces}
          history={history}
          isActive={isActive}
          onToggleActive={() => setIsActive(!isActive)}
          smoothing={smoothing}
          setSmoothing={setSmoothing}
          interval={intervalTime}
          setIntervalTime={setIntervalTime}
          multiFace={multiFace}
          setMultiFace={setMultiFace}
          loggingEnabled={loggingEnabled}
          setLoggingEnabled={setLoggingEnabled}
          onExport={handleExport}
          onNavigate={() => setCurrentPage('dashboard')}
        />
      </aside>
    </div>
  );
};

export default App;