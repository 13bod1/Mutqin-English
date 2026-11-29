import { computed, inject, Injectable, signal } from '@angular/core';
import { AuthService } from '../data/auth.service';
import { LocalizedText } from '../models/localized';
import { QuizAnswerReview, QuizModule, QuizQuestion } from '../models/quiz';

export interface MistakeEntry {
  questionId: string;
  moduleId: string;
  moduleTitle: LocalizedText;
  question: QuizQuestion;
  lastWrongIndex: number | null;
  wrongCount: number;
  lastMissedAt: string;
  mastered: boolean;
}

const MISTAKES_KEY_PREFIX = 'mutqin_mistakes_';
export const REVISION_MODULE_ID = 'mistake-revision';

@Injectable({ providedIn: 'root' })
export class MistakeNotebookService {
  private readonly auth = inject(AuthService);

  private readonly entries = signal<MistakeEntry[]>([]);
  private loadedForUser: string | null = null;

  constructor() {
    this.ensureLoaded();
  }

  private userId(): string {
    return this.auth.user()?.id || 'guest';
  }

  private ensureLoaded(): void {
    const uid = this.userId();
    if (this.loadedForUser === uid) return;
    this.loadedForUser = uid;
    if (typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem(MISTAKES_KEY_PREFIX + uid);
      this.entries.set(raw ? JSON.parse(raw) : []);
    } catch {
      this.entries.set([]);
    }
  }

  readonly allMistakes = computed(() => {
    return this.entries();
  });

  readonly activeMistakes = computed(() => this.allMistakes().filter((m) => !m.mastered));
  readonly masteredMistakes = computed(() => this.allMistakes().filter((m) => m.mastered));

  recordQuizReview(module: QuizModule, review: QuizAnswerReview[]): void {
    this.ensureLoaded();
    const isRevision = module.id === REVISION_MODULE_ID;
    const now = new Date().toISOString();
    const map = new Map<string, MistakeEntry>(this.entries().map((e) => [e.questionId, e]));

    for (const r of review) {
      const qid = r.question.id;
      if (!r.correct) {
        const existing = map.get(qid);
        map.set(qid, {
          questionId: qid,
          moduleId: existing?.moduleId || module.id,
          moduleTitle: existing?.moduleTitle || module.title,
          question: r.question,
          lastWrongIndex: r.selectedIndex,
          wrongCount: (existing?.wrongCount || 0) + 1,
          lastMissedAt: now,
          mastered: false,
        });
      } else if (isRevision && map.has(qid)) {
        const existing = map.get(qid)!;
        map.set(qid, { ...existing, mastered: true });
      }
    }

    const next = Array.from(map.values()).sort(
      (a, b) => new Date(b.lastMissedAt).getTime() - new Date(a.lastMissedAt).getTime()
    );
    this.entries.set(next);
    this.persist(next);
  }

  buildRevisionQuiz(includeMastered = false): { module: QuizModule; questions: QuizQuestion[] } | null {
    const pool = includeMastered ? this.allMistakes() : this.activeMistakes();
    if (!pool.length) return null;

    const questions = pool.map((e) => e.question);
    const module: QuizModule = {
      id: REVISION_MODULE_ID,
      categories: ['grammar', 'vocabulary', 'exam'],
      difficulty: 'medium',
      title: {
        en: 'Mistake Notebook · Revision Quiz',
        ar: 'دفتر الأخطاء · اختبار المراجعة',
      },
      description: {
        en: 'Targeted drill built from the exact questions you missed previously.',
        ar: 'تدريب مخصص يضم الأسئلة التي أخطأت فيها سابقًا لتثبيت المعلومة.',
      },
      durationMin: Math.max(3, Math.ceil(questions.length * 1.5)),
      questionCount: questions.length,
    };

    return { module, questions };
  }

  setMastered(questionId: string, mastered: boolean): void {
    this.ensureLoaded();
    const next = this.entries().map((e) => (e.questionId === questionId ? { ...e, mastered } : e));
    this.entries.set(next);
    this.persist(next);
  }

  remove(questionId: string): void {
    this.ensureLoaded();
    const next = this.entries().filter((e) => e.questionId !== questionId);
    this.entries.set(next);
    this.persist(next);
  }

  clearMastered(): void {
    this.ensureLoaded();
    const next = this.entries().filter((e) => !e.mastered);
    this.entries.set(next);
    this.persist(next);
  }

  private persist(list: MistakeEntry[]): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(MISTAKES_KEY_PREFIX + this.userId(), JSON.stringify(list));
    } catch {}
  }
}
