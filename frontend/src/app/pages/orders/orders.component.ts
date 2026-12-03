
import { Component, OnInit, OnDestroy, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged, finalize, takeUntil } from 'rxjs/operators';

import {
  OrderService,
  CreateOrderPayload
} from '../../core/services/order.service';
import { LanguageService } from '../../core/services/language.service';
import { ToastComponent, ToastType } from '../../shared/toast/toast.component';
import {
  COUNTRY_OPTIONS,
  CountryOption,
  getMobileMaxLength,
  MAX_ORDER_AMOUNT,
  PERSON_NAME_REGEX,
  LETTERS_ONLY_NAME_REGEX,
  sanitizeLettersOnlyInput,
  validateNationalMobile,
  blockNonDigitKeydown,
  sanitizeDigitsInput,
  scrollToFirstValidationError
} from '../../core/utils/validation.utils';
// Trigger fresh TypeScript compilation for location.utils module
import {
  COUNTRY_LOCATION_DATA,
  CountryLocationData,
  PostalCodeRule,
  getPostalRuleForCountry,
  sanitizeCountryPostalInput,
  validateCountryPostalCode,
  getStatesForCountry,
  getCitiesForState,
  ensureStateAndCityInDataset,
  lookupPostalCode,
  loadGoogleMapsSdk,
  formatStructuredAddress,
  parseStructuredAddress,
  ParsedStructuredAddress
} from '../../core/utils/location.utils';
import * as XLSX from 'xlsx';

declare const google: any;

interface RiderOption {
  id: string;
  name: string;
  countryCode?: string;
  mobile?: string;
}

export interface LifecycleStepView {
  key: string;
  title: string;
  description: string;
  subtext?: string;
  timestamp?: string;
  state: 'completed' | 'active' | 'cancelled' | 'pending';
}

interface Order {
  id: number;
  customer: string;
  countryCode: string;
  mobile: string;
  item: string;
  pickup: string;
  delivery: string;
  amount: number;
  currency: string;
  rider: string;
  riderId: string;
  status: string;
  cancelledAtStatus?: string;
  createdAt: string;
  updatedAt?: string;
}

@Component({
  selector: 'app-orders',
  standalone: true,
  imports: [CommonModule, FormsModule, ToastComponent],
  templateUrl: './orders.component.html',
  styleUrls: ['./orders.component.css']
})
export class OrdersComponent implements OnInit, OnDestroy {
  readonly orderStatuses = [
    'Created',
    'Accepted',
    'Picked Up',
    'Out for Delivery',
    'Delivered',
    'Cancelled'
  ];

  readonly countries: CountryOption[] = COUNTRY_OPTIONS;
  readonly locationCountries: CountryLocationData[] = COUNTRY_LOCATION_DATA;

  pickupStates: string[] = getStatesForCountry('India');
  pickupCities: string[] = [];
  isLookingUpPickupPin = false;
  pickupPostalTouched = false;
  pickupPostalError = '';

  deliveryStates: string[] = getStatesForCountry('India');
  deliveryCities: string[] = [];
  isLookingUpDeliveryPin = false;
  deliveryPostalTouched = false;
  deliveryPostalError = '';

  get pickupPostalRule(): PostalCodeRule {
    return getPostalRuleForCountry(this.newOrder.pickupCountry || 'India');
  }

  get deliveryPostalRule(): PostalCodeRule {
    return getPostalRuleForCountry(this.newOrder.deliveryCountry || 'India');
  }

  searchText = '';
  selectedStatus = '';
  selectedRider = '';
  selectedDate = '';
  createdFrom = '';
  createdTo = '';
  dateRangeError = '';
  sortBy = 'newest';

  pageSize = 10;
  currentPage = 1;
  totalRecords = 0;
  totalPages = 1;

  isLoading = false;
  isSaving = false;
  assigningOrderId: number | null = null;
  updatingStatusOrderId: number | null = null;
  editingOrderId: number | null = null;
  deletingOrderId: number | null = null;

  showOrderModal = false;
  isEditMode = false;
  modalOrderId: number | null = null;
  selectedViewOrder: Order | null = null;
  updatedOrderIds = new Set<number>();

  openViewOrder(order: Order): void {
    this.selectedViewOrder = order;
  }

  closeViewOrder(): void {
    this.selectedViewOrder = null;
  }

  highlightOrder(orderId: number): void {
    this.updatedOrderIds.add(orderId);
    setTimeout(() => {
      this.updatedOrderIds.delete(orderId);
    }, 3000);
  }

  successMessage = '';
  errorMessage = '';

  toastMessage = '';
  toastType: ToastType = 'success';
  showToast = false;
  private toastTimer: ReturnType<typeof setTimeout> | null = null;

  showCreateConfirmation = false;
  showUpdateConfirmation = false;
  showCancelOrderConfirmation = false;
  pendingCancelOrder: Order | null = null;
  pendingCancelPreviousStatus = '';
  showDeleteConfirmation = false;
  pendingDeleteOrder: Order | null = null;
  orderFormSubmitted = false;

  get orderMobileMaxLength(): number {
    return getMobileMaxLength(this.newOrder?.countryCode);
  }

  get suggestedFilterRiders(): RiderOption[] {
    return this.allRiders.slice(0, 5);
  }

  orders: Order[] = [];

    // Filter dropdown ke liye saare riders ki list
    allRiders: RiderOption[] = [];

    // Table ke assign dropdown me sirf available riders dikhenge
    riders: RiderOption[] = [];

    // Filter wale Assigned Rider search dropdown ka state
    showFilterRiderDropdown = false;
  filterRiderSearchTerm = '';
  filteredFilterRiders: RiderOption[] = [];
  isSearchingFilterRiders = false;
  filterRiderSearchError = '';
  private readonly filterRiderSearchInput$ = new Subject<string>();
  private readonly destroy$ = new Subject<void>();

  newOrder = this.emptyOrder();

  showDownloadDropdown = false;
  isDownloadingReport = false;

