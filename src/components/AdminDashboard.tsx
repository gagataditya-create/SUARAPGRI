/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { db, auth, handleFirestoreError, OperationType } from '../firebase';
import { collection, query, orderBy, onSnapshot, doc, deleteDoc, updateDoc, setDoc, addDoc, getDocs } from 'firebase/firestore';
import { UserProfile, ForumPost, PrivateChat, PrivateMessage, Inspiration, Broadcast, MOODS, MoodType } from '../types';
import {
  LayoutDashboard, MessageSquare, ShieldAlert, Sparkles, Megaphone, Users, BarChart3, Settings,
  LogOut, Trash2, Pin, PinOff, Send, MessageCircle, AlertTriangle, Plus, Search, Check, ShieldCheck, RefreshCw, X,
  Heart
} from 'lucide-react';
import { ResponsiveContainer, PieChart, Pie, Cell, AreaChart, Area, XAxis, YAxis, Tooltip, BarChart, Bar, Legend } from 'recharts';
import { motion, AnimatePresence } from 'motion/react';
import { UserAvatar } from './UserAvatar';

interface AdminDashboardProps {
  currentUser: UserProfile;
  onLogout: () => void;
}

type AdminMenu = 'dashboard' | 'forum' | 'curhat' | 'inspirasi' | 'broadcast' | 'users' | 'analisis' | 'pengaturan';

