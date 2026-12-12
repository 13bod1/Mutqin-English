import { computed, inject, Injectable, signal } from '@angular/core';
import { LocalizedText } from '../models/localized';
import { StudyStreakService } from './study-streak.service';

export interface SpeakingPrompt {
  id: string;
  level: 'A2' | 'B1' | 'B2' | 'C1';
  focusArea: LocalizedText;
  promptTitle: LocalizedText;
  targetSentence: string;
  phoneticHint: string;
  watchOutFor: LocalizedText;
}

export interface WordDiffToken {
  word: string;
  matched: boolean;
}

export interface SpeakingFeedback {
  id: string;
  promptId: string;
  promptSentence: string;
  spokenTranscript: string;
  durationSec: number;
  accuracyScore: number; // 0-100
  fluencyScore: number; // 0-100
  pronunciationScore: number; // 0-100
  overallScore: number; // 0-100
  wpm: number;
  tokens: WordDiffToken[];
  coachFeedback: LocalizedText;
  recordedAt: string;
  audioUrl?: string;
}

const STORAGE_KEY = 'mutqin_speaking_history_v1';

export const SPEAKING_PROMPTS: SpeakingPrompt[] = [
  {
    id: 'sp-1',
    level: 'B1',
    focusArea: { en: '/p/ vs /b/ Aspiration', ar: 'التمييز بين صوتي /p/ و /b/' },
    promptTitle: { en: 'Public Speaking Confidence', ar: 'الثقة في التحدث أمام الجمهور' },
    targetSentence: 'Proper preparation prevents poor performance in public presentations.',
    phoneticHint: 'Release a crisp puff of air on every P: /ˈprɒpə/ · /prɪˈzɛnt/',
    watchOutFor: {
      en: 'Egyptian learners often soften initial /p/ to /b/. Hold a tissue in front of your mouth to test the air burst.',
      ar: 'كثير من المتحدثين العرب ينطقون P مثل B؛ احرص على إخراج هواء خفيف عند نطق proper و public.',
    },
  },
  {
    id: 'sp-2',
    level: 'B2',
    focusArea: { en: 'Voiceless & Voiced "th" (/θ/ & /ð/)', ar: 'نطق الحرفين th بشكل سليم' },
    promptTitle: { en: 'Thoughtful Academic Comparison', ar: 'مقارنة أكاديمية متزنة' },
    targetSentence: 'Although these theories are thorough, they require further empirical evidence.',
    phoneticHint: 'Place your tongue tip gently between teeth: al-THOUGH /ð/, THOR-ough /θ/',
    watchOutFor: {
      en: 'Avoid replacing "th" with /s/ or /z/ ("zese zeories"). Keep the tongue touching your upper teeth.',
      ar: 'تجنب قلب الـ th إلى س أو ز، واجعل طرف اللسان يلامس الأسنان العليا بلطف.',
    },
  },
  {
    id: 'sp-3',
    level: 'B2',
    focusArea: { en: 'Connected Speech & Word Stress', ar: 'ربط الكلمات والنبر الصحيح' },
    promptTitle: { en: 'Thanawya & IELTS Reflection', ar: 'التعبير عن الأهداف الدراسية' },
    targetSentence: 'Developing consistent daily habits makes academic success far more achievable.',
    phoneticHint: 'Stress 2nd syllable: de-VEL-op-ing · con-SIS-tent · a-CHIEV-a-ble',
    watchOutFor: {
      en: 'Link "academic success" smoothly without inserting a glottal stop between words.',
      ar: 'اضغط على المقطع الثاني في developing و consistent واربط الكلمات بسلاسة دون تقطيع.',
    },
  },
  {
    id: 'sp-4',
    level: 'C1',
    focusArea: { en: 'Silent Letters & Intonation', ar: 'الحروف الصامتة ونغمة الجملة' },
    promptTitle: { en: 'Critical Thinking Statement', ar: 'صياغة رأي نقدي بوضوح' },
    targetSentence: 'Undoubtedly, technology enhances education when students balance screen time wisely.',
    phoneticHint: 'Silent b in un-DOUBT-ed-ly /ʌnˈdaʊtɪdli/ — pause lightly after "Undoubtedly,"',
    watchOutFor: {
      en: 'Do NOT pronounce the "b" in undoubtedly, and pause briefly after the introductory adverb.',
      ar: 'حرف b صامت تماماً في undoubtedly، وتوقف وقفة قصيرة بعد الفاصلة لإبراز المعنى.',
    },
  },
  {
    id: 'sp-5',
    level: 'A2',
    focusArea: { en: 'Past Regular -ed Endings', ar: 'نطق نهايات الماضي -ed' },
    promptTitle: { en: 'Yesterday\'s Study Routine', ar: 'روتين المذاكرة بالأمس' },
    targetSentence: 'I watched the recorded lecture, practiced ten words, and finished early.',
    phoneticHint: 'watched /t/ · recorded /ɪd/ · practiced /t/ · finished /t/',
    watchOutFor: {
      en: 'Only say "-id" after t or d ("recorded"). "Watched" and "finished" end with a crisp /t/ sound.',
      ar: 'لا تنطق ed كـ "إد" إلا بعد t أو d مثل recorded، أما watched و finished فتنتهيان بصوت t.',
    },
  },
];

function normalizeWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9'\s-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

