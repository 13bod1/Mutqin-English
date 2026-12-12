import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { AdminService } from '../../core/data/admin.service';
import { LanguageService } from '../../core/i18n/language.service';
import { LocalizePipe, TranslatePipe } from '../../core/i18n/translate.pipe';
import { AcademicStage } from '../../core/models/lecture';
import { LiveClass, LiveStatus } from '../../core/models/live';
import {
  NativeLiveStreamingService,
  OBS_INGEST_PRESETS,
  ObsBroadcastMode,
  ObsIngestPreset,
} from '../../core/services/native-live-streaming.service';
import { AccessEditorComponent } from './access-editor.component';
import { accessLabel, accessTone } from './access-label';
import { AdminHeaderComponent, DrawerComponent, StatComponent } from './admin-ui';

type Tab = 'upcoming' | 'past';

@Component({
  selector: 'app-admin-live',
  imports: [
    FormsModule,
    RouterLink,
    LucideAngularModule,
    TranslatePipe,
    LocalizePipe,
    DatePipe,
    DecimalPipe,
    AdminHeaderComponent,
    StatComponent,
    DrawerComponent,
    AccessEditorComponent,
  ],
  template: `
    <div class="space-y-6">
      <app-admin-header [title]="'admin.live.title' | t" [subtitle]="'admin.live.subtitle' | t">
        <button type="button" class="btn btn-soft" (click)="showObsSetup.set(!showObsSetup())">
          <lucide-icon name="sliders-horizontal" [size]="16" />
          {{ i18n.lang() === 'ar' ? 'إعدادات بث OBS' : 'OBS Setup' }}
        </button>
        <button type="button" class="btn btn-primary" (click)="create()">
          <lucide-icon name="calendar-plus" [size]="16" />{{ 'admin.live.schedule' | t }}
        </button>
      </app-admin-header>

      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <app-stat [label]="'admin.live.upcoming' | t" [value]="upcoming().length + ''" icon="calendar" [note]="nextNote()" />
        <app-stat [label]="'admin.live.seatsSold' | t" [value]="(seats() | number) ?? ''" icon="users" [note]="'admin.live.acrossSessions' | t: { n: upcoming().length }" />
        <app-stat [label]="'admin.live.revenue' | t" [value]="'access.price' | t: { n: (revenue() | number) ?? '' }" icon="banknote" [note]="'admin.live.inclPending' | t" />
        <app-stat
          [label]="'admin.live.streaming' | t"
          [value]="liveNowCount() > 0 ? ('LIVE · ' + liveNowCount()) : (streaming.obsConfig().mode === 'webrtc_obs' ? 'OBS WebRTC Ready' : 'OBS RTMP Ready')"
          icon="radio"
          [tone]="liveNowCount() > 0 ? 'tone-danger' : 'tone-success'"
          [valueClass]="liveNowCount() > 0 ? '!text-red-600 !text-2xl' : '!text-emerald-700 !text-xl'"
          [note]="streaming.obsConfig().playbackUrl ? 'External Playback URL configured' : 'Supports OBS Virtual Cam & RTMP'"
        />
      </div>

      <!-- Option A OBS Virtual Camera Quick-Launch Card -->
      @if (showObsSetup()) {
        <section class="card border-s-4 border-s-primary p-5 sm:p-6 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 class="font-display text-base font-bold text-ink flex items-center gap-2">
                <lucide-icon name="video" [size]="18" class="text-primary" />
                {{ i18n.lang() === 'ar' ? 'البث المباشر عبر OBS Virtual Camera (مباشرة بدون سيرفر)' : 'OBS Studio Live Broadcast Configuration (Option A: Direct WebRTC)' }}
              </h2>
              <p class="mt-0.5 text-xs text-ink-body">
                {{
                  i18n.lang() === 'ar'
                    ? 'افتح برنامج OBS واضغط Start Virtual Camera، ثم افتح Studio لأي حصة واضغط بدء البث لتظهر للطلاب فوراً بزمن تأخير أقل من ١.٥ ثانية.'
                    : 'Open OBS Studio -> Start Virtual Camera, then open Live Studio on any session below to broadcast live video & audio directly to students (<1.5s latency).'
                }}
              </p>
            </div>
            <div class="flex gap-1.5 rounded-full border border-line bg-surface-warm p-1">
              <button
                type="button"
                (click)="setObsMode('webrtc_obs')"
                class="rounded-full px-3.5 py-1 font-display text-xs font-bold transition"
                [class]="streaming.obsConfig().mode === 'webrtc_obs' ? 'bg-primary text-white' : 'text-ink-body'"
              >
                OBS Virtual Cam (WebRTC)
              </button>
              <button
                type="button"
                (click)="setObsMode('obs_rtmp')"
                class="rounded-full px-3.5 py-1 font-display text-xs font-bold transition"
                [class]="streaming.obsConfig().mode === 'obs_rtmp' ? 'bg-primary text-white' : 'text-ink-body'"
              >
                OBS RTMP -> HLS / YouTube
              </button>
            </div>
          </div>

          @if (streaming.obsConfig().mode === 'webrtc_obs') {
            <div class="grid gap-3 sm:grid-cols-3 text-xs">
              <div class="rounded-card border border-line/70 bg-surface-warm/70 p-3">
                <p class="font-display font-bold text-primary">Step 1 · OBS Studio</p>
                <p class="mt-1 text-ink-body">Arrange your slides/camera in OBS and click <strong>Start Virtual Camera</strong>.</p>
              </div>
              <div class="rounded-card border border-line/70 bg-surface-warm/70 p-3">
                <p class="font-display font-bold text-primary">Step 2 · Studio Preview</p>
                <p class="mt-1 text-ink-body">Click <strong>Studio</strong> on a session below and connect <strong>OBS Virtual Camera</strong>.</p>
              </div>
              <div class="rounded-card border border-line/70 bg-surface-warm/70 p-3">
                <p class="font-display font-bold text-primary">Step 3 · Go Live</p>
                <p class="mt-1 text-ink-body">Click <strong>Start Broadcast</strong> — students watching <code>/live/:id</code> see you live.</p>
              </div>
            </div>
          } @else {
            <div class="grid gap-4 md:grid-cols-3">
              <label class="block">
                <span class="field-label">RTMP Ingest Preset</span>
                <select
                  class="input input-plain text-sm"
                  [ngModel]="streaming.obsConfig().ingestPreset"
                  (ngModelChange)="changePreset($event)"
                >
                  @for (p of presetKeys; track p) {
                    <option [value]="p">{{ presets[p].label }}</option>
                  }
                </select>
              </label>

              <div>
                <span class="field-label">OBS Server (Settings -> Stream -> Server)</span>
                <div class="flex gap-1.5">
                  <input
                    type="text"
                    class="input input-plain text-xs font-mono"
                    dir="ltr"
                    [ngModel]="streaming.obsConfig().serverUrl"
                    (ngModelChange)="streaming.updateObsConfig({ serverUrl: $event })"
                  />
                  <button type="button" class="btn-icon shrink-0" (click)="copy(streaming.obsConfig().serverUrl)" title="Copy">
                    <lucide-icon name="copy" [size]="15" />
                  </button>
                </div>
              </div>

              <div>
                <span class="field-label">OBS Stream Key</span>
                <div class="flex gap-1.5">
                  <input
                    [type]="showObsKey() ? 'text' : 'password'"
                    class="input input-plain text-xs font-mono"
                    dir="ltr"
                    [ngModel]="streaming.obsConfig().streamKey"
                    (ngModelChange)="streaming.updateObsConfig({ streamKey: $event })"
                  />
                  <button type="button" class="btn-icon shrink-0" (click)="showObsKey.set(!showObsKey())" title="Show/Hide">
                    <lucide-icon [name]="showObsKey() ? 'eye-off' : 'eye'" [size]="15" />
                  </button>
                  <button type="button" class="btn-icon shrink-0" (click)="copy(streaming.obsConfig().streamKey)" title="Copy">
                    <lucide-icon name="copy" [size]="15" />
                  </button>
                  <button type="button" class="btn-icon shrink-0" (click)="streaming.regenerateStreamKey()" title="Regenerate Key">
                    <lucide-icon name="refresh-cw" [size]="15" />
                  </button>
                </div>
              </div>
            </div>

            <div class="grid gap-4 md:grid-cols-[1fr_auto] items-end">
              <label class="block">
                <span class="field-label">Default Student Playback URL (YouTube Live link, Twitch, or .m3u8 HLS)</span>
                <input
                  type="url"
                  class="input input-plain text-sm [unicode-bidi:plaintext]"
                  dir="ltr"
                  placeholder="https://www.youtube.com/watch?v=... or https://stream.mux.com/...m3u8"
                  [ngModel]="streaming.obsConfig().playbackUrl"
                  (ngModelChange)="streaming.updateObsConfig({ playbackUrl: $event })"
                />
                <span class="mt-1 block text-xs text-ink-muted">{{ presets[streaming.obsConfig().ingestPreset].hint }}</span>
              </label>
              <span class="tag tone-brand py-2 px-3 text-xs">
                Recommended OBS Bitrate: {{ streaming.obsConfig().videoBitrateKbps }} kbps · Keyframe 2s
              </span>
            </div>
          }
        </section>
      }

      <div class="seg" role="tablist">
        <button type="button" role="tab" [class.seg-on]="tab() === 'upcoming'" [attr.aria-selected]="tab() === 'upcoming'" (click)="tab.set('upcoming')">{{ 'admin.live.tabUpcoming' | t: { n: upcoming().length } }}</button>
        <button type="button" role="tab" [class.seg-on]="tab() === 'past'" [attr.aria-selected]="tab() === 'past'" (click)="tab.set('past')">{{ 'admin.live.tabPast' | t: { n: past().length } }}</button>
      </div>

      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr><th>{{ 'admin.cols.session' | t }}</th><th>{{ 'admin.cols.date' | t }}</th><th>{{ 'admin.cols.access' | t }}</th><th>{{ 'admin.cols.enrolled' | t }}</th><th>{{ 'admin.cols.status' | t }}</th><th><span class="sr-only">{{ 'admin.cols.actions' | t }}</span></th></tr>
          </thead>
          <tbody>
            @for (s of (tab() === 'upcoming' ? upcoming() : past()); track s.id) {
              <tr>
                <td>
                  <div class="flex items-center gap-3">
                    @if (s.thumbnail) {
                      <div class="relative h-12 w-20 shrink-0 overflow-hidden rounded-lg bg-ink/10 border border-line/60">
                        <img [src]="s.thumbnail" [alt]="s.title.en" class="h-full w-full object-cover" />
                        <span class="absolute inset-0 flex items-center justify-center bg-black/25">
                          <lucide-icon name="radio" [size]="14" class="text-white" />
                        </span>
                      </div>
                    } @else {
                      <span class="icon-tile" [class]="s.status === 'ended' ? 'tone-neutral' : 'bg-surface-highlight/70'"><lucide-icon name="radio" [size]="18" /></span>
                    }
                    <div>
                      <p class="font-display font-semibold text-ink">{{ s.title | loc }}</p>
                      <p class="text-xs text-ink-muted">
                        {{ 'stagesShort.' + s.stage | t }} · {{ 'common.minutes' | t: { n: s.durationMin } }}
                        @if (s.playbackUrl) {
                          · <span class="text-emerald-700 font-semibold">Stream URL set</span>
                        }
                      </p>
                    </div>
                  </div>
                </td>
                <td class="whitespace-nowrap">{{ s.startsAt | date: 'EEE d MMM · h:mm a' : 'Africa/Cairo' : i18n.lang() }}</td>
                <td><span class="tag whitespace-nowrap" [class]="tone(s)">{{ label(s) }}</span></td>
                <td>
                  <p class="font-display text-[0.8125rem] font-semibold text-ink" dir="ltr">{{ s.seatsTaken }} / {{ s.maxSeats }}</p>
                  <div class="progress-track mt-1.5 h-1.5 w-28"><div class="progress-fill" [style.width.%]="(s.seatsTaken / s.maxSeats) * 100"></div></div>
                </td>
                <td><span class="tag" [class]="statusTone[s.status]">{{ 'live.status.' + s.status | t }}</span></td>
                <td>
                  <div class="flex justify-end gap-2">
                    @if (s.status === 'scheduled') {
                      <button type="button" (click)="quickGoLive(s)" class="btn btn-soft btn-sm text-xs text-red-600 hover:bg-red-50">
                        <lucide-icon name="radio" [size]="13" /> Go Live
                      </button>
                    } @else if (s.status === 'live') {
                      <button type="button" (click)="quickEnd(s)" class="btn btn-soft btn-sm text-xs">
                        End
                      </button>
                    }
                    @if (s.status !== 'ended') {
                      <a [routerLink]="['/live', s.id, 'studio']" class="btn btn-sm" [class]="s.status === 'live' ? 'btn-live' : 'btn-primary'">
                        <lucide-icon name="video" [size]="14" />{{ 'admin.live.studio' | t }}
                      </a>
                    } @else {
                      <a [routerLink]="['/live', s.id]" class="btn btn-soft btn-sm">
                        <lucide-icon name="circle-play" [size]="14" />{{ 'admin.live.replay' | t }}
                      </a>
                    }
                    <button type="button" class="btn-icon" (click)="edit(s)" [attr.aria-label]="'admin.edit' | t"><lucide-icon name="pencil" [size]="14" /></button>
                  </div>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="6" class="py-10 text-center text-ink-muted">{{ 'admin.noResults' | t }}</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>

    @if (draft(); as d) {
      <app-drawer [title]="(isNew() ? 'admin.live.schedule' : 'admin.live.edit') | t" [subtitle]="'admin.live.drawerSub' | t" (closed)="draft.set(null)">
        <label class="block"><span class="field-label">{{ 'admin.lectures.titleEn' | t }}</span>
          <input class="input input-plain" dir="ltr" [ngModel]="d.title.en" (ngModelChange)="patch({ title: { en: $event, ar: d.title.ar } })" /></label>
        <label class="block"><span class="field-label">{{ 'admin.lectures.titleAr' | t }}</span>
          <input class="input input-plain" dir="rtl" lang="ar" [ngModel]="d.title.ar" (ngModelChange)="patch({ title: { en: d.title.en, ar: $event } })" /></label>
        <div class="grid grid-cols-2 gap-4">
          <label class="block">
            <span class="field-label">{{ 'admin.cols.status' | t }}</span>
            <select class="input input-plain" [ngModel]="d.status" (ngModelChange)="patch({ status: $event })">
              <option value="scheduled">Scheduled (Upcoming)</option>
              <option value="live">Live Now (Broadcast Immediately)</option>
              <option value="ended">Ended</option>
            </select>
          </label>
          <label class="block"><span class="field-label">{{ 'admin.cols.stage' | t }}</span>
            <select class="input input-plain" [ngModel]="d.stage" (ngModelChange)="patch({ stage: $event })">
              @for (st of stages; track st) { <option [value]="st">{{ 'stagesShort.' + st | t }}</option> }
            </select>
          </label>
          <label class="block col-span-2">
            <span class="field-label">{{ 'admin.live.startsAt' | t }}</span>
            <input type="datetime-local" class="input input-plain text-sm" [ngModel]="local(d.startsAt)" (ngModelChange)="patch({ startsAt: iso($event) })" />
            @if (!startInFuture()) {
              <span class="mt-1 flex items-center gap-1 text-xs font-semibold text-danger"><lucide-icon name="triangle-alert" [size]="13" />Start time must be in the future for scheduled sessions (or switch Status to "Live Now").</span>
            }
          </label>
          <label class="block"><span class="field-label">{{ 'admin.live.duration' | t }}</span>
            <input type="number" min="15" step="15" class="input input-plain" [ngModel]="d.durationMin" (ngModelChange)="patch({ durationMin: +$event })" /></label>
          <label class="block"><span class="field-label">{{ 'admin.live.maxSeats' | t }}</span>
            <input type="number" min="1" max="400" class="input input-plain" [ngModel]="d.maxSeats" (ngModelChange)="patch({ maxSeats: +$event })" /></label>
        </div>
        <label class="block">
          <span class="field-label">{{ 'admin.live.streamUrl' | t }}</span>
          <input type="url" class="input input-plain [unicode-bidi:plaintext]" dir="ltr" placeholder="https://www.youtube.com/watch?v=... or https://.../stream.m3u8"
            [ngModel]="d.playbackUrl ?? ''" (ngModelChange)="patch({ playbackUrl: $event || undefined })" />
          @if (d.playbackUrl && !urlValid()) {
            <span class="mt-1 flex items-center gap-1 text-xs font-semibold text-danger"><lucide-icon name="triangle-alert" [size]="13" />Enter a valid URL (https://…).</span>
          }
          <span class="mt-1 block text-xs text-ink-muted">Leave blank if streaming directly from OBS Virtual Camera / Webcam inside Live Studio.</span>
        </label>
        <div class="space-y-2">
          <span class="field-label">{{ i18n.lang() === 'ar' ? 'صورة الغلاف (Thumbnail)' : 'Session Thumbnail' }}</span>
          <div class="flex items-center gap-3">
            <div class="relative h-14 w-24 shrink-0 overflow-hidden rounded-lg border border-line bg-surface-tint">
              @if (d.thumbnail) {
                <img [src]="d.thumbnail" alt="Preview" class="h-full w-full object-cover" />
              } @else {
                <span class="flex h-full w-full items-center justify-center text-ink-muted"><lucide-icon name="image" [size]="20" /></span>
              }
            </div>
            <input type="text" class="input input-plain flex-1 text-sm [unicode-bidi:plaintext]" dir="ltr"
              placeholder="/images/thumb-grammar.svg or image URL"
              [ngModel]="d.thumbnail ?? ''" (ngModelChange)="patch({ thumbnail: $event || undefined })" />
          </div>
          <div class="flex flex-wrap gap-1.5 pt-1">
            <button type="button" class="btn btn-soft btn-xs text-xs" (click)="patch({ thumbnail: '/images/thumb-grammar.svg' })">Grammar</button>
            <button type="button" class="btn btn-soft btn-xs text-xs" (click)="patch({ thumbnail: '/images/thumb-exam.svg' })">Exam</button>
            <button type="button" class="btn btn-soft btn-xs text-xs" (click)="patch({ thumbnail: '/images/thumb-phrasal.svg' })">Phrasal</button>
            <button type="button" class="btn btn-soft btn-xs text-xs" (click)="patch({ thumbnail: '/images/thumb-phonetics.svg' })">Phonetics</button>
          </div>
        </div>
        <app-access-editor [value]="d.access" (valueChange)="patch({ access: $event })" [defaultPrice]="350" />
        <button footer type="button" class="btn btn-soft" (click)="draft.set(null)">{{ 'admin.cancel' | t }}</button>
        <button footer type="button" class="btn btn-primary" [disabled]="!valid()" (click)="save()">{{ 'admin.save' | t }}</button>
      </app-drawer>
    }
  `,
})
export class AdminLivePage {
  protected readonly admin = inject(AdminService);
  protected readonly i18n = inject(LanguageService);
  protected readonly streaming = inject(NativeLiveStreamingService);
  protected readonly stages: AcademicStage[] = ['prep', 'sec1', 'sec2', 'sec3', 'university'];
  protected readonly statusTone: Record<LiveStatus, string> = { live: 'tone-danger', scheduled: 'tone-gold', ended: 'tone-neutral' };

