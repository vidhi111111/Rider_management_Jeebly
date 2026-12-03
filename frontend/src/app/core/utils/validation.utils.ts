import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export interface CountryOption {
  code: string;
  name: string;
  nameAr: string;
  minDigits: number;
  maxDigits: number;
}

// Sirf India (+91) aur United Arab Emirates (+971) allowed hain
export const COUNTRY_OPTIONS: CountryOption[] = [
  { code: '+91', name: 'India (+91)', nameAr: 'الهند (+91)', minDigits: 10, maxDigits: 10 },
  { code: '+971', name: 'United Arab Emirates (+971)', nameAr: 'الإمارات العربية المتحدة (+971)', minDigits: 9, maxDigits: 9 }
];

export const PERSON_NAME_REGEX = /^[\p{L}][\p{L}\s]*$/u;
export const LETTERS_ONLY_NAME_REGEX = /^[\p{L}]+(?:\s+[\p{L}]+)*$/u;

// Strict email format: min 5, max 120, no spaces, no '=', no '--', no '..'
export const STRICT_EMAIL_REGEX = /^[A-Za-z0-9](?:[A-Za-z0-9._+-]*[A-Za-z0-9])?@[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?\.[A-Za-z]{2,}$/;

// India (+91): 10 digits starting with 6-9; UAE (+971): exactly 9 digits, must not start with 0
export const INDIA_MOBILE_REGEX = /^[6-9][0-9]{9}$/;
export const UAE_MOBILE_REGEX = /^[1-9][0-9]{8}$/;

export const MAX_ORDER_AMOUNT = 99999999999;

// Standard Indian vehicle registration format (jaise UP16AB1234, DL8CAF1234, HR26DK1234, MH12DE1433)
export const INDIAN_VEHICLE_NUMBER_REGEX = /^[A-Z]{2}[0-9]{1,2}[A-Z]{1,3}[0-9]{1,4}$/;

export function getCountryRule(code: string | null | undefined): CountryOption {
  const clean = (code || '+91').trim();
  return COUNTRY_OPTIONS.find(c => c.code === clean) || COUNTRY_OPTIONS[0];
}

export function getMobileMaxLength(countryCode: string | null | undefined): number {
  return getCountryRule(countryCode).maxDigits;
}

// Typing/paste ke time digits aur special characters turant remove kar deta hai
export function sanitizeLettersOnlyInput(
  event: Event,
  control?: AbstractControl | null,
  maxLen = 128
): string {
  const input = event.target as HTMLInputElement;
  const cleaned = (input.value || '')
    .replace(/[^\p{L}\s]/gu, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/^\s+/, '')
    .slice(0, maxLen);
  if (input.value !== cleaned) {
    input.value = cleaned;
  }
  if (control && control.value !== cleaned) {
    control.setValue(cleaned, { emitEvent: true });
  }
  return cleaned;
}

export function personNameValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const val = String(control.value ?? '').trim();
    if (!val) {
      return null;
    }
    if (val.length < 2) {
      return { minlength: { requiredLength: 2, actualLength: val.length } };
    }
    if (val.length > 128) {
      return { maxlength: { requiredLength: 128, actualLength: val.length } };
    }
    if (!PERSON_NAME_REGEX.test(val)) {
      return { invalidNameChars: true };
    }
    return null;
  };
}

// Global strict email validator (no spaces, no '=', no '--', no '..', 5-120 chars)
export function validateStrictEmail(emailValue: string): { valid: boolean; error: string } {
  const raw = String(emailValue ?? '');
  if (!raw.trim()) {
    return { valid: false, error: 'Email is required.' };
  }
  if (/\s/.test(raw)) {
    return { valid: false, error: 'Email address must not contain spaces.' };
  }
  if (raw.includes('=')) {
    return { valid: false, error: 'Email address cannot contain equal signs (=).' };
  }
  if (raw.includes('--')) {
    return { valid: false, error: 'Email address cannot contain consecutive hyphens (--).' };
  }
  if (raw.includes('..')) {
    return { valid: false, error: 'Email address cannot contain consecutive dots (..).' };
  }
  if (raw.length < 5 || raw.length > 120) {
    return { valid: false, error: 'Email must be between 5 and 120 characters.' };
  }
  if (!STRICT_EMAIL_REGEX.test(raw)) {
    return { valid: false, error: 'Please enter a valid email address.' };
  }
  return { valid: true, error: '' };
}

