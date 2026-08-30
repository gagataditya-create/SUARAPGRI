/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { auth, db } from './firebase';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { UserProfile, UserRole } from './types';
import PWAInstallButton from './components/PWAInstallButton';
import LoginForm from './components/LoginForm';
import ForumTab from './components/ForumTab';
import SampaikanTab from './components/SampaikanTab';
import InspirasiTab from './components/InspirasiTab';
import AdminDashboard from './components/AdminDashboard';
import { MessageSquare, Send, Sparkles, LogOut, Compass, ShieldCheck, Heart, User } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<'forum' | 'sampaikan' | 'inspirasi'>('forum');

  // Listen for Authentication state changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setLoading(true);
      if (user) {
        try {
          // Fetch additional profile fields from users collection in Firestore
          const userDoc = await getDoc(doc(db, 'users', user.uid));
          if (userDoc.exists()) {
            setCurrentUser(userDoc.data() as UserProfile);
          } else {
            // fallback profile representation
            const fallbackProfile: UserProfile = {
              uid: user.uid,
              email: user.email || '',
              name: user.displayName || user.email?.split('@')[0] || 'Guru PGRI',
              role: 'user',
              photoUrl: `https://api.dicebear.com/7.x/adventurer/svg?seed=${user.uid}`,
              createdAt: new Date().toISOString()
            };
            setCurrentUser(fallbackProfile);
          }
        } catch (err) {
          console.warn("Could not load user profile document from Firestore. Using fallback profile.");
          const fallbackProfile: UserProfile = {
            uid: user.uid,
            email: user.email || '',
            name: user.email?.split('@')[0] || 'Guru PGRI',
            role: 'user',
            photoUrl: `https://api.dicebear.com/7.x/adventurer/svg?seed=${user.uid}`,
            createdAt: new Date().toISOString()
          };
          setCurrentUser(fallbackProfile);
        }
      } else {
        // If there's a custom local session (from Firestore Bypass Mode), use that instead!
        const localSession = localStorage.getItem('localUserSession');
        if (localSession) {
          try {
            setCurrentUser(JSON.parse(localSession));
            setLoading(false);
            return;
          } catch (e) {
            console.error("Failed to parse local session:", e);
          }
        }
        setCurrentUser(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleLogout = async () => {
    setLoading(true);
    try {
      localStorage.removeItem('localUserSession');
      await signOut(auth).catch(() => {});
      setCurrentUser(null);
    } catch (err) {
      console.error("Gagal keluar:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleLoginSuccess = (profile: UserProfile) => {
    localStorage.setItem('localUserSession', JSON.stringify(profile));
    setCurrentUser(profile);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center p-4">
        <span className="w-10 h-10 border-4 border-[#C1272D] border-t-transparent rounded-full animate-spin" />
        <p className="text-xs text-slate-500 font-sans mt-3 font-semibold">Memuat SUARA PGRI AYAH...</p>
      </div>
    );
  }

  // Not authenticated
  if (!currentUser) {
    return (
      <>
        <PWAInstallButton />
        <LoginForm onLoginSuccess={handleLoginSuccess} />
      </>
    );
  }

  // Authenticated as ADMIN
  if (currentUser.role === 'admin') {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col">
        <PWAInstallButton />
        <AdminDashboard currentUser={currentUser} onLogout={handleLogout} />
      </div>
    );
  }

  // Authenticated as GENERAL USER (Guru / Tendik)
  return (
    <div className="min-h-screen bg-white flex flex-col max-w-md mx-auto shadow-2xl border-x border-slate-200 relative font-sans text-[#1B1B1F]">
      {/* Aggressive install banner overlay */}
      <PWAInstallButton />

      {/* Header Bar */}
      <header className="bg-gradient-to-r from-[#C1272D] via-[#A02025] to-[#C1272D] text-white p-4 flex items-center justify-between sticky top-0 z-40 border-b border-[#C1272D]/20 shadow-lg">
        <div className="flex items-center gap-2.5">
          <div className="bg-white p-1 rounded-full border border-white/20 shadow-md">
            <img 
              src="/logo.png" 
              className="w-8 h-8 rounded-full object-contain" 
              alt="SUARA PGRI AYAH Logo" 
              referrerPolicy="no-referrer"
            />
          </div>
          <div>
            <h1 className="font-sans font-extrabold text-xs tracking-wider text-white">SUARA PGRI AYAH</h1>
            <span className="text-[8px] text-yellow-100 uppercase tracking-widest block font-bold">PGRI</span>
          </div>
        </div>

        {/* User context card & logout */}
        <div className="flex items-center gap-3">
          <div className="text-right">
            <span className="text-[10px] font-bold text-white block leading-tight truncate max-w-[120px]">
              {currentUser.name}
            </span>
            <span className="text-[8px] text-yellow-100 uppercase block tracking-wider font-bold">
              Guru & Tendik
            </span>
          </div>

          <button
            onClick={handleLogout}
            className="p-2 bg-white/10 hover:bg-white/20 text-white rounded-xl transition-colors border border-white/15"
            title="Keluar Aplikasi"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Main Tab Screen Area */}
      <main className="flex-1 p-4 overflow-y-auto bg-white">
        <AnimatePresence mode="wait">
          {activeTab === 'forum' && (
            <motion.div
              key="forum"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              transition={{ duration: 0.15 }}
            >
              <ForumTab currentUser={currentUser} />
            </motion.div>
          )}

          {activeTab === 'sampaikan' && (
            <motion.div
              key="sampaikan"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.15 }}
            >
              <SampaikanTab currentUser={currentUser} switchToForumTab={() => setActiveTab('forum')} />
            </motion.div>
          )}

          {activeTab === 'inspirasi' && (
            <motion.div
              key="inspirasi"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.15 }}
            >
              <InspirasiTab />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Bottom Navigation Bar */}
      <nav className="bg-white/90 backdrop-blur-md border-t border-slate-200 p-3 flex items-center justify-around sticky bottom-0 z-40 shadow-xl">
        {[
          { id: 'forum', label: 'Forum', icon: Compass },
          { id: 'sampaikan', label: 'Sampaikan', icon: Send },
          { id: 'inspirasi', label: 'Inspirasi', icon: Sparkles }
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className="flex flex-col items-center gap-1 cursor-pointer select-none group w-20 animate-none"
            >
              <div
                className={`p-2 px-4 rounded-2xl transition-all ${
                  isActive ? 'bg-red-50 border-[#C1272D]/20 text-[#C1272D] font-bold scale-105 shadow-md shadow-[#C1272D]/10 border border-[#C1272D]/15' : 'text-slate-600 group-hover:text-[#2D312E]'
                }`}
              >
                <Icon className="w-4 h-4 mx-auto" />
              </div>
              <span
                className={`text-[9px] font-sans transition-colors ${
                  isActive ? 'text-[#C1272D] font-bold' : 'text-slate-600 font-medium'
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
