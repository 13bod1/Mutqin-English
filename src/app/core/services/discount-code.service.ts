import { Injectable, signal } from '@angular/core';

export type DiscountType = 'percent' | 'fixed';

export interface DiscountCode {
  id: string;
  code: string;
  type: DiscountType;
  value: number;
  active: boolean;
  usedCount: number;
  maxUses?: number;
  minPriceEgp?: number;
  expiresAt?: string; // YYYY-MM-DD
  description?: string;
  createdAt: string;
}

export interface DiscountValidationResult {
  valid: boolean;
  codeObj?: DiscountCode;
  discountEgp: number;
  finalPriceEgp: number;
  errorEn?: string;
  errorAr?: string;
}

const STORAGE_KEY = 'mutqin_discount_codes';

const DEFAULT_CODES: DiscountCode[] = [
  {
    id: 'dc-adel20',
    code: 'ADEL20',
    type: 'percent',
    value: 20,
    active: true,
    usedCount: 14,
    maxUses: 200,
    description: '20% off any lecture or live session',
    createdAt: '2026-10-01T09:00:00Z',
  },
  {
    id: 'dc-welcome50',
    code: 'WELCOME50',
    type: 'fixed',
    value: 50,
    active: true,
    usedCount: 9,
    maxUses: 100,
    minPriceEgp: 100,
    description: '50 EGP welcome discount (min 100 EGP)',
    createdAt: '2026-10-15T09:00:00Z',
  },
  {
    id: 'dc-thanawya25',
    code: 'THANAWYA25',
    type: 'percent',
    value: 25,
    active: true,
    usedCount: 6,
    maxUses: 50,
    description: '25% Thanawya Amma revision offer',
    createdAt: '2026-11-01T09:00:00Z',
  },
];

function loadCodes(): DiscountCode[] {
  if (typeof localStorage === 'undefined') return DEFAULT_CODES;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CODES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length ? parsed : DEFAULT_CODES;
  } catch {
    return DEFAULT_CODES;
  }
}

@Injectable({ providedIn: 'root' })
export class DiscountCodeService {
  readonly codes = signal<DiscountCode[]>(loadCodes());

  validateCode(rawCode: string, originalPriceEgp: number): DiscountValidationResult {
    const normalized = rawCode.trim().toUpperCase();
    if (!normalized) {
      return {
        valid: false,
        discountEgp: 0,
        finalPriceEgp: originalPriceEgp,
        errorEn: 'Enter a discount code first.',
        errorAr: 'أدخل كود الخصم أولًا.',
      };
    }

    const found = this.codes().find((c) => c.code.toUpperCase() === normalized);
    if (!found) {
      return {
        valid: false,
        discountEgp: 0,
        finalPriceEgp: originalPriceEgp,
        errorEn: 'Invalid discount code.',
        errorAr: 'كود الخصم غير صحيح.',
      };
    }

    if (!found.active) {
      return {
        valid: false,
        discountEgp: 0,
        finalPriceEgp: originalPriceEgp,
        errorEn: 'This discount code is currently paused.',
        errorAr: 'هذا الكود متوقف حاليًا.',
      };
    }

    if (found.expiresAt) {
      const exp = new Date(`${found.expiresAt}T23:59:59`);
      if (exp.getTime() < Date.now()) {
        return {
          valid: false,
          discountEgp: 0,
          finalPriceEgp: originalPriceEgp,
          errorEn: 'This discount code has expired.',
          errorAr: 'انتهت صلاحية هذا الكود.',
        };
      }
    }

    if (found.maxUses && found.usedCount >= found.maxUses) {
      return {
        valid: false,
        discountEgp: 0,
        finalPriceEgp: originalPriceEgp,
        errorEn: 'This discount code has reached its usage limit.',
        errorAr: 'تم استنفاد الحد الأقصى لاستخدام هذا الكود.',
      };
    }

    if (found.minPriceEgp && originalPriceEgp < found.minPriceEgp) {
      return {
        valid: false,
        discountEgp: 0,
        finalPriceEgp: originalPriceEgp,
        errorEn: `Minimum order is ${found.minPriceEgp} EGP for this code.`,
        errorAr: `الحد الأدنى للطلب هو ${found.minPriceEgp} ج.م لهذا الكود.`,
      };
    }

    const rawDiscount =
      found.type === 'percent'
        ? Math.round((originalPriceEgp * found.value) / 100)
        : found.value;
    const discountEgp = Math.min(originalPriceEgp, Math.max(0, rawDiscount));
    const finalPriceEgp = Math.max(0, originalPriceEgp - discountEgp);

    return {
      valid: true,
      codeObj: found,
      discountEgp,
      finalPriceEgp,
    };
  }

  addCode(input: {
    code: string;
    type: DiscountType;
    value: number;
    maxUses?: number;
    minPriceEgp?: number;
    expiresAt?: string;
    description?: string;
  }): DiscountCode | null {
    const clean = input.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!clean || input.value <= 0) return null;
    if (this.codes().some((c) => c.code.toUpperCase() === clean)) return null;

    const item: DiscountCode = {
      id: `dc-${Date.now()}`,
      code: clean,
      type: input.type,
      value: input.type === 'percent' ? Math.min(100, input.value) : input.value,
      active: true,
      usedCount: 0,
      maxUses: input.maxUses || undefined,
      minPriceEgp: input.minPriceEgp || undefined,
      expiresAt: input.expiresAt || undefined,
      description: input.description?.trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    const next = [item, ...this.codes()];
    this.codes.set(next);
    this.persist(next);
    return item;
  }

  toggleActive(id: string): void {
    const next = this.codes().map((c) => (c.id === id ? { ...c, active: !c.active } : c));
    this.codes.set(next);
    this.persist(next);
  }

  deleteCode(id: string): void {
    const next = this.codes().filter((c) => c.id !== id);
    this.codes.set(next);
    this.persist(next);
  }

  recordUse(code: string): void {
    const normalized = code.trim().toUpperCase();
    if (!normalized) return;
    const next = this.codes().map((c) =>
      c.code.toUpperCase() === normalized ? { ...c, usedCount: c.usedCount + 1 } : c
    );
    this.codes.set(next);
    this.persist(next);
  }

  private persist(list: DiscountCode[]): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch {}
  }
}
