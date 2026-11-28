import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { RiderService } from '../../core/services/rider.service';
import { LanguageService } from '../../core/services/language.service';
import {
  COUNTRY_OPTIONS,
  CountryOption,
  personNameValidator,
  countryMobileGroupValidator,
  blockNonDigitKeydown,
  sanitizeDigitsInput,
  vehicleNumberValidator,
  sanitizeVehicleNumberInput
} from '../../core/utils/validation.utils';

@Component({
  selector: 'app-rider-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './rider-form.component.html',
  styleUrls: ['./rider-form.component.css']
})
export class RiderFormComponent implements OnInit {
  riderId: number | null = null;
  isEditMode = false;
  isLoading = false;
  isSaving = false;
  showCreateConfirmation = false;
  errorMessage = '';
  successMessage = '';
  readonly countries: CountryOption[] = COUNTRY_OPTIONS;

  riderForm = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(128), personNameValidator()]],
    country_code: ['+91', Validators.required],
    mobile: ['', [
      Validators.required,
      Validators.pattern(/^[0-9]{1,10}$/)
    ]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(120)]],
    vehicle: ['Bike', Validators.required],
    vehicle_number: ['', [Validators.required, Validators.maxLength(10), vehicleNumberValidator()]],
    status: ['Active', Validators.required],
    availability: ['Available', Validators.required],
    date: [new Date().toISOString().slice(0, 10), Validators.required]
  }, {
    validators: countryMobileGroupValidator('country_code', 'mobile')
  });

  constructor(
    private fb: FormBuilder,
    private riderService: RiderService,
    private route: ActivatedRoute,
    private router: Router,
    public langService: LanguageService
  ) {}

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');

    if (id) {
      this.riderId = Number(id);
      this.isEditMode = true;
      this.loadRider();
    }

    this.riderForm.get('status')?.valueChanges.subscribe(status => {
      if (status === 'Inactive') {
        this.riderForm.patchValue({ availability: 'Unavailable' });
      } else if (status === 'Active') {
        const cur = this.riderForm.get('availability')?.value;
        if (cur === 'Unavailable') {
          this.riderForm.patchValue({ availability: 'Available' });
        }
      }
    });
  }

  loadRider(): void {
    if (!this.riderId) return;

    this.isLoading = true;
    this.errorMessage = '';

    this.riderService.getRiderById(this.riderId).subscribe({
      next: (response) => {
        const rider = response?.data?.rider
          ?? response?.data
          ?? response?.rider
          ?? response;

        if (!rider || !rider.id) {
          this.errorMessage = 'Rider data not found.';
          this.isLoading = false;
          return;
        }

        const isInactive = (rider.status || '').toLowerCase() === 'inactive';
        const statusVal = isInactive ? 'Inactive' : 'Active';
        let availVal = 'Available';
        if (isInactive) {
          availVal = 'Unavailable';
        } else if ((rider.availability || '').toLowerCase() === 'busy') {
          availVal = 'Busy';
        }

        this.riderForm.patchValue({
          name: rider.name ?? '',
          country_code: rider.country_code ?? '+91',
          mobile: rider.mobile ?? '',
          email: rider.email ?? '',
          vehicle: rider.vehicle ?? 'Bike',
          vehicle_number: rider.vehicle_number ?? '',
          status: statusVal,
          availability: availVal,
          date: rider.date ? String(rider.date).slice(0, 10) : ''
        });

        this.isLoading = false;
      },
      error: (error) => {
        this.errorMessage =
          error.error?.message || 'Unable to load rider details.';
        this.isLoading = false;
      }
    });
  }

  cancelCreate(): void {
    if (this.isSaving) return;
    this.showCreateConfirmation = false;
  }

  confirmCreate(): void {
    if (this.isSaving) return;
    this.showCreateConfirmation = false;
    this.executeSave();
  }

  saveRider(): void {
    if (this.riderForm.invalid || this.isSaving) {
      this.riderForm.markAllAsTouched();
      return;
    }

    if (!this.isEditMode) {
      this.showCreateConfirmation = true;
      return;
    }

    this.executeSave();
  }

  private executeSave(): void {
    if (this.isSaving) return;

    this.isSaving = true;
    this.errorMessage = '';
    this.successMessage = '';

    const raw = this.riderForm.getRawValue();
    const isInactive = (raw.status || '').toLowerCase() === 'inactive';
    const cleanVehicleNum = String(raw.vehicle_number || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    const payload = {
      name: String(raw.name || '').trim(),
      mobile: String(raw.mobile || '').trim(),
      email: String(raw.email || '').trim().toLowerCase(),
      vehicle: raw.vehicle,
      vehicle_number: cleanVehicleNum,
      date: raw.date,
      status: isInactive ? 'inactive' : 'active',
      availability: isInactive ? 'unavailable' : (raw.availability || '').toLowerCase()
    };

    const request = this.isEditMode && this.riderId
      ? this.riderService.updateRider(this.riderId, payload)
      : this.riderService.createRider(payload);

    request.subscribe({
      next: (response: any) => {
        if (response?.success === false) {
          this.errorMessage = response.message || 'Unable to save rider.';
          this.isSaving = false;
          return;
        }

        this.successMessage = this.isEditMode
          ? 'Rider updated successfully'
          : 'Rider created successfully';

        this.isSaving = false;
        setTimeout(() => {
          this.router.navigate(['/riders']);
        }, 2500);
      },
      error: (error: any) => {
        this.errorMessage =
          error.error?.message || 'Unable to save rider. Please try again.';
        this.isSaving = false;
      }
    });
  }

  cancel(): void {
    this.router.navigate(['/riders']);
  }

  get f() {
    return this.riderForm.controls;
  }

  onMobileKeydown(event: KeyboardEvent): void {
    blockNonDigitKeydown(event);
  }

  onMobileInput(event: Event): void {
    sanitizeDigitsInput(event, this.riderForm.get('mobile'), 10);
  }

  onVehicleNumberInput(event: Event): void {
    sanitizeVehicleNumberInput(event, this.riderForm.get('vehicle_number'), 10);
  }
}
