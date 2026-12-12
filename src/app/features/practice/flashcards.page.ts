import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { LanguageService } from '../../core/i18n/language.service';
import { LocalizePipe } from '../../core/i18n/translate.pipe';
import {
  FlashcardCategory,
  FlashcardsService,
  ReviewRating,
  VocabFlashcard,
} from '../../core/services/flashcards.service';
import { StudyStreakService } from '../../core/services/study-streak.service';

@Component({
  selector: 'app-flashcards-page',
  imports: [FormsModule, RouterLink, LucideAngularModule, LocalizePipe],
  template: `
    <!-- Practice Studio Hero + Sub-Nav -->
    <section class="banner-gradient relative isolate overflow-hidden text-white">
      <div class="pointer-events-none absolute -end-20 -top-20 -z-10 h-72 w-72 rounded-full border-[36px] border-white/[0.05]"></div>
      <div class="container-page py-10 md:py-12">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span class="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 font-display text-xs font-semibold text-white">
              <lucide-icon name="brain-circuit" [size]="14" />
              {{ i18n.lang() === 'ar' ? 'التكرار المتباعد الذكي SM-2' : 'Smart Spaced Repetition (SM-2)' }}
            </span>
            <h1 class="mt-3 font-display text-2xl font-bold md:text-4xl">
              {{ i18n.lang() === 'ar' ? 'بطاقات المفردات الذكية' : 'Vocabulary Flashcards' }}
            </h1>
            <p class="mt-2 max-w-2xl text-sm text-white/80 md:text-base">
              {{
                i18n.lang() === 'ar'
                  ? 'تُجدول البطاقات تلقائياً عند اللحظة المثالية قبل نسيانها لتثبيت أهم مفردات الثانوية و IELTS.'
                  : 'Cards repeat automatically right before you forget them, locking high-yield Thanawya & IELTS vocabulary into long-term memory.'
              }}
            </p>
          </div>

          <div class="flex flex-wrap gap-2 rounded-card-lg bg-white/10 p-1.5 backdrop-blur">
            <a routerLink="/flashcards" class="rounded-card bg-white px-3.5 py-2 font-display text-xs font-bold text-primary shadow-sm">
              {{ i18n.lang() === 'ar' ? 'بطاقات المفردات' : 'Flashcards' }}
            </a>
            <a routerLink="/speaking" class="rounded-card px-3.5 py-2 font-display text-xs font-semibold text-white/85 hover:bg-white/15">
              {{ i18n.lang() === 'ar' ? 'معمل التحدث' : 'Speaking Lab' }}
            </a>
            <a routerLink="/placement" class="rounded-card px-3.5 py-2 font-display text-xs font-semibold text-white/85 hover:bg-white/15">
              {{ i18n.lang() === 'ar' ? 'تحديد المستوى' : 'Placement Test' }}
            </a>
          </div>
        </div>
      </div>
    </section>

    <section class="container-page space-y-6 py-8 md:py-10">
      <!-- KPI Stats & Daily Streak strip -->
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div class="card p-4 flex items-center justify-between">
          <div>
            <p class="text-xs text-ink-muted">{{ i18n.lang() === 'ar' ? 'مطلوب مراجعتها الآن' : 'Due for Review' }}</p>
            <p class="mt-1 font-display text-2xl font-bold text-primary">{{ filteredDue().length }}</p>
          </div>
          <span class="grid h-10 w-10 place-items-center rounded-full bg-surface-tint text-primary">
            <lucide-icon name="clock" [size]="18" />
          </span>
        </div>
        <div class="card p-4 flex items-center justify-between">
          <div>
            <p class="text-xs text-ink-muted">{{ i18n.lang() === 'ar' ? 'قيد التعلّم' : 'Learning' }}</p>
            <p class="mt-1 font-display text-2xl font-bold text-gold-dark">{{ flashcards.learningCount() }}</p>
          </div>
          <span class="grid h-10 w-10 place-items-center rounded-full bg-gold-soft text-gold-dark">
            <lucide-icon name="layers" [size]="18" />
          </span>
        </div>
        <div class="card p-4 flex items-center justify-between">
          <div>
            <p class="text-xs text-ink-muted">{{ i18n.lang() === 'ar' ? 'كلمات متقنة (6+ أيام)' : 'Mastered (6d+ interval)' }}</p>
            <p class="mt-1 font-display text-2xl font-bold text-success">{{ flashcards.masteredCount() }}</p>
          </div>
          <span class="grid h-10 w-10 place-items-center rounded-full bg-success-soft text-success">
            <lucide-icon name="badge-check" [size]="18" />
          </span>
        </div>
        <div class="card p-4 flex items-center justify-between">
          <div>
            <p class="text-xs text-ink-muted">{{ i18n.lang() === 'ar' ? 'هدف اليوم' : 'Today Goal' }}</p>
            <p class="mt-1 font-display text-2xl font-bold text-ink">{{ streak.todayMinutes() }}/{{ streak.targetMinutes() }}m</p>
          </div>
          <span class="grid h-10 w-10 place-items-center rounded-full bg-gold-soft text-gold-dark">
            <lucide-icon name="flame" [size]="18" />
          </span>
        </div>
      </div>

      <!-- Category Filter + Add Card Controls -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap gap-1.5" role="tablist">
          @for (cat of categories; track cat.key) {
            <button
              type="button"
              role="tab"
              (click)="category.set(cat.key); flipped.set(false)"
              class="rounded-full border px-3.5 py-1.5 font-display text-xs font-semibold transition"
              [class]="category() === cat.key ? 'border-primary bg-primary text-white shadow-btn' : 'border-line bg-white text-ink-body hover:border-primary/40'"
            >
              {{ i18n.lang() === 'ar' ? cat.ar : cat.en }}
            </button>
          }
        </div>
        <div class="flex items-center gap-2">
          <button type="button" (click)="showAddForm.set(!showAddForm())" class="btn btn-soft btn-sm">
            <lucide-icon name="plus" [size]="14" />
            {{ i18n.lang() === 'ar' ? 'إضافة كلمة جديدة' : 'Add Custom Card' }}
          </button>
          <button type="button" (click)="resetAll()" class="btn btn-ghost btn-sm text-xs">
            <lucide-icon name="rotate-ccw" [size]="13" />
            {{ i18n.lang() === 'ar' ? 'إعادة ضبط الجدول' : 'Reset Deck' }}
          </button>
        </div>
      </div>

      <!-- Optional Custom Word Creator -->
      @if (showAddForm()) {
        <form (ngSubmit)="createCustomCard()" class="card p-5 border-s-4 border-s-primary space-y-3">
          <h2 class="font-display text-base font-bold text-ink">
            {{ i18n.lang() === 'ar' ? 'إضافة بطاقة مفردات جديدة' : 'Add Custom Vocabulary Card' }}
          </h2>
          <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input type="text" required [(ngModel)]="newWord" name="newWord" class="input text-sm" dir="ltr"
              [placeholder]="i18n.lang() === 'ar' ? 'الكلمة بالإنجليزية (مثلاً: Persevere)' : 'English word (e.g. Persevere)'" />
            <input type="text" required [(ngModel)]="newMeaningAr" name="newMeaningAr" class="input text-sm" dir="rtl"
              [placeholder]="i18n.lang() === 'ar' ? 'المعنى بالعربية' : 'Arabic meaning'" />
            <input type="text" [(ngModel)]="newDefEn" name="newDefEn" class="input text-sm" dir="ltr"
              [placeholder]="i18n.lang() === 'ar' ? 'التعريف بالإنجليزية (اختياري)' : 'Short English definition'" />
            <input type="text" [(ngModel)]="newExampleEn" name="newExampleEn" class="input text-sm" dir="ltr"
              [placeholder]="i18n.lang() === 'ar' ? 'مثال في جملة (اختياري)' : 'Example sentence'" />
          </div>
          <div class="flex justify-end gap-2">
            <button type="button" (click)="showAddForm.set(false)" class="btn btn-ghost btn-sm">
              {{ i18n.lang() === 'ar' ? 'إلغاء' : 'Cancel' }}
            </button>
            <button type="submit" class="btn btn-primary btn-sm">
              <lucide-icon name="plus" [size]="14" />
              {{ i18n.lang() === 'ar' ? 'حفظ في البطاقات' : 'Save Card' }}
            </button>
          </div>
        </form>
      }

      <!-- Active Flashcard Review Stage -->
      <div class="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div>
          @if (activeCard(); as card) {
            <article class="card overflow-hidden border border-line/80 shadow-lift">
              <div class="flex items-center justify-between border-b border-line/70 bg-surface-warm/70 px-5 py-3 text-xs">
                <div class="flex items-center gap-2">
                  <span class="tag tone-brand uppercase">{{ card.category }}</span>
                  <span class="text-ink-muted">{{ card.partOfSpeech }}</span>
                </div>
                <div class="flex items-center gap-3">
                  <span class="text-ink-muted">
                    {{ i18n.lang() === 'ar' ? 'الفترة الحالية:' : 'Interval:' }}
                    <strong class="text-ink">{{ card.intervalDays }}d</strong>
                  </span>
                  <button type="button" (click)="speak(card.word)" class="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 font-semibold text-primary shadow-xs hover:bg-surface-tint">
                    <lucide-icon name="volume-2" [size]="13" />
                    {{ i18n.lang() === 'ar' ? 'استماع' : 'Pronounce' }}
                  </button>
                </div>
              </div>

              <!-- Card Front / Back Face -->
              <div
                (click)="flipped.set(!flipped())"
                class="min-h-[270px] cursor-pointer p-7 sm:p-10 flex flex-col items-center justify-center text-center transition hover:bg-surface-warm/25"
              >
                @if (!flipped()) {
                  <p class="text-xs font-semibold uppercase tracking-widest text-ink-muted">
                    {{ i18n.lang() === 'ar' ? 'انقر لقلب البطاقة وإظهار المعنى' : 'Click card to reveal meaning & example' }}
                  </p>
                  <h2 class="mt-4 font-display text-3xl font-bold text-ink sm:text-5xl" dir="ltr" lang="en">
                    {{ card.word }}
                  </h2>
                  <p class="mt-2 font-mono text-sm text-primary" dir="ltr">{{ card.phonetic }}</p>
                  <button type="button" (click)="$event.stopPropagation(); flipped.set(true)" class="btn btn-outline btn-sm mt-6">
                    {{ i18n.lang() === 'ar' ? 'إظهار الإجابة' : 'Show Answer' }}
                  </button>
                } @else {
                  <div class="w-full space-y-4 text-start">
                    <div class="flex flex-wrap items-baseline justify-between gap-2 border-b border-line/60 pb-3">
                      <div>
                        <h2 class="font-display text-2xl font-bold text-ink" dir="ltr">{{ card.word }}</h2>
                        <p class="font-mono text-xs text-primary" dir="ltr">{{ card.phonetic }} · {{ card.partOfSpeech }}</p>
                      </div>
                      <p class="font-display text-lg font-bold text-primary" dir="rtl">{{ card.meaningAr }}</p>
                    </div>
                    <p class="text-sm leading-relaxed text-ink-body" dir="ltr">{{ card.definitionEn }}</p>
                    <div class="rounded-card bg-surface-warm p-3.5 border border-line/70 space-y-1">
                      <p class="text-xs font-semibold text-ink" dir="ltr">“{{ card.exampleEn }}”</p>
                      <p class="text-xs text-ink-muted" dir="rtl">{{ card.exampleAr }}</p>
                    </div>
                    <p class="flex items-start gap-2 rounded-card bg-surface-tint p-3 text-xs text-ink-body">
                      <lucide-icon name="sparkles" [size]="15" class="shrink-0 text-primary mt-0.5" />
                      <span>{{ card.tip | loc }}</span>
                    </p>
                  </div>
                }
              </div>

              <!-- SM-2 Rating Controls -->
              <div class="border-t border-line/70 bg-surface-warm/60 p-4">
                <p class="mb-2.5 text-center text-xs font-semibold text-ink-muted">
                  {{ i18n.lang() === 'ar' ? 'كيف كان تذكّرك لهذه الكلمة؟' : 'How well did you recall this word? (Schedules next repetition)' }}
                </p>
                <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  @for (btn of ratingButtons; track btn.rating) {
                    <button
                      type="button"
                      (click)="rate(card, btn.rating)"
                      class="rounded-card border px-3 py-2.5 text-center transition hover:shadow-sm"
                      [class]="btn.tone"
                    >
                      <span class="block font-display text-xs font-bold">{{ i18n.lang() === 'ar' ? btn.ar : btn.en }}</span>
                      <span class="mt-0.5 block text-[0.6875rem] opacity-80">
                        {{ formatInterval(flashcards.previewNextInterval(card, btn.rating)) }}
                      </span>
                    </button>
                  }
                </div>
              </div>
            </article>
          } @else {
            <div class="card flex flex-col items-center justify-center p-10 text-center">
              <span class="grid h-16 w-16 place-items-center rounded-full bg-success-soft text-success">
                <lucide-icon name="check-check" [size]="30" />
              </span>
              <h2 class="mt-4 font-display text-xl font-bold text-ink">
                {{ i18n.lang() === 'ar' ? 'أحسنت! أتممت كل البطاقات المستحقة الآن' : 'All Due Flashcards Complete!' }}
              </h2>
              <p class="mt-1.5 max-w-md text-sm text-ink-body">
                {{
                  i18n.lang() === 'ar'
                    ? 'لقد راجعت كل الكلمات المطلوبة في هذا القسم. يمكنك متابعة المراجعة مبكراً أو تجربة معمل التحدث.'
                    : 'Every due card in this deck is scheduled into the future. Try Speaking Practice or review any card from the deck list.'
                }}
              </p>
              <div class="mt-5 flex flex-wrap gap-3">
                <button type="button" (click)="practiceAnyway()" class="btn btn-primary btn-sm">
                  <lucide-icon name="rotate-ccw" [size]="14" />
                  {{ i18n.lang() === 'ar' ? 'مراجعة مبكرة للكل' : 'Cram All Cards' }}
                </button>
                <a routerLink="/speaking" class="btn btn-soft btn-sm">
                  <lucide-icon name="mic" [size]="14" />
                  {{ i18n.lang() === 'ar' ? 'الانتقال لمعمل التحدث' : 'Go to Speaking Lab' }}
                </a>
              </div>
            </div>
          }
        </div>

        <!-- Deck Overview & Next Review Schedule -->
        <aside class="card p-5 space-y-4">
          <div class="flex items-center justify-between">
            <h3 class="font-display text-base font-bold text-ink">
              {{ i18n.lang() === 'ar' ? 'جدول البطاقات الذكي' : 'Spaced Repetition Queue' }}
            </h3>
            <span class="tag tone-neutral">{{ filteredAll().length }} {{ i18n.lang() === 'ar' ? 'كلمة' : 'words' }}</span>
          </div>
          <div class="max-h-[420px] space-y-2 overflow-y-auto pe-1">
            @for (c of filteredAll(); track c.id) {
              <button
                type="button"
                (click)="selectCard(c)"
                class="w-full flex items-center justify-between gap-2 rounded-card border p-3 text-start transition hover:border-primary/50"
                [class]="activeCard()?.id === c.id ? 'border-primary bg-surface-tint' : 'border-line/70 bg-white'"
              >
                <div class="min-w-0">
                  <p class="truncate font-display text-sm font-bold text-ink" dir="ltr">{{ c.word }}</p>
                  <p class="truncate text-xs text-ink-muted" dir="rtl">{{ c.meaningAr }}</p>
                </div>
                <span
                  class="shrink-0 tag text-[0.6875rem]"
                  [class]="isDue(c) ? 'bg-amber-soft text-amber' : 'bg-success-soft text-success'"
                >
                  {{ isDue(c) ? (i18n.lang() === 'ar' ? 'مستحقة' : 'Due') : ('+' + c.intervalDays + 'd') }}
                </span>
              </button>
            }
          </div>
        </aside>
      </div>
    </section>
  `,
})
export class FlashcardsPage {
  protected readonly flashcards = inject(FlashcardsService);
  protected readonly streak = inject(StudyStreakService);
  protected readonly i18n = inject(LanguageService);

