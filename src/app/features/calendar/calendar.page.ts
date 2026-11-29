import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { LanguageService } from '../../core/i18n/language.service';
import { LocalizePipe } from '../../core/i18n/translate.pipe';
import { CalendarEvent, CalendarEventType, StudyCalendarService } from '../../core/services/study-calendar.service';

type FilterType = 'all' | CalendarEventType;

interface CalendarCell {
  date: Date;
  isoDay: string;
  inMonth: boolean;
  isToday: boolean;
  events: CalendarEvent[];
}

function toLocalDayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

@Component({
  selector: 'app-calendar',
  imports: [FormsModule, RouterLink, DatePipe, LucideAngularModule, LocalizePipe],
  template: `
    <!-- Hero -->
    <section class="banner-gradient relative isolate overflow-hidden text-white">
      <div class="container-page flex flex-col gap-6 py-12 md:flex-row md:items-center md:justify-between md:py-14">
        <div>
          <span class="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 font-display text-xs font-semibold text-white/90 ring-1 ring-white/15">
            <lucide-icon name="calendar" [size]="14" />
            {{ i18n.lang() === 'ar' ? 'جدول المذاكرة الذكي' : 'Smart Study Planner' }}
          </span>
          <h1 class="mt-4 font-display text-[2rem] font-bold leading-tight text-white md:text-display-xl">
            {{ i18n.lang() === 'ar' ? 'التقويم الدراسي والمواعيد النهائية' : 'Study Calendar & Deadlines' }}
          </h1>
          <p class="mt-2 max-w-2xl text-sm text-white/80 md:text-base">
            {{
              i18n.lang() === 'ar'
                ? 'تابع الحصص المباشرة، مواعيد الواجبات، والاختبارات القادمة في مكان واحد حتى لا يفوتك أي درس.'
                : 'Track all your live sessions, homework deadlines, and quiz schedules in one place so you never miss a class.'
            }}
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-3">
          <div class="rounded-card-lg border border-white/15 bg-white/10 px-5 py-3 text-center backdrop-blur">
            <p class="font-display text-2xl font-extrabold text-gold">{{ calendar.upcomingCount() }}</p>
            <p class="text-xs text-white/80">{{ i18n.lang() === 'ar' ? 'مهام قادمة' : 'Upcoming Tasks' }}</p>
          </div>
          <button type="button" (click)="showForm.set(!showForm())" class="btn btn-light">
            <lucide-icon name="calendar-plus" [size]="16" />
            {{ i18n.lang() === 'ar' ? 'إضافة موعد مذاكرة' : 'Add Study Deadline' }}
          </button>
        </div>
      </div>
    </section>

    <section class="container-page space-y-6 py-8 md:py-10">
      <!-- Add Custom Reminder Form -->
      @if (showForm()) {
        <form (ngSubmit)="addDeadline()" class="card border-s-4 border-s-primary p-5 sm:p-6">
          <div class="flex items-center justify-between gap-3 mb-4">
            <h2 class="font-display text-base font-bold text-ink">
              {{ i18n.lang() === 'ar' ? 'إضافة واجب أو تذكير مذاكرة' : 'Add Homework or Study Reminder' }}
            </h2>
            <button type="button" (click)="showForm.set(false)" class="btn btn-ghost btn-sm">
              <lucide-icon name="x" [size]="16" />
            </button>
          </div>
          <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label class="block sm:col-span-2">
              <span class="field-label">{{ i18n.lang() === 'ar' ? 'العنوان' : 'Title' }}</span>
              <input class="input input-plain" [(ngModel)]="newTitle" name="title" required
                [placeholder]="i18n.lang() === 'ar' ? 'مثال: مراجعة كلمات الوحدة 3' : 'e.g. Revise Unit 3 Vocabulary'" />
            </label>
            <label class="block">
              <span class="field-label">{{ i18n.lang() === 'ar' ? 'النوع' : 'Type' }}</span>
              <select class="input input-plain" [(ngModel)]="newType" name="type">
                <option value="homework">{{ i18n.lang() === 'ar' ? 'واجب منزلي' : 'Homework' }}</option>
                <option value="study">{{ i18n.lang() === 'ar' ? 'جلسة مذاكرة' : 'Study Session' }}</option>
                <option value="quiz">{{ i18n.lang() === 'ar' ? 'اختبار' : 'Quiz Prep' }}</option>
              </select>
            </label>
            <div class="grid grid-cols-2 gap-2">
              <label class="block">
                <span class="field-label">{{ i18n.lang() === 'ar' ? 'التاريخ' : 'Date' }}</span>
                <input type="date" class="input input-plain" [(ngModel)]="newDate" name="date" required />
              </label>
              <label class="block">
                <span class="field-label">{{ i18n.lang() === 'ar' ? 'الوقت' : 'Time' }}</span>
                <input type="time" class="input input-plain" [(ngModel)]="newTime" name="time" />
              </label>
            </div>
          </div>
          <div class="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <input class="input input-plain flex-1" [(ngModel)]="newDesc" name="desc"
              [placeholder]="i18n.lang() === 'ar' ? 'ملاحظات إضافية (اختياري)' : 'Optional notes or page numbers'" />
            <button type="submit" class="btn btn-primary shrink-0">
              <lucide-icon name="plus" [size]="16" />
              {{ i18n.lang() === 'ar' ? 'حفظ في التقويم' : 'Save to Calendar' }}
            </button>
          </div>
        </form>
      }

      <!-- Filter Tabs -->
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div class="inline-flex flex-wrap gap-1 rounded-full border border-line bg-white p-1">
          @for (f of filters; track f.id) {
            <button type="button" (click)="filter.set(f.id)"
              class="rounded-full px-4 py-1.5 font-display text-xs font-semibold transition sm:text-sm"
              [class]="filter() === f.id ? 'bg-primary text-white shadow-btn' : 'text-ink-body hover:bg-surface-tint'">
              {{ i18n.lang() === 'ar' ? f.ar : f.en }}
            </button>
          }
        </div>

        <div class="flex items-center gap-2">
          <button type="button" (click)="shiftMonth(-1)" class="btn btn-soft btn-sm" aria-label="Previous month">
            <lucide-icon name="chevron-right" [size]="16" class="rotate-180 rtl:rotate-0" />
          </button>
          <span class="min-w-[140px] text-center font-display text-sm font-bold text-ink">
            {{ monthDate() | date: 'MMMM yyyy' : 'Africa/Cairo' : i18n.lang() }}
          </span>
          <button type="button" (click)="shiftMonth(1)" class="btn btn-soft btn-sm" aria-label="Next month">
            <lucide-icon name="chevron-right" [size]="16" class="flip-rtl" />
          </button>
          <button type="button" (click)="goToday()" class="btn btn-soft btn-sm text-xs">
            {{ i18n.lang() === 'ar' ? 'اليوم' : 'Today' }}
          </button>
        </div>
      </div>

      <!-- Main Grid: Monthly Calendar + Selected Day / Upcoming Agenda -->
      <div class="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <!-- Monthly Grid -->
        <div class="card overflow-hidden p-4 sm:p-6">
          <div class="grid grid-cols-7 gap-1 border-b border-line/70 pb-2 text-center font-display text-xs font-bold text-ink-muted">
            @for (d of weekDays(); track d) {
              <div class="py-1">{{ d }}</div>
            }
          </div>
          <div class="mt-2 grid grid-cols-7 gap-1.5">
            @for (cell of monthCells(); track cell.isoDay) {
              <button
                type="button"
                (click)="selectedDay.set(cell.isoDay)"
                class="flex min-h-[74px] flex-col items-start rounded-card border p-1.5 text-start transition sm:min-h-[92px] sm:p-2"
                [class]="
                  selectedDay() === cell.isoDay
                    ? 'border-primary bg-surface-tint ring-1 ring-primary'
                    : cell.isToday
                      ? 'border-gold bg-gold-soft/30'
                      : cell.inMonth
                        ? 'border-line/60 bg-white hover:border-primary/40'
                        : 'border-transparent bg-surface-warm/40 text-ink-muted/60'
                "
              >
                <span class="font-display text-xs font-bold" [class]="cell.isToday ? 'text-primary' : ''">
                  {{ cell.date.getDate() }}
                </span>
                <div class="mt-1 flex w-full flex-col gap-1 overflow-hidden">
                  @for (ev of cell.events.slice(0, 2); track ev.id) {
                    <span
                      class="truncate rounded px-1 py-0.5 text-[0.625rem] font-semibold leading-tight"
                      [class]="badgeTone(ev)"
                      [class.line-through]="ev.completed"
                    >
                      {{ ev.title | loc }}
                    </span>
                  }
                  @if (cell.events.length > 2) {
                    <span class="text-[0.625rem] font-bold text-primary">+{{ cell.events.length - 2 }}</span>
                  }
                </div>
              </button>
            }
          </div>
        </div>

        <!-- Agenda Sidebar -->
        <aside class="space-y-4">
          <div class="card p-5">
            <div class="flex items-center justify-between gap-2 border-b border-line/70 pb-3">
              <h2 class="font-display text-base font-bold text-ink">
                {{ i18n.lang() === 'ar' ? 'جدول اليوم المحدد' : 'Selected Day Schedule' }}
              </h2>
              <span class="tag tone-brand text-xs">{{ selectedDay() }}</span>
            </div>

            <div class="mt-4 space-y-3">
              @for (ev of selectedDayEvents(); track ev.id) {
                <div class="rounded-card border border-line/70 bg-surface-warm/50 p-3.5 transition">
                  <div class="flex items-start justify-between gap-2">
                    <span class="tag text-[0.6875rem]" [class]="badgeTone(ev)">{{ typeLabel(ev.type) }}</span>
                    <span class="text-xs font-semibold tabular-nums text-ink-muted">
                      {{ ev.startsAt | date: 'shortTime' : 'Africa/Cairo' }}
                    </span>
                  </div>
                  <p class="mt-2 font-display text-sm font-bold text-ink" [class.line-through]="ev.completed">
                    {{ ev.title | loc }}
                  </p>
                  @if ((ev.description | loc)) {
                    <p class="mt-1 text-xs text-ink-body">{{ ev.description | loc }}</p>
                  }
                  <div class="mt-3 flex flex-wrap items-center gap-2">
                    <button type="button" (click)="calendar.toggleCompleted(ev.id)" class="btn btn-soft btn-sm text-xs">
                      <lucide-icon [name]="ev.completed ? 'check-check' : 'check'" [size]="13" />
                      {{ ev.completed ? (i18n.lang() === 'ar' ? 'مكتمل' : 'Done') : (i18n.lang() === 'ar' ? 'تم الإنجاز' : 'Mark Done') }}
                    </button>
                    <button type="button" (click)="calendar.downloadIcs(ev, i18n.lang())" class="btn btn-soft btn-sm text-xs"
                      [title]="i18n.lang() === 'ar' ? 'تنزيل للتقويم' : 'Export .ics'">
                      <lucide-icon name="download" [size]="13" />
                      .ICS
                    </button>
                    @if (ev.route) {
                      <a [routerLink]="ev.route" class="btn btn-primary btn-sm text-xs">
                        {{ i18n.lang() === 'ar' ? 'فتح' : 'Open' }}
                      </a>
                    }
                    @if (ev.custom) {
                      <button type="button" (click)="calendar.deleteCustomDeadline(ev.id)" class="btn btn-ghost btn-sm text-danger text-xs">
                        <lucide-icon name="trash-2" [size]="13" />
                      </button>
                    }
                  </div>
                </div>
              } @empty {
                <p class="py-6 text-center text-sm text-ink-muted">
                  {{ i18n.lang() === 'ar' ? 'لا توجد مواعيد في هذا اليوم.' : 'No sessions or deadlines scheduled for this day.' }}
                </p>
              }
            </div>
          </div>

          <!-- Upcoming List -->
          <div class="card p-5">
            <h2 class="font-display text-base font-bold text-ink mb-3">
              {{ i18n.lang() === 'ar' ? 'المواعيد القادمة' : 'All Upcoming Deadlines' }}
            </h2>
            <div class="space-y-2.5 max-h-[340px] overflow-y-auto pe-1">
              @for (ev of upcomingEvents(); track ev.id) {
                <div (click)="focusEvent(ev)"
                  class="flex cursor-pointer items-center justify-between gap-3 rounded-card border border-line/60 bg-white p-3 transition hover:border-primary/40 hover:bg-surface-warm">
                  <div class="min-w-0">
                    <div class="flex items-center gap-1.5">
                      <span class="h-2 w-2 rounded-full" [class]="dotTone(ev)"></span>
                      <p class="truncate font-display text-xs font-bold text-ink" [class.line-through]="ev.completed">
                        {{ ev.title | loc }}
                      </p>
                    </div>
                    <p class="mt-0.5 text-[0.6875rem] text-ink-muted">
                      {{ ev.startsAt | date: 'EEE, d MMM · h:mm a' : 'Africa/Cairo' : i18n.lang() }}
                    </p>
                  </div>
                  <lucide-icon name="chevron-right" [size]="14" class="shrink-0 text-ink-muted flip-rtl" />
                </div>
              }
            </div>
          </div>
        </aside>
      </div>
    </section>
  `,
})
export class CalendarPage {
  protected readonly calendar = inject(StudyCalendarService);
  protected readonly i18n = inject(LanguageService);

