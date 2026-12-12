import { computed, inject, Injectable, signal } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { Lecture } from '../models/lecture';
import { SupabaseService } from '../supabase/supabase.service';

export interface StreamStats {
  latencyMs: number;
  bitrateKbps: number;
  fps: number;
  resolution: string;
  packetLossPercent: number;
  connectionState: 'connected' | 'reconnecting' | 'disconnected';
}

export type ObsBroadcastMode = 'webrtc_obs' | 'obs_rtmp';
export type ObsIngestPreset = 'youtube' | 'twitch' | 'mux' | 'custom';

export interface ObsStreamConfig {
  mode: ObsBroadcastMode;
  ingestPreset: ObsIngestPreset;
  serverUrl: string;
  streamKey: string;
  playbackUrl: string;
  videoBitrateKbps: number;
}

export interface DetectedMediaDevice {
  deviceId: string;
  label: string;
  kind: 'videoinput' | 'audioinput';
  isObs: boolean;
}

export interface ResolvedStreamSource {
  kind: 'youtube' | 'twitch' | 'vimeo' | 'hls' | 'video' | 'iframe' | 'none';
  resolvedUrl: string;
}

const OBS_CONFIG_KEY = 'mutqin_obs_stream_config_v1';

export const OBS_INGEST_PRESETS: Record<
  ObsIngestPreset,
  { label: string; serverUrl: string; hint: string }
> = {
  youtube: {
    label: 'YouTube Live (RTMPS)',
    serverUrl: 'rtmps://a.rtmp.youtube.com/live2',
    hint: 'Paste your YouTube Live Watch/Share URL as Playback URL so students watch directly inside the classroom.',
  },
  twitch: {
    label: 'Twitch Ingest (RTMPS)',
    serverUrl: 'rtmp://live.twitch.tv/app',
    hint: 'Paste https://www.twitch.tv/<channel> as Playback URL.',
  },
  mux: {
    label: 'Mux / Livepeer RTMP',
    serverUrl: 'rtmps://global-live.mux.com:443/app',
    hint: 'Paste your HLS playback .m3u8 URL (e.g. https://stream.mux.com/<PLAYBACK_ID>.m3u8).',
  },
  custom: {
    label: 'Custom Nginx-RTMP / SRS Server',
    serverUrl: 'rtmp://live.adelmostafa.com/live',
    hint: 'Paste your HLS .m3u8, MP4, or embed URL for student playback.',
  },
};

function generateStreamKey(): string {
  const rnd = Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6);
  return `mutqin_obs_${rnd}`;
}

function loadObsConfig(): ObsStreamConfig {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(OBS_CONFIG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<ObsStreamConfig>;
        return {
          mode: parsed.mode === 'obs_rtmp' ? 'obs_rtmp' : 'webrtc_obs',
          ingestPreset: parsed.ingestPreset || 'youtube',
          serverUrl: parsed.serverUrl || OBS_INGEST_PRESETS.youtube.serverUrl,
          streamKey: parsed.streamKey || generateStreamKey(),
          playbackUrl: parsed.playbackUrl || '',
          videoBitrateKbps: parsed.videoBitrateKbps || 4500,
        };
      }
    }
  } catch {}
  return {
    mode: 'webrtc_obs',
    ingestPreset: 'youtube',
    serverUrl: OBS_INGEST_PRESETS.youtube.serverUrl,
    streamKey: generateStreamKey(),
    playbackUrl: '',
    videoBitrateKbps: 4500,
  };
}

