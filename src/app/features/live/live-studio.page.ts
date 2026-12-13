import { DatePipe } from '@angular/common';
import {
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  linkedSignal,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { switchMap } from 'rxjs';
import { AdminService } from '../../core/data/admin.service';
import { LiveClassService } from '../../core/data/live-class.service';
import { LanguageService } from '../../core/i18n/language.service';
import { LocalizePipe, TranslatePipe } from '../../core/i18n/translate.pipe';
import { LiveStatus } from '../../core/models/live';
import { LiveCommentsService } from '../../core/services/live-comments.service';
import {
  NativeLiveStreamingService,
  OBS_INGEST_PRESETS,
  ObsIngestPreset,
  resolveStreamSource,
} from '../../core/services/native-live-streaming.service';
import { StatePanelComponent } from '../../shared/ui/state-panel.component';
import { LiveChatComponent } from './live-chat.component';
import { LiveQnaComponent } from './live-qna.component';

/** /live/:id/studio — real OBS Virtual Cam / WebRTC & RTMP live broadcast control room. */
@Component({
  selector: 'app-live-studio',
  imports: [
    FormsModule,
    RouterLink,
    LucideAngularModule,
    TranslatePipe,
    LocalizePipe,
    DatePipe,
    LiveChatComponent,
    LiveQnaComponent,
    StatePanelComponent,
  ],
  template: `
    <section class="container-page py-6 md:py-10">
      <nav class="flex flex-wrap items-center gap-2 text-sm text-ink-muted" [attr.aria-label]="'pay.breadcrumb' | t">
        <a routerLink="/admin/live" class="hover:text-ink">{{ 'nav.live' | t }}</a>
        <lucide-icon name="chevron-right" [size]="14" class="flip-rtl" />
        <span class="font-medium text-ink">{{ 'studio.crumb' | t }}</span>
      </nav>

      @if (session() === null) {
        <app-state-panel class="mt-10" icon="circle-alert" [title]="'live.notFound.title' | t" [text]="'live.notFound.text' | t">
          <a actions routerLink="/admin/live" class="btn btn-primary">{{ 'live.allSessions' | t }}</a>
        </app-state-panel>
      } @else if (session(); as s) {
        <header class="mt-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p class="eyebrow">{{ 'studio.eyebrow' | t }}</p>
            <h1 class="mt-2 font-display text-[1.75rem] font-bold leading-9 md:text-[2rem]">{{ 'studio.title' | t }}</h1>
            <p class="mt-1 text-ink-body">{{ s.title | loc }} · {{ s.startsAt | date: 'EEE d MMM y · h:mm a' : 'Africa/Cairo' : i18n.lang() }}</p>
          </div>
          <div class="flex flex-wrap items-center gap-3">
            <a [routerLink]="['/live', s.id]" target="_blank" class="btn btn-soft btn-sm">
              <lucide-icon name="external-link" [size]="15" />
              {{ i18n.lang() === 'ar' ? 'فتح صفحة الطالب' : 'Open Student View' }}
            </a>
            @switch (status()) {
              @case ('live') {
                <button type="button" class="btn btn-soft" (click)="paused.set(!paused())">
                  <lucide-icon [name]="paused() ? 'play' : 'circle-pause'" [size]="16" />{{ (paused() ? 'studio.resume' : 'studio.pause') | t }}
                </button>
                <button type="button" class="btn btn-danger" (click)="endAndArchive()">
                  <lucide-icon name="circle-x" [size]="16" />{{ 'nativeLive.stopBroadcast' | t }}
                </button>
              }
              @case ('scheduled') {
                <button type="button" class="btn btn-live" (click)="startLive()">
                  <lucide-icon name="radio" [size]="16" />{{ 'nativeLive.startBroadcast' | t }}
                </button>
              }
              @case ('ended') {
                <button type="button" class="btn btn-live" (click)="startLive()">
                  <lucide-icon name="radio" [size]="16" /> Re-open Live Stream
                </button>
                <span class="tag tone-neutral px-3 py-1.5 text-xs">{{ 'studio.endedTag' | t }}</span>
              }
            }
          </div>
        </header>

        <!-- Archived confirmation banner -->
        @if (archivedLectureId()) {
          <div class="note tone-success mt-4 items-center">
            <lucide-icon name="circle-check" [size]="18" class="shrink-0" />
            <span class="flex-1 font-medium">{{ 'nativeLive.recordingLecturePublished' | t }} (ID: {{ archivedLectureId() }})</span>
            <a routerLink="/admin/lectures" class="btn btn-light btn-sm">View in Lectures</a>
          </div>
        }

        @if (syncSavedMsg()) {
          <div class="note tone-success mt-4 items-center">
            <lucide-icon name="circle-check" [size]="18" class="shrink-0" />
            <span class="flex-1 font-medium">{{ syncSavedMsg() }}</span>
          </div>
        }

        <!-- Stats -->
        <div class="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          @for (st of stats(); track st.label) {
            <div class="stat-card">
              <div class="flex items-center justify-between gap-2"><span class="stat-label">{{ st.label | t }}</span><span class="icon-tile h-9 w-9" [class]="st.tone"><lucide-icon [name]="st.icon" [size]="17" /></span></div>
              <p class="stat-value">{{ st.value }}</p>
              <p class="text-xs text-ink-muted" [class.!text-amber]="st.warn">{{ st.note | t: st.params }}</p>
            </div>
          }
        </div>

        <div class="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
          <div class="space-y-6">
            <!-- Real Live Preview Video Stage (OBS Virtual Cam / Webcam / Screen / External RTMP Embed) -->
            <div class="relative aspect-video overflow-hidden rounded-card-lg bg-neutral-950 text-white shadow-card">
              @if (streaming.localStream()) {
                <video
                  #studioVideo
                  autoplay
                  muted
                  playsinline
                  class="h-full w-full object-contain bg-black"
                ></video>
              } @else if (obsMode() === 'obs_rtmp' && resolvedExternal().kind !== 'none') {
                @if (resolvedExternal().kind === 'hls' || resolvedExternal().kind === 'video') {
                  <video
                    [src]="resolvedExternal().resolvedUrl"
                    autoplay
                    muted
                    playsinline
                    controls
                    class="h-full w-full object-contain bg-black"
                  ></video>
                } @else if (safeEmbedUrl()) {
                  <iframe
                    [src]="safeEmbedUrl()"
                    class="h-full w-full border-0"
                    title="OBS RTMP Stream Preview"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowfullscreen
                  ></iframe>
                }
              } @else {
                <div class="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gradient-to-b from-primary-mid to-[#2B1D19] p-6 text-center">
                  <span class="grid h-16 w-16 place-items-center rounded-full bg-white/15 font-display text-xl font-bold text-white ring-2 ring-white/25">
                    <lucide-icon name="video" [size]="28" />
                  </span>
                  <p class="font-display text-base font-bold">
                    {{ obsMode() === 'webrtc_obs' ? 'Connect OBS Virtual Camera / Webcam to Preview' : 'Paste your YouTube Live / .m3u8 HLS Playback URL below' }}
                  </p>
                  <p class="max-w-md text-xs text-white/75">
                    @if (obsMode() === 'webrtc_obs') {
                      In OBS Studio click <strong>Start Virtual Camera</strong>, then click Connect Camera below. Students on /live/{{ s.id }} will receive your real video &amp; audio live!
                    } @else {
                      Point OBS Settings -> Stream to your Server &amp; Key below, go live in OBS, and paste the stream Playback URL so students watch inside the classroom.
                    }
                  </p>
                  @if (obsMode() === 'webrtc_obs') {
                    <button type="button" (click)="connectObsOrCam()" class="btn btn-primary btn-sm mt-1">
                      <lucide-icon name="camera" [size]="15" /> Connect OBS Virtual Cam / Camera
                    </button>
                  }
                </div>
              }

              <!-- Status Badges -->
              <div class="pointer-events-none absolute start-4 top-4 flex flex-wrap gap-2 z-10">
                @if (status() === 'live') {
                  <span class="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-2.5 py-1 font-display text-xs font-bold">
                    <span class="h-2 w-2 animate-pulse rounded-full bg-white"></span>
                    {{ 'live.liveBadge' | t }}{{ paused() ? ' · ' + ('studio.paused' | t) : '' }}
                  </span>
                }
                <span class="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-display text-xs font-semibold backdrop-blur"
                  [class]="streaming.captureStatus() === 'active' ? 'bg-emerald-600/90' : 'bg-black/60'">
                  <lucide-icon name="signal" [size]="13" />
                  {{ streaming.captureStatus() === 'active' ? ('OBS Feed Live · ' + streaming.activeResolution()) : 'Feed Idle' }}
                </span>
                @if (streaming.isRecording()) {
                  <span class="inline-flex items-center gap-1.5 rounded-lg bg-red-700/90 px-2.5 py-1 font-display text-xs font-semibold">
                    ● REC
                  </span>
                }
              </div>

              <!-- Native Broadcaster Controls Bar -->
              <div class="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/85 to-transparent p-4 z-10">
                <div class="flex items-center gap-2">
                  <button
                    type="button"
                    (click)="streaming.toggleMic()"
                    class="rounded-lg p-2 transition"
                    [class]="streaming.micMuted() ? 'bg-red-600 text-white' : 'bg-white/20 text-white hover:bg-white/30'"
                    [title]="streaming.micMuted() ? ('nativeLive.micOff' | t) : ('nativeLive.micOn' | t)"
                  >
                    <lucide-icon [name]="streaming.micMuted() ? 'mic-off' : 'mic'" [size]="18" />
                  </button>
                  <button
                    type="button"
                    (click)="streaming.toggleCamera()"
                    class="rounded-lg p-2 transition"
                    [class]="streaming.cameraOff() ? 'bg-red-600 text-white' : 'bg-white/20 text-white hover:bg-white/30'"
                    [title]="streaming.cameraOff() ? ('nativeLive.camOff' | t) : ('nativeLive.camOn' | t)"
                  >
                    <lucide-icon [name]="streaming.cameraOff() ? 'camera-off' : 'camera'" [size]="18" />
                  </button>
                  <button
                    type="button"
                    (click)="streaming.toggleScreenShare()"
                    class="rounded-lg p-2 transition"
                    [class]="streaming.screenSharing() ? 'bg-primary text-white' : 'bg-white/20 text-white hover:bg-white/30'"
                    title="Share Screen / OBS Projector"
                  >
                    <lucide-icon name="monitor-up" [size]="18" />
                  </button>

                  <!-- Live Audio Level Bar -->
                  @if (streaming.localStream()) {
                    <div class="hidden sm:flex items-center gap-1.5 rounded bg-black/50 px-2.5 py-1.5 text-[0.6875rem]">
                      <lucide-icon name="volume-2" [size]="13" class="text-emerald-400" />
                      <div class="h-2 w-20 overflow-hidden rounded-full bg-white/20">
                        <div class="h-full bg-emerald-400 transition-all duration-75" [style.width.%]="streaming.audioLevel()"></div>
                      </div>
                    </div>
                  }
                </div>
                <div class="flex items-center gap-2 text-xs font-semibold text-white/90">
                  <span class="rounded bg-black/50 px-2 py-1">{{ streaming.activeViewers() }} RTC peers</span>
                  <span class="rounded bg-black/50 px-2 py-1">{{ streaming.obsConfig().videoBitrateKbps }} kbps</span>
                </div>
              </div>
            </div>

            <!-- Real OBS Stream Setup & Source Control Panel -->
            <div class="card space-y-5 p-5 sm:p-6">
              <div class="flex flex-wrap items-center justify-between gap-3 border-b border-line/70 pb-4">
                <h2 class="flex items-center gap-2.5 font-display text-base font-bold">
                  <span class="icon-tile h-9 w-9"><lucide-icon name="radio" [size]="17" /></span>
                  OBS Studio &amp; Broadcast Source
                </h2>
                <div class="flex gap-1.5 rounded-full border border-line bg-surface-warm p-1">
                  <button
                    type="button"
                    (click)="setObsMode('webrtc_obs')"
                    class="rounded-full px-3 py-1 font-display text-xs font-bold transition"
                    [class]="obsMode() === 'webrtc_obs' ? 'bg-primary text-white' : 'text-ink-body'"
                  >
                    OBS Virtual Camera (WebRTC)
                  </button>
                  <button
                    type="button"
                    (click)="setObsMode('obs_rtmp')"
                    class="rounded-full px-3 py-1 font-display text-xs font-bold transition"
                    [class]="obsMode() === 'obs_rtmp' ? 'bg-primary text-white' : 'text-ink-body'"
                  >
                    OBS RTMP Stream URL
                  </button>
                </div>
              </div>

              @if (streaming.captureError()) {
                <div class="note tone-danger text-xs">
                  <lucide-icon name="triangle-alert" [size]="16" class="shrink-0" />
                  <span>{{ streaming.captureError() }}</span>
                </div>
              }

              <!-- MODE A: Real OBS Virtual Camera + Microphone via Browser WebRTC -->
              @if (obsMode() === 'webrtc_obs') {
                <div class="space-y-4">
                  <div class="flex flex-wrap items-center justify-between gap-2 rounded-card bg-surface-warm p-3.5 border border-line/70">
                    <div class="text-xs space-y-0.5">
                      <p class="font-display font-bold text-ink flex items-center gap-1.5">
                      @if (streaming.obsCameraDetected()) {
                        <span class="flex items-center gap-1.5 text-emerald-700">
                          <lucide-icon name="badge-check" [size]="15" class="text-emerald-600" />
                          {{ i18n.lang() === 'ar' ? 'تم اكتشاف كاميرا OBS الافتراضية وجاهزة للبث المباشر!' : 'OBS Virtual Camera detected! Ready for Option A Direct WebRTC.' }}
                        </span>
                      } @else {
                        <span class="flex items-center gap-1.5">
                          <lucide-icon name="info" [size]="15" class="text-primary" />
                          {{ i18n.lang() === 'ar'
                            ? '١. افتح برنامج OBS واضغط Start Virtual Camera · ٢. اضغط توصيل الكاميرا · ٣. اضغط بدء البث المباشر'
                            : '1. In OBS click Start Virtual Camera · 2. Click Connect OBS Virtual Cam · 3. Click Start Broadcast' }}
                        </span>
                      }
                      </p>
                      <p class="text-ink-muted">Streams directly to all students viewing <code>/live/{{ s.id }}</code> with ~1.2s latency via WebRTC.</p>
                    </div>
                    <button type="button" (click)="streaming.refreshDevices()" class="btn btn-soft btn-sm">
                      <lucide-icon name="refresh-cw" [size]="14" /> Scan Devices
                    </button>
                  </div>

                  <div class="grid gap-4 md:grid-cols-2">
                    <label class="block">
                      <span class="field-label">Video Source (Camera / OBS Virtual Camera)</span>
                      <select
                        class="input input-plain text-sm"
                        [ngModel]="streaming.selectedVideoDeviceId()"
                        (ngModelChange)="streaming.selectedVideoDeviceId.set($event)"
                      >
                        @for (d of streaming.videoDevices(); track d.deviceId) {
                          <option [value]="d.deviceId">{{ d.isObs ? '★ ' : '' }}{{ d.label }}</option>
                        } @empty {
                          <option value="">Default Camera / OBS Virtual Cam</option>
                        }
                      </select>
                    </label>
                    <label class="block">
                      <span class="field-label">Audio Input (Microphone / OBS Virtual Audio)</span>
                      <select
                        class="input input-plain text-sm"
                        [ngModel]="streaming.selectedAudioDeviceId()"
                        (ngModelChange)="streaming.selectedAudioDeviceId.set($event)"
                      >
                        @for (d of streaming.audioDevices(); track d.deviceId) {
                          <option [value]="d.deviceId">{{ d.label }}</option>
                        } @empty {
                          <option value="">Default Microphone</option>
                        }
                      </select>
                    </label>
                  </div>

                  <div class="flex flex-wrap gap-2">
                    <button type="button" (click)="connectObsOrCam()" class="btn btn-primary btn-sm">
                      <lucide-icon name="camera" [size]="15" />
                      {{ streaming.localStream() ? 'Reconnect Selected OBS / Camera' : 'Connect OBS Virtual Cam / Camera' }}
                    </button>
                    <button type="button" (click)="streaming.toggleScreenShare()" class="btn btn-soft btn-sm">
                      <lucide-icon name="monitor-up" [size]="15" />
                      Share Screen / OBS Fullscreen Projector
                    </button>
                    @if (streaming.localStream()) {
                      <button type="button" (click)="streaming.stopCapture()" class="btn btn-ghost btn-sm text-danger">
                        Disconnect Camera
                      </button>
                    }
                  </div>
                </div>
              }

              <!-- MODE B: Real OBS RTMP Ingest -> YouTube Live / Twitch / Mux / HLS .m3u8 -->
              @if (obsMode() === 'obs_rtmp') {
                <div class="space-y-4">
                  <div class="flex flex-wrap gap-2">
                    @for (p of presetKeys; track p) {
                      <button
                        type="button"
                        (click)="changePreset(p)"
                        class="rounded-full border px-3 py-1 text-xs font-semibold transition"
                        [class]="streaming.obsConfig().ingestPreset === p ? 'border-primary bg-surface-tint text-primary' : 'border-line text-ink-body'"
                      >
                        {{ presets[p].label }}
                      </button>
                    }
                  </div>

                  <div class="grid gap-4 md:grid-cols-2">
                    <div>
                      <p class="field-label">{{ 'studio.server' | t }}</p>
                      <div class="flex gap-2">
                        <input
                          type="text"
                          class="flex h-11 min-w-0 flex-1 rounded-card border border-line bg-surface-page px-3.5 font-mono text-xs text-ink"
                          dir="ltr"
                          [ngModel]="streaming.obsConfig().serverUrl"
                          (ngModelChange)="streaming.updateObsConfig({ serverUrl: $event })"
                        />
                        <button type="button" class="btn-icon h-11 w-11" (click)="copy(streaming.obsConfig().serverUrl)" [attr.aria-label]="'pay.manual.copy' | t"><lucide-icon name="copy" [size]="16" /></button>
                      </div>
                    </div>
                    <div>
                      <p class="field-label">{{ 'studio.key' | t }}</p>
                      <div class="flex gap-2">
                        <input
                          [type]="showKey() ? 'text' : 'password'"
                          class="flex h-11 min-w-0 flex-1 rounded-card border border-line bg-surface-page px-3.5 font-mono text-xs text-ink"
                          dir="ltr"
                          [ngModel]="streaming.obsConfig().streamKey"
                          (ngModelChange)="streaming.updateObsConfig({ streamKey: $event })"
                        />
                        <button type="button" class="btn-icon h-11 w-11" (click)="showKey.set(!showKey())" [attr.aria-label]="'studio.showKey' | t"><lucide-icon [name]="showKey() ? 'eye-off' : 'eye'" [size]="16" /></button>
                        <button type="button" class="btn-icon h-11 w-11" (click)="copy(streaming.obsConfig().streamKey)" [attr.aria-label]="'pay.manual.copy' | t"><lucide-icon name="copy" [size]="16" /></button>
                        <button type="button" class="btn-icon h-11 w-11" (click)="streaming.regenerateStreamKey()" title="Reset stream key"><lucide-icon name="rotate-ccw" [size]="16" /></button>
                      </div>
                    </div>
                  </div>

                  <div class="rounded-card border border-primary/25 bg-surface-warm/70 p-4 space-y-2.5">
                    <label class="block">
                      <span class="field-label">Live Student Playback URL (YouTube Live link, Twitch, or .m3u8 HLS)</span>
                      <div class="flex flex-col sm:flex-row gap-2">
                        <input
                          type="url"
                          class="input input-plain flex-1 text-sm [unicode-bidi:plaintext]"
                          dir="ltr"
                          placeholder="https://www.youtube.com/watch?v=... or https://stream.mux.com/...m3u8"
                          [(ngModel)]="playbackUrlDraft"
                        />
                        <button type="button" (click)="savePlaybackToSession()" class="btn btn-primary btn-sm shrink-0">
                          <lucide-icon name="save" [size]="14" /> Save &amp; Sync Stream
                        </button>
                      </div>
                    </label>
                    <p class="text-xs text-ink-muted">{{ presets[streaming.obsConfig().ingestPreset].hint }}</p>
                  </div>
                </div>
              }

              <div class="flex flex-wrap gap-x-8 gap-y-4 border-t border-line/70 pt-5">
                @for (tg of toggles(); track tg.key) {
                  <label class="flex items-center gap-2.5 text-sm text-ink">
                    <button type="button" role="switch" class="switch" [attr.aria-checked]="tg.on" (click)="flip(tg.key)"><span class="sr-only">{{ tg.key | t }}</span></button>
                    {{ tg.key | t }}
                  </label>
                }
              </div>
            </div>
          </div>

          <!-- Studio Sidebar: Tabs for Chat vs Moderated Live Q&A -->
          <div class="flex h-[560px] flex-col overflow-hidden rounded-card-lg border border-line lg:h-auto lg:max-h-[860px]">
            <div class="flex border-b border-line bg-surface-tint3/60">
              <button
                type="button"
                (click)="activeTab.set('chat')"
                class="flex flex-1 items-center justify-center gap-2 py-2.5 font-display text-xs font-bold transition"
                [class]="activeTab() === 'chat' ? 'border-b-2 border-primary bg-surface text-primary' : 'text-ink-muted hover:text-ink'"
              >
                <lucide-icon name="message-circle" [size]="15" />
                {{ i18n.lang() === 'ar' ? 'الشات المباشر' : 'Live Chat' }}
                @if (pendingCommentsCount() > 0) {
                  <span class="rounded-full bg-amber-500 px-1.5 py-0.5 text-[0.625rem] font-extrabold text-white">
                    {{ pendingCommentsCount() }}
                  </span>
                }
              </button>
              <button
                type="button"
                (click)="activeTab.set('qna')"
                class="flex flex-1 items-center justify-center gap-2 py-2.5 font-display text-xs font-bold transition"
                [class]="activeTab() === 'qna' ? 'border-b-2 border-primary bg-surface text-primary' : 'text-ink-muted hover:text-ink'"
              >
                <lucide-icon name="messages-square" [size]="15" />
                {{ 'qna.tabTitle' | t }}
              </button>
            </div>

            <div class="flex-1 overflow-hidden">
              @if (activeTab() === 'chat') {
                <app-live-chat class="h-full block" [sessionId]="s.id" [messages]="chat() ?? []" [moderator]="true"
                  [mode]="status() === 'live' && chatOn() ? 'open' : status() === 'ended' ? 'closed' : 'notStarted'" [online]="s.viewers ?? 0"
                  [opensAt]="(s.startsAt | date: 'h:mm a' : 'Africa/Cairo' : i18n.lang()) ?? ''" />
              } @else {
                <app-live-qna class="h-full block" [sessionId]="s.id" />
              }
            </div>
          </div>
        </div>
      }
    </section>
  `,
})
export class LiveStudioPage implements OnInit {
  readonly id = input.required<string>();

  protected readonly i18n = inject(LanguageService);
  private readonly live = inject(LiveClassService);
  private readonly admin = inject(AdminService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly streaming = inject(NativeLiveStreamingService);
  private readonly liveComments = inject(LiveCommentsService);

  protected readonly studioVideo = viewChild<ElementRef<HTMLVideoElement>>('studioVideo');

  protected readonly session = toSignal(toObservable(this.id).pipe(switchMap((id) => this.live.getById(id))));
  protected readonly chat = toSignal(toObservable(this.id).pipe(switchMap((id) => this.live.getChat(id))));

  protected readonly status = linkedSignal<LiveStatus>(() => this.session()?.status ?? 'scheduled');
  protected readonly paused = signal(false);
  protected readonly showKey = signal(false);
  protected readonly chatOn = signal(true);
  private readonly record = signal(true);
  private readonly slow = signal(false);

  protected readonly activeTab = signal<'chat' | 'qna'>('chat');
  protected readonly pendingCommentsCount = computed(() =>
    this.liveComments.getComments(this.id()).filter((c) => c.status === 'pending').length
  );
  protected readonly archivedLectureId = signal<string | null>(null);
  protected readonly syncSavedMsg = signal<string | null>(null);

  protected readonly presets = OBS_INGEST_PRESETS;
  protected readonly presetKeys: ObsIngestPreset[] = ['youtube', 'twitch', 'mux', 'custom'];
  protected readonly obsMode = computed(() => this.streaming.obsConfig().mode);

  protected playbackUrlDraft = '';

  protected readonly resolvedExternal = computed(() =>
    resolveStreamSource(this.playbackUrlDraft || this.session()?.playbackUrl || this.streaming.obsConfig().playbackUrl)
  );

  protected readonly safeEmbedUrl = computed<SafeResourceUrl | null>(() => {
    const res = this.resolvedExternal();
    if (res.kind === 'youtube' || res.kind === 'twitch' || res.kind === 'vimeo' || res.kind === 'iframe') {
      return this.sanitizer.bypassSecurityTrustResourceUrl(res.resolvedUrl);
    }
    return null;
  });

  protected readonly toggles = computed(() => [
    { key: 'studio.chatEnabled', on: this.chatOn() },
    { key: 'studio.record', on: this.record() },
    { key: 'studio.slow', on: this.slow() },
  ]);

  protected readonly stats = computed(() => {
    const s = this.session();
    const live = this.status() === 'live';
    return [
      { label: 'studio.stats.watching', icon: 'users', tone: '', value: live ? String(Math.max(s?.viewers ?? 0, this.streaming.activeViewers())) : '0', note: 'studio.stats.ofSeats', params: { n: s?.maxSeats ?? 400 } },
      { label: 'studio.stats.enrolled', icon: 'ticket', tone: '', value: String(s?.seatsTaken ?? 0), note: 'studio.stats.seatsLeft', params: { n: (s?.maxSeats ?? 400) - (s?.seatsTaken ?? 0) } },
      { label: 'studio.stats.questions', icon: 'message-square', tone: '', value: live ? '146' : '0', note: 'studio.stats.unanswered', params: { n: live ? 23 : 0 }, warn: live },
      { label: 'studio.stats.hands', icon: 'hand', tone: 'tone-gold', value: live ? '4' : '0', note: 'studio.stats.invite', params: {} as Record<string, number> },
    ];
  });

  constructor() {
    effect(() => {
      const stream = this.streaming.localStream();
      const videoEl = this.studioVideo()?.nativeElement;
      if (videoEl) {
        videoEl.srcObject = stream;
        if (stream) {
          videoEl.play().catch(() => {});
        }
      }
    });

    effect(() => {
      const id = this.id();
      if (id) {
        this.liveComments.connectSession(id);
      }
    });

    effect(() => {
      const s = this.session();
      if (s?.playbackUrl && !this.playbackUrlDraft) {
        this.playbackUrlDraft = s.playbackUrl;
      }
    });

    this.destroyRef.onDestroy(() => {
      this.streaming.stopCapture();
    });
  }

  ngOnInit(): void {
    this.playbackUrlDraft = this.streaming.obsConfig().playbackUrl || '';
    this.streaming.updateObsConfig({ mode: 'webrtc_obs' });
    void this.streaming.refreshDevices();
    if (typeof navigator !== 'undefined' && navigator.mediaDevices) {
      const onDeviceChange = () => void this.streaming.refreshDevices();
      navigator.mediaDevices.addEventListener?.('devicechange', onDeviceChange);
      this.destroyRef.onDestroy(() => navigator.mediaDevices.removeEventListener?.('devicechange', onDeviceChange));
    }
  }

  protected setObsMode(mode: 'webrtc_obs' | 'obs_rtmp'): void {
    this.streaming.updateObsConfig({ mode });
  }

  protected changePreset(preset: ObsIngestPreset): void {
    this.streaming.updateObsConfig({
      ingestPreset: preset,
      serverUrl: OBS_INGEST_PRESETS[preset].serverUrl,
    });
  }

  protected async connectObsOrCam(): Promise<void> {
    await this.streaming.startCameraPreview();
  }

  protected savePlaybackToSession(): void {
    const cleanUrl = this.playbackUrlDraft.trim();
    this.streaming.updateObsConfig({ playbackUrl: cleanUrl });
    const s = this.session();
    if (s) {
      this.admin.saveLive({
        ...s,
        status: this.status(),
        playbackUrl: cleanUrl || undefined,
      });
    }
    this.syncSavedMsg.set('Playback URL synced live to all student classrooms.');
    setTimeout(() => this.syncSavedMsg.set(null), 3000);
  }

  protected async startLive(): Promise<void> {
    this.status.set('live');
    const s = this.session();
    const url = this.playbackUrlDraft.trim() || this.streaming.obsConfig().playbackUrl?.trim();
    if (s) {
      this.admin.saveLive({
        ...s,
        status: 'live',
        viewers: Math.max(s.viewers ?? 0, 1),
        playbackUrl: url || s.playbackUrl,
      });
    }
    await this.streaming.startBroadcast(this.id());
  }

  protected endAndArchive(): void {
    this.status.set('ended');
    const s = this.session();
    const title = s?.title?.en || 'Live Stream';
    const res = this.streaming.stopBroadcastAndArchive(this.id(), title);
    if (s) {
      this.admin.saveLive({
        ...s,
        status: 'ended',
        playbackUrl: res.lecture.videoUrl || s.playbackUrl,
        replayUntil: s.replayUntil || new Date(Date.now() + 30 * 86400 * 1000).toISOString(),
        stats: s.stats ?? { durationMin: s.durationMin || 60, attended: Math.max(s.seatsTaken, 1), questions: 12 },
      });
    }
    this.archivedLectureId.set(res.lectureId);
  }

  protected flip(key: string): void {
    if (key === 'studio.chatEnabled') this.chatOn.update((v) => !v);
    if (key === 'studio.record') this.record.update((v) => !v);
    if (key === 'studio.slow') this.slow.update((v) => !v);
  }

  protected copy(v: string): void {
    navigator.clipboard?.writeText(v).catch(() => {});
  }
}