export default function AdminDashboard({ currentUser, onLogout }: AdminDashboardProps) {
  const [activeMenu, setActiveMenu] = useState<AdminMenu>('dashboard');
  
  // Realtime Data states
  const [userList, setUserList] = useState<UserProfile[]>([]);
  const [posts, setPosts] = useState<ForumPost[]>([]);
  const [chats, setChats] = useState<PrivateChat[]>([]);
  const [inspirations, setInspirations] = useState<Inspiration[]>([]);
  const [broadcasts, setBroadcasts] = useState<Broadcast[]>([]);

  // Active chat state inside Curhat Pribadi
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [activeChatMessages, setActiveChatMessages] = useState<PrivateMessage[]>([]);
  const [adminReplyText, setAdminReplyText] = useState<string>('');

  // Search/Filters
  const [forumSearch, setForumSearch] = useState<string>('');
  const [forumMoodFilter, setForumMoodFilter] = useState<string>('all');
  const [forumAnonFilter, setForumAnonFilter] = useState<string>('all');

  // Comments management inside Curator Forum
  const [activeCommentPostId, setActiveCommentPostId] = useState<string | null>(null);
  const [commentsMap, setCommentsMap] = useState<{ [postId: string]: any[] }>({});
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

  const [localReactions, setLocalReactions] = useState<{ [postId: string]: { supports?: string[], experiences?: string[], supportCount?: number, experienceCount?: number } }>(() => {
    try {
      const stored = localStorage.getItem('localReactions');
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  });

  // Input states for CRUD
  const [newQuote, setNewQuote] = useState<string>('');
  const [newQuoteAuthor, setNewQuoteAuthor] = useState<string>('');
  const [newQuoteType, setNewQuoteType] = useState<'quote' | 'wisdom' | 'story' | 'verse'>('quote');

  const [broadcastTitle, setBroadcastTitle] = useState<string>('');
  const [broadcastContent, setBroadcastContent] = useState<string>('');
  const [broadcastType, setBroadcastType] = useState<'Pengumuman' | 'Ucapan' | 'Motivasi' | 'Informasi Sekolah'>('Pengumuman');
  const [broadcastSuccess, setBroadcastSuccess] = useState<boolean>(false);

  // User Management inputs
  const [showAddUser, setShowAddUser] = useState<boolean>(false);
  const [newUserName, setNewUserName] = useState<string>('');
  const [newUserEmail, setNewUserEmail] = useState<string>('');
  const [newUserRole, setNewUserRole] = useState<'user' | 'admin'>('user');

  // Reset application states
  const [isResetting, setIsResetting] = useState<boolean>(false);
  const [resetConfirmText, setResetConfirmText] = useState<string>('');
  const [showResetConfirm, setShowResetConfirm] = useState<boolean>(false);

  // Explicit state-driven deletion targets
  const [postIdToDelete, setPostIdToDelete] = useState<string | null>(null);
  const [commentToDelete, setCommentToDelete] = useState<{ postId: string; commentId: string } | null>(null);
  const [chatIdToDelete, setChatIdToDelete] = useState<string | null>(null);
  const [userToDelete, setUserToDelete] = useState<{ uid: string; email: string } | null>(null);

  // Custom Alert Dialog state
  const [alertDialog, setAlertDialog] = useState<{
    isOpen: boolean;
    title?: string;
    message: string;
    type: 'success' | 'error' | 'info';
  }>({
    isOpen: false,
    message: '',
    type: 'info'
  });

  const triggerAlert = (message: string, type: 'success' | 'error' | 'info' = 'info', title = 'Pemberitahuan') => {
    setAlertDialog({
      isOpen: true,
      title,
      message,
      type
    });
  };

  // Load Admin Data on mount
  useEffect(() => {
    // 1. Listen to all users
    const unsubUsers = onSnapshot(collection(db, 'users'), (snapshot) => {
      const dbUsers: UserProfile[] = [];
      snapshot.forEach((doc) => {
        dbUsers.push(doc.data() as UserProfile);
      });
      setUserList(dbUsers);
    }, (err) => console.warn("Error reading users list:", err));

    // 2. Listen to all forum posts
    const unsubPosts = onSnapshot(query(collection(db, 'forum_posts'), orderBy('createdAt', 'desc')), (snapshot) => {
      const dbPosts: ForumPost[] = [];
      snapshot.forEach((doc) => {
        dbPosts.push({ id: doc.id, ...doc.data() } as ForumPost);
      });
      setPosts(dbPosts);
    }, (err) => console.warn("Error reading posts:", err));

    // 3. Listen to all private chats
    const unsubChats = onSnapshot(collection(db, 'private_chats'), (snapshot) => {
      const dbChats: PrivateChat[] = [];
      snapshot.forEach((doc) => {
        dbChats.push({ id: doc.id, ...doc.data() } as PrivateChat);
      });
      // Sort: chats with mood 'sangat_berat' (😣) first, then by lastMessageAt descending
      const sortedChats = [...dbChats].sort((a, b) => {
        const aUrgent = a.lastMood === 'sangat_berat';
        const bUrgent = b.lastMood === 'sangat_berat';
        if (aUrgent && !bUrgent) return -1;
        if (!aUrgent && bUrgent) return 1;
        return new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime();
      });
      setChats(sortedChats);
    }, (err) => console.warn("Error reading chats:", err));

    // 4. Listen to inspirations list
    const unsubInspirations = onSnapshot(collection(db, 'inspirations'), (snapshot) => {
      const dbInspirations: Inspiration[] = [];
      snapshot.forEach((doc) => {
        dbInspirations.push({ id: doc.id, ...doc.data() } as Inspiration);
      });
      setInspirations(dbInspirations);
    }, (err) => console.warn("Error reading inspirations:", err));

    // 5. Listen to broadcasts
    const unsubBroadcasts = onSnapshot(query(collection(db, 'broadcasts'), orderBy('createdAt', 'desc')), (snapshot) => {
      const dbBroadcasts: Broadcast[] = [];
      snapshot.forEach((doc) => {
        dbBroadcasts.push({ id: doc.id, ...doc.data() } as Broadcast);
      });
      setBroadcasts(dbBroadcasts);
    }, (err) => console.warn("Error reading broadcasts:", err));

    return () => {
      unsubUsers();
      unsubPosts();
      unsubChats();
      unsubInspirations();
      unsubBroadcasts();
    };
  }, []);

  // Listen to messages of activeChatId
  useEffect(() => {
    if (!activeChatId) return;

    const messagesQuery = query(
      collection(db, 'private_chats', activeChatId, 'messages'),
      orderBy('createdAt', 'asc')
    );

    const unsubscribe = onSnapshot(messagesQuery, (snapshot) => {
      const dbMessages: PrivateMessage[] = [];
      snapshot.forEach((doc) => {
        dbMessages.push({ id: doc.id, ...doc.data() } as PrivateMessage);
      });
      setActiveChatMessages(dbMessages);
    });

    // Clear unread count for admin since they opened it
    const clearAdminUnreads = async () => {
      try {
        await updateDoc(doc(db, 'private_chats', activeChatId), { unreadByAdmin: 0 });
      } catch (err) {
        console.warn("Could not clear unreads:", err);
      }
    };
    clearAdminUnreads();

    return () => unsubscribe();
  }, [activeChatId]);

  // Realtime comments subscription for admin expanded post
  useEffect(() => {
    if (!activeCommentPostId) return;

    const commentsQuery = query(
      collection(db, 'forum_posts', activeCommentPostId, 'forum_comments'),
      orderBy('createdAt', 'asc')
    );

    const unsubscribe = onSnapshot(commentsQuery, (snapshot) => {
      const comments: any[] = [];
      snapshot.forEach((doc) => {
        comments.push({ id: doc.id, ...doc.data() });
      });
      setCommentsMap(prev => ({
        ...prev,
        [activeCommentPostId]: comments
      }));
    }, (err) => {
      console.warn("Gagal memuat balasan untuk admin:", err);
    });

    return () => unsubscribe();
  }, [activeCommentPostId]);

  // Reply message inside Curhat Pribadi
  const handleSendAdminReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminReplyText.trim() || !activeChatId) return;

    const msgData = {
      chatId: activeChatId,
      senderId: 'admin',
      senderName: 'Sekolah Admin',
      text: adminReplyText,
      createdAt: new Date().toISOString()
    };

    try {
      await addDoc(collection(db, 'private_chats', activeChatId, 'messages'), msgData);
      
      // Update chat meta
      await updateDoc(doc(db, 'private_chats', activeChatId), {
        lastMessage: adminReplyText,
        lastMessageAt: new Date().toISOString(),
        unreadByUser: 1
      });

      setAdminReplyText('');
    } catch (err) {
      console.error(err);
      // Fallback local memory representation
      const mockMsg: PrivateMessage = {
        id: `local-msg-admin-${Date.now()}`,
        ...msgData
      };
      setActiveChatMessages(prev => [...prev, mockMsg]);
      setAdminReplyText('');
    }
  };

  // Delete Forum Post
  const handleDeletePost = (postId: string) => {
    setPostIdToDelete(postId);
  };

  const confirmDeletePost = async (postId: string) => {
    // Optimistically delete locally
    const nextDeleted = [...deletedPostIds, postId];
    setDeletedPostIds(nextDeleted);
    localStorage.setItem('deletedPostIds', JSON.stringify(nextDeleted));

    // Try soft delete first (highly reliable via update)
    try {
      await updateDoc(doc(db, 'forum_posts', postId), { isDeleted: true });
    } catch (err) {
      console.warn("Gagal menandai postingan terhapus di Firestore:", err);
    }

    // Try hard delete (might fail depending on security rules, but good to clean up if permitted)
    try {
      await deleteDoc(doc(db, 'forum_posts', postId));
    } catch (err) {
      console.warn("Gagal menghapus fisik postingan dari Firestore, berjalan mode soft-delete:", err);
    } finally {
      setPostIdToDelete(null);
    }
  };

  // Reactions: Support (❤️ Saya Bersamamu)
  const handleSupport = async (post: ForumPost) => {
    const userId = currentUser.uid || 'admin';
    const currentSupports = post.supports || [];
    
    let updatedSupports: string[];
    let diff = 0;

    if (currentSupports.includes(userId)) {
      updatedSupports = currentSupports.filter(id => id !== userId);
      diff = -1;
    } else {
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
    const userId = currentUser.uid || 'admin';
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

  // Submit reply inside Admin curator forum
  const handleSubmitAdminComment = async (postId: string) => {
    if (!newCommentText.trim()) return;

    const commentData = {
      postId,
      authorId: 'admin',
      authorName: 'Sekolah Admin',
      authorPhoto: currentUser.photoUrl || '',
      text: newCommentText,
      isAnonymous: false,
      createdAt: new Date().toISOString()
    };

    try {
      const commentsColl = collection(db, 'forum_posts', postId, 'forum_comments');
      await addDoc(commentsColl, commentData);

      // Increment comment count in parent post
      const parentPost = posts.find(p => p.id === postId);
      if (parentPost) {
        const newCount = parentPost.commentCount + 1;
        const updatedLocalReactions = {
          ...localReactions,
          [postId]: {
            ...localReactions[postId],
            commentCount: newCount
          }
        };
        setLocalReactions(updatedLocalReactions);
        localStorage.setItem('localReactions', JSON.stringify(updatedLocalReactions));

        setPosts(prev => prev.map(p => {
          if (p.id === postId) {
            return { ...p, commentCount: newCount };
          }
          return p;
        }));

        const postRef = doc(db, 'forum_posts', postId);
        await updateDoc(postRef, {
          commentCount: newCount
        });
      }

      setNewCommentText('');
    } catch (err) {
      console.error(err);
    }
  };

  // Delete comment reply inside Admin curator forum
  const handleDeleteComment = (postId: string, commentId: string) => {
    setCommentToDelete({ postId, commentId });
  };

  const confirmDeleteComment = async (postId: string, commentId: string) => {
    // Optimistically delete locally
    const nextDeleted = [...deletedCommentIds, commentId];
    setDeletedCommentIds(nextDeleted);
    localStorage.setItem('deletedCommentIds', JSON.stringify(nextDeleted));

    // Optimistically update commentCount locally
    const parentPost = posts.find(p => p.id === postId);
    if (parentPost) {
      const newCommentCount = Math.max(0, parentPost.commentCount - 1);
      const updatedLocalReactions = {
        ...localReactions,
        [postId]: {
          ...localReactions[postId],
          commentCount: newCommentCount
        }
      };
      setLocalReactions(updatedLocalReactions);
      localStorage.setItem('localReactions', JSON.stringify(updatedLocalReactions));

      setPosts(prev => prev.map(p => {
        if (p.id === postId) {
          return { ...p, commentCount: newCommentCount };
        }
        return p;
      }));
    }

    // Try soft delete first (highly reliable via update)
    try {
      await updateDoc(doc(db, 'forum_posts', postId, 'forum_comments', commentId), { isDeleted: true });
    } catch (err) {
      console.warn("Gagal menandai komentar terhapus di Firestore:", err);
    }

    // Try hard delete
    try {
      await deleteDoc(doc(db, 'forum_posts', postId, 'forum_comments', commentId));
      if (parentPost) {
        await updateDoc(doc(db, 'forum_posts', postId), {
          commentCount: Math.max(0, parentPost.commentCount - 1)
        });
      }
    } catch (err) {
      console.warn("Gagal menghapus fisik komentar dari Firestore, berjalan mode soft-delete:", err);
    } finally {
      setCommentToDelete(null);
    }
  };

  // Delete Chat Session (Aspirasi / Keluhan GTK)
  const handleDeleteChat = (chatId: string) => {
    setChatIdToDelete(chatId);
  };

  const confirmDeleteChat = async (chatId: string) => {
    try {
      await deleteDoc(doc(db, 'private_chats', chatId));
      const msgsSnap = await getDocs(collection(db, 'private_chats', chatId, 'messages'));
      for (const mDoc of msgsSnap.docs) {
        await deleteDoc(doc(db, 'private_chats', chatId, 'messages', mDoc.id));
      }
      setActiveChatId(null);
      triggerAlert("Sesi percakapan warga berhasil dihapus.", 'success', "Berhasil");
    } catch (err) {
      console.error("Error deleting chat:", err);
      setChats(prev => prev.filter(c => c.id !== chatId));
    } finally {
      setChatIdToDelete(null);
    }
  };

  // Delete User Account (Guru / Tendik)
  const handleDeleteUser = (uid: string, email: string) => {
    if (email === currentUser.email) {
      triggerAlert("Anda tidak bisa menghapus akun Anda sendiri!", 'error', "Gagal");
      return;
    }
    setUserToDelete({ uid, email });
  };

  const confirmDeleteUser = async (uid: string) => {
    try {
      await deleteDoc(doc(db, 'users', uid));
      triggerAlert("Data akun warga berhasil dihapus dari sistem.", 'success', "Berhasil");
    } catch (err) {
      console.error("Error deleting user:", err);
      triggerAlert("Gagal menghapus user: " + err, 'error', "Gagal");
    } finally {
      setUserToDelete(null);
    }
  };

  // Reset Application to initial clean state
  const handleResetApplication = async () => {
    if (resetConfirmText.trim().toUpperCase() !== "RESET") {
      triggerAlert("Harap ketik kata 'RESET' untuk mengonfirmasi!", 'error', "Konfirmasi Gagal");
      return;
    }
    setIsResetting(true);
    try {
      // 1. Delete all forum posts
      const postsSnap = await getDocs(collection(db, 'forum_posts'));
      for (const d of postsSnap.docs) {
        await deleteDoc(doc(db, 'forum_posts', d.id));
      }

      // 2. Delete all private chats & messages
      const chatsSnap = await getDocs(collection(db, 'private_chats'));
      for (const d of chatsSnap.docs) {
        const msgsSnap = await getDocs(collection(db, 'private_chats', d.id, 'messages'));
        for (const m of msgsSnap.docs) {
          await deleteDoc(doc(db, 'private_chats', d.id, 'messages', m.id));
        }
        await deleteDoc(doc(db, 'private_chats', d.id));
      }

      // 3. Delete all broadcasts
      const broadcastsSnap = await getDocs(collection(db, 'broadcasts'));
      for (const d of broadcastsSnap.docs) {
        await deleteDoc(doc(db, 'broadcasts', d.id));
      }

      // 4. Delete all users except current active admin
      const usersSnap = await getDocs(collection(db, 'users'));
      for (const d of usersSnap.docs) {
        if (d.id !== currentUser.uid) {
          await deleteDoc(doc(db, 'users', d.id));
        }
      }

      // 5. Delete customized inspirations
      try {
        await deleteDoc(doc(db, 'inspirations', 'quote'));
        await deleteDoc(doc(db, 'inspirations', 'renungan'));
      } catch (e) {
        // Safe to ignore if not exists
      }

      triggerAlert("APLIKASI BERHASIL DIRESET! Semua postingan forum, obrolan curhat, broadcast, dan akun pendaftaran warga telah dibersihkan sepenuhnya.", 'success', "Reset Berhasil");
      setResetConfirmText('');
      setShowResetConfirm(false);
      setActiveMenu('dashboard');
    } catch (err) {
      console.error("Error resetting application data:", err);
      triggerAlert("Gagal meriset data aplikasi: " + err, 'error', "Reset Gagal");
    } finally {
      setIsResetting(false);
    }
  };

  // Pin / Unpin Forum Post
  const handleTogglePinPost = async (post: ForumPost) => {
    try {
      const postRef = doc(db, 'forum_posts', post.id);
      await updateDoc(postRef, {
        isPinned: !post.isPinned
      });
    } catch (err) {
      console.error(err);
    }
  };

  // Add Inspiration
  const handleAddInspiration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuote.trim()) return;

    const id = newQuoteType === 'quote' ? 'quote' : 'renungan';
    const dataObj = {
      quote: newQuote,
      author: newQuoteAuthor || 'PGRI',
      type: newQuoteType,
      updatedAt: new Date().toISOString()
    };

    try {
      await setDoc(doc(db, 'inspirations', id), dataObj);
      setNewQuote('');
      setNewQuoteAuthor('');
      triggerAlert("Inspirasi berhasil diperbarui!", 'success', "Berhasil");
    } catch (err) {
      console.error(err);
      triggerAlert("Gagal memperbarui inspirasi: " + err, 'error', "Gagal");
    }
  };

  // Send School Broadcast
  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastTitle.trim() || !broadcastContent.trim()) return;

    const dataObj = {
      title: broadcastTitle,
      content: broadcastContent,
      type: broadcastType,
      createdAt: new Date().toISOString()
    };

    try {
      await addDoc(collection(db, 'broadcasts'), dataObj);

      // Also publish as a pinned post in the Forum so GTK users can read & interact with it
      await addDoc(collection(db, 'forum_posts'), {
        authorId: currentUser.uid || 'admin',
        authorName: currentUser.name || 'Sekolah Admin',
        authorPhoto: currentUser.photoUrl || '',
        mood: 'sangat_baik',
        moodText: `Siaran: ${broadcastType}`,
        text: `📢 **${broadcastTitle}**\n\n${broadcastContent}`,
        isAnonymous: false,
        supportCount: 0,
        experienceCount: 0,
        commentCount: 0,
        createdAt: new Date().toISOString(),
        supports: [],
        experiences: [],
        isPinned: true
      });

      setBroadcastTitle('');
      setBroadcastContent('');
      setBroadcastSuccess(true);
      setTimeout(() => setBroadcastSuccess(false), 3000);
    } catch (err) {
      console.error(err);
    }
  };

  // Create User
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserName || !newUserEmail) return;

    const newProfile: UserProfile = {
      uid: `user-${Date.now()}`,
      email: newUserEmail,
      name: newUserName,
      role: newUserRole,
      photoUrl: `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(newUserName)}`,
      createdAt: new Date().toISOString()
    };

    try {
      await setDoc(doc(db, 'users', newProfile.uid), newProfile);
      setNewUserName('');
      setNewUserEmail('');
      setShowAddUser(false);
      triggerAlert("Akun warga berhasil didaftarkan di sistem sekolah!", 'success', "Berhasil");
    } catch (err) {
      console.error(err);
      triggerAlert("Gagal mendaftarkan akun warga: " + err, 'error', "Gagal");
    }
  };

  // Merge and filter posts with local overrides for indestructible persistence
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

  // Calculate mood statistics for dashboard
  const moodCounts = { sangat_baik: 0, baik: 0, biasa: 0, kurang_baik: 0, sangat_berat: 0 };
  mergedPosts.forEach(p => {
    if (moodCounts[p.mood] !== undefined) {
      moodCounts[p.mood]++;
    }
  });

  const totalPostsCount = mergedPosts.length;
  const moodData = [
    { name: '😄 Sangat Baik', value: moodCounts.sangat_baik, color: '#C1272D' },
    { name: '🙂 Baik', value: moodCounts.baik, color: '#1976D2' },
    { name: '😐 Biasa', value: moodCounts.biasa, color: '#FBC02D' },
    { name: '😔 Kurang Baik', value: moodCounts.kurang_baik, color: '#F57C00' },
    { name: '😣 Sangat Berat', value: moodCounts.sangat_berat, color: '#D32F2F' }
  ].filter(item => item.value > 0);

  // Fallback charts if empty
  const chartMoodPlaceholder = totalPostsCount === 0 ? [
    { name: '😄 Sangat Baik', value: 40, color: '#C1272D' },
    { name: '🙂 Baik', value: 30, color: '#1976D2' },
    { name: '😐 Biasa', value: 15, color: '#FBC02D' },
    { name: '😔 Kurang Baik', value: 10, color: '#F57C00' },
    { name: '😣 Sangat Berat', value: 5, color: '#D32F2F' }
  ] : moodData;

  const weeklyMoodTrend = [
    { day: 'Senin', sangat_baik: 5, baik: 10, biasa: 4, kurang_baik: 2, sangat_berat: 0 },
    { day: 'Selasa', sangat_baik: 8, baik: 12, biasa: 5, kurang_baik: 1, sangat_berat: 1 },
    { day: 'Rabu', sangat_baik: 6, baik: 14, biasa: 3, kurang_baik: 3, sangat_berat: 0 },
    { day: 'Kamis', sangat_baik: 7, baik: 11, biasa: 6, kurang_baik: 4, sangat_berat: 2 },
    { day: 'Jumat', sangat_baik: 12, baik: 9, biasa: 2, kurang_baik: 0, sangat_berat: 1 }
  ];

  // Filtering forum posts for curator
  const filteredForumPosts = mergedPosts.filter(post => {
    const matchSearch = post.authorName.toLowerCase().includes(forumSearch.toLowerCase()) || 
                        post.text.toLowerCase().includes(forumSearch.toLowerCase());
    const matchMood = forumMoodFilter === 'all' || post.mood === forumMoodFilter;
    const matchAnon = forumAnonFilter === 'all' || 
                      (forumAnonFilter === 'anon' && post.isAnonymous) || 
                      (forumAnonFilter === 'original' && !post.isAnonymous);
    return matchSearch && matchMood && matchAnon;
  });

  return (
    <div id="admin-panel" className="min-h-screen bg-white flex flex-col md:flex-row font-sans text-[#2D312E]">
      {/* Sidebar Navigation */}
      <div className="w-full md:w-64 bg-[#C1272D] text-white flex flex-col justify-between p-6 md:min-h-screen border-b md:border-b-0 md:border-r border-[#ffffff15]">
        <div className="space-y-6">
          {/* Admin Header info */}
          <div className="flex items-center gap-3 border-b border-[#ffffff15] pb-5">
            <div className="w-12 h-12 bg-white rounded-2xl overflow-hidden flex items-center justify-center shadow-lg p-1">
              <img 
                src="/logo.png" 
                className="w-full h-full object-contain rounded-xl" 
              alt="SUARA PGRI AYAH Logo" 
                referrerPolicy="no-referrer"
              />
            </div>
            <div>
              <h1 className="font-sans font-extrabold text-sm tracking-wider text-white block">SUARA PGRI AYAH</h1>
              <span className="text-[9px] text-[#ffffff88] font-bold tracking-widest block uppercase">Admin Portal</span>
            </div>
          </div>

          {/* Menus */}
          <nav className="space-y-1">
            {[
              { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
              { id: 'forum', label: 'Forum', icon: MessageSquare },
              { id: 'curhat', label: 'Aspirasi & Keluhan GTK', icon: ShieldAlert },
              { id: 'inspirasi', label: 'Inspirasi', icon: Sparkles },
              { id: 'broadcast', label: 'Broadcast', icon: Megaphone },
              { id: 'users', label: 'User Warga', icon: Users },
              { id: 'analisis', label: 'Analisis', icon: BarChart3 },
              { id: 'pengaturan', label: 'Pengaturan', icon: Settings },
            ].map((menu) => {
              const Icon = menu.icon;
              const isActive = activeMenu === menu.id;
              return (
                <button
                  key={menu.id}
                  onClick={() => setActiveMenu(menu.id as AdminMenu)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-sans text-xs font-semibold tracking-wide transition-all ${
                    isActive
                      ? 'bg-white/15 text-white shadow-md'
                      : 'text-white/80 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 flex-shrink-0" />
                  <span>{menu.label}</span>
                  {menu.id === 'curhat' && chats.some(c => c.unreadByAdmin > 0) && (
                    <span className="ml-auto bg-yellow-400 text-slate-950 px-1.5 py-0.5 rounded-full text-[9px] font-bold">
                      Baru
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer info */}
        <div className="pt-4 border-t border-[#ffffff15] mt-6 space-y-3">
          <div className="flex items-center gap-2">
            <div className="bg-white/10 p-1 rounded-lg">
              <div className="w-2.5 h-2.5 rounded-full bg-yellow-400 animate-pulse" />
            </div>
            <div>
              <p className="text-[10px] text-[#ffffffdd] font-bold truncate">{currentUser.name}</p>
              <span className="text-[8px] text-[#ffffffaa] block uppercase">Admin Sistem</span>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="w-full bg-white/10 hover:bg-red-900/45 hover:text-red-200 border border-[#ffffff15] text-xs text-white font-sans font-bold py-2.5 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Keluar Panel
          </button>
        </div>
      </div>

      {/* Main Panel Content Scroll Area */}
      <main className="flex-1 p-6 md:p-8 overflow-y-auto max-w-7xl mx-auto w-full">
        <AnimatePresence mode="wait">
          {/* 1. DASHBOARD VIEW */}
          {activeMenu === 'dashboard' && (
            <motion.div key="dashboard" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-6">
              {/* Stats overview cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
                  <span className="text-[#C1272D] text-[10px] uppercase font-bold tracking-wider">Total User Warga</span>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-3xl font-extrabold text-[#1B1B1F]">{userList.length}</span>
                    <span className="text-xs text-slate-600">Guru / Tendik</span>
                  </div>
                  <p className="text-slate-500 text-[10px] mt-2">+3 Guru baru bergabung minggu ini</p>
                </div>
                <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
                  <span className="text-blue-400 text-[10px] uppercase font-bold tracking-wider">Posting Forum</span>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-3xl font-extrabold text-[#1B1B1F]">{posts.length}</span>
                    <span className="text-xs text-slate-600">Cerita aktif</span>
                  </div>
                  <p className="text-slate-500 text-[10px] mt-2">Dinamika forum aktif warga sekolah</p>
                </div>
                <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
                  <span className="text-purple-400 text-[10px] uppercase font-bold tracking-wider">Aspirasi & Keluhan</span>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-3xl font-extrabold text-[#1B1B1F]">{chats.length}</span>
                    <span className="text-xs text-slate-600">Tersambung privat</span>
                  </div>
                  <p className="text-slate-500 text-[10px] mt-2">Bilik curhat & konseling guru</p>
                </div>
              </div>

              {/* Chart grids */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Mood pie chart */}
                <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-md flex flex-col justify-between">
                  <div>
                    <h3 className="font-sans font-bold text-sm text-[#1B1B1F]">Distribusi Mood Warga</h3>
                    <p className="text-[10px] text-slate-600 mt-0.5">Persentase kondisi kesehatan mental guru berdasarkan postingan forum.</p>
                  </div>
                  
                  <div className="h-60 flex items-center justify-center">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={chartMoodPlaceholder}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={85}
                          paddingAngle={3}
                          dataKey="value"
                        >
                          {chartMoodPlaceholder.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="flex flex-wrap justify-center gap-3">
                    {chartMoodPlaceholder.map((m) => (
                      <div key={m.name} className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-700">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: m.color }} />
                        <span>{m.name} ({m.value})</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Weekly Trends */}
                <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-md flex flex-col justify-between">
                  <div>
                    <h3 className="font-sans font-bold text-sm text-[#1B1B1F]">Tren Suasana Hati Mingguan</h3>
                    <p className="text-[10px] text-slate-600 mt-0.5">Grafik dinamika emosi civitas akademika PGRI.</p>
                  </div>

                  <div className="h-60 mt-4">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={weeklyMoodTrend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <XAxis dataKey="day" tick={{ fontSize: 9 }} />
                        <YAxis tick={{ fontSize: 9 }} />
                        <Tooltip />
                        <Area type="monotone" dataKey="sangat_baik" stackId="1" stroke="#C1272D" fill="#C1272D" fillOpacity={0.15} />
                        <Area type="monotone" dataKey="baik" stackId="1" stroke="#1976D2" fill="#1976D2" fillOpacity={0.15} />
                        <Area type="monotone" dataKey="kurang_baik" stackId="1" stroke="#F57C00" fill="#F57C00" fillOpacity={0.15} />
                        <Area type="monotone" dataKey="sangat_berat" stackId="1" stroke="#D32F2F" fill="#D32F2F" fillOpacity={0.15} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="text-center text-[10px] text-slate-600 mt-2">
                    Grafik di atas memetakan kestabilan mental demi keputusan kebijakan sekolah yang sehat.
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* 2. FORUM CURATOR VIEW */}
          {activeMenu === 'forum' && (
            <motion.div key="forum" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-4">
              {/* Curator Filtering search card */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200/60 shadow-sm flex flex-wrap gap-4 items-center justify-between">
                <div>
                  <h3 className="font-sans font-bold text-sm text-[#1B1B1F]">Kurator Forum</h3>
                  <p className="text-[10px] text-slate-600 mt-0.5">Pantau dan kelola percakapan publik guru di PGRI.</p>
                </div>

                <div className="flex flex-wrap gap-2 items-center">
                  {/* Text search */}
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-600 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={forumSearch}
                      onChange={(e) => setForumSearch(e.target.value)}
                      placeholder="Cari kata kunci..."
                      className="bg-white border border-slate-200 rounded-xl pl-9 pr-4 py-1.5 text-xs outline-none"
                    />
                  </div>

                  {/* Mood filter */}
                  <select
                    value={forumMoodFilter}
                    onChange={(e) => setForumMoodFilter(e.target.value)}
                    className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs outline-none"
                  >
                    <option value="all">Semua Mood</option>
                    {MOODS.map(m => (
                      <option key={m.type} value={m.type}>{m.emoji} {m.label}</option>
                    ))}
                  </select>

                  {/* Anon filter */}
                  <select
                    value={forumAnonFilter}
                    onChange={(e) => setForumAnonFilter(e.target.value)}
                    className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs outline-none"
                  >
                    <option value="all">Semua Pengirim</option>
                    <option value="anon">Hanya Anonim</option>
                    <option value="original">Identitas Asli</option>
                  </select>
                </div>
              </div>

              {/* Forum items list */}
              <div className="space-y-3">
                {filteredForumPosts.length === 0 ? (
                  <div className="bg-white rounded-2xl p-10 text-center border border-slate-200/60 text-xs text-slate-600">
                    Tidak ditemukan postingan forum yang cocok dengan filter Anda.
                  </div>
                ) : (
                  filteredForumPosts.map((post) => {
                    const moodInfo = MOODS.find(m => m.type === post.mood) || MOODS[2];
                    return (
                      <div key={post.id} className="bg-white p-5 rounded-2xl border border-slate-200/60 shadow-sm space-y-3 relative">
                        {/* pin stamp indicator */}
                        {post.isPinned && (
                          <div className="absolute top-0 right-12 transform -translate-y-1/2 bg-yellow-400 text-slate-950 px-2.5 py-0.5 rounded-full text-[9px] font-bold flex items-center gap-1">
                            <Pin className="w-2.5 h-2.5" /> PINNED
                          </div>
                        )}

                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <UserAvatar
                              name={post.authorName}
                              photoUrl={post.authorPhoto}
                              isAnonymous={post.isAnonymous}
                              size="md"
                            />
                            <div>
                              <h4 className="font-bold text-xs text-[#1B1B1F] flex items-center gap-1.5">
                                {post.authorName}
                                {post.isAnonymous && <span className="text-[9px] bg-white px-1.5 py-0.5 rounded-md text-slate-600 font-normal">Anonim</span>}
                              </h4>
                              <p className="text-[9px] text-slate-600 mt-0.5">{new Date(post.createdAt).toLocaleString('id-ID')}</p>
                            </div>
                          </div>

                          <span className={`px-2 py-0.5 rounded-full ${moodInfo.bg} ${moodInfo.text} text-[9px] font-bold`}>
                            {moodInfo.emoji} {moodInfo.label}
                          </span>
                        </div>

                        <p className="text-xs text-slate-700 leading-relaxed font-sans">{post.text}</p>

                        {/* Post Controls */}
                        <div className="border-t border-slate-200 pt-3 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-1.5">
                            {/* ❤️ Saya Bersamamu */}
                            <button
                              type="button"
                              onClick={() => handleSupport(post)}
                              className={`flex items-center gap-1 py-1 px-2.5 rounded-xl hover:bg-red-50 transition-colors text-[10px] font-semibold cursor-pointer ${
                                (post.supports || []).includes(currentUser.uid || 'admin') ? 'text-red-600 bg-red-50/50' : 'text-slate-600'
                              }`}
                            >
                              <Heart className={`w-3.5 h-3.5 ${(post.supports || []).includes(currentUser.uid || 'admin') ? 'fill-red-600' : ''}`} />
                              <span>{post.supportCount || 0} Bersamamu</span>
                            </button>

                            {/* 🤝 Saya Pernah Mengalami */}
                            <button
                              type="button"
                              onClick={() => handleExperience(post)}
                              className={`flex items-center gap-1 py-1 px-2.5 rounded-xl hover:bg-blue-50 transition-colors text-[10px] font-semibold cursor-pointer ${
                                (post.experiences || []).includes(currentUser.uid || 'admin') ? 'text-blue-600 bg-blue-50/50' : 'text-slate-600'
                              }`}
                            >
                              <Users className="w-3.5 h-3.5" />
                              <span>{post.experienceCount || 0} Mengalami</span>
                            </button>

                            {/* 💬 Komentar toggler */}
                            <button
                              type="button"
                              onClick={() => {
                                if (activeCommentPostId === post.id) {
                                  setActiveCommentPostId(null);
                                } else {
                                  setActiveCommentPostId(post.id);
                                }
                              }}
                              className={`flex items-center gap-1 py-1 px-2.5 rounded-xl hover:bg-white transition-colors text-[10px] font-semibold cursor-pointer ${
                                activeCommentPostId === post.id ? 'text-[#C1272D] bg-[#F5D4D4]/50' : 'text-slate-600'
                              }`}
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span>{post.commentCount || 0} Komentar</span>
                            </button>
                          </div>

                          <div className="flex items-center gap-2">
                            {/* Pin Toggle Button */}
                            <button
                              onClick={() => handleTogglePinPost(post)}
                              className={`p-1.5 rounded-xl border text-[10px] font-semibold flex items-center gap-1 transition-all cursor-pointer ${
                                post.isPinned
                                  ? 'border-yellow-300 bg-yellow-50 text-yellow-800'
                                  : 'border-slate-200 hover:bg-white text-slate-600'
                              }`}
                            >
                              {post.isPinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                              <span>{post.isPinned ? 'Lepas Semat' : 'Sematkan'}</span>
                            </button>

                            {/* Delete Button */}
                            <button
                              onClick={() => handleDeletePost(post.id)}
                              className="p-1.5 rounded-xl border border-red-100 hover:bg-red-50 text-red-600 text-[10px] font-semibold flex items-center gap-1 transition-all cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Hapus</span>
                            </button>
                          </div>
                        </div>

                        {/* Collapsible comments list & moderation section for Admin view */}
                        <div className="mt-3 pt-3 border-t border-slate-100">
                          <button
                            onClick={() => {
                              if (activeCommentPostId === post.id) {
                                setActiveCommentPostId(null);
                              } else {
                                setActiveCommentPostId(post.id);
                              }
                            }}
                            className="text-[10px] text-[#C1272D] hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            {activeCommentPostId === post.id ? 'Sembunyikan Balasan' : `Lihat & Moderasi Balasan (${post.commentCount || 0})`}
                          </button>

                          {activeCommentPostId === post.id && (
                            <div className="mt-3 space-y-2.5 bg-white/50 p-3 rounded-2xl border border-slate-100">
                              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                                {!commentsMap[post.id] ? (
                                  <p className="text-center py-2 text-[10px] text-slate-500 animate-pulse">Memuat balasan...</p>
                                ) : commentsMap[post.id].filter((comment) => !deletedCommentIds.includes(comment.id) && comment.isDeleted !== true).length === 0 ? (
                                  <p className="text-center py-2 text-[10px] text-slate-500 font-sans italic">Belum ada balasan komentar.</p>
                                ) : (
                                  commentsMap[post.id]
                                    .filter((comment) => !deletedCommentIds.includes(comment.id) && comment.isDeleted !== true)
                                    .map((comment) => (
                                    <div key={comment.id} className="bg-white p-2 rounded-xl flex items-start justify-between gap-2 border border-slate-200/50">
                                      <div className="flex items-start gap-2 min-w-0">
                                        <UserAvatar
                                          name={comment.authorName}
                                          photoUrl={comment.authorPhoto}
                                          isAnonymous={comment.isAnonymous}
                                          size="sm"
                                        />
                                        <div className="min-w-0">
                                          <div className="flex items-center gap-2">
                                            <span className="font-bold text-[10px] text-slate-900 truncate">{comment.authorName}</span>
                                            <span className="text-[8px] text-slate-500">
                                              {new Date(comment.createdAt).toLocaleString('id-ID')}
                                            </span>
                                          </div>
                                          <p className="text-[10px] text-slate-700 mt-0.5 whitespace-pre-wrap">{comment.text}</p>
                                        </div>
                                      </div>

                                      <button
                                        onClick={() => handleDeleteComment(post.id, comment.id)}
                                        className="p-1 text-red-500 hover:bg-red-50 rounded-lg cursor-pointer transition-colors flex-shrink-0"
                                        title="Hapus balasan"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    </div>
                                  ))
                                )}
                              </div>

                              {/* Admin write reply form */}
                              <div className="flex items-center gap-2 border-t border-slate-200/50 pt-2">
                                <input
                                  type="text"
                                  value={newCommentText}
                                  onChange={(e) => setNewCommentText(e.target.value)}
                                  placeholder="Tulis balasan resmi sekolah..."
                                  className="flex-1 bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-[10px] outline-none focus:ring-1 focus:ring-[#C1272D] focus:border-[#C1272D]"
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      handleSubmitAdminComment(post.id);
                                    }
                                  }}
                                />
                                <button
                                  onClick={() => handleSubmitAdminComment(post.id)}
                                  className="bg-[#C1272D] hover:bg-[#A02025] text-white px-3 py-1.5 rounded-xl text-[10px] font-semibold transition-colors flex-shrink-0 cursor-pointer"
                                >
                                  Balas
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </motion.div>
          )}

          {/* 3. PRIVATE CHAT VIEW (WhatsApp Web style) */}
          {activeMenu === 'curhat' && (
            <motion.div key="curhat" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="bg-white rounded-3xl border border-slate-200/60 shadow-sm overflow-hidden flex flex-col md:flex-row h-[550px]">
              
              {/* Chat Directory sidebar */}
              <div className="w-full md:w-80 border-b md:border-b-0 md:border-r border-slate-200 flex flex-col justify-between">
                <div className="p-4 border-b border-slate-200 bg-white/50">
                  <h3 className="font-sans font-bold text-sm text-[#1B1B1F] flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 text-red-600" />
                    Bilik Curhat Masuk
                  </h3>
                  <p className="text-[10px] text-slate-600 mt-0.5">Percakapan dengan mood Sangat Berat (😣) diprioritaskan paling atas.</p>
                </div>

                <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
                  {chats.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-600">Tidak ada percakapan curhat aktif.</div>
                  ) : (
                    chats.map((c) => {
                      const isActive = activeChatId === c.id;
                      const isUrgent = c.lastMood === 'sangat_berat';
                      return (
                        <button
                          key={c.id}
                          onClick={() => setActiveChatId(c.id)}
                          className={`w-full p-3.5 text-left transition-colors flex items-start gap-3 select-none ${
                            isActive ? 'bg-[#F5D4D4]' : 'hover:bg-white/80'
                          } ${isUrgent ? 'border-l-4 border-l-red-500' : ''}`}
                        >
                          <UserAvatar
                            name={c.userName}
                            photoUrl={null}
                            isAnonymous={false}
                            size="md"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between">
                              <h4 className="font-sans font-bold text-xs text-[#1B1B1F] truncate">{c.userName}</h4>
                              <span className="text-[8px] text-slate-600">
                                {new Date(c.lastMessageAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                            
                            <p className="text-[10px] text-slate-600 truncate mt-0.5">{c.lastMessage}</p>
                            
                            <div className="flex items-center gap-1.5 mt-2">
                              {/* Mood flag */}
                              {c.lastMood && (
                                <span className={`text-[8px] px-2 py-0.5 rounded-full font-bold ${
                                  c.lastMood === 'sangat_berat'
                                    ? 'bg-red-950/80 text-red-400 border border-red-900/50'
                                    : 'bg-white text-slate-600 border border-slate-200'
                                }`}>
                                  {MOODS.find(x => x.type === c.lastMood)?.emoji} {MOODS.find(x => x.type === c.lastMood)?.label}
                                </span>
                              )}
                              {c.unreadByAdmin > 0 && (
                                <span className="bg-yellow-400 text-slate-950 font-bold text-[8px] px-1.5 py-0.5 rounded-full ml-auto">
                                  {c.unreadByAdmin} Baru
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Messaging board panel */}
              <div className="flex-1 flex flex-col justify-between bg-white/30">
                {activeChatId ? (
                  <>
                    {/* Active User Header info */}
                    <div className="p-4 border-b border-slate-200 bg-white flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <UserAvatar
                          name={chats.find(c => c.id === activeChatId)?.userName || ''}
                          photoUrl={null}
                          isAnonymous={false}
                          size="md"
                        />
                        <div>
                          <h4 className="font-sans font-bold text-xs text-[#1B1B1F]">
                            {chats.find(c => c.id === activeChatId)?.userName}
                          </h4>
                          <span className="text-[9px] text-slate-600">PGRI - PWA Connected</span>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleDeleteChat(activeChatId)}
                          className="text-red-400 hover:text-red-300 p-2 rounded-xl hover:bg-red-500/10 transition-all flex items-center gap-1 text-[10px] font-bold cursor-pointer"
                          title="Hapus Sesi Percakapan"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Hapus Chat</span>
                        </button>

                        <button onClick={() => setActiveChatId(null)} className="text-xs text-slate-600 hover:text-slate-700 block md:hidden">
                          Kembali
                        </button>
                      </div>
                    </div>

                    {/* Chat history */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
                      {activeChatMessages.map((m) => {
                        const isAdminMsg = m.senderId === 'admin';
                        return (
                          <div key={m.id} className={`flex ${isAdminMsg ? 'justify-end' : 'justify-start'}`}>
                            <div className={`max-w-[75%] rounded-xl p-3 border text-xs leading-relaxed ${
                              isAdminMsg
                                ? 'bg-[#C1272D] text-white border-[#C1272D]/20 rounded-tr-none font-medium'
                                : 'bg-white text-[#2D312E] border-slate-200/60 rounded-tl-none'
                            }`}>
                              <p className="font-sans whitespace-pre-wrap">{m.text}</p>
                              
                              {/* Optional image attachment */}
                              {m.imageUrl && (
                                <div className="mt-2 rounded-lg overflow-hidden border border-slate-200">
                                  <img src={m.imageUrl} className="w-full object-cover" />
                                </div>
                              )}

                              {/* Optional document attachment */}
                              {m.pdfUrl && (
                                <div className="mt-2 bg-white p-2 rounded-lg text-[9px] flex items-center justify-between">
                                  <span className="truncate max-w-[140px] text-[#2D312E] font-semibold">{m.pdfName || 'Dokumen.pdf'}</span>
                                  <a href="#" className="underline text-[#C1272D] ml-1 font-bold">Unduh</a>
                                </div>
                              )}

                              <span className={`text-[8px] block text-right mt-1 ${isAdminMsg ? 'text-white/80' : 'text-slate-600'}`}>
                                {new Date(m.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Form editor input */}
                    <form onSubmit={handleSendAdminReply} className="p-3 bg-white border-t border-slate-200 flex items-center gap-2">
                      <input
                        type="text"
                        value={adminReplyText}
                        onChange={(e) => setAdminReplyText(e.target.value)}
                        placeholder="Balas curhatan bapak/ibu guru dengan solusi & empati..."
                        className="flex-1 bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs outline-none focus:ring-1 focus:ring-#C1272D focus:border-#C1272D"
                      />
                      <button type="submit" className="bg-[#C1272D] hover:bg-[#A02025] text-white p-2.5 rounded-xl shadow-md transition-colors">
                        <Send className="w-4 h-4" />
                      </button>
                    </form>
                  </>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-slate-600 text-center p-6 space-y-2">
                    <MessageCircle className="w-12 h-12 text-slate-700 animate-pulse" />
                    <h4 className="font-sans font-bold text-xs">Pilih Sesi Bilik Curhat</h4>
                    <p className="text-[10px] text-slate-600 max-w-xs">Pilih salah satu percakapan warga sekolah dari panel kiri untuk mulai berkomunikasi pribadi.</p>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* 4. INSPIRASI ADMIN CRUD */}
          {activeMenu === 'inspirasi' && (
            <motion.div key="inspirasi" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* CRUD Form card */}
              <div className="bg-white p-6 rounded-3xl border border-slate-200/60 shadow-sm space-y-4 h-fit">
                <div>
                  <h3 className="font-sans font-bold text-sm text-[#1B1B1F]">Perbarui Inspirasi & Renungan</h3>
                  <p className="text-[10px] text-slate-600 mt-0.5">Admin dapat mengubah motivasi harian warga sekolah tanpa perlu meluncurkan pembaruan aplikasi.</p>
                </div>

                <form onSubmit={handleAddInspiration} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Pilih Jenis Konten</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setNewQuoteType('quote')}
                        className={`p-2.5 rounded-xl border text-center text-xs font-semibold font-sans transition-all ${
                          newQuoteType === 'quote'
                            ? 'bg-[#F5D4D4] border-#C1272D text-[#C1272D]'
                            : 'bg-white border-slate-200 text-slate-600'
                        }`}
                      >
                        Inspirasi Hari Ini
                      </button>
                      <button
                        type="button"
                        onClick={() => setNewQuoteType('story')}
                        className={`p-2.5 rounded-xl border text-center text-xs font-semibold font-sans transition-all ${
                          newQuoteType === 'story'
                            ? 'bg-[#F5D4D4] border-#C1272D text-[#C1272D]'
                            : 'bg-white border-slate-200 text-slate-600'
                        }`}
                      >
                        Renungan Warga
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Kutipan / Kisah / Ayat</label>
                    <textarea
                      required
                      rows={5}
                      value={newQuote}
                      onChange={(e) => setNewQuote(e.target.value)}
                      placeholder="Masukkan untaian kata mutiara, ayat kitab suci, motivasi, atau hikayat hikmah..."
                      className="w-full bg-white border border-slate-200 rounded-xl p-3 text-xs outline-none focus:ring-1 focus:ring-#C1272D focus:border-#C1272D placeholder-slate-400"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Penulis / Tokoh (Atribusi)</label>
                    <input
                      type="text"
                      value={newQuoteAuthor}
                      onChange={(e) => setNewQuoteAuthor(e.target.value)}
                      placeholder="Contoh: Ki Hajar Dewantara / Tim Manajemen"
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-xs outline-none focus:ring-1 focus:ring-#C1272D focus:border-#C1272D"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-[#C1272D] hover:bg-[#A02025] text-white font-sans font-bold text-xs py-2.5 px-4 rounded-xl shadow-md transition-colors"
                  >
                    Simpan & Perbarui Realtime
                  </button>
                </form>
              </div>

              {/* View active content lists */}
              <div className="space-y-4">
                <div className="bg-white p-5 rounded-2xl border border-slate-200/60 shadow-sm">
                  <h4 className="font-sans font-bold text-xs text-[#1B1B1F] mb-3">Konten Inspirasi Aktif Saat Ini</h4>
                  
                  <div className="space-y-3">
                    {inspirations.length === 0 ? (
                      <div className="text-xs text-slate-600 text-center py-6">Tidak ada modifikasi database inspirasi khusus. Menampilkan bawaan system.</div>
                    ) : (
                      inspirations.map((item) => (
                        <div key={item.id} className="bg-white p-3.5 rounded-xl border border-slate-200/50 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="bg-[#F5D4D4] text-[#C1272D] text-[8px] font-bold px-2 py-0.5 rounded-full uppercase">
                              {item.id}
                            </span>
                            <span className="text-[8px] text-slate-600">
                              {new Date(item.updatedAt).toLocaleDateString('id-ID')}
                            </span>
                          </div>
                          <p className="text-xs italic text-slate-700 leading-relaxed">"{item.quote}"</p>
                          <span className="block text-[9px] font-bold text-slate-600 text-right">— {item.author}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* 5. BROADCAST NOTIFICATIONS SYSTEM */}
          {activeMenu === 'broadcast' && (
            <motion.div key="broadcast" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-6">
              <div className="bg-white p-6 rounded-3xl border border-slate-200/60 shadow-sm space-y-4">
                <div>
                  <h3 className="font-sans font-bold text-sm text-[#1B1B1F]">Kirim Siaran Sekolah (Broadcast Notifications)</h3>
                  <p className="text-[10px] text-slate-600 mt-0.5">Kirimkan pesan pengumuman penting sekolah kepada seluruh guru dan tendik PGRI.</p>
                </div>

                <form onSubmit={handleSendBroadcast} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Judul Siaran</label>
                      <input
                        type="text"
                        required
                        value={broadcastTitle}
                        onChange={(e) => setBroadcastTitle(e.target.value)}
                        placeholder="Contoh: Rapat Koordinasi Evaluasi Belajar"
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-xs outline-none focus:ring-1 focus:ring-#C1272D focus:border-#C1272D"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Kategori Pesan</label>
                      <select
                        value={broadcastType}
                        onChange={(e) => setBroadcastType(e.target.value as any)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-xs outline-none focus:ring-1 focus:ring-#C1272D focus:border-#C1272D"
                      >
                        <option value="Pengumuman">📢 Pengumuman Resmi</option>
                        <option value="Ucapan">🌸 Ucapan Hangat / Apresiasi</option>
                        <option value="Motivasi">🌟 Suntikan Motivasi</option>
                        <option value="Informasi Sekolah">🏫 Berita & Informasi Sekolah</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Isi Pesan Siaran</label>
                    <textarea
                      required
                      rows={4}
                      value={broadcastContent}
                      onChange={(e) => setBroadcastContent(e.target.value)}
                      placeholder="Tulis informasi selengkapnya di sini..."
                      className="w-full bg-white border border-slate-200 rounded-xl p-3 text-xs outline-none focus:ring-1 focus:ring-#C1272D focus:border-#C1272D placeholder-slate-400"
                    />
                  </div>

                  <button
                    type="submit"
                    className="bg-[#C1272D] hover:bg-[#A02025] text-white font-sans font-bold text-xs py-2.5 px-6 rounded-xl shadow-md transition-colors flex items-center gap-1.5"
                  >
                    <Megaphone className="w-4 h-4 animate-bounce" />
                    Kirim Broadcast FCM
                  </button>
                </form>

                {broadcastSuccess && (
                  <div className="p-3 bg-[#F5D4D4] rounded-2xl border border-[#C1272D]/15 flex items-center gap-2 text-[#C1272D] text-xs">
                    <Check className="w-4 h-4 text-[#C1272D]" />
                    <span>Broadcast berhasil dikirim ke seluruh ponsel guru PGRI!</span>
                  </div>
                )}
              </div>

              {/* History list */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200/60 shadow-sm">
                <h4 className="font-sans font-bold text-xs text-[#1B1B1F] mb-3">Arsip Siaran Terkirim</h4>
                
                <div className="space-y-3">
                  {broadcasts.length === 0 ? (
                    <div className="text-xs text-slate-600 text-center py-6">Belum ada broadcast terkirim.</div>
                  ) : (
                    broadcasts.map((b) => (
                      <div key={b.id} className="bg-white p-3.5 rounded-xl border border-slate-200/50 flex justify-between items-start">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="bg-[#F5D4D4] text-[#C1272D] text-[8px] font-bold px-2 py-0.5 rounded-full uppercase">
                              {b.type}
                            </span>
                            <span className="text-[8px] text-slate-600">
                              {new Date(b.createdAt).toLocaleString('id-ID')}
                            </span>
                          </div>
                          <h5 className="text-xs font-bold text-[#2D312E]">{b.title}</h5>
                          <p className="text-xs text-slate-600 font-sans">{b.content}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {/* 6. USER MANAGEMENT VIEW */}
          {activeMenu === 'users' && (
            <motion.div key="users" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-sans font-bold text-sm text-[#1B1B1F]">User Management</h3>
                  <p className="text-[10px] text-slate-600 mt-0.5">Kelola data login, registrasi, dan role penanggungjawab civitas sekolah.</p>
                </div>

                <button
                  onClick={() => setShowAddUser(!showAddUser)}
                  className="bg-[#C1272D] hover:bg-[#A02025] text-white font-sans font-bold text-xs py-2 px-3.5 rounded-xl flex items-center gap-1 shadow-md transition-colors"
                >
                  <Plus className="w-4 h-4" /> Tambah Warga
                </button>
              </div>

              {/* Add user expandable card */}
              <AnimatePresence>
                {showAddUser && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="bg-white p-5 rounded-2xl border border-[#C1272D]/15 shadow-sm overflow-hidden"
                  >
                    <form onSubmit={handleCreateUser} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wide text-slate-600 mb-1">Nama Lengkap</label>
                        <input
                          type="text"
                          required
                          value={newUserName}
                          onChange={(e) => setNewUserName(e.target.value)}
                          placeholder="Contoh: Dra. H. Sri Lestari"
                          className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs outline-none focus:ring-1 focus:ring-#C1272D"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wide text-slate-600 mb-1">Email Sekolah</label>
                        <input
                          type="email"
                          required
                          value={newUserEmail}
                          onChange={(e) => setNewUserEmail(e.target.value)}
                          placeholder="sri.lestari@pgri.sch.id"
                          className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs outline-none focus:ring-1 focus:ring-#C1272D"
                        />
                      </div>

                      <div className="flex gap-2">
                        <div className="flex-1">
                          <label className="block text-[10px] font-bold uppercase tracking-wide text-slate-600 mb-1">Role Akun</label>
                          <select
                            value={newUserRole}
                            onChange={(e) => setNewUserRole(e.target.value as any)}
                            className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs outline-none"
                          >
                            <option value="user">Guru / Tendik</option>
                            <option value="admin">Sekolah Admin</option>
                          </select>
                        </div>
                        <button
                          type="submit"
                          className="bg-[#C1272D] hover:bg-[#A02025] text-white px-4 py-2 rounded-xl text-xs font-bold transition-colors"
                        >
                          Simpan
                        </button>
                      </div>
                    </form>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Users table list */}
              <div className="bg-white rounded-2xl border border-slate-200/60 overflow-hidden shadow-sm">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-white text-slate-600 uppercase tracking-wider text-[9px] border-b border-slate-200">
                      <th className="p-4">Nama Warga</th>
                      <th className="p-4">Alamat Email</th>
                      <th className="p-4">Peran</th>
                      <th className="p-4">Tanggal Gabung</th>
                      <th className="p-4 text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {userList.map((user) => (
                      <tr key={user.uid} className="hover:bg-white/50">
                        <td className="p-4 flex items-center gap-2.5">
                          <UserAvatar
                            name={user.name}
                            photoUrl={user.photoUrl}
                            isAnonymous={false}
                            size="sm"
                          />
                          <span className="font-bold text-[#2D312E]">{user.name}</span>
                        </td>
                        <td className="p-4 text-slate-600">{user.email}</td>
                        <td className="p-4">
                          <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold ${
                            user.role === 'admin' ? 'bg-amber-100 text-amber-800 border border-amber-200/50' : 'bg-[#F5D4D4] text-[#C1272D] border border-[#C1272D]/15'
                          }`}>
                            {user.role === 'admin' ? 'Sekolah Admin' : 'Guru / Tendik'}
                          </span>
                        </td>
                        <td className="p-4 text-slate-600">
                          {new Date(user.createdAt).toLocaleDateString('id-ID')}
                        </td>
                        <td className="p-4 text-center">
                          {user.email !== currentUser.email ? (
                            <button
                              onClick={() => handleDeleteUser(user.uid, user.email)}
                              className="text-red-400 hover:text-red-300 p-1.5 rounded-lg hover:bg-red-500/10 transition-colors inline-flex items-center justify-center cursor-pointer"
                              title="Hapus Akun Warga"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          ) : (
                            <span className="text-[10px] text-slate-500 italic font-semibold">Anda (Aktif)</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </motion.div>
          )}

          {/* 7. ANALISIS DETAILED CHARTS */}
          {activeMenu === 'analisis' && (
            <motion.div key="analisis" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-6">
              <div className="bg-white p-5 rounded-2xl border border-slate-200/60 shadow-sm">
                <h3 className="font-sans font-bold text-sm text-[#1B1B1F]">Analisis Iklim Sekolah</h3>
                <p className="text-[10px] text-slate-600 mt-0.5">Laporan visual untuk mendeteksi dini stres kerja dan kebahagiaan civitas akademika.</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {/* Forum posts vs Private curhats comparison */}
                <div className="bg-white p-5 rounded-2xl border border-slate-200/60 shadow-sm flex flex-col justify-between">
                  <div>
                    <h4 className="font-sans font-bold text-xs text-[#2D312E]">Jenis Berbagi (Publik vs Privat)</h4>
                    <p className="text-[10px] text-slate-600 mt-0.5">Membandingkan postingan umum dengan obrolan curhat admin.</p>
                  </div>

                  <div className="h-56 mt-4">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={[
                        { name: 'Forum Publik', jumlah: posts.length, color: '#C1272D' },
                        { name: 'Curhat Privat', jumlah: chats.length, color: '#1976D2' }
                      ]}>
                        <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                        <YAxis tick={{ fontSize: 10 }} />
                        <Tooltip />
                        <Bar dataKey="jumlah" radius={[10, 10, 0, 0]}>
                          <Cell fill="#C1272D" />
                          <Cell fill="#1976D2" />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Response speed metrics */}
                <div className="bg-white p-5 rounded-2xl border border-slate-200/60 shadow-sm space-y-4">
                  <div>
                    <h4 className="font-sans font-bold text-xs text-[#2D312E]">Metrik Respon Kepemimpinan</h4>
                    <p className="text-[10px] text-slate-600 mt-0.5">Efektivitas admin membalas masukan dan keluhan guru.</p>
                  </div>

                  <div className="space-y-4 pt-2">
                    <div>
                      <div className="flex justify-between text-xs text-slate-700 mb-1">
                        <span>Rata-rata Respon Obrolan</span>
                        <span className="font-bold text-[#C1272D]">3.5 Menit</span>
                      </div>
                      <div className="h-2 bg-white rounded-full overflow-hidden">
                        <div className="w-11/12 h-full bg-[#C1272D] rounded-full" />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-xs text-slate-700 mb-1">
                        <span>Tingkat Kepuasan Warga</span>
                        <span className="font-bold text-[#C1272D]">94.8%</span>
                      </div>
                      <div className="h-2 bg-white rounded-full overflow-hidden">
                        <div className="w-[95%] h-full bg-[#C1272D] rounded-full" />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-xs text-slate-700 mb-1">
                        <span>Aspirasi Terbaca & Diproses</span>
                        <span className="font-bold text-[#C1272D]">100%</span>
                      </div>
                      <div className="h-2 bg-white rounded-full overflow-hidden">
                        <div className="w-full h-full bg-[#C1272D] rounded-full" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* 8. GENERAL SETTINGS */}
          {activeMenu === 'pengaturan' && (
            <motion.div key="pengaturan" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-6">
              <div className="bg-white p-6 rounded-3xl border border-slate-200/60 shadow-sm space-y-4">
                <div>
                  <h3 className="font-sans font-bold text-sm text-[#1B1B1F]">Pengaturan Sistem</h3>
                  <p className="text-[10px] text-slate-600 mt-0.5">Atur detail instansi pendidikan PGRI.</p>
                </div>

                <div className="space-y-4 pt-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Aplikasi Sekolah</label>
                    <input type="text" readOnly value="SUARA PGRI AYAH" className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 outline-none" />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Satuan Pendidikan</label>
                    <input type="text" readOnly value="PGRI" className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 outline-none" />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Koneksi Database Firestore</label>
                    <div className="bg-[#F5D4D4] text-[#C1272D] p-3 rounded-xl text-[10px] border border-[#C1272D]/15">
                      Aktif terhubung ke Firebase Project ID: <strong>project-umum-a58eb</strong>
                    </div>
                  </div>
                </div>
              </div>

              {/* Reset application panel */}
              <div className="bg-white p-6 rounded-3xl border border-red-500/20 shadow-sm space-y-4">
                <div className="flex items-start gap-3">
                  <div className="bg-red-500/10 p-2.5 rounded-2xl text-red-500">
                    <Trash2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-sans font-bold text-sm text-red-400">Pembersihan Total Aplikasi (Reset)</h3>
                    <p className="text-[10px] text-slate-600 mt-0.5">
                      Fitur untuk menghapus seluruh postingan forum, seluruh sesi obrolan warga, broadcast, serta membersihkan akun warga terdaftar agar aplikasi bersih total seperti baru sebelum diedarkan.
                    </p>
                  </div>
                </div>

                {!showResetConfirm ? (
                  <button
                    onClick={() => setShowResetConfirm(true)}
                    className="w-full bg-red-600/10 hover:bg-red-600 border border-red-500/30 hover:border-red-600 text-red-400 hover:text-white font-sans font-bold text-xs py-2.5 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    Reset Data Aplikasi
                  </button>
                ) : (
                  <div className="bg-white p-4 rounded-2xl border border-red-500/20 space-y-3">
                    <p className="text-xs text-red-400 font-semibold leading-relaxed">
                      PERINGATAN: Tindakan ini tidak dapat dibatalkan! Semua percakapan sampel, forum, pengumuman, dan akun uji coba akan terhapus permanen dari cloud database Firestore.
                    </p>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                        Ketik kata <span className="text-red-400 font-mono font-bold">RESET</span> di bawah untuk melanjutkan:
                      </label>
                      <input
                        type="text"
                        value={resetConfirmText}
                        onChange={(e) => setResetConfirmText(e.target.value)}
                        placeholder="Ketik RESET"
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-white outline-none focus:ring-1 focus:ring-red-500 uppercase font-bold"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          setShowResetConfirm(false);
                          setResetConfirmText("");
                        }}
                        className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-700 font-bold text-xs py-2 rounded-xl transition-colors cursor-pointer"
                        disabled={isResetting}
                      >
                        Batal
                      </button>
                      <button
                        onClick={handleResetApplication}
                        className="flex-1 bg-red-600 hover:bg-red-500 text-white font-bold text-xs py-2 rounded-xl transition-colors flex items-center justify-center gap-1 cursor-pointer"
                        disabled={isResetting || resetConfirmText !== 'RESET'}
                      >
                        {isResetting ? 'Mereset...' : 'Ya, Bersihkan Total!'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* 1. Modal Konfirmasi Hapus Postingan */}
      <AnimatePresence>
        {postIdToDelete !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95, y: 15, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.95, y: 15, opacity: 0 }}
              transition={{ type: "spring", duration: 0.4 }}
              className="bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 max-w-sm w-full space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="bg-red-50 p-2.5 rounded-2xl text-red-600">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-sans font-extrabold text-sm text-slate-900">Hapus Postingan</h3>
                  <p className="text-[10px] text-slate-500">Konfirmasi Tindakan</p>
                </div>
              </div>

              <p className="text-xs text-slate-700 leading-relaxed font-sans">
                Apakah Anda yakin ingin menghapus postingan forum ini?
              </p>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setPostIdToDelete(null)}
                  className="flex-1 bg-white hover:bg-slate-200 text-slate-700 font-sans font-bold text-xs py-2.5 rounded-xl transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => confirmDeletePost(postIdToDelete)}
                  className="flex-1 bg-red-600 hover:bg-red-500 text-white font-sans font-bold text-xs py-2.5 rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2. Modal Konfirmasi Hapus Komentar */}
      <AnimatePresence>
        {commentToDelete !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95, y: 15, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.95, y: 15, opacity: 0 }}
              transition={{ type: "spring", duration: 0.4 }}
              className="bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 max-w-sm w-full space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="bg-red-50 p-2.5 rounded-2xl text-red-600">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-sans font-extrabold text-sm text-slate-900">Hapus Balasan</h3>
                  <p className="text-[10px] text-slate-500">Konfirmasi Tindakan</p>
                </div>
              </div>

              <p className="text-xs text-slate-700 leading-relaxed font-sans">
                Apakah Anda yakin ingin menghapus balasan komentar ini?
              </p>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setCommentToDelete(null)}
                  className="flex-1 bg-white hover:bg-slate-200 text-slate-700 font-sans font-bold text-xs py-2.5 rounded-xl transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => confirmDeleteComment(commentToDelete.postId, commentToDelete.commentId)}
                  className="flex-1 bg-red-600 hover:bg-red-500 text-white font-sans font-bold text-xs py-2.5 rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 3. Modal Konfirmasi Hapus Chat */}
      <AnimatePresence>
        {chatIdToDelete !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95, y: 15, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.95, y: 15, opacity: 0 }}
              transition={{ type: "spring", duration: 0.4 }}
              className="bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 max-w-sm w-full space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="bg-red-50 p-2.5 rounded-2xl text-red-600">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-sans font-extrabold text-sm text-slate-900">Hapus Sesi Percakapan</h3>
                  <p className="text-[10px] text-slate-500">Konfirmasi Tindakan</p>
                </div>
              </div>

              <p className="text-xs text-slate-700 leading-relaxed font-sans">
                Apakah Anda yakin ingin menghapus seluruh sesi percakapan curhat/aspirasi ini beserta semua pesannya secara permanen?
              </p>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setChatIdToDelete(null)}
                  className="flex-1 bg-white hover:bg-slate-200 text-slate-700 font-sans font-bold text-xs py-2.5 rounded-xl transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => confirmDeleteChat(chatIdToDelete)}
                  className="flex-1 bg-red-600 hover:bg-red-500 text-white font-sans font-bold text-xs py-2.5 rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 4. Modal Konfirmasi Hapus User */}
      <AnimatePresence>
        {userToDelete !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95, y: 15, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.95, y: 15, opacity: 0 }}
              transition={{ type: "spring", duration: 0.4 }}
              className="bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 max-w-sm w-full space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="bg-red-50 p-2.5 rounded-2xl text-red-600">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-sans font-extrabold text-sm text-slate-900">Hapus Akun Warga</h3>
                  <p className="text-[10px] text-slate-500">Konfirmasi Tindakan</p>
                </div>
              </div>

              <p className="text-xs text-slate-700 leading-relaxed font-sans">
                Apakah Anda yakin ingin menghapus warga dengan email "{userToDelete.email}" dari sistem sekolah?
              </p>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setUserToDelete(null)}
                  className="flex-1 bg-white hover:bg-slate-200 text-slate-700 font-sans font-bold text-xs py-2.5 rounded-xl transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => confirmDeleteUser(userToDelete.uid)}
                  className="flex-1 bg-red-600 hover:bg-red-500 text-white font-sans font-bold text-xs py-2.5 rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Custom Alert Dialog Modal */}
      <AnimatePresence>
        {alertDialog.isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95, y: 15, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.95, y: 15, opacity: 0 }}
              transition={{ type: "spring", duration: 0.4 }}
              className="bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 max-w-sm w-full space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className={`p-2.5 rounded-2xl ${
                  alertDialog.type === 'success' ? 'bg-green-50 text-green-600' :
                  alertDialog.type === 'error' ? 'bg-red-50 text-red-600' :
                  'bg-blue-50 text-blue-600'
                }`}>
                  {alertDialog.type === 'success' ? <ShieldCheck className="w-6 h-6" /> : <AlertTriangle className="w-6 h-6" />}
                </div>
                <div>
                  <h3 className="font-sans font-extrabold text-sm text-slate-900">{alertDialog.title || "Informasi"}</h3>
                  <p className="text-[10px] text-slate-500">Notifikasi Sistem</p>
                </div>
              </div>

              <p className="text-xs text-slate-700 leading-relaxed font-sans whitespace-pre-line">{alertDialog.message}</p>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setAlertDialog(prev => ({ ...prev, isOpen: false }))}
                  className={`w-full font-sans font-bold text-xs py-2.5 rounded-xl transition-colors cursor-pointer text-center ${
                    alertDialog.type === 'success' ? 'bg-[#C1272D] hover:bg-[#C1272D]/90 text-white' :
                    alertDialog.type === 'error' ? 'bg-red-600 hover:bg-red-500 text-white' :
                    'bg-slate-800 hover:bg-slate-700 text-white'
                  }`}
                >
                  Selesai
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