  protected readonly filter = signal<FilterType>('all');
  protected readonly showForm = signal(false);
  protected readonly monthDate = signal(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  protected readonly selectedDay = signal(toLocalDayKey(new Date()));

  protected newTitle = '';
  protected newDesc = '';
  protected newType: CalendarEventType = 'homework';
  protected newDate = toLocalDayKey(new Date());
  protected newTime = '19:00';

  protected readonly filters: Array<{ id: FilterType; en: string; ar: string }> = [
    { id: 'all', en: 'All Events', ar: 'الكل' },
    { id: 'live', en: 'Live Sessions', ar: 'الحصص المباشرة' },
    { id: 'homework', en: 'Homework', ar: 'الواجبات' },
    { id: 'quiz', en: 'Quizzes', ar: 'الاختبارات' },
    { id: 'study', en: 'Study Plan', ar: 'خطة المذاكرة' },
  ];

  protected readonly weekDays = computed(() =>
    this.i18n.lang() === 'ar'
      ? ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
      : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  );

  protected readonly filteredEvents = computed(() => {
    const f = this.filter();
    const list = this.calendar.events();
    return f === 'all' ? list : list.filter((e) => e.type === f);
  });

  protected readonly monthCells = computed<CalendarCell[]>(() => {
    const base = this.monthDate();
    const year = base.getFullYear();
    const month = base.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = firstDay.getDay();
    const gridStart = new Date(year, month, 1 - startOffset);
    const todayKey = toLocalDayKey(new Date());

    const byDay = new Map<string, CalendarEvent[]>();
    for (const ev of this.filteredEvents()) {
      const key = toLocalDayKey(new Date(ev.startsAt));
      const arr = byDay.get(key) ?? [];
      arr.push(ev);
      byDay.set(key, arr);
    }

    const cells: CalendarCell[] = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      const isoDay = toLocalDayKey(d);
      cells.push({
        date: d,
        isoDay,
        inMonth: d.getMonth() === month,
        isToday: isoDay === todayKey,
        events: byDay.get(isoDay) ?? [],
      });
    }
    return cells;
  });

