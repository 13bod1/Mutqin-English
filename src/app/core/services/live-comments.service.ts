import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { AuthService } from '../data/auth.service';
import { SupabaseService } from '../supabase/supabase.service';

export type LiveCommentStatus = 'pending' | 'approved' | 'hidden';
export type LiveCommentRole = 'student' | 'admin' | 'assistant';

export interface LiveComment {
  id: string;
  sessionId: string;
  authorId: string;
  author: string;
  initials: string;
  authorRole: LiveCommentRole;
  teacher?: boolean;
  pinned?: boolean;
  text: string;
  at: string;
  status: LiveCommentStatus;
  approvedBy?: string;
  approvedAt?: string;
}

const STORAGE_PREFIX = 'mutqin_live_comments_v1_';

@Injectable({
  providedIn: 'root',
})
export class LiveCommentsService implements OnDestroy {
  private readonly auth = inject(AuthService);
  private readonly supabase = inject(SupabaseService);

  private readonly bySession = signal<Record<string, LiveComment[]>>({});
  private readonly bcChannels = new Map<string, BroadcastChannel>();
  private readonly sbChannels = new Map<string, any>();

  private readonly storageHandler = (ev: StorageEvent): void => {
    if (!ev.key || !ev.key.startsWith(STORAGE_PREFIX)) return;
    const sessionId = ev.key.slice(STORAGE_PREFIX.length);
    if (!sessionId) return;
    const loaded = this.readFromStorage(sessionId);
    this.bySession.update((map) => ({ ...map, [sessionId]: loaded }));
  };

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', this.storageHandler);
    }
  }

  ngOnDestroy(): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', this.storageHandler);
    }
    for (const ch of this.bcChannels.values()) {
      try {
        ch.close();
      } catch {}
    }
    this.bcChannels.clear();
    for (const ch of this.sbChannels.values()) {
      try {
        this.supabase?.client?.removeChannel(ch);
      } catch {}
    }
    this.sbChannels.clear();
  }

  /** Connects real-time sync listeners for a live session (idempotent). */
  connectSession(sessionId: string): void {
    if (!sessionId) return;

    if (!this.bySession()[sessionId]) {
      const initial = this.readFromStorage(sessionId);
      this.bySession.update((map) => ({ ...map, [sessionId]: initial }));
    }

    if (typeof BroadcastChannel !== 'undefined' && !this.bcChannels.has(sessionId)) {
      try {
        const bc = new BroadcastChannel(`mutqin-live-comments-${sessionId}`);
        bc.onmessage = (ev) => this.handleRemoteEvent(sessionId, ev.data);
        this.bcChannels.set(sessionId, bc);
      } catch {}
    }

    if (this.supabase?.client && !this.sbChannels.has(sessionId)) {
      try {
        const ch = this.supabase.client.channel(`mutqin-live-comments-${sessionId}`);
        ch.on('broadcast', { event: 'comment-event' }, (ev: any) => {
          this.handleRemoteEvent(sessionId, ev.payload);
        }).subscribe((status: string) => {
          if (status === 'SUBSCRIBED') {
            this.broadcast(sessionId, { type: 'sync-request' });
          }
        });
        this.sbChannels.set(sessionId, ch);
      } catch {}
    }
  }

  /** Returns all comments for staff moderation (sorted chronologically, pinned noted). */
  commentsSignal(sessionId: string) {
    return computed(() => this.getComments(sessionId));
  }

  /** Returns comments directly from state or storage without writing during computed. */
  getComments(sessionId: string): LiveComment[] {
    if (!sessionId) return [];
    const current = this.bySession()[sessionId];
    return current ?? this.readFromStorage(sessionId);
  }

  /** Comments visible to students: approved comments + the current student's own pending comments. */
  visibleForUser(sessionId: string, userId?: string | null, isStaff = false): LiveComment[] {
    const all = this.getComments(sessionId);
    if (isStaff) {
      return all.filter((c) => c.status !== 'hidden');
    }
    return all.filter(
      (c) => c.status === 'approved' || (c.status === 'pending' && !!userId && c.authorId === userId)
    );
  }

  /** Post a comment as Student (pending moderation), Assistant (auto-approved), or Admin (auto-approved). */
  postComment(sessionId: string, text: string, forceModeratorRole?: LiveCommentRole): LiveComment | null {
    const trimmed = text.trim();
    if (!sessionId || !trimmed) return null;
    this.connectSession(sessionId);

    const u = this.auth.user();
    const role: LiveCommentRole =
      forceModeratorRole ??
      (u?.role === 'admin' ? 'admin' : u?.role === 'assistant' ? 'assistant' : 'student');

    const author =
      role === 'admin'
        ? u?.fullName || 'Mr. Adel Mostafa'
        : role === 'assistant'
          ? u?.fullName || 'Teaching Assistant'
          : u?.fullName || 'Student';

    const comment: LiveComment = {
      id: `lc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      sessionId,
      authorId: u?.id || (role === 'student' ? 'guest_student' : role),
      author,
      initials: u?.initials || (role === 'admin' ? 'AM' : role === 'assistant' ? 'TA' : 'ST'),
      authorRole: role,
      teacher: role === 'admin',
      pinned: false,
      text: trimmed,
      at: new Date().toISOString(),
      status: role === 'student' ? 'pending' : 'approved',
      approvedBy: role === 'student' ? undefined : author,
      approvedAt: role === 'student' ? undefined : new Date().toISOString(),
    };

    this.upsertLocal(sessionId, comment);
    this.broadcast(sessionId, { type: 'comment-upsert', comment });
    return comment;
  }

  approveComment(sessionId: string, commentId: string): void {
    const u = this.auth.user();
    const approver = u?.fullName || (u?.role === 'assistant' ? 'Teaching Assistant' : 'Mr. Adel Mostafa');
    this.patchComment(sessionId, commentId, {
      status: 'approved',
      approvedBy: approver,
      approvedAt: new Date().toISOString(),
    });
  }

  hideComment(sessionId: string, commentId: string): void {
    this.patchComment(sessionId, commentId, { status: 'hidden', pinned: false });
  }

  togglePin(sessionId: string, commentId: string): void {
    const existing = this.getComments(sessionId).find((c) => c.id === commentId);
    if (!existing) return;
    this.patchComment(sessionId, commentId, {
      pinned: !existing.pinned,
      status: existing.status === 'pending' ? 'approved' : existing.status,
    });
  }

  deleteComment(sessionId: string, commentId: string): void {
    this.connectSession(sessionId);
    const updated = this.getComments(sessionId).filter((c) => c.id !== commentId);
    this.bySession.update((map) => ({ ...map, [sessionId]: updated }));
    this.writeToStorage(sessionId, updated);
    this.broadcast(sessionId, { type: 'comment-delete', commentId });
  }

  private patchComment(sessionId: string, commentId: string, patch: Partial<LiveComment>): void {
    this.connectSession(sessionId);
    let patched: LiveComment | null = null;
    const updated = this.getComments(sessionId).map((c) => {
      if (c.id !== commentId) return c;
      patched = { ...c, ...patch };
      return patched;
    });
    this.bySession.update((map) => ({ ...map, [sessionId]: updated }));
    this.writeToStorage(sessionId, updated);
    if (patched) {
      this.broadcast(sessionId, { type: 'comment-upsert', comment: patched });
    }
  }

  private upsertLocal(sessionId: string, comment: LiveComment): void {
    const existing = this.getComments(sessionId);
    const idx = existing.findIndex((c) => c.id === comment.id);
    const next = idx >= 0 ? existing.map((c, i) => (i === idx ? comment : c)) : [...existing, comment];
    this.bySession.update((map) => ({ ...map, [sessionId]: next }));
    this.writeToStorage(sessionId, next);
  }

  private handleRemoteEvent(sessionId: string, payload: any): void {
    if (!payload || typeof payload !== 'object') return;
    if (payload.type === 'comment-upsert' && payload.comment) {
      this.upsertLocal(sessionId, payload.comment as LiveComment);
    } else if (payload.type === 'comment-delete' && payload.commentId) {
      const updated = this.getComments(sessionId).filter((c) => c.id !== payload.commentId);
      this.bySession.update((map) => ({ ...map, [sessionId]: updated }));
      this.writeToStorage(sessionId, updated);
    } else if (payload.type === 'sync-request') {
      const list = this.getComments(sessionId);
      if (list.length > 0) {
        this.broadcast(sessionId, { type: 'sync-state', comments: list });
      }
    } else if (payload.type === 'sync-state' && Array.isArray(payload.comments)) {
      const mergedMap = new Map<string, LiveComment>();
      for (const c of this.getComments(sessionId)) mergedMap.set(c.id, c);
      for (const c of payload.comments as LiveComment[]) {
        const cur = mergedMap.get(c.id);
        if (!cur || (c.status === 'approved' && cur.status === 'pending')) {
          mergedMap.set(c.id, c);
        }
      }
      const merged = Array.from(mergedMap.values()).sort((a, b) => a.at.localeCompare(b.at));
      this.bySession.update((map) => ({ ...map, [sessionId]: merged }));
      this.writeToStorage(sessionId, merged);
    }
  }

  private broadcast(sessionId: string, payload: unknown): void {
    try {
      this.bcChannels.get(sessionId)?.postMessage(payload);
    } catch {}
    try {
      this.sbChannels.get(sessionId)?.send({
        type: 'broadcast',
        event: 'comment-event',
        payload,
      });
    } catch {}
  }

  private readFromStorage(sessionId: string): LiveComment[] {
    if (typeof localStorage === 'undefined' || !sessionId) return [];
    try {
      const raw = localStorage.getItem(STORAGE_PREFIX + sessionId);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as LiveComment[]) : [];
    } catch {
      return [];
    }
  }

  private writeToStorage(sessionId: string, list: LiveComment[]): void {
    if (typeof localStorage === 'undefined' || !sessionId) return;
    try {
      localStorage.setItem(STORAGE_PREFIX + sessionId, JSON.stringify(list));
    } catch {}
  }
}
