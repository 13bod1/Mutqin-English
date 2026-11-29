import { Injectable } from '@angular/core';
import { LocalizedText } from '../models/localized';
import { ProgressSummary } from '../models/progress';

export interface CertificateAward {
  id: string;
  tier: 'excellence' | 'attendance' | 'honor';
  title: LocalizedText;
  subtitle: LocalizedText;
  criteria: LocalizedText;
  unlocked: boolean;
  progressPercent: number;
  metricBadge: LocalizedText;
  verificationCode: string;
}

@Injectable({ providedIn: 'root' })
export class CertificateService {
  evaluateAwards(summary: ProgressSummary, studentName: string): CertificateAward[] {
    const accuracy = summary.quizAccuracy || 0;
    const hours = summary.studyHours || 0;
    const streak = summary.streakDays || 0;
    const completedUnits = summary.syllabus?.completed || 0;
    const quizzesDone = summary.quizzesCompleted || 0;
    const seed = studentName.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase() || 'STUD';

    const excellenceUnlocked = accuracy >= 80;
    const attendanceUnlocked = streak >= 3 || hours >= 2 || completedUnits >= 2;
    const honorUnlocked = (accuracy >= 85 && quizzesDone >= 3) || (accuracy >= 85 && hours >= 5);

    return [
      {
        id: 'cert-excellence',
        tier: 'excellence',
        title: {
          en: 'Certificate of Academic Excellence',
          ar: 'شهادة التفوق الأكاديمي',
        },
        subtitle: {
          en: 'Awarded for achieving 80%+ quiz accuracy in English Mastery',
          ar: 'تُمنح لتحقيق دقة 80% فأكثر في اختبارات إتقان الإنجليزية',
        },
        criteria: {
          en: `Quiz Accuracy: ${accuracy}% / 80% required`,
          ar: `دقة الاختبارات: ${accuracy}% / المطلوب 80%`,
        },
        unlocked: excellenceUnlocked,
        progressPercent: Math.min(100, Math.round((accuracy / 80) * 100)),
        metricBadge: {
          en: `${accuracy}% Quiz Accuracy`,
          ar: `دقة ${accuracy}% في الاختبارات`,
        },
        verificationCode: `ME-EXC-${seed}-2026`,
      },
      {
        id: 'cert-attendance',
        tier: 'attendance',
        title: {
          en: 'Certificate of Attendance & Dedication',
          ar: 'شهادة المواظبة والحضور المتميز',
        },
        subtitle: {
          en: 'Awarded for consistent live & recorded lecture attendance',
          ar: 'تُمنح للالتزام المستمر بحضور المحاضرات المباشرة والمسجلة',
        },
        criteria: {
          en: `Streak: ${streak}d / 3d · Study: ${hours}h / 2h`,
          ar: `الانتظام: ${streak} أيام / 3 · المذاكرة: ${hours} س / 2 س`,
        },
        unlocked: attendanceUnlocked,
        progressPercent: Math.min(100, Math.max(Math.round((streak / 3) * 100), Math.round((hours / 2) * 100))),
        metricBadge: {
          en: `${hours}h Studied · ${streak}-Day Streak`,
          ar: `${hours} ساعة مذاكرة · ${streak} أيام متواصلة`,
        },
        verificationCode: `ME-ATT-${seed}-2026`,
      },
      {
        id: 'cert-honor',
        tier: 'honor',
        title: {
          en: "Mr. Adel Mostafa's Honor Roll",
          ar: 'لوحة شرف مستر عادل مصطفى',
        },
        subtitle: {
          en: 'Distinguished Thanawya Amma achiever with 85%+ accuracy & dedication',
          ar: 'طالب متميز في مسار الثانوية العامة بدقة +85% ومواظبة عالية',
        },
        criteria: {
          en: `Accuracy: ${accuracy}% / 85% · Quizzes: ${quizzesDone} / 3`,
          ar: `الدقة: ${accuracy}% / 85% · الاختبارات: ${quizzesDone} / 3`,
        },
        unlocked: honorUnlocked,
        progressPercent: Math.min(100, Math.round((accuracy / 85) * 100)),
        metricBadge: {
          en: `${accuracy}% Accuracy · ${quizzesDone} Quizzes`,
          ar: `دقة ${accuracy}% · ${quizzesDone} اختبارات`,
        },
        verificationCode: `ME-HON-${seed}-2026`,
      },
    ];
  }