/** PBI-30: Speaking practice & pronunciation analysis service. */
@Injectable({ providedIn: 'root' })
export class SpeakingPracticeService {
  private readonly streak = inject(StudyStreakService);
  private readonly historySignal = signal<SpeakingFeedback[]>(this.loadHistory());

  readonly prompts = SPEAKING_PROMPTS;
  readonly history = this.historySignal.asReadonly();

  readonly averageScore = computed(() => {
    const h = this.historySignal();
    if (!h.length) return 0;
    return Math.round(h.reduce((sum, x) => sum + x.overallScore, 0) / h.length);
  });

  evaluateAndSave(
    prompt: SpeakingPrompt,
    spokenTranscript: string,
    durationSec: number,
    audioUrl?: string
  ): SpeakingFeedback {
    const cleanDuration = Math.max(2, Math.round(durationSec));
    const targetWords = normalizeWords(prompt.targetSentence);
    const spokenWords = normalizeWords(spokenTranscript);
    const spokenSet = new Set(spokenWords);

    const tokens: WordDiffToken[] = prompt.targetSentence
      .split(/\s+/)
      .map((rawWord) => {
        const clean = rawWord.toLowerCase().replace(/[^a-z0-9'-]/g, '');
        const matched = spokenSet.has(clean);
        return { word: rawWord, matched };
      });

    const matchedCount = tokens.filter((t) => t.matched).length;
    const accuracyScore = targetWords.length
      ? Math.round((matchedCount / targetWords.length) * 100)
      : 0;

    // Words per minute: sweet spot for clear ESL speech is 105-145 WPM
    const effectiveWords = Math.max(spokenWords.length, 1);
    const wpm = Math.round((effectiveWords / cleanDuration) * 60);
    const pacePenalty = wpm < 70 ? (70 - wpm) * 0.5 : wpm > 175 ? (wpm - 175) * 0.45 : 0;
    const fluencyScore = Math.max(35, Math.min(98, Math.round(94 - pacePenalty - (spokenWords.length < targetWords.length * 0.5 ? 25 : 0))));

    // Pronunciation blends word recognition clarity + target sound accuracy
    const pronunciationScore = Math.max(30, Math.min(99, Math.round(accuracyScore * 0.72 + fluencyScore * 0.28)));
    const overallScore = Math.round((accuracyScore * 0.45) + (fluencyScore * 0.25) + (pronunciationScore * 0.3));

    const missed = tokens.filter((t) => !t.matched).map((t) => t.word.replace(/[.,!?]/g, ''));
    const coachFeedback = this.buildFeedback(overallScore, missed, wpm, prompt);

    const record: SpeakingFeedback = {
      id: 'spk_' + Date.now(),
      promptId: prompt.id,
      promptSentence: prompt.targetSentence,
      spokenTranscript: spokenTranscript.trim() || '(no transcript captured)',
      durationSec: cleanDuration,
      accuracyScore,
      fluencyScore,
      pronunciationScore,
      overallScore,
      wpm,
      tokens,
      coachFeedback,
      recordedAt: new Date().toISOString(),
      audioUrl,
    };

    this.historySignal.update((prev) => [record, ...prev].slice(0, 20));
    this.persist();

    this.streak.logActivity('speaking', 5, {
      en: `Speaking drill (${overallScore}% match)`,
      ar: `تدريب تحدث (${overallScore}% دقة)`,
    });

    return record;
  }

  playModelAudio(sentence: string, rate = 0.9): boolean {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(sentence);
        utter.lang = 'en-GB';
        utter.rate = rate;
        window.speechSynthesis.speak(utter);
        return true;
      }
    } catch {}
    return false;
  }

  clearHistory(): void {
    this.historySignal.set([]);
    this.persist();
  }

  private buildFeedback(score: number, missed: string[], wpm: number, prompt: SpeakingPrompt): LocalizedText {
    if (score >= 88 && missed.length === 0) {
      return {
        en: `Excellent clarity and natural rhythm (${wpm} WPM)! Your stress and target sound (${prompt.focusArea.en}) sounded confident.`,
        ar: `نطق ممتاز وإيقاع طبيعي (${wpm} كلمة/دقيقة)! نبرتك في ${prompt.focusArea.ar} كانت واضحة وواثقة.`,
      };
    }
    if (missed.length > 0) {
      const sampleMissed = missed.slice(0, 3).join(', ');
      return {
        en: `Good effort (${score}%). Slow down slightly on "${sampleMissed}" and focus on: ${prompt.phoneticHint}.`,
        ar: `محاولة جيدة (${score}%). تأنّ قليلاً عند نطق "${sampleMissed}" وركز على: ${prompt.watchOutFor.ar}`,
      };
    }
    return {
      en: `Solid pace (${wpm} WPM). Replay your recording once and compare your stress against the model audio.`,
      ar: `سرعة جيدة (${wpm} كلمة/دقيقة). استمع لتسجيلك وقارن النبر بالصوت النموذجي.`,
    };
  }

  private loadHistory(): SpeakingFeedback[] {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          // Do not rehydrate stale blob: URLs across sessions
          if (Array.isArray(parsed)) {
            return parsed.map((item: SpeakingFeedback) => ({ ...item, audioUrl: undefined }));
          }
        }
      }
    } catch {}
    return [];
  }

  private persist(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        const serializable = this.historySignal().map(({ audioUrl, ...rest }) => rest);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(serializable));
      }
    } catch {}
  }
}
