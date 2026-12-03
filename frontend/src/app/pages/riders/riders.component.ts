import { CommonModule } from '@angular/common';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged, finalize, takeUntil, timeout } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { RiderService } from '../../core/services/rider.service';
import { LanguageService } from '../../core/services/language.service';
import { ToastComponent, ToastType } from '../../shared/toast/toast.component';
import {
  COUNTRY_OPTIONS,
  CountryOption,
  getMobileMaxLength,
  personNameValidator,
  sanitizeLettersOnlyInput,
  strictEmailValidator,
  blockInvalidEmailKeydown,
  sanitizeEmailInput,
  countryMobileGroupValidator,
  blockNonDigitKeydown,
  sanitizeDigitsInput,
  vehicleNumberValidator,
  sanitizeVehicleNumberInput,
  scrollToFirstValidationError
} from '../../core/utils/validation.utils';

type RiderStatus = 'active' | 'inactive';
type RiderAvailability = 'available' | 'busy' | 'unavailable';

interface Rider {
  id: number;
  name: string;
  country_code?: string;
  mobile: string;
  email: string;
  vehicle: string;
  vehicle_number?: string;
  status: RiderStatus | string;
  availability: RiderAvailability | string;
  date: string;
  profile_image: string | null;
}

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  errors?: Record<string, string>;
}

interface RidersData {
  riders: Rider[];
  page: number;
  pageSize: number;
  totalPages: number;
  totalRecords: number;
}

@Component({
  selector: 'app-riders',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, ToastComponent],
  templateUrl: './riders.component.html',
  styleUrls: ['./riders.component.css']
})
export class RidersComponent implements OnInit, OnDestroy {
  riders: Rider[] = [];
  isLoading = false;
  isSaving = false;
  isDeleting = false;

  errorMessage = '';
  successMessage = '';
  formError = '';

  // Toast notification state
  toastMessage = '';
  toastType: ToastType = 'success';
  showToast = false;
  private toastTimer: ReturnType<typeof setTimeout> | null = null;

  currentPage = 1;
  pageSize = 10;
  totalPages = 0;
  totalRecords = 0;

  search = '';
  selectedStatus = '';
  selectedAvailability = '';
  dateFrom = '';
  dateTo = '';
  dateRangeError = '';
  sortBy = 'id';
  sortOrder: 'asc' | 'desc' = 'asc';
  filtersExpanded = true;

  openActionMenuId: number | null = null;
  showRiderModal = false;
  showViewModal = false;
  showDeleteDialog = false;
  showCreateConfirmation = false;
  showUpdateConfirmation = false;

  editingRiderId: number | null = null;
  isEditingBusyRider = false;
  selectedRider: Rider | null = null;
  deletingRider: Rider | null = null;
  togglingRiderIds = new Set<number>();

  selectedImageFile: File | null = null;
  imagePreviewUrl: string | null = null;
  currentImageUrl: string | null = null;
  photoRemoved = false;

  riderForm: FormGroup;

  readonly statuses: { value: RiderStatus; label: string }[] = [
    { value: 'active', label: 'Active' },
    { value: 'inactive', label: 'Inactive' }
  ];

  readonly vehicles = ['Bike', 'Scooter', 'Car', 'Van'];
  readonly countries: CountryOption[] = COUNTRY_OPTIONS;

  readonly availabilityOptions: { value: RiderAvailability; label: string }[] = [
    { value: 'available', label: 'Available' },
    { value: 'busy', label: 'Busy' },
    { value: 'unavailable', label: 'Unavailable' }
  ];

  private readonly apiUrl = `${environment.apiUrl}/riders`;
  private readonly destroy$ = new Subject<void>();
  private readonly searchInput$ = new Subject<string>();
  private requestId = 0;

