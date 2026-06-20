import React, { useEffect, useRef, useState } from 'react';
import { GameEngine } from './gameEngine';
import { GameStateUI } from './types';
import { WEAPONS } from './weapons';
import { Heart, Layers, Zap, Crosshair } from 'lucide-react';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameEngineRef = useRef<GameEngine | null>(null);

  const [uiState, setUiState] = useState<GameStateUI>({
    hp: 100,
    maxHp: 100,
    scrap: 0,
    wave: 1,
    weapon: WEAPONS[0],
    equippedSlots: [],
    weaponIndex: 0,
    bulletTime: 100,
    fusion: 0,
    toasts: [],
  });

  useEffect(() => {
    if (canvasRef.current && !gameEngineRef.current) {
      const engine = new GameEngine(canvasRef.current, setUiState);
      gameEngineRef.current = engine;
      engine.start();
    }

    return () => {
      if (gameEngineRef.current) {
        gameEngineRef.current.destroy();
        gameEngineRef.current = null;
      }
    };
  }, []);

  const buyWeapon = (id: string) => {
    if (gameEngineRef.current) {
      gameEngineRef.current.buyWeapon(id);
    }
  };

  return (
    <div className="relative w-screen h-screen bg-slate-900 overflow-hidden font-mono text-white">
      {/* Game Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 z-0" />

      {/* CRT Scanline Overlay */}
      <div className="scanlines z-10" />

      {/* Dynamic Screen Vignette based on HP */}
      <div 
        className="absolute inset-0 pointer-events-none z-10 transition-opacity duration-300"
        style={{ 
          boxShadow: `inset 0 0 150px rgba(239, 68, 68, ${Math.max(0, 1 - uiState.hp / uiState.maxHp) * 0.8})` 
        }}
      />

      {/* Toasts overlay - Top Center */}
      <div className="absolute top-10 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center space-y-2 pointer-events-none">
        {uiState.toasts.map((toast) => (
          <div 
            key={toast.id}
            className="flex items-center px-6 py-3 rounded-sm border bg-slate-900/90 backdrop-blur shadow-2xl animate-in slide-in-from-top-4 fade-in duration-300"
            style={{ borderColor: toast.color, boxShadow: `0 0 20px ${toast.color}40` }}
          >
            <Zap className="w-5 h-5 mr-3" style={{ color: toast.color }} />
            <span className="font-bold tracking-[0.2em] uppercase" style={{ color: toast.color }}>
              {toast.message}
            </span>
          </div>
        ))}
      </div>

      {/* HUD overlay */}
      <div className="absolute inset-0 z-20 pointer-events-none p-2 sm:p-4 md:p-6 flex flex-col justify-between">
        
        {/* Top HUD Area */}
        <div className="flex justify-between items-start">
          
          {/* Vitals */}
          <div className="space-y-2 sm:space-y-4">
            {/* HP Bar */}
            <div className="bg-slate-800/80 p-2 sm:p-3 flex flex-col w-48 sm:w-64 border border-slate-700/50 rounded pointer-events-auto backdrop-blur-sm shadow-xl">
               <div className="flex justify-between items-center mb-1">
                 <span className="flex items-center text-red-400 font-bold text-xs sm:text-sm tracking-widest"><Heart className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" /> SYS.INTEGRITY</span>
                 <span className="text-slate-300 text-xs sm:text-sm">{Math.ceil(uiState.hp)}/{uiState.maxHp}</span>
               </div>
               <div className="w-full bg-slate-900 h-2 sm:h-3 rounded overflow-hidden">
                 <div 
                   className="h-full bg-gradient-to-r from-red-600 to-red-400 transition-all duration-200"
                   style={{ width: `${Math.max(0, (uiState.hp / uiState.maxHp) * 100)}%` }}
                 />
               </div>
            </div>

            {/* Scrap Counter */}
            <div className="bg-slate-800/80 p-2 sm:p-3 flex w-48 sm:w-64 items-center justify-between border border-slate-700/50 rounded pointer-events-auto backdrop-blur-sm shadow-xl text-yellow-400 font-bold tracking-wider text-xs sm:text-sm">
               <span className="flex items-center"><Layers className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" /> SCRAP_METAL</span>
               <span>{uiState.scrap}</span>
            </div>
            
            {/* Bullet Time Meter */}
            <div className="bg-slate-800/80 p-2 sm:p-3 flex flex-col w-48 sm:w-64 border border-slate-700/50 rounded pointer-events-auto backdrop-blur-sm shadow-xl">
               <div className="flex justify-between items-center mb-1">
                 <span className="flex items-center text-purple-400 font-bold text-[10px] sm:text-xs tracking-widest">[SHIFT] OVERDRIVE</span>
                 <span className="text-slate-400 text-[10px] sm:text-xs">{Math.floor(uiState.bulletTime)}%</span>
               </div>
               <div className="w-full bg-slate-900 h-1.5 sm:h-2 rounded overflow-hidden">
                 <div 
                   className="h-full bg-gradient-to-r from-purple-600 to-purple-400 transition-all duration-75"
                   style={{ width: `${Math.max(0, uiState.bulletTime)}%` }}
                 />
               </div>
            </div>
            
            {/* Fusion Meter */}
            <div className="bg-slate-800/80 p-2 sm:p-3 flex flex-col w-48 sm:w-64 border border-slate-700/50 rounded pointer-events-auto backdrop-blur-sm shadow-xl">
               <div className="flex items-center justify-between">
                 <span className="flex items-center text-fuchsia-400 font-bold text-[10px] sm:text-xs tracking-widest"><Zap className="w-3 h-3 mr-1 sm:mr-2" /> FUSION [F] (50 Scrap)</span>
               </div>
               {uiState.fusion > 0 && (
                 <div className="w-full bg-slate-900 h-1.5 sm:h-2 mt-1 sm:mt-2 rounded overflow-hidden">
                   <div className="h-full bg-gradient-to-r from-fuchsia-600 to-pink-400 transition-all duration-75" style={{ width: `${Math.max(0, uiState.fusion)}%` }} />
                 </div>
               )}
            </div>

          </div>

          {/* Wave Info & Arsenal Shop */}
          <div className="flex flex-col items-end space-y-2 sm:space-y-4">
            <div className="bg-slate-800/80 p-2 sm:p-4 border border-slate-700/50 rounded pointer-events-auto backdrop-blur-sm text-center shadow-xl shadow-red-900/20">
               <div className="text-[10px] sm:text-xs text-slate-400 tracking-[0.3em] mb-1">THREAT LEVEL</div>
               <div className="text-xl sm:text-3xl font-black text-red-500 tracking-wider">WAVE {uiState.wave}</div>
            </div>

            {/* Shop panel */}
            <div className="bg-slate-800/90 border border-slate-700/50 rounded p-2 sm:p-4 pointer-events-auto backdrop-blur-md shadow-2xl w-48 sm:w-72">
              <div className="text-[10px] sm:text-xs text-slate-400 mb-2 sm:mb-3 tracking-widest border-b border-slate-700 pb-1 sm:pb-2">BLACK MARKET UPLINK</div>
              <div className="space-y-1 sm:space-y-2 max-h-[25vh] sm:max-h-[35vh] overflow-y-auto pr-1">
                {WEAPONS.map((w) => {
                  const unlocked = uiState.weapon?.id === w.id; // It's currently equipped
                  const inInventory = gameEngineRef.current?.player.inventory.find(i => i?.id === w.id);
                  const canBuy = !inInventory && uiState.scrap >= w.cost;
                  
                  return (
                    <div key={w.id} className={`flex justify-between items-center p-1 sm:p-2 text-[10px] sm:text-xs rounded border 
                      ${inInventory ? 'bg-slate-800/50 border-slate-600' : 
                        canBuy ? 'bg-slate-700 border-yellow-500 cursor-pointer hover:bg-slate-600' : 'bg-slate-900 border-slate-800 opacity-50'}`}
                      onClick={() => canBuy && buyWeapon(w.id)}
                    >
                      <div className="flex items-center truncate">
                        <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full mr-1.5 sm:mr-2 shrink-0" style={{ backgroundColor: w.color }} />
                        <span className={`truncate ${inInventory ? 'text-slate-300' : 'text-slate-500'}`}>{w.name}</span>
                      </div>
                      <div className="shrink-0 ml-2">
                        {inInventory ? <span className="text-slate-500">OWNED</span> : <span className="text-yellow-400">{w.cost} S</span>}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom HUD Area */}
        <div className="flex flex-wrap md:flex-nowrap justify-between items-end gap-2 sm:gap-4 mt-auto">
          
          {/* Controls Mini-map area */}
          <div className="hidden sm:block bg-slate-800/80 p-2 sm:p-3 min-w-[150px] sm:min-w-[200px] border border-slate-700/50 rounded pointer-events-auto backdrop-blur-sm text-[10px] sm:text-xs text-slate-400 space-y-1 shadow-xl order-2 md:order-1">
             <div className="font-bold text-slate-300 mb-1 sm:mb-2 tracking-widest border-b border-slate-700 pb-1">PROTOCOL OP.</div>
             <p>[ARROWS] Thrust Vectoring</p>
             <p>[MOUSE L] Primary Fire</p>
             <p>[1-4/Q/E] Cycle Arsenal</p>
             <p>[G] Deploy Ordnance (Grenade)</p>
          </div>

          {/* Active Inventory Slots */}
          <div className="flex space-x-1 sm:space-x-2 bg-slate-800/50 p-1.5 sm:p-2 rounded backdrop-blur border border-slate-700/50 pointer-events-auto order-1 md:order-2 mx-auto md:mx-0 shrink-0">
             {uiState.equippedSlots?.map((slotWpn, idx) => (
                <div key={idx} className={`w-8 h-8 sm:w-12 sm:h-12 border-b-2 flex items-center justify-center bg-slate-900 transition-all duration-200
                   ${uiState.weaponIndex === idx ? 'border-t-2 border-l-2 border-r-2 -translate-y-1 sm:-translate-y-2 shadow-lg' : 'opacity-70'}
                `}
                style={{ borderColor: slotWpn?.color || '#334155' }}>
                   {slotWpn ? (
                     <span className="font-bold text-sm sm:text-lg" style={{ color: slotWpn.color }}>
                       {idx + 1}
                     </span>
                   ) : (
                     <span className="text-slate-600 font-bold text-sm sm:text-lg">{idx + 1}</span>
                   )}
                </div>
             ))}
          </div>

          {/* Current Weapon Display */}
          <div className="bg-slate-800/80 p-2 sm:p-4 border border-slate-700/50 rounded pointer-events-auto backdrop-blur-sm shadow-xl flex items-center min-w-[200px] sm:min-w-[300px] order-3 md:order-3">
             <div className="mr-3 sm:mr-6 flex-shrink-0">
               <div className="w-10 h-10 sm:w-16 sm:h-16 border-2 flex items-center justify-center rounded bg-slate-900 shadow-inner" style={{ borderColor: uiState.weapon?.color }}>
                 <Crosshair className="w-5 h-5 sm:w-8 sm:h-8" color={uiState.weapon?.color} />
               </div>
             </div>
             <div className="truncate">
               <div className="text-[10px] sm:text-xs text-slate-500 tracking-widest mb-0 sm:mb-1 font-bold">ACTIVE REGEX: {uiState.weapon?.category}</div>
               <div className="text-sm sm:text-xl font-bold tracking-wider truncate" style={{ color: uiState.weapon?.color }}>
                 {uiState.weapon?.name || 'INITIALIZING...'}
               </div>
               <div className="hidden sm:flex gap-4 mt-2 text-[10px] text-slate-400">
                  <span>DMG: {uiState.weapon?.damage}</span>
                  <span>RTE: {uiState.weapon?.fireRate}/s</span>
               </div>
             </div>
          </div>

        </div>

      </div>

    </div>
  );
}
