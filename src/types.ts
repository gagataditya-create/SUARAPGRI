/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type UserRole = 'user' | 'admin';

export type MoodType = 'sangat_baik' | 'baik' | 'biasa' | 'kurang_baik' | 'sangat_berat';

export interface UserProfile {
  uid: string;
  email: string;
  name: string;
  role: UserRole;
  photoUrl?: string;
  createdAt: string;
}

export interface ForumPost {
  id: string;
  authorId: string;
  authorName: string;
  authorPhoto?: string;
  mood: MoodType;
  moodText: string;
  text: string;
  isAnonymous: boolean;
  imageUrl?: string;
  voiceUrl?: string;
  pdfUrl?: string;
  pdfName?: string;
  supportCount: number;
  experienceCount: number;
  commentCount: number;
  createdAt: string;
  supports?: string[]; // array of uids who supported
  experiences?: string[]; // array of uids who experienced
  isPinned?: boolean;
}

export interface ForumComment {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorPhoto?: string;
  text: string;
  isAnonymous: boolean;
  createdAt: string;
}

export interface PrivateChat {
  id: string; // usually userId
  userId: string;
  userName: string;
  lastMessage: string;
  lastMessageAt: string;
  lastMood?: MoodType;
  unreadByAdmin: number;
  unreadByUser: number;
}

export interface PrivateMessage {
  id: string;
  chatId: string;
  senderId: string;
  senderName: string;
  text: string;
  imageUrl?: string;
  voiceUrl?: string;
  pdfUrl?: string;
  pdfName?: string;
  mood?: MoodType;
  createdAt: string;
}

export interface Inspiration {
  id: string;
  quote: string;
  author: string;
  type: 'quote' | 'wisdom' | 'story' | 'verse';
  updatedAt: string;
}

export interface Broadcast {
  id: string;
  title: string;
  content: string;
  type: 'Pengumuman' | 'Ucapan' | 'Motivasi' | 'Informasi Sekolah';
  createdAt: string;
}

export const MOODS: { type: MoodType; emoji: string; label: string; color: string; bg: string; text: string }[] = [
  { type: 'sangat_baik', emoji: '😄', label: 'Sangat Baik', color: '#1B5E20', bg: 'bg-[#E8F5E9]', text: 'text-[#1B5E20]' },
  { type: 'baik', emoji: '🙂', label: 'Baik', color: '#1976D2', bg: 'bg-blue-50', text: 'text-blue-700' },
  { type: 'biasa', emoji: '😐', label: 'Biasa', color: '#FBC02D', bg: 'bg-yellow-50', text: 'text-yellow-700' },
  { type: 'kurang_baik', emoji: '😔', label: 'Kurang Baik', color: '#F57C00', bg: 'bg-orange-50', text: 'text-orange-700' },
  { type: 'sangat_berat', emoji: '😣', label: 'Sangat Berat', color: '#D32F2F', bg: 'bg-red-50', text: 'text-red-700' }
];
