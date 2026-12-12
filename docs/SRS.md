# Software Requirements Specification (SRS)
## Mutqin English — Mr. Adel Mostafa English Academy Platform

**Version:** 4.0 (Final Release — PBI-01 through PBI-34)  
**Date:** December 2026  
**Target Environment:** Angular 20 SPA · Tailwind CSS · Supabase Auth & PostgreSQL · Vercel Edge Hosting  

---

## 1. Purpose & Scope
Mutqin English is a bilingual (Arabic RTL / English LTR) educational platform built for **Mr. Adel Mostafa English Academy**, serving Egyptian & Arab secondary students (Prep, Sec 1–3, Thanawya Amma, IELTS prep), parents/guardians, teaching assistants, and Mr. Adel (platform administrator).

## 2. User Personas & Role-Based Access Control (RBAC)
| Role | Route Guard | Capabilities |
|------|-------------|--------------|
| **Guest / Prospective Student** | Public | Landing page, intro video, course previews, free lessons, Placement Test (`/placement`), Login/Signup |
| **Student** | Authenticated (`role: student`) | DRM-protected recorded lectures, timestamped notes/bookmarks, lecture Q&A board, interactive & revision quizzes, spaced-repetition flashcards, speaking practice studio, study calendar, daily study goal & streak, PDF achievement certificates, guardian link, InstaPay/Wallet checkout |
| **Guardian (Parent)** | Tokenized Read-Only (`/guardian/report/:token`) | 7-day expiring weekly progress snapshot, attendance, quiz accuracy & streak telemetry |
| **Teaching Assistant** | `staffGuard` (`/assistant`, `/live/:id/studio`) | Student support workspace, payment receipt review queue, live session moderation & Q&A |
| **Admin (Mr. Adel)** | `adminGuard` (`/admin/*`) | Full KPI dashboard, student management, lecture CRUD & access pricing, live studio control, payment & receipt verification, discount code management, announcements & banner popups, assistant metrics, lecture engagement analytics (`/admin/analytics`), settings |

## 3. Functional Requirements Summary (PBI-01 – PBI-34)
- **Authentication & Onboarding (PBI-01–04, PBI-31):** Email/password signup & login with local session resilience, staff RBAC guards, bilingual language & RTL/LTR switcher, and a 12-question CEFR Placement Test (`A2`–`C1`).
- **Recorded Video Delivery & DRM Protection (PBI-05–08, PBI-26, PBI-32, PBI-34):**
  - Signed playback URLs, dynamic moving student watermark, tab-blur/PrintScreen capture blackout, audio-only mode, speed/quality toggles, synced AR/EN interactive transcripts, timestamped bookmarks & notes, per-lecture classroom discussion board, and audience retention telemetry.
- **Assessment, Vocabulary & Speaking Mastery (PBI-09–12, PBI-25, PBI-29, PBI-30):**
  - Unit quizzes with Arabic trap explanations & XP rewards, automatic Mistake Notebook with custom revision quizzes, SM-2 spaced-repetition flashcards (`/flashcards`), and browser microphone speaking recorder with pronunciation & fluency feedback (`/speaking`).
- **Live Classes & Engagement (PBI-13–18, PBI-24, PBI-33):**
  - Live classroom studio, live chat & Q&A moderation, raise-hand & attendance tracking, unified Study Calendar (`/calendar` + `.ics` export), and configurable Daily Study Goal & Streak tracking.
- **Commerce, Certificates & Administration (PBI-19–23, PBI-27, PBI-28, PBI-34):**
  - Course/session checkout with manual transfer receipt upload (InstaPay / Vodafone Cash / Etisalat Cash), admin discount codes (`ADEL20`, `WELCOME50`, `THANAWYA25`, custom CRUD), verifiable PDF Achievement Certificates (`Canvas -> PDF-1.4`), Guardian weekly reports, and Mr. Adel's Lecture Engagement Drop-Off Analytics (`/admin/analytics`).

## 4. Non-Functional Requirements (NFR)
1. **Performance:** Lazy-loaded route chunks for all feature pages (`/admin`, `/flashcards`, `/speaking`, `/placement`, `/calendar`, `/progress`); initial main bundle within production thresholds; immutable asset cache headers (`31536000s`) configured in `vercel.json`.
2. **Bilingual Parity & Accessibility:** Strongly typed i18n dictionary (`AR` type-checked against `EN` in TypeScript); automatic `dir="rtl"` / `dir="ltr"` switching; keyboard-accessible controls and semantic ARIA attributes.
3. **Resilience & Offline Continuity:** Critical student tools (calendar events, mistake notebook, lecture bookmarks, flashcards, speaking history, placement results, streak logs, announcements/receipt fallbacks) persist safely in browser `localStorage` and operate cleanly even when backend RPC latency occurs.
4. **Security & Content Protection:** Role-based route guards (`adminGuard`, `staffGuard`), fail-closed access checks for paid lectures/sessions, screen-capture shortcut interception, and dynamic student watermarks during playback.
