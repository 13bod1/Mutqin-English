import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AdminService } from '../../core/data/admin.service';
import { AuthService } from '../../core/data/auth.service';
import { LiveCommentsService } from '../../core/services/live-comments.service';
import { AssistantPage } from '../assistant/assistant.page';
import { LiveListPage } from './live-list.page';

describe('Live Stream Comments Moderation & Dynamic Live Sessions List', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [LiveListPage, AssistantPage],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('starts with zero placeholder live-now sessions when Admin has not gone live', () => {
    const admin = TestBed.inject(AdminService);
    const liveNow = admin.liveClasses().filter((s) => s.status === 'live');
    expect(liveNow.length).toBe(0);

    const fixture = TestBed.createComponent(LiveListPage);
    fixture.detectChanges();
    const html = (fixture.nativeElement as HTMLElement).textContent || '';
    expect(html).toContain('No live broadcast active right now');
    expect(html).not.toContain('Join now');
  });

  it('shows live session on /live when Admin goes live, and switches to View replay when ended', () => {
    const admin = TestBed.inject(AdminService);
    const fixture = TestBed.createComponent(LiveListPage);
    fixture.detectChanges();

    const target = admin.liveClasses().find((s) => s.status === 'scheduled')!;
    expect(target).toBeDefined();

    // Admin goes live
    admin.saveLive({ ...target, status: 'live', viewers: 15 });
    fixture.detectChanges();

    let html = (fixture.nativeElement as HTMLElement).textContent || '';
    expect(html).toContain('Live Now');
    expect(html).toContain('Join now');

    // Admin ends session -> moves out of Live Now and shows View replay
    admin.saveLive({
      ...target,
      status: 'ended',
      playbackUrl: 'https://cdn.example.com/replay.mp4',
    });
    fixture.detectChanges();

    html = (fixture.nativeElement as HTMLElement).textContent || '';
    expect(html).toContain('No live broadcast active right now');
    expect(html).not.toContain('Join now');
    expect(html).toContain('View replay');
  });

  it('keeps student live comments pending until Admin or Assistant approves, and allows Assistant + Admin replies', () => {
    const comments = TestBed.inject(LiveCommentsService);
    const sessionId = 'test-live-session';

    // Student posts comment -> pending
    const studentComment = comments.postComment(sessionId, 'Can you repeat conditional type 3?', 'student');
    expect(studentComment).not.toBeNull();
    expect(studentComment!.status).toBe('pending');

    // Another student cannot see pending comment yet
    const seenByOtherStudent = comments.visibleForUser(sessionId, 'other_student', false);
    expect(seenByOtherStudent.some((c) => c.id === studentComment!.id)).toBeFalse();

    // Both Admin & Assistant (staff = true) see pending comment immediately
    const seenByStaff = comments.visibleForUser(sessionId, 'staff_1', true);
    expect(seenByStaff.some((c) => c.id === studentComment!.id && c.status === 'pending')).toBeTrue();

    // Assistant approves student comment and posts an Assistant comment
    TestBed.inject(AuthService);
    comments.approveComment(sessionId, studentComment!.id);
    const seenAfterApprove = comments.visibleForUser(sessionId, 'other_student', false);
    expect(seenAfterApprove.some((c) => c.id === studentComment!.id && c.status === 'approved')).toBeTrue();

    const assistantReply = comments.postComment(sessionId, 'Yes! Slide 4 explains Type 3 clearly.', 'assistant');
    expect(assistantReply).not.toBeNull();
    expect(assistantReply!.status).toBe('approved');
    expect(assistantReply!.authorRole).toBe('assistant');

    const adminReply = comments.postComment(sessionId, 'Great question, reviewing now!', 'admin');
    expect(adminReply).not.toBeNull();
    expect(adminReply!.status).toBe('approved');
    expect(adminReply!.authorRole).toBe('admin');
    expect(adminReply!.teacher).toBeTrue();

    // All approved comments (student approved + assistant + admin) are visible to students
    const finalStudentView = comments.visibleForUser(sessionId, 'other_student', false);
    expect(finalStudentView.length).toBe(3);

    // Assistant can hide or delete a comment
    comments.hideComment(sessionId, studentComment!.id);
    expect(comments.visibleForUser(sessionId, 'other_student', false).some((c) => c.id === studentComment!.id)).toBeFalse();
  });

  it('AssistantPage exposes real-time Live Comments approval & commenting controls', () => {
    const comments = TestBed.inject(LiveCommentsService);
    const admin = TestBed.inject(AdminService);
    const active = admin.liveClasses()[0];
    comments.postComment(active.id, 'Question from live stream viewer', 'student');

    const fixture = TestBed.createComponent(AssistantPage);
    fixture.detectChanges();

    const cmp = fixture.componentInstance as any;
    cmp.tab.set('liveComments');
    fixture.detectChanges();

    const html = (fixture.nativeElement as HTMLElement).textContent || '';
    expect(html).toContain('Live Stream Comments & Approval');
    expect(html).toContain('Question from live stream viewer');

    const pendingId = cmp.moderationPendingComments()[0].id;
    cmp.approveLiveComment(active.id, pendingId);
    fixture.detectChanges();

    expect(cmp.moderationPendingComments().length).toBe(0);
    expect(cmp.moderationApprovedComments().some((c: any) => c.id === pendingId)).toBeTrue();

    cmp.assistantLiveCommentDraft = 'Welcome everyone to tonight session!';
    cmp.postAssistantLiveComment();
    fixture.detectChanges();

    expect(
      cmp.moderationApprovedComments().some(
        (c: any) => c.authorRole === 'assistant' && c.text === 'Welcome everyone to tonight session!'
      )
    ).toBeTrue();
  });
});
