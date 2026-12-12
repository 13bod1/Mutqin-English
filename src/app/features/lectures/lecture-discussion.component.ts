import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { AuthService } from '../../core/data/auth.service';
import { LanguageService } from '../../core/i18n/language.service';
import { LocalizePipe } from '../../core/i18n/translate.pipe';
import { LocalizedText } from '../../core/models/localized';
import {
  DiscussionThread,
  LectureDiscussionService,
} from '../../core/services/lecture-discussion.service';

type DiscussionFilter = 'all' | 'answered' | 'unanswered';

/** PBI-32: Discussion & Q&A board displayed under each recorded lecture. */
@Component({
  selector: 'app-lecture-discussion',
  imports: [DatePipe, FormsModule, LucideAngularModule, LocalizePipe],
  template: `
    <section id="lecture-discussion" class="card mt-6 p-5 sm:p-7 border border-line/70">
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-line/60 pb-4">
        <div>
          <span class="pill bg-surface-tint text-primary">
            <lucide-icon name="messages-square" [size]="13" />
            {{ i18n.lang() === 'ar' ? 'منتدى نقاش المحاضرة' : 'Lecture Discussion Board' }}
          </span>
          <h3 class="mt-2 font-display text-lg font-bold text-ink sm:text-xl">
            {{ i18n.lang() === 'ar' ? 'اسأل مستر عادل وتفاعل مع زملائك' : 'Classmate Q&A for' }}
            {{ lectureTitle() | loc }}
          </h3>
        </div>

        <div class="flex flex-wrap gap-1.5" role="tablist">
          @for (f of filters; track f.key) {
            <button
              type="button"
              role="tab"
              (click)="filter.set(f.key)"
              class="rounded-full border px-3 py-1 font-display text-xs font-semibold transition"
              [class]="filter() === f.key ? 'border-primary bg-primary text-white' : 'border-line bg-white text-ink-body hover:border-primary/40'"
            >
              {{ i18n.lang() === 'ar' ? f.ar : f.en }}
            </button>
          }
        </div>
      </div>

      <!-- Ask a question composer -->
      <form (ngSubmit)="submitQuestion()" class="mt-5 rounded-card-lg border border-line/80 bg-surface-warm/60 p-4 space-y-3">
        <div class="grid gap-3 sm:grid-cols-[1fr_auto]">
          <input
            type="text"
            [(ngModel)]="questionTitle"
            name="questionTitle"
            class="input text-sm"
            [placeholder]="i18n.lang() === 'ar' ? 'عنوان سؤالك بإيجاز...' : 'Summarize your question clearly...'"
          />
          <label class="inline-flex items-center gap-2 rounded-card border border-line bg-white px-3 py-2 text-xs font-semibold text-ink-body cursor-pointer">
            <input type="checkbox" [(ngModel)]="attachTimestamp" name="attachTimestamp" class="accent-primary" />
            <lucide-icon name="clock" [size]="13" class="text-primary" />
            {{ i18n.lang() === 'ar' ? 'إرفاق التوقيت الحالي' : 'Attach timestamp' }} ({{ format(currentSec()) }})
          </label>
        </div>
        <textarea
          rows="2"
          [(ngModel)]="questionBody"
          name="questionBody"
          class="input w-full py-2 text-sm"
          [placeholder]="i18n.lang() === 'ar' ? 'اشرح النقطة غير الواضحة في الشرح ليتمكن مستر عادل أو زملاؤك من مساعدتك...' : 'Describe which rule or example you want clarified so Mr. Adel and classmates can help...'"
        ></textarea>
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs text-ink-muted">
            {{ threads().length }} {{ i18n.lang() === 'ar' ? 'مناقشة في هذه المحاضرة' : 'discussion threads' }}
          </span>
          <button type="submit" [disabled]="!questionTitle.trim() || !questionBody.trim()" class="btn btn-primary btn-sm">
            <lucide-icon name="send" [size]="14" />
            {{ i18n.lang() === 'ar' ? 'نشر السؤال' : 'Post Question' }}
          </button>
        </div>
      </form>

      <!-- Threads list -->
      <div class="mt-6 space-y-4">
        @for (t of visibleThreads(); track t.id) {
          <article class="rounded-card-lg border border-line/80 bg-white p-4 sm:p-5 space-y-3">
            <div class="flex items-start justify-between gap-3">
              <div class="flex items-start gap-3 min-w-0">
                <span class="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary/10 font-display text-xs font-bold text-primary">
                  {{ t.authorInitials }}
                </span>
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-2">
                    <h4 class="font-display text-sm font-bold text-ink sm:text-base">{{ t.title }}</h4>
                    @if (t.answeredByInstructor) {
                      <span class="tag bg-emerald-50 text-emerald-700 border border-emerald-200 text-[0.6875rem]">
                        <lucide-icon name="badge-check" [size]="12" />
                        {{ i18n.lang() === 'ar' ? 'تمت الإجابة من مستر عادل/المساعد' : 'Instructor Answered' }}
                      </span>
                    }
                    @if (t.timestampSec !== undefined) {
                      <button
                        type="button"
                        (click)="seekRequest.emit(t.timestampSec!)"
                        class="inline-flex items-center gap-1 rounded bg-surface-tint px-2 py-0.5 font-mono text-[0.6875rem] font-bold text-primary hover:bg-primary hover:text-white transition"
                      >
                        <lucide-icon name="play" [size]="10" />
                        {{ format(t.timestampSec!) }}
                      </button>
                    }
                  </div>
                  <p class="mt-0.5 text-xs text-ink-muted">{{ t.authorName }} · {{ t.createdAt | date: 'mediumDate' }}</p>
                </div>
              </div>

              <button
                type="button"
                (click)="toggleUpvote(t.id)"
                class="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold transition"
                [class]="t.upvotedByMe ? 'border-primary bg-surface-tint text-primary' : 'border-line text-ink-body hover:border-primary/40'"
              >
                <lucide-icon name="trending-up" [size]="13" />
                {{ t.upvotes }}
              </button>
            </div>

            <p class="text-sm leading-relaxed text-ink-body">{{ t.body }}</p>

            <!-- Replies -->
            @if (t.replies.length > 0) {
              <div class="ms-4 space-y-2.5 border-s-2 border-line/80 ps-4 pt-1">
                @for (rep of t.replies; track rep.id) {
                  <div
                    class="rounded-card p-3 text-xs sm:text-sm"
                    [class]="rep.authorRole === 'student' ? 'bg-surface-warm/60' : 'bg-emerald-50/70 border border-emerald-200'"
                  >
                    <div class="flex flex-wrap items-center gap-2 mb-1">
                      <span class="font-display font-bold text-ink">{{ rep.authorName }}</span>
                      @if (rep.authorRole !== 'student') {
                        <span class="tag bg-primary text-white text-[0.625rem]">
                          {{ rep.authorRole === 'instructor' ? (i18n.lang() === 'ar' ? 'المعلم' : 'Instructor') : (i18n.lang() === 'ar' ? 'مساعد' : 'Assistant') }}
                        </span>
                      }
                      <span class="text-[0.6875rem] text-ink-muted">{{ rep.createdAt | date: 'shortDate' }}</span>
                    </div>
                    <p class="text-ink-body leading-relaxed">{{ rep.text }}</p>
                  </div>
                }
              </div>
            }

            <!-- Reply Input -->
            <div class="flex gap-2 pt-1">
              <input
                type="text"
                [(ngModel)]="replyDrafts[t.id]"
                [name]="'reply_' + t.id"
                (keydown.enter)="submitReply(t.id)"
                class="input h-9 flex-1 text-xs"
                [placeholder]="i18n.lang() === 'ar' ? 'أضف رداً أو توضيحاً لزملائك...' : 'Write a helpful reply...'"
              />
              <button type="button" (click)="submitReply(t.id)" class="btn btn-soft btn-sm">
                {{ i18n.lang() === 'ar' ? 'رد' : 'Reply' }}
              </button>
            </div>
          </article>
        } @empty {
          <div class="rounded-card border border-dashed border-line p-8 text-center text-sm text-ink-muted">
            {{ i18n.lang() === 'ar' ? 'لا توجد أسئلة مطابقة للتصفية الحالية.' : 'No discussion threads match this filter yet.' }}
          </div>
        }
      </div>
    </section>
  `,
})
export class LectureDiscussionComponent {
  readonly lectureId = input.required<string>();
  readonly lectureTitle = input.required<LocalizedText>();
  readonly currentSec = input<number>(0);
  readonly seekRequest = output<number>();

