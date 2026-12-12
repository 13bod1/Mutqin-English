import { inject, Injectable, signal } from '@angular/core';
import { AcademicStage } from '../models/lecture';
import { LocalizedText } from '../models/localized';
import { StudyStreakService } from './study-streak.service';

export type PlacementSkill = 'grammar' | 'vocabulary' | 'reading' | 'usage';

export interface PlacementQuestion {
  id: string;
  skill: PlacementSkill;
  levelWeight: number; // 1 = A2, 2 = B1, 3 = B2, 4 = C1
  promptEn: string;
  options: string[];
  correctIndex: number;
  explanation: LocalizedText;
}

export interface PlacementSkillScore {
  skill: PlacementSkill;
  correct: number;
  total: number;
  percent: number;
}

export interface PlacementResult {
  cefrLevel: 'A2' | 'B1' | 'B2' | 'C1';
  trackTitle: LocalizedText;
  recommendedStage: AcademicStage;
  scorePercent: number;
  correctCount: number;
  totalCount: number;
  breakdown: PlacementSkillScore[];
  nextStepSummary: LocalizedText;
  recommendedLectureFilter: string;
  completedAt: string;
}

const STORAGE_KEY = 'mutqin_placement_result_v1';

export const PLACEMENT_QUESTIONS: PlacementQuestion[] = [
  {
    id: 'pl-1',
    skill: 'grammar',
    levelWeight: 1,
    promptEn: 'Every morning before school, Layla ____ twenty minutes reviewing vocabulary flashcards.',
    options: ['spend', 'spends', 'is spend', 'spending'],
    correctIndex: 1,
    explanation: {
      en: 'Habitual actions with a singular third-person subject ("Layla") take Present Simple + -s ("spends").',
      ar: 'العادات اليومية مع المفرد الغائب تأخذ المضارع البسيط مع إضافة s للفعل.',
    },
  },
  {
    id: 'pl-2',
    skill: 'grammar',
    levelWeight: 2,
    promptEn: 'By the time Mr. Adel arrived at the studio, the students ____ their warmup quiz.',
    options: ['finish', 'have finished', 'had already finished', 'were finish'],
    correctIndex: 2,
    explanation: {
      en: 'An action completed before another past point ("arrived") requires Past Perfect ("had already finished").',
      ar: 'الحدث الذي تم قبل حدث ماضٍ آخر يُصاغ في الماضي التام (had + P.P.).',
    },
  },
  {
    id: 'pl-3',
    skill: 'grammar',
    levelWeight: 4,
    promptEn: 'Hardly ____ the announcement when dozens of students booked their live seats.',
    options: ['the academy posted', 'had the academy posted', 'did the academy posted', 'was posted the academy'],
    correctIndex: 1,
    explanation: {
      en: 'Negative adverbials like "Hardly" at the start of a sentence trigger inversion: Hardly + had + subject + past participle.',
      ar: 'عند بدء الجملة بـ Hardly يحدث تقديم للفعل المساعد على الفاعل (Inversion): Hardly had + الفاعل + التصريف الثالث.',
    },
  },
  {
    id: 'pl-4',
    skill: 'vocabulary',
    levelWeight: 1,
    promptEn: 'Please ____ your homework before tomorrow\'s 6:00 PM deadline.',
    options: ['hand in', 'take off', 'turn down', 'look after'],
    correctIndex: 0,
    explanation: {
      en: '"Hand in" means to submit an assignment or test paper to a teacher.',
      ar: '"hand in" تعني يسلّم الواجب أو الامتحان للمعلم.',
    },
  },
  {
    id: 'pl-5',
    skill: 'vocabulary',
    levelWeight: 2,
    promptEn: 'Regular revision has a ____ impact on long-term exam recall.',
    options: ['significant', 'narrow', 'fragile', 'temporary'],
    correctIndex: 0,
    explanation: {
      en: '"Significant impact" is a natural academic collocation meaning a strong, noticeable effect.',
      ar: 'التلازم اللفظي الصحيح هو significant impact بمعنى تأثير ملموس وواضح.',
    },
  },
  {
    id: 'pl-6',
    skill: 'vocabulary',
    levelWeight: 4,
    promptEn: 'Because the instructions were ____, half the class interpreted Task B differently.',
    options: ['ambiguous', 'concise', 'transparent', 'unanimous'],
    correctIndex: 0,
    explanation: {
      en: '"Ambiguous" means unclear or open to more than one interpretation.',
      ar: 'كلمة ambiguous تعني غامض ويحتمل أكثر من تفسير.',
    },
  },
  {
    id: 'pl-7',
    skill: 'reading',
    levelWeight: 2,
    promptEn: 'Passage: "Although Karim scored 62% on his first diagnostic, daily 20-minute drills raised his mock score to 91% in six weeks." What is the main takeaway?',
    options: [
      'Diagnostic tests predict final grades permanently',
      'Consistent short practice produces major gains',
      'Karim skipped six weeks of study',
      'Long cramming sessions are superior',
    ],
    correctIndex: 1,
    explanation: {
      en: 'The passage highlights that consistent 20-minute daily drills led to the 29-point improvement.',
      ar: 'الفكرة الرئيسية هي أن التدريب اليومي القصير والمنتظم حقق قفزة كبيرة في المستوى.',
    },
  },
  {
    id: 'pl-8',
    skill: 'reading',
    levelWeight: 3,
    promptEn: 'Passage: "The policy is not designed to penalize slow readers, but rather to allocate extra audio support where needed." The author\'s tone is:',
    options: ['Hostile and strict', 'Supportive and constructive', 'Sarcastic', 'Indifferent'],
    correctIndex: 1,
    explanation: {
      en: 'Clarifying support rather than punishment reflects a constructive, supportive tone.',
      ar: 'النبرة داعمة وبنّاءة لأنها تهدف لتقديم الدعم وليس العقاب.',
    },
  },
  {
    id: 'pl-9',
    skill: 'reading',
    levelWeight: 4,
    promptEn: 'Passage: "While automation streamlines repetitive grading, nuanced essay feedback remains uniquely human." "Nuanced" most closely means:',
    options: ['Mechanical', 'Subtle and detailed', 'Rushed', 'Expensive'],
    correctIndex: 1,
    explanation: {
      en: 'In academic prose, "nuanced" refers to subtle distinctions and thoughtful detail.',
      ar: 'كلمة nuanced تعني دقيق ومتعمق ويراعي الفروق الدقيقة.',
    },
  },
  {
    id: 'pl-10',
    skill: 'usage',
    levelWeight: 2,
    promptEn: 'Choose the natural English phrasing (avoiding literal Arabic translation):',
    options: [
      'I am very interesting in English literature.',
      'I take an important decision every term.',
      'She made a serious mistake in Question 4.',
      'We discussed about the homework yesterday.',
    ],
    correctIndex: 2,
    explanation: {
      en: 'In English we "make a mistake" and "make a decision". "Discuss" needs no "about", and people feel "interested in".',
      ar: 'التعبير الصحيح هو make a mistake، بينما نستخدم make a decision و discuss بدون about.',
    },
  },
  {
    id: 'pl-11',
    skill: 'usage',
    levelWeight: 3,
    promptEn: 'Which sentence is grammatically accurate and natural for a formal paragraph?',
    options: [
      'Despite of the heavy rain, the live class started on time.',
      'Despite the heavy rain, the live class started on time.',
      'Although the heavy rain, the live class started on time.',
      'Despite it rained heavily, the live class started on time.',
    ],
    correctIndex: 1,
    explanation: {
      en: '"Despite" is followed directly by a noun phrase without "of". "Although" requires a full clause.',
      ar: 'يأتي بعد Despite اسم أو عبارة اسمية مباشرة بدون of، أما Although فيتبعها جملة كاملة.',
    },
  },
  {
    id: 'pl-12',
    skill: 'usage',
    levelWeight: 4,
    promptEn: 'Were I to redesign my revision schedule, I ____ speaking practice earlier.',
    options: ['would have prioritized', 'would prioritize', 'will prioritize', 'prioritize'],
    correctIndex: 1,
    explanation: {
      en: '"Were I to..." is an inverted Second Conditional (hypothetical present/future), paired with "would + infinitive".',
      ar: 'التركيب Were I to + المصدر يعبّر عن الحالة الشرطية الثانية (افتراض في الحاضر)، وجوابه would + المصدر.',
    },
  },
];