export function strictEmailValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const raw = String(control.value ?? '');
    if (!raw.trim()) {
      return null;
    }
    const res = validateStrictEmail(raw);
    return res.valid ? null : { email: true, strictEmail: res.error };
  };
}

export function blockInvalidEmailKeydown(event: KeyboardEvent): void {
  const allowedKeys = [
    'Backspace', 'Delete', 'Tab', 'Escape', 'Enter',
    'Home', 'End', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'
  ];
  if (allowedKeys.includes(event.key) || event.ctrlKey || event.metaKey) {
    return;
  }
  if (event.key === ' ' || event.key === '=' || !/^[A-Za-z0-9@._+\-]$/.test(event.key)) {
    event.preventDefault();
    return;
  }
  const input = event.target as HTMLInputElement | null;
  if (input) {
    const val = input.value || '';
    const pos = input.selectionStart ?? val.length;
    const prevChar = pos > 0 ? val[pos - 1] : '';
    if ((event.key === '-' && prevChar === '-') || (event.key === '.' && prevChar === '.')) {
      event.preventDefault();
    }
  }
}

export function sanitizeEmailInput(event: Event, control?: AbstractControl | null, maxLen = 120): string {
  const input = event.target as HTMLInputElement;
  const cleaned = (input.value || '')
    .replace(/\s+/g, '')
    .replace(/[^A-Za-z0-9@._+\-]/g, '')
    .replace(/--+/g, '-')
    .replace(/\.\.+/g, '.')
    .slice(0, maxLen);
  if (input.value !== cleaned) {
    input.value = cleaned;
  }
  if (control && control.value !== cleaned) {
    control.setValue(cleaned, { emitEvent: true });
  }
  return cleaned;
}

// Password fields me spaces type ya paste nahi hone dena
export function blockSpaceKeydown(event: KeyboardEvent): void {
  if (event.key === ' ' || event.code === 'Space') {
    event.preventDefault();
  }
}

export function sanitizeNoSpaceInput(event: Event, control?: AbstractControl | null, maxLen = 128): string {
  const input = event.target as HTMLInputElement;
  const cleaned = (input.value || '').replace(/\s+/g, '').slice(0, maxLen);
  if (input.value !== cleaned) {
    input.value = cleaned;
  }
  if (control && control.value !== cleaned) {
    control.setValue(cleaned, { emitEvent: true });
  }
  return cleaned;
}

export function noSpacesValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const val = String(control.value ?? '');
    if (!val) {
      return null;
    }
    return /\s/.test(val) ? { space: true } : null;
  };
}

// India (+91) aur UAE (+971) ke strict rules ke hisaab se national mobile number validate karta hai
export function validateNationalMobile(countryCode: string, mobileValue: string): { valid: boolean; error: string } {
  const rule = getCountryRule(countryCode);
  const raw = String(mobileValue ?? '').trim();
  if (!raw) {
    return { valid: false, error: 'Mobile number is required.' };
  }
  if (!/^[0-9]+$/.test(raw)) {
    return { valid: false, error: 'Mobile number must contain digits only (0-9).' };
  }

  if (rule.code === '+91') {
    if (raw.length !== 10) {
      return { valid: false, error: 'Indian mobile number must be exactly 10 digits.' };
    }
    if (!INDIA_MOBILE_REGEX.test(raw)) {
      return { valid: false, error: 'Indian mobile number must start with 6, 7, 8, or 9 (10 digits).' };
    }
    return { valid: true, error: '' };
  }

  if (rule.code === '+971') {
    if (raw.length !== 9) {
      return { valid: false, error: 'UAE mobile number must be exactly 9 digits (excluding +971).' };
    }
    if (!UAE_MOBILE_REGEX.test(raw)) {
      return { valid: false, error: 'UAE mobile number must be 9 digits and cannot start with 0.' };
    }
    return { valid: true, error: '' };
  }

  return { valid: false, error: 'Only India (+91) and United Arab Emirates (+971) are supported.' };
}