  protected readonly presets = OBS_INGEST_PRESETS;
  protected readonly presetKeys: ObsIngestPreset[] = ['youtube', 'twitch', 'mux', 'custom'];
  protected readonly showObsSetup = signal(true);
  protected readonly showObsKey = signal(false);

  protected readonly tab = signal<Tab>('upcoming');
  protected readonly draft = signal<LiveClass | null>(null);
  protected readonly isNew = signal(false);

  protected readonly upcoming = computed(() => this.admin.liveClasses().filter((s) => s.status !== 'ended').sort((a, b) => a.startsAt.localeCompare(b.startsAt)));
  protected readonly past = computed(() => this.admin.liveClasses().filter((s) => s.status === 'ended'));
  protected readonly liveNowCount = computed(() => this.admin.liveClasses().filter((s) => s.status === 'live').length);
  protected readonly seats = computed(() => this.upcoming().reduce((n, s) => n + s.seatsTaken, 0));
  protected readonly revenue = computed(() => this.upcoming().reduce((n, s) => n + (s.access.type === 'paid' ? s.seatsTaken * (s.access.priceEgp ?? 0) : 0), 0));
  protected readonly nextNote = computed(() => {
    const n = this.upcoming().find((s) => s.status === 'scheduled');
    if (!n) return '';
    const d = new Date(n.startsAt).toLocaleDateString(this.i18n.lang() === 'ar' ? 'ar-EG' : 'en-GB', { timeZone: 'Africa/Cairo', weekday: 'short', day: 'numeric', month: 'short' });
    return this.i18n.t('admin.live.next', { date: d });
  });
  protected readonly valid = computed(() => {
    const d = this.draft();
    if (!d) return false;
    const titleOk = !!d.title.en.trim();
    const seatsOk = d.maxSeats > 0;
    const pricedOk = d.access.type !== 'paid' || (d.access.priceEgp ?? 0) > 0;
    return titleOk && seatsOk && pricedOk && this.startInFuture() && this.urlValid();
  });

