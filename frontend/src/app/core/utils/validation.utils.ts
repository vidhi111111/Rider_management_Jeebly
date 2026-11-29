import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export interface CountryOption {
  code: string;
  name: string;
  nameAr: string;
  minDigits: number;
  maxDigits: number;
}

export const COUNTRY_OPTIONS: CountryOption[] = [
  { code: '+91', name: 'India (+91)', nameAr: 'الهند (+91)', minDigits: 10, maxDigits: 10 },
  { code: '+971', name: 'UAE (+971)', nameAr: 'الإمارات (+971)', minDigits: 9, maxDigits: 10 },
  { code: '+20', name: 'Egypt (+20)', nameAr: 'مصر (+20)', minDigits: 10, maxDigits: 10 },
  { code: '+1', name: 'USA (+1)', nameAr: 'الولايات المتحدة (+1)', minDigits: 10, maxDigits: 10 },
  { code: '+44', name: 'UK (+44)', nameAr: 'المملكة المتحدة (+44)', minDigits: 10, maxDigits: 10 },
  { code: '+966', name: 'Saudi Arabia (+966)', nameAr: 'السعودية (+966)', minDigits: 9, maxDigits: 10 }
];

export const PERSON_NAME_REGEX = /^[\p{L}][\p{L}\s]*$/u;

// Name fields me sirf letters (A-Z, a-z, Arabic etc.) aur single spaces allowed hain, koi digit ya special character nahi
export const LETTERS_ONLY_NAME_REGEX = /^[\p{L}]+(?:\s+[\p{L}]+)*$/u;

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

export function getCountryRule(code: string | null | undefined): CountryOption {
  const clean = (code || '+91').trim();
  return COUNTRY_OPTIONS.find(c => c.code === clean) || COUNTRY_OPTIONS[0];
}

// Standard Indian vehicle registration format (jaise UP16AB1234, DL8CAF1234, HR26DK1234, MH12DE1433)
export const INDIAN_VEHICLE_NUMBER_REGEX = /^[A-Z]{2}[0-9]{1,2}[A-Z]{1,3}[0-9]{1,4}$/;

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

// Country code ke hisaab se national mobile number check karne ke liye helper
export function validateNationalMobile(countryCode: string, mobileValue: string): { valid: boolean; error: string } {
  const rule = getCountryRule(countryCode);
  const raw = String(mobileValue ?? '').trim();
  if (!raw) {
    return { valid: false, error: 'Mobile number is required.' };
  }
  if (!/^[0-9]+$/.test(raw)) {
    return { valid: false, error: 'Mobile number must contain digits only (0-9).' };
  }
  if (raw.length > 10) {
    return { valid: false, error: 'Mobile number cannot exceed 10 national digits.' };
  }
  if (raw.length < rule.minDigits || raw.length > rule.maxDigits) {
    if (rule.minDigits === rule.maxDigits) {
      return {
        valid: false,
        error: `Mobile number for ${rule.name} must contain exactly ${rule.minDigits} national digits.`
      };
    }
    return {
      valid: false,
      error: `Mobile number for ${rule.name} must contain ${rule.minDigits} to ${rule.maxDigits} national digits.`
    };
  }
  return { valid: true, error: '' };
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