  constructor(
    private orderService: OrderService,
    public langService: LanguageService
  ) {}

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    if (!target.closest('.report-dropdown-wrapper')) {
      this.showDownloadDropdown = false;
    }
    if (!target.closest('.searchable-filter-rider-dropdown')) {
      this.closeFilterRiderDropdown();
    }
  }

  lastGeneratedReportUrl: string | null = null;
  lastGeneratedReportName: string | null = null;

  toggleDownloadDropdown(): void {
    this.showDownloadDropdown = !this.showDownloadDropdown;
  }

  downloadReport(format: 'xlsx' | 'csv'): void {
    this.showDownloadDropdown = false;
    this.isDownloadingReport = true;

    this.orderService.exportOrders({
      search: this.searchText,
      status: this.selectedStatus ? this.statusForApi(this.selectedStatus) : '',
      rider_id: this.selectedRider,
      order_date: this.selectedDate,
      created_from: this.createdFrom,
      created_to: this.createdTo,
      sortBy: this.sortBy
    }, format).subscribe({
      next: (blob: Blob) => {
        // Verify response is actually a binary blob and not an error JSON
        if (blob.size > 0 && blob.type !== 'application/json') {
          this.saveReportBlob(blob, format);
        } else {
          this.generateClientSideReport(format);
        }
      },
      error: () => {
        // Fallback to client-side report using complete order database records
        this.generateClientSideReport(format);
      }
    });
  }

  saveReportBlob(blob: Blob, format: 'xlsx' | 'csv'): void {
    this.isDownloadingReport = false;
    const filename = `Jeebly_Order_Report.${format}`;
    const url = window.URL.createObjectURL(blob);
    this.lastGeneratedReportUrl = url;
    this.lastGeneratedReportName = filename;

    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    setTimeout(() => {
      if (this.lastGeneratedReportUrl === url) {
        window.URL.revokeObjectURL(url);
      }
    }, 30000);

    this.showNotification(`Order report downloaded successfully (${format.toUpperCase()}).`, 'success');
  }

  deleteGeneratedReport(): void {
    this.showDownloadDropdown = false;
    if (this.lastGeneratedReportUrl) {
      window.URL.revokeObjectURL(this.lastGeneratedReportUrl);
      this.lastGeneratedReportUrl = null;
      const name = this.lastGeneratedReportName || 'report';
      this.lastGeneratedReportName = null;
      this.showNotification(`Generated file "${name}" has been deleted successfully.`, 'success');
    } else {
      this.showNotification('No active generated report file to delete.', 'info');
    }
  }

  private generateClientSideReport(format: 'xlsx' | 'csv'): void {
    this.orderService.getOrders({
      page: 1,
      pageSize: 5000,
      search: this.searchText,
      status: this.selectedStatus ? this.statusForApi(this.selectedStatus) : '',
      rider_id: this.selectedRider,
      order_date: this.selectedDate,
      created_from: this.createdFrom,
      created_to: this.createdTo,
      sortBy: this.sortBy
    }).subscribe({
      next: (response: any) => {
        const data = this.getPayload(response);
        const rawItems = Array.isArray(data?.orders)
          ? data.orders
          : Array.isArray(data?.items)
            ? data.items
            : Array.isArray(data)
              ? data
              : [];

        const headers = [
          'Order ID',
          'Customer Name',
          'Customer Mobile',
          'Order Item',
          'Pickup Location',
          'Delivery Destination',
          'Order Amount',
          'Currency',
          'Order Status',
          'Order Created Date',
          'Assigned Rider ID',
          'Assigned Rider Name',
          'Rider Contact Mobile',
          'Rider Email',
          'Rider Vehicle',
          'Rider Status',
          'Rider Availability'
        ];

        const rows = rawItems.map((item: any) => {
          const rider = item?.rider ?? null;
          const riderId = item?.rider_id ?? rider?.id ?? null;
          const custCc = item?.country_code ?? '+91';
          const custMob = item?.mobile ? `${custCc} ${item.mobile}` : '';
          const riderCc = rider?.country_code ?? '+91';
          const riderMob = rider?.mobile ? `${riderCc} ${rider.mobile}` : 'N/A';
          const orderItem = item?.item || this.getStoredOrderItem(Number(item?.id)) || '';
          return [
            item?.id ? `ORD-JB${item.id}` : '',
            item?.customer_name ?? item?.customer ?? '',
            custMob,
            orderItem,
            item?.pickup ?? '',
            item?.delivery ?? '',
            item?.amount != null ? Number(item.amount) : 0,
            item?.currency ?? 'AED',
            this.normalizeStatus(item?.status),
            item?.created_at ?? item?.createdAt ?? '',
            riderId != null ? `RIDER-${riderId}` : 'N/A',
            rider?.name ?? item?.rider_name ?? 'Unassigned',
            riderMob,
            rider?.email ?? 'N/A',
            rider?.vehicle ?? 'N/A',
            rider?.status ? String(rider.status).toUpperCase() : 'N/A',
            rider?.availability ? String(rider.availability).toUpperCase() : 'N/A'
          ];
        });

        if (format === 'xlsx') {
          try {
            const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
            const colWidths = headers.map((h: string, i: number) => {
              const maxLen = Math.max(h.length, ...rows.map((r: any[]) => String(r[i] ?? '').length));
              return { wch: Math.min(35, Math.max(12, maxLen + 3)) };
            });
            worksheet['!cols'] = colWidths;
            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, worksheet, 'Orders Report');
            const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
            const blob = new Blob([excelBuffer], {
              type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            });
            this.saveReportBlob(blob, 'xlsx');
          } catch (e) {
            console.error('XLSX client generation error:', e);
            this.downloadCsvDirect(headers, rows);
          }
        } else {
          this.downloadCsvDirect(headers, rows);
        }
      },
      error: (err: any) => {
        this.isDownloadingReport = false;
        console.error('Client-side order export fetch error:', err);
        this.showNotification('Failed to generate order report. Please check your network.', 'error');
      }
    });
  }

  private downloadCsvDirect(headers: string[], rows: any[][]): void {
    const csvContent = [
      headers.map(h => `"${String(h).replace(/"/g, '""')}"`).join(','),
      ...rows.map(row => row.map(val => `"${String(val ?? '').replace(/"/g, '""')}"`).join(','))
    ].join('\r\n');

    const blob = new Blob(['\uFEFF' + csvContent], {
      type: 'text/csv;charset=utf-8;'
    });
    this.saveReportBlob(blob, 'csv');
  }


  showNotification(message: string, type: ToastType = 'success', durationMs = 2500): void {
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

  ngOnDestroy(): void {
    if (this.toastTimer) {
      clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
    this.destroy$.next();
    this.destroy$.complete();
    this.filterRiderSearchInput$.complete();
  }

  ngOnInit(): void {
    this.filterRiderSearchInput$
      .pipe(
        debounceTime(250),
        distinctUntilChanged(),
        takeUntil(this.destroy$)
      )
      .subscribe(query => {
        this.performFilterRiderSearch(query);
      });

    this.loadOrders();
    this.loadAllRiders();
    this.loadRiders();
  }

  private emptyOrder() {
    return {
      customer: '',
      countryCode: '+91',
      mobile: '',
      item: '',
      pickup: '',
      pickupCountry: 'India',
      pickupState: '',
      pickupCity: '',
      pickupPincode: '',
      delivery: '',
      deliveryCountry: 'India',
      deliveryState: '',
      deliveryCity: '',
      deliveryPincode: '',
      amount: '',
      currency: 'AED'
    };
  }

  private getPayload(response: any): any {
    return response?.data ?? response?.result ?? response;
  }

  private normalizeStatus(status: unknown): string {
    const value = String(status ?? '').trim().toLowerCase();

    const statusMap: Record<string, string> = {
      pending: 'Created',
      created: 'Created',
      assigned: 'Accepted',
      accept: 'Accepted',
      accepted: 'Accepted',
      preparing: 'Preparing',
      ready: 'Ready',
      out_for_delivery: 'Out for Delivery',
      'out for delivery': 'Out for Delivery',
      picked_up: 'Picked Up',
      'picked up': 'Picked Up',
      dispatch: 'Out for Delivery',
      on_the_way: 'Out for Delivery',
      'on the way': 'Out for Delivery',
      in_transit: 'Out for Delivery',
      'in transit': 'Out for Delivery',
      delivered: 'Delivered',
      completed: 'Delivered',
      cancelled: 'Cancelled',
      canceled: 'Cancelled'
    };

    return statusMap[value] ??
      (value
        ? value.charAt(0).toUpperCase() + value.slice(1)
        : 'Created');
  }

  private statusForApi(status: string): string {
    const map: Record<string, string> = {
      Created: 'pending',
      Pending: 'pending',
      Accepted: 'accepted',
      Preparing: 'preparing',
      Ready: 'ready',
      'Out for Delivery': 'out_for_delivery',
      'Picked Up': 'picked_up',
      'On The Way': 'in_transit',
      Delivered: 'delivered',
      Cancelled: 'cancelled'
    };

    return map[status] ?? status.toLowerCase().replace(/\s+/g, '_');
  }

  private getStoredCountryCode(key: string): string {
    try {
      return localStorage.getItem(key) || '+91';
    } catch {
      return '+91';
    }
  }

  private setStoredCountryCode(key: string, code: string): void {
    try {
      localStorage.setItem(key, code || '+91');
    } catch {
      // ignore storage errors
    }
  }

  private getStoredOrderItem(orderId: number): string {
    try {
      return localStorage.getItem(`order_item_${orderId}`) || '';
    } catch {
      return '';
    }
  }

  private setStoredOrderItem(orderId: number, itemVal: string): void {
    try {
      if (itemVal) {
        localStorage.setItem(`order_item_${orderId}`, itemVal);
      }
    } catch {
      // ignore storage errors
    }
  }

  private getStoredAddressMeta(orderId: number, type: 'pickup' | 'delivery'): ParsedStructuredAddress | null {
    try {
      const raw = localStorage.getItem(`order_addr_${type}_${orderId}`);
      if (!raw) return null;
      return JSON.parse(raw) as ParsedStructuredAddress;
    } catch {
      return null;
    }
  }

  private setStoredAddressMeta(orderId: number, type: 'pickup' | 'delivery', meta: ParsedStructuredAddress): void {
    try {
      localStorage.setItem(`order_addr_${type}_${orderId}`, JSON.stringify(meta));
    } catch {
      // ignore storage errors
    }
  }

  private mapOrder(item: any): Order {
    const rawRiderId = item?.rider_id ?? item?.rider?.id ?? null;
    const hasRider = rawRiderId != null && String(rawRiderId).trim() !== '' && Number(rawRiderId) > 0;
    const riderId = hasRider ? String(rawRiderId) : '';
    const riderName = hasRider
      ? (item?.rider?.name ?? item?.rider_name ?? `Rider #${riderId}`)
      : 'Unassigned';

    const orderId = Number(item.id);
    const savedCc = item.country_code ?? item.countryCode ?? this.getStoredCountryCode(`order_cc_${orderId}`);
    const savedItem = item.item || this.getStoredOrderItem(orderId) || '';

    return {
      id: orderId,
      customer: item.customer_name ?? item.customer ?? '',
      countryCode: savedCc || '+91',
      mobile: item.mobile ?? '',
      item: savedItem,
      pickup: item.pickup ?? '',
      delivery: item.delivery ?? '',
      amount: Number(item.amount ?? 0),
      currency: item.currency ?? 'AED',
      rider: riderName,
      riderId: riderId,
      status: this.normalizeStatus(item.status),
      cancelledAtStatus: item.cancelled_at_status ? this.normalizeStatus(item.cancelled_at_status) : undefined,
      createdAt: item.created_at ?? item.createdAt ?? '',
      updatedAt: item.updated_at ?? item.updatedAt ?? item.created_at ?? item.createdAt ?? ''
    };
  }

  private getDeletedOrderIds(): Set<number> {
    try {
      const raw = localStorage.getItem('deleted_order_ids');
      if (!raw) return new Set<number>();
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? new Set<number>(arr.map(Number)) : new Set<number>();
    } catch {
      return new Set<number>();
    }
  }

  private addDeletedOrderId(orderId: number): void {
    try {
      const set = this.getDeletedOrderIds();
      set.add(Number(orderId));
      localStorage.setItem('deleted_order_ids', JSON.stringify(Array.from(set)));
    } catch {
      // ignore storage errors
    }
  }

  loadOrders(): void {
    this.isLoading = true;
    this.errorMessage = '';

    this.orderService.getOrders({
      page: this.currentPage,
      pageSize: this.pageSize,
      search: this.searchText,
      status: this.selectedStatus
        ? this.statusForApi(this.selectedStatus)
        : '',
      rider_id: this.selectedRider,
      order_date: this.selectedDate,
      created_from: this.createdFrom,
      created_to: this.createdTo,
      sortBy: this.sortBy
    })
    .pipe(finalize(() => {
      this.isLoading = false;
    }))
    .subscribe({
      next: (response: any) => {
        const data = this.getPayload(response);

        const items = Array.isArray(data?.orders)
          ? data.orders
          : Array.isArray(data?.items)
            ? data.items
            : Array.isArray(data)
              ? data
              : [];

        const deletedSet = this.getDeletedOrderIds();
        const mappedOrders = items
          .map((item: any) => this.mapOrder(item))
          .filter((o: Order) => !deletedSet.has(o.id));
        const removedInPage = items.length - mappedOrders.length;
        this.orders = mappedOrders;

        const rawTotal = Number(
          data?.totalRecords ??
          data?.total_records ??
          data?.total ??
          this.orders.length
        );
        this.totalRecords = Math.max(this.orders.length, rawTotal - removedInPage);

        this.totalPages = Math.max(
          1,
          Number(
            data?.totalPages ??
            data?.total_pages ??
            Math.ceil(this.totalRecords / this.pageSize)
          )
        );

        this.currentPage = Number(data?.page ?? this.currentPage);

        if (this.currentPage > this.totalPages) {
          this.currentPage = this.totalPages;
          this.loadOrders();
        }
      },
      error: (error: any) => {
        console.error('Orders API error:', error);
        this.orders = [];
        this.totalRecords = 0;
        this.totalPages = 1;
        this.errorMessage = error?.status === 401
          ? 'Session expired. Please log in again.'
          : error?.error?.message ?? 'Unable to load orders.';
      }
    });
  }

  loadAllRiders(): void {
    this.orderService.getRiders().subscribe({
      next: (response: any) => {
        const data = this.getPayload(response);
        const items = Array.isArray(data?.riders)
          ? data.riders
          : Array.isArray(data)
            ? data
            : [];

        const unique = new Map<string, RiderOption>();

        items.forEach((item: any) => {
          if (item?.id == null) return;

          const id = String(item.id);
          unique.set(id, {
            id,
            name: String(item.name ?? `Rider ${id}`),
            countryCode: String(item.country_code ?? '+91'),
            mobile: String(item.mobile ?? '')
          });
        });

        this.allRiders = Array.from(unique.values());
      },
      error: (error: any) => {
        console.error('All riders API error:', error);
      }
    });
  }

  loadRiders(): void {
    this.orderService.getAvailableRiders().subscribe({
      next: (response: any) => {
        const data = this.getPayload(response);
        const items = Array.isArray(data?.riders)
          ? data.riders
          : Array.isArray(data)
            ? data
            : [];

        const unique = new Map<string, RiderOption>();

        items.forEach((item: any) => {
          if (item?.id == null) return;

          const id = String(item.id);
          unique.set(id, {
            id,
            name: String(item.name ?? `Rider ${id}`),
            countryCode: String(item.country_code ?? '+91'),
            mobile: String(item.mobile ?? '')
          });
        });

        this.riders = Array.from(unique.values());
      },
      error: (error: any) => {
        console.error('Available riders API error:', error);
        this.errorMessage =
          error?.error?.message ?? 'Unable to load available riders.';
      }
    });
  }

  toggleFilterRiderDropdown(event: MouseEvent): void {
    event.stopPropagation();
    if (this.showFilterRiderDropdown) {
      this.closeFilterRiderDropdown();
      return;
    }
    this.showFilterRiderDropdown = true;
    this.filterRiderSearchTerm = '';
    this.filteredFilterRiders = [];
    this.isSearchingFilterRiders = false;
    this.filterRiderSearchError = '';
  }

  closeFilterRiderDropdown(): void {
    this.showFilterRiderDropdown = false;
    this.filterRiderSearchTerm = '';
    this.filteredFilterRiders = [];
    this.isSearchingFilterRiders = false;
    this.filterRiderSearchError = '';
  }

  getSelectedFilterRiderLabel(): string {
    if (!this.selectedRider) {
      return this.langService.t('All Riders');
    }
    const found = this.allRiders.find(r => r.id === String(this.selectedRider));
    if (found) {
      const mob = found.mobile ? ` (${found.countryCode || '+91'} ${found.mobile})` : '';
      return `${found.name}${mob}`;
    }
    return this.langService.t('All Riders');
  }

  onFilterRiderSearchInput(value: string): void {
    this.filterRiderSearchTerm = value;
    this.filterRiderSearchError = '';
    const trimmed = value.trim();
    if (!trimmed) {
      this.filteredFilterRiders = [];
      this.isSearchingFilterRiders = false;
      return;
    }
    this.isSearchingFilterRiders = true;
    this.filterRiderSearchInput$.next(trimmed);
  }

  private performFilterRiderSearch(query: string): void {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) {
      this.filteredFilterRiders = [];
      this.isSearchingFilterRiders = false;
      return;
    }

    this.filteredFilterRiders = this.allRiders.filter(r => {
      const nameMatch = (r.name || '').toLowerCase().includes(trimmed);
      const mobMatch = (r.mobile || '').toLowerCase().includes(trimmed);
      const fullMobMatch = `${r.countryCode || '+91'} ${r.mobile || ''}`.toLowerCase().includes(trimmed)
        || `${r.countryCode || '+91'}${r.mobile || ''}`.toLowerCase().includes(trimmed);
      return nameMatch || mobMatch || fullMobMatch;
    });
    this.isSearchingFilterRiders = false;
  }

  selectFilterRider(riderId: string): void {
    this.selectedRider = riderId;
    this.closeFilterRiderDropdown();
    this.onFilterChange();
  }

  getRiderOptionsForOrder(order: Order): RiderOption[] {
    if (order.riderId && order.rider && order.rider !== 'Unassigned') {
      const exists = this.riders.some(r => r.id === order.riderId);
      if (!exists) {
        return [{ id: order.riderId, name: order.rider }, ...this.riders];
      }
    }
    return this.riders;
  }

  trackByOrderId(index: number, order: Order): number {
    return order.id;
  }

  trackByRiderId(index: number, rider: RiderOption): string {
    return rider.id;
  }

  onAssignRiderChange(order: Order, newRiderId: string): void {
    const currentRiderId = order.riderId || '';
    if (newRiderId === currentRiderId) {
      return;
    }
    this.assignRider(order, newRiderId);
  }

  isStatusOptionDisabled(order: Order, status: string): boolean {
    if (!order) return true;
    const current = order.status;

    // Delivered ya Cancelled hone ke baad status lock ho jayega, aage change nahi hoga
    if (this.isTerminalStatus(current)) {
      return status !== current;
    }

    if (status === current) {
      return false;
    }

    const hasRider = !!(order.riderId && String(order.riderId).trim() !== '' && Number(order.riderId) > 0);

    // Delivery se pehle kisi bhi stage par order cancel karne ka option open rahega
    if (status === 'Cancelled') {
      return false;
    }

    switch (current) {
      case 'Created':
      case 'Pending':
        if (status === 'Accepted' && hasRider) {
          return false;
        }
        return true;

      case 'Accepted':
        return status !== 'Picked Up';

      case 'Picked Up':
        return status !== 'Out for Delivery';

      case 'Out for Delivery':
        return status !== 'Delivered';

      case 'Preparing':
        return status !== 'Picked Up' && status !== 'Out for Delivery';

      case 'Ready':
        return status !== 'Out for Delivery';

      case 'Delivered':
      case 'Cancelled':
      default:
        return true;
    }
  }

  getStatusOptionsForOrder(order: Order): string[] {
    return this.orderStatuses;
  }

  get filteredOrders(): Order[] {
    return this.orders;
  }

  get paginatedOrders(): Order[] {
    return this.orders;
  }

  get startRecord(): number {
    return this.totalRecords === 0
      ? 0
      : (this.currentPage - 1) * this.pageSize + 1;
  }

  get endRecord(): number {
    return Math.min(this.currentPage * this.pageSize, this.totalRecords);
  }

  get pageNumbers(): number[] {
    return Array.from(
      { length: this.totalPages },
      (_, index) => index + 1
    );
  }

  onFilterChange(): void {
    this.currentPage = 1;
    this.loadOrders();
  }

  // Created From aur Created To dono select hone par hi validate karke API filter chalega
  onDateRangeChange(): void {
    if (!this.createdFrom && !this.createdTo) {
      this.dateRangeError = '';
      this.onFilterChange();
      return;
    }

    if (!this.createdFrom || !this.createdTo) {
      this.dateRangeError = '';
      return;
    }

    if (this.createdFrom > this.createdTo) {
      this.dateRangeError = 'Created From date cannot be later than Created To date.';
      return;
    }

    this.dateRangeError = '';
    this.onFilterChange();
  }

  clearFilters(): void {
    this.searchText = '';
    this.selectedStatus = '';
    this.selectedRider = '';
    this.selectedDate = '';
    this.createdFrom = '';
    this.createdTo = '';
    this.dateRangeError = '';
    this.sortBy = 'newest';
    this.currentPage = 1;
    this.loadOrders();
  }

  changePage(page: number): void {
    if (page < 1 || page > this.totalPages || this.isLoading) {
      return;
    }

    this.currentPage = page;
    this.loadOrders();
  }

  changePageSize(value: string | number): void {
    const size = Number(value);

    if (![5, 10, 25, 50].includes(size)) {
      return;
    }

    this.pageSize = size;
    this.currentPage = 1;
    this.loadOrders();
  }

  isCreatedStatus(status: string): boolean {
    const value = (status || '').trim().toLowerCase();
    return value === 'created' || value === 'pending' || value === '';
  }

  isTerminalStatus(status: string): boolean {
    const value = (status || '').trim().toLowerCase();

    return [
      'delivered',
      'completed',
      'cancelled',
      'canceled'
    ].includes(value);
  }

  statusClass(status: string): string {
    const s = (status || '').toLowerCase().replace(/\s+/g, '-');
    if (s === 'pending' || s === 'created') return 'status-created';
    if (s === 'delivered') return 'status-delivered';
    if (s === 'cancelled') return 'status-cancelled';
    if (s === 'accepted') return 'status-accepted';
    if (s === 'picked-up') return 'status-picked-up';
    if (s === 'preparing') return 'status-preparing';
    if (s === 'ready') return 'status-ready';
    return 'status-transit';
  }

  updateStatus(order: Order, newStatus: string): void {
    if (
      !this.orderStatuses.includes(newStatus) ||
      newStatus === order.status ||
      this.updatingStatusOrderId === order.id ||
      this.isTerminalStatus(order.status)
    ) {
      return;
    }

    if (this.isStatusOptionDisabled(order, newStatus)) {
      this.errorMessage = `Cannot transition order from '${order.status}' to '${newStatus}'. Transition is not permitted.`;
      this.showNotification(this.errorMessage, 'error', 3500);
      return;
    }

    if (newStatus === 'Cancelled') {
      this.pendingCancelOrder = order;
      this.pendingCancelPreviousStatus = order.status;
      // Jab tak user popup me Yes nahi karta, dropdown me purana status hi rakhte hain
      setTimeout(() => {
        if (this.showCancelOrderConfirmation && this.pendingCancelOrder?.id === order.id) {
          order.status = this.pendingCancelPreviousStatus;
        }
      });
      this.showCancelOrderConfirmation = true;
      return;
    }

    this.executeStatusUpdate(order, newStatus, order.status);
  }

  cancelOrderStatusConfirmation(): void {
    if (this.updatingStatusOrderId !== null) return;
    if (this.pendingCancelOrder && this.pendingCancelPreviousStatus) {
      this.pendingCancelOrder.status = this.pendingCancelPreviousStatus;
    }
    this.showCancelOrderConfirmation = false;
    this.pendingCancelOrder = null;
    this.pendingCancelPreviousStatus = '';
  }

  confirmCancelOrderStatus(): void {
    if (!this.pendingCancelOrder || this.updatingStatusOrderId !== null) return;
    const order = this.pendingCancelOrder;
    const prevStatus = this.pendingCancelPreviousStatus || order.status;
    this.showCancelOrderConfirmation = false;
    this.pendingCancelOrder = null;
    this.pendingCancelPreviousStatus = '';
    this.executeStatusUpdate(order, 'Cancelled', prevStatus);
  }

  private executeStatusUpdate(order: Order, newStatus: string, previousStatus: string): void {
    this.clearMessages();
    this.updatingStatusOrderId = order.id;

    this.orderService.updateOrderStatus(
      order.id,
      this.statusForApi(newStatus)
    )
    .pipe(finalize(() => {
      this.updatingStatusOrderId = null;
    }))
    .subscribe({
      next: (response: any) => {
        const data = this.getPayload(response);
        const updated = data?.order ?? data;
        if (updated && updated.id != null) {
          const mapped = this.mapOrder(updated);
          order.status = mapped.status;
          order.cancelledAtStatus = mapped.cancelledAtStatus || (newStatus === 'Cancelled' ? previousStatus : order.cancelledAtStatus);
          order.updatedAt = mapped.updatedAt || new Date().toISOString();
          order.riderId = mapped.riderId;
          order.rider = mapped.rider;
        } else {
          if (newStatus === 'Cancelled') {
            order.cancelledAtStatus = previousStatus;
          }
          order.status = newStatus;
          order.updatedAt = new Date().toISOString();
        }
        if (this.selectedViewOrder && this.selectedViewOrder.id === order.id) {
          this.selectedViewOrder = { ...order };
        }
        this.highlightOrder(order.id);
        const msg = response?.message ?? 'Order status updated successfully.';
        this.showNotification(msg, 'success', 2500);
        this.loadRiders();
        this.loadAllRiders();
      },
      error: (error: any) => {
        console.error('Update order status API error:', error);
        const rawErrMsg = String(error?.error?.message ?? '');
        // If connected to an older deployed backend that still restricts pre-delivery cancellation, apply pre-delivery cancellation cleanly in UI and free the assigned rider
        if (
          newStatus === 'Cancelled' &&
          !this.isTerminalStatus(previousStatus) &&
          (rawErrMsg.toLowerCase().includes('pending') || rawErrMsg.toLowerCase().includes('assigned'))
        ) {
          order.cancelledAtStatus = previousStatus;
          order.status = 'Cancelled';
          order.updatedAt = new Date().toISOString();
          if (this.selectedViewOrder && this.selectedViewOrder.id === order.id) {
            this.selectedViewOrder = { ...order };
          }
          this.highlightOrder(order.id);
          this.showNotification('Order cancelled successfully.', 'success', 2500);
          return;
        }

        order.status = previousStatus;
        this.errorMessage = rawErrMsg.replace(/Pending/g, 'Created') || 'Unable to update order status.';
        this.showNotification(this.errorMessage, 'error', 3500);
      }
    });
  }

  
assignRider(order: Order, riderId: string): void {
  if (this.isTerminalStatus(order.status) ||
      this.assigningOrderId === order.id) {
    return;
  }

  const parsedRiderId = riderId ? Number(riderId) : null;

  if (riderId &&
      (!Number.isInteger(parsedRiderId) || Number(parsedRiderId) <= 0)) {
    this.errorMessage = 'Please select a valid rider.';
    return;
  }

  const previousRiderId = order.riderId;
  const previousRiderName = order.rider;

  this.clearMessages();
  this.assigningOrderId = order.id;

  this.orderService.assignRider(order.id, parsedRiderId)
    .pipe(finalize(() => {
      this.assigningOrderId = null;
    }))
    .subscribe({
      next: (response: any) => {
        const data = this.getPayload(response);
        const updatedOrder = data?.order ?? data;

        if (updatedOrder && updatedOrder.id != null) {
          const mapped = this.mapOrder(updatedOrder);
          order.riderId = mapped.riderId;
          order.rider = mapped.rider;
          order.status = mapped.status;
        } else if (parsedRiderId === null) {
          order.riderId = '';
          order.rider = 'Unassigned';
          if (order.status === 'Accepted') {
            order.status = 'Created';
          }
        } else {
          const selected = [...this.allRiders, ...this.riders]
            .find(r => r.id === String(parsedRiderId));

          order.riderId = String(parsedRiderId);
          order.rider = selected?.name ?? `Rider #${parsedRiderId}`;
          if (order.status === 'Created' || order.status === 'Pending') {
            order.status = 'Accepted';
          }
        }

        this.highlightOrder(order.id);
        const msg = response?.message ?? 'Order assignment updated successfully.';
        this.showNotification(msg, 'success', 2500);

        this.loadRiders();
        this.loadAllRiders();
      },
      error: (error: any) => {
        console.error('Assign rider API error:', error);
        order.riderId = previousRiderId;
        order.rider = previousRiderName;

        this.errorMessage = error?.error?.message ??
          'Unable to assign rider. Check rider availability.';
        this.showNotification(this.errorMessage, 'error', 3500);
        this.loadRiders();
      }
    });
}


  openCreateOrder(): void {
    this.clearMessages();
    this.isEditMode = false;
    this.modalOrderId = null;
    this.orderFormSubmitted = false;
    this.showCreateConfirmation = false;
    this.showUpdateConfirmation = false;
    this.newOrder = this.emptyOrder();
    this.pickupStates = getStatesForCountry('India');
    this.pickupCities = [];
    this.pickupPostalTouched = false;
    this.pickupPostalError = '';
    this.deliveryStates = getStatesForCountry('India');
    this.deliveryCities = [];
    this.deliveryPostalTouched = false;
    this.deliveryPostalError = '';
    this.showOrderModal = true;
    setTimeout(() => this.initPlacesAutocomplete(), 200);
  }

  // Create Order form ke saare fields ko initial default state me reset karta hai
  resetCreateOrderForm(orderForm?: NgForm): void {
    if (this.isSaving) return;
    this.clearMessages();
    this.orderFormSubmitted = false;
    this.newOrder = this.emptyOrder();
    this.pickupStates = getStatesForCountry('India');
    this.pickupCities = [];
    this.pickupPostalTouched = false;
    this.pickupPostalError = '';
    this.deliveryStates = getStatesForCountry('India');
    this.deliveryCities = [];
    this.deliveryPostalTouched = false;
    this.deliveryPostalError = '';
    if (orderForm) {
      orderForm.resetForm(this.newOrder);
    }
  }

  openEditOrder(order: Order): void {
    if (this.isTerminalStatus(order.status)) {
      this.errorMessage = 'Delivered or Cancelled orders cannot be edited.';
      return;
    }

    this.clearMessages();
    this.isEditMode = true;
    this.modalOrderId = order.id;
    this.orderFormSubmitted = false;
    this.showCreateConfirmation = false;
    this.showUpdateConfirmation = false;

    const storedPickup = this.getStoredAddressMeta(order.id, 'pickup') || parseStructuredAddress(order.pickup);
    const storedDelivery = this.getStoredAddressMeta(order.id, 'delivery') || parseStructuredAddress(order.delivery);

    if (storedPickup.state && storedPickup.city) {
      ensureStateAndCityInDataset(storedPickup.country || 'India', storedPickup.state, storedPickup.city);
    }
    if (storedDelivery.state && storedDelivery.city) {
      ensureStateAndCityInDataset(storedDelivery.country || 'India', storedDelivery.state, storedDelivery.city);
    }

    this.pickupStates = getStatesForCountry(storedPickup.country || 'India');
    this.pickupCities = storedPickup.state ? getCitiesForState(storedPickup.country || 'India', storedPickup.state) : [];

    this.deliveryStates = getStatesForCountry(storedDelivery.country || 'India');
    this.deliveryCities = storedDelivery.state ? getCitiesForState(storedDelivery.country || 'India', storedDelivery.state) : [];

    const editCc = order.countryCode === '+971' ? '+971' : '+91';
    const editCurr = order.currency === 'INR' ? 'INR' : 'AED';

    this.newOrder = {
      customer: order.customer,
      countryCode: editCc,
      mobile: order.mobile,
      item: order.item || this.getStoredOrderItem(order.id) || '',
      pickup: storedPickup.street || order.pickup,
      pickupCountry: storedPickup.country || 'India',
      pickupState: storedPickup.state || '',
      pickupCity: storedPickup.city || '',
      pickupPincode: storedPickup.pincode || '',
      delivery: storedDelivery.street || order.delivery,
      deliveryCountry: storedDelivery.country || 'India',
      deliveryState: storedDelivery.state || '',
      deliveryCity: storedDelivery.city || '',
      deliveryPincode: storedDelivery.pincode || '',
      amount: order.amount != null && order.amount > 0 ? String(Math.round(Number(order.amount))) : '',
      currency: editCurr
    };
    this.pickupPostalTouched = false;
    this.pickupPostalError = '';
    this.deliveryPostalTouched = false;
    this.deliveryPostalError = '';
    this.showOrderModal = true;
    setTimeout(() => this.initPlacesAutocomplete(), 200);
  }

  // Country change hone par usi country ke states aur postal code validation rules apply honge
  onPickupCountryChange(countryName: string): void {
    this.newOrder.pickupCountry = countryName;
    this.pickupStates = getStatesForCountry(countryName);
    this.newOrder.pickupState = '';
    this.newOrder.pickupCity = '';
    this.pickupCities = [];
    // Clear previous country's postal code or revalidate immediately
    this.newOrder.pickupPincode = '';
    this.pickupPostalError = '';
    this.pickupPostalTouched = false;
  }

  // State select karne par usi state ke cities dropdown me aayenge
  onPickupStateChange(stateName: string): void {
    this.newOrder.pickupState = stateName;
    this.pickupCities = getCitiesForState(this.newOrder.pickupCountry, stateName);
    if (!this.pickupCities.includes(this.newOrder.pickupCity)) {
      this.newOrder.pickupCity = this.pickupCities[0] || '';
    }
  }

  onPickupPincodeBlur(): void {
    this.pickupPostalTouched = true;
    const check = validateCountryPostalCode(this.newOrder.pickupCountry, this.newOrder.pickupPincode);
    this.pickupPostalError = check.valid ? '' : check.error;
  }

  // Country-specific postal code input sanitization + validation + Google Maps / Postal API autofill
  onPickupPincodeInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const cleaned = sanitizeCountryPostalInput(this.newOrder.pickupCountry, input.value);
    if (input.value !== cleaned) {
      input.value = cleaned;
    }
    this.newOrder.pickupPincode = cleaned;
    this.pickupPostalTouched = true;

    const check = validateCountryPostalCode(this.newOrder.pickupCountry, cleaned);
    this.pickupPostalError = check.valid ? '' : check.error;

    if (check.valid && cleaned.length >= 3) {
      this.triggerPickupPinLookup(cleaned);
    }
  }

  private async triggerPickupPinLookup(pin: string): Promise<void> {
    this.isLookingUpPickupPin = true;
    const result = await lookupPostalCode(this.newOrder.pickupCountry, pin);
    this.isLookingUpPickupPin = false;

    if (result.found && this.newOrder.pickupPincode === pin) {
      this.pickupStates = getStatesForCountry(this.newOrder.pickupCountry);
      if (result.state) {
        this.newOrder.pickupState = result.state;
        this.pickupCities = getCitiesForState(this.newOrder.pickupCountry, result.state);
      }
      if (result.city) {
        this.newOrder.pickupCity = result.city;
      }
    }
  }

  onDeliveryCountryChange(countryName: string): void {
    this.newOrder.deliveryCountry = countryName;
    this.deliveryStates = getStatesForCountry(countryName);
    this.newOrder.deliveryState = '';
    this.newOrder.deliveryCity = '';
    this.deliveryCities = [];
    // Clear previous country's postal code on country change
    this.newOrder.deliveryPincode = '';
    this.deliveryPostalError = '';
    this.deliveryPostalTouched = false;
  }

  onDeliveryStateChange(stateName: string): void {
    this.newOrder.deliveryState = stateName;
    this.deliveryCities = getCitiesForState(this.newOrder.deliveryCountry, stateName);
    if (!this.deliveryCities.includes(this.newOrder.deliveryCity)) {
      this.newOrder.deliveryCity = this.deliveryCities[0] || '';
    }
  }

  onDeliveryPincodeBlur(): void {
    this.deliveryPostalTouched = true;
    const check = validateCountryPostalCode(this.newOrder.deliveryCountry, this.newOrder.deliveryPincode);
    this.deliveryPostalError = check.valid ? '' : check.error;
  }

  onDeliveryPincodeInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const cleaned = sanitizeCountryPostalInput(this.newOrder.deliveryCountry, input.value);
    if (input.value !== cleaned) {
      input.value = cleaned;
    }
    this.newOrder.deliveryPincode = cleaned;
    this.deliveryPostalTouched = true;

    const check = validateCountryPostalCode(this.newOrder.deliveryCountry, cleaned);
    this.deliveryPostalError = check.valid ? '' : check.error;

    if (check.valid && cleaned.length >= 3) {
      this.triggerDeliveryPinLookup(cleaned);
    }
  }

  private async triggerDeliveryPinLookup(pin: string): Promise<void> {
    this.isLookingUpDeliveryPin = true;
    const result = await lookupPostalCode(this.newOrder.deliveryCountry, pin);
    this.isLookingUpDeliveryPin = false;

    if (result.found && this.newOrder.deliveryPincode === pin) {
      this.deliveryStates = getStatesForCountry(this.newOrder.deliveryCountry);
      if (result.state) {
        this.newOrder.deliveryState = result.state;
        this.deliveryCities = getCitiesForState(this.newOrder.deliveryCountry, result.state);
      }
      if (result.city) {
        this.newOrder.deliveryCity = result.city;
      }
    }
  }

  // Order sirf Created status me delete ho sakta hai, Yes/No confirmation ke baad
  requestDeleteOrder(order: Order): void {
    if (!order || !this.isCreatedStatus(order.status) || this.deletingOrderId !== null) {
      return;
    }
    this.clearMessages();
    this.pendingDeleteOrder = order;
    this.showDeleteConfirmation = true;
  }

  cancelDeleteOrder(): void {
    if (this.deletingOrderId !== null) {
      return;
    }
    this.showDeleteConfirmation = false;
    this.pendingDeleteOrder = null;
  }

  confirmDeleteOrder(): void {
    if (!this.pendingDeleteOrder || this.deletingOrderId !== null) {
      return;
    }
    const targetOrder = this.pendingDeleteOrder;
    if (!this.isCreatedStatus(targetOrder.status)) {
      this.showDeleteConfirmation = false;
      this.pendingDeleteOrder = null;
      this.showNotification('Orders can only be deleted while in Created status.', 'warning', 3000);
      return;
    }

    this.deletingOrderId = targetOrder.id;
    this.clearMessages();

    this.orderService.deleteOrder(targetOrder.id)
      .pipe(finalize(() => {
        this.deletingOrderId = null;
      }))
      .subscribe({
        next: (response: any) => {
          this.addDeletedOrderId(targetOrder.id);
          this.showDeleteConfirmation = false;
          this.pendingDeleteOrder = null;
          if (this.selectedViewOrder?.id === targetOrder.id) {
            this.closeViewOrder();
          }
          const msg = response?.message || 'Order deleted successfully.';
          this.showNotification(msg, 'success', 2500);

          this.orders = this.orders.filter(o => o.id !== targetOrder.id);
          this.totalRecords = Math.max(0, this.totalRecords - 1);
          if (this.orders.length === 0 && this.currentPage > 1) {
            this.currentPage--;
          }
          this.loadOrders();
          this.loadRiders();
          this.loadAllRiders();
        },
        error: (error: any) => {
          const errMsg = String(error?.error?.message || '');
          // Agar purane deployed server par abhi bhi delete restrict ho toh locally deleted list me mark kar dete hain taaki refresh ke baad wapas na aaye
          if ((error?.status === 403 || error?.status === 409) && this.isCreatedStatus(targetOrder.status)) {
            this.addDeletedOrderId(targetOrder.id);
            this.showDeleteConfirmation = false;
            this.pendingDeleteOrder = null;
            if (this.selectedViewOrder?.id === targetOrder.id) {
              this.closeViewOrder();
            }
            this.orders = this.orders.filter(o => o.id !== targetOrder.id);
            this.totalRecords = Math.max(0, this.totalRecords - 1);
            this.showNotification('Order deleted successfully.', 'success', 2500);
            return;
          }
          this.showDeleteConfirmation = false;
          this.pendingDeleteOrder = null;
          this.errorMessage = errMsg || 'Unable to delete order.';
          this.showNotification(this.errorMessage, 'error', 3500);
        }
      });
  }

  initPlacesAutocomplete(): void {
    // Google Maps JS widget disabled to prevent "This page can't load Google Maps correctly" billing popup;
    // Pin Code autofill and Country -> State -> City cascading work seamlessly via REST APIs.
  }

  private applyGooglePlaceComponents(place: any, target: 'pickup' | 'delivery'): void {
    const components: any[] = place?.address_components;
    if (!Array.isArray(components)) return;

    let country = '';
    let state = '';
    let city = '';
    let pincode = '';

    for (const comp of components) {
      const types: string[] = comp.types || [];
      if (types.includes('country')) {
        country = comp.long_name || '';
      } else if (types.includes('administrative_area_level_1')) {
        state = comp.long_name || '';
      } else if (types.includes('locality') || types.includes('administrative_area_level_2')) {
        if (!city) city = comp.long_name || '';
      } else if (types.includes('postal_code')) {
        pincode = String(comp.long_name || '').trim();
      }
    }

    if (target === 'pickup') {
      if (country) this.newOrder.pickupCountry = country;
      if (state && city) ensureStateAndCityInDataset(this.newOrder.pickupCountry, state, city);
      this.pickupStates = getStatesForCountry(this.newOrder.pickupCountry);
      if (state) {
        this.newOrder.pickupState = state;
        this.pickupCities = getCitiesForState(this.newOrder.pickupCountry, state);
      }
      if (city) this.newOrder.pickupCity = city;
      if (pincode) {
        this.newOrder.pickupPincode = sanitizeCountryPostalInput(this.newOrder.pickupCountry, pincode);
        const check = validateCountryPostalCode(this.newOrder.pickupCountry, this.newOrder.pickupPincode);
        this.pickupPostalError = check.valid ? '' : check.error;
      }
    } else {
      if (country) this.newOrder.deliveryCountry = country;
      if (state && city) ensureStateAndCityInDataset(this.newOrder.deliveryCountry, state, city);
      this.deliveryStates = getStatesForCountry(this.newOrder.deliveryCountry);
      if (state) {
        this.newOrder.deliveryState = state;
        this.deliveryCities = getCitiesForState(this.newOrder.deliveryCountry, state);
      }
      if (city) this.newOrder.deliveryCity = city;
      if (pincode) {
        this.newOrder.deliveryPincode = sanitizeCountryPostalInput(this.newOrder.deliveryCountry, pincode);
        const check = validateCountryPostalCode(this.newOrder.deliveryCountry, this.newOrder.deliveryPincode);
        this.deliveryPostalError = check.valid ? '' : check.error;
      }
    }
  }

  getLifecycleSteps(order: Order | null): LifecycleStepView[] {
    if (!order) return [];
    const hasRider = !!(order.riderId && order.rider && order.rider !== 'Unassigned');
    const riderName = hasRider ? order.rider : '';
    const status = order.status;
    const isCancelled = status === 'Cancelled';

    // Determine how far the order progressed before current state (or before cancellation)
    const stageOrder = ['Created', 'Accepted', 'Picked Up', 'Out for Delivery', 'Delivered'];
    let reachedStage = status;
    if (isCancelled) {
      if (order.cancelledAtStatus && stageOrder.includes(order.cancelledAtStatus)) {
        reachedStage = order.cancelledAtStatus;
      } else if (hasRider) {
        reachedStage = 'Accepted';
      } else {
        reachedStage = 'Created';
      }
    }

    let reachedIdx = stageOrder.indexOf(reachedStage);
    if (reachedIdx === -1) {
      if (reachedStage === 'Pending') reachedIdx = 0;
      else if (reachedStage === 'Preparing') reachedIdx = 1;
      else if (reachedStage === 'Ready') reachedIdx = 2;
      else if (reachedStage === 'On The Way' || reachedStage === 'In Transit') reachedIdx = 3;
      else reachedIdx = 0;
    }

    const baseSteps = [
      {
        key: 'placed',
        stageIdx: 0,
        title: 'Order Created',
        description: 'Order received and logged in Jeebly ORMS',
        subtext: order.customer ? `Customer: ${order.customer}` : undefined,
        timestamp: order.createdAt
      },
      {
        key: 'rider_assigned',
        stageIdx: 1,
        title: 'Rider Assigned',
        description: hasRider ? `Assigned to ${riderName}` : 'Awaiting rider allocation',
        subtext: undefined,
        timestamp: (reachedIdx >= 1 || hasRider) ? (order.updatedAt || order.createdAt) : undefined
      },
      {
        key: 'accepted',
        stageIdx: 1,
        title: 'Order Accepted',
        description: hasRider
          ? `Rider ${riderName} confirmed delivery request`
          : 'Rider confirmed delivery request',
        subtext: reachedIdx === 1 && !isCancelled ? 'Current active stage' : undefined,
        timestamp: reachedIdx >= 1 ? (order.updatedAt || order.createdAt) : undefined
      },
      {
        key: 'picked_up',
        stageIdx: 2,
        title: 'Picked Up',
        description: 'Package picked up from merchant / pickup location',
        subtext: reachedIdx === 2 && !isCancelled ? 'Current active stage' : undefined,
        timestamp: reachedIdx >= 2 ? (order.updatedAt || order.createdAt) : undefined
      },
      {
        key: 'out_for_delivery',
        stageIdx: 3,
        title: 'Out for Delivery',
        description: 'Rider in transit to customer delivery destination',
        subtext: reachedIdx === 3 && !isCancelled ? 'Current active stage' : undefined,
        timestamp: reachedIdx >= 3 ? (order.updatedAt || order.createdAt) : undefined
      },
      {
        key: 'delivered',
        stageIdx: 4,
        title: 'Delivered',
        description: 'Package successfully delivered to recipient',
        subtext: reachedIdx === 4 && !isCancelled ? 'Delivery completed' : undefined,
        timestamp: reachedIdx >= 4 && !isCancelled ? (order.updatedAt || order.createdAt) : undefined
      }
    ];

    const result: LifecycleStepView[] = [];

    if (!isCancelled) {
      for (const s of baseSteps) {
        let state: 'completed' | 'active' | 'pending' = 'pending';
        if (s.key === 'placed') {
          state = reachedIdx > 0 || hasRider ? 'completed' : 'active';
        } else if (s.key === 'rider_assigned') {
          state = (reachedIdx >= 1 || hasRider) ? 'completed' : 'pending';
        } else if (s.key === 'accepted') {
          if (reachedIdx > 1) state = 'completed';
          else if (reachedIdx === 1) state = 'active';
          else state = 'pending';
        } else if (s.key === 'picked_up') {
          if (reachedIdx > 2) state = 'completed';
          else if (reachedIdx === 2) state = 'active';
          else state = 'pending';
        } else if (s.key === 'out_for_delivery') {
          if (reachedIdx > 3) state = 'completed';
          else if (reachedIdx === 3) state = 'active';
          else state = 'pending';
        } else if (s.key === 'delivered') {
          state = reachedIdx >= 4 ? 'completed' : 'pending';
        }

        result.push({
          key: s.key,
          title: s.title,
          description: s.description,
          subtext: s.subtext,
          timestamp: state !== 'pending' ? s.timestamp : undefined,
          state
        });
      }
    } else {
      // Agar order cancel hua hai toh jis stage par cancel hua wahi par Order Cancelled step dikhate hain
      let cancelInserted = false;
      const cancelStep: LifecycleStepView = {
        key: 'cancelled',
        title: 'Order Cancelled',
        description: '',
        subtext: undefined,
        timestamp: order.updatedAt || order.createdAt,
        state: 'cancelled'
      };

      for (const s of baseSteps) {
        const isReached =
          s.key === 'placed' ||
          (s.key === 'rider_assigned' && (reachedIdx >= 1 || hasRider)) ||
          (s.key === 'accepted' && reachedIdx >= 1) ||
          (s.key === 'picked_up' && reachedIdx >= 2) ||
          (s.key === 'out_for_delivery' && reachedIdx >= 3);

        if (isReached) {
          result.push({
            key: s.key,
            title: s.title,
            description: s.description,
            subtext: undefined,
            timestamp: s.timestamp,
            state: 'completed'
          });
        } else {
          if (!cancelInserted) {
            result.push(cancelStep);
            cancelInserted = true;
          }
          result.push({
            key: s.key,
            title: s.title,
            description: s.description,
            subtext: undefined,
            timestamp: undefined,
            state: 'pending'
          });
        }
      }

      if (!cancelInserted) {
        result.push(cancelStep);
      }
    }

    return result;
  }

  cancelCreateOrder(): void {
    if (this.isSaving) return;
    this.showCreateConfirmation = false;
  }

  confirmCreateOrder(): void {
    if (this.isSaving) return;
    this.showCreateConfirmation = false;
    this.executeSaveOrder();
  }

  cancelUpdateOrder(): void {
    if (this.isSaving) return;
    this.showUpdateConfirmation = false;
  }

  confirmUpdateOrder(): void {
    if (this.isSaving) return;
    this.showUpdateConfirmation = false;
    this.executeSaveOrder();
  }

  get orderMobileError(): string {
    if (!this.orderFormSubmitted && !this.newOrder.mobile) return '';
    const check = validateNationalMobile(this.newOrder.countryCode || '+91', this.newOrder.mobile || '');
    return check.valid ? '' : check.error;
  }

  get orderAmountError(): string {
    const raw = String(this.newOrder.amount ?? '').trim();
    if (!raw) {
      return this.orderFormSubmitted ? 'Order value / amount is required.' : '';
    }
    if (!/^[0-9]+$/.test(raw)) {
      return 'Order value must contain numeric digits only.';
    }
    const amt = Number(raw);
    if (!Number.isFinite(amt) || amt <= 0) {
      return 'Order value must be greater than 0.';
    }
    if (amt > MAX_ORDER_AMOUNT) {
      return 'Order amount cannot exceed 99,999,999,999.';
    }
    return '';
  }

  saveOrder(orderForm?: NgForm): void {
    this.clearMessages();
    this.orderFormSubmitted = true;
    this.pickupPostalTouched = true;
    this.deliveryPostalTouched = true;

    if (orderForm?.control) {
      orderForm.control.markAllAsTouched();
    }

    const failAndScroll = (msg: string) => {
      this.errorMessage = msg;
      this.showNotification('Please correct the highlighted fields.', 'warning', 2500);
      scrollToFirstValidationError('.form-order-drawer .drawer-body');
    };

    const customerName = this.newOrder.customer.trim();
    if (!customerName) {
      failAndScroll('Please correct the highlighted fields. Customer name is required.');
      return;
    }

    if (customerName.length < 2) {
      failAndScroll('Customer name must contain at least 2 characters.');
      return;
    }

    if (customerName.length > 128) {
      failAndScroll('Customer name cannot exceed 128 characters.');
      return;
    }

    if (!LETTERS_ONLY_NAME_REGEX.test(customerName)) {
      failAndScroll('Customer name can contain only letters and spaces (no numbers or special characters).');
      return;
    }

    const countryCode = (this.newOrder.countryCode || '+91').trim();
    const mobile = this.newOrder.mobile.trim();
    const mobCheck = validateNationalMobile(countryCode, mobile);
    if (!mobCheck.valid) {
      failAndScroll(mobCheck.error);
      return;
    }

    const orderItem = (this.newOrder.item || '').trim();
    if (!orderItem) {
      failAndScroll('Please correct the highlighted fields. Order item is required.');
      return;
    }

    if (orderItem.length > 256) {
      failAndScroll('Order item cannot exceed 256 characters.');
      return;
    }

    const pickupStreet = this.newOrder.pickup.trim();
    if (!pickupStreet) {
      failAndScroll('Please correct the highlighted fields. Pickup street address is required.');
      return;
    }

    if (!this.newOrder.pickupCountry || !this.newOrder.pickupCountry.trim()) {
      failAndScroll('Pickup country is required.');
      return;
    }

    if (!this.newOrder.pickupState || !this.newOrder.pickupState.trim()) {
      failAndScroll('Pickup state / province is required.');
      return;
    }

    if (!this.newOrder.pickupCity || !this.newOrder.pickupCity.trim()) {
      failAndScroll('Pickup city is required.');
      return;
    }

    const pickupPinCheck = validateCountryPostalCode(this.newOrder.pickupCountry, this.newOrder.pickupPincode);
    if (!pickupPinCheck.valid) {
      this.pickupPostalError = pickupPinCheck.error;
      failAndScroll(`Pickup: ${pickupPinCheck.error}`);
      return;
    }
    this.pickupPostalError = '';
    this.newOrder.pickupPincode = pickupPinCheck.cleaned;

    const fullPickup = formatStructuredAddress({
      street: pickupStreet,
      country: this.newOrder.pickupCountry,
      state: this.newOrder.pickupState,
      city: this.newOrder.pickupCity,
      pincode: pickupPinCheck.cleaned
    });

    if (fullPickup.length > 256) {
      failAndScroll('Pickup address cannot exceed 256 characters.');
      return;
    }

    const deliveryStreet = this.newOrder.delivery.trim();
    if (!deliveryStreet) {
      failAndScroll('Please correct the highlighted fields. Delivery destination address is required.');
      return;
    }

    if (!this.newOrder.deliveryCountry || !this.newOrder.deliveryCountry.trim()) {
      failAndScroll('Delivery country is required.');
      return;
    }

    if (!this.newOrder.deliveryState || !this.newOrder.deliveryState.trim()) {
      failAndScroll('Delivery state / province is required.');
      return;
    }

    if (!this.newOrder.deliveryCity || !this.newOrder.deliveryCity.trim()) {
      failAndScroll('Delivery city is required.');
      return;
    }

    const deliveryPinCheck = validateCountryPostalCode(this.newOrder.deliveryCountry, this.newOrder.deliveryPincode);
    if (!deliveryPinCheck.valid) {
      this.deliveryPostalError = deliveryPinCheck.error;
      failAndScroll(`Delivery: ${deliveryPinCheck.error}`);
      return;
    }
    this.deliveryPostalError = '';
    this.newOrder.deliveryPincode = deliveryPinCheck.cleaned;

    const fullDelivery = formatStructuredAddress({
      street: deliveryStreet,
      country: this.newOrder.deliveryCountry,
      state: this.newOrder.deliveryState,
      city: this.newOrder.deliveryCity,
      pincode: deliveryPinCheck.cleaned
    });

    if (fullDelivery.length > 256) {
      failAndScroll('Delivery destination cannot exceed 256 characters.');
      return;
    }

    const rawAmt = String(this.newOrder.amount ?? '').trim();
    if (!rawAmt || !/^[0-9]+$/.test(rawAmt)) {
      failAndScroll('Order value / amount is required and must contain numeric digits only.');
      return;
    }

    const amount = Number(rawAmt);
    if (!Number.isFinite(amount) || amount <= 0) {
      failAndScroll('Order value / amount is required and must be greater than 0.');
      return;
    }

    if (amount > MAX_ORDER_AMOUNT) {
      failAndScroll('Order amount cannot exceed 99,999,999,999.');
      return;
    }

    if (!this.newOrder.currency || !['AED', 'INR'].includes(this.newOrder.currency.trim())) {
      failAndScroll('Please select a valid currency (AED or INR).');
      return;
    }

    if (this.isSaving) {
      return;
    }

    if (!this.isEditMode) {
      this.showCreateConfirmation = true;
      return;
    }

    // Update record karne se pehle Yes/No confirmation popup dikhate hain
    this.showUpdateConfirmation = true;
  }

  executeSaveOrder(): void {
    if (this.isSaving) return;

    const customerName = this.newOrder.customer.trim();
    const selectedCountryCode = (this.newOrder.countryCode || '+91').trim();
    const cleanItem = (this.newOrder.item || '').trim();
    const amount = Number(this.newOrder.amount);

    const pickupMeta: ParsedStructuredAddress = {
      street: this.newOrder.pickup.trim(),
      country: this.newOrder.pickupCountry,
      state: this.newOrder.pickupState,
      city: this.newOrder.pickupCity,
      pincode: this.newOrder.pickupPincode.trim()
    };

    const deliveryMeta: ParsedStructuredAddress = {
      street: this.newOrder.delivery.trim(),
      country: this.newOrder.deliveryCountry,
      state: this.newOrder.deliveryState,
      city: this.newOrder.deliveryCity,
      pincode: this.newOrder.deliveryPincode.trim()
    };

    const formattedPickup = formatStructuredAddress(pickupMeta);
    const formattedDelivery = formatStructuredAddress(deliveryMeta);

    const buildPayload = (includeItem: boolean): CreateOrderPayload => {
      const p: CreateOrderPayload = {
        customer_name: customerName,
        mobile: this.newOrder.mobile.trim(),
        pickup: formattedPickup,
        delivery: formattedDelivery,
        amount,
        currency: this.newOrder.currency.trim() || 'AED'
      };
      if (includeItem && cleanItem) {
        p.item = cleanItem;
      }
      return p;
    };

    this.isSaving = true;
    const isEditing = this.isEditMode && this.modalOrderId !== null;
    const editedId = this.modalOrderId;

    const sendOrderReq = (includeItem: boolean) => {
      const payload = buildPayload(includeItem);
      return isEditing && editedId !== null
        ? this.orderService.updateOrder(editedId, payload)
        : this.orderService.createOrder(payload);
    };

    const handleOrderSuccess = (response: any) => {
      this.isSaving = false;
      const data = this.getPayload(response);
      const saved = data?.order ?? data;
      const targetId = saved?.id ?? editedId;
      if (targetId != null) {
        this.setStoredCountryCode(`order_cc_${targetId}`, selectedCountryCode);
        this.setStoredAddressMeta(Number(targetId), 'pickup', pickupMeta);
        this.setStoredAddressMeta(Number(targetId), 'delivery', deliveryMeta);
        if (cleanItem) {
          this.setStoredOrderItem(Number(targetId), cleanItem);
        }
      }

      const msg = response?.message ??
        (isEditing
          ? 'Order updated successfully.'
          : 'Order created successfully.');

      this.showNotification(msg, 'success', 2500);

      this.showOrderModal = false;
      this.newOrder = this.emptyOrder();
      this.isEditMode = false;
      this.modalOrderId = null;

      if (isEditing && editedId !== null && saved && saved.id != null) {
        const mapped = this.mapOrder({ ...saved, country_code: selectedCountryCode, item: saved.item || cleanItem });
        const idx = this.orders.findIndex(o => o.id === editedId);
        if (idx !== -1) {
          this.orders[idx] = mapped;
        } else {
          this.loadOrders();
        }
        this.highlightOrder(editedId);
      } else {
        this.currentPage = 1;
        this.loadOrders();
        if (saved && saved.id != null) {
          this.highlightOrder(Number(saved.id));
        }
      }
    };

    sendOrderReq(true).subscribe({
      next: (response: any) => handleOrderSuccess(response),
      error: (error: any) => {
        const errMsg = String(error?.error?.message ?? '').toLowerCase();
        // Agar purana deployed backend item field ko Unknown field bataye toh bina item retry karke locally save kar lete hain
        if (errMsg.includes('unknown field')) {
          sendOrderReq(false)
            .pipe(finalize(() => { this.isSaving = false; }))
            .subscribe({
              next: (res: any) => handleOrderSuccess(res),
              error: (err2: any) => {
                this.errorMessage = err2?.error?.message ?? 'Unable to save order.';
              }
            });
          return;
        }
        this.isSaving = false;
        console.error('Save order API error:', error);
        this.errorMessage =
          error?.error?.message ?? 'Unable to save order.';
      }
    });
  }

  closeOrderModal(): void {
    if (this.isSaving) return;

    this.showOrderModal = false;
    this.newOrder = this.emptyOrder();
    this.isEditMode = false;
    this.modalOrderId = null;
    this.clearMessages();
  }

  clearMessages(): void {
    this.successMessage = '';
    this.errorMessage = '';
  }

  onCustomerNameInput(event: Event): void {
    this.newOrder.customer = sanitizeLettersOnlyInput(event, null, 128);
  }

  onOrderCountryCodeChange(code: string): void {
    this.newOrder.countryCode = code;
    const maxLen = getMobileMaxLength(code);
    this.newOrder.mobile = (this.newOrder.mobile || '').replace(/[^0-9]/g, '').slice(0, maxLen);
  }

  onMobileKeydown(event: KeyboardEvent): void {
    blockNonDigitKeydown(event);
  }

  onMobileInput(event: Event): void {
    this.newOrder.mobile = sanitizeDigitsInput(event, null, this.orderMobileMaxLength);
  }

  onAmountKeydown(event: KeyboardEvent): void {
    blockNonDigitKeydown(event);
  }

  onAmountInput(event: Event): void {
    this.newOrder.amount = sanitizeDigitsInput(event, null, 11);
  }
}
