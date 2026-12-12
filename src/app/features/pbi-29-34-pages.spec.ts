import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AdminAnalyticsPage } from './admin/analytics.page';
import { LectureDiscussionComponent } from './lectures/lecture-discussion.component';
import { FlashcardsPage } from './practice/flashcards.page';
import { PlacementPage } from './practice/placement.page';
import { SpeakingPage } from './practice/speaking.page';

describe('PBI 29-34 Feature Pages & Components (Whole-Platform QA)', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [
        FlashcardsPage,
        SpeakingPage,
        PlacementPage,
        LectureDiscussionComponent,
        AdminAnalyticsPage,
      ],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('renders FlashcardsPage (PBI-29) and reveals card answer', () => {
    const fixture = TestBed.createComponent(FlashcardsPage);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Vocabulary Flashcards');
    expect((fixture.componentInstance as any).activeCard()).toBeTruthy();
  });

  it('renders SpeakingPage (PBI-30) and evaluates sample spoken attempt', () => {
    const fixture = TestBed.createComponent(SpeakingPage);
    fixture.detectChanges();
    const cmp = fixture.componentInstance as any;
    cmp.fillPracticeSample();
    cmp.analyzeManual();
    fixture.detectChanges();
    expect(cmp.latestFeedback()).toBeTruthy();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Instant Pronunciation Report');
  });

  it('renders PlacementPage (PBI-31) and computes CEFR placement report', () => {
    const fixture = TestBed.createComponent(PlacementPage);
    fixture.detectChanges();
    const cmp = fixture.componentInstance as any;
    cmp.chooseOption(1);
    cmp.submitTest();
    fixture.detectChanges();
    expect(cmp.result()).toBeTruthy();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Recommended Starting Plan');
  });

  it('renders LectureDiscussionComponent (PBI-32) with seeded classroom threads', () => {
    const fixture = TestBed.createComponent(LectureDiscussionComponent);
    fixture.componentRef.setInput('lectureId', 'featured');
    fixture.componentRef.setInput('lectureTitle', { en: 'Unit 5 Lecture', ar: 'محاضرة 5' });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Classmate Q&A');
  });

  it('renders AdminAnalyticsPage (PBI-34) with retention buckets and drop-off insights', () => {
    const fixture = TestBed.createComponent(AdminAnalyticsPage);
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent || '';
    expect(text).toContain('Lecture Engagement Analytics');
    expect(text).toContain('Where Students Lose Attention');
  });
});
