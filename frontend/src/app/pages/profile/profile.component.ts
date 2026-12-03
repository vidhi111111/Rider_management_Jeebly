import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormBuilder,
  FormGroup,
  Validators,
  ReactiveFormsModule
} from '@angular/forms';
import { ProfileService } from '../../core/services/profile.service';
import { LanguageService } from '../../core/services/language.service';
import { ToastComponent, ToastType } from '../../shared/toast/toast.component';
import {
  COUNTRY_OPTIONS,
  CountryOption,
  getMobileMaxLength,
  personNameValidator,
  sanitizeLettersOnlyInput,
  countryMobileGroupValidator,
  blockNonDigitKeydown,
  sanitizeDigitsInput,
  scrollToFirstValidationError
} from '../../core/utils/validation.utils';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, ToastComponent],
  templateUrl: './profile.component.html',
  styleUrls: ['./profile.component.css']
})
export class ProfileComponent implements OnInit {
  profileForm!: FormGroup;

  loadingProfile = false;
  updatingProfile = false;

  successMessage = '';
  errorMessage = '';

  toastMessage = '';
  toastType: ToastType = 'success';
  showToast = false;
  private toastTimer: ReturnType<typeof setTimeout> | null = null;

  userEmail = '';
  userName = '';

  avatarPreview: string | null = null;
  isFieldsUpdated = false;
  showUpdateConfirmation = false;
  readonly countries: CountryOption[] = COUNTRY_OPTIONS;

  constructor(
    private fb: FormBuilder,
    private profileService: ProfileService,
    public langService: LanguageService
  ) {}

  ngOnInit(): void {
    this.avatarPreview = localStorage.getItem('profile_avatar') || null;

    this.profileForm = this.fb.group({
      name: ['', [
        Validators.required,
        Validators.minLength(2),
        Validators.maxLength(128),
        personNameValidator()
      ]],
      country_code: ['+91', [Validators.required]],
      mobile: ['', [
        Validators.required,
        Validators.pattern(/^[0-9]{9,10}$/)
      ]]
    }, {
      validators: countryMobileGroupValidator('country_code', 'mobile')
    });

    this.profileForm.get('country_code')?.valueChanges.subscribe(cc => {
      const maxLen = getMobileMaxLength(cc);
      const mobCtrl = this.profileForm.get('mobile');
      const cleaned = String(mobCtrl?.value || '').replace(/[^0-9]/g, '').slice(0, maxLen);
      if (mobCtrl && mobCtrl.value !== cleaned) {
        mobCtrl.setValue(cleaned);
      }
      this.profileForm.updateValueAndValidity();
    });

    this.loadProfile();
  }

  get mobileMaxLength(): number {
    return getMobileMaxLength(this.profileForm?.get('country_code')?.value);
  }

  loadProfile(): void {
    this.loadingProfile = true;
    this.clearMessages();

    this.profileService.getProfile().subscribe({
      next: (response: any) => {
        const user = response?.user ?? response?.data ?? response;

        const savedCc = user?.country_code || localStorage.getItem('profile_country_code') || '+91';
        this.profileForm.patchValue({
          name: user?.name || '',
          country_code: savedCc,
          mobile: user?.mobile || ''
        });

        this.userName = user?.name || '';
        this.userEmail = user?.email || '';

        const dbAvatar = user?.profile_image || user?.avatar || null;
        if (dbAvatar) {
          this.avatarPreview = dbAvatar;
          localStorage.setItem('profile_avatar', dbAvatar);
        } else {
          this.avatarPreview = localStorage.getItem('profile_avatar') || null;
        }

        this.updateStoredUser({
          name: this.userName,
          email: this.userEmail,
          mobile: user?.mobile || '',
          profile_image: this.avatarPreview,
          avatar: this.avatarPreview
        });

        this.loadingProfile = false;
      },
      error: (error) => {
        this.errorMessage =
          error?.error?.message || 'Unable to load profile.';
        this.loadingProfile = false;
      }
    });
  }

  onAvatarSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];

      if (!file.type.startsWith('image/')) {
        this.errorMessage = 'Please select a valid image file.';
        return;
      }

      if (file.size > 5 * 1024 * 1024) {
        this.errorMessage = 'Image size should be less than 5MB.';
        return;
      }

      // Show immediate local preview
      const reader = new FileReader();
      reader.onload = () => {
        this.avatarPreview = reader.result as string;
      };
      reader.readAsDataURL(file);

      // Persist to backend server / database
      this.profileService.uploadAvatar(file).subscribe({
        next: (res: any) => {
          const user = res?.data || res?.user || res;
          const photoUrl = user?.profile_image || user?.avatar || this.avatarPreview;
          if (photoUrl) {
            this.avatarPreview = photoUrl;
            localStorage.setItem('profile_avatar', photoUrl);
            this.updateStoredUser({ profile_image: photoUrl, avatar: photoUrl });
          }
          this.clearMessages();
          this.successMessage = 'Profile photo uploaded and saved successfully.';
          this.triggerFieldHighlight();
        },
        error: (err) => {
          this.errorMessage = err?.error?.message || 'Unable to upload profile photo.';
        }
      });
    }
  }

  removeAvatar(): void {
    this.profileService.removeAvatar().subscribe({
      next: () => {
        this.avatarPreview = null;
        localStorage.removeItem('profile_avatar');
        this.updateStoredUser({ profile_image: null, avatar: null });
        this.clearMessages();
        this.successMessage = 'Profile photo removed successfully.';
      },
      error: (err) => {
        this.errorMessage = err?.error?.message || 'Unable to remove profile photo.';
      }
    });
  }

  triggerFieldHighlight(): void {
    this.isFieldsUpdated = true;
    setTimeout(() => {
      this.isFieldsUpdated = false;
    }, 3000);
  }

  updateProfile(): void {
    this.clearMessages();

    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      scrollToFirstValidationError('.profile-form-section');
      return;
    }

    this.showUpdateConfirmation = true;
  }

  cancelUpdateProfile(): void {
    if (this.updatingProfile) return;
    this.showUpdateConfirmation = false;
  }

  confirmUpdateProfile(): void {
    if (this.updatingProfile) return;
    this.showUpdateConfirmation = false;
    this.executeUpdateProfile();
  }

  private executeUpdateProfile(): void {
    this.updatingProfile = true;

    const selectedCc = String(this.profileForm.value.country_code || '+91').trim();
    try {
      localStorage.setItem('profile_country_code', selectedCc);
    } catch {
      // ignore
    }

    const payload = {
      name: String(this.profileForm.value.name || '').trim(),
      mobile: String(this.profileForm.value.mobile || '').trim()
    };

    this.profileService.updateProfile(payload).subscribe({
      next: (response: any) => {
        const responseUser =
          response?.user ?? response?.data ?? response;

        const updatedName = responseUser?.name || payload.name;
        const updatedCountryCode = responseUser?.country_code || selectedCc;
        const updatedMobile =
          responseUser?.mobile || payload.mobile;

        this.userName = updatedName;
        this.userEmail = responseUser?.email || this.userEmail;

        this.profileForm.patchValue({
          name: updatedName,
          country_code: updatedCountryCode,
          mobile: updatedMobile
        });

        if (responseUser?.profile_image) {
          this.avatarPreview = responseUser.profile_image;
          localStorage.setItem('profile_avatar', responseUser.profile_image);
        }

        this.updateStoredUser({
          ...responseUser,
          name: updatedName,
          email: this.userEmail,
          mobile: updatedMobile,
          profile_image: this.avatarPreview,
          avatar: this.avatarPreview
        });

        this.triggerFieldHighlight();
        const msg = response?.message || 'Profile updated successfully.';
        this.successMessage = '';
        this.showNotification(msg, 'success', 3000);

        this.updatingProfile = false;
      },
      error: (error) => {
        this.errorMessage =
          error?.error?.message || 'Unable to update profile.';
        this.showNotification(this.errorMessage, 'error', 3000);
        this.updatingProfile = false;
      }
    });
  }

  private updateStoredUser(updatedFields: any): void {
    try {
      const storageKeys = ['current_user', 'user'];

      for (const key of storageKeys) {
        const storedValue = localStorage.getItem(key);

        if (!storedValue) {
          continue;
        }

        const storedUser = JSON.parse(storedValue);

        if (
          storedUser &&
          typeof storedUser === 'object' &&
          !Array.isArray(storedUser)
        ) {
          localStorage.setItem(
            key,
            JSON.stringify({
              ...storedUser,
              ...updatedFields
            })
          );
        }
      }
    } catch (error) {
      console.error('Unable to update stored user information.', error);
    }
  }

  getInitial(): string {
    return (this.userName || 'U').charAt(0).toUpperCase();
  }

  clearMessages(): void {
    this.successMessage = '';
    this.errorMessage = '';
  }

  showNotification(message: string, type: ToastType = 'success', durationMs = 3000): void {
    if (this.toastTimer) {
      clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
    this.toastMessage = this.langService.t(message);
    this.toastType = type;
    this.showToast = true;
    this.toastTimer = setTimeout(() => {
      this.dismissToast();
    }, durationMs);
  }

  dismissToast(): void {
    this.showToast = false;
    this.toastMessage = '';
    if (this.toastTimer) {
      clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
  }

  onNameInput(event: Event): void {
    sanitizeLettersOnlyInput(event, this.profileForm.get('name'), 128);
  }

  onMobileKeydown(event: KeyboardEvent): void {
    blockNonDigitKeydown(event);
  }

  onMobileInput(event: Event): void {
    sanitizeDigitsInput(event, this.profileForm.get('mobile'), this.mobileMaxLength);
  }
}
