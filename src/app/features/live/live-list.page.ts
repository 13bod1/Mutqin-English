import { DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { AdminService } from '../../core/data/admin.service';
import { CommerceService } from '../../core/data/commerce.service';
import { LanguageService } from '../../core/i18n/language.service';
import { LocalizePipe, TranslatePipe } from '../../core/i18n/translate.pipe';
import { LiveClass } from '../../core/models/live';
import { PublicSettingsService } from '../../core/services/public-settings.service';
import { SectionHeaderComponent } from '../../shared/ui/section-header.component';

/** /live — live-now streams (only when Admin goes live), ended replays, and upcoming schedules. */
@Component({
  selector: 'app-live-list',
  imports: [RouterLink, LucideAngularModule, TranslatePipe, LocalizePipe, DatePipe, SectionHeaderComponent],
  template: `
    <section class="bg-gradient-to-b from-surface-warm to-surface-page">
      <div class="container-page py-12 md:py-16 space-y-12">
        <app-section-header [eyebrow]="'live.list.eyebrow' | t" [title]="'live.list.title' | t" [subtitle]="'live.list.subtitle' | t" />

        <!-- LIVE NOW SECTION (only shows sessions when Admin actually goes live) -->
        <div>
          @if (liveSessions().length > 0) {
            <div class="mb-5 flex items-center gap-2.5">
              <span class="h-3 w-3 animate-ping rounded-full bg-red-600"></span>
              <h2 class="font-display text-lg font-bold text-ink">{{ 'live.list.liveNowSection' | t }}</h2>
            </div>

            <div class="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              @for (s of liveSessions(); track s.id) {
                <article class="card flex flex-col overflow-hidden ring-2 ring-red-500/30 transition hover:-translate-y-0.5 hover:shadow-lift">
                  <div class="relative flex aspect-[16/8] items-center justify-center overflow-hidden bg-gradient-to-br from-primary to-[#2B1D19] text-white group">
                    @if (s.thumbnail) {
                      <img [src]="s.thumbnail" [alt]="s.title | loc" class="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                      <div class="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/20"></div>
                    } @else {
                      <lucide-icon name="radio" [size]="36" class="opacity-80" />
                    }
                    <span class="absolute start-3 top-3 z-10 rounded-md bg-white/95 px-2.5 py-1 font-display text-[0.6875rem] font-semibold text-ink shadow-sm">{{ 'stagesShort.' + s.stage | t }}</span>
                    <span class="tag absolute end-3 top-3 z-10 shadow-sm bg-red-600 text-white">
                      <span class="h-1.5 w-1.5 animate-pulse rounded-full bg-white"></span>
                      {{ 'live.status.live' | t }}
                    </span>
                    <span class="absolute bottom-3 start-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-red-600/90 px-2.5 py-0.5 text-[0.6875rem] font-bold text-white backdrop-blur">
                      <span class="h-1.5 w-1.5 rounded-full bg-white animate-ping"></span>
                      {{ 'live.status.live' | t }}
                    </span>
                  </div>
                  <div class="flex flex-1 flex-col p-5">
                    <p class="flex items-center gap-1.5 font-display text-xs font-semibold text-ink-soft">
                      <lucide-icon name="calendar" [size]="13" class="text-primary" />
                      {{ s.startsAt | date: 'EEE d MMM · h:mm a' : 'Africa/Cairo' : i18n.lang() }}
                    </p>
                    <h3 class="mt-2 font-display text-base font-bold leading-6 text-ink">{{ s.title | loc }}</h3>
                    <p class="mt-2 line-clamp-2 flex-1 text-sm leading-6 text-ink-body">{{ s.description | loc }}</p>
                    <div class="mt-4 border-t border-line/70 pt-3">
                      <div class="flex items-center justify-between text-xs text-ink-muted">
                        <span>{{ 'live.seats' | t: { n: s.seatsTaken, max: s.maxSeats } }}</span>
                        <span class="font-display font-bold text-ink">{{ priceLabel(s) }}</span>
                      </div>
                      <div class="progress-track mt-2 h-1.5"><div class="progress-fill" [style.width.%]="(s.seatsTaken / s.maxSeats) * 100"></div></div>
                    </div>
                    <a [routerLink]="['/live', s.id]" class="btn btn-live mt-4 w-full">
                      {{ 'live.joinNow' | t }}
                      <lucide-icon name="arrow-right" [size]="16" class="flip-rtl" />
                    </a>
                  </div>
                </article>
              }
            </div>
          } @else {
            <div class="card flex flex-col items-center justify-center gap-3 rounded-card-lg border border-dashed border-line bg-white/80 p-8 text-center">
              <span class="icon-tile h-12 w-12">
                <lucide-icon name="radio" [size]="22" />
              </span>
              <h2 class="font-display text-base font-bold text-ink">{{ 'live.list.notLiveTitle' | t }}</h2>
              <p class="max-w-md text-sm leading-6 text-ink-muted">{{ 'live.list.notLiveText' | t }}</p>
            </div>
          }
        </div>

        <!-- ENDED SESSIONS (VIEW REPLAY) -->
        @if (endedSessions().length > 0) {
          <div>
            <h2 class="mb-5 font-display text-lg font-bold text-ink">{{ 'live.list.replaysSection' | t }}</h2>
            <div class="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              @for (s of endedSessions(); track s.id) {
                <article class="card flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lift">
                  <div class="relative flex aspect-[16/8] items-center justify-center overflow-hidden bg-gradient-to-br from-primary to-[#2B1D19] text-white group">
                    @if (s.thumbnail) {
                      <img [src]="s.thumbnail" [alt]="s.title | loc" class="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                      <div class="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/20"></div>
                    } @else {
                      <lucide-icon name="circle-play" [size]="36" class="opacity-80" />
                    }
                    <span class="absolute start-3 top-3 z-10 rounded-md bg-white/95 px-2.5 py-1 font-display text-[0.6875rem] font-semibold text-ink shadow-sm">{{ 'stagesShort.' + s.stage | t }}</span>
                    <span class="tag absolute end-3 top-3 z-10 bg-white/90 text-ink-muted shadow-sm">{{ 'live.status.ended' | t }}</span>
                  </div>
                  <div class="flex flex-1 flex-col p-5">
                    <p class="flex items-center gap-1.5 font-display text-xs font-semibold text-ink-soft">
                      <lucide-icon name="calendar" [size]="13" class="text-primary" />
                      {{ s.startsAt | date: 'EEE d MMM · h:mm a' : 'Africa/Cairo' : i18n.lang() }}
                    </p>
                    <h3 class="mt-2 font-display text-base font-bold leading-6 text-ink">{{ s.title | loc }}</h3>
                    <p class="mt-2 line-clamp-2 flex-1 text-sm leading-6 text-ink-body">{{ s.description | loc }}</p>
                    <div class="mt-4 border-t border-line/70 pt-3">
                      <div class="flex items-center justify-between text-xs text-ink-muted">
                        <span>{{ 'live.seats' | t: { n: s.seatsTaken, max: s.maxSeats } }}</span>
                        <span class="font-display font-bold text-ink">{{ priceLabel(s) }}</span>
                      </div>
                    </div>
                    <a [routerLink]="['/live', s.id]" class="btn btn-primary mt-4 w-full">
                      <lucide-icon name="circle-play" [size]="16" />
                      {{ 'live.viewReplay' | t }}
                    </a>
                  </div>
                </article>
              }
            </div>
          </div>
        }

        <!-- UPCOMING SCHEDULED SESSIONS -->
        @if (scheduledSessions().length > 0) {
          <div>
            <h2 class="mb-5 font-display text-lg font-bold text-ink">{{ 'live.list.upcomingSection' | t }}</h2>
            <div class="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              @for (s of scheduledSessions(); track s.id) {
                <article class="card flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lift">
                  <div class="relative flex aspect-[16/8] items-center justify-center overflow-hidden bg-gradient-to-br from-primary to-[#2B1D19] text-white group">
                    @if (s.thumbnail) {
                      <img [src]="s.thumbnail" [alt]="s.title | loc" class="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                      <div class="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/20"></div>
                    } @else {
                      <lucide-icon name="radio" [size]="36" class="opacity-80" />
                    }
                    <span class="absolute start-3 top-3 z-10 rounded-md bg-white/95 px-2.5 py-1 font-display text-[0.6875rem] font-semibold text-ink shadow-sm">{{ 'stagesShort.' + s.stage | t }}</span>
                    <span class="tag absolute end-3 top-3 z-10 bg-gold-soft text-gold-dark shadow-sm">{{ 'live.status.scheduled' | t }}</span>
                  </div>
                  <div class="flex flex-1 flex-col p-5">
                    <p class="flex items-center gap-1.5 font-display text-xs font-semibold text-ink-soft">
                      <lucide-icon name="calendar" [size]="13" class="text-primary" />
                      {{ s.startsAt | date: 'EEE d MMM · h:mm a' : 'Africa/Cairo' : i18n.lang() }}
                    </p>
                    <h3 class="mt-2 font-display text-base font-bold leading-6 text-ink">{{ s.title | loc }}</h3>
                    <p class="mt-2 line-clamp-2 flex-1 text-sm leading-6 text-ink-body">{{ s.description | loc }}</p>
                    <div class="mt-4 border-t border-line/70 pt-3">
                      <div class="flex items-center justify-between text-xs text-ink-muted">
                        <span>{{ 'live.seats' | t: { n: s.seatsTaken, max: s.maxSeats } }}</span>
                        <span class="font-display font-bold text-ink">{{ priceLabel(s) }}</span>
                      </div>
                      <div class="progress-track mt-2 h-1.5"><div class="progress-fill" [style.width.%]="(s.seatsTaken / s.maxSeats) * 100"></div></div>
                    </div>
                    <a [routerLink]="['/live', s.id]" class="btn btn-soft mt-4 w-full">
                      {{ 'live.viewSession' | t }}
                      <lucide-icon name="arrow-right" [size]="16" class="flip-rtl" />
                    </a>
                  </div>
                </article>
              }
            </div>
          </div>
        }
      </div>
    </section>
  `,
})
export class LiveListPage {
  protected readonly i18n = inject(LanguageService);
  private readonly commerce = inject(CommerceService);
  private readonly admin = inject(AdminService);
  private readonly publicSettings = inject(PublicSettingsService);

  protected readonly liveSessions = computed(() =>
    this.admin.liveClasses().filter((s) => s.status === 'live')
  );

  protected readonly endedSessions = computed(() =>
    this.admin.liveClasses().filter((s) => s.status === 'ended').sort((a, b) => b.startsAt.localeCompare(a.startsAt))
  );

  protected readonly scheduledSessions = computed(() =>
    this.admin.liveClasses().filter((s) => s.status === 'scheduled').sort((a, b) => a.startsAt.localeCompare(b.startsAt))
  );

  constructor() {
    void this.publicSettings;
  }

  protected priceLabel(s: LiveClass): string {
    if (this.commerce.owns('live', s.id)) return this.i18n.t('live.enrolled');
    if (s.access.type === 'paid') return this.i18n.t('access.price', { n: s.access.priceEgp ?? 0 });
    return this.i18n.t(s.access.type === 'free' ? 'access.free' : 'access.included');
  }
}
