import { computed, inject, Injectable, signal } from '@angular/core';
import { AdminService } from '../data/admin.service';
import { AuthService } from '../data/auth.service';
import { LocalizedText } from '../models/localized';

export type CalendarEventType = 'live' | 'homework' | 'quiz' | 'study';

export interface CalendarEvent {
  id: string;
  type: CalendarEventType;
  title: LocalizedText;
  description: LocalizedText;
  startsAt: string; // ISO string
  durationMin: number;
  completed: boolean;
  custom?: boolean;
  route?: string[];
  statusLabel?: LocalizedText;
}

interface StoredDeadline {
  id: string;
  type: CalendarEventType;
  title: string;
  description: string;
  startsAt: string;
  durationMin: number;
  completed: boolean;
}

const DEADLINES_KEY_PREFIX = 'mutqin_study_deadlines_';
const COMPLETED_KEY_PREFIX = 'mutqin_study_completed_';

function addDaysIso(daysOffset: number, hour: number, minute = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

const DEFAULT_DEADLINES: Array<{
  id: string;
  type: CalendarEventType;
  title: LocalizedText;
  description: LocalizedText;
  dayOffset: number;
  hour: number;
  durationMin: number;
  route: string[];
}> = [
  {
    id: 'hw-collocations',
    type: 'homework',
    title: { en: 'Unit 1 Homework: Make vs Do Sheet', ar: 'واجب الوحدة 1: ورقة عمل Make و Do' },
    description: {
      en: 'Complete 20 practice sentences after watching Unit 1 lecture.',
      ar: 'أكمل 20 جملة تدريبية بعد مشاهدة محاضرة الوحدة الأولى.',
    },
    dayOffset: 1,
    hour: 20,
    durationMin: 45,
    route: ['/lectures'],
  },
  {
    id: 'qz-reported-speech',
    type: 'quiz',
    title: { en: 'Quiz Deadline: Reported Speech Mastery', ar: 'موعد اختبار: إتقان الكلام المنقول' },
    description: {
      en: 'Timed 15-question quiz covering backshift and indirect questions.',
      ar: 'اختبار محدد بوقت من 15 سؤالًا عن تحويل الأزمنة والأسئلة غير المباشرة.',
    },
    dayOffset: 2,
    hour: 21,
    durationMin: 30,
    route: ['/quizzes'],
  },
  {
    id: 'hw-essay-draft',
    type: 'homework',
    title: { en: 'Thanawya Essay Structure Drill', ar: 'تدريب كتابة المقال للثانوية العامة' },
    description: {
      en: 'Review persuasive connectors and write a 180-word paragraph.',
      ar: 'مراجعة الروابط الإقناعية وكتابة فقرة من 180 كلمة.',
    },
    dayOffset: 4,
    hour: 19,
    durationMin: 40,
    route: ['/lectures'],
  },
  {
    id: 'qz-exam-sim',
    type: 'quiz',
    title: { en: 'Weekly Comprehensive Mock Quiz', ar: 'الاختبار الأسبوعي الشامل' },
    description: {
      en: 'Full grammar, vocabulary, and comprehension revision test.',
      ar: 'مراجعة شاملة للقواعد والمفردات والفهم.',
    },
    dayOffset: 6,
    hour: 18,
    durationMin: 45,
    route: ['/quizzes'],
  },
];

@Injectable({ providedIn: 'root' })
export class StudyCalendarService {
  private readonly admin = inject(AdminService);
  private readonly auth = inject(AuthService);

  private readonly customDeadlines = signal<StoredDeadline[]>([]);
  private readonly completedIds = signal<string[]>([]);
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
      const rawCustom = localStorage.getItem(DEADLINES_KEY_PREFIX + uid);
      this.customDeadlines.set(rawCustom ? JSON.parse(rawCustom) : []);
      const rawDone = localStorage.getItem(COMPLETED_KEY_PREFIX + uid);
      this.completedIds.set(rawDone ? JSON.parse(rawDone) : []);
    } catch {
      this.customDeadlines.set([]);
      this.completedIds.set([]);
    }
  }

  readonly events = computed<CalendarEvent[]>(() => {
    const doneSet = new Set(this.completedIds());

    const liveEvents: CalendarEvent[] = this.admin.liveClasses().map((live) => ({
      id: `live-${live.id}`,
      type: 'live',
      title: live.title,
      description: live.description,
      startsAt: live.startsAt,
      durationMin: live.durationMin,
      completed: live.status === 'ended' || doneSet.has(`live-${live.id}`),
      route: ['/live', live.id],
      statusLabel:
        live.status === 'live'
          ? { en: 'Live Now', ar: 'مباشر الآن' }
          : live.status === 'ended'
            ? { en: 'Ended', ar: 'انتهت' }
            : { en: 'Upcoming Live', ar: 'بث قادم' },
    }));

    const defaultEvents: CalendarEvent[] = DEFAULT_DEADLINES.map((d) => ({
      id: d.id,
      type: d.type,
      title: d.title,
      description: d.description,
      startsAt: addDaysIso(d.dayOffset, d.hour, 0),
      durationMin: d.durationMin,
      completed: doneSet.has(d.id),
      route: d.route,
    }));

    const customEvents: CalendarEvent[] = this.customDeadlines().map((c) => ({
      id: c.id,
      type: c.type,
      title: { en: c.title, ar: c.title },
      description: { en: c.description, ar: c.description },
      startsAt: c.startsAt,
      durationMin: c.durationMin,
      completed: c.completed || doneSet.has(c.id),
      custom: true,
    }));

    return [...liveEvents, ...defaultEvents, ...customEvents].sort(
      (a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()
    );
  });

  readonly upcomingCount = computed(
    () => this.events().filter((e) => !e.completed && new Date(e.startsAt).getTime() >= Date.now() - 3600_000).length
  );

  addCustomDeadline(input: {
    title: string;
    description?: string;
    date: string;
    time: string;
    type: CalendarEventType;
    durationMin?: number;
  }): void {
    this.ensureLoaded();
    const cleanTitle = input.title.trim();
    if (!cleanTitle || !input.date) return;
    const iso = new Date(`${input.date}T${input.time || '18:00'}:00`).toISOString();
    const item: StoredDeadline = {
      id: `custom-${Date.now()}`,
      type: input.type,
      title: cleanTitle,
      description: (input.description || '').trim(),
      startsAt: iso,
      durationMin: input.durationMin || 45,
      completed: false,
    };
    const next = [...this.customDeadlines(), item];
    this.customDeadlines.set(next);
    this.persistCustom(next);
  }

  toggleCompleted(eventId: string): void {
    this.ensureLoaded();
    const custom = this.customDeadlines();
    const customIdx = custom.findIndex((c) => c.id === eventId);
    if (customIdx !== -1) {
      const next = custom.map((c) => (c.id === eventId ? { ...c, completed: !c.completed } : c));
      this.customDeadlines.set(next);
      this.persistCustom(next);
      return;
    }
    const current = this.completedIds();
    const next = current.includes(eventId) ? current.filter((id) => id !== eventId) : [...current, eventId];
    this.completedIds.set(next);
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(COMPLETED_KEY_PREFIX + this.userId(), JSON.stringify(next));
      } catch {}
    }
  }

  deleteCustomDeadline(eventId: string): void {
    this.ensureLoaded();
    const next = this.customDeadlines().filter((c) => c.id !== eventId);
    this.customDeadlines.set(next);
    this.persistCustom(next);
  }

  downloadIcs(ev: CalendarEvent, lang: 'en' | 'ar'): void {
    const start = new Date(ev.startsAt);
    const end = new Date(start.getTime() + ev.durationMin * 60_000);
    const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
    const summary = ev.title[lang] || ev.title.en;
    const desc = ev.description[lang] || ev.description.en;
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Mr Adel Mostafa Academy//Study Calendar//EN',
      'BEGIN:VEVENT',
      `UID:${ev.id}@mutqin-english`,
      `DTSTAMP:${fmt(new Date())}`,
      `DTSTART:${fmt(start)}`,
      `DTEND:${fmt(end)}`,
      `SUMMARY:${summary}`,
      `DESCRIPTION:${desc.replace(/\n/g, '\\n')}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${ev.id}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  }

  private persistCustom(list: StoredDeadline[]): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(DEADLINES_KEY_PREFIX + this.userId(), JSON.stringify(list));
    } catch {}
  }
}
