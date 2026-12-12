import { computed, Injectable, signal } from '@angular/core';
import { LocalizedText } from '../models/localized';

export interface RetentionBucket {
  label: string; // e.g. '0–10%'
  retentionPercent: number; // 0-100
  replays: number;
  pauses: number;
}

export interface LectureEngagementMetric {
  lectureId: string;
  title: LocalizedText;
  stage: string;
  durationMin: number;
  totalViews: number;
  avgCompletionPercent: number;
  dropOffBucketIndex: number; // 0..9
  dropOffTimestampLabel: string;
  dropOffReason: LocalizedText;
  recommendation: LocalizedText;
  buckets: RetentionBucket[];
}

const STORAGE_KEY = 'mutqin_lecture_engagement_v1';

const SEED_METRICS: LectureEngagementMetric[] = [
  {
    lectureId: 'featured',
    title: {
      en: 'Mastering Conditionals & Past Habits (Unit 5)',
      ar: 'إتقان الجمل الشرطية وعادات الماضي (الوحدة 5)',
    },
    stage: 'sec3',
    durationMin: 42,
    totalViews: 1420,
    avgCompletionPercent: 79,
    dropOffBucketIndex: 6,
    dropOffTimestampLabel: '25:10 – 29:20 (60–70%)',
    dropOffReason: {
      en: 'Noticeable 14% viewer drop during rapid 3rd-conditional inversion slides without worked examples.',
      ar: 'انخفاض بنسبة 14% في التركيز أثناء شرح قلب الجملة الشرطية الثالثة دون أمثلة تطبيقية مباشرة.',
    },
    recommendation: {
      en: 'Insert a 60-second poll or quick translation trap example around 25:00 to recapture attention.',
      ar: 'أضف سؤالاً تفاعلياً قصيراً أو مثالاً على أخطاء الترجمة عند الدقيقة 25:00 لتجديد انتباه الطلاب.',
    },
    buckets: [
      { label: '0–10%', retentionPercent: 100, replays: 22, pauses: 14 },
      { label: '10–20%', retentionPercent: 95, replays: 41, pauses: 25 },
      { label: '20–30%', retentionPercent: 91, replays: 58, pauses: 30 },
      { label: '30–40%', retentionPercent: 87, replays: 34, pauses: 28 },
      { label: '40–50%', retentionPercent: 84, replays: 47, pauses: 39 },
      { label: '50–60%', retentionPercent: 81, replays: 62, pauses: 45 },
      { label: '60–70%', retentionPercent: 67, replays: 95, pauses: 78 },
      { label: '70–80%', retentionPercent: 62, replays: 51, pauses: 42 },
      { label: '80–90%', retentionPercent: 58, replays: 36, pauses: 22 },
      { label: '90–100%', retentionPercent: 54, replays: 29, pauses: 16 },
    ],
  },
  {
    lectureId: 'l2',
    title: {
      en: 'Reported Speech & Academic Reporting Verbs',
      ar: 'الكلام المنقول وأفعال التقرير الأكاديمية',
    },
    stage: 'sec3',
    durationMin: 38,
    totalViews: 1185,
    avgCompletionPercent: 84,
    dropOffBucketIndex: 7,
    dropOffTimestampLabel: '26:30 – 30:20 (70–80%)',
    dropOffReason: {
      en: 'High replay spike alongside a slight 9% drop while switching tense backshift tables.',
      ar: 'ارتفاع في إعادة التشغيل مع انخفاض 9% عند جدول تحويل الأزمنة.',
    },
    recommendation: {
      en: 'Link the downloadable backshift cheat-sheet PDF directly at minute 26:30.',
      ar: 'اربط ملخص PDF لتحويل الأزمنة مباشرة عند الدقيقة 26:30.',
    },
    buckets: [
      { label: '0–10%', retentionPercent: 100, replays: 18, pauses: 12 },
      { label: '10–20%', retentionPercent: 96, replays: 28, pauses: 19 },
      { label: '20–30%', retentionPercent: 93, replays: 31, pauses: 21 },
      { label: '30–40%', retentionPercent: 90, replays: 44, pauses: 32 },
      { label: '40–50%', retentionPercent: 88, replays: 39, pauses: 27 },
      { label: '50–60%', retentionPercent: 85, replays: 48, pauses: 35 },
      { label: '60–70%', retentionPercent: 81, replays: 64, pauses: 46 },
      { label: '70–80%', retentionPercent: 72, replays: 89, pauses: 61 },
      { label: '80–90%', retentionPercent: 69, replays: 40, pauses: 24 },
      { label: '90–100%', retentionPercent: 66, replays: 24, pauses: 14 },
    ],
  },
  {
    lectureId: 'l3',
    title: {
      en: 'Phonetics Lab: Mastering English Vowel Contrasts',
      ar: 'معمل الصوتيات: إتقان الحروف المتحركة في الإنجليزية',
    },
    stage: 'sec2',
    durationMin: 28,
    totalViews: 960,
    avgCompletionPercent: 68,
    dropOffBucketIndex: 4,
    dropOffTimestampLabel: '11:10 – 14:00 (40–50%)',
    dropOffReason: {
      en: 'Students lose attention during IPA chart theory before interactive pronunciation practice starts.',
      ar: 'يفقد الطلاب التركيز في الجزء النظري للرموز الصوتية قبل بدء النطق العملي.',
    },
    recommendation: {
      en: 'Move the Speaking Lab drill earlier in the lesson so students practice out loud within the first 10 minutes.',
      ar: 'قدّم تمرين معمل التحدث ليكون ضمن أول 10 دقائق من المحاضرة لزيادة التفاعل.',
    },
    buckets: [
      { label: '0–10%', retentionPercent: 100, replays: 20, pauses: 15 },
      { label: '10–20%', retentionPercent: 92, replays: 36, pauses: 28 },
      { label: '20–30%', retentionPercent: 86, replays: 45, pauses: 31 },
      { label: '30–40%', retentionPercent: 79, replays: 52, pauses: 44 },
      { label: '40–50%', retentionPercent: 61, replays: 74, pauses: 68 },
      { label: '50–60%', retentionPercent: 56, replays: 41, pauses: 39 },
      { label: '60–70%', retentionPercent: 52, replays: 30, pauses: 24 },
      { label: '70–80%', retentionPercent: 49, replays: 25, pauses: 18 },
      { label: '80–90%', retentionPercent: 46, replays: 19, pauses: 13 },
      { label: '90–100%', retentionPercent: 43, replays: 14, pauses: 9 },
    ],
  },
  {
    lectureId: 'l4',
    title: {
      en: 'High-Yield Phrasal Verbs & Preposition Traps',
      ar: 'الأفعال المركبة وفخاخ حروف الجر في الامتحان',
    },
    stage: 'sec3',
    durationMin: 34,
    totalViews: 1590,
    avgCompletionPercent: 88,
    dropOffBucketIndex: 8,
    dropOffTimestampLabel: '27:10 – 30:35 (80–90%)',
    dropOffReason: {
      en: 'Exceptionally strong engagement throughout; mild fatigue only in final rapid-fire recap.',
      ar: 'تفاعل مرتفع جداً طوال المحاضرة مع تراجع طفيف فقط في الملخص السريع النهائي.',
    },
    recommendation: {
      en: 'Great template! Reuse this visual story pacing and direct quiz tie-in across other units.',
      ar: 'نموذج ممتاز! يُنصح بتكرار نفس أسلوب السرد والربط الفوري بالاختبار في بقية الوحدات.',
    },
    buckets: [
      { label: '0–10%', retentionPercent: 100, replays: 25, pauses: 11 },
      { label: '10–20%', retentionPercent: 98, replays: 33, pauses: 17 },
      { label: '20–30%', retentionPercent: 96, replays: 42, pauses: 22 },
      { label: '30–40%', retentionPercent: 93, replays: 51, pauses: 29 },
      { label: '40–50%', retentionPercent: 91, replays: 59, pauses: 34 },
      { label: '50–60%', retentionPercent: 89, replays: 63, pauses: 38 },
      { label: '60–70%', retentionPercent: 86, replays: 54, pauses: 31 },
      { label: '70–80%', retentionPercent: 83, replays: 47, pauses: 26 },
      { label: '80–90%', retentionPercent: 75, replays: 38, pauses: 22 },
      { label: '90–100%', retentionPercent: 72, replays: 31, pauses: 15 },
    ],
  },
];

