import { TestBed } from '@angular/core/testing';
import { LanguageService } from './language.service';

describe('LanguageService.pick() white-box path coverage', () => {
  let service: LanguageService;

  beforeEach(() => {
    localStorage.removeItem('mutqin.lang');
    TestBed.configureTestingModule({});
    service = TestBed.inject(LanguageService);
  });

  afterEach(() => {
    localStorage.removeItem('mutqin.lang');
  });

  it('WB-PICK-01: follows the null/undefined input path and returns an empty string', () => {
    expect(service.pick(null)).toBe('');
    expect(service.pick(undefined)).toBe('');
  });

  it('WB-PICK-02: follows the active-language path when the translation exists', () => {
    service.setLang('ar');

    expect(service.pick({ en: 'Hello', ar: 'مرحبا' })).toBe('مرحبا');
  });

  it('WB-PICK-03: follows the English fallback path when the active translation is empty', () => {
    service.setLang('ar');

    expect(service.pick({ en: 'Hello', ar: '' })).toBe('Hello');
  });
});
