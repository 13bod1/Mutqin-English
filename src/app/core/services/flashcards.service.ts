import { computed, inject, Injectable, signal } from '@angular/core';
import { LocalizedText } from '../models/localized';
import { StudyStreakService } from './study-streak.service';

export type FlashcardCategory = 'all' | 'academic' | 'phrasal' | 'idioms' | 'exam';
export type ReviewRating = 'again' | 'hard' | 'good' | 'easy';

export interface VocabFlashcard {
  id: string;
  word: string;
  phonetic: string;
  partOfSpeech: string;
  category: Exclude<FlashcardCategory, 'all'>;
  meaningAr: string;
  definitionEn: string;
  exampleEn: string;
  exampleAr: string;
  tip: LocalizedText;
  // SM-2 spaced repetition state
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  nextReviewAt: number; // epoch ms
  lastRating?: ReviewRating;
}

const STORAGE_KEY = 'mutqin_flashcards_v1';
const DAY_MS = 24 * 60 * 60 * 1000;

const SEED_DECK: Omit<VocabFlashcard, 'repetitions' | 'intervalDays' | 'easeFactor' | 'nextReviewAt'>[] = [
  {
    id: 'fc-1',
    word: 'Resilient',
    phonetic: '/rɪˈzɪliənt/',
    partOfSpeech: 'adjective',
    category: 'academic',
    meaningAr: 'مرن / قادر على التعافي والنهوض سريعاً',
    definitionEn: 'Able to recover quickly from setbacks, pressure, or difficult changes.',
    exampleEn: 'Resilient students treat every mistake as diagnostic feedback.',
    exampleAr: 'الطلاب المرِنون يتعاملون مع كل خطأ كفرصة للتعلّم والتشخيص.',
    tip: { en: 'Often tested in Thanawya comprehension passages as a synonym for "adaptable".', ar: 'تأتي كثيراً في قطع الفهم كمرادف لكلمة adaptable أو strong under pressure.' },
  },
  {
    id: 'fc-2',
    word: 'Prevalent',
    phonetic: '/ˈprevələnt/',
    partOfSpeech: 'adjective',
    category: 'academic',
    meaningAr: 'سائد / منتشر على نطاق واسع',
    definitionEn: 'Widespread in a particular area or at a particular time.',
    exampleEn: 'Mobile learning has become prevalent across Egyptian secondary schools.',
    exampleAr: 'أصبح التعلّم عبر الهاتف منتشراً على نطاق واسع في المدارس الثانوية بمصر.',
    tip: { en: 'Collocates with "among", "in", and "view/attitude". Noun form: prevalence.', ar: 'تأتي مع حروف الجر among و in، والاسم منها prevalence.' },
  },
  {
    id: 'fc-3',
    word: 'Carry out',
    phonetic: '/ˈkæri aʊt/',
    partOfSpeech: 'phrasal verb',
    category: 'phrasal',
    meaningAr: 'ينفّذ / يُجري (بحثاً أو خطة)',
    definitionEn: 'To perform, conduct, or complete a task, experiment, or instruction.',
    exampleEn: 'Researchers will carry out a nationwide survey on study habits.',
    exampleAr: 'سيُجري الباحثون استطلاعاً وطنياً حول عادات المذاكرة.',
    tip: { en: 'High-frequency Thanawya exam collocation: carry out research / an experiment.', ar: 'تلازم لفظي شهير في امتحانات الثانوية: carry out research أو an experiment.' },
  },
  {
    id: 'fc-4',
    word: 'Put off',
    phonetic: '/pʊt ɒf/',
    partOfSpeech: 'phrasal verb',
    category: 'phrasal',
    meaningAr: 'يؤجّل / يماطل',
    definitionEn: 'To postpone an event or task to a later time.',
    exampleEn: 'Never put off your revision until the night before the final exam.',
    exampleAr: 'لا تؤجّل مراجعتك أبداً حتى ليلة الامتحان النهائي.',
    tip: { en: 'Always followed by verb + -ing when a verb comes after it: "put off revising".', ar: 'يتبعها دائماً الفعل مضافاً له -ing مثل: put off revising.' },
  },
  {
    id: 'fc-5',
    word: 'Break the ice',
    phonetic: '/breɪk ði aɪs/',
    partOfSpeech: 'idiom',
    category: 'idioms',
    meaningAr: 'يكسر حاجز الجمود / يبدأ الحديث بودّ',
    definitionEn: 'To say or do something to relieve tension and start relaxed conversation.',
    exampleEn: 'Mr. Adel told a short story to break the ice during our first live class.',
    exampleAr: 'روى مستر عادل قصة قصيرة ليكسر حاجز الرهبة في أول حصة مباشرة.',
    tip: { en: 'Great speaking opener for IELTS Part 1 or group presentations.', ar: 'تعبير ممتاز لمهارة التحدث عند بدء الحوار.' },
  },
  {
    id: 'fc-6',
    word: 'Once in a blue moon',
    phonetic: '/wʌns ɪn ə bluː muːn/',
    partOfSpeech: 'idiom',
    category: 'idioms',
    meaningAr: 'نادراً جداً / في النادر',
    definitionEn: 'Very rarely; almost never happening.',
    exampleEn: 'He visits his hometown only once in a blue moon because of university.',
    exampleAr: 'يزور بلدته نادراً جداً بسبب انشغاله بالجامعة.',
    tip: { en: 'Synonym: "seldom" or "once in a while" (though blue moon is rarer).', ar: 'معناها نادر الحدوث جداً مثل rarely.' },
  },
  {
    id: 'fc-7',
    word: 'Inevitable',
    phonetic: '/ɪnˈevɪtəbl/',
    partOfSpeech: 'adjective',
    category: 'exam',
    meaningAr: 'حتمي / لا مفر منه',
    definitionEn: 'Certain to happen; impossible to avoid or prevent.',
    exampleEn: 'With consistent daily practice, steady progress is inevitable.',
    exampleAr: 'مع التدريب اليومي المستمر، يصبح التقدم المستمر أمراً حتمياً.',
    tip: { en: 'Watch the stress on the 2nd syllable: in-EV-i-ta-ble. Antonym: avoidable.', ar: 'عكسها avoidable، والظرف منها inevitably.' },
  },
  {
    id: 'fc-8',
    word: 'Mitigate',
    phonetic: '/ˈmɪtɪɡeɪt/',
    partOfSpeech: 'verb',
    category: 'exam',
    meaningAr: 'يخفف من حدة / يقلّل الضرر',
    definitionEn: 'To make something harmful, unpleasant, or bad less severe.',
    exampleEn: 'Active flashcards mitigate the forgetting curve before final exams.',
    exampleAr: 'تخفّف البطاقات النشطة من منحنى النسيان قبل الامتحانات النهائية.',
    tip: { en: 'Formal C1 verb ideal for essay writing on climate, stress, or traffic.', ar: 'فعل أكاديمي قوي لكتابة المقال (Essay) مع الكوارث أو المشكلات.' },
  },
  {
    id: 'fc-9',
    word: 'Make up for',
    phonetic: '/meɪk ʌp fɔːr/',
    partOfSpeech: 'phrasal verb',
    category: 'phrasal',
    meaningAr: 'يعوّض عن',
    definitionEn: 'To compensate for something lost, missed, or deficient.',
    exampleEn: 'Extra speaking drills helped Salma make up for the missed session.',
    exampleAr: 'ساعدت تدريبات التحدث الإضافية سلمى على تعويض الحصة الفائتة.',
    tip: { en: 'Different from "make up" (invent/reconcile) and "make up one\'s mind" (decide).', ar: 'انتبه للفرق بينها وبين make up (يؤلّف/يتصالح).' },
  },
  {
    id: 'fc-10',
    word: 'Ambiguous',
    phonetic: '/æmˈbɪɡjuəs/',
    partOfSpeech: 'adjective',
    category: 'academic',
    meaningAr: 'غامض / يحتمل أكثر من معنى',
    definitionEn: 'Open to more than one interpretation; unclear or inexact.',
    exampleEn: 'Avoid ambiguous pronouns when writing formal essays.',
    exampleAr: 'تجنّب الضمائر الغامضة عند كتابة المقالات الرسمية.',
    tip: { en: 'Synonym: vague / equivocal. Antonym: explicit / unambiguous.', ar: 'عكسها explicit أو clear.' },
  },
  {
    id: 'fc-11',
    word: 'Burn the midnight oil',
    phonetic: '/bɜːn ðə ˈmɪdnaɪt ɔɪl/',
    partOfSpeech: 'idiom',
    category: 'idioms',
    meaningAr: 'يسهر في المذاكرة أو العمل حتى وقت متأخر',
    definitionEn: 'To read, study, or work late into the night.',
    exampleEn: 'Instead of burning the midnight oil, study 30 focused minutes daily.',
    exampleAr: 'بدلاً من السهر المرهق ليلاً، ذاكر 30 دقيقة مركّزة يومياً.',
    tip: { en: 'Classic idiom in both Thanawya Amma exams and conversational English.', ar: 'مصطلح شائع يعني السهر للعمل أو المذاكرة.' },
  },
  {
    id: 'fc-12',
    word: 'Substantial',
    phonetic: '/səbˈstænʃl/',
    partOfSpeech: 'adjective',
    category: 'exam',
    meaningAr: 'كبير / جوهري / ملموس',
    definitionEn: 'Of considerable importance, size, or worth.',
    exampleEn: 'There was a substantial improvement in her pronunciation clarity.',
    exampleAr: 'حدث تحسّن ملموس في وضوح نطقها.',
    tip: { en: 'Collocations: substantial progress, substantial amount, substantial evidence.', ar: 'تستخدم بكثرة مع progress و improvement و evidence.' },
  },
];