  protected readonly selectedDayEvents = computed(() => {
    const day = this.selectedDay();
    return this.filteredEvents().filter((e) => toLocalDayKey(new Date(e.startsAt)) === day);
  });

  protected readonly upcomingEvents = computed(() =>
    this.filteredEvents().filter((e) => !e.completed).slice(0, 10)
  );

  protected shiftMonth(delta: number): void {
    const cur = this.monthDate();
    this.monthDate.set(new Date(cur.getFullYear(), cur.getMonth() + delta, 1));
  }

  protected goToday(): void {
    const now = new Date();
    this.monthDate.set(new Date(now.getFullYear(), now.getMonth(), 1));
    this.selectedDay.set(toLocalDayKey(now));
  }

  protected focusEvent(ev: CalendarEvent): void {
    const d = new Date(ev.startsAt);
    this.monthDate.set(new Date(d.getFullYear(), d.getMonth(), 1));
    this.selectedDay.set(toLocalDayKey(d));
  }

  protected addDeadline(): void {
    if (!this.newTitle.trim() || !this.newDate) return;
    this.calendar.addCustomDeadline({
      title: this.newTitle,
      description: this.newDesc,
      date: this.newDate,
      time: this.newTime,
      type: this.newType,
    });
    this.selectedDay.set(this.newDate);
    this.newTitle = '';
    this.newDesc = '';
    this.showForm.set(false);
  }

  protected badgeTone(ev: CalendarEvent): string {
    switch (ev.type) {
      case 'live':
        return 'bg-red-100 text-red-800';
      case 'homework':
        return 'bg-amber-100 text-amber-800';
      case 'quiz':
        return 'bg-emerald-100 text-emerald-800';
      default:
        return 'bg-sky-100 text-sky-800';
    }
  }

  protected dotTone(ev: CalendarEvent): string {
    switch (ev.type) {
      case 'live':
        return 'bg-red-500';
      case 'homework':
        return 'bg-amber-500';
      case 'quiz':
        return 'bg-emerald-500';
      default:
        return 'bg-sky-500';
    }
  }

  protected typeLabel(type: CalendarEventType): string {
    const ar = this.i18n.lang() === 'ar';
    switch (type) {
      case 'live':
        return ar ? 'بث مباشر' : 'Live Session';
      case 'homework':
        return ar ? 'واجب' : 'Homework';
      case 'quiz':
        return ar ? 'اختبار' : 'Quiz';
      default:
        return ar ? 'مذاكرة' : 'Study';
    }
  }
}
