/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { db, auth, handleFirestoreError, OperationType } from '../firebase';
import { collection, addDoc, query, orderBy, onSnapshot, doc, updateDoc, getDocs, setDoc } from 'firebase/firestore';
import { ForumPost, ForumComment, MoodType, MOODS, UserProfile } from '../types';
import { Heart, Users, MessageSquare, Image as ImageIcon, Mic, FileText, Send, HelpCircle, CornerDownRight, CheckCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { UserAvatar } from './UserAvatar';

interface ForumTabProps {
  currentUser: UserProfile;
}

export default function ForumTab({ currentUser }: ForumTabProps) {
  const [posts, setPosts] = useState<ForumPost[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // New Post State
  const [selectedMood, setSelectedMood] = useState<MoodType>('sangat_baik');
  const [postText, setPostText] = useState<string>('');
  const [isAnonymous, setIsAnonymous] = useState<boolean>(false);
  const [postSuccess, setPostSuccess] = useState<boolean>(false);

  // Attachment states (Mocks/Simulated)
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [attachedVoice, setAttachedVoice] = useState<string | null>(null);
  const [attachedPdf, setAttachedPdf] = useState<string | null>(null);
  const [attachedPdfName, setAttachedPdfName] = useState<string | null>(null);

  // Comments states
  const [activeCommentPostId, setActiveCommentPostId] = useState<string | null>(null);
  const [commentsMap, setCommentsMap] = useState<{ [postId: string]: ForumComment[] }>({});
  const [newCommentText, setNewCommentText] = useState<string>('');

  // Local overrides for flawless resilience
  const [deletedPostIds, setDeletedPostIds] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem('deletedPostIds');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const [deletedCommentIds, setDeletedCommentIds] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem('deletedCommentIds');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const [localReactions, setLocalReactions] = useState<{ [postId: string]: { supports?: string[], experiences?: string[], supportCount?: number, experienceCount?: number, commentCount?: number } }>(() => {
    try {
      const stored = localStorage.getItem('localReactions');
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  });

  // Default seed posts for rich user experience (fallback/boostrap)
  const defaultPosts: ForumPost[] = [
    {
      id: 'seed-1',
      authorId: 'system-1',
      authorName: 'Rina Kartika, S.Pd.',
      authorPhoto: 'https://api.dicebear.com/7.x/adventurer/svg?seed=rina',
      mood: 'baik',
      moodText: 'Baik',
      text: 'Alhamdulillah proses akreditasi perpustakaan sekolah kita berjalan lancar hari ini. Terima kasih kepada segenap rekan-rekan panitia yang lembur bersama beberapa hari terakhir ini. Semangat terus PGRI!',
      isAnonymous: false,
      supportCount: 8,
      experienceCount: 5,
      commentCount: 2,
      createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
      supports: [],
      experiences: []
    },
    {
      id: 'seed-2',
      authorId: 'system-2',
      authorName: 'Anonim',
      authorPhoto: 'https://api.dicebear.com/7.x/adventurer/svg?seed=anon',
      mood: 'kurang_baik',
      moodText: 'Kurang Baik',
      text: 'Terkadang merasa sangat lelah mempersiapkan administrasi mengajar yang begitu banyak. Semoga lelah ini menjadi lillah. Adakah bapak/ibu yang merasakan hal serupa?',
      isAnonymous: true,
      supportCount: 12,
      experienceCount: 15,
      commentCount: 1,
      createdAt: new Date(Date.now() - 3600000 * 6).toISOString(),
      supports: [],
      experiences: []
    }
  ];

  const defaultComments: { [key: string]: ForumComment[] } = {
    'seed-1': [
      {
        id: 'c-1',
        postId: 'seed-1',
        authorId: 'system-3',
        authorName: 'Heri Prasetyo, M.Pd.',
        authorPhoto: 'https://api.dicebear.com/7.x/adventurer/svg?seed=heri',
        text: 'Alhamdulillah bu! Kerja keras terbayarkan.',
        isAnonymous: false,
        createdAt: new Date(Date.now() - 3600000 * 1.5).toISOString()
      },
      {
        id: 'c-2',
        postId: 'seed-1',
        authorId: 'system-2',
        authorName: 'Budi Santoso',
        authorPhoto: 'https://api.dicebear.com/7.x/adventurer/svg?seed=budi',
        text: 'Mantap bapak/ibu sekalian!',
        isAnonymous: false,
        createdAt: new Date(Date.now() - 3600000 * 1).toISOString()
      }
    ],
    'seed-2': [
      {
        id: 'c-3',
        postId: 'seed-2',
        authorId: 'system-1',
        authorName: 'Sri Wahyuni, S.Pd.',
        authorPhoto: 'https://api.dicebear.com/7.x/adventurer/svg?seed=sri',
        text: 'Sangat merasakannya pak/bu. Mari kita saling menguatkan, jaga kesehatan nggih.',
        isAnonymous: false,
        createdAt: new Date(Date.now() - 3600000 * 4).toISOString()
      }
    ]
  };

  useEffect(() => {
    setLoading(true);
    // Setup Firestore listener for realtime forum posts
    const postsQuery = query(collection(db, 'forum_posts'), orderBy('createdAt', 'desc'));
    
    const unsubscribe = onSnapshot(postsQuery, (snapshot) => {
      const dbPosts: ForumPost[] = [];
      snapshot.forEach((doc) => {
        dbPosts.push({ id: doc.id, ...doc.data() } as ForumPost);
      });

      // Merge defaults if DB is empty to keep UX perfect
      if (dbPosts.length === 0) {
        setPosts(defaultPosts);
        setCommentsMap(defaultComments);
      } else {
        setPosts(dbPosts);
      }
      setLoading(false);
    }, (err) => {
      console.warn("Firestore permissions or index not fully active, falling back to local memory simulation:", err);
      // Fallback
      setPosts(defaultPosts);
      setCommentsMap(defaultComments);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Realtime comments subscription for expanded post
  useEffect(() => {
    if (!activeCommentPostId) return;

    // Check if it's a seed post
    if (activeCommentPostId.startsWith('seed-')) {
      if (!commentsMap[activeCommentPostId]) {
        setCommentsMap(prev => ({
          ...prev,
          [activeCommentPostId]: defaultComments[activeCommentPostId] || []
        }));
      }
      return;
    }

    const commentsQuery = query(
      collection(db, 'forum_posts', activeCommentPostId, 'forum_comments'),
      orderBy('createdAt', 'asc')
    );

    const unsubscribe = onSnapshot(commentsQuery, (snapshot) => {
      const comments: ForumComment[] = [];
      snapshot.forEach((doc) => {
        comments.push({ id: doc.id, ...doc.data() } as ForumComment);
      });
      setCommentsMap(prev => ({
        ...prev,
        [activeCommentPostId]: comments
      }));
    }, (err) => {
      console.warn("Gagal memuat balasan secara realtime:", err);
    });

    return () => unsubscribe();
  }, [activeCommentPostId]);

  // Fetch comments for a post when clicked/expanded
  const loadComments = async (postId: string) => {
    // Left as compatibility wrapper, handled reactively by useEffect above
  };

  // Create Forum Post
  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postText.trim()) return;

    const moodObj = MOODS.find(m => m.type === selectedMood);
    
    const newPostData = {
      authorId: currentUser.uid,
      authorName: isAnonymous ? 'Anonim' : currentUser.name,
      authorPhoto: isAnonymous 
        ? `https://api.dicebear.com/7.x/adventurer/svg?seed=anonim-${Math.random()}`
        : (currentUser.photoUrl || `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(currentUser.name)}`),
      mood: selectedMood,
      moodText: moodObj ? moodObj.label : 'Biasa',
      text: postText,
      isAnonymous,
      imageUrl: attachedImage,
      voiceUrl: attachedVoice,
      pdfUrl: attachedPdf,
      pdfName: attachedPdfName,
      supportCount: 0,
      experienceCount: 0,
      commentCount: 0,
      createdAt: new Date().toISOString(),
      supports: [],
      experiences: []
    };

    try {
      // Create in Firestore
      await addDoc(collection(db, 'forum_posts'), newPostData);
      
      // Success feedback
      setPostSuccess(true);
      setPostText('');
      setAttachedImage(null);
      setAttachedVoice(null);
      setAttachedPdf(null);
      setAttachedPdfName(null);
      
      setTimeout(() => setPostSuccess(false), 3000);
    } catch (err) {
      console.error(err);
      // Memory state backup if Offline/mismatched
      const mockPost: ForumPost = {
        id: `local-post-${Date.now()}`,
        ...newPostData
      };
      setPosts(prev => [mockPost, ...prev]);
      setPostSuccess(true);
      setPostText('');
      setTimeout(() => setPostSuccess(false), 3000);
    }
  };

  // Reactions: Support (❤️ Saya Bersamamu)
  const handleSupport = async (post: ForumPost) => {
    const userId = currentUser.uid;
    const currentSupports = post.supports || [];
    
    let updatedSupports: string[];
    let diff = 0;

    if (currentSupports.includes(userId)) {
      // Remove
      updatedSupports = currentSupports.filter(id => id !== userId);
      diff = -1;
    } else {
      // Add
      updatedSupports = [...currentSupports, userId];
      diff = 1;
    }

    const newCount = Math.max(0, post.supportCount + diff);

    // Save optimistically to local reactions
    const updatedLocalReactions = {
      ...localReactions,
      [post.id]: {
        ...localReactions[post.id],
        supports: updatedSupports,
        supportCount: newCount
      }
    };
    setLocalReactions(updatedLocalReactions);
    localStorage.setItem('localReactions', JSON.stringify(updatedLocalReactions));

    // Also update UI state immediately
    setPosts(prev => prev.map(p => {
      if (p.id === post.id) {
        return { ...p, supportCount: newCount, supports: updatedSupports };
      }
      return p;
    }));

    try {
      if (!post.id.startsWith('seed-')) {
        await updateDoc(doc(db, 'forum_posts', post.id), {
          supportCount: newCount,
          supports: updatedSupports
        });
      }
    } catch (err) {
      console.warn("Gagal menyimpan reaksi ke server, berjalan mode lokal:", err);
    }
  };

  // Reactions: Experience (🤝 Saya Pernah Mengalami)
  const handleExperience = async (post: ForumPost) => {
    const userId = currentUser.uid;
    const currentExperiences = post.experiences || [];
    
    let updatedExperiences: string[];
    let diff = 0;

    if (currentExperiences.includes(userId)) {
      updatedExperiences = currentExperiences.filter(id => id !== userId);
      diff = -1;
    } else {
      updatedExperiences = [...currentExperiences, userId];
      diff = 1;
    }

    const newCount = Math.max(0, post.experienceCount + diff);

    // Save optimistically to local reactions
    const updatedLocalReactions = {
      ...localReactions,
      [post.id]: {
        ...localReactions[post.id],
        experiences: updatedExperiences,
        experienceCount: newCount
      }
    };
    setLocalReactions(updatedLocalReactions);
    localStorage.setItem('localReactions', JSON.stringify(updatedLocalReactions));

    // Also update UI state immediately
    setPosts(prev => prev.map(p => {
      if (p.id === post.id) {
        return { ...p, experienceCount: newCount, experiences: updatedExperiences };
      }
      return p;
    }));

    try {
      if (!post.id.startsWith('seed-')) {
        await updateDoc(doc(db, 'forum_posts', post.id), {
          experienceCount: newCount,
          experiences: updatedExperiences
        });
      }
    } catch (err) {
      console.warn("Gagal menyimpan reaksi ke server, berjalan mode lokal:", err);
    }
  };

  // Submit a comment
  const handleSubmitComment = async (postId: string) => {
    if (!newCommentText.trim()) return;

    const commentData = {
      postId,
      authorId: currentUser.uid,
      authorName: currentUser.name,
      authorPhoto: currentUser.photoUrl || `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(currentUser.name)}`,
      text: newCommentText,
      isAnonymous: false,
      createdAt: new Date().toISOString()
    };

    try {
      if (postId.startsWith('seed-')) {
        // seed comment local handling
        const localComment: ForumComment = {
          id: `local-comment-${Date.now()}`,
          ...commentData
        };
        setCommentsMap(prev => ({
          ...prev,
          [postId]: [...(prev[postId] || []), localComment]
        }));
        
        setPosts(prev => prev.map(p => {
          if (p.id === postId) {
            return { ...p, commentCount: p.commentCount + 1 };
          }
          return p;
        }));

        setNewCommentText('');
        return;
      }

      // Add to Firestore subcollection
      const commentsColl = collection(db, 'forum_posts', postId, 'forum_comments');
      await addDoc(commentsColl, commentData);

      // Increment comment count in parent post
      const parentPost = posts.find(p => p.id === postId);
      if (parentPost) {
        const postRef = doc(db, 'forum_posts', postId);
        await updateDoc(postRef, {
          commentCount: parentPost.commentCount + 1
        });
      }

      // Update local comments map immediately
      setNewCommentText('');
      // Force reload comments from db
      const q = query(collection(db, 'forum_posts', postId, 'forum_comments'), orderBy('createdAt', 'asc'));
      const snapshot = await getDocs(q);
      const comments: ForumComment[] = [];
      snapshot.forEach(doc => {
        comments.push({ id: doc.id, ...doc.data() } as ForumComment);
      });
      setCommentsMap(prev => ({ ...prev, [postId]: comments }));

    } catch (err) {
      console.error(err);
      // Fallback
      const localComment: ForumComment = {
        id: `local-comment-${Date.now()}`,
        ...commentData
      };
      setCommentsMap(prev => ({
        ...prev,
        [postId]: [...(prev[postId] || []), localComment]
      }));
      setNewCommentText('');
    }
  };

  // Simulated Media Attachments
  const simulateAttachment = (type: 'photo' | 'voice' | 'pdf') => {
    if (type === 'photo') {
      const photos = [
        'https://images.unsplash.com/photo-1544717305-2782549b5136?w=600&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1427504494785-3a9ca7044f45?w=600&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?w=600&auto=format&fit=crop&q=80'
      ];
      setAttachedImage(photos[Math.floor(Math.random() * photos.length)]);
    } else if (type === 'voice') {
      setAttachedVoice('simulated-voice-note-url');
    } else if (type === 'pdf') {
      const names = ['Kurikulum_Merdeka_SMPN2.pdf', 'Rencana_Aksi_Pemberdayaan.pdf', 'Laporan_Evaluasi_Kesiswaan.pdf'];
      setAttachedPdf('simulated-pdf-url');
      setAttachedPdfName(names[Math.floor(Math.random() * names.length)]);
    }
  };

  // Merge and filter posts with local overrides for perfect UI consistency
  const mergedPosts = posts
    .filter(post => !deletedPostIds.includes(post.id) && post.isDeleted !== true)
    .map(post => {
      const local = localReactions[post.id];
      if (local) {
        return {
          ...post,
          supports: local.supports !== undefined ? local.supports : post.supports,
          experiences: local.experiences !== undefined ? local.experiences : post.experiences,
          supportCount: local.supportCount !== undefined ? local.supportCount : post.supportCount,
          experienceCount: local.experienceCount !== undefined ? local.experienceCount : post.experienceCount,
          commentCount: local.commentCount !== undefined ? local.commentCount : post.commentCount
        };
      }
      return post;
    });

  const getMoodEmojiInfo = (type: MoodType) => {
    return MOODS.find(m => m.type === type) || MOODS[2];
  };

  return (
    <div id="forum-feed-view" className="space-y-4 pb-20">
      {/* Dynamic Header */}
      <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-[#1B1B1F] font-sans tracking-tight">Forum Warga Sekolah</h2>
          <p className="text-xs text-slate-600 mt-0.5">Saling menyapa, mendengar, dan membersamai.</p>
        </div>
        <div className="bg-[#F5D4D4] text-[#C1272D] px-3 py-1.5 rounded-2xl flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#C1272D] animate-pulse" />
          <span className="text-xs font-semibold">Realtime</span>
        </div>
      </div>

      {/* Kabarmu Hari Ini (Mood Card) + Text Box */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-4">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2 font-sans">Bagaimana kabarmu hari ini?</h3>
          {/* Emojis selector */}
          <div className="grid grid-cols-5 gap-2">
            {MOODS.map((m) => {
              const isSelected = selectedMood === m.type;
              return (
                <button
                  key={m.type}
                  type="button"
                  onClick={() => setSelectedMood(m.type)}
                  className={`p-2 rounded-2xl border transition-all flex flex-col items-center gap-1 cursor-pointer ${
                    isSelected
                      ? 'border-[#C1272D] bg-[#F5D4D4] shadow-sm scale-105'
                      : 'border-slate-200 bg-[#F4F6F4]/50 hover:bg-[#F4F6F4]'
                  }`}
                >
                  <span className="text-xl">{m.emoji}</span>
                  <span className="text-[9px] font-medium text-slate-600 text-center leading-none hidden sm:inline-block">
                    {m.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Text Input */}
        <form onSubmit={handleCreatePost} className="space-y-3 pt-2">
          <div className="bg-[#F4F6F4] rounded-2xl p-3 border border-slate-200 focus-within:ring-sky-500/20 focus-within:ring-[#C1272D20] focus-within:border-[#C1272D] transition-all">
            <textarea
              required
              rows={3}
              value={postText}
              onChange={(e) => setPostText(e.target.value)}
              placeholder="Apa yang ingin Anda bagikan hari ini, Bapak/Ibu Guru?"
              className="w-full bg-transparent border-none text-xs outline-none text-[#2D312E] resize-none placeholder-slate-400"
            />
            
            {/* Displaying attachments if any */}
            {(attachedImage || attachedVoice || attachedPdf) && (
              <div className="mt-3 pt-3 border-t border-slate-200/60 flex flex-wrap gap-2">
                {attachedImage && (
                  <div className="relative rounded-xl overflow-hidden border border-slate-200 w-20 h-20">
                    <img src={attachedImage} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    <button
                      type="button"
                      onClick={() => setAttachedImage(null)}
                      className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-0.5 hover:bg-black"
                    >
                      ×
                    </button>
                  </div>
                )}
                {attachedVoice && (
                  <div className="bg-[#F5D4D4]/60 text-[#C1272D] text-[10px] px-2.5 py-1.5 rounded-xl flex items-center gap-1.5 border border-[#C1272D]/15">
                    <Mic className="w-3.5 h-3.5" />
                    <span>Voice Note Terlampir</span>
                    <button type="button" onClick={() => setAttachedVoice(null)} className="font-bold text-red-500 hover:text-red-700 ml-1">×</button>
                  </div>
                )}
                {attachedPdf && (
                  <div className="bg-blue-50 text-blue-800 text-[10px] px-2.5 py-1.5 rounded-xl flex items-center gap-1.5 border border-blue-100">
                    <FileText className="w-3.5 h-3.5" />
                    <span className="truncate max-w-[120px]">{attachedPdfName}</span>
                    <button type="button" onClick={() => setAttachedPdf(null)} className="font-bold text-red-500 hover:text-red-700 ml-1">×</button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Form Options Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#F4F6F4]/50 p-2.5 rounded-2xl border border-slate-200/50">
            {/* Attachment Simulators */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => simulateAttachment('photo')}
                className="p-2 text-slate-600 hover:text-[#C1272D] hover:bg-[#F5D4D4] rounded-xl transition-colors cursor-pointer"
                title="Sematkan Foto"
              >
                <ImageIcon className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => simulateAttachment('voice')}
                className="p-2 text-slate-600 hover:text-[#C1272D] hover:bg-[#F5D4D4] rounded-xl transition-colors cursor-pointer"
                title="Sematkan Rekaman Suara"
              >
                <Mic className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => simulateAttachment('pdf')}
                className="p-2 text-slate-600 hover:text-[#C1272D] hover:bg-[#F5D4D4] rounded-xl transition-colors cursor-pointer"
                title="Sematkan PDF"
              >
                <FileText className="w-4 h-4" />
              </button>
            </div>

            {/* Anonymity Checkbox */}
            <label className="flex items-center gap-1.5 cursor-pointer text-xs font-semibold text-slate-700 select-none">
              <input
                type="checkbox"
                checked={isAnonymous}
                onChange={(e) => setIsAnonymous(e.target.checked)}
                className="rounded border-slate-300 text-[#C1272D] focus:ring-[#C1272D]"
              />
              <span>Kirim Sebagai Anonim</span>
            </label>

            {/* Send Button */}
            <button
              type="submit"
              className="bg-[#C1272D] hover:bg-[#A02025] text-white font-sans font-bold text-xs py-2.5 px-4 rounded-xl flex items-center gap-1.5 shadow-md shadow-[#C1272D10] transition-colors cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              Kirim Cerita
            </button>
          </div>
        </form>

        <AnimatePresence>
          {postSuccess && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="bg-[#F5D4D4] border border-[#C1272D]/20 p-3 rounded-2xl flex items-center gap-2 text-[#C1272D] text-xs"
            >
              <CheckCircle2 className="w-4 h-4 text-[#C1272D]" />
              <span>Cerita berhasil dibagikan di Forum PGRI!</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Post Feeds List */}
      <div className="space-y-4">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-10 gap-3">
            <span className="w-10 h-10 border-4 border-[#C1272D] border-t-transparent rounded-full animate-spin" />
            <p className="text-xs text-slate-600 font-sans">Memuat cerita...</p>
          </div>
        ) : mergedPosts.length === 0 ? (
          <div className="bg-white rounded-3xl p-10 text-center border border-slate-200">
            <p className="text-xs text-slate-600">Belum ada cerita hari ini. Mulai berbagi pertama kali!</p>
          </div>
        ) : (
          mergedPosts.map((post) => {
            const hasSupported = post.supports?.includes(currentUser.uid);
            const hasExperienced = post.experiences?.includes(currentUser.uid);
            const moodInfo = getMoodEmojiInfo(post.mood);

            return (
              <motion.div
                key={post.id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-4"
              >
                {/* Post Author Info Row */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <UserAvatar
                      name={post.authorName}
                      photoUrl={post.authorPhoto}
                      isAnonymous={post.isAnonymous}
                      size="lg"
                    />
                    <div>
                      <h4 className="font-sans font-bold text-xs text-[#1B1B1F]">
                        {post.authorName}
                      </h4>
                      <p className="text-[10px] text-slate-600 mt-0.5">
                        {new Date(post.createdAt).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </p>
                    </div>
                  </div>

                  {/* Mood Stamp tag */}
                  <div className={`px-2.5 py-1 rounded-full ${moodInfo.bg} ${moodInfo.text} text-[10px] font-bold flex items-center gap-1`}>
                    <span>{moodInfo.emoji}</span>
                    <span>{moodInfo.label}</span>
                  </div>
                </div>

                {/* Post Text Body */}
                <p className="text-xs text-[#2D312E] leading-relaxed font-sans whitespace-pre-wrap">
                  {post.text}
                </p>

                {/* Display attachments */}
                {post.imageUrl && (
                  <div className="rounded-2xl overflow-hidden border border-slate-200 max-h-60 bg-[#F4F6F4]">
                    <img src={post.imageUrl} className="w-full h-full object-cover" alt="Lampiran" referrerPolicy="no-referrer" />
                  </div>
                )}

                {post.voiceUrl && (
                  <div className="bg-[#F5D4D4]/50 rounded-2xl p-3 border border-[#C1272D]/15 flex items-center gap-3">
                    <button className="bg-[#C1272D] text-white rounded-full p-2 hover:bg-[#A02025] transition-colors cursor-pointer">
                      ▶
                    </button>
                    <div className="flex-1">
                      <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                        <div className="w-1/3 h-full bg-[#C1272D] rounded-full" />
                      </div>
                      <span className="text-[9px] text-slate-600 mt-1 block">Voice Note - 0:14</span>
                    </div>
                  </div>
                )}

                {post.pdfUrl && (
                  <div className="bg-[#F4F6F4] rounded-2xl p-3 border border-slate-200/50 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="bg-red-50 text-red-700 p-2 rounded-xl">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="text-xs font-semibold text-[#2D312E] block truncate max-w-[180px]">{post.pdfName || 'Dokumen.pdf'}</span>
                        <span className="text-[9px] text-slate-600">PDF Document</span>
                      </div>
                    </div>
                    <a
                      href="#"
                      onClick={(e) => { e.preventDefault(); alert("Dokumen diunduh secara simulasi."); }}
                      className="text-[10px] font-bold text-[#C1272D] hover:underline"
                    >
                      Buka PDF
                    </a>
                  </div>
                )}

                {/* Divider */}
                <div className="border-t border-slate-200 pt-3 flex items-center justify-between text-slate-600">
                  <div className="flex items-center gap-1 sm:gap-3">
                    {/* ❤️ Saya Bersamamu */}
                    <button
                      type="button"
                      onClick={() => handleSupport(post)}
                      className={`flex items-center gap-1 py-1.5 px-3 rounded-xl hover:bg-red-50 transition-colors text-[11px] font-semibold ${
                        hasSupported ? 'text-red-600 bg-red-50/50' : 'text-slate-600'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${hasSupported ? 'fill-red-600' : ''}`} />
                      <span>{post.supportCount || 0} Bersamamu</span>
                    </button>

                    {/* 🤝 Saya Pernah Mengalami */}
                    <button
                      type="button"
                      onClick={() => handleExperience(post)}
                      className={`flex items-center gap-1 py-1.5 px-3 rounded-xl hover:bg-blue-50 transition-colors text-[11px] font-semibold ${
                        hasExperienced ? 'text-blue-600 bg-blue-50/50' : 'text-slate-600'
                      }`}
                    >
                      <Users className="w-4 h-4" />
                      <span>{post.experienceCount || 0} Mengalami</span>
                    </button>
                  </div>

                  {/* 💬 Komentar toggler */}
                  <button
                    type="button"
                    onClick={() => {
                      if (activeCommentPostId === post.id) {
                        setActiveCommentPostId(null);
                      } else {
                        setActiveCommentPostId(post.id);
                        loadComments(post.id);
                      }
                    }}
                    className={`flex items-center gap-1 py-1.5 px-3 rounded-xl hover:bg-[#F4F6F4] transition-colors text-[11px] font-semibold cursor-pointer ${
                      activeCommentPostId === post.id ? 'text-[#C1272D] bg-[#F5D4D4]/50' : 'text-slate-600'
                    }`}
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span>{post.commentCount || 0} Balasan</span>
                  </button>
                </div>

                {/* Expandable Comments Area */}
                {activeCommentPostId === post.id && (
                  <div className="pt-3 border-t border-slate-50 space-y-3">
                    <h5 className="text-[10px] font-bold uppercase text-slate-600 tracking-wider">Komentar Warga:</h5>
                    
                    {/* Add comment Form */}
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={newCommentText}
                        onChange={(e) => setNewCommentText(e.target.value)}
                        placeholder="Tulis balasan Anda..."
                        className="flex-1 bg-[#F4F6F4] border border-slate-200 rounded-xl px-3 py-2 text-xs outline-none focus:ring-1 focus:ring-[#C1272D]"
                      />
                      <button
                        onClick={() => handleSubmitComment(post.id)}
                        className="bg-[#C1272D] text-white p-2 rounded-xl hover:bg-[#A02025] transition-colors cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Comments List */}
                    <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                      {!commentsMap[post.id] ? (
                        <div className="text-center py-2 text-[10px] text-slate-600">Memuat balasan...</div>
                      ) : commentsMap[post.id].filter((comment) => !deletedCommentIds.includes(comment.id) && comment.isDeleted !== true).length === 0 ? (
                        <div className="text-center py-2 text-[10px] text-slate-600">Belum ada balasan. Jadilah yang pertama!</div>
                      ) : (
                        commentsMap[post.id]
                          .filter((comment) => !deletedCommentIds.includes(comment.id) && comment.isDeleted !== true)
                          .map((comment) => (
                          <div key={comment.id} className="bg-[#F4F6F4]/80 p-2.5 rounded-2xl flex items-start gap-2 border border-slate-200">
                            <UserAvatar
                              name={comment.authorName}
                              photoUrl={comment.authorPhoto}
                              isAnonymous={comment.isAnonymous}
                              size="sm"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-[10px] text-[#2D312E] block truncate">{comment.authorName}</span>
                                <span className="text-[8px] text-slate-600">
                                  {new Date(comment.createdAt).toLocaleDateString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-700 mt-0.5">{comment.text}</p>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </motion.div>
            );
          })
        )}
      </div>
    </div>
  );
}