/** PBI-29: Spaced-repetition vocabulary flashcards using an SM-2 style interval scheduler. */
@Injectable({ providedIn: 'root' })
export class FlashcardsService {
  private readonly streak = inject(StudyStreakService);
  private readonly cardsSignal = signal<VocabFlashcard[]>(this.loadCards());

  readonly cards = this.cardsSignal.asReadonly();

  readonly dueCards = computed(() => {
    const now = Date.now();
    return this.cardsSignal()
      .filter((c) => c.nextReviewAt <= now)
      .sort((a, b) => a.nextReviewAt - b.nextReviewAt);
  });

  readonly masteredCount = computed(() =>
    this.cardsSignal().filter((c) => c.intervalDays >= 6).length
  );

  readonly learningCount = computed(() =>
    this.cardsSignal().filter((c) => c.repetitions > 0 && c.intervalDays < 6).length
  );

  /** Calculate next SM-2 interval preview for UI buttons without mutating state. */
  previewNextInterval(card: VocabFlashcard, rating: ReviewRating): number {
    if (rating === 'again') return 0; // review again in same session / < 1 day
    if (rating === 'hard') return Math.max(1, Math.round((card.intervalDays || 1) * 1.2));
    if (rating === 'good') {
      if (card.repetitions === 0) return 1;
      if (card.repetitions === 1) return 3;
      return Math.round(card.intervalDays * card.easeFactor);
    }
    // easy
    if (card.repetitions === 0) return 4;
    return Math.round(Math.max(2, card.intervalDays) * card.easeFactor * 1.3);
  }