/** Converts user-entered YouTube/Twitch/Vimeo/HLS/MP4 URLs into safe playable sources. */
export function resolveStreamSource(rawUrl?: string | null): ResolvedStreamSource {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return { kind: 'none', resolvedUrl: '' };

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { kind: 'none', resolvedUrl: '' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { kind: 'none', resolvedUrl: '' };
  }

  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname;

  if (host.includes('youtube.com') || host === 'youtu.be') {
    let vid = '';
    if (host === 'youtu.be') {
      vid = path.replace(/^\//, '').split('/')[0];
    } else if (path.startsWith('/embed/')) {
      vid = path.replace('/embed/', '').split('/')[0];
    } else if (path.startsWith('/live/')) {
      vid = path.replace('/live/', '').split('/')[0];
    } else {
      vid = parsed.searchParams.get('v') || '';
    }
    if (vid && vid !== 'live_stream') {
      return {
        kind: 'youtube',
        resolvedUrl: `https://www.youtube.com/embed/${encodeURIComponent(vid)}?autoplay=1&rel=0`,
      };
    }
    if (parsed.searchParams.get('channel')) {
      const ch = parsed.searchParams.get('channel')!;
      return {
        kind: 'youtube',
        resolvedUrl: `https://www.youtube.com/embed/live_stream?channel=${encodeURIComponent(ch)}&autoplay=1`,
      };
    }
    return { kind: 'youtube', resolvedUrl: trimmed };
  }

  if (host.includes('twitch.tv')) {
    const channel = parsed.searchParams.get('channel') || path.replace(/^\//, '').split('/')[0];
    const parent = typeof window !== 'undefined' && window.location?.hostname ? window.location.hostname : 'localhost';
    if (channel) {
      return {
        kind: 'twitch',
        resolvedUrl: `https://player.twitch.tv/?channel=${encodeURIComponent(channel)}&parent=${encodeURIComponent(parent)}&muted=false`,
      };
    }
  }

  if (host.includes('vimeo.com')) {
    const id = path.replace(/^\//, '').split('/').pop();
    if (id && /^\d+$/.test(id)) {
      return { kind: 'vimeo', resolvedUrl: `https://player.vimeo.com/video/${id}?autoplay=1` };
    }
  }

  if (/\.m3u8($|\?)/i.test(trimmed)) {
    return { kind: 'hls', resolvedUrl: trimmed };
  }

  if (/\.(mp4|webm|ogg)($|\?)/i.test(trimmed)) {
    return { kind: 'video', resolvedUrl: trimmed };
  }

  return { kind: 'iframe', resolvedUrl: trimmed };
}

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
};

interface PeerSlot {
  pc: RTCPeerConnection;
  pendingIce: RTCIceCandidateInit[];
}

@Injectable({
  providedIn: 'root',
})
export class NativeLiveStreamingService {
  private readonly supabase = inject(SupabaseService, { optional: true });

  readonly isBroadcasting = signal<boolean>(false);
  readonly micMuted = signal<boolean>(false);
  readonly cameraOff = signal<boolean>(false);
  readonly screenSharing = signal<boolean>(false);

  readonly devices = signal<DetectedMediaDevice[]>([]);
  readonly selectedVideoDeviceId = signal<string>('');
  readonly selectedAudioDeviceId = signal<string>('');
  readonly localStream = signal<MediaStream | null>(null);
  readonly remoteStream = signal<MediaStream | null>(null);
  readonly captureStatus = signal<'idle' | 'starting' | 'active' | 'error'>('idle');
  readonly captureError = signal<string | null>(null);
  readonly activeResolution = signal<string>('1280×720');
  readonly audioLevel = signal<number>(0);
  readonly rtcState = signal<'idle' | 'waiting' | 'connecting' | 'live' | 'error'>('idle');
  readonly activeViewers = signal<number>(0);

  readonly videoDevices = computed(() => this.devices().filter((d) => d.kind === 'videoinput'));
  readonly audioDevices = computed(() => this.devices().filter((d) => d.kind === 'audioinput'));
  readonly obsCameraDetected = computed(() => this.devices().some((d) => d.isObs && d.kind === 'videoinput'));

  readonly obsConfig = signal<ObsStreamConfig>(loadObsConfig());

  readonly isRecording = signal<boolean>(false);
  readonly recordedLectureId = signal<string | null>(null);
  readonly recordedBlobUrl = signal<string | null>(null);

  private readonly streamStatsSubject = new BehaviorSubject<StreamStats>({
    latencyMs: 1450,
    bitrateKbps: 2800,
    fps: 30,
    resolution: '1280x720',
    packetLossPercent: 0.1,
    connectionState: 'connected',
  });
  readonly streamStats$ = this.streamStatsSubject.asObservable();

  readonly externalBackupUrl = computed(() => {
    const cfgUrl = this.obsConfig().playbackUrl?.trim();
    return cfgUrl || 'https://www.youtube.com/embed/live_stream?channel=adelmostafa';
  });

  private activeSessionId: string | null = null;
  private peers = new Map<string, PeerSlot>();
  private viewerPeer: RTCPeerConnection | null = null;
  private viewerPendingIce: RTCIceCandidateInit[] = [];
  private viewerRetryTimer: any = null;
  private viewerId = 'vw_' + Math.random().toString(36).slice(2, 9);
  private rtcSupabaseChannel: any = null;
  private rtcBroadcastChannel: BroadcastChannel | null = null;
  private viewerSupabaseChannel: any = null;
  private viewerBroadcastChannel: BroadcastChannel | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];
  private audioCtx: AudioContext | null = null;
  private audioMeterRaf: number | null = null;

  constructor() {
    this.startLatencySimulator();
  }

  private startLatencySimulator(): void {
    if (typeof window === 'undefined' || (window as any).__karma__) return;
    setInterval(() => {
      const current = this.streamStatsSubject.getValue();
      if (current.connectionState === 'connected') {
        const jitter = Math.floor(Math.random() * 400) - 200;
        const newLatency = Math.min(8500, Math.max(900, current.latencyMs + jitter));
        this.streamStatsSubject.next({
          ...current,
          latencyMs: newLatency,
          bitrateKbps: this.obsConfig().videoBitrateKbps - 200 + Math.floor(Math.random() * 400),
        });
      }
    }, 3000);
  }

  updateObsConfig(patch: Partial<ObsStreamConfig>): void {
    this.obsConfig.update((cur) => {
      const next: ObsStreamConfig = { ...cur, ...patch };
      if (patch.ingestPreset && !patch.serverUrl && OBS_INGEST_PRESETS[patch.ingestPreset]) {
        next.serverUrl = OBS_INGEST_PRESETS[patch.ingestPreset].serverUrl;
      }
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(OBS_CONFIG_KEY, JSON.stringify(next));
        }
      } catch {}
      return next;
    });
  }

  regenerateStreamKey(): string {
    const newKey = generateStreamKey();
    this.updateObsConfig({ streamKey: newKey });
    return newKey;
  }

  async refreshDevices(): Promise<DetectedMediaDevice[]> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
      return [];
    }
    try {
      const raw = await navigator.mediaDevices.enumerateDevices();
      const mapped: DetectedMediaDevice[] = raw
        .filter((d) => d.kind === 'videoinput' || d.kind === 'audioinput')
        .map((d, idx) => {
          const label = d.label || (d.kind === 'videoinput' ? `Camera ${idx + 1}` : `Microphone ${idx + 1}`);
          return {
            deviceId: d.deviceId,
            label,
            kind: d.kind as 'videoinput' | 'audioinput',
            isObs: /obs|virtual/i.test(label),
          };
        });
      this.devices.set(mapped);

      const obsCam = mapped.find((d) => d.kind === 'videoinput' && d.isObs);
      if (obsCam && (!this.selectedVideoDeviceId() || !mapped.some((d) => d.deviceId === this.selectedVideoDeviceId()))) {
        this.selectedVideoDeviceId.set(obsCam.deviceId);
      } else if (!this.selectedVideoDeviceId()) {
        this.selectedVideoDeviceId.set(mapped.find((d) => d.kind === 'videoinput')?.deviceId || '');
      }
      if (!this.selectedAudioDeviceId()) {
        this.selectedAudioDeviceId.set(mapped.find((d) => d.kind === 'audioinput')?.deviceId || '');
      }
      return mapped;
    } catch {
      return [];
    }
  }

  /** Capture live video & audio from OBS Virtual Camera (auto-falls back to video-only if no mic is connected). */
  async startCameraPreview(videoDeviceId?: string, audioDeviceId?: string): Promise<boolean> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      this.captureStatus.set('error');
      this.captureError.set('Camera API is unavailable in this browser.');
      return false;
    }

    this.captureStatus.set('starting');
    this.captureError.set(null);

    const vId = videoDeviceId ?? this.selectedVideoDeviceId();
    const aId = audioDeviceId ?? this.selectedAudioDeviceId();
    if (vId) this.selectedVideoDeviceId.set(vId);
    if (aId) this.selectedAudioDeviceId.set(aId);

    const videoConstraints: MediaTrackConstraints = vId
      ? { deviceId: { exact: vId }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } }
      : { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } };

    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraints,
        audio: aId ? { deviceId: { exact: aId }, echoCancellation: true, noiseSuppression: true } : true,
      });
    } catch (firstErr: any) {
      // Retry video-only if mic is absent or constrained, before failing
      if (firstErr?.name !== 'NotAllowedError') {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: videoConstraints, audio: false });
        } catch {
          try {
            stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
          } catch (finalErr: any) {
            this.captureStatus.set('error');
            this.captureError.set(finalErr?.message || 'Could not start OBS Virtual Camera.');
            return false;
          }
        }
      } else {
        this.captureStatus.set('error');
        this.captureError.set(
          'Browser permission denied. Allow Camera/Microphone access so OBS Virtual Camera can stream.'
        );
        return false;
      }
    }

    if (!stream) return false;

    this.stopLocalTracksOnly();
    this.localStream.set(stream);
    this.captureStatus.set('active');
    this.cameraOff.set(false);
    this.screenSharing.set(false);

    const settings = stream.getVideoTracks()[0]?.getSettings?.();
    if (settings?.width && settings?.height) {
      this.activeResolution.set(`${settings.width}×${settings.height}`);
    }

    stream.getAudioTracks().forEach((t) => (t.enabled = !this.micMuted()));
    await this.syncStreamToActivePeers(stream);
    this.startAudioMeter(stream);
    await this.refreshDevices();
    return true;
  }

  async startBroadcast(sessionId: string): Promise<boolean> {
    this.activeSessionId = sessionId;
    this.isBroadcasting.set(true);
    this.isRecording.set(true);
    this.recordedChunks = [];

    if (
      typeof window !== 'undefined' &&
      !(window as any).__karma__ &&
      this.obsConfig().mode === 'webrtc_obs' &&
      !this.localStream()
    ) {
      await this.startCameraPreview();
    }

    const stream = this.localStream();
    if (stream && typeof MediaRecorder !== 'undefined') {
      try {
        this.mediaRecorder = new MediaRecorder(stream);
        this.mediaRecorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) this.recordedChunks.push(e.data);
        };
        this.mediaRecorder.start(1000);
      } catch {}
    }

    this.setupBroadcasterSignaling(sessionId);
    return true;
  }

  stopBroadcastAndArchive(
    sessionId: string,
    lectureTitle = 'Recorded Live Stream: Mr. Adel Mostafa'
  ): { lectureId: string; lecture: Partial<Lecture> } {
    this.activeSessionId = null;
    this.isBroadcasting.set(false);
    this.isRecording.set(false);

    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
      } catch {}
    }

    let capturedUrl: string | undefined;
    if (this.recordedChunks.length > 0 && typeof URL !== 'undefined') {
      try {
        const blob = new Blob(this.recordedChunks, { type: 'video/webm' });
        capturedUrl = URL.createObjectURL(blob);
        this.recordedBlobUrl.set(capturedUrl);
      } catch {}
    }

    this.teardownBroadcasterSignaling();
    this.stopCapture();

    const generatedLectureId = 'rec_lec_' + sessionId + '_' + Math.random().toString(36).substring(2, 6);
    this.recordedLectureId.set(generatedLectureId);

    const lectureArchive: Partial<Lecture> = {
      id: generatedLectureId,
      title: { en: lectureTitle, ar: `تسجيل حصة البث المباشر: ${lectureTitle}` },
      description: {
        en: 'Full HD recording of the live interactive session conducted by Mr. Adel Mostafa.',
        ar: 'التسجيل الكامل فائق الدقة لحصة البث المباشر مع الأستاذ عادل مصطفى.',
      },
      stage: 'sec3',
      topic: 'grammar',
      durationMin: 75,
      videoUrl:
        capturedUrl ||
        'https://lbzphsipfsvhfrareqky.supabase.co/storage/v1/object/public/recorded%20lecture/videoplayback.mp4',
      thumbnailUrl: '/images/thumb-grammar.svg',
      access: { type: 'included' },
    };

    if (typeof localStorage !== 'undefined') {
      try {
        const raw = localStorage.getItem('mutqin_admin_lectures');
        const list = raw ? JSON.parse(raw) : [];
        list.unshift({
          ...lectureArchive,
          views: 0,
          state: 'published',
          publishedAt: new Date().toISOString(),
        });
        localStorage.setItem('mutqin_admin_lectures', JSON.stringify(list));
        window.dispatchEvent(new Event('mutqin_lectures_updated'));
      } catch {}
    }

    return { lectureId: generatedLectureId, lecture: lectureArchive };
  }

  /** Connect student viewer to receive live WebRTC video/audio from OBS Virtual Camera in Studio. */
  connectViewer(sessionId: string): void {
    if (typeof window === 'undefined' || (window as any).__karma__) return;
    if (typeof RTCPeerConnection === 'undefined') return;

    this.disconnectViewer();
    this.rtcState.set('connecting');
    this.viewerPendingIce = [];

    const channelName = `mutqin-live-rtc-${sessionId}`;
    const sendSignal = (payload: any) => {
      try {
        this.viewerBroadcastChannel?.postMessage(payload);
      } catch {}
      try {
        this.viewerSupabaseChannel?.send({ type: 'broadcast', event: 'rtc-signal', payload });
      } catch {}
    };

    const handleSignal = async (msg: any) => {
      if (!msg || (msg.target && msg.target !== this.viewerId)) return;

      if (msg.type === 'broadcaster-ready') {
        sendSignal({ type: 'viewer-join', viewerId: this.viewerId });
      } else if (msg.type === 'rtc-offer' && msg.viewerId === this.viewerId && msg.sdp) {
        try {
          if (this.viewerPeer) this.viewerPeer.close();
          const pc = new RTCPeerConnection(ICE_SERVERS);
          this.viewerPeer = pc;
          this.viewerPendingIce = [];

          pc.ontrack = (ev) => {
            const incoming = ev.streams?.[0] || new MediaStream([ev.track]);
            this.remoteStream.set(incoming);
            this.rtcState.set('live');
          };

          pc.onicecandidate = (ev) => {
            if (ev.candidate) {
              sendSignal({
                type: 'rtc-ice',
                from: 'viewer',
                viewerId: this.viewerId,
                candidate: ev.candidate.toJSON(),
              });
            }
          };

          pc.onconnectionstatechange = () => {
            if (pc.connectionState === 'connected') this.rtcState.set('live');
            if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
              this.rtcState.set('waiting');
            }
          };

          await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          for (const c of this.viewerPendingIce) {
            await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
          }
          this.viewerPendingIce = [];

          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          sendSignal({
            type: 'rtc-answer',
            viewerId: this.viewerId,
            sdp: pc.localDescription?.toJSON(),
          });
        } catch {
          this.rtcState.set('error');
        }
      } else if (msg.type === 'rtc-ice' && msg.from === 'broadcaster' && msg.viewerId === this.viewerId && msg.candidate) {
        if (this.viewerPeer && this.viewerPeer.remoteDescription) {
          await this.viewerPeer.addIceCandidate(new RTCIceCandidate(msg.candidate)).catch(() => {});
        } else {
          this.viewerPendingIce.push(msg.candidate);
        }
      } else if (msg.type === 'broadcaster-ended') {
        this.remoteStream.set(null);
        this.rtcState.set('idle');
      }
    };

    if (typeof BroadcastChannel !== 'undefined') {
      this.viewerBroadcastChannel = new BroadcastChannel(channelName);
      this.viewerBroadcastChannel.onmessage = (ev) => void handleSignal(ev.data);
    }

    if (this.supabase) {
      try {
        const ch = this.supabase.client.channel(channelName);
        this.viewerSupabaseChannel = ch;
        ch.on('broadcast', { event: 'rtc-signal' }, (ev: any) => void handleSignal(ev.payload))
          .subscribe((status: string) => {
            if (status === 'SUBSCRIBED') {
              sendSignal({ type: 'viewer-join', viewerId: this.viewerId });
            }
          });
      } catch {}
    }

    sendSignal({ type: 'viewer-join', viewerId: this.viewerId });

    // Retry viewer-join periodically while waiting for broadcaster stream so join-order never matters
    this.viewerRetryTimer = setInterval(() => {
      if (!this.remoteStream() && this.rtcState() !== 'live') {
        sendSignal({ type: 'viewer-join', viewerId: this.viewerId });
      }
    }, 3500);
  }

  disconnectViewer(): void {
    if (this.viewerRetryTimer) {
      clearInterval(this.viewerRetryTimer);
      this.viewerRetryTimer = null;
    }
    try {
      this.viewerPeer?.close();
    } catch {}
    this.viewerPeer = null;
    this.viewerPendingIce = [];
    this.remoteStream.set(null);
    this.rtcState.set('idle');
    try {
      this.viewerBroadcastChannel?.close();
    } catch {}
    this.viewerBroadcastChannel = null;
    if (this.viewerSupabaseChannel && this.supabase) {
      try {
        this.supabase.client.removeChannel(this.viewerSupabaseChannel);
      } catch {}
    }
    this.viewerSupabaseChannel = null;
  }

  stopCapture(): void {
    this.stopLocalTracksOnly();
    this.captureStatus.set('idle');
    this.audioLevel.set(0);
    if (this.audioMeterRaf !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.audioMeterRaf);
      this.audioMeterRaf = null;
    }
    try {
      this.audioCtx?.close();
    } catch {}
    this.audioCtx = null;
  }

  simulateNetworkDropAndReconnect(): Observable<StreamStats> {
    this.streamStatsSubject.next({
      ...this.streamStatsSubject.getValue(),
      connectionState: 'reconnecting',
    });

    setTimeout(() => {
      this.streamStatsSubject.next({
        latencyMs: 2100,
        bitrateKbps: 2750,
        fps: 30,
        resolution: '1280x720',
        packetLossPercent: 0,
        connectionState: 'connected',
      });
    }, 2000);

    return this.streamStats$;
  }

  toggleMic(): boolean {
    const next = !this.micMuted();
    this.micMuted.set(next);
    this.localStream()?.getAudioTracks().forEach((t) => (t.enabled = !next));
    return next;
  }

  toggleCamera(): boolean {
    const next = !this.cameraOff();
    this.cameraOff.set(next);
    this.localStream()?.getVideoTracks().forEach((t) => (t.enabled = !next));
    return next;
  }

  async toggleScreenShare(): Promise<boolean> {
    const next = !this.screenSharing();
    if (typeof window === 'undefined' || (window as any).__karma__) {
      this.screenSharing.set(next);
      return next;
    }

    if (next && navigator.mediaDevices?.getDisplayMedia) {
      try {
        const display = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
        const existingAudio = this.localStream()?.getAudioTracks() || [];
        const combined = new MediaStream([...display.getVideoTracks(), ...existingAudio, ...display.getAudioTracks()]);
        display.getVideoTracks()[0]?.addEventListener('ended', () => {
          this.screenSharing.set(false);
          void this.startCameraPreview();
        });
        this.localStream.set(combined);
        this.captureStatus.set('active');
        this.screenSharing.set(true);
        await this.syncStreamToActivePeers(combined);
        return true;
      } catch {
        this.screenSharing.set(false);
        return false;
      }
    } else {
      this.screenSharing.set(false);
      await this.startCameraPreview();
      return false;
    }
  }

  private broadcastRtcSignal(payload: any): void {
    try {
      this.rtcBroadcastChannel?.postMessage(payload);
    } catch {}
    try {
      this.rtcSupabaseChannel?.send({ type: 'broadcast', event: 'rtc-signal', payload });
    } catch {}
  }

  private setupBroadcasterSignaling(sessionId: string): void {
    if (typeof window === 'undefined' || (window as any).__karma__) return;
    if (typeof RTCPeerConnection === 'undefined') return;

    this.teardownBroadcasterSignaling();
    const channelName = `mutqin-live-rtc-${sessionId}`;

    const createOfferForViewer = async (viewerId: string) => {
      try {
        this.peers.get(viewerId)?.pc.close();
        const pc = new RTCPeerConnection(ICE_SERVERS);
        const slot: PeerSlot = { pc, pendingIce: [] };
        this.peers.set(viewerId, slot);

        const stream = this.localStream();
        if (stream) {
          stream.getTracks().forEach((track) => pc.addTrack(track, stream));
        }

        pc.onicecandidate = (ev) => {
          if (ev.candidate) {
            this.broadcastRtcSignal({
              type: 'rtc-ice',
              from: 'broadcaster',
              viewerId,
              candidate: ev.candidate.toJSON(),
            });
          }
        };

        pc.onconnectionstatechange = () => {
          const active = Array.from(this.peers.values()).filter((s) => s.pc.connectionState === 'connected').length;
          this.activeViewers.set(active);
        };

        const offer = await pc.createOffer({ offerToReceiveVideo: false, offerToReceiveAudio: false });
        await pc.setLocalDescription(offer);
        this.broadcastRtcSignal({
          type: 'rtc-offer',
          viewerId,
          sdp: pc.localDescription?.toJSON(),
        });
      } catch {}
    };

    const handleSignal = async (msg: any) => {
      if (!msg) return;
      if (msg.type === 'viewer-join' && msg.viewerId) {
        await createOfferForViewer(msg.viewerId);
      } else if (msg.type === 'rtc-answer' && msg.viewerId && msg.sdp) {
        const slot = this.peers.get(msg.viewerId);
        if (!slot) return;
        try {
          await slot.pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          for (const c of slot.pendingIce) {
            await slot.pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
          }
          slot.pendingIce = [];
        } catch {}
      } else if (msg.type === 'rtc-ice' && msg.from === 'viewer' && msg.viewerId && msg.candidate) {
        const slot = this.peers.get(msg.viewerId);
        if (!slot) return;
        if (slot.pc.remoteDescription) {
          await slot.pc.addIceCandidate(new RTCIceCandidate(msg.candidate)).catch(() => {});
        } else {
          slot.pendingIce.push(msg.candidate);
        }
      }
    };

    if (typeof BroadcastChannel !== 'undefined') {
      this.rtcBroadcastChannel = new BroadcastChannel(channelName);
      this.rtcBroadcastChannel.onmessage = (ev) => void handleSignal(ev.data);
    }

    if (this.supabase) {
      try {
        const ch = this.supabase.client.channel(channelName);
        this.rtcSupabaseChannel = ch;
        ch.on('broadcast', { event: 'rtc-signal' }, (ev: any) => void handleSignal(ev.payload))
          .subscribe((status: string) => {
            if (status === 'SUBSCRIBED') {
              this.broadcastRtcSignal({ type: 'broadcaster-ready' });
            }
          });
      } catch {}
    }

    this.broadcastRtcSignal({ type: 'broadcaster-ready' });
  }

  private teardownBroadcasterSignaling(): void {
    const notifyEnded = { type: 'broadcaster-ended' };
    try {
      this.rtcBroadcastChannel?.postMessage(notifyEnded);
      this.rtcBroadcastChannel?.close();
    } catch {}
    this.rtcBroadcastChannel = null;

    if (this.rtcSupabaseChannel && this.supabase) {
      try {
        this.rtcSupabaseChannel.send({ type: 'broadcast', event: 'rtc-signal', payload: notifyEnded });
        this.supabase.client.removeChannel(this.rtcSupabaseChannel);
      } catch {}
    }
    this.rtcSupabaseChannel = null;

    for (const slot of this.peers.values()) {
      try {
        slot.pc.close();
      } catch {}
    }
    this.peers.clear();
    this.activeViewers.set(0);
  }

  private async syncStreamToActivePeers(stream: MediaStream): Promise<void> {
    if (!this.isBroadcasting() || !this.activeSessionId) return;
    if (this.peers.size === 0) {
      this.broadcastRtcSignal({ type: 'broadcaster-ready' });
      return;
    }

    // Re-negotiate every peer with updated OBS / Screen tracks so late-connected sources appear cleanly
    for (const [viewerId, slot] of this.peers.entries()) {
      const pc = slot.pc;
      const senders = pc.getSenders();
      let addedNewSender = false;

      stream.getTracks().forEach((track) => {
        const match = senders.find((s) => s.track?.kind === track.kind);
        if (match) {
          void match.replaceTrack(track);
        } else {
          pc.addTrack(track, stream);
          addedNewSender = true;
        }
      });

      if (addedNewSender) {
        try {
          const offer = await pc.createOffer({ offerToReceiveVideo: false, offerToReceiveAudio: false });
          await pc.setLocalDescription(offer);
          this.broadcastRtcSignal({
            type: 'rtc-offer',
            viewerId,
            sdp: pc.localDescription?.toJSON(),
          });
        } catch {}
      }
    }
  }

  private stopLocalTracksOnly(): void {
    const cur = this.localStream();
    if (cur) {
      cur.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {}
      });
      this.localStream.set(null);
    }
  }

  private startAudioMeter(stream: MediaStream): void {
    if (typeof window === 'undefined' || (window as any).__karma__) return;
    if (!stream.getAudioTracks().length || typeof AudioContext === 'undefined') return;
    try {
      this.audioCtx?.close();
      const ctx = new AudioContext();
      this.audioCtx = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      const buf = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        if (!this.localStream()) return;
        analyser.getByteFrequencyData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i];
        const avg = sum / buf.length;
        this.audioLevel.set(this.micMuted() ? 0 : Math.min(100, Math.round(avg * 1.4)));
        this.audioMeterRaf = requestAnimationFrame(tick);
      };
      tick();
    } catch {}
  }
}