  constructor(
    private readonly http: HttpClient,
    private readonly fb: FormBuilder,
    private readonly riderService: RiderService,
    public readonly langService: LanguageService
  ) {
    this.riderForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(128), personNameValidator()]],
      country_code: ['+91', [Validators.required]],
      mobile: ['', [Validators.required, Validators.pattern(/^[0-9]{9,10}$/)]],
      email: ['', [Validators.required, strictEmailValidator()]],
      vehicle: ['Bike', Validators.required],
      vehicle_number: ['', [Validators.required, Validators.maxLength(10), vehicleNumberValidator()]],
      status: ['active', Validators.required],
      availability: ['available', Validators.required],
      date: [this.today(), Validators.required]
    }, {
      validators: countryMobileGroupValidator('country_code', 'mobile')
    });

    this.riderForm.get('country_code')?.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(cc => {
      const maxLen = getMobileMaxLength(cc);
      const mobCtrl = this.riderForm.get('mobile');
      const cleaned = String(mobCtrl?.value || '').replace(/[^0-9]/g, '').slice(0, maxLen);
      if (mobCtrl && mobCtrl.value !== cleaned) {
        mobCtrl.setValue(cleaned);
      }
      this.riderForm.updateValueAndValidity();
    });

    this.riderForm.get('status')?.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(status => {
      if (this.isEditingBusyRider) {
        return;
      }
      if (status === 'inactive') {
        this.riderForm.patchValue({ availability: 'unavailable' });
      } else if (status === 'active') {
        const cur = this.riderForm.get('availability')?.value;
        if (cur === 'unavailable') {
          this.riderForm.patchValue({ availability: 'available' });
        }
      }
    });
  }

  get mobileMaxLength(): number {
    return getMobileMaxLength(this.riderForm?.get('country_code')?.value);
  }

  isRiderBusy(rider: Rider | null | undefined): boolean {
    if (!rider) return false;
    return this.normalizeAvailability(rider.availability, rider.status) === 'busy';
  }

  ngOnInit(): void {
    this.searchInput$
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        takeUntil(this.destroy$)
      )
      .subscribe(value => {
        this.search = value.trim();
        this.currentPage = 1;
        this.loadRiders();
      });

    this.loadRiders();
  }

  ngOnDestroy(): void {
    this.requestId++;
    this.resetImageSelection();

    if (this.toastTimer) {
      clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }

    this.destroy$.next();
    this.destroy$.complete();
    this.searchInput$.complete();
  }

  showNotification(message: string, type: ToastType, durationMs = 2500): void {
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
    this.successMessage = '';

    if (this.toastTimer) {
      clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
  }

  private today(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }

  private unwrap<T>(response: any): T {
    if (response?.data?.data !== undefined) {
      return response.data.data as T;
    }

    if (response?.data !== undefined) {
      return response.data as T;
    }

    return response as T;
  }

  get f() {
    return this.riderForm.controls;
  }

  get pageNumbers(): number[] {
    return Array.from({ length: this.totalPages }, (_, index) => index + 1);
  }

  get firstRecord(): number {
    return this.totalRecords === 0 ? 0 : (this.currentPage - 1) * this.pageSize + 1;
  }

  get lastRecord(): number {
    return Math.min(this.currentPage * this.pageSize, this.totalRecords);
  }

  onSearch(value: string): void {
    this.searchInput$.next(value);
  }

  onStatusChange(value: string): void {
    this.selectedStatus = value;
    this.currentPage = 1;
    this.loadRiders();
  }

  onAvailabilityChange(value: string): void {
    this.selectedAvailability = value;
    this.currentPage = 1;
    this.loadRiders();
  }

  onSortChange(value: string): void {
    this.sortBy = value;
    this.currentPage = 1;
    this.loadRiders();
  }

  onDateFromChange(value: string): void {
    this.dateFrom = value;
    this.validateAndFilterDates();
  }

  onDateToChange(value: string): void {
    this.dateTo = value;
    this.validateAndFilterDates();
  }

  private validateAndFilterDates(): void {
    if (!this.dateFrom && !this.dateTo) {
      this.dateRangeError = '';
      this.currentPage = 1;
      this.loadRiders();
      return;
    }
    if (!this.dateFrom || !this.dateTo) {
      this.dateRangeError = '';
      return;
    }
    if (this.dateFrom > this.dateTo) {
      this.dateRangeError = 'Created From date cannot be later than Created To date.';
      return;
    }
    this.dateRangeError = '';
    this.currentPage = 1;
    this.loadRiders();
  }

  onSortOrderChange(value: string): void {
    this.sortOrder = value === 'desc' ? 'desc' : 'asc';
    this.currentPage = 1;
    this.loadRiders();
  }

  toggleSortOrder(): void {
    this.sortOrder = this.sortOrder === 'asc' ? 'desc' : 'asc';
    this.currentPage = 1;
    this.loadRiders();
  }

  clearFilters(): void {
    this.search = '';
    this.selectedStatus = '';
    this.selectedAvailability = '';
    this.dateFrom = '';
    this.dateTo = '';
    this.dateRangeError = '';
    this.sortBy = 'id';
    this.sortOrder = 'asc';
    this.currentPage = 1;
    this.loadRiders();
  }

  changePageSize(value: string): void {
    this.pageSize = Number(value) || 10;
    this.currentPage = 1;
    this.loadRiders();
  }

  goToPage(page: number): void {
    const maxPages = Math.max(this.totalPages, 1);
    if (page < 1 || page > maxPages || page === this.currentPage || this.isLoading) {
      return;
    }

    this.currentPage = page;
    this.loadRiders();
  }

  firstPage(): void {
    this.goToPage(1);
  }

  previousPage(): void {
    this.goToPage(this.currentPage - 1);
  }

  nextPage(): void {
    this.goToPage(this.currentPage + 1);
  }

  lastPage(): void {
    this.goToPage(Math.max(this.totalPages, 1));
  }

  loadRiders(): void {
    const request = ++this.requestId;
    this.isLoading = true;
    this.errorMessage = '';

    let params = new HttpParams()
      .set('page', String(this.currentPage))
      .set('pageSize', String(this.pageSize))
      .set('sortBy', this.sortBy)
      .set('sortOrder', this.sortOrder);

    if (this.search) {
      params = params.set('search', this.search);
    }

    if (this.selectedStatus) {
      params = params.set('status', this.selectedStatus);
    }

    if (this.selectedAvailability) {
      params = params.set('availability', this.selectedAvailability);
    }

    if (this.dateFrom) {
      params = params.set('date_from', this.dateFrom);
    }

    if (this.dateTo) {
      params = params.set('date_to', this.dateTo);
    }

    this.http.get<ApiResponse<RidersData>>(this.apiUrl, { params })
      .pipe(
        timeout(15000),
        takeUntil(this.destroy$),
        finalize(() => {
          if (request === this.requestId) {
            this.isLoading = false;
          }
        })
      )
      .subscribe({
        next: response => {
          if (request !== this.requestId) {
            return;
          }

          const data = this.unwrap<RidersData>(response);

          if (!data || !Array.isArray(data.riders)) {
            this.riders = [];
            this.totalRecords = 0;
            this.totalPages = 0;
            this.errorMessage = 'Unexpected response from the riders API.';
            this.showNotification(this.errorMessage, 'error');
            return;
          }

          this.riders = data.riders.map(r => ({
            ...r,
            vehicle_number: r.vehicle_number || this.getStoredVehicleNumber(r.id)
          }));
          this.totalRecords = Number(data.totalRecords) || 0;
          this.totalPages = Number(data.totalPages) || 0;
          this.currentPage = Number(data.page) || 1;
          this.pageSize = Number(data.pageSize) || this.pageSize;
        },
        error: error => {
          if (request !== this.requestId) {
            return;
          }

          this.errorMessage = error.name === 'TimeoutError'
            ? 'The riders request timed out. Check whether Flask is responding.'
            : error.error?.message || 'Unable to load riders. Check your login and backend.';

          this.showNotification(this.errorMessage, 'error');
        }
      });
  }

  toggleActionMenu(riderId: number): void {
    this.openActionMenuId = this.openActionMenuId === riderId ? null : riderId;
  }

  closeActionMenu(): void {
    this.openActionMenuId = null;
  }

  private getStoredVehicleNumber(riderId: number): string {
    try {
      return localStorage.getItem(`rider_vnum_${riderId}`) || '';
    } catch {
      return '';
    }
  }

  private setStoredVehicleNumber(riderId: number, vehicleNum: string): void {
    try {
      if (vehicleNum) {
        localStorage.setItem(`rider_vnum_${riderId}`, vehicleNum);
      }
    } catch {
      // ignore storage errors
    }
  }

  openAddRider(): void {
    this.closeActionMenu();
    this.dismissToast();
    this.resetImageSelection();
    this.editingRiderId = null;
    this.isEditingBusyRider = false;
    this.showCreateConfirmation = false;
    this.showUpdateConfirmation = false;
    this.formError = '';

    this.riderForm.get('status')?.enable({ emitEvent: false });
    this.riderForm.reset({
      name: '',
      country_code: '+91',
      mobile: '',
      email: '',
      vehicle: 'Bike',
      vehicle_number: '',
      status: 'active',
      availability: 'available',
      date: this.today()
    });

    this.showRiderModal = true;
  }

  openEditRider(rider: Rider): void {
    this.closeActionMenu();
    this.dismissToast();
    this.resetImageSelection();
    this.editingRiderId = rider.id;
    this.showCreateConfirmation = false;
    this.showUpdateConfirmation = false;
    this.currentImageUrl = rider.profile_image || null;
    this.formError = '';

    const normStatus = this.normalizeStatus(rider.status);
    const normAvail = normStatus === 'inactive' ? 'unavailable' : this.normalizeAvailability(rider.availability, normStatus);
    this.isEditingBusyRider = normAvail === 'busy';
    const initialVNum = rider.vehicle_number || this.getStoredVehicleNumber(rider.id);
    const initialCc = rider.country_code === '+971' ? '+971' : '+91';

    this.riderForm.reset({
      name: rider.name || '',
      country_code: initialCc,
      mobile: rider.mobile || '',
      email: rider.email || '',
      vehicle: rider.vehicle || 'Bike',
      vehicle_number: initialVNum,
      status: this.isEditingBusyRider ? 'active' : normStatus,
      availability: normAvail,
      date: rider.date || this.today()
    });

    if (this.isEditingBusyRider) {
      this.riderForm.get('status')?.disable({ emitEvent: false });
    } else {
      this.riderForm.get('status')?.enable({ emitEvent: false });
    }

    this.showRiderModal = true;
    this.isLoading = true;

    this.http.get<ApiResponse<Rider>>(`${this.apiUrl}/${rider.id}`)
      .pipe(
        timeout(15000),
        takeUntil(this.destroy$),
        finalize(() => this.isLoading = false)
      )
      .subscribe({
        next: response => {
          const details = this.unwrap<Rider>(response);

          if (!details || details.id == null) {
            this.formError = 'Unable to refresh rider details.';
            this.showNotification(this.formError, 'error');
            return;
          }

          this.currentImageUrl = details.profile_image || null;

          const dStatus = this.normalizeStatus(details.status);
          const dAvail = dStatus === 'inactive' ? 'unavailable' : this.normalizeAvailability(details.availability, dStatus);
          this.isEditingBusyRider = dAvail === 'busy';
          const detailedVNum = details.vehicle_number || this.getStoredVehicleNumber(details.id) || initialVNum;
          const detailedCc = details.country_code === '+971' ? '+971' : '+91';

          this.riderForm.patchValue({
            name: details.name || '',
            country_code: detailedCc,
            mobile: details.mobile || '',
            email: details.email || '',
            vehicle: details.vehicle || 'Bike',
            vehicle_number: detailedVNum,
            status: this.isEditingBusyRider ? 'active' : dStatus,
            availability: dAvail,
            date: details.date || this.today()
          });

          if (this.isEditingBusyRider) {
            this.riderForm.get('status')?.disable({ emitEvent: false });
          } else {
            this.riderForm.get('status')?.enable({ emitEvent: false });
          }
        },
        error: error => {
          this.formError = error.error?.message || 'Could not refresh rider details.';
          this.showNotification(this.formError, 'error');
        }
      });
  }

  openRiderView(rider: Rider): void {
    this.closeActionMenu();
    this.viewRider(rider);
  }

  openRiderEdit(rider: Rider): void {
    this.openEditRider(rider);
  }

  closeRiderModal(): void {
    if (this.isSaving) {
      return;
    }

    this.showRiderModal = false;
    this.showCreateConfirmation = false;
    this.editingRiderId = null;
    this.formError = '';
    this.resetImageSelection();
    this.riderForm.markAsPristine();
    this.riderForm.markAsUntouched();
  }

  onImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    this.formError = '';

    if (!file) {
      return;
    }

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];

    if (!allowedTypes.includes(file.type)) {
      this.formError = 'Only JPG, PNG and WEBP images are allowed.';
      this.showNotification(this.formError, 'error');
      input.value = '';
      return;
    }

    if (file.size === 0 || file.size > 5 * 1024 * 1024) {
      this.formError = 'Image must not be empty or exceed 5 MB.';
      this.showNotification(this.formError, 'error');
      input.value = '';
      return;
    }

    this.selectedImageFile = file;
    this.imagePreviewUrl = null;
    this.photoRemoved = false;

    const reader = new FileReader();

    reader.onload = () => {
      if (typeof reader.result === 'string') {
        this.imagePreviewUrl = reader.result;
      } else {
        this.formError = 'Unable to preview this image.';
        this.showNotification(this.formError, 'error');
      }
    };

    reader.onerror = () => {
      this.imagePreviewUrl = null;
      this.formError = 'Unable to read this image. Please select another file.';
      this.showNotification(this.formError, 'error');
    };

    reader.readAsDataURL(file);
  }

  removePhoto(): void {
    this.selectedImageFile = null;
    this.imagePreviewUrl = null;
    this.currentImageUrl = null;
    this.photoRemoved = true;

    const fileInput = document.getElementById('riderProfileImage') as HTMLInputElement;
    if (fileInput) {
      fileInput.value = '';
    }
  }

  private resetImageSelection(): void {
    this.selectedImageFile = null;
    this.imagePreviewUrl = null;
    this.currentImageUrl = null;
    this.photoRemoved = false;

    const fileInput = document.getElementById('riderProfileImage') as HTMLInputElement;
    if (fileInput) {
      fileInput.value = '';
    }
  }

  cancelCreateRider(): void {
    if (this.isSaving) {
      return;
    }
    this.showCreateConfirmation = false;
  }

  confirmCreateRider(): void {
    if (this.isSaving) {
      return;
    }
    this.showCreateConfirmation = false;
    this.executeSaveRider();
  }

  cancelUpdateRider(): void {
    if (this.isSaving) {
      return;
    }
    this.showUpdateConfirmation = false;
  }

  confirmUpdateRider(): void {
    if (this.isSaving) {
      return;
    }
    this.showUpdateConfirmation = false;
    this.executeSaveRider();
  }

  saveRider(): void {
    this.riderForm.markAllAsTouched();
    this.formError = '';

    if (this.riderForm.invalid) {
      this.formError = 'Please correct the highlighted fields.';
      this.showNotification(this.formError, 'warning');
      scrollToFirstValidationError('.rider-drawer');
      return;
    }

    if (this.isSaving) {
      return;
    }

    if (this.editingRiderId === null) {
      this.showCreateConfirmation = true;
      return;
    }

    // Update record karne se pehle Yes/No confirmation modal dikhate hain
    this.showUpdateConfirmation = true;
  }

  executeSaveRider(): void {
    if (this.isSaving) {
      return;
    }

    const isCreating = this.editingRiderId === null;
    const value = this.riderForm.getRawValue();
    const status = this.normalizeStatus(value.status);
    const availability = status === 'inactive' ? 'unavailable' : this.normalizeAvailability(value.availability, status);

    const cleanVehicleNumber = String(value.vehicle_number || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    const buildFormData = (includeExtraFields: boolean) => {
      const fd = new FormData();
      fd.append('name', String(value.name).trim());
      fd.append('mobile', String(value.mobile).trim());
      fd.append('email', String(value.email).trim().toLowerCase());
      fd.append('vehicle', String(value.vehicle));
      if (includeExtraFields && cleanVehicleNumber) {
        fd.append('vehicle_number', cleanVehicleNumber);
      }
      fd.append('status', status);
      fd.append('availability', availability);
      fd.append('date', String(value.date));

      if (this.selectedImageFile) {
        fd.append('profile_image', this.selectedImageFile, this.selectedImageFile.name);
      } else if (this.photoRemoved && !isCreating) {
        fd.append('remove_photo', 'true');
      }
      return fd;
    };

    this.isSaving = true;

    const sendReq = (includeExtra: boolean) => {
      const fd = buildFormData(includeExtra);
      return !isCreating
        ? this.http.put<ApiResponse<Rider>>(`${this.apiUrl}/${this.editingRiderId}`, fd)
        : this.http.post<ApiResponse<Rider>>(this.apiUrl, fd);
    };

    const handleSuccess = (response: ApiResponse<Rider>) => {
      if (response?.success === false) {
        this.formError = response.message || 'Unable to save rider.';
        this.showNotification(this.formError, 'error');
        return;
      }

      const savedRider = this.unwrap<Rider>(response);
      const targetId = savedRider?.id ?? this.editingRiderId;
      if (targetId != null && cleanVehicleNumber) {
        this.setStoredVehicleNumber(Number(targetId), cleanVehicleNumber);
      }
      if (savedRider) {
        savedRider.country_code = savedRider.country_code || String(value.country_code || '+91').trim();
        savedRider.vehicle_number = savedRider.vehicle_number || cleanVehicleNumber;
      }
      this.showRiderModal = false;
      const editedId = this.editingRiderId;
      this.editingRiderId = null;
      this.resetImageSelection();

      const successMsg = isCreating
        ? 'Rider created successfully'
        : 'Rider updated successfully';

      this.showNotification(successMsg, 'success', 2500);
      if (!isCreating && editedId !== null && savedRider && savedRider.id) {
        const idx = this.riders.findIndex(r => r.id === editedId);
        if (idx !== -1) {
          this.riders[idx] = { ...this.riders[idx], ...savedRider, vehicle_number: savedRider.vehicle_number || cleanVehicleNumber };
        } else {
          this.loadRiders();
        }
      } else {
        this.currentPage = 1;
        this.loadRiders();
      }
    };

    sendReq(true)
      .pipe(
        timeout(15000),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: response => {
          this.isSaving = false;
          handleSuccess(response);
        },
        error: error => {
          const errors = error.error?.errors as Record<string, string> | undefined;
          // Agar purana deployed server extra field accept na kare toh bina vehicle_number retry karke local store kar lete hain
          if (errors && errors['vehicle_number'] && errors['vehicle_number'].toLowerCase().includes('unknown')) {
            sendReq(false)
              .pipe(
                timeout(15000),
                takeUntil(this.destroy$),
                finalize(() => { this.isSaving = false; })
              )
              .subscribe({
                next: res => handleSuccess(res),
                error: err2 => {
                  this.formError = err2.error?.message || 'Unable to save rider.';
                  this.showNotification(this.formError, 'error');
                }
              });
            return;
          }

          this.isSaving = false;
          if (errors && Object.keys(errors).length) {
            this.formError = Object.entries(errors)
              .map(([field, message]) => `${field}: ${message}`)
              .join(' ');
          } else if (error.name === 'TimeoutError') {
            this.formError = 'The request timed out. Check Flask and try again.';
          } else {
            this.formError = error.error?.message || 'Unable to save rider. Check the API response.';
          }

          this.showNotification(this.formError, 'error');
        }
      });
  }

  viewRider(rider: Rider): void {
    this.selectedRider = { ...rider };
    this.showViewModal = true;
  }

  closeViewModal(): void {
    this.showViewModal = false;
    this.selectedRider = null;
  }

  requestDeleteRider(rider: Rider): void {
    this.closeActionMenu();
    if (this.isRiderBusy(rider)) {
      this.showNotification('Busy riders cannot be deleted while they have an active assigned order.', 'warning', 3500);
      return;
    }
    this.deletingRider = rider;
    this.showDeleteDialog = true;
    this.errorMessage = '';
  }

  cancelDeleteRider(): void {
    if (this.isDeleting) {
      return;
    }

    this.showDeleteDialog = false;
    this.deletingRider = null;
  }

  confirmDeleteRider(): void {
    if (!this.deletingRider || this.isDeleting) {
      return;
    }

    const riderId = this.deletingRider.id;
    this.isDeleting = true;
    this.errorMessage = '';
    this.successMessage = '';

    this.http.delete<ApiResponse<{ id: number }>>(`${this.apiUrl}/${riderId}`)
      .pipe(
        timeout(15000),
        takeUntil(this.destroy$),
        finalize(() => this.isDeleting = false)
      )
      .subscribe({
        next: response => {
          this.showDeleteDialog = false;
          this.deletingRider = null;
          const msg = response?.message || 'Rider deleted successfully.';
          this.showNotification(msg, 'success', 2500);

          if (this.riders.length === 1 && this.currentPage > 1) {
            this.currentPage--;
          }

          if (this.selectedRider?.id === riderId) {
            this.closeViewModal();
          }

          this.loadRiders();
        },
        error: error => {
          this.errorMessage = error.error?.message || 'Unable to delete rider.';
          this.showNotification(this.errorMessage, 'error');
        }
      });
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (!this.isSaving && !this.isDeleting) {
      if (this.showCreateConfirmation) {
        this.cancelCreateRider();
        return;
      }
      this.closeRiderModal();
      this.closeViewModal();
      this.closeActionMenu();
      this.cancelDeleteRider();
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;

    if (!target.closest('.rider-action-menu')) {
      this.closeActionMenu();
    }
  }

  // Rider status Active/Inactive toggle switch ka handler
  toggleRiderStatus(rider: Rider): void {
    if (!rider || this.togglingRiderIds.has(rider.id)) {
      return;
    }

    const prevStatus = rider.status;
    const prevAvail = rider.availability;
    const isCurrentlyActive = this.normalizeStatus(prevStatus) === 'active';

    if (isCurrentlyActive && this.normalizeAvailability(prevAvail, prevStatus) === 'busy') {
      this.showNotification('Busy riders cannot be deactivated while they have active assigned orders.', 'warning', 3500);
      return;
    }

    const nextStatus: RiderStatus = isCurrentlyActive ? 'inactive' : 'active';
    const nextAvail: RiderAvailability = nextStatus === 'inactive' ? 'unavailable' : 'available';

    rider.status = nextStatus;
    rider.availability = nextAvail;
    this.togglingRiderIds.add(rider.id);

    const vNum = String(rider.vehicle_number || this.getStoredVehicleNumber(rider.id) || '').trim().toUpperCase();
    const buildToggleFormData = (includeVehicleNum: boolean) => {
      const formData = new FormData();
      formData.append('name', String(rider.name || '').trim());
      formData.append('mobile', String(rider.mobile || '').trim());
      formData.append('email', String(rider.email || '').trim().toLowerCase());
      formData.append('vehicle', String(rider.vehicle || 'Bike'));
      if (includeVehicleNum && vNum) {
        formData.append('vehicle_number', vNum);
      }
      formData.append('status', nextStatus);
      formData.append('availability', nextAvail);
      formData.append('date', rider.date ? String(rider.date).slice(0, 10) : this.today());
      return formData;
    };

    this.http.put<ApiResponse<Rider>>(`${this.apiUrl}/${rider.id}`, buildToggleFormData(true))
      .pipe(
        timeout(15000),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: response => {
          this.togglingRiderIds.delete(rider.id);
          const updated = this.unwrap<Rider>(response);
          if (updated && updated.id) {
            rider.status = updated.status;
            rider.availability = updated.availability;
          }
          if (this.selectedRider?.id === rider.id) {
            this.selectedRider = { ...rider };
          }
          this.showNotification(
            `Rider ${rider.name} is now ${nextStatus === 'active' ? 'Active' : 'Inactive'}.`,
            'success',
            2000
          );
        },
        error: err => {
          const errors = err?.error?.errors as Record<string, string> | undefined;
          if (errors && errors['vehicle_number']) {
            this.http.put<ApiResponse<Rider>>(`${this.apiUrl}/${rider.id}`, buildToggleFormData(false))
              .pipe(
                timeout(15000),
                takeUntil(this.destroy$),
                finalize(() => this.togglingRiderIds.delete(rider.id))
              )
              .subscribe({
                next: res => {
                  const updated = this.unwrap<Rider>(res);
                  if (updated && updated.id) {
                    rider.status = updated.status;
                    rider.availability = updated.availability;
                  }
                  this.showNotification(
                    `Rider ${rider.name} is now ${nextStatus === 'active' ? 'Active' : 'Inactive'}.`,
                    'success',
                    2000
                  );
                },
                error: err2 => {
                  rider.status = prevStatus;
                  rider.availability = prevAvail;
                  this.showNotification(err2?.error?.message || 'Unable to update rider status.', 'error', 3000);
                }
              });
            return;
          }
          this.togglingRiderIds.delete(rider.id);
          rider.status = prevStatus;
          rider.availability = prevAvail;
          const errMsg = err?.error?.message || 'Unable to update rider status.';
          this.showNotification(errMsg, 'error', 3000);
        }
      });
  }

  normalizeStatus(status: string | null | undefined): RiderStatus {
    return (status || '').toLowerCase() === 'inactive' ? 'inactive' : 'active';
  }

  normalizeAvailability(availability: string | null | undefined, status?: string): RiderAvailability {
    if ((status || '').toLowerCase() === 'inactive') {
      return 'unavailable';
    }
    const value = (availability || '').toLowerCase();

    if (value === 'busy') {
      return 'busy';
    }
    if (value === 'unavailable') {
      return 'unavailable';
    }

    return 'available';
  }

  availabilityLabel(availability: string | null | undefined, status?: string): string {
    const val = this.normalizeAvailability(availability, status);
    if (val === 'unavailable') return 'Unavailable';
    if (val === 'busy') return 'Busy';
    return 'Available';
  }

  statusLabel(status: string): string {
    return this.normalizeStatus(status) === 'active' ? 'Active' : 'Inactive';
  }

  statusClass(status: string): string {
    return `status-${this.normalizeStatus(status)}`;
  }

  availabilityClass(availability: string | null | undefined, status?: string): string {
    return `availability-${this.normalizeAvailability(availability, status)}`;
  }

  riderInitial(name: string): string {
    return (name || 'R').trim().charAt(0).toUpperCase();
  }

  onNameInput(event: Event): void {
    sanitizeLettersOnlyInput(event, this.riderForm.get('name'), 128);
  }

  onEmailKeydown(event: KeyboardEvent): void {
    blockInvalidEmailKeydown(event);
  }

  onEmailInput(event: Event): void {
    sanitizeEmailInput(event, this.riderForm.get('email'), 120);
  }

  onMobileKeydown(event: KeyboardEvent): void {
    blockNonDigitKeydown(event);
  }

  onMobileInput(event: Event): void {
    sanitizeDigitsInput(event, this.riderForm.get('mobile'), this.mobileMaxLength);
  }

  onVehicleNumberInput(event: Event): void {
    sanitizeVehicleNumberInput(event, this.riderForm.get('vehicle_number'), 10);
  }
}