/** PBI-34: Lecture engagement & attention retention analytics for Mr. Adel. */
@Injectable({ providedIn: 'root' })
export class LectureAnalyticsService {
  private readonly metricsSignal = signal<LectureEngagementMetric[]>(this.loadMetrics());

  readonly lectures = this.metricsSignal.asReadonly();

  readonly overallCompletionAvg = computed(() => {
    const list = this.metricsSignal();
    if (!list.length) return 0;
    return Math.round(list.reduce((s, m) => s + m.avgCompletionPercent, 0) / list.length);
  });

  readonly totalReplayEvents = computed(() =>
    this.metricsSignal().reduce(
      (sum, lec) => sum + lec.buckets.reduce((bSum, b) => bSum + b.replays, 0),
      0
    )
  );

  readonly lowestRetentionLecture = computed(() => {
    const list = this.metricsSignal();
    return list.reduce(
      (lowest, cur) => (cur.avgCompletionPercent < lowest.avgCompletionPercent ? cur : lowest),
      list[0]
    );
  });

  recordPlayerEvent(
    lectureId: string,
    currentSec: number,
    durationSec: number,
    eventType: 'view' | 'pause' | 'replay'
  ): void {
    const safeDur = durationSec > 0 ? durationSec : 1;
    const ratio = Math.max(0, Math.min(0.99, currentSec / safeDur));
    const bucketIdx = Math.min(9, Math.floor(ratio * 10));

    this.metricsSignal.update((list) =>
      list.map((m) => {
        if (m.lectureId !== lectureId && !(lectureId === 'l1' && m.lectureId === 'featured')) {
          return m;
        }
        const buckets = m.buckets.map((b, idx) => {
          if (idx !== bucketIdx) return b;
          return {
            ...b,
            pauses: eventType === 'pause' ? b.pauses + 1 : b.pauses,
            replays: eventType === 'replay' ? b.replays + 1 : b.replays,
          };
        });
        return {
          ...m,
          totalViews: eventType === 'view' ? m.totalViews + 1 : m.totalViews,
          buckets,
        };
      })
    );
    this.persist();
  }

  private loadMetrics(): LectureEngagementMetric[] {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      }
    } catch {}
    return SEED_METRICS;
  }

  private persist(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.metricsSignal()));
      }
    } catch {}
  }
}