  /**
   * Generates a real downloadable A4 landscape PDF certificate in pure TypeScript
   * by rendering high-resolution typography onto Canvas and embedding the JPEG stream into a valid PDF 1.4 binary.
   */
  downloadPdf(award: CertificateAward, studentName: string, stageLabel: string): void {
    const cleanName = studentName.trim() || 'Distinguished Student';
    const issueDate = new Date().toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    const canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
    const ctx = canvas?.getContext('2d') ?? null;

    if (!canvas || !ctx) {
      this.openPrintableFallback(award, cleanName, stageLabel, issueDate);
      return;
    }

    // A4 Landscape @ ~135 DPI
    const W = 1600;
    const H = 1131;
    canvas.width = W;
    canvas.height = H;

    // 1. Cream parchment background
    ctx.fillStyle = '#FCFBF7';
    ctx.fillRect(0, 0, W, H);

    // 2. Subtle radial highlight
    const grad = ctx.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, 850);
    grad.addColorStop(0, 'rgba(212, 175, 55, 0.08)');
    grad.addColorStop(1, 'rgba(30, 58, 95, 0.03)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // 3. Outer navy border + inner gold border
    ctx.strokeStyle = '#1E3A5F';
    ctx.lineWidth = 18;
    ctx.strokeRect(36, 36, W - 72, H - 72);

    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 4;
    ctx.strokeRect(60, 60, W - 120, H - 120);

    // Corner accents
    const corners: Array<[number, number]> = [
      [60, 60],
      [W - 60, 60],
      [60, H - 60],
      [W - 60, H - 60],
    ];
    ctx.fillStyle = '#D4AF37';
    for (const [cx, cy] of corners) {
      ctx.beginPath();
      ctx.arc(cx, cy, 10, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Academy Header Badge
    ctx.fillStyle = '#1E3A5F';
    ctx.font = 'bold 26px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MR. ADEL MOSTAFA ACADEMY · MUTQIN ENGLISH', W / 2, 155);

    ctx.fillStyle = '#B8860B';
    ctx.font = 'bold 18px "Segoe UI", Arial, sans-serif';
    ctx.fillText('OFFICIAL ACADEMIC ACHIEVEMENT CERTIFICATE', W / 2, 195);

    // Decorative divider
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 220, 222);
    ctx.lineTo(W / 2 + 220, 222);
    ctx.stroke();

    // 5. Certificate Title
    ctx.fillStyle = '#1E3A5F';
    ctx.font = 'bold 54px Georgia, "Times New Roman", serif';
    ctx.fillText(award.title.en.toUpperCase(), W / 2, 310);

    // 6. Presented To
    ctx.fillStyle = '#64748B';
    ctx.font = 'italic 24px Georgia, serif';
    ctx.fillText('This certificate is proudly presented to', W / 2, 385);

    // Student Name
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 64px Georgia, "Times New Roman", serif';
    ctx.fillText(cleanName, W / 2, 475);

    // Underline under name
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 340, 502);
    ctx.lineTo(W / 2 + 340, 502);
    ctx.stroke();

    // Stage
    ctx.fillStyle = '#475569';
    ctx.font = '600 22px "Segoe UI", Arial, sans-serif';
    ctx.fillText(stageLabel, W / 2, 548);

    // Achievement description
    ctx.fillStyle = '#1E293B';
    ctx.font = '26px "Segoe UI", Arial, sans-serif';
    ctx.fillText(award.subtitle.en, W / 2, 625);

