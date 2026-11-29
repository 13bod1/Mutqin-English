import { inject, Injectable, signal } from '@angular/core';
import { AuthService } from '../data/auth.service';

export type LectureNoteKind = 'bookmark' | 'note';

export interface LectureBookmarkNote {
  id: string;
  lectureId: string;
  timestampSec: number;
  kind: LectureNoteKind;
  text: string;
  createdAt: string;
}

const NOTES_KEY_PREFIX = 'mutqin_lecture_bookmarks_';

@Injectable({ providedIn: 'root' })
export class LectureNotesService {
  private readonly auth = inject(AuthService);

  private readonly store = signal<Record<string, LectureBookmarkNote[]>>({});
  private loadedForUser: string | null = null;

  private userId(): string {
    return this.auth.user()?.id || 'guest';
  }

  private ensureLoaded(): void {
    const uid = this.userId();
    if (this.loadedForUser === uid) return;
    this.loadedForUser = uid;
    if (typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem(NOTES_KEY_PREFIX + uid);
      this.store.set(raw ? JSON.parse(raw) : {});
    } catch {
      this.store.set({});
    }
  }

  constructor() {
    this.ensureLoaded();
  }

  getForLecture(lectureId: string): LectureBookmarkNote[] {
    return (this.store()[lectureId] ?? []).slice().sort((a, b) => a.timestampSec - b.timestampSec);
  }

  add(lectureId: string, timestampSec: number, text: string, kind: LectureNoteKind = 'note'): LectureBookmarkNote {
    this.ensureLoaded();
    const cleanText = text.trim() || (kind === 'bookmark' ? 'Key moment bookmark' : 'Study note');
    const entry: LectureBookmarkNote = {
      id: `ln-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      lectureId,
      timestampSec: Math.max(0, Math.floor(timestampSec)),
      kind,
      text: cleanText,
      createdAt: new Date().toISOString(),
    };
    const current = this.store();
    const list = [...(current[lectureId] ?? []), entry].sort((a, b) => a.timestampSec - b.timestampSec);
    const next = { ...current, [lectureId]: list };
    this.store.set(next);
    this.persist(next);
    return entry;
  }

  update(lectureId: string, noteId: string, text: string): void {
    this.ensureLoaded();
    const clean = text.trim();
    if (!clean) return;
    const current = this.store();
    const list = (current[lectureId] ?? []).map((n) => (n.id === noteId ? { ...n, text: clean } : n));
    const next = { ...current, [lectureId]: list };
    this.store.set(next);
    this.persist(next);
  }

  remove(lectureId: string, noteId: string): void {
    this.ensureLoaded();
    const current = this.store();
    const list = (current[lectureId] ?? []).filter((n) => n.id !== noteId);
    const next = { ...current, [lectureId]: list };
    this.store.set(next);
    this.persist(next);
  }

  private persist(data: Record<string, LectureBookmarkNote[]>): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(NOTES_KEY_PREFIX + this.userId(), JSON.stringify(data));
    } catch {}
  }
}