  protected readonly startInFuture = computed(() => {
    const d = this.draft();
    if (!d) return true;
    if (d.status === 'live' || d.status === 'ended') return true;
    if (!this.isNew()) return true;
    return new Date(d.startsAt) > new Date();
  });

  protected readonly urlValid = computed(() => {
    const url = this.draft()?.playbackUrl;
    if (!url) return true;
    try {
      const parsed = new URL(url);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  });

  protected setObsMode(mode: ObsBroadcastMode): void {
    this.streaming.updateObsConfig({ mode });
  }

  protected changePreset(preset: ObsIngestPreset): void {
    this.streaming.updateObsConfig({
      ingestPreset: preset,
      serverUrl: OBS_INGEST_PRESETS[preset].serverUrl,
    });
  }

  protected quickGoLive(s: LiveClass): void {
    const defaultUrl = this.streaming.obsConfig().playbackUrl?.trim();
    this.admin.saveLive({
      ...s,
      status: 'live',
      viewers: s.viewers || 1,
      playbackUrl: s.playbackUrl || (defaultUrl || undefined),
    });
  }

  protected quickEnd(s: LiveClass): void {
    this.admin.saveLive({
      ...s,
      status: 'ended',
    });
  }

  protected copy(v: string): void {
    navigator.clipboard?.writeText(v).catch(() => {});
  }

  protected label(s: LiveClass): string {
    return accessLabel(this.i18n, s.access);
  }

  protected tone(s: LiveClass): string {
    return accessTone(s.access);
  }

  protected create(): void {
    this.isNew.set(true);
    const future = new Date(Date.now() + 2 * 3600 * 1000).toISOString();
    this.draft.set({
      id: 'live-' + Date.now(),
      title: { en: '', ar: '' },
      description: { en: '', ar: '' },
      stage: 'sec3',
      startsAt: future,
      durationMin: 120,
      status: 'scheduled',
      access: { type: 'included' },
      seatsTaken: 0,
      maxSeats: 400,
      thumbnail: '/images/thumb-grammar.svg',
      playbackUrl: this.streaming.obsConfig().playbackUrl || undefined,
    });
  }

  protected edit(s: LiveClass): void {
    this.isNew.set(false);
    this.draft.set(structuredClone(s));
  }

  protected patch(p: Partial<LiveClass>): void {
    this.draft.update((d) => (d ? { ...d, ...p } : d));
  }

  protected save(): void {
    const d = this.draft();
    if (!d || !this.valid()) return;
    this.admin.saveLive(d);
    this.draft.set(null);
  }

  protected local(iso: string): string {
    const d = new Date(iso);
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(d);
    const g = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
    return `${g('year')}-${g('month')}-${g('day')}T${g('hour') === '24' ? '00' : g('hour')}:${g('minute')}`;
  }

  protected iso(local: string): string {
    if (!local) return new Date().toISOString();
    const guess = new Date(local + 'Z');
    const cairo = new Date(guess.toLocaleString('en-US', { timeZone: 'Africa/Cairo' }));
    const utc = new Date(guess.toLocaleString('en-US', { timeZone: 'UTC' }));
    return new Date(guess.getTime() - (cairo.getTime() - utc.getTime())).toISOString();
  }
}
