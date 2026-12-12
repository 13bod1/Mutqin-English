import { Injectable, signal } from '@angular/core';

export interface DiscussionReply {
  id: string;
  authorName: string;
  authorRole: 'student' | 'instructor' | 'assistant';
  text: string;
  createdAt: string;
}

export interface DiscussionThread {
  id: string;
  lectureId: string;
  authorName: string;
  authorInitials: string;
  title: string;
  body: string;
  timestampSec?: number;
  upvotes: number;
  upvotedByMe?: boolean;
  answeredByInstructor: boolean;
  createdAt: string;
  replies: DiscussionReply[];
}

const STORAGE_KEY = 'mutqin_lecture_discussions_v1';

const DEFAULT_SEED_THREADS: DiscussionThread[] = [
  {
    id: 'disc_1',
    lectureId: 'featured',
    authorName: 'Mariam Tarek',
    authorInitials: 'MT',
    title: 'When do we prefer "had better" over "should" in exam choices?',
    body: 'At 04:15 Mr. Adel compared advice vs urgent warning — is "had better" always stronger?',
    timestampSec: 255,
    upvotes: 14,
    answeredByInstructor: true,
    createdAt: '2026-12-08T16:20:00.000Z',
    replies: [
      {
        id: 'rep_1',
        authorName: 'Mr. Adel Mostafa',
        authorRole: 'instructor',
        text: 'Yes, Mariam! "had better" carries an implied consequence if you ignore the advice, whereas "should" is general recommendation. Notice "had better" is always followed by bare infinitive.',
        createdAt: '2026-12-08T17:05:00.000Z',
      },
      {
        id: 'rep_2',
        authorName: 'Omar Sherif',
        authorRole: 'student',
        text: 'That helped me solve Question 7 in the Unit quiz — thanks Mr. Adel!',
        createdAt: '2026-12-08T18:10:00.000Z',
      },
    ],
  },
  {
    id: 'disc_2',
    lectureId: 'featured',
    authorName: 'Youssef Ibrahim',
    authorInitials: 'YI',
    title: 'Can we use "used to" for a temporary habit that happened last week?',
    body: 'I confused Past Simple with "used to" when the sentence mentions "last Tuesday".',
    timestampSec: 490,
    upvotes: 8,
    answeredByInstructor: false,
    createdAt: '2026-12-10T11:15:00.000Z',
    replies: [
      {
        id: 'rep_3',
        authorName: 'Nour El-Hoda',
        authorRole: 'student',
        text: 'With a specific single time like "last Tuesday", use Past Simple, not "used to"!',
        createdAt: '2026-12-10T12:00:00.000Z',
      },
    ],
  },
];

/** PBI-32: Classroom discussion board per lecture with timestamps, upvotes, and instructor answers. */
@Injectable({ providedIn: 'root' })
export class LectureDiscussionService {
  private readonly threadsSignal = signal<DiscussionThread[]>(this.loadThreads());

  readonly allThreads = this.threadsSignal.asReadonly();

  getForLecture(lectureId: string): DiscussionThread[] {
    const id = lectureId || 'featured';
    const matching = this.threadsSignal().filter((t) => t.lectureId === id);
    // For dynamic lectures without user posts yet, also expose starter classroom context cleanly if none exist
    if (matching.length > 0) return matching;
    if (id !== 'featured') {
      return this.threadsSignal().filter((t) => t.lectureId === 'featured').slice(0, 1);
    }
    return [];
  }

  postQuestion(input: {
    lectureId: string;
    authorName: string;
    title: string;
    body: string;
    timestampSec?: number;
  }): DiscussionThread | null {
    const title = input.title.trim();
    const body = input.body.trim();
    if (!title || !body) return null;

    const cleanName = input.authorName.trim() || 'Student';
    const initials = cleanName
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('') || 'ST';

    const thread: DiscussionThread = {
      id: 'disc_' + Date.now(),
      lectureId: input.lectureId || 'featured',
      authorName: cleanName,
      authorInitials: initials,
      title,
      body,
      timestampSec: typeof input.timestampSec === 'number' && input.timestampSec >= 0
        ? Math.floor(input.timestampSec)
        : undefined,
      upvotes: 1,
      upvotedByMe: true,
      answeredByInstructor: false,
      createdAt: new Date().toISOString(),
      replies: [],
    };

    this.threadsSignal.update((list) => [thread, ...list]);
    this.persist();
    return thread;
  }

  addReply(
    threadId: string,
    authorName: string,
    authorRole: 'student' | 'instructor' | 'assistant',
    text: string
  ): void {
    const clean = text.trim();
    if (!clean) return;

    const reply: DiscussionReply = {
      id: 'rep_' + Date.now(),
      authorName: authorName.trim() || 'Classmate',
      authorRole,
      text: clean,
      createdAt: new Date().toISOString(),
    };

    this.threadsSignal.update((list) =>
      list.map((t) => {
        if (t.id !== threadId) return t;
        const answeredByInstructor =
          t.answeredByInstructor || authorRole === 'instructor' || authorRole === 'assistant';
        return {
          ...t,
          answeredByInstructor,
          replies: [...t.replies, reply],
        };
      })
    );
    this.persist();
  }

  toggleUpvote(threadId: string): void {
    this.threadsSignal.update((list) =>
      list.map((t) => {
        if (t.id !== threadId) return t;
        const already = !!t.upvotedByMe;
        return {
          ...t,
          upvotedByMe: !already,
          upvotes: Math.max(0, t.upvotes + (already ? -1 : 1)),
        };
      })
    );
    this.persist();
  }

  private loadThreads(): DiscussionThread[] {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      }
    } catch {}
    return DEFAULT_SEED_THREADS;
  }

  private persist(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.threadsSignal()));
      }
    } catch {}
  }
}