/** PBI-31: Diagnostic English placement test to place new students into the right CEFR track & stage. */
@Injectable({ providedIn: 'root' })
export class PlacementTestService {
  private readonly streak = inject(StudyStreakService);
  private readonly lastResultSignal = signal<PlacementResult | null>(this.loadResult());

  readonly questions = PLACEMENT_QUESTIONS;
  readonly lastResult = this.lastResultSignal.asReadonly();

  submitAttempt(answers: Record<string, number>): PlacementResult {
    let earnedWeight = 0;
    let totalWeight = 0;
    let correctCount = 0;

    const skillBuckets: Record<PlacementSkill, { correct: number; total: number }> = {
      grammar: { correct: 0, total: 0 },
      vocabulary: { correct: 0, total: 0 },
      reading: { correct: 0, total: 0 },
      usage: { correct: 0, total: 0 },
    };

    for (const q of PLACEMENT_QUESTIONS) {
      totalWeight += q.levelWeight;
      skillBuckets[q.skill].total += 1;
      if (answers[q.id] === q.correctIndex) {
        correctCount += 1;
        earnedWeight += q.levelWeight;
        skillBuckets[q.skill].correct += 1;
      }
    }

    const scorePercent = totalWeight ? Math.round((earnedWeight / totalWeight) * 100) : 0;
    const breakdown: PlacementSkillScore[] = (Object.keys(skillBuckets) as PlacementSkill[]).map((skill) => ({
      skill,
      correct: skillBuckets[skill].correct,
      total: skillBuckets[skill].total,
      percent: skillBuckets[skill].total
        ? Math.round((skillBuckets[skill].correct / skillBuckets[skill].total) * 100)
        : 0,
    }));

    const tier = this.mapTier(scorePercent);
    const result: PlacementResult = {
      ...tier,
      scorePercent,
      correctCount,
      totalCount: PLACEMENT_QUESTIONS.length,
      breakdown,
      completedAt: new Date().toISOString(),
    };

    this.lastResultSignal.set(result);
    this.persist(result);

    this.streak.logActivity('placement', 10, {
      en: `Placement Test (${result.cefrLevel})`,
      ar: `اختبار تحديد المستوى (${result.cefrLevel})`,
    });

    return result;
  }