  rateCard(cardId: string, rating: ReviewRating, now = Date.now()): VocabFlashcard | null {
    let updated: VocabFlashcard | null = null;
    this.cardsSignal.update((list) =>
      list.map((c) => {
        if (c.id !== cardId) return c;
        const qualityMap: Record<ReviewRating, number> = { again: 1, hard: 3, good: 4, easy: 5 };
        const q = qualityMap[rating];
        const nextEase = Math.max(1.3, +(c.easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))).toFixed(2));
        const nextReps = rating === 'again' ? 0 : c.repetitions + 1;
        const intervalDays = this.previewNextInterval(c, rating);
        const nextReviewAt = rating === 'again' ? now + 60 * 1000 : now + intervalDays * DAY_MS;

        updated = {
          ...c,
          repetitions: nextReps,
          intervalDays,
          easeFactor: nextEase,
          nextReviewAt,
          lastRating: rating,
        };
        return updated;
      })
    );

    if (updated) {
      this.persist();
      this.streak.logActivity('flashcard', 2, {
        en: `Reviewed "${(updated as VocabFlashcard).word}"`,
        ar: `مراجعة بطاقة "${(updated as VocabFlashcard).word}"`,
      });
    }
    return updated;
  }

  addCustomCard(input: {
    word: string;
    meaningAr: string;
    definitionEn: string;
    exampleEn: string;
    category?: Exclude<FlashcardCategory, 'all'>;
  }): VocabFlashcard | null {
    const word = input.word.trim();
    const meaningAr = input.meaningAr.trim();
    if (!word || !meaningAr) return null;

    const card: VocabFlashcard = {
      id: 'fc_custom_' + Date.now(),
      word,
      phonetic: '/' + word.toLowerCase() + '/',
      partOfSpeech: 'custom',
      category: input.category || 'academic',
      meaningAr,
      definitionEn: input.definitionEn.trim() || `Personal vocabulary note for ${word}`,
      exampleEn: input.exampleEn.trim() || `I will use "${word}" accurately in my next essay.`,
      exampleAr: 'مفردة مضافة إلى بطاقاتي الشخصية.',
      tip: { en: 'Added by you — scheduled for spaced repetition.', ar: 'مضافة بواسطتك ومجدولة للتكرار المتباعد.' },
      repetitions: 0,
      intervalDays: 0,
      easeFactor: 2.5,
      nextReviewAt: Date.now(),
    };
    this.cardsSignal.update((list) => [card, ...list]);
    this.persist();
    return card;
  }

  resetDeck(): void {
    const now = Date.now();
    this.cardsSignal.set(
      SEED_DECK.map((c, idx) => ({
        ...c,
        repetitions: 0,
        intervalDays: 0,
        easeFactor: 2.5,
        nextReviewAt: now - (SEED_DECK.length - idx) * 1000,
      }))
    );
    this.persist();
  }

  speakWord(text: string): boolean {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'en-GB';
        utter.rate = 0.92;
        window.speechSynthesis.speak(utter);
        return true;
      }
    } catch {}
    return false;
  }

  private loadCards(): VocabFlashcard[] {
    const now = Date.now();
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      }
    } catch {}
    // Seed with 8 immediately due + 4 scheduled ahead so student sees realistic active + upcoming state
    return SEED_DECK.map((c, idx) => ({
      ...c,
      repetitions: idx >= 9 ? 2 : 0,
      intervalDays: idx >= 9 ? 6 : 0,
      easeFactor: 2.5,
      nextReviewAt: idx >= 9 ? now + 3 * DAY_MS : now - (12 - idx) * 1000,
    }));
  }

  private persist(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.cardsSignal()));
      }
    } catch {}
  }
}
