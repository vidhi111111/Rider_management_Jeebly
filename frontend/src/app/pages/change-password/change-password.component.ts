import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormBuilder,
  FormGroup,
  Validators,
  ReactiveFormsModule,
  AbstractControl,
  ValidationErrors
} from '@angular/forms';
import { RouterModule } from '@angular/router';
import { ProfileService } from '../../core/services/profile.service';
import { LanguageService } from '../../core/services/language.service';
import {
  blockSpaceKeydown,
  sanitizeNoSpaceInput,
  noSpacesValidator,
  scrollToFirstValidationError
} from '../../core/utils/validation.utils';

function passwordMatchValidator(
  control: AbstractControl
): ValidationErrors | null {
  const password = control.get('new_password')?.value;
  const confirmPassword = control.get('confirm_password')?.value;

  if (!password || !confirmPassword) {
    return null;
  }

  return password === confirmPassword
    ? null
    : { passwordMismatch: true };
}

@Component({
  selector: 'app-change-password',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './change-password.component.html',
  styleUrls: ['./change-password.component.css']
})
export class ChangePasswordComponent {
  passwordForm: FormGroup;

  changingPassword = false;
  successMessage = '';
  errorMessage = '';

  showCurrentPassword = false;
  showNewPassword = false;
  showConfirmPassword = false;

  isPasswordChanged = false;

  constructor(
    private fb: FormBuilder,
    private profileService: ProfileService,
    public langService: LanguageService
  ) {
    this.passwordForm = this.fb.group({
      current_password: ['', [Validators.required, Validators.maxLength(128), noSpacesValidator()]],
      new_password: ['', [
        Validators.required,
        Validators.minLength(8),
        Validators.maxLength(128),
        noSpacesValidator()
      ]],
      confirm_password: ['', [Validators.required, Validators.maxLength(128), noSpacesValidator()]]
    }, {
      validators: passwordMatchValidator
    });
  }

  onPasswordKeydown(event: KeyboardEvent): void {
    blockSpaceKeydown(event);
  }

  onPasswordInput(event: Event, controlName: string): void {
    sanitizeNoSpaceInput(event, this.passwordForm.get(controlName), 128);
  }

  changePassword(): void {
    this.successMessage = '';
    this.errorMessage = '';

    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      scrollToFirstValidationError('.password-form');
      return;
    }

    const {
      current_password,
      new_password,
      confirm_password
    } = this.passwordForm.value;

    if (current_password === new_password) {
      this.errorMessage =
        'New password must differ from your current password.';
      return;
    }

    if (new_password !== confirm_password) {
      this.errorMessage = 'New passwords do not match.';
      return;
    }

    this.changingPassword = true;

    this.profileService.changePassword({
      current_password,
      new_password
    }).subscribe({
      next: (response: any) => {
        this.successMessage =
          response?.message || 'Password changed successfully.';

        this.isPasswordChanged = true;
        setTimeout(() => {
          this.isPasswordChanged = false;
        }, 3000);

        this.passwordForm.reset();
        this.changingPassword = false;
      },
      error: (error: any) => {
        this.errorMessage =
          error?.error?.message || 'Unable to change password.';
        this.changingPassword = false;
      }
    });
  }
}
