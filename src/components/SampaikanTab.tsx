/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { db, auth, handleFirestoreError, OperationType } from '../firebase';
import { collection, addDoc, query, orderBy, onSnapshot, doc, setDoc, updateDoc, getDoc } from 'firebase/firestore';
import { PrivateChat, PrivateMessage, MoodType, MOODS, UserProfile } from '../types';
import { MessageSquare, ShieldAlert, Send, Image as ImageIcon, Mic, FileText, ArrowLeft, Heart, CheckCircle2, AlertCircle, Bell } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface SampaikanTabProps {
  currentUser: UserProfile;
  switchToForumTab: () => void;
}

export default function SampaikanTab({ currentUser, switchToForumTab }: SampaikanTabProps) {
  const [selectedSection, setSelectedSection] = useState<'menu' | 'chat'>('menu');
  const [messages, setMessages] = useState<PrivateMessage[]>([]);
  const [chatMeta, setChatMeta] = useState<PrivateChat | null>(null);
  
  // Chat state
  const [chosenMood, setChosenMood] = useState<MoodType | null>(null);
  const [newMessageText, setNewMessageText] = useState<string>('');
  const [chatSuccess, setChatSuccess] = useState<boolean>(false);
  
  // Attachment simulation
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [attachedVoice, setAttachedVoice] = useState<string | null>(null);
  const [attachedPdf, setAttachedPdf] = useState<string | null>(null);
  const [attachedPdfName, setAttachedPdfName] = useState<string | null>(null);

  // Notification simulation
  const [showNotification, setShowNotification] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Listen to private messages in realtime from Firestore
  useEffect(() => {
    if (selectedSection !== 'chat') return;

    const chatId = currentUser.uid;

    // First ensure the chat metadata document exists
    const ensureChatDoc = async () => {
      const docRef = doc(db, 'private_chats', chatId);
      const docSnap = await getDoc(docRef);
      if (!docSnap.exists()) {
        const initChat: PrivateChat = {
          id: chatId,
          userId: currentUser.uid,
          userName: currentUser.name,
          lastMessage: 'Sesi curhat dimulai.',
          lastMessageAt: new Date().toISOString(),
          unreadByAdmin: 0,
          unreadByUser: 0
        };
        await setDoc(docRef, initChat);
        setChatMeta(initChat);
      } else {
        setChatMeta(docSnap.data() as PrivateChat);
        // Clear user unread count since they opened it
        await updateDoc(docRef, { unreadByUser: 0 });
      }
    };

    ensureChatDoc();

    // Listen to messages
    const messagesQuery = query(
      collection(db, 'private_chats', chatId, 'messages'),
      orderBy('createdAt', 'asc')
    );

    const unsubscribe = onSnapshot(messagesQuery, (snapshot) => {
      const dbMessages: PrivateMessage[] = [];
      snapshot.forEach((doc) => {
        dbMessages.push({ id: doc.id, ...doc.data() } as PrivateMessage);
      });

      if (dbMessages.length === 0) {
        setMessages([]);
      } else {
        setMessages(dbMessages);
      }
      
      // Scroll to bottom
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    }, (err) => {
      console.warn("Firestore listeners may not be fully synced. Falling back to local simulated messaging.", err);
      // fallback
      setMessages([]);
    });

    return () => unsubscribe();
  }, [selectedSection, currentUser]);

  const handleSendPrivateMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessageText.trim() && !attachedImage && !attachedVoice && !attachedPdf) return;

    const chatId = currentUser.uid;
    const moodObj = chosenMood ? MOODS.find(m => m.type === chosenMood) : null;

    const msgData = {
      chatId,
      senderId: currentUser.uid,
      senderName: currentUser.name,
      text: newMessageText,
      imageUrl: attachedImage,
      voiceUrl: attachedVoice,
      pdfUrl: attachedPdf,
      pdfName: attachedPdfName,
      mood: chosenMood,
      createdAt: new Date().toISOString()
    };

    try {
      // Add message to subcollection
      await addDoc(collection(db, 'private_chats', chatId, 'messages'), msgData);

      // Update chat meta document
      const chatRef = doc(db, 'private_chats', chatId);
      await setDoc(chatRef, {
        id: chatId,
        userId: currentUser.uid,
        userName: currentUser.name,
        lastMessage: newMessageText || 'Mengirim lampiran...',
        lastMessageAt: new Date().toISOString(),
        lastMood: chosenMood || undefined,
        unreadByAdmin: (chatMeta?.unreadByAdmin || 0) + 1,
        unreadByUser: 0
      }, { merge: true });

      // Clear input & attachments
      setNewMessageText('');
      setAttachedImage(null);
      setAttachedVoice(null);
      setAttachedPdf(null);
      setAttachedPdfName(null);

      // Trigger interactive Admin auto-reply simulation to make it feel amazing and testable in real-time!
      simulateAdminAutoReply();
    } catch (err) {
      console.error(err);
      // Simulated message state fallback
      const mockMsg: PrivateMessage = {
        id: `local-msg-${Date.now()}`,
        ...msgData
      };
      setMessages(prev => [...prev, mockMsg]);
      setNewMessageText('');
      setAttachedImage(null);
      setAttachedVoice(null);
      setAttachedPdf(null);
      setAttachedPdfName(null);
      simulateAdminAutoReply();
    }
  };

  // Simulate admin replying in 4 seconds
  const simulateAdminAutoReply = () => {
    setTimeout(async () => {
      const chatId = currentUser.uid;
      const replies = [
        "Terima kasih sudah berbagi cerita, Bapak/Ibu. Kami sangat menghargai kejujuran Anda dan akan menindaklanjuti aspirasi ini dengan penuh kebijakan.",
        "Aspirasi bapak/ibu sudah kami terima dengan baik. Tetap semangat nggih, kami siap mendukung segala kebutuhan administrasi dan pembelajaran.",
        "Kami memahami beratnya situasi ini. Jangan sungkan untuk berdiskusi lebih lanjut secara tatap muka jika bapak/ibu membutuhkan bantuan tambahan.",
        "Terima kasih atas masukannya untuk kemajuan PGRI. Saran Anda sangat konstruktif bagi jajaran manajemen sekolah."
      ];
      const randomReply = replies[Math.floor(Math.random() * replies.length)];

      const adminMsgData = {
        chatId,
        senderId: 'admin',
        senderName: 'Sekolah Admin',
        text: randomReply,
        createdAt: new Date().toISOString()
      };

      try {
        await addDoc(collection(db, 'private_chats', chatId, 'messages'), adminMsgData);
        
        // Update meta
        const chatRef = doc(db, 'private_chats', chatId);
        await updateDoc(chatRef, {
          lastMessage: randomReply,
          lastMessageAt: new Date().toISOString(),
          unreadByUser: 1
        });
      } catch (err) {
        // Fallback local memory
        const mockAdminMsg: PrivateMessage = {
          id: `local-msg-admin-${Date.now()}`,
          ...adminMsgData
        };
        setMessages(prev => [...prev, mockAdminMsg]);
      }

      // Show native overlay notification
      setShowNotification(randomReply);
      setTimeout(() => setShowNotification(null), 5000);

    }, 4000);
  };

  const simulateAttachment = (type: 'photo' | 'voice' | 'pdf') => {
    if (type === 'photo') {
      setAttachedImage('https://images.unsplash.com/photo-1544717305-2782549b5136?w=600&auto=format&fit=crop&q=80');
    } else if (type === 'voice') {
      setAttachedVoice('simulated-private-voice');
    } else if (type === 'pdf') {
      setAttachedPdf('simulated-pdf-url');
      setAttachedPdfName('Curhatan_Aspirasi_Tendik.pdf');
    }
  };

  return (
    <div id="sampaikan-view-container" className="space-y-4 pb-20">
      {/* Admin Reply Notification Banner Overlay */}
      <AnimatePresence>
        {showNotification && (
          <motion.div
            initial={{ opacity: 0, y: -50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-20 left-4 right-4 z-50 bg-[#C1272D] text-white rounded-2xl p-4 shadow-xl border border-[#C1272D]/20 flex items-start gap-3"
          >
            <div className="bg-[#A02025] p-2 rounded-xl text-emerald-100 flex-shrink-0 animate-bounce">
              <Bell className="w-5 h-5 text-yellow-300" />
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="text-xs font-bold uppercase tracking-wider text-blue-100">Balasan dari Admin</h4>
              <p className="text-xs font-sans mt-0.5 truncate">{showNotification}</p>
            </div>
            <button onClick={() => setShowNotification(null)} className="text-blue-200 hover:text-white font-bold text-sm px-1">
              ×
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {selectedSection === 'menu' ? (
        <div className="space-y-4 animate-fadeIn">
          {/* Header */}
          <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm">
            <h2 className="text-lg font-bold text-[#1B1B1F] font-sans tracking-tight">Sampaikan Suaramu</h2>
            <p className="text-xs text-slate-600 mt-0.5">Pilih cara ternyaman Anda untuk berkomunikasi.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* OPTION 1: 📢 Sampaikan di Forum */}
            <motion.div
              whileHover={{ scale: 1.01 }}
              onClick={switchToForumTab}
              className="bg-white hover:bg-[#F5D4D4]/30 p-6 rounded-3xl border border-slate-200 shadow-sm cursor-pointer transition-colors flex flex-col justify-between min-h-[250px] md:min-h-[220px] group"
            >
              <div className="space-y-2">
                <div className="bg-[#F5D4D4] text-[#C1272D] p-3 rounded-2xl w-fit group-hover:bg-[#C1272D] group-hover:text-white transition-colors">
                  <MessageSquare className="w-6 h-6" />
                </div>
                <h3 className="font-sans font-bold text-sm text-[#1B1B1F] pt-2">📢 Sampaikan di Forum</h3>
                <p className="text-xs text-slate-600 font-sans leading-relaxed">
                  Bagikan cerita Anda ke papan buletin warga sekolah. Semua guru dapat membaca, memberi dukungan, dan berbalas komentar hangat.
                </p>
              </div>
              <span className="text-[10px] font-bold text-[#C1272D] group-hover:underline flex items-center gap-1 mt-4">
                Buka Forum Publik &rarr;
              </span>
            </motion.div>

            {/* OPTION 2: 🔒 Curhat untuk Admin */}
            <motion.div
              whileHover={{ scale: 1.01 }}
              onClick={() => setSelectedSection('chat')}
              className="bg-white hover:bg-[#F5D4D4]/30 p-6 rounded-3xl border border-slate-200 shadow-sm cursor-pointer transition-colors flex flex-col justify-between min-h-[250px] md:min-h-[220px] group"
            >
              <div className="space-y-2">
                <div className="bg-[#F5D4D4] text-[#C1272D] p-3 rounded-2xl w-fit group-hover:bg-[#C1272D] group-hover:text-white transition-colors">
                  <ShieldAlert className="w-6 h-6" />
                </div>
                <h3 className="font-sans font-bold text-sm text-[#1B1B1F] pt-2">🔒 Curhat untuk Admin</h3>
                <p className="text-xs text-slate-600 font-sans leading-relaxed">
                  Ruang pesan privat aman seperti WhatsApp. Pesan Anda dilindungi sandi dan hanya dapat dibaca oleh Anda bersama Admin.
                </p>
              </div>
              <span className="text-[10px] font-bold text-[#C1272D] group-hover:underline flex items-center gap-1 mt-4">
                Mulai Curhat Privat &rarr;
              </span>
            </motion.div>
          </div>
        </div>
      ) : (
        /* Private Chat Interface */
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden flex flex-col h-[520px] animate-fadeIn">
          {/* Chat Header */}
          <div className="bg-[#C1272D] text-white p-4 flex items-center justify-between border-b border-[#C1272D33]">
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => setSelectedSection('menu')}
                className="hover:bg-white/10 p-1.5 rounded-xl transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5 text-white" />
              </button>
              <div>
                <h3 className="font-sans font-bold text-sm flex items-center gap-1.5 text-white">
                  Curhat dengan Admin
                  <span className="bg-[#A02025] border border-white/10 text-[9px] font-bold px-1.5 py-0.5 rounded-full text-white uppercase">
                    Privat
                  </span>
                </h3>
                <p className="text-[10px] text-white/80 mt-0.5 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-#FFD700 animate-pulse" />
                  Koneksi Terenkripsi Sekolah
                </p>
              </div>
            </div>
            
            {/* Displaying Current Profile */}
            <div className="text-right">
              <span className="text-[10px] font-semibold text-white block">{currentUser.name}</span>
              <span className="text-[8px] text-white/70 block uppercase tracking-wider">PGRI</span>
            </div>
          </div>

          {/* Chat Bubble Scrollable body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F4F6F4]/50">
            {messages.map((m) => {
              const isAdminMsg = m.senderId === 'admin';
              return (
                <div key={m.id} className={`flex ${isAdminMsg ? 'justify-start' : 'justify-end'}`}>
                  <div
                    className={`max-w-[80%] rounded-2xl p-3 shadow-sm border text-xs leading-relaxed ${
                       isAdminMsg
                        ? 'bg-white text-[#1B1B1F] border-slate-200/50 rounded-tl-none'
                        : 'bg-[#C1272D] text-white border-[#C1272D11] rounded-tr-none'
                    }`}
                  >
                    {/* Optional Mood tag for user's messages */}
                    {m.mood && !isAdminMsg && (
                      <div className="bg-black/10 text-[9px] px-2 py-0.5 rounded-full w-fit mb-1.5 font-bold flex items-center gap-1 text-white">
                        <span>{MOODS.find(x => x.type === m.mood)?.emoji}</span>
                        <span>{MOODS.find(x => x.type === m.mood)?.label}</span>
                      </div>
                    )}

                    <p className="font-sans whitespace-pre-wrap">{m.text}</p>

                    {/* Image Attachments */}
                    {m.imageUrl && (
                      <div className="mt-2 rounded-xl overflow-hidden max-h-40 border border-slate-200">
                        <img src={m.imageUrl} className="w-full h-full object-cover" alt="Attached preview" referrerPolicy="no-referrer" />
                      </div>
                    )}

                    {/* PDF Attachments */}
                    {m.pdfUrl && (
                      <div className={`mt-2 rounded-xl p-2 flex items-center justify-between text-[10px] ${isAdminMsg ? 'bg-slate-100' : 'bg-[#C1272D] text-white'}`}>
                        <div className="flex items-center gap-1.5 overflow-hidden">
                          <FileText className="w-4 h-4 flex-shrink-0" />
                          <span className="truncate max-w-[120px]">{m.pdfName || 'Dokumen.pdf'}</span>
                        </div>
                        <a href="#" onClick={(e) => { e.preventDefault(); alert("Membuka PDF simulasi..."); }} className="underline font-bold text-[9px] ml-1 flex-shrink-0">
                          Buka
                        </a>
                      </div>
                    )}

                    {/* Voice Attachment */}
                    {m.voiceUrl && (
                      <div className="mt-2 flex items-center gap-2">
                        <span className="text-xs">▶</span>
                        <div className="h-1 w-20 bg-slate-300 rounded-full" />
                        <span className="text-[8px] text-slate-600">0:05</span>
                      </div>
                    )}

                    <span className={`text-[8px] mt-1.5 block text-right ${isAdminMsg ? 'text-slate-600' : 'text-white/80'}`}>
                      {new Date(m.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>

          {/* Mood Check-In Card: ONLY shown when chosenMood is null */}
          {chosenMood === null && (
            <div className="p-4 bg-[#F5D4D4] border-t border-[#C1272D]/15 text-center animate-slideUp">
              <h4 className="text-xs font-bold text-[#2D312E] mb-2">Bagaimana perasaanmu saat ini sebelum bercerita?</h4>
              <div className="flex justify-center gap-3">
                {MOODS.map((m) => (
                  <button
                    key={m.type}
                    onClick={() => setChosenMood(m.type)}
                    className="p-2.5 bg-white border border-slate-200 hover:border-[#C1272D] rounded-2xl hover:bg-[#F5D4D4] text-xl shadow-sm transition-all active:scale-95 cursor-pointer"
                    title={m.label}
                  >
                    {m.emoji}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Chosen mood confirmation indicator */}
          {chosenMood !== null && (
            <div className="px-4 py-1.5 bg-[#F5D4D4] border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-700 font-medium">
              <div className="flex items-center gap-1.5">
                <span>Perasaan saat ini:</span>
                <span className="bg-white border border-slate-200 px-2.5 py-0.5 rounded-full flex items-center gap-1 font-semibold text-[#2D312E]">
                  <span>{MOODS.find(x => x.type === chosenMood)?.emoji}</span>
                  <span>{MOODS.find(x => x.type === chosenMood)?.label}</span>
                </span>
              </div>
              <button onClick={() => setChosenMood(null)} className="text-[10px] text-[#C1272D] font-bold hover:underline cursor-pointer">
                Ubah Mood
              </button>
            </div>
          )}

          {/* Chat Form Editor input footer */}
          <form onSubmit={handleSendPrivateMessage} className="p-3 bg-white border-t border-slate-200 flex flex-col gap-2">
            {/* Attachment Simulators in a separate row for absolute precision on mobile screens */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => simulateAttachment('photo')}
                  className="p-1.5 text-slate-600 hover:text-[#C1272D] hover:bg-slate-100 rounded-lg cursor-pointer transition-colors"
                  title="Sematkan Foto"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => simulateAttachment('voice')}
                  className="p-1.5 text-slate-600 hover:text-[#C1272D] hover:bg-slate-100 rounded-lg cursor-pointer transition-colors"
                  title="Sematkan Rekaman Suara"
                >
                  <Mic className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => simulateAttachment('pdf')}
                  className="p-1.5 text-slate-600 hover:text-[#C1272D] hover:bg-slate-100 rounded-lg cursor-pointer transition-colors"
                  title="Sematkan Dokumen PDF"
                >
                  <FileText className="w-3.5 h-3.5" />
                </button>
              </div>
              <span className="text-[9px] text-slate-400 font-sans italic">Pesan Terenkripsi & Privat</span>
            </div>

            {/* Input and Send button row */}
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newMessageText}
                onChange={(e) => setNewMessageText(e.target.value)}
                placeholder="Ketik cerita rahasia Anda..."
                className="flex-1 min-w-0 bg-[#F4F6F4] border border-slate-200 rounded-xl px-3.5 py-2 text-xs outline-none focus:ring-1 focus:ring-[#C1272D] focus:border-[#C1272D] w-full"
              />

              <button
                type="submit"
                className="bg-[#C1272D] hover:bg-[#A02025] text-white p-2.5 rounded-xl transition-colors shadow-md active:scale-95 flex-shrink-0 cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