  private readonly discussions = inject(LectureDiscussionService);
  private readonly auth = inject(AuthService);
  protected readonly i18n = inject(LanguageService);

  protected readonly filter = signal<DiscussionFilter>('all');
  protected readonly tick = signal(0);

  protected questionTitle = '';
  protected questionBody = '';
  protected attachTimestamp = true;
  protected replyDrafts: Record<string, string> = {};

  protected readonly filters: { key: DiscussionFilter; en: string; ar: string }[] = [
    { key: 'all', en: 'All Questions', ar: 'الكل' },
    { key: 'answered', en: 'Answered', ar: 'تمت الإجابة' },
    { key: 'unanswered', en: 'Needs Answer', ar: 'بانتظار الرد' },
  ];

  protected readonly threads = computed<DiscussionThread[]>(() => {
    this.tick();
    return this.discussions.getForLecture(this.lectureId());
  });

  protected readonly visibleThreads = computed(() => {
    const f = this.filter();
    const list = this.threads();
    if (f === 'answered') return list.filter((t) => t.answeredByInstructor || t.replies.length > 0);
    if (f === 'unanswered') return list.filter((t) => !t.answeredByInstructor);
    return list;
  });

  protected submitQuestion(): void {
    const user = this.auth.user();
    const posted = this.discussions.postQuestion({
      lectureId: this.lectureId(),
      authorName: user?.fullName || 'Student',
      title: this.questionTitle,
      body: this.questionBody,
      timestampSec: this.attachTimestamp ? this.currentSec() : undefined,
    });
    if (!posted) return;
    this.questionTitle = '';
    this.questionBody = '';
    this.tick.update((n) => n + 1);
  }

  protected submitReply(threadId: string): void {
    const text = (this.replyDrafts[threadId] || '').trim();
    if (!text) return;
    const user = this.auth.user();
    const role =
      user?.role === 'admin' ? 'instructor' : user?.role === 'assistant' ? 'assistant' : 'student';
    this.discussions.addReply(
      threadId,
      user?.fullName || (role === 'instructor' ? 'Mr. Adel Mostafa' : 'Classmate'),
      role,
      text
    );
    this.replyDrafts[threadId] = '';
    this.tick.update((n) => n + 1);
  }

  protected toggleUpvote(threadId: string): void {
    this.discussions.toggleUpvote(threadId);
    this.tick.update((n) => n + 1);
  }

  protected format(sec: number): string {
    const safe = Math.max(0, Math.floor(sec));
    const m = Math.floor(safe / 60);
    const s = safe % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  }
}
