import { TestBed } from '@angular/core/testing';
import { FlashcardsService } from './flashcards.service';
import { LectureAnalyticsService } from './lecture-analytics.service';
import { LectureDiscussionService } from './lecture-discussion.service';
import { PlacementTestService } from './placement-test.service';
import { SpeakingPracticeService } from './speaking-practice.service';
import { StudyStreakService } from './study-streak.service';

describe('PBI 29-34 Services', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('PBI-29 FlashcardsService schedules spaced repetition intervals via SM-2 and supports custom cards', () => {
    const svc = TestBed.inject(FlashcardsService);
    const initialCount = svc.cards().length;
    expect(initialCount).toBeGreaterThanOrEqual(12);
    expect(svc.dueCards().length).toBeGreaterThan(0);

    const first = svc.dueCards()[0];
    const good1 = svc.rateCard(first.id, 'good');
    expect(good1).not.toBeNull();
    expect(good1!.intervalDays).toBe(1);
    expect(good1!.repetitions).toBe(1);

    const good2 = svc.rateCard(first.id, 'good');
    expect(good2!.intervalDays).toBe(3);

    const again = svc.rateCard(first.id, 'again');
    expect(again!.intervalDays).toBe(0);
    expect(again!.repetitions).toBe(0);

    const custom = svc.addCustomCard({
      word: 'Articulate',
      meaningAr: 'فصيح / يعبّر بوضوح',
      definitionEn: 'Fluent and clear in speech',
      exampleEn: 'She is an articulate speaker.',
    });
    expect(custom).not.toBeNull();
    expect(svc.cards().length).toBe(initialCount + 1);
  });

  it('PBI-30 SpeakingPracticeService scores spoken accuracy, fluency, and pronunciation with word diff tokens', () => {
    const svc = TestBed.inject(SpeakingPracticeService);
    const prompt = svc.prompts[0];

    const perfect = svc.evaluateAndSave(prompt, prompt.targetSentence, 5);
    expect(perfect.accuracyScore).toBe(100);
    expect(perfect.overallScore).toBeGreaterThanOrEqual(85);
    expect(perfect.tokens.every((t) => t.matched)).toBeTrue();

    const partial = svc.evaluateAndSave(prompt, 'Proper preparation poor performance', 4);
    expect(partial.accuracyScore).toBeLessThan(100);
    expect(partial.tokens.some((t) => !t.matched)).toBeTrue();
    expect(svc.history().length).toBe(2);
    expect(svc.averageScore()).toBeGreaterThan(0);
  });

  it('PBI-31 PlacementTestService evaluates diagnostic answers and places students across A2-C1 levels', () => {
    const svc = TestBed.inject(PlacementTestService);
    expect(svc.questions.length).toBe(12);

    const allCorrect: Record<string, number> = {};
    svc.questions.forEach((q) => {
      allCorrect[q.id] = q.correctIndex;
    });
    const c1Result = svc.submitAttempt(allCorrect);
    expect(c1Result.cefrLevel).toBe('C1');
    expect(c1Result.scorePercent).toBe(100);
    expect(c1Result.breakdown.length).toBe(4);

    const allWrong: Record<string, number> = {};
    svc.questions.forEach((q) => {
      allWrong[q.id] = (q.correctIndex + 1) % q.options.length;
    });
    const a2Result = svc.submitAttempt(allWrong);
    expect(a2Result.cefrLevel).toBe('A2');
    expect(a2Result.scorePercent).toBe(0);
  });

  it('PBI-32 LectureDiscussionService posts questions, adds instructor replies, and toggles upvotes', () => {
    const svc = TestBed.inject(LectureDiscussionService);
    const before = svc.getForLecture('featured').length;
    expect(before).toBeGreaterThan(0);

    const posted = svc.postQuestion({
      lectureId: 'featured',
      authorName: 'Salma Adel',
      title: 'Subjunctive after recommend',
      body: 'Do we say recommend that he studies or study?',
      timestampSec: 185,
    });
    expect(posted).not.toBeNull();
    expect(svc.getForLecture('featured').length).toBe(before + 1);

    svc.toggleUpvote(posted!.id);
    expect(svc.getForLecture('featured').find((t) => t.id === posted!.id)?.upvotes).toBe(0);

    svc.addReply(posted!.id, 'Mr. Adel Mostafa', 'instructor', 'Use bare infinitive: recommend that he study.');
    const updated = svc.getForLecture('featured').find((t) => t.id === posted!.id);
    expect(updated?.answeredByInstructor).toBeTrue();
    expect(updated?.replies.length).toBe(1);
  });

  it('PBI-33 StudyStreakService tracks daily minutes goal and increments streak when goal is reached', () => {
    const svc = TestBed.inject(StudyStreakService);
    const startMinutes = svc.todayMinutes();
    const startStreak = svc.currentStreak();

    svc.setDailyGoal(20);
    svc.logActivity('quiz', 15, { en: 'Unit quiz', ar: 'اختبار' });

    expect(svc.todayMinutes()).toBe(startMinutes + 15);
    expect(svc.goalMetToday()).toBeTrue();
    expect(svc.currentStreak()).toBe(startStreak + 1);
  });

  it('PBI-34 LectureAnalyticsService tracks retention buckets and increments pause/replay telemetry', () => {
    const svc = TestBed.inject(LectureAnalyticsService);
    expect(svc.lectures().length).toBeGreaterThanOrEqual(4);
    expect(svc.overallCompletionAvg()).toBeGreaterThan(0);

    const featured = svc.lectures().find((l) => l.lectureId === 'featured')!;
    const beforeReplays = featured.buckets[2].replays;

    svc.recordPlayerEvent('featured', 250, 1000, 'replay');
    const afterReplays = svc.lectures().find((l) => l.lectureId === 'featured')!.buckets[2].replays;
    expect(afterReplays).toBe(beforeReplays + 1);
  });
});
