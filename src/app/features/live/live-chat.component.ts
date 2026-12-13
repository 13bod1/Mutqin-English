import { DatePipe } from '@angular/common';
import { Component, ElementRef, computed, effect, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { AuthService } from '../../core/data/auth.service';
import { LanguageService } from '../../core/i18n/language.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { ChatMessage } from '../../core/models/live';
import { LiveComment, LiveCommentsService } from '../../core/services/live-comments.service';

export type ChatMode = 'open' | 'closed' | 'locked' | 'notStarted';

interface ChatViewItem {
  id: string;
  author: string;
  initials: string;
  text: string;
  at: string;
  teacher?: boolean;
  assistant?: boolean;
  pinned?: boolean;
  status?: 'pending' | 'approved' | 'hidden';
  approvedBy?: string;
}

/**
 * Live chat & real-time moderated comments panel.
 * Supports Admin (Mr. Adel), Teaching Assistants, and Students with live approval sync.
 */
@Component({
  selector: 'app-live-chat',
  imports: [FormsModule, LucideAngularModule, TranslatePipe, DatePipe],
  host: { class: 'card flex min-h-0 flex-col overflow-hidden' },
  template: `
    <header class="flex items-center justify-between gap-2 border-b border-line/60 px-5 py-4">
      <h2 class="flex items-center gap-2 font-display text-[0.9375rem] font-bold text-ink">
        <lucide-icon name="message-square" [size]="18" class="text-primary" />
        {{ (canModerate() ? 'live.chat.moderation' : mode() === 'closed' ? 'live.chat.readOnly' : 'live.chat.title') | t }}
      </h2>
      <div class="flex items-center gap-1.5">
        @if (canModerate() && pendingCount() > 0) {
          <span class="tag tone-warning">{{ 'live.chat.pendingQueue' | t: { n: pendingCount() } }}</span>
        }
        @switch (mode()) {
          @case ('open') { <span class="tag tone-success"><lucide-icon name="users" [size]="12" />{{ 'live.chat.online' | t: { n: online() } }}</span> }
          @case ('closed') { <span class="tag tone-neutral">{{ 'live.chat.closed' | t }}</span> }
          @case ('notStarted') { <span class="tag tone-brand">{{ 'live.chat.opensAt' | t: { time: opensAt() } }}</span> }
        }
      </div>
    </header>

    <div #list class="flex-1 space-y-3.5 overflow-y-auto p-5" role="log" aria-live="polite">
      @if (mode() === 'locked' || mode() === 'notStarted' || displayItems().length === 0) {
        <div class="flex h-full min-h-48 flex-col items-center justify-center gap-2 text-center">
          <span class="icon-tile h-12 w-12"><lucide-icon [name]="mode() === 'locked' ? 'lock' : 'message-circle'" [size]="20" /></span>
          <p class="font-display text-[0.9375rem] font-bold text-ink">{{ (mode() === 'locked' ? 'live.chat.lockedTitle' : 'live.chat.emptyTitle') | t }}</p>
          <p class="max-w-[240px] text-[0.8125rem] leading-5 text-ink-muted">{{ (mode() === 'locked' ? 'live.chat.lockedText' : 'live.chat.emptyText') | t }}</p>
        </div>
      } @else {
        @for (m of displayItems(); track m.id) {
          <div class="flex gap-2.5 rounded-card p-2.5 transition"
            [class]="m.status === 'pending'
              ? 'border border-amber-300 bg-amber-50/80'
              : m.pinned
                ? 'bg-gold-soft p-3'
                : ''">
            <span class="grid h-7 w-7 shrink-0 place-items-center rounded-full font-display text-[0.625rem] font-bold"
              [class]="m.teacher
                ? 'bg-primary text-white'
                : m.assistant
                  ? 'bg-amber-600 text-white'
                  : 'bg-surface-highlight text-primary'">{{ m.initials }}</span>
            <div class="min-w-0 flex-1">
              <p class="flex flex-wrap items-center gap-1.5">
                <span class="font-display text-[0.8125rem] font-bold text-ink">{{ m.author }}</span>
                @if (m.teacher) { <span class="tag bg-primary text-white">{{ 'live.chat.teacher' | t }}</span> }
                @if (m.assistant) { <span class="tag bg-amber-600 text-white">{{ 'live.chat.assistant' | t }}</span> }
                @if (m.status === 'pending') {
                  <span class="tag tone-warning">{{ 'live.chat.pendingApproval' | t }}</span>
                }
                @if (m.pinned) {
                  <span class="tag bg-gold text-white"><lucide-icon name="pin" [size]="11" />{{ 'live.chat.pinned' | t }}</span>
                } @else {
                  <span class="text-[0.6875rem] text-ink-muted">{{ m.at | date: 'h:mm a' : 'Africa/Cairo' : i18n.lang() }}</span>
                }
              </p>
              <p class="mt-0.5 break-words text-[0.8125rem] leading-[1.2rem] text-ink-body" dir="auto">{{ m.text }}</p>
            </div>
            @if (canModerate()) {
              <div class="flex shrink-0 items-start gap-1">
                @if (m.status === 'pending') {
                  <button type="button" class="btn-icon h-7 w-7 bg-emerald-600 text-white hover:bg-emerald-700"
                    (click)="approve(m)" [attr.aria-label]="'live.chat.approve' | t" [title]="'live.chat.approve' | t">
                    <lucide-icon name="check" [size]="13" />
                  </button>
                  <button type="button" class="btn-icon h-7 w-7 text-danger"
                    (click)="hide(m)" [attr.aria-label]="'live.chat.reject' | t" [title]="'live.chat.reject' | t">
                    <lucide-icon name="eye-off" [size]="13" />
                  </button>
                }
                <button type="button" class="btn-icon h-7 w-7" (click)="pin(m)" [attr.aria-label]="'live.chat.pin' | t" [title]="'live.chat.pin' | t">
                  <lucide-icon name="pin" [size]="13" />
                </button>
                <button type="button" class="btn-icon h-7 w-7 text-danger" (click)="remove(m)" [attr.aria-label]="'live.chat.delete' | t" [title]="'live.chat.delete' | t">
                  <lucide-icon name="trash-2" [size]="13" />
                </button>
              </div>
            }
          </div>
        }
      }
    </div>

    @if (submittedNotice()) {
      <p class="border-t border-amber-200 bg-amber-50 px-4 py-1.5 text-[0.6875rem] font-medium text-amber-900">
        {{ 'live.chat.submittedNotice' | t }}
      </p>
    }

    <form class="flex items-center gap-2 border-t border-line/60 px-4 py-3" [class.bg-surface-tint]="mode() !== 'open'" (ngSubmit)="send()">
      <label class="relative flex-1">
        <span class="sr-only">{{ 'live.chat.placeholder' | t }}</span>
        @if (mode() !== 'open') { <lucide-icon name="lock" [size]="14" class="input-icon start-3" /> }
        <input [(ngModel)]="draft" name="msg" maxlength="300" autocomplete="off" [disabled]="mode() !== 'open'"
          [placeholder]="placeholder() | t" dir="auto"
          class="input h-10 text-[0.8125rem] disabled:bg-surface-tint2" [class]="mode() !== 'open' ? 'ps-9' : 'ps-3.5'" />
      </label>
      <button type="submit" class="grid h-10 w-10 shrink-0 place-items-center rounded-card bg-primary text-white transition hover:bg-primary-hover disabled:bg-surface-tint3 disabled:text-ink-muted"
        [disabled]="mode() !== 'open' || !draft().trim()" [attr.aria-label]="'live.chat.send' | t">
        <lucide-icon name="send" [size]="16" class="flip-rtl" />
      </button>
    </form>
  `,
})
export class LiveChatComponent {
  readonly sessionId = input<string>('');
  readonly messages = input<ChatMessage[]>([]);
  readonly mode = input<ChatMode>('open');
  readonly moderator = input(false);
  readonly online = input(0);
  readonly opensAt = input('');

  protected readonly i18n = inject(LanguageService);
  private readonly auth = inject(AuthService);
  private readonly commentsSvc = inject(LiveCommentsService);
  private readonly listEl = viewChild<ElementRef<HTMLElement>>('list');

  private readonly localItems = linkedSignal<ChatViewItem[]>(() =>
    this.messages().map((m) => ({ ...m, status: 'approved' as const }))
  );

  protected readonly canModerate = computed(() => this.moderator() || this.auth.isStaff());
  protected readonly draft = signal('');
  protected readonly submittedNotice = signal(false);

  protected readonly displayItems = computed<ChatViewItem[]>(() => {
    const sid = this.sessionId();
    if (!sid) return this.localItems();
    const list: LiveComment[] = this.commentsSvc.visibleForUser(
      sid,
      this.auth.user()?.id,
      this.canModerate()
    );
    return list.map((c) => ({
      id: c.id,
      author: c.author,
      initials: c.initials,
      text: c.text,
      at: c.at,
      teacher: c.authorRole === 'admin' || c.teacher,
      assistant: c.authorRole === 'assistant',
      pinned: c.pinned,
      status: c.status,
      approvedBy: c.approvedBy,
    }));
  });

  protected readonly pendingCount = computed(() => {
    const sid = this.sessionId();
    if (!sid) return 0;
    return this.commentsSvc.getComments(sid).filter((c) => c.status === 'pending').length;
  });

  protected readonly placeholder = computed(() => {
    switch (this.mode()) {
      case 'locked': return 'live.chat.phLocked';
      case 'closed': return 'live.chat.phClosed';
      case 'notStarted': return 'live.chat.phNotStarted';
      default: {
        const role = this.auth.user()?.role;
        if (role === 'assistant') return 'live.chat.phAssistant';
        if (role === 'admin' || this.moderator()) return 'live.chat.phTeacher';
        return 'live.chat.placeholder';
      }
    }
  });

  constructor() {
    effect(() => {
      const sid = this.sessionId();
      if (sid) {
        this.commentsSvc.connectSession(sid);
      }
    });
  }

  protected send(): void {
    const text = this.draft().trim();
    if (!text || this.mode() !== 'open') return;
    const sid = this.sessionId();
    const u = this.auth.user();

    if (sid) {
      const forceRole = u?.role === 'assistant'
        ? 'assistant'
        : u?.role === 'admin' || this.moderator()
          ? 'admin'
          : 'student';
      const created = this.commentsSvc.postComment(sid, text, forceRole);
      if (created?.status === 'pending') {
        this.submittedNotice.set(true);
        setTimeout(() => this.submittedNotice.set(false), 4500);
      }
    } else {
      this.localItems.update((l) => [
        ...l,
        {
          id: crypto.randomUUID?.() ?? String(Date.now()),
          author: this.moderator() ? 'Mr. Adel Mostafa' : u?.fullName ?? 'Student',
          initials: this.moderator() ? 'AM' : u?.initials ?? 'ME',
          teacher: this.moderator() && u?.role !== 'assistant',
          assistant: u?.role === 'assistant',
          text,
          at: new Date().toISOString(),
          status: 'approved',
        },
      ]);
    }

    this.draft.set('');
    queueMicrotask(() => {
      const el = this.listEl()?.nativeElement;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }

  protected approve(m: ChatViewItem): void {
    const sid = this.sessionId();
    if (sid) {
      this.commentsSvc.approveComment(sid, m.id);
    }
  }

  protected hide(m: ChatViewItem): void {
    const sid = this.sessionId();
    if (sid) {
      this.commentsSvc.hideComment(sid, m.id);
    }
  }

  protected pin(m: ChatViewItem): void {
    const sid = this.sessionId();
    if (sid) {
      this.commentsSvc.togglePin(sid, m.id);
    } else {
      this.localItems.update((l) => l.map((x) => ({ ...x, pinned: x.id === m.id ? !x.pinned : x.pinned })));
    }
  }

  protected remove(m: ChatViewItem): void {
    const sid = this.sessionId();
    if (sid) {
      this.commentsSvc.deleteComment(sid, m.id);
    } else {
      this.localItems.update((l) => l.filter((x) => x.id !== m.id));
    }
  }
}
