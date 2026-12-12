import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AdminService } from '../../core/data/admin.service';
import { AuthService } from '../../core/data/auth.service';
import {
  NativeLiveStreamingService,
  resolveStreamSource,
} from '../../core/services/native-live-streaming.service';
import { AdminLivePage } from '../admin/live.page';
import { LiveSessionPage } from './live-session.page';
import { LiveStudioPage } from './live-studio.page';

describe('OBS Live Streaming Integration (Admin + Studio + Student)', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [AdminLivePage, LiveStudioPage, LiveSessionPage],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('resolveStreamSource parses YouTube, Twitch, HLS, MP4 and rejects unsafe URLs', () => {
    expect(resolveStreamSource('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toEqual({
      kind: 'youtube',
      resolvedUrl: 'https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0',
    });
    expect(resolveStreamSource('https://youtu.be/abc123XYZ')).toEqual({
      kind: 'youtube',
      resolvedUrl: 'https://www.youtube.com/embed/abc123XYZ?autoplay=1&rel=0',
    });
    expect(resolveStreamSource('https://www.youtube.com/live/liveStreamId99?feature=share')).toEqual({
      kind: 'youtube',
      resolvedUrl: 'https://www.youtube.com/embed/liveStreamId99?autoplay=1&rel=0',
    });
    expect(resolveStreamSource('https://stream.mux.com/play123.m3u8').kind).toBe('hls');
    expect(resolveStreamSource('https://cdn.example.com/clip.mp4').kind).toBe('video');
    expect(resolveStreamSource('javascript:alert(1)').kind).toBe('none');
  });

  it('NativeLiveStreamingService persists OBS config and regenerates stream key', () => {
    const svc = TestBed.inject(NativeLiveStreamingService);
    const oldKey = svc.obsConfig().streamKey;
    const newKey = svc.regenerateStreamKey();
    expect(newKey).not.toBe(oldKey);
    expect(newKey).toContain('mutqin_obs_');

    svc.updateObsConfig({
      mode: 'obs_rtmp',
      ingestPreset: 'youtube',
      playbackUrl: 'https://www.youtube.com/live/myTestStream',
    });
    expect(svc.obsConfig().mode).toBe('obs_rtmp');
    expect(svc.externalBackupUrl()).toContain('myTestStream');
  });

  it('AdminLivePage renders OBS Setup and quickGoLive pushes session live', () => {
    const admin = TestBed.inject(AdminService);
    const fixture = TestBed.createComponent(AdminLivePage);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent || '';
    expect(text).toContain('OBS Studio Live Broadcast Configuration');

    const scheduled = admin.liveClasses().find((s) => s.status === 'scheduled');
    expect(scheduled).toBeDefined();
    (fixture.componentInstance as any).quickGoLive(scheduled!);
    expect(admin.liveClasses().find((s) => s.id === scheduled!.id)?.status).toBe('live');
  });

  it('LiveStudioPage persists playback URL and transitions session to live on Go Live', async () => {
    const admin = TestBed.inject(AdminService);
    const first = admin.liveClasses()[0];
    const fixture = TestBed.createComponent(LiveStudioPage);
    fixture.componentRef.setInput('id', first.id);
    fixture.detectChanges();

    const cmp = fixture.componentInstance as any;
    cmp.setObsMode('obs_rtmp');
    cmp.playbackUrlDraft = 'https://www.youtube.com/watch?v=obsTest12345';
    cmp.savePlaybackToSession();
    await cmp.startLive();

    const updated = admin.liveClasses().find((s) => s.id === first.id);
    expect(updated?.status).toBe('live');
    expect(updated?.playbackUrl).toBe('https://www.youtube.com/watch?v=obsTest12345');
  });

  it('NativeLiveStreamingService detects and auto-selects OBS Virtual Camera when available', async () => {
    const svc = TestBed.inject(NativeLiveStreamingService);
    const originalMedia = navigator.mediaDevices;
    const mockEnumerate = jasmine.createSpy('enumerateDevices').and.resolveTo([
      { deviceId: 'cam-1', label: 'Integrated Webcam', kind: 'videoinput', groupId: 'g1', toJSON: () => ({}) },
      { deviceId: 'obs-cam-1', label: 'OBS Virtual Camera', kind: 'videoinput', groupId: 'g2', toJSON: () => ({}) },
      { deviceId: 'mic-1', label: 'Studio Microphone', kind: 'audioinput', groupId: 'g3', toJSON: () => ({}) },
    ]);
    try {
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: { enumerateDevices: mockEnumerate },
      });
      const list = await svc.refreshDevices();
      expect(list.length).toBe(3);
      expect(svc.obsCameraDetected()).toBeTrue();
      expect(svc.selectedVideoDeviceId()).toBe('obs-cam-1');
    } finally {
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: originalMedia,
      });
    }
  });

  it('LiveSessionPage resolves active live playback iframe safely for authorized staff/students', () => {
    const admin = TestBed.inject(AdminService);
    const auth = TestBed.inject(AuthService);
    spyOn(auth, 'isStaff').and.returnValue(true);

    const first = admin.liveClasses()[0];
    admin.saveLive({
      ...first,
      status: 'live',
      playbackUrl: 'https://www.youtube.com/live/obsLiveTest',
    });

    const fixture = TestBed.createComponent(LiveSessionPage);
    fixture.componentRef.setInput('id', first.id);
    fixture.detectChanges();

    const cmp = fixture.componentInstance as any;
    expect(cmp.view()).toBe('live');
    expect(cmp.safeIframeUrl()).toBeTruthy();
  });
});
