import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { LanguageService } from '../../core/i18n/language.service';
import { LocalizePipe } from '../../core/i18n/translate.pipe';
import { PlacementResult, PlacementTestService } from '../../core/services/placement-test.service';

@Component({
  selector: 'app-placement-page',
  imports: [RouterLink, LucideAngularModule, LocalizePipe],
  template: `
    <section class="banner-gradient relative isolate overflow-hidden text-white">
      <div class="container-page py-10 md:py-12">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span class="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 font-display text-xs font-semibold text-white">
              <lucide-icon name="target" [size]="14" />
              {{ i18n.lang() === 'ar' ? 'اختبار تحديد المستوى الشامل' : 'Diagnostic CEFR & Stage Placement' }}
            </span>
            <h1 class="mt-3 font-display text-2xl font-bold md:text-4xl">
              {{ i18n.lang() === 'ar' ? 'حدّد مستواك الحقيقي وانضم للمسار المناسب' : 'Find Your Exact English Level' }}
            </h1>
            <p class="mt-2 max-w-2xl text-sm text-white/80 md:text-base">
              {{
                i18n.lang() === 'ar'
                  ? '12 سؤالاً تغطي القواعد والمفردات والفهم واستخدام اللغة لتحديد مستواك (A2 إلى C1) وتوصية المحاضرات الأنسب لك.'
                  : '12 diagnostic questions across Grammar, Vocabulary, Reading & Everyday Usage to place you in the ideal CEFR & Thanawya track.'
              }}
            </p>
          </div>
          <div class="flex flex-wrap gap-2 rounded-card-lg bg-white/10 p-1.5 backdrop-blur">
            <a routerLink="/flashcards" class="rounded-card px-3.5 py-2 font-display text-xs font-semibold text-white/85 hover:bg-white/15">
              {{ i18n.lang() === 'ar' ? 'بطاقات المفردات' : 'Flashcards' }}
            </a>
            <a routerLink="/speaking" class="rounded-card px-3.5 py-2 font-display text-xs font-semibold text-white/85 hover:bg-white/15">
              {{ i18n.lang() === 'ar' ? 'معمل التحدث' : 'Speaking Lab' }}
            </a>
            <a routerLink="/placement" class="rounded-card bg-white px-3.5 py-2 font-display text-xs font-bold text-primary shadow-sm">
              {{ i18n.lang() === 'ar' ? 'تحديد المستوى' : 'Placement Test' }}
            </a>
          </div>
        </div>
      </div>
    </section>

    <section class="container-page py-8 md:py-12">
      @if (result(); as res) {
        <!-- Placement Level Report Card -->
        <div class="mx-auto max-w-3xl space-y-6">
          <article class="card p-7 sm:p-9 border-t-4 border-t-primary shadow-lift space-y-6">
            <div class="flex flex-wrap items-start justify-between gap-4">
              <div>
                <span class="tag tone-brand">CEFR {{ res.cefrLevel }}</span>
                <h2 class="mt-2 font-display text-2xl font-bold text-ink sm:text-3xl">{{ res.trackTitle | loc }}</h2>
                <p class="mt-1 text-sm text-ink-body">
                  {{ i18n.lang() === 'ar' ? 'الإجابات الصحيحة:' : 'Diagnostic score:' }}
                  <strong class="text-ink">{{ res.correctCount }} / {{ res.totalCount }} ({{ res.scorePercent }}%)</strong>
                </p>
              </div>
              <div class="grid h-20 w-20 place-items-center rounded-card-lg bg-primary font-display text-3xl font-bold text-white shadow-btn">
                {{ res.cefrLevel }}
              </div>
            </div>

            <div class="grid gap-3 sm:grid-cols-2">
              @for (b of res.breakdown; track b.skill) {
                <div class="rounded-card border border-line/70 bg-surface-warm p-4">
                  <div class="flex items-center justify-between text-xs font-bold">
                    <span class="uppercase tracking-wider text-ink-body">{{ skillLabel(b.skill) }}</span>
                    <span class="text-primary">{{ b.correct }}/{{ b.total }} ({{ b.percent }}%)</span>
                  </div>
                  <div class="progress-track mt-2"><div class="progress-fill" [style.width.%]="b.percent"></div></div>
                </div>
              }
            </div>

            <div class="rounded-card bg-surface-tint p-5 border-s-4 border-s-primary">
              <p class="font-display text-sm font-bold text-ink">
                {{ i18n.lang() === 'ar' ? 'خطة البدء المقترحة لك:' : 'Recommended Starting Plan:' }}
              </p>
              <p class="mt-1.5 text-sm leading-relaxed text-ink-body">{{ res.nextStepSummary | loc }}</p>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div class="flex flex-wrap gap-3">
                <a routerLink="/lectures" class="btn btn-primary">
                  <lucide-icon name="monitor-play" [size]="16" />
                  {{ i18n.lang() === 'ar' ? 'ابدأ بالمحاضرات المقترحة' : 'Go to Recommended Lectures' }}
                </a>
                <a routerLink="/signup" class="btn btn-outline">
                  {{ i18n.lang() === 'ar' ? 'سجّل حسابك الآن' : 'Create Student Account' }}
                </a>
              </div>
              <button type="button" (click)="retake()" class="btn btn-ghost btn-sm">
                <lucide-icon name="rotate-ccw" [size]="14" />
                {{ i18n.lang() === 'ar' ? 'إعادة الاختبار' : 'Retake Test' }}
              </button>
            </div>
          </article>
        </div>
      } @else {
        <!-- Interactive Question Runner -->
        <div class="mx-auto max-w-3xl space-y-6">
          <div class="card p-5">
            <div class="flex items-center justify-between text-xs font-semibold text-ink-muted mb-2">
              <span>
                {{ i18n.lang() === 'ar' ? 'السؤال' : 'Question' }} {{ currentIndex() + 1 }} / {{ placement.questions.length }}
                · <span class="uppercase text-primary">{{ skillLabel(currentQuestion().skill) }}</span>
              </span>
              <span>{{ answeredCount() }} / {{ placement.questions.length }} {{ i18n.lang() === 'ar' ? 'مجاب' : 'answered' }}</span>
            </div>
            <div class="progress-track"><div class="progress-fill" [style.width.%]="progressPercent()"></div></div>
          </div>

          <article class="card p-6 sm:p-8 space-y-6">
            <h2 class="font-display text-lg font-bold leading-relaxed text-ink sm:text-xl" dir="ltr" lang="en">
              {{ currentQuestion().promptEn }}
            </h2>

            <div class="space-y-2.5" dir="ltr">
              @for (opt of currentQuestion().options; track $index) {
                <button
                  type="button"
                  (click)="chooseOption($index)"
                  class="w-full flex items-center gap-3 rounded-card border p-4 text-start text-sm font-medium transition"
                  [class]="selectedOption() === $index ? 'border-primary bg-surface-tint text-ink ring-1 ring-primary' : 'border-line bg-white text-ink-body hover:border-primary/40'"
                >
                  <span
                    class="grid h-7 w-7 shrink-0 place-items-center rounded-full font-display text-xs font-bold"
                    [class]="selectedOption() === $index ? 'bg-primary text-white' : 'bg-surface-warm text-ink-muted'"
                  >
                    {{ ['A', 'B', 'C', 'D'][$index] }}
                  </span>
                  <span>{{ opt }}</span>
                </button>
              }
            </div>

            <div class="flex items-center justify-between gap-3 border-t border-line/70 pt-5">
              <button
                type="button"
                (click)="prev()"
                [disabled]="currentIndex() === 0"
                class="btn btn-soft btn-sm"
              >
                {{ i18n.lang() === 'ar' ? 'السابق' : 'Previous' }}
              </button>

              <div class="flex gap-2">
                @if (currentIndex() < placement.questions.length - 1) {
                  <button type="button" (click)="next()" class="btn btn-primary">
                    {{ i18n.lang() === 'ar' ? 'التالي' : 'Next Question' }}
                    <lucide-icon name="arrow-right" [size]="15" class="flip-rtl" />
                  </button>
                } @else {
                  <button
                    type="button"
                    (click)="submitTest()"
                    [disabled]="answeredCount() < placement.questions.length"
                    class="btn btn-primary"
                  >
                    <lucide-icon name="check" [size]="16" />
                    {{ i18n.lang() === 'ar' ? 'اعتماد وإظهار مستواي' : 'Finish & See My Level' }}
                  </button>
                }
              </div>
            </div>
          </article>
        </div>
      }
    </section>
  `,
})
export class PlacementPage {
  protected readonly placement = inject(PlacementTestService);
  protected readonly i18n = inject(LanguageService);

