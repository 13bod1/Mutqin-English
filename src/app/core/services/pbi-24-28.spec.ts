import { TestBed } from '@angular/core/testing';
import { QuizModule, QuizQuestion } from '../models/quiz';
import { ProgressSummary } from '../models/progress';
import { CertificateService } from './certificate.service';
import { DiscountCodeService } from './discount-code.service';
import { LectureNotesService } from './lecture-notes.service';
import { MistakeNotebookService, REVISION_MODULE_ID } from './mistake-notebook.service';
import { StudyCalendarService } from './study-calendar.service';

describe('PBI 24-28 Services', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('PBI-24 StudyCalendarService aggregates live sessions, deadlines, and custom items', () => {
    const svc = TestBed.inject(StudyCalendarService);
    const initialCount = svc.events().length;
    expect(initialCount).toBeGreaterThan(0);

    svc.addCustomDeadline({
      title: 'Revise Unit 4',
      date: '2026-12-05',
      time: '19:30',
      type: 'homework',
    });

    const events = svc.events();
    expect(events.length).toBe(initialCount + 1);
    const added = events.find((e) => e.title.en === 'Revise Unit 4');
    expect(added).toBeDefined();
    expect(added!.completed).toBeFalse();

    svc.toggleCompleted(added!.id);
    expect(svc.events().find((e) => e.id === added!.id)?.completed).toBeTrue();

    svc.deleteCustomDeadline(added!.id);
    expect(svc.events().length).toBe(initialCount);
  });

  it('PBI-25 MistakeNotebookService records wrong answers, builds revision quiz, and marks mastered', () => {
    const svc = TestBed.inject(MistakeNotebookService);
    const mod: QuizModule = {
      id: 'm1',
      categories: ['grammar'],
      difficulty: 'medium',
      title: { en: 'Past Tense', ar: 'الماضي' },
      description: { en: 'Desc', ar: 'وصف' },
      durationMin: 10,
      questionCount: 2,
    };
    const q1: QuizQuestion = {
      id: 'q1',
      topic: { en: 'Grammar', ar: 'قواعد' },
      before: 'She ',
      after: ' yesterday.',
      options: ['go', 'went', 'goes'],
      correctIndex: 1,
      ruleTitle: { en: 'Past Simple', ar: 'الماضي البسيط' },
      explanation: { en: 'Use went for past.', ar: 'نستخدم went للماضي.' },
    };

    svc.recordQuizReview(mod, [
      { question: q1, index: 0, selectedIndex: 0, correct: false },
    ]);

    expect(svc.activeMistakes().length).toBe(1);
    const rev = svc.buildRevisionQuiz();
    expect(rev).not.toBeNull();
    expect(rev!.module.id).toBe(REVISION_MODULE_ID);
    expect(rev!.questions.length).toBe(1);

    svc.recordQuizReview(rev!.module, [
      { question: q1, index: 0, selectedIndex: 1, correct: true },
    ]);
    expect(svc.activeMistakes().length).toBe(0);
    expect(svc.masteredMistakes().length).toBe(1);
  });

  it('PBI-26 LectureNotesService adds, updates, and deletes timestamped bookmarks sorted by time', () => {
    const svc = TestBed.inject(LectureNotesService);
    const b1 = svc.add('l1', 125, 'Schwa rule', 'note');
    const b2 = svc.add('l1', 35, 'Intro hook', 'bookmark');

    const list = svc.getForLecture('l1');
    expect(list.length).toBe(2);
    expect(list[0].id).toBe(b2.id);
    expect(list[1].id).toBe(b1.id);

    svc.update('l1', b1.id, 'Updated schwa rule');
    expect(svc.getForLecture('l1')[1].text).toBe('Updated schwa rule');

    svc.remove('l1', b2.id);
    expect(svc.getForLecture('l1').length).toBe(1);
  });

  it('PBI-27 DiscountCodeService validates percentage and fixed codes, and tracks usage', () => {
    const svc = TestBed.inject(DiscountCodeService);
    const valid = svc.validateCode('adel20', 200);
    expect(valid.valid).toBeTrue();
    expect(valid.discountEgp).toBe(40);
    expect(valid.finalPriceEgp).toBe(160);

    const invalid = svc.validateCode('NONEXISTENT', 200);
    expect(invalid.valid).toBeFalse();
    expect(invalid.finalPriceEgp).toBe(200);

    const created = svc.addCode({ code: 'TEST50', type: 'fixed', value: 50 });
    expect(created).not.toBeNull();
    const res = svc.validateCode('TEST50', 180);
    expect(res.valid).toBeTrue();
    expect(res.finalPriceEgp).toBe(130);

    svc.toggleActive(created!.id);
    expect(svc.validateCode('TEST50', 180).valid).toBeFalse();
  });

  it('PBI-28 CertificateService evaluates excellence, attendance, and honor roll eligibility', () => {
    const svc = TestBed.inject(CertificateService);
    const summary: ProgressSummary = {
      cefrLevel: 'B2',
      cefrLabel: { en: 'B2 Upper-Intermediate', ar: 'B2 فوق المتوسط' },
      weeklyGoalHours: { done: 4, target: 6 },
      vocabularyWords: 450,
      quizAccuracy: 88,
      syllabus: { completed: 5, total: 10 },
      studyHours: 6,
      studyHoursDelta: 2,
      streakDays: 5,
      bestStreakDays: 5,
      quizzesCompleted: 4,
      weeklyFocus: { en: 'Grammar', ar: 'القواعد' },
      recommendation: { en: 'Keep going', ar: 'استمر' },
      skills: [],
      weeklyActivity: [],
    };

    const awards = svc.evaluateAwards(summary, 'Nour Saeed');
    expect(awards.length).toBe(3);
    expect(awards.every((a) => a.unlocked)).toBeTrue();
    expect(awards[0].verificationCode).toContain('ME-EXC-');
  });
});
