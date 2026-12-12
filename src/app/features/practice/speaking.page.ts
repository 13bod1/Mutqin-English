import { DatePipe } from '@angular/common';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { LanguageService } from '../../core/i18n/language.service';
import { LocalizePipe } from '../../core/i18n/translate.pipe';
import {
  SpeakingFeedback,
  SpeakingPracticeService,
  SpeakingPrompt,
} from '../../core/services/speaking-practice.service';

@Component({
  selector: 'app-speaking-page',
  imports: [DatePipe, FormsModule, RouterLink, LucideAngularModule, LocalizePipe],
  template: `
    <section class="banner-gradient relative isolate overflow-hidden text-white">
      <div class="container-page py-10 md:py-12">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span class="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 font-display text-xs font-semibold text-white">
              <lucide-icon name="mic" [size]="14" />
              {{ i18n.lang() === 'ar' ? 'استوديو النطق والتحدث' : 'AI Pronunciation & Speaking Studio' }}
            </span>
            <h1 class="mt-3 font-display text-2xl font-bold md:text-4xl">
              {{ i18n.lang() === 'ar' ? 'تدرّب على التحدث واحصل على تقييم فوري' : 'Record Speaking Answers & Get Feedback' }}
            </h1>
            <p class="mt-2 max-w-2xl text-sm text-white/80 md:text-base">
              {{
                i18n.lang() === 'ar'
                  ? 'سجّل صوتك أثناء نطق الجمل المستهدفة، استمع لنفسك مقارنة بالنطق النموذجي، واحصل على تحليل فوري للدقة والطلاقة.'
                  : 'Record your voice reading real exam & conversation prompts, replay your audio, and get word-by-word pronunciation and fluency feedback.'
              }}
            </p>
          </div>
          <div class="flex flex-wrap gap-2 rounded-card-lg bg-white/10 p-1.5 backdrop-blur">
            <a routerLink="/flashcards" class="rounded-card px-3.5 py-2 font-display text-xs font-semibold text-white/85 hover:bg-white/15">
              {{ i18n.lang() === 'ar' ? 'بطاقات المفردات' : 'Flashcards' }}
            </a>
            <a routerLink="/speaking" class="rounded-card bg-white px-3.5 py-2 font-display text-xs font-bold text-primary shadow-sm">
              {{ i18n.lang() === 'ar' ? 'معمل التحدث' : 'Speaking Lab' }}
            </a>
            <a routerLink="/placement" class="rounded-card px-3.5 py-2 font-display text-xs font-semibold text-white/85 hover:bg-white/15">
              {{ i18n.lang() === 'ar' ? 'تحديد المستوى' : 'Placement Test' }}
            </a>
          </div>
        </div>
      </div>
    </section>

    <section class="container-page py-8 md:py-10 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
      <!-- Main Recording Studio -->
      <div class="space-y-6">
        <!-- Prompt Selector Tabs -->
        <div class="flex flex-wrap gap-2">
          @for (p of speaking.prompts; track p.id) {
            <button
              type="button"
              (click)="selectPrompt(p)"
              class="rounded-full border px-3.5 py-1.5 font-display text-xs font-semibold transition"
              [class]="activePrompt().id === p.id ? 'border-primary bg-primary text-white shadow-btn' : 'border-line bg-white text-ink-body hover:border-primary/40'"
            >
              {{ p.level }} · {{ p.focusArea | loc }}
            </button>
          }
        </div>

        <!-- Target Sentence Card -->
        <article class="card p-6 space-y-5">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span class="tag tone-brand">{{ activePrompt().level }} · {{ activePrompt().focusArea | loc }}</span>
              <h2 class="mt-2 font-display text-lg font-bold text-ink">{{ activePrompt().promptTitle | loc }}</h2>
            </div>
            <div class="flex gap-2">
              <button type="button" (click)="speaking.playModelAudio(activePrompt().targetSentence, 0.92)" class="btn btn-soft btn-sm">
                <lucide-icon name="volume-2" [size]="15" />
                {{ i18n.lang() === 'ar' ? 'اسمع النطق' : 'Model Audio' }}
              </button>
              <button type="button" (click)="speaking.playModelAudio(activePrompt().targetSentence, 0.72)" class="btn btn-ghost btn-sm text-xs">
                0.7x
              </button>
            </div>
          </div>

          <div class="rounded-card-lg border border-primary/20 bg-surface-warm p-5">
            <p class="font-display text-lg font-semibold leading-relaxed text-ink sm:text-xl" dir="ltr" lang="en">
              “{{ activePrompt().targetSentence }}”
            </p>
            <p class="mt-2 font-mono text-xs text-primary" dir="ltr">{{ activePrompt().phoneticHint }}</p>
          </div>

          <p class="flex items-start gap-2 rounded-card bg-surface-tint p-3 text-xs text-ink-body">
            <lucide-icon name="info" [size]="15" class="shrink-0 text-primary mt-0.5" />
            <span>{{ activePrompt().watchOutFor | loc }}</span>
          </p>

          <!-- Recorder Controls -->
          <div class="rounded-card-lg border border-line bg-white p-5 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div class="flex items-center gap-3">
                @if (!recording()) {
                  <button type="button" (click)="startRecording()" class="btn btn-primary">
                    <lucide-icon name="mic" [size]="16" />
                    {{ i18n.lang() === 'ar' ? 'ابدأ التسجيل' : 'Start Recording' }}
                  </button>
                } @else {
                  <button type="button" (click)="stopRecording()" class="btn bg-red-600 text-white hover:bg-red-700 animate-pulse">
                    <lucide-icon name="mic-off" [size]="16" />
                    {{ i18n.lang() === 'ar' ? 'إيقاف وحفظ التقييم' : 'Stop & Analyze' }} ({{ elapsedSec() }}s)
                  </button>
                }
                @if (lastAudioUrl()) {
                  <audio [src]="lastAudioUrl()" controls class="h-9 max-w-[230px]"></audio>
                }
              </div>
              <span class="text-xs text-ink-muted">
                {{ recording() ? (i18n.lang() === 'ar' ? 'جاري التقاط الصوت...' : 'Listening… speak clearly') : (i18n.lang() === 'ar' ? 'جاهز للتسجيل' : 'Mic ready') }}
              </span>
            </div>

            @if (micNotice()) {
              <p class="rounded-card bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900">{{ micNotice() }}</p>
            }

            <!-- Live / Editable Spoken Transcript for browsers without Web Speech API or for quick simulation -->
            <div class="space-y-2 pt-2 border-t border-line/60">
              <label class="block text-xs font-semibold text-ink-body">
                {{
                  i18n.lang() === 'ar'
                    ? 'النص الملتقط (أو اكتب ما نطقته لتجربة التحليل الفوري):'
                    : 'Captured speech transcript (auto-filled by mic/speech recognition or edit to test scoring):'
                }}
              </label>
              <textarea
                rows="2"
                [(ngModel)]="transcriptDraft"
                class="input w-full py-2 text-sm"
                dir="ltr"
                [placeholder]="activePrompt().targetSentence"
              ></textarea>
              <div class="flex flex-wrap justify-between items-center gap-2">
                <button type="button" (click)="fillPracticeSample()" class="text-xs font-semibold text-primary hover:underline">
                  {{ i18n.lang() === 'ar' ? 'تعبئة نموذج صوتي تجريبي' : 'Load sample spoken attempt' }}
                </button>
                <button type="button" (click)="analyzeManual()" [disabled]="!transcriptDraft.trim()" class="btn btn-soft btn-sm">
                  <lucide-icon name="sparkles" [size]="14" />
                  {{ i18n.lang() === 'ar' ? 'تحليل النطق الآن' : 'Evaluate Pronunciation' }}
                </button>
              </div>
            </div>
          </div>
        </article>

        <!-- Latest Feedback Card -->
        @if (latestFeedback(); as fb) {
          <article class="card p-6 border-s-4 border-s-primary space-y-5">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p class="text-xs font-semibold uppercase tracking-wider text-primary">
                  {{ i18n.lang() === 'ar' ? 'تقرير النطق الفوري' : 'Instant Pronunciation Report' }}
                </p>
                <h3 class="mt-0.5 font-display text-2xl font-bold text-ink">
                  {{ fb.overallScore }}% ·
                  {{ fb.overallScore >= 85 ? (i18n.lang() === 'ar' ? 'ممتاز' : 'Excellent') : fb.overallScore >= 65 ? (i18n.lang() === 'ar' ? 'جيد جداً' : 'Solid') : (i18n.lang() === 'ar' ? 'يحتاج تدريباً' : 'Keep Practicing') }}
                </h3>
              </div>
              <span class="tag tone-brand">{{ fb.wpm }} WPM · {{ fb.durationSec }}s</span>
            </div>

            <div class="grid grid-cols-3 gap-3 text-center">
              <div class="rounded-card bg-surface-warm p-3">
                <p class="text-[0.6875rem] text-ink-muted">{{ i18n.lang() === 'ar' ? 'دقة الكلمات' : 'Accuracy' }}</p>
                <p class="mt-1 font-display text-xl font-bold text-ink">{{ fb.accuracyScore }}%</p>
              </div>
              <div class="rounded-card bg-surface-warm p-3">
                <p class="text-[0.6875rem] text-ink-muted">{{ i18n.lang() === 'ar' ? 'الطلاقة' : 'Fluency' }}</p>
                <p class="mt-1 font-display text-xl font-bold text-ink">{{ fb.fluencyScore }}%</p>
              </div>
              <div class="rounded-card bg-surface-warm p-3">
                <p class="text-[0.6875rem] text-ink-muted">{{ i18n.lang() === 'ar' ? 'وضوح النطق' : 'Clarity' }}</p>
                <p class="mt-1 font-display text-xl font-bold text-primary">{{ fb.pronunciationScore }}%</p>
              </div>
            </div>

            <!-- Word-by-word highlight -->
            <div>
              <p class="mb-2 text-xs font-semibold text-ink-muted">
                {{ i18n.lang() === 'ar' ? 'تحليل الكلمات (الأخضر مطابق، الأحمر يحتاج وضوحاً):' : 'Word-by-word match (green = clear, rose = check pronunciation):' }}
              </p>
              <div class="flex flex-wrap gap-1.5" dir="ltr">
                @for (t of fb.tokens; track $index) {
                  <span
                    class="rounded-md px-2.5 py-1 font-display text-sm font-semibold"
                    [class]="t.matched ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-red-50 text-red-700 border border-red-200'"
                  >
                    {{ t.word }}
                  </span>
                }
              </div>
            </div>

            <div class="rounded-card bg-surface-tint p-4 text-sm text-ink-body">
              <p class="font-display font-bold text-ink mb-1">
                {{ i18n.lang() === 'ar' ? 'ملاحظة المدرب:' : 'Coach Feedback:' }}
              </p>
              <p>{{ fb.coachFeedback | loc }}</p>
            </div>
          </article>
        }
      </div>

      <!-- Recent Speaking Attempts History -->
      <aside class="space-y-4">
        <div class="card p-5 space-y-4">
          <div class="flex items-center justify-between">
            <h3 class="font-display text-base font-bold text-ink">
              {{ i18n.lang() === 'ar' ? 'سجل محاولات التحدث' : 'Recent Speaking Attempts' }}
            </h3>
            <span class="tag tone-brand">Avg {{ speaking.averageScore() }}%</span>
          </div>

          <div class="space-y-3 max-h-[520px] overflow-y-auto pe-1">
            @for (item of speaking.history(); track item.id) {
              <div class="rounded-card border border-line/70 bg-surface-warm/40 p-3.5 space-y-1.5">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-display text-sm font-bold text-primary">{{ item.overallScore }}%</span>
                  <span class="text-[0.6875rem] text-ink-muted">{{ item.recordedAt | date: 'short' }}</span>
                </div>
                <p class="text-xs font-medium text-ink line-clamp-2" dir="ltr">{{ item.promptSentence }}</p>
                <p class="text-[0.6875rem] text-ink-body">{{ item.coachFeedback | loc }}</p>
              </div>
            } @empty {
              <div class="py-8 text-center text-xs text-ink-muted">
                <lucide-icon name="mic" [size]="26" class="mx-auto mb-2 opacity-40" />
                {{ i18n.lang() === 'ar' ? 'لم تسجّل أي محاولة بعد. ابدأ بأول جملة!' : 'No recordings analyzed yet. Record or evaluate your first sentence!' }}
              </div>
            }
          </div>
        </div>
      </aside>
    </section>
  `,
})
export class SpeakingPage {
  protected readonly speaking = inject(SpeakingPracticeService);
  protected readonly i18n = inject(LanguageService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly activePrompt = signal<SpeakingPrompt>(this.speaking.prompts[0]);
  protected readonly recording = signal(false);
  protected readonly elapsedSec = signal(0);
  protected readonly latestFeedback = signal<SpeakingFeedback | null>(null);
  protected readonly lastAudioUrl = signal<string | undefined>(undefined);
  protected readonly micNotice = signal<string | null>(null);

  protected transcriptDraft = '';

  private mediaRecorder: MediaRecorder | null = null;
  private mediaStream: MediaStream | null = null;
  private recognition: any = null;
  private timerHandle: any = null;
  private chunks: Blob[] = [];

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.cleanupRecording();
    });
  }

  protected selectPrompt(p: SpeakingPrompt): void {
    this.activePrompt.set(p);
    this.transcriptDraft = '';
    this.micNotice.set(null);
  }

  protected async startRecording(): Promise<void> {
    this.micNotice.set(null);
    this.elapsedSec.set(0);
    this.chunks = [];

    // Try Web Speech API in parallel when available
    try {
      const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRec) {
        this.recognition = new SpeechRec();
        this.recognition.lang = 'en-US';
        this.recognition.interimResults = true;
        this.recognition.continuous = true;
        this.recognition.onresult = (ev: any) => {
          let collected = '';
          for (let i = 0; i < ev.results.length; i++) {
            collected += ev.results[i][0].transcript + ' ';
          }
          if (collected.trim()) this.transcriptDraft = collected.trim();
        };
        this.recognition.start();
      }
    } catch {}

    try {
      if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
        this.mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        this.mediaRecorder = new MediaRecorder(this.mediaStream);
        this.mediaRecorder.ondataavailable = (e) => {
          if (e.data.size > 0) this.chunks.push(e.data);
        };
        this.mediaRecorder.onstop = () => {
          const blob = new Blob(this.chunks, { type: 'audio/webm' });
          const url = URL.createObjectURL(blob);
          this.lastAudioUrl.set(url);
          this.finalizeFeedback(url);
        };
        this.mediaRecorder.start();
        this.recording.set(true);
        this.startTimer();
        return;
      }
    } catch {
      this.micNotice.set(
        this.i18n.lang() === 'ar'
          ? 'تعذر الوصول للميكروفون — يمكنك كتابة إجابتك أو استخدام النموذج التجريبي بالأسفل للتقييم.'
          : 'Microphone permission unavailable — you can still type or load a sample response below to test pronunciation scoring.'
      );
    }

    // Fallback timed simulation mode if hardware mic unavailable
    this.recording.set(true);
    this.startTimer();
  }

  protected stopRecording(): void {
    this.recording.set(false);
    if (this.timerHandle) {
      clearInterval(this.timerHandle);
      this.timerHandle = null;
    }
    try {
      this.recognition?.stop();
    } catch {}

    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
      this.mediaStream?.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
      return;
    }

    this.finalizeFeedback(undefined);
  }

  protected fillPracticeSample(): void {
    const words = this.activePrompt().targetSentence.split(/\s+/);
    // Simulate a realistic 85% student reading (one missed word for educational diff)
    const sample = words.filter((_, idx) => idx !== 2).join(' ');
    this.transcriptDraft = sample;
  }

  protected analyzeManual(): void {
    if (!this.transcriptDraft.trim()) return;
    const secs = this.elapsedSec() || Math.max(4, Math.round(this.transcriptDraft.split(/\s+/).length / 2));
    const fb = this.speaking.evaluateAndSave(this.activePrompt(), this.transcriptDraft, secs, this.lastAudioUrl());
    this.latestFeedback.set(fb);
  }

  private finalizeFeedback(audioUrl?: string): void {
    const text = this.transcriptDraft.trim() || this.activePrompt().targetSentence;
    const fb = this.speaking.evaluateAndSave(
      this.activePrompt(),
      text,
      Math.max(3, this.elapsedSec()),
      audioUrl
    );
    this.latestFeedback.set(fb);
  }

  private startTimer(): void {
    if (this.timerHandle) clearInterval(this.timerHandle);
    this.timerHandle = setInterval(() => this.elapsedSec.update((s) => s + 1), 1000);
  }

  private cleanupRecording(): void {
    if (this.timerHandle) clearInterval(this.timerHandle);
    try {
      this.recognition?.stop();
    } catch {}
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
      } catch {}
    }
    this.mediaStream?.getTracks().forEach((t) => t.stop());
  }
}
