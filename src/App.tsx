import React, { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, Heart, Activity, Calendar, Shield, MessageSquare, Volume2, Settings, Info } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { VoiceAgent } from './services/voiceAgent';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export default function App() {
  const [isActive, setIsActive] = useState(false);
  const [status, setStatus] = useState('Ready to help');
  const [isConnecting, setIsConnecting] = useState(false);
  const agentRef = useRef<VoiceAgent | null>(null);
  const [visualizerData, setVisualizerData] = useState<number[]>(new Array(20).fill(0));

  useEffect(() => {
    let interval: any;
    if (isActive) {
      interval = setInterval(() => {
        setVisualizerData(prev => prev.map(() => Math.random() * 100));
      }, 100);
    } else {
      setVisualizerData(new Array(20).fill(0));
    }
    return () => clearInterval(interval);
  }, [isActive]);

  const toggleAgent = async () => {
    if (isActive) {
      agentRef.current?.disconnect();
      agentRef.current = null;
      setIsActive(false);
      setStatus('Ready to help');
    } else {
      setIsConnecting(true);
      setStatus('Connecting...');
      try {
        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) throw new Error('API Key missing');
        
        const agent = new VoiceAgent(apiKey);
        await agent.connect({
          onStatusChange: (s) => setStatus(s),
          onInterrupted: () => setStatus('Listening...'),
          onAction: (name, args) => {
            console.log("Action triggered:", name, args);
            setStatus(`Action: ${name}`);
            setTimeout(() => setStatus('Connected'), 3000);
          }
        });
        
        agentRef.current = agent;
        setIsActive(true);
        setIsConnecting(false);
      } catch (error) {
        console.error(error);
        setStatus('Connection failed');
        setIsConnecting(false);
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0502] text-[#e0d8d0] font-sans selection:bg-[#ff4e00]/30 overflow-hidden">
      {/* Atmospheric Background */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[60%] bg-[#3a1510] rounded-full blur-[120px] opacity-40 animate-pulse" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-[#ff4e00] rounded-full blur-[150px] opacity-20" />
      </div>

      {/* Navigation */}
      <nav className="relative z-10 flex items-center justify-between px-8 py-6 max-w-7xl mx-auto">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-[#ff4e00] rounded-full flex items-center justify-center">
            <Heart className="w-5 h-5 text-white" />
          </div>
          <span className="text-xl font-medium tracking-tight">Aura</span>
        </div>
        <div className="flex items-center gap-6 text-sm font-medium opacity-60">
          <button className="hover:opacity-100 transition-opacity">Dashboard</button>
          <button className="hover:opacity-100 transition-opacity">History</button>
          <Settings className="w-5 h-5 cursor-pointer hover:opacity-100 transition-opacity" />
        </div>
      </nav>

      <main className="relative z-10 max-w-7xl mx-auto px-8 pt-12 grid grid-cols-1 lg:grid-cols-12 gap-12">
        {/* Left Column: Status & Visualizer */}
        <div className="lg:col-span-7 flex flex-col justify-center min-h-[60vh]">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            <div className="flex items-center gap-2 text-[#ff4e00] font-medium tracking-widest uppercase text-xs">
              <Activity className="w-4 h-4" />
              <span>Live Health Concierge</span>
            </div>
            <h1 className="text-6xl md:text-8xl font-light tracking-tighter leading-none">
              How are you <br />
              <span className="italic font-serif text-[#ff4e00]">feeling</span> today?
            </h1>
            <p className="text-lg opacity-60 max-w-md leading-relaxed">
              I'm Aura, your personal health companion. I can help with symptom checks, medication tracking, or just listen if you need to talk.
            </p>
          </motion.div>

          <div className="mt-16 relative">
            <div className="flex items-end gap-1 h-32">
              {visualizerData.map((height, i) => (
                <motion.div
                  key={i}
                  animate={{ height: `${Math.max(4, height)}%` }}
                  transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                  className="flex-1 bg-gradient-to-t from-[#ff4e00] to-[#ff4e00]/20 rounded-full"
                />
              ))}
            </div>
            <div className="mt-8 flex items-center gap-4">
              <button
                onClick={toggleAgent}
                disabled={isConnecting}
                className={cn(
                  "group relative flex items-center justify-center w-20 h-20 rounded-full transition-all duration-500",
                  isActive ? "bg-[#ff4e00] scale-110 shadow-[0_0_40px_rgba(255,78,0,0.4)]" : "bg-white/5 hover:bg-white/10"
                )}
              >
                {isActive ? (
                  <Mic className="w-8 h-8 text-white" />
                ) : (
                  <MicOff className="w-8 h-8 opacity-40 group-hover:opacity-100" />
                )}
                {isConnecting && (
                  <div className="absolute inset-0 border-2 border-[#ff4e00] border-t-transparent rounded-full animate-spin" />
                )}
              </button>
              <div>
                <div className="text-sm font-medium opacity-40 uppercase tracking-widest">Status</div>
                <div className="text-xl font-medium">{status}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Cards & Info */}
        <div className="lg:col-span-5 space-y-6">
          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
            className="p-8 rounded-[32px] bg-white/5 border border-white/10 backdrop-blur-3xl"
          >
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-medium">Daily Overview</h3>
              <Calendar className="w-5 h-5 opacity-40" />
            </div>
            <div className="space-y-4">
              <div className="flex items-center gap-4 p-4 rounded-2xl bg-white/5 border border-white/5">
                <div className="w-10 h-10 rounded-full bg-[#ff4e00]/20 flex items-center justify-center">
                  <Activity className="w-5 h-5 text-[#ff4e00]" />
                </div>
                <div>
                  <div className="text-sm opacity-40">Heart Rate</div>
                  <div className="text-lg font-medium">72 BPM</div>
                </div>
              </div>
              <div className="flex items-center gap-4 p-4 rounded-2xl bg-white/5 border border-white/5">
                <div className="w-10 h-10 rounded-full bg-blue-500/20 flex items-center justify-center">
                  <Volume2 className="w-5 h-5 text-blue-400" />
                </div>
                <div>
                  <div className="text-sm opacity-40">Voice Analysis</div>
                  <div className="text-lg font-medium">Calm & Steady</div>
                </div>
              </div>
            </div>
          </motion.div>

          <div className="grid grid-cols-2 gap-6">
            <div className="p-6 rounded-[32px] bg-white/5 border border-white/10 backdrop-blur-3xl">
              <Shield className="w-6 h-6 text-[#ff4e00] mb-4" />
              <div className="text-sm font-medium mb-1">Privacy First</div>
              <div className="text-xs opacity-40 leading-relaxed">Your health data is encrypted and stays private.</div>
            </div>
            <div className="p-6 rounded-[32px] bg-white/5 border border-white/10 backdrop-blur-3xl">
              <MessageSquare className="w-6 h-6 text-[#ff4e00] mb-4" />
              <div className="text-sm font-medium mb-1">24/7 Support</div>
              <div className="text-xs opacity-40 leading-relaxed">Always here to listen and guide you.</div>
            </div>
          </div>

          <div className="p-6 rounded-[32px] bg-[#ff4e00]/10 border border-[#ff4e00]/20">
            <div className="flex gap-3">
              <Info className="w-5 h-5 text-[#ff4e00] shrink-0" />
              <p className="text-xs opacity-60 leading-relaxed">
                Aura is an AI assistant and not a medical professional. In case of an emergency, please contact local emergency services immediately.
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Footer Decoration */}
      <footer className="relative z-10 mt-20 px-8 py-12 border-t border-white/5">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-8 opacity-40 text-xs uppercase tracking-[0.2em]">
          <div>© 2026 Aura Health Systems</div>
          <div className="flex gap-8">
            <a href="#" className="hover:text-white">Terms</a>
            <a href="#" className="hover:text-white">Privacy</a>
            <a href="#" className="hover:text-white">Contact</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