  protected readonly category = signal<FlashcardCategory>('all');
  protected readonly flipped = signal(false);
  protected readonly showAddForm = signal(false);
  protected readonly cramMode = signal(false);
  protected readonly manualSelectedId = signal<string | null>(null);

  protected newWord = '';
  protected newMeaningAr = '';
  protected newDefEn = '';
  protected newExampleEn = '';

  protected readonly categories: { key: FlashcardCategory; en: string; ar: string }[] = [
    { key: 'all', en: 'All Decks', ar: 'كل البطاقات' },
    { key: 'academic', en: 'Academic', ar: 'أكاديمية' },
    { key: 'phrasal', en: 'Phrasal Verbs', ar: 'أفعال مركبة' },
    { key: 'idioms', en: 'Idioms', ar: 'تعبيرات' },
    { key: 'exam', en: 'Exam Essentials', ar: 'أساسيات الامتحان' },
  ];

  protected readonly ratingButtons: { rating: ReviewRating; en: string; ar: string; tone: string }[] = [
    { rating: 'again', en: 'Again', ar: 'أعدها', tone: 'border-red-200 bg-red-50 text-red-800 hover:bg-red-100' },
    { rating: 'hard', en: 'Hard', ar: 'صعبة', tone: 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100' },
    { rating: 'good', en: 'Good', ar: 'جيدة', tone: 'border-primary/30 bg-surface-tint text-primary hover:bg-surface-highlight/60' },
    { rating: 'easy', en: 'Easy', ar: 'سهلة', tone: 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100' },
  ];

  protected readonly filteredAll = computed(() => {
    const cat = this.category();
    const list = this.flashcards.cards();
    return cat === 'all' ? list : list.filter((c) => c.category === cat);
  });

  protected readonly filteredDue = computed(() => {
    const cat = this.category();
    const list = this.flashcards.dueCards();
    return cat === 'all' ? list : list.filter((c) => c.category === cat);
  });

  protected readonly activeCard = computed<VocabFlashcard | null>(() => {
    const manualId = this.manualSelectedId();
    if (manualId) {
      const found = this.filteredAll().find((c) => c.id === manualId);
      if (found) return found;
    }
    const due = this.filteredDue();
    if (due.length > 0) return due[0];
    if (this.cramMode()) return this.filteredAll()[0] ?? null;
    return null;
  });

  protected selectCard(card: VocabFlashcard): void {
    this.manualSelectedId.set(card.id);
    this.flipped.set(false);
  }

  protected rate(card: VocabFlashcard, rating: ReviewRating): void {
    this.flashcards.rateCard(card.id, rating);
    this.flipped.set(false);
    if (this.cramMode()) {
      const list = this.filteredAll();
      const idx = list.findIndex((c) => c.id === card.id);
      const next = list[(idx + 1) % list.length];
      this.manualSelectedId.set(next?.id ?? null);
    } else {
      this.manualSelectedId.set(null);
    }
  }

  protected practiceAnyway(): void {
    this.cramMode.set(true);
    this.manualSelectedId.set(this.filteredAll()[0]?.id ?? null);
    this.flipped.set(false);
  }

  protected resetAll(): void {
    this.flashcards.resetDeck();
    this.cramMode.set(false);
    this.manualSelectedId.set(null);
    this.flipped.set(false);
  }

  protected createCustomCard(): void {
    const created = this.flashcards.addCustomCard({
      word: this.newWord,
      meaningAr: this.newMeaningAr,
      definitionEn: this.newDefEn,
      exampleEn: this.newExampleEn,
      category: this.category() === 'all' ? 'academic' : this.category() as Exclude<FlashcardCategory, 'all'>,
    });
    if (!created) return;
    this.newWord = '';
    this.newMeaningAr = '';
    this.newDefEn = '';
    this.newExampleEn = '';
    this.showAddForm.set(false);
    this.manualSelectedId.set(created.id);
    this.flipped.set(false);
  }

  protected speak(word: string): void {
    this.flashcards.speakWord(word);
  }

  protected isDue(card: VocabFlashcard): boolean {
    return card.nextReviewAt <= Date.now();
  }

  protected formatInterval(days: number): string {
    if (days <= 0) return this.i18n.lang() === 'ar' ? '< دقيقة' : '< 1 min';
    if (days === 1) return this.i18n.lang() === 'ar' ? 'يوم واحد' : '1 day';
    return this.i18n.lang() === 'ar' ? `${days} أيام` : `${days} days`;
  }
}