export function countryMobileGroupValidator(countryControlName = 'country_code', mobileControlName = 'mobile'): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const ccCtrl = group.get(countryControlName);
    const mobCtrl = group.get(mobileControlName);
    if (!mobCtrl) {
      return null;
    }
    const raw = String(mobCtrl.value ?? '').trim();
    if (!raw) {
      const currentErrors = { ...(mobCtrl.errors || {}) };
      if (currentErrors['countryMobile']) {
        delete currentErrors['countryMobile'];
        mobCtrl.setErrors(Object.keys(currentErrors).length ? currentErrors : null);
      }
      return null;
    }
    const cc = String(ccCtrl?.value || '+91');
    const result = validateNationalMobile(cc, raw);
    const currentErrors = { ...(mobCtrl.errors || {}) };

    if (!result.valid) {
      currentErrors['countryMobile'] = result.error;
      mobCtrl.setErrors(currentErrors);
      return { countryMobile: result.error };
    } else {
      delete currentErrors['countryMobile'];
      mobCtrl.setErrors(Object.keys(currentErrors).length ? currentErrors : null);
      return null;
    }
  };
}

export function blockNonDigitKeydown(event: KeyboardEvent): void {
  const allowedKeys = [
    'Backspace', 'Delete', 'Tab', 'Escape', 'Enter',
    'Home', 'End', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'
  ];
  if (
    allowedKeys.includes(event.key) ||
    event.ctrlKey ||
    event.metaKey
  ) {
    return;
  }
  if (!/^[0-9]$/.test(event.key)) {
    event.preventDefault();
  }
}

export function sanitizeDigitsInput(
  event: Event,
  control?: AbstractControl | null,
  maxLen = 10
): string {
  const input = event.target as HTMLInputElement;
  const cleaned = (input.value || '').replace(/[^0-9]/g, '').slice(0, maxLen);
  if (input.value !== cleaned) {
    input.value = cleaned;
  }
  if (control && control.value !== cleaned) {
    control.setValue(cleaned, { emitEvent: true });
  }
  return cleaned;
}

// Vehicle number ko Indian registration format (max 10 chars, bina space/special char ke) me validate karta hai
export function vehicleNumberValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const val = String(control.value ?? '').trim().toUpperCase();
    if (!val) {
      return null;
    }
    if (val.length > 10 || !INDIAN_VEHICLE_NUMBER_REGEX.test(val)) {
      return { invalidVehicleNumber: true };
    }
    return null;
  };
}

// Input type karte waqt lowercase ko auto-uppercase me convert aur spaces/special chars remove karne ke liye
export function sanitizeVehicleNumberInput(
  event: Event,
  control?: AbstractControl | null,
  maxLen = 10
): string {
  const input = event.target as HTMLInputElement;
  const cleaned = (input.value || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, maxLen);
  if (input.value !== cleaned) {
    input.value = cleaned;
  }
  if (control && control.value !== cleaned) {
    control.setValue(cleaned, { emitEvent: true });
  }
  return cleaned;
}

// Validation fail hone par smoothly first invalid field ya error message par scroll karta hai
export function scrollToFirstValidationError(containerSelector?: string): void {
  if (typeof document === 'undefined') return;
  setTimeout(() => {
    const root: ParentNode = containerSelector
      ? document.querySelector(containerSelector) || document
      : document;

    const selectors = [
      'input.invalid',
      'select.invalid',
      'input.is-invalid',
      'select.is-invalid',
      '.has-error input',
      'input.ng-invalid.ng-touched',
      'select.ng-invalid.ng-touched',
      '.field-error',
      '.field-error-msg',
      '.input-error-msg',
      '.text-danger',
      '.alert-danger',
      '.alert-error'
    ];

    for (const sel of selectors) {
      const el = root.querySelector(sel) as HTMLElement | null;
      if (el && el.offsetParent !== null) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        if (typeof (el as HTMLInputElement).focus === 'function' && (el.tagName === 'INPUT' || el.tagName === 'SELECT')) {
          (el as HTMLInputElement).focus({ preventScroll: true });
        }
        break;
      }
    }
  }, 60);
}