    // Metric Pill
    ctx.fillStyle = '#EFF6FF';
    ctx.strokeStyle = '#BFDBFE';
    ctx.lineWidth = 2;
    const pillW = 460;
    const pillH = 56;
    const pillX = W / 2 - pillW / 2;
    const pillY = 670;
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 28);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#1E3A5F';
    ctx.font = 'bold 23px "Segoe UI", Arial, sans-serif';
    ctx.fillText(award.metricBadge.en, W / 2, pillY + 36);

    // 7. Gold Seal in center-bottom
    ctx.fillStyle = '#D4AF37';
    ctx.beginPath();
    ctx.arc(W / 2, 880, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#9A7B0C';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(W / 2, 880, 52, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
    ctx.fillText('VERIFIED', W / 2, 875);
    ctx.font = 'bold 16px "Segoe UI", Arial, sans-serif';
    ctx.fillText('2026', W / 2, 902);

    // 8. Left Signature: Issue Date & Verification ID
    ctx.textAlign = 'left';
    ctx.fillStyle = '#1E293B';
    ctx.font = 'bold 22px "Segoe UI", Arial, sans-serif';
    ctx.fillText(issueDate, 160, 895);
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(160, 915);
    ctx.lineTo(440, 915);
    ctx.stroke();
    ctx.fillStyle = '#64748B';
    ctx.font = '18px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`Date Issued · ID: ${award.verificationCode}`, 160, 945);

    // 9. Right Signature: Mr. Adel Mostafa
    ctx.textAlign = 'right';
    ctx.fillStyle = '#1E3A5F';
    ctx.font = 'italic bold 30px Georgia, serif';
    ctx.fillText('Mr. Adel Mostafa', W - 160, 895);
    ctx.strokeStyle = '#94A3B8';
    ctx.beginPath();
    ctx.moveTo(W - 440, 915);
    ctx.lineTo(W - 160, 915);
    ctx.stroke();
    ctx.fillStyle = '#64748B';
    ctx.font = '18px "Segoe UI", Arial, sans-serif';
    ctx.fillText('Founder & Lead Instructor', W - 160, 945);

    // Export Canvas JPEG -> Valid PDF 1.4 binary
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    const jpegBytes = this.dataUrlToBytes(dataUrl);
    const pdfBytes = this.wrapJpegInPdf(jpegBytes, W, H);

    const blob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Mutqin_Certificate_${cleanName.replace(/[^a-z0-9]/gi, '_')}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async shareCertificate(award: CertificateAward, studentName: string): Promise<'shared' | 'copied'> {
    const shareText = `🏆 ${studentName} earned "${award.title.en}" (${award.metricBadge.en}) at Mr. Adel Mostafa Academy! Verification: ${award.verificationCode}`;
    const shareUrl = typeof window !== 'undefined' ? window.location.href : 'https://mutqin-english-amber.vercel.app';

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: award.title.en,
          text: shareText,
          url: shareUrl,
        });
        return 'shared';
      } catch {
        // User cancelled or share unsupported — fallback to clipboard
      }
    }

    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`);
      } catch {}
    }
    return 'copied';
  }

  private dataUrlToBytes(dataUrl: string): Uint8Array {
    const base64 = dataUrl.split(',')[1] || '';
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
  }

  /** Wraps a JPEG byte stream into a valid single-page A4-landscape PDF 1.4 document. */
  private wrapJpegInPdf(jpeg: Uint8Array, imgW: number, imgH: number): Uint8Array {
    // A4 landscape in PDF points: 842 x 595
    const pageW = 842;
    const pageH = 595;
    const enc = new TextEncoder();

    const chunks: Uint8Array[] = [];
    const offsets: number[] = [];
    let pos = 0;

    const pushStr = (s: string) => {
      const b = enc.encode(s);
      chunks.push(b);
      pos += b.length;
    };
    const pushBytes = (b: Uint8Array) => {
      chunks.push(b);
      pos += b.length;
    };

    pushStr('%PDF-1.4\n');

    offsets.push(pos); // 1: Catalog
    pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

    offsets.push(pos); // 2: Pages
    pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

    offsets.push(pos); // 3: Page
    pushStr(`3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`);

    offsets.push(pos); // 4: Image XObject
    pushStr(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`);
    pushBytes(jpeg);
    pushStr('\nendstream\nendobj\n');

    const contentStream = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Im0 Do\nQ\n`;
    offsets.push(pos); // 5: Content
    pushStr(`5 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`);

    const xrefStart = pos;
    pushStr(`xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n`);
    for (const off of offsets) {
      pushStr(`${String(off).padStart(10, '0')} 00000 n \n`);
    }
    pushStr(`trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`);

    const out = new Uint8Array(pos);
    let writePos = 0;
    for (const c of chunks) {
      out.set(c, writePos);
      writePos += c.length;
    }
    return out;
  }

  private openPrintableFallback(award: CertificateAward, studentName: string, stageLabel: string, issueDate: string): void {
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${award.title.en}</title></head><body style="font-family:Georgia,serif;text-align:center;padding:60px;border:12px solid #1E3A5F;"><h2>MR. ADEL MOSTAFA ACADEMY</h2><h1>${award.title.en}</h1><p>Presented to</p><h2>${studentName}</h2><p>${stageLabel}</p><p>${award.subtitle.en}</p><p><strong>${award.metricBadge.en}</strong></p><p>${issueDate} · ${award.verificationCode}</p></body></html>`;
    const win = window.open('', '_blank', 'width=900,height=650');
    if (win) {
      win.document.write(html);
      win.document.close();
      setTimeout(() => {
        win.focus();
        win.print();
      }, 400);
    }
  }
}