  clearResult(): void {
    this.lastResultSignal.set(null);
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {}
  }

  private mapTier(scorePercent: number): Omit<
    PlacementResult,
    'scorePercent' | 'correctCount' | 'totalCount' | 'breakdown' | 'completedAt'
  > {
    if (scorePercent >= 85) {
      return {
        cefrLevel: 'C1',
        trackTitle: { en: 'C1 Mastery & IELTS Excellence Track', ar: 'مسار الإتقان C1 والتفوق في الثانوية و IELTS' },
        recommendedStage: 'sec3',
        nextStepSummary: {
          en: 'Outstanding command of syntax and vocabulary! Jump straight into Sec 3 Final Revision lectures, Essay clinics, and C1 Speaking Studio.',
          ar: 'مستوى متميز جداً في القواعد والمفردات! ابدأ مباشرة بمحاضرات المراجعة النهائية للثالث الثانوي وتدريبات التحدث المتقدمة.',
        },
        recommendedLectureFilter: 'exam',
      };
    }
    if (scorePercent >= 65) {
      return {
        cefrLevel: 'B2',
        trackTitle: { en: 'B2 Upper-Intermediate Thanawya Track', ar: 'مسار B2 فوق المتوسط (مسار الثانوية العامة)' },
        recommendedStage: 'sec3',
        nextStepSummary: {
          en: 'Solid core foundation. Focus on complex conditionals, phrasal verbs, and weekly spaced-repetition flashcards to hit 95%+.',
          ar: 'أساس قوي جداً. ركّز على الجمل الشرطية والأفعال المركبة وبطاقات التكرار المتباعد للوصول إلى الدرجة النهائية.',
        },
        recommendedLectureFilter: 'grammar',
      };
    }
    if (scorePercent >= 40) {
      return {
        cefrLevel: 'B1',
        trackTitle: { en: 'B1 Intermediate Fluency Builder', ar: 'مسار B1 المتوسط لبناء الطلاقة والقواعد' },
        recommendedStage: 'sec2',
        nextStepSummary: {
          en: 'Good instincts with room to sharpen tenses and collocations. Start with Unit 1–3 Grammar lectures + daily 20m flashcards.',
          ar: 'بداية جيدة! نوصي بالبدء بمحاضرات الأزمنة والوحدات التأسيسية مع 20 دقيقة يومياً في بطاقات المفردات.',
        },
        recommendedLectureFilter: 'phrasal',
      };
    }
    return {
      cefrLevel: 'A2',
      trackTitle: { en: 'A2 Essential Foundation Track', ar: 'مسار A2 التأسيسي الشامل' },
      recommendedStage: 'prep',
      nextStepSummary: {
        en: 'Welcome aboard! Start with the Foundation Grammar & Pronunciation track — we will build every tense and speaking habit step by step.',
        ar: 'أهلاً بك! ننصحك بالمسار التأسيسي للقواعد والنطق لبناء أساس صلب خطوة بخطوة مع مستر عادل.',
      },
      recommendedLectureFilter: 'phonetics',
    };
  }

  private loadResult(): PlacementResult | null {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) return JSON.parse(raw) as PlacementResult;
      }
    } catch {}
    return null;
  }

  private persist(result: PlacementResult): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(result));
      }
    } catch {}
  }
}