  protected readonly currentIndex = signal(0);
  protected readonly answers = signal<Record<string, number>>({});
  protected readonly result = signal<PlacementResult | null>(this.placement.lastResult());

  protected readonly currentQuestion = computed(() => this.placement.questions[this.currentIndex()]);
  protected readonly selectedOption = computed(() => this.answers()[this.currentQuestion().id]);
  protected readonly answeredCount = computed(() => Object.keys(this.answers()).length);
  protected readonly progressPercent = computed(() =>
    Math.round(((this.currentIndex() + 1) / this.placement.questions.length) * 100)
  );

  protected chooseOption(idx: number): void {
    const q = this.currentQuestion();
    this.answers.update((prev) => ({ ...prev, [q.id]: idx }));
  }

  protected next(): void {
    if (this.currentIndex() < this.placement.questions.length - 1) {
      this.currentIndex.update((i) => i + 1);
    }
  }

  protected prev(): void {
    if (this.currentIndex() > 0) {
      this.currentIndex.update((i) => i - 1);
    }
  }

  protected submitTest(): void {
    const res = this.placement.submitAttempt(this.answers());
    this.result.set(res);
  }

  protected retake(): void {
    this.placement.clearResult();
    this.answers.set({});
    this.currentIndex.set(0);
    this.result.set(null);
  }

  protected skillLabel(skill: string): string {
    const map: Record<string, { en: string; ar: string }> = {
      grammar: { en: 'Grammar', ar: 'القواعد' },
      vocabulary: { en: 'Vocabulary', ar: 'المفردات' },
      reading: { en: 'Reading', ar: 'الفهم والقراءة' },
      usage: { en: 'Usage & Traps', ar: 'الاستخدام والترجمة' },
    };
    const item = map[skill];
    return item ? (this.i18n.lang() === 'ar' ? item.ar : item.en) : skill;
  }
}
