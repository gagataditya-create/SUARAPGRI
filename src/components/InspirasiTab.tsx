/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { Inspiration } from '../types';
import { Sparkles, Wind, BookOpen, Clock, Play, Pause, RotateCcw, Heart, Compass } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function InspirasiTab() {
  const [inspirations, setInspirations] = useState<{ [key: string]: Inspiration }>({
    'quote': {
      id: 'quote',
      quote: '"Pendidikan adalah senjata paling ampuh yang dapat kamu gunakan untuk mengubah dunia."',
      author: 'Nelson Mandela',
      type: 'quote',
      updatedAt: new Date().toISOString()
    },
    'renungan': {
      id: 'renungan',
      quote: 'Kisah Sebatang Lilin: Lilin bersedia terbakar habis demi memberikan penerangan bagi sekelilingnya. Layaknya guru, keikhlasan mengabdi melahirkan generasi emas yang benderang. Jangan remehkan lelahmu hari ini.',
      author: 'PGRI',
      type: 'story',
      updatedAt: new Date().toISOString()
    }
  });

  const [loading, setLoading] = useState<boolean>(true);

  // Breathing state
  const [breathDuration, setBreathDuration] = useState<number>(1); // minutes
  const [breathActive, setBreathActive] = useState<boolean>(false);
  const [breathPhase, setBreathPhase] = useState<'tarik' | 'tahan' | 'buang'>('tarik');
  const [secondsRemaining, setSecondsRemaining] = useState<number>(60);
  const [breathsCompleted, setBreathsCompleted] = useState<number>(0);

  // Sync inspirations from Firestore
  useEffect(() => {
    setLoading(true);
    const inspirationsRef = collection(db, 'inspirations');
    
    const unsubscribe = onSnapshot(inspirationsRef, (snapshot) => {
      const dbInspirations: { [key: string]: Inspiration } = {};
      snapshot.forEach((doc) => {
        dbInspirations[doc.id] = { id: doc.id, ...doc.data() } as Inspiration;
      });

      if (Object.keys(dbInspirations).length > 0) {
        setInspirations(prev => ({
          ...prev,
          ...dbInspirations
        }));
      }
      setLoading(false);
    }, (err) => {
      console.warn("Firestore collection inspirations not yet initialized. Using preset fallback content:", err);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Breathing loop timer & cycle runner
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (breathActive && secondsRemaining > 0) {
      timer = setInterval(() => {
        setSecondsRemaining(prev => prev - 1);
      }, 1000);
    } else if (secondsRemaining === 0) {
      setBreathActive(false);
    }
    return () => clearInterval(timer);
  }, [breathActive, secondsRemaining]);

  // Breathing cycles (4s Tarik, 4s Tahan, 4s Buang)
  useEffect(() => {
    let breathTimer: NodeJS.Timeout;
    if (breathActive) {
      const cycleTime = 12; // 4 + 4 + 4
      
      const runCycle = () => {
        setBreathPhase('tarik');
        
        // Tahan after 4 seconds
        setTimeout(() => {
          if (breathActive) setBreathPhase('tahan');
        }, 4000);

        // Buang after 8 seconds
        setTimeout(() => {
          if (breathActive) setBreathPhase('buang');
        }, 8000);

        // Increment breaths completed after 12 seconds
        setTimeout(() => {
          if (breathActive) {
            setBreathsCompleted(prev => prev + 1);
          }
        }, 12000);
      };

      runCycle();
      breathTimer = setInterval(runCycle, 12000);
    }
    
    return () => clearInterval(breathTimer);
  }, [breathActive]);

  const handleDurationChange = (mins: number) => {
    setBreathDuration(mins);
    setSecondsRemaining(mins * 60);
    setBreathsCompleted(0);
    setBreathActive(false);
  };

  const toggleBreathing = () => {
    if (!breathActive) {
      setSecondsRemaining(breathDuration * 60);
    }
    setBreathActive(!breathActive);
  };

  const resetBreathing = () => {
    setBreathActive(false);
    setSecondsRemaining(breathDuration * 60);
    setBreathsCompleted(0);
    setBreathPhase('tarik');
  };

  const getPhaseTextAndStyles = () => {
    switch (breathPhase) {
      case 'tarik':
        return {
          text: 'Tarik Napas Perlahan...',
          subtext: 'Rasakan kesegaran dan energi masuk',
          color: 'text-[#C1272D]',
          bg: 'bg-[#C1272D]/10 border-[#C1272D]/20',
          scale: 1.6
        };
      case 'tahan':
        return {
          text: 'Tahan Napas Anda...',
          subtext: 'Bawa ketenangan dalam hati',
          color: 'text-blue-700',
          bg: 'bg-blue-500/10 border-blue-500/20',
          scale: 1.6
        };
      case 'buang':
        return {
          text: 'Hembuskan Perlahan...',
          subtext: 'Lepaskan semua lelah dan ketegangan',
          color: 'text-orange-700',
          bg: 'bg-orange-500/10 border-orange-500/20',
          scale: 1.0
        };
    }
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const activeTheme = getPhaseTextAndStyles();

  return (
    <div id="inspirasi-view-container" className="space-y-4 pb-20">
      {/* Header */}
      <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-[#1B1B1F] font-sans tracking-tight">Ketenangan Jiwa</h2>
          <p className="text-xs text-slate-600 mt-0.5">Nutrisi rohani untuk menguatkan pengabdian Anda.</p>
        </div>
        <Compass className="w-8 h-8 text-[#C1272D] animate-spin-slow" />
      </div>

      {/* Card 1: Inspirasi Hari Ini */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm relative overflow-hidden">
        {/* Subtle decorative background icons */}
        <div className="absolute right-0 top-0 text-[rgba(14,165,233,0.1)] pointer-events-none p-4 select-none">
          <Sparkles className="w-16 h-16 opacity-30" />
        </div>
        
        <div className="flex items-center gap-2 text-[#C1272D] mb-3">
          <Sparkles className="w-4 h-4 text-yellow-400 fill-yellow-400" />
          <h3 className="text-xs font-bold uppercase tracking-wider font-sans">Inspirasi Hari Ini</h3>
        </div>

        <blockquote className="font-sans italic text-[#2D312E] text-xs leading-relaxed">
          {inspirations.quote.quote}
        </blockquote>
        
        <cite className="block text-[10px] font-bold text-[#C1272D] mt-2 font-sans not-italic text-right">
          — {inspirations.quote.author}
        </cite>
      </div>

      {/* Card 2: Latihan Pernapasan */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-[#C1272D]">
            <Wind className="w-5 h-5 text-[#C1272D]" />
            <h3 className="text-xs font-bold uppercase tracking-wider font-sans">Latihan Pernapasan (Relaksasi)</h3>
          </div>
          <span className="bg-[#F5D4D4] text-[#C1272D] text-[9px] px-2 py-0.5 rounded-full font-bold">
            Metode Box Breathing
          </span>
        </div>

        <p className="text-xs text-slate-600 font-sans">
          Sempatkan 1-3 menit di sela-sela jam mengajar untuk merilekskan otot dan mengembalikan fokus pikiran Anda.
        </p>

        {/* Duration Selectors */}
        <div className="flex justify-center gap-2">
          {[1, 3, 5].map((mins) => (
            <button
              key={mins}
              onClick={() => handleDurationChange(mins)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold font-sans transition-all cursor-pointer ${
                breathDuration === mins
                  ? 'bg-[#C1272D] text-white shadow-md'
                  : 'bg-[#F4F6F4] text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Clock className="w-3.5 h-3.5 inline mr-1" />
              {mins} Menit
            </button>
          ))}
        </div>

        {/* Interactive Breathing Area */}
        <div className="py-6 flex flex-col items-center justify-center relative min-h-[220px] bg-[#F4F6F4]/50 rounded-2xl border border-slate-200/50">
          
          {/* Pulsing Breathing Circle */}
          <div className="relative flex items-center justify-center w-40 h-40">
            {/* outer expanding layer */}
            <motion.div
              animate={{
                scale: breathActive ? activeTheme.scale : 1.0,
                opacity: breathActive ? [0.15, 0.3, 0.15] : 0.1
              }}
              transition={{
                duration: 4,
                repeat: Infinity,
                ease: "easeInOut"
              }}
              className="absolute w-36 h-36 bg-[#C1272D]/70 rounded-full blur-xl pointer-events-none"
            />

            {/* Inner primary circle */}
            <motion.div
              animate={{
                scale: breathActive ? activeTheme.scale : 1.0
              }}
              transition={{
                duration: 4,
                ease: "easeInOut"
              }}
              className="w-24 h-24 rounded-full bg-gradient-to-br from-[#C1272D] to-[#A02025] flex items-center justify-center text-white border border-[#C1272D]/20 shadow-lg relative z-10"
            >
              <Wind className="w-10 h-10 animate-pulse text-white/80" />
            </motion.div>
          </div>

          {/* Dynamic Instructions */}
          <div className="text-center mt-5 space-y-1 relative z-20 px-4">
            <h4 className={`text-sm font-bold font-sans ${breathActive ? activeTheme.color : 'text-slate-700'}`}>
              {breathActive ? activeTheme.text : 'Siap Memulai?'}
            </h4>
            <p className="text-[10px] text-slate-600 font-sans h-4">
              {breathActive ? activeTheme.subtext : 'Pilih durasi lalu ketuk Mulai'}
            </p>
          </div>

          {/* Statistics inside exercises */}
          {breathActive && (
            <div className="mt-4 flex items-center gap-4 text-[10px] font-bold font-sans text-slate-600">
              <div>Waktu: {formatTime(secondsRemaining)}</div>
              <div className="w-1 h-1 rounded-full bg-slate-300" />
              <div>Siklus: {breathsCompleted}x Bernapas</div>
            </div>
          )}
        </div>

        {/* Breathing Controls */}
        <div className="flex justify-center gap-3">
          <button
            onClick={toggleBreathing}
            className={`px-5 py-2.5 rounded-xl font-sans font-bold text-xs flex items-center gap-1.5 transition-all shadow-md active:scale-95 cursor-pointer ${
              breathActive
                ? 'bg-orange-600 hover:bg-orange-500 text-white'
                : 'bg-[#C1272D] hover:bg-[#A02025] text-white'
            }`}
          >
            {breathActive ? (
              <>
                <Pause className="w-4 h-4" /> Jeda Relaksasi
              </>
            ) : (
              <>
                <Play className="w-4 h-4" /> Mulai Relaksasi
              </>
            )}
          </button>
          
          <button
            onClick={resetBreathing}
            className="p-2.5 bg-[#F4F6F4] hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-xl transition-all"
            title="Reset"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Card 3: Renungan Hari Ini */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-3">
        <div className="flex items-center gap-2 text-[#C1272D]">
          <BookOpen className="w-5 h-5 text-[#C1272D]" />
          <h3 className="text-xs font-bold uppercase tracking-wider font-sans">Renungan Warga Sekolah</h3>
        </div>

        <div className="p-4 bg-amber-50/40 rounded-2xl border border-amber-100/50">
          <p className="text-xs font-sans text-slate-700 leading-relaxed">
            {inspirations.renungan.quote}
          </p>
          <div className="mt-3 text-right">
            <span className="text-[9px] font-bold text-amber-800 uppercase tracking-wide">
              Tim Manajemen PGRI
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
