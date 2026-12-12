import { computed, Injectable, signal } from '@angular/core';
import { LocalizedText } from '../models/localized';

export type StreakActivityKind = 'lecture' | 'flashcard' | 'quiz' | 'speaking' | 'placement';

export interface StreakActivityLog {
  id: string;
  kind: StreakActivityKind;
  label: LocalizedText;
  minutes: number;
  at: string;
}

export interface DayGoalEntry {
  date: string; // YYYY-MM-DD
  minutes: number;
  goalMet: boolean;
}

interface StreakStorageState {
  targetMinutes: number;
  currentStreak: number;
  bestStreak: number;
  freezeAvailable: boolean;
  history: DayGoalEntry[];
  todayLogs: StreakActivityLog[];
  lastUpdatedDate: string;
}

const STORAGE_KEY = 'mutqin_study_streak_v1';

function todayIsoDate(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function isoDateDaysAgo(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function buildInitialState(): StreakStorageState {
  const today = todayIsoDate();
  const history: DayGoalEntry[] = [
    { date: isoDateDaysAgo(6), minutes: 35, goalMet: true },
    { date: isoDateDaysAgo(5), minutes: 40, goalMet: true },
    { date: isoDateDaysAgo(4), minutes: 30, goalMet: true },
    { date: isoDateDaysAgo(3), minutes: 50, goalMet: true },
    { date: isoDateDaysAgo(2), minutes: 32, goalMet: true },
    { date: isoDateDaysAgo(1), minutes: 45, goalMet: true },
    { date: today, minutes: 12, goalMet: false },
  ];
  return {
    targetMinutes: 30,
    currentStreak: 6,
    bestStreak: 14,
    freezeAvailable: true,
    history,
    todayLogs: [
      {
        id: 'init_1',
        kind: 'lecture',
        label: { en: 'Watched Unit 5 Grammar Preview', ar: 'مشاهدة تمهيد قواعد الوحدة 5' },
        minutes: 12,
        at: new Date().toISOString(),
      },
    ],
    lastUpdatedDate: today,
  };
}

/** PBI-33: Manages daily study goal (minutes/day), streak tracking, and 7-day consistency history. */
@Injectable({ providedIn: 'root' })
export class StudyStreakService {
  private readonly state = signal<StreakStorageState>(this.loadState());

  readonly targetMinutes = computed(() => this.state().targetMinutes);
  readonly currentStreak = computed(() => this.state().currentStreak);
  readonly bestStreak = computed(() => this.state().bestStreak);
  readonly freezeAvailable = computed(() => this.state().freezeAvailable);
  readonly todayLogs = computed(() => this.state().todayLogs);
  readonly weekHistory = computed(() => this.state().history);

  readonly todayMinutes = computed(() => {
    const today = todayIsoDate();
    return this.state().history.find((h) => h.date === today)?.minutes ?? 0;
  });

  readonly goalPercent = computed(() => {
    const target = this.state().targetMinutes || 30;
    return Math.min(100, Math.round((this.todayMinutes() / target) * 100));
  });

  readonly goalMetToday = computed(() => this.todayMinutes() >= this.state().targetMinutes);

  readonly remainingMinutes = computed(() =>
    Math.max(0, this.state().targetMinutes - this.todayMinutes())
  );

  setDailyGoal(minutes: number): void {
    const clamped = Math.max(10, Math.min(180, Math.round(minutes)));
    this.state.update((prev) => {
      const today = todayIsoDate();
      const wasMet = prev.history.find((h) => h.date === today)?.goalMet ?? false;
      const history = prev.history.map((h) =>
        h.date === today ? { ...h, goalMet: h.minutes >= clamped } : h
      );
      const isMet = history.find((h) => h.date === today)?.goalMet ?? false;
      let streak = prev.currentStreak;
      if (!wasMet && isMet) streak += 1;
      if (wasMet && !isMet && streak > 0) streak -= 1;
      const bestStreak = Math.max(prev.bestStreak, streak);
      return { ...prev, targetMinutes: clamped, history, currentStreak: streak, bestStreak };
    });
    this.persist();
  }

  logActivity(kind: StreakActivityKind, minutes: number, label: LocalizedText): void {
    const mins = Math.max(1, Math.round(minutes));
    const today = todayIsoDate();
    const entry: StreakActivityLog = {
      id: 'act_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      kind,
      label,
      minutes: mins,
      at: new Date().toISOString(),
    };

    this.state.update((prev) => {
      const existingToday = prev.history.find((h) => h.date === today);
      const wasMet = existingToday?.goalMet ?? false;
      const newMinutes = (existingToday?.minutes ?? 0) + mins;
      const isMet = newMinutes >= prev.targetMinutes;

      const history = existingToday
        ? prev.history.map((h) => (h.date === today ? { ...h, minutes: newMinutes, goalMet: isMet } : h))
        : [...prev.history.slice(-6), { date: today, minutes: newMinutes, goalMet: isMet }];

      const currentStreak = !wasMet && isMet ? prev.currentStreak + 1 : prev.currentStreak;
      const bestStreak = Math.max(prev.bestStreak, currentStreak);

      return {
        ...prev,
        history,
        currentStreak,
        bestStreak,
        todayLogs: [entry, ...prev.todayLogs].slice(0, 20),
        lastUpdatedDate: today,
      };
    });
    this.persist();
  }

  private loadState(): StreakStorageState {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as StreakStorageState;
          const today = todayIsoDate();
          if (parsed && Array.isArray(parsed.history) && parsed.targetMinutes) {
            if (parsed.lastUpdatedDate !== today) {
              // Roll forward into today cleanly while preserving prior streak days
              const hasToday = parsed.history.some((h) => h.date === today);
              const history = hasToday
                ? parsed.history
                : [...parsed.history.slice(-6), { date: today, minutes: 0, goalMet: false }];
              return { ...parsed, history, todayLogs: [], lastUpdatedDate: today };
            }
            return parsed;
          }
        }
      }
    } catch {}
    return buildInitialState();
  }

  private persist(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state()));
      }
    } catch {}
  }
}
