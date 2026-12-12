import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { LanguageService } from '../../core/i18n/language.service';
import { LocalizePipe } from '../../core/i18n/translate.pipe';
import {
  LectureAnalyticsService,
  LectureEngagementMetric,
} from '../../core/services/lecture-analytics.service';
import { AdminHeaderComponent, StatComponent } from './admin-ui';

/** PBI-34: Admin Lecture Engagement & Attention Drop-off Analytics for Mr. Adel. */
@Component({
  selector: 'app-admin-analytics',
  imports: [DecimalPipe, RouterLink, LucideAngularModule, LocalizePipe, AdminHeaderComponent, StatComponent],
  template: `
    <div class="space-y-6">
      <app-admin-header
        [title]="i18n.lang() === 'ar' ? 'تحليلات تفاعل المحاضرات' : 'Lecture Engagement Analytics'"
        [subtitle]="
          i18n.lang() === 'ar'
            ? 'اكتشف اللحظات التي يفقد فيها الطلاب تركيزهم وأكثر المقاطع إعادة تشغيل'
            : 'See exact timestamps where students lose attention, replay concepts, or pause'
        "
      >
        <a routerLink="/admin/lectures" class="btn btn-soft btn-sm">
          <lucide-icon name="monitor-play" [size]="15" />
          {{ i18n.lang() === 'ar' ? 'إدارة المحاضرات' : 'Manage Lectures' }}
        </a>
      </app-admin-header>

      <!-- Platform Engagement Summary -->
      <section class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <app-stat
          [label]="i18n.lang() === 'ar' ? 'متوسط إتمام المحاضرات' : 'Avg Watch Completion'"
          [value]="analytics.overallCompletionAvg() + '%'"
          icon="chart-column"
          tone="tone-success"
        />
        <app-stat
          [label]="i18n.lang() === 'ar' ? 'إجمالي مرات الإعادة' : 'Total Concept Replays'"
          [value]="(analytics.totalReplayEvents() | number) ?? ''"
          icon="rotate-ccw"
          tone="tone-gold"
        />
        <app-stat
          [label]="i18n.lang() === 'ar' ? 'محاضرات قيد المتابعة' : 'Tracked Lectures'"
          [value]="analytics.lectures().length + ''"
          icon="video"
        />
        <app-stat
          [label]="i18n.lang() === 'ar' ? 'أعلى محاضرة تحتاج تحسيناً' : 'Needs Attention First'"
          [value]="analytics.lowestRetentionLecture().avgCompletionPercent + '%'"
          icon="triangle-alert"
          tone="tone-warning"
          [note]="analytics.lowestRetentionLecture().dropOffTimestampLabel"
        />
      </section>

      <!-- Lecture Selector + Retention Curve Visualization -->
      <div class="grid gap-6 lg:grid-cols-[320px_1fr]">
        <aside class="card p-4 space-y-2.5 h-fit">
          <h2 class="px-1 font-display text-sm font-bold text-ink">
            {{ i18n.lang() === 'ar' ? 'اختر محاضرة لتحليل الانتباه' : 'Select Lecture to Inspect' }}
          </h2>
          @for (lec of analytics.lectures(); track lec.lectureId) {
            <button
              type="button"
              (click)="selectedId.set(lec.lectureId)"
              class="w-full rounded-card border p-3 text-start transition"
              [class]="selected().lectureId === lec.lectureId ? 'border-primary bg-surface-tint shadow-xs' : 'border-line/70 bg-white hover:border-primary/40'"
            >
              <div class="flex items-center justify-between gap-2">
                <span class="tag text-[0.625rem] uppercase">{{ lec.stage }}</span>
                <span
                  class="tag text-[0.6875rem] font-bold"
                  [class]="lec.avgCompletionPercent >= 80 ? 'tone-success' : lec.avgCompletionPercent >= 70 ? 'tone-gold' : 'tone-warning'"
                >
                  {{ lec.avgCompletionPercent }}% {{ i18n.lang() === 'ar' ? 'إتمام' : 'done' }}
                </span>
              </div>
              <p class="mt-1.5 font-display text-sm font-bold text-ink line-clamp-2">{{ lec.title | loc }}</p>
              <p class="mt-1 text-xs text-ink-muted">{{ lec.totalViews | number }} views · {{ lec.durationMin }}m</p>
            </button>
          }
        </aside>

        @let cur = selected();
        <div class="space-y-6">
          <article class="card p-5 sm:p-7 space-y-6">
            <div class="flex flex-wrap items-start justify-between gap-3 border-b border-line/60 pb-4">
              <div>
                <h2 class="font-display text-xl font-bold text-ink">{{ cur.title | loc }}</h2>
                <p class="mt-1 text-xs text-ink-muted">
                  {{ cur.totalViews | number }} {{ i18n.lang() === 'ar' ? 'مشاهدة' : 'views' }} · {{ cur.durationMin }} {{ i18n.lang() === 'ar' ? 'دقيقة' : 'mins' }} ·
                  {{ i18n.lang() === 'ar' ? 'متوسط الإتمام:' : 'Average Completion:' }}
                  <strong class="text-primary">{{ cur.avgCompletionPercent }}%</strong>
                </p>
              </div>
              <span class="tag tone-warning font-bold">
                <lucide-icon name="triangle-alert" [size]="13" />
                {{ i18n.lang() === 'ar' ? 'نقطة التسرب:' : 'Drop-off:' }} {{ cur.dropOffTimestampLabel }}
              </span>
            </div>

            <!-- 10-Bucket Audience Retention Curve -->
            <div>
              <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h3 class="font-display text-sm font-bold text-ink">
                  {{ i18n.lang() === 'ar' ? 'منحنى بقاء انتباه الطلاب عبر وقت المحاضرة' : 'Audience Attention & Retention Curve (by 10% lecture segment)' }}
                </h3>
                <div class="flex items-center gap-3 text-[0.6875rem] text-ink-muted">
                  <span class="inline-flex items-center gap-1"><span class="h-2.5 w-2.5 rounded-sm bg-primary"></span> Healthy</span>
                  <span class="inline-flex items-center gap-1"><span class="h-2.5 w-2.5 rounded-sm bg-red-500"></span> Sharp Drop-off</span>
                </div>
              </div>

              <div class="grid grid-cols-10 items-end gap-2 h-52 pt-6 px-1 border-b border-line">
                @for (b of cur.buckets; track b.label; let idx = $index) {
                  <div class="flex flex-col items-center justify-end h-full gap-1.5 group">
                    <span class="text-[0.625rem] font-bold tabular-nums text-ink-muted">{{ b.retentionPercent }}%</span>
                    <div
                      class="w-full rounded-t-md transition-all"
                      [style.height.%]="b.retentionPercent"
                      [class]="idx === cur.dropOffBucketIndex ? 'bg-red-500 ring-2 ring-red-200' : b.retentionPercent >= 80 ? 'bg-primary' : 'bg-gold'"
                      [title]="b.label + ': ' + b.retentionPercent + '% retention, ' + b.replays + ' replays, ' + b.pauses + ' pauses'"
                    ></div>
                  </div>
                }
              </div>
              <div class="grid grid-cols-10 gap-2 pt-2 text-center text-[0.625rem] font-mono text-ink-muted" dir="ltr">
                @for (b of cur.buckets; track b.label) {
                  <span>{{ b.label }}</span>
                }
              </div>
            </div>

            <!-- Drop-off Diagnostic & Recommendation -->
            <div class="grid gap-4 md:grid-cols-2">
              <div class="rounded-card-lg border border-red-200 bg-red-50/70 p-4 space-y-1.5">
                <p class="flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-wider text-red-700">
                  <lucide-icon name="circle-alert" [size]="14" />
                  {{ i18n.lang() === 'ar' ? 'أين فقد الطلاب الانتباه؟' : 'Where Students Lose Attention' }}
                </p>
                <p class="font-display text-sm font-bold text-ink">{{ cur.dropOffTimestampLabel }}</p>
                <p class="text-xs leading-relaxed text-ink-body">{{ cur.dropOffReason | loc }}</p>
              </div>

              <div class="rounded-card-lg border border-emerald-200 bg-emerald-50/70 p-4 space-y-1.5">
                <p class="flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-wider text-emerald-700">
                  <lucide-icon name="sparkles" [size]="14" />
                  {{ i18n.lang() === 'ar' ? 'توصية عملية لمستر عادل' : 'Recommended Action for Mr. Adel' }}
                </p>
                <p class="text-xs leading-relaxed text-ink-body pt-1">{{ cur.recommendation | loc }}</p>
              </div>
            </div>

            <!-- Segment Pause & Replay Telemetry Table -->
            <div class="table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>{{ i18n.lang() === 'ar' ? 'المقطع' : 'Segment' }}</th>
                    <th>{{ i18n.lang() === 'ar' ? 'نسبة المتابعة' : 'Retention' }}</th>
                    <th>{{ i18n.lang() === 'ar' ? 'مرات الإعادة' : 'Replays' }}</th>
                    <th>{{ i18n.lang() === 'ar' ? 'التوقف المؤقت' : 'Pauses' }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (b of cur.buckets; track b.label; let idx = $index) {
                    <tr [class.bg-red-50]="idx === cur.dropOffBucketIndex">
                      <td class="font-mono text-xs font-bold">{{ b.label }}</td>
                      <td>
                        <span class="font-display font-bold" [class.text-red-600]="idx === cur.dropOffBucketIndex">
                          {{ b.retentionPercent }}%
                        </span>
                      </td>
                      <td>{{ b.replays }}</td>
                      <td>{{ b.pauses }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </article>
        </div>
      </div>
    </div>
  `,
})
export class AdminAnalyticsPage {
  protected readonly analytics = inject(LectureAnalyticsService);
  protected readonly i18n = inject(LanguageService);

  protected readonly selectedId = signal<string>('featured');

  protected readonly selected = computed<LectureEngagementMetric>(() => {
    const list = this.analytics.lectures();
    return list.find((l) => l.lectureId === this.selectedId()) ?? list[0];
  });
}
