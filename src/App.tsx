/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Thermometer, Droplets, Power, Mic, MicOff, Server, Info, Loader2 } from 'lucide-react';
import { motion } from 'motion/react';

// Blynk Configuration
const BLYNK_AUTH_TOKEN = "lOdF-clXCE7u3-Jn9zJz5Tw6oLp9o_c-";
const BLYNK_BASE_URL = "https://blynk.cloud/external/api";

export default function App() {
  // State
  const [relays, setRelays] = useState<boolean[]>([false, false, false, false]);
  const [temperature, setTemperature] = useState<number>(0);
  const [humidity, setHumidity] = useState<number>(0);
  const [isListening, setIsListening] = useState<boolean>(false);
  const [connectionStatus, setConnectionStatus] = useState<'connected' | 'error' | 'loading'>('loading');
  const [speechFeedback, setSpeechFeedback] = useState<string>("Sistem siap. Klik ikon mikrofon untuk perintah suara.");

  // Speech Recognition API
  const recognitionRef = useRef<any>(null);

  // Initialize Speech Recognition
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.lang = 'id-ID'; // Indonesian
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setIsListening(true);
        setSpeechFeedback("Mendengarkan perintah anda...");
      };

      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setSpeechFeedback(`Perintah terdengar: "${transcript}"`);
        handleVoiceCommand(transcript);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognition.onerror = (event: any) => {
        setIsListening(false);
        setSpeechFeedback(`Error deteksi suara: ${event.error}`);
      };

      recognitionRef.current = recognition;
    } else {
      setSpeechFeedback("Browser Anda tidak mendukung Web Speech API.");
    }
  }, []);

  const speak = useCallback((text: string) => {
    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'id-ID';
      
      // Try to find Indonesian voice
      const voices = window.speechSynthesis.getVoices();
      const idVoice = voices.find(v => v.lang === 'id-ID');
      if (idVoice) utterance.voice = idVoice;

      window.speechSynthesis.speak(utterance);
    }
  }, []);

  // Blynk API Interactions
  const fetchSensorData = useCallback(async () => {
    try {
      const tempRes = await fetch(`${BLYNK_BASE_URL}/get?token=${BLYNK_AUTH_TOKEN}&V5`);
      const humRes = await fetch(`${BLYNK_BASE_URL}/get?token=${BLYNK_AUTH_TOKEN}&V4`);
      
      if (tempRes.ok && humRes.ok) {
        const tempText = await tempRes.text();
        const humText = await humRes.text();
        
        // Parse Blynk response which might be ["value"] or just value
        let tempVal = parseFloat(tempText.replace(/[\[\]"]/g, ''));
        let humVal = parseFloat(humText.replace(/[\[\]"]/g, ''));
        
        if (!isNaN(tempVal)) setTemperature(tempVal);
        if (!isNaN(humVal)) setHumidity(humVal);
        setConnectionStatus('connected');
      } else {
        setConnectionStatus('error');
      }
    } catch (error) {
      setConnectionStatus('error');
    }
  }, []);

  const fetchRelayInitialStates = useCallback(async () => {
    try {
      const pins = ['V0', 'V1', 'V2', 'V3'];
      const states = [...relays];
      
      for (let i = 0; i < pins.length; i++) {
        const res = await fetch(`${BLYNK_BASE_URL}/get?token=${BLYNK_AUTH_TOKEN}&${pins[i]}`);
        if (res.ok) {
          const text = await res.text();
          const val = parseInt(text.replace(/[\[\]"]/g, ''), 10);
          states[i] = val === 1;
        }
      }
      setRelays(states);
      setConnectionStatus('connected');
    } catch (error) {
      setConnectionStatus('error');
    }
  }, []);

  const toggleRelay = async (index: number, desiredState?: boolean) => {
    const newState = desiredState !== undefined ? desiredState : !relays[index];
    const pinVal = newState ? 1 : 0;
    const pin = `V${index}`;

    try {
      const res = await fetch(`${BLYNK_BASE_URL}/update?token=${BLYNK_AUTH_TOKEN}&${pin}=${pinVal}`);
      if (res.ok) {
        setRelays(prev => {
          const updated = [...prev];
          updated[index] = newState;
          return updated;
        });
      }
    } catch (error) {
      console.error("Gagal mengupdate relay", error);
      setConnectionStatus('error');
    }
  };

  // Initial fetch and polling
  useEffect(() => {
    fetchRelayInitialStates();
    fetchSensorData();

    const interval = setInterval(() => {
      fetchSensorData();
    }, 5000); // Poll sensors every 5 seconds

    return () => clearInterval(interval);
  }, [fetchSensorData, fetchRelayInitialStates]);

  const handleVoiceCommand = (transcript: string) => {
    const command = transcript.toLowerCase();
    let isUnderstood = false;

    // Relay ON commands
    if (command.includes('nyala') || command.includes('hidup')) {
      if (command.includes('satu') || command.includes('1')) { toggleRelay(0, true); speak("Menyalakan relay satu."); isUnderstood = true; }
      if (command.includes('dua') || command.includes('2')) { toggleRelay(1, true); speak("Menyalakan relay dua."); isUnderstood = true; }
      if (command.includes('tiga') || command.includes('3')) { toggleRelay(2, true); speak("Menyalakan relay tiga."); isUnderstood = true; }
      if (command.includes('empat') || command.includes('4')) { toggleRelay(3, true); speak("Menyalakan relay empat."); isUnderstood = true; }
    }
    // Relay OFF commands
    else if (command.includes('mati')) {
      if (command.includes('satu') || command.includes('1')) { toggleRelay(0, false); speak("Mematikan relay satu."); isUnderstood = true; }
      if (command.includes('dua') || command.includes('2')) { toggleRelay(1, false); speak("Mematikan relay dua."); isUnderstood = true; }
      if (command.includes('tiga') || command.includes('3')) { toggleRelay(2, false); speak("Mematikan relay tiga."); isUnderstood = true; }
      if (command.includes('empat') || command.includes('4')) { toggleRelay(3, false); speak("Mematikan relay empat."); isUnderstood = true; }
    }
    // Sensor queries
    else if (command.includes('suhu') || command.includes('temperatur')) {
      speak(`Suhu saat ini adalah ${temperature} derajat Celsius.`);
      isUnderstood = true;
    }
    else if (command.includes('lembab') || command.includes('kelembapan') || command.includes('kelembaban')) {
      speak(`Kelembaban saat ini adalah ${humidity} persen.`);
      isUnderstood = true;
    }

    if (!isUnderstood) {
      speak("Maaf, perintah belum dikenali. Silakan coba lagi.");
      setSpeechFeedback("Perintah tidak dikenali. Coba: 'Nyalakan relay dua' atau 'Berapa suhu saat ini?'");
    }
  };

  const toggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
    } else {
      recognitionRef.current?.start();
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 font-sans text-slate-100 p-6 md:p-10 flex flex-col pt-8 sm:pt-14 relative pb-32">
      
      {/* Header */}
      <header className="mb-10 max-w-6xl mx-auto w-full flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-white flex items-center gap-3">
            Blynk Smart IoT
          </h1>
          <p className="text-slate-400 mt-2 text-sm md:text-base">Pengendali Relay dan Monitor Sensor Lingkungan</p>
        </div>
        
        <div className="flex items-center gap-3 bg-slate-900 border border-slate-800 px-4 py-2 rounded-full w-fit">
          <Server size={18} className={connectionStatus === 'connected' ? 'text-emerald-400' : connectionStatus === 'error' ? 'text-red-400' : 'text-slate-400'} />
          <span className="text-sm font-medium">
            {connectionStatus === 'connected' ? 'Connected to Blynk' : connectionStatus === 'error' ? 'Disconnected' : 'Connecting...'}
          </span>
          {connectionStatus === 'loading' && <Loader2 size={14} className="animate-spin text-slate-400 ml-1" />}
        </div>
      </header>

      <main className="max-w-6xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Sensor Gauges Container */}
        <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-6">
          <RadialGauge 
            value={temperature} 
            min={0} 
            max={50} 
            unit="°C" 
            label="Temperature" 
            icon={Thermometer}
            color="text-amber-500"
            strokeColor="#f59e0b"
          />
          <RadialGauge 
            value={humidity} 
            min={0} 
            max={100} 
            unit="%" 
            label="Humidity" 
            icon={Droplets}
            color="text-blue-500"
            strokeColor="#3b82f6"
          />
        </div>

        {/* Relays Container */}
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-3xl p-6 md:p-8">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold">Kontrol Relay</h2>
            <div className="text-xs font-medium px-3 py-1 bg-slate-800 rounded-full text-slate-400 flex items-center gap-2">
              <Info size={14} /> V0 - V3 Pins
            </div>
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {relays.map((state, idx) => (
              <RelayCard 
                key={idx}
                index={idx}
                state={state}
                onClick={() => toggleRelay(idx)}
              />
            ))}
          </div>
        </div>

      </main>

      {/* Voice Command FAB */}
      <div className="fixed bottom-10 left-1/2 -translate-x-1/2 flex flex-col items-center">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-4 bg-slate-800/80 backdrop-blur-md border border-slate-700 px-6 py-3 rounded-full text-sm text-center max-w-[90vw] md:max-w-md shadow-2xl"
        >
          {speechFeedback}
        </motion.div>
        
        <button
          onClick={toggleListening}
          className={`relative flex items-center justify-center w-16 h-16 rounded-full shadow-2xl transition-all duration-300 ${
            isListening 
              ? 'bg-red-500 text-white hover:bg-red-600 shadow-red-500/50' 
              : 'bg-indigo-600 text-white hover:bg-indigo-500 shadow-indigo-600/40'
          }`}
        >
          {isListening ? (
            <motion.div
              animate={{ scale: [1, 1.4, 1] }}
              transition={{ repeat: Infinity, duration: 1.5 }}
              className="absolute inset-0 rounded-full border-4 border-red-500/30"
            />
          ) : null}
          {isListening ? <Mic size={28} /> : <MicOff size={24} />}
        </button>
        <div className="mt-3 text-xs font-medium text-slate-500">Voice Assistant</div>
      </div>

    </div>
  );
}

// --- Subcomponents ---

function RadialGauge({ value, min, max, unit, label, icon: Icon, color, strokeColor }: any) {
  // Clamp value
  const clampedValue = Math.min(max, Math.max(min, value));
  // Calculate percentage for dashoffset
  const percentage = ((clampedValue - min) / (max - min)) * 100;
  
  const radius = 70;
  const stroke = 12;
  const normalizedRadius = radius - stroke * 2;
  const circumference = normalizedRadius * 2 * Math.PI;
  // Make it a 3/4 circle instead of full circle for a cooler gauge look (strokeDashoffset setup)
  const offset = circumference - (percentage / 100) * circumference;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 flex flex-col items-center relative shadow-sm">
      <div className={`absolute top-5 left-5 ${color}`}>
        <Icon size={24} />
      </div>
      
      <div className="relative mt-4 flex items-center justify-center">
        <svg height={radius * 2} width={radius * 2} className="transform -rotate-90">
          <circle 
            stroke="#1e293b" 
            fill="transparent" 
            strokeWidth={stroke} 
            strokeLinecap="round"
            style={{ strokeDasharray: circumference, strokeDashoffset: 0 }} 
            r={normalizedRadius} 
            cx={radius} 
            cy={radius} 
          />
          <circle 
            stroke={strokeColor} 
            fill="transparent" 
            strokeWidth={stroke} 
            strokeLinecap="round"
            style={{ 
              strokeDasharray: circumference, 
              strokeDashoffset: offset,
              transition: 'stroke-dashoffset 1s ease-in-out'
            }} 
            r={normalizedRadius} 
            cx={radius} 
            cy={radius} 
          />
        </svg>
        <div className="absolute flex flex-col items-center justify-center text-center">
          <span className="text-3xl font-bold tracking-tighter text-white">
            {value.toFixed(1)}
          </span>
          <span className="text-sm font-medium text-slate-400 mt-0.5">{unit}</span>
        </div>
      </div>
      
      <h3 className="mt-5 font-semibold text-slate-300">{label}</h3>
    </div>
  );
}

function RelayCard({ index, state, onClick }: { index: number, state: boolean, onClick: () => void }) {
  return (
    <motion.button
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      className={`relative overflow-hidden flex items-center justify-between p-5 rounded-2xl border text-left transition-colors duration-300 ${
        state 
          ? 'bg-indigo-600/10 border-indigo-500/50 shadow-[0_0_15px_rgba(99,102,241,0.15)]' 
          : 'bg-slate-800/50 border-slate-700/50'
      }`}
    >
      <div className="flex items-center gap-4 relative z-10">
        <div className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${
          state ? 'bg-indigo-500/20 text-indigo-400' : 'bg-slate-700 text-slate-400'
        }`}>
          <Power size={22} className={state ? 'drop-shadow-[0_0_8px_rgba(99,102,241,0.8)]' : ''} />
        </div>
        <div>
          <h4 className="font-semibold text-slate-200">Relay {index + 1}</h4>
          <p className="text-xs text-slate-400 mt-0.5">Membaca Virtual Pin {index}</p>
        </div>
      </div>

      <div className={`px-4 py-1.5 rounded-full text-xs font-bold tracking-wider relative z-10 transition-colors ${
        state ? 'bg-indigo-500 text-white' : 'bg-slate-700 text-slate-300'
      }`}>
        {state ? 'ON' : 'OFF'}
      </div>
    </motion.button>
  );
}
