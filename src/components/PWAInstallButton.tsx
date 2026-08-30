/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { Download, Sparkles, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: Array<string>;
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

export default function PWAInstallButton() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showPrompt, setShowPrompt] = useState<boolean>(false);
  const [installed, setInstalled] = useState<boolean>(false);

  useEffect(() => {
    // Check if app is already running as standalone (installed) or if marked as installed in localStorage
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches;
    const isLocalMarked = localStorage.getItem('pwa_installed') === 'true';

    if (isStandalone || isLocalMarked) {
      setInstalled(true);
      // Ensure local marker is synchronized
      if (!isLocalMarked && isStandalone) {
        localStorage.setItem('pwa_installed', 'true');
      }
      return;
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      // Prevent default browser install banner
      e.preventDefault();
      // Save event so it can be triggered later
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      // Automatically show our custom prompt
      setShowPrompt(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    // Also detect if the app is successfully installed
    const handleAppInstalled = () => {
      setInstalled(true);
      setShowPrompt(false);
      setDeferredPrompt(null);
      localStorage.setItem('pwa_installed', 'true');
    };
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      try {
        // Show the install prompt
        await deferredPrompt.prompt();
        // Wait for the user to respond to the prompt
        const { outcome } = await deferredPrompt.userChoice;
        console.log(`User response to install prompt: ${outcome}`);
        if (outcome === 'accepted') {
          setInstalled(true);
          setShowPrompt(false);
          localStorage.setItem('pwa_installed', 'true');
        }
      } catch (err) {
        console.error('Failed to prompt PWA install:', err);
      }
      setDeferredPrompt(null);
    }
  };

  if (installed) return null;

  return (
    <AnimatePresence>
      {showPrompt && (
        <motion.div
          id="pwa-install-container"
          initial={{ opacity: 0, y: -50, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -20, scale: 0.95 }}
          className="fixed top-4 left-4 right-4 z-50 max-w-md mx-auto"
        >
          <div className="bg-white text-white p-4 rounded-2xl shadow-2xl border border-[#C1272D]/20 backdrop-blur-md relative overflow-hidden">
            {/* Visual background glow decor */}
            <div className="absolute -right-10 -bottom-10 w-32 h-32 bg-[#F5D4D4] rounded-full blur-2xl pointer-events-none" />
            <div className="absolute -left-10 -top-10 w-32 h-32 bg-blue-500/10 rounded-full blur-2xl pointer-events-none" />

            <div className="flex items-start gap-3 relative z-10">
              <div className="bg-[#F4F6F4] p-2.5 rounded-xl flex-shrink-0 text-[#C1272D] border border-[#C1272D]/15 shadow-[0_0_8px_rgba(0,229,255,0.15)]">
                <Sparkles className="w-6 h-6 animate-pulse text-[#C1272D]" />
              </div>
              
              <div className="flex-1 min-w-0">
                <h4 className="font-sans font-bold text-sm tracking-wide text-[#A02025]">
                  PASANG "SUARA SPENDAY"
                </h4>
                <p className="text-xs text-slate-700 mt-1 font-sans leading-relaxed">
                  Akses instan dari layar utama Anda! Sangat ringan, cepat, dan bekerja offline untuk Bapak/Ibu Guru PGRI.
                </p>
                
                <div className="mt-3 flex items-center gap-2">
                  <button
                    id="btn-pwa-install"
                    onClick={handleInstallClick}
                    className="bg-gradient-to-r from-[#C1272D] to-[#A02025] hover:brightness-110 text-white font-sans font-extrabold text-xs py-2 px-4 rounded-xl flex items-center gap-1.5 transition-all shadow-md active:scale-95"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Pasang Sekarang
                  </button>
                  <button
                    id="btn-pwa-dismiss"
                    onClick={() => setShowPrompt(false)}
                    className="text-slate-600 hover:text-[#2D312E] font-sans text-xs py-2 px-3 hover:bg-slate-800 rounded-xl transition-colors"
                  >
                    Nanti Saja
                  </button>
                </div>
              </div>

              <button
                id="btn-pwa-close"
                onClick={() => setShowPrompt(false)}
                className="text-slate-500 hover:text-slate-700 p-1 rounded-full hover:bg-slate-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
