export type UserRole = 'CUSTOMER' | 'STAFF' | 'ADMIN';

export type RequestStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'QUEUED'
  | 'PROCESSING'
  | 'COMPLETED'
  | 'PICKED_UP';

export type PaperType =
  | 'Bond Paper 70gsm'
  | 'Bond Paper 80gsm (Thesis Grade)'
  | 'Glossy Photo Paper 200gsm'
  | 'Matte Cardstock 250gsm'
  | 'Parchment Certificate Paper'
  | 'Sticker / Vinyl Sheet';

export type DimensionPreset =
  | 'Letter (8.5" × 11")'
  | 'A4 (210 × 297 mm)'
  | 'Legal / Long (8.5" × 13")'
  | 'A3 (297 × 420 mm)'
  | '4R Photo (4" × 6")'
  | 'Custom';

export type TurnaroundOption =
  | 'STANDARD'
  | 'PRIORITY_3H'
  | 'EXPRESS_1H'
  | 'SCHEDULED';

export type ColorMode = 'B&W' | 'FULL_COLOR';
export type DuplexMode = 'SINGLE_SIDED' | 'BACK_TO_BACK';
export type BindingOption = 'NONE' | 'STAPLED' | 'RING_BOUND' | 'SOFTBOUND' | 'HARDBOUND';
export type PaymentMethod = 'CASH';

export interface User {
  userId: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface AuthSession {
  token: string;
  user: User;
}

export interface PrintingService {
  serviceId: string;
  name: string;
  description: string;
  basePrice: number;
  unitLabel: string;
  active: boolean;
}

export interface UploadedFile {
  fileId: string;
  itemId: string;
  fileName: string;
  storagePath: string;
  mimeType: string;
  fileSize: number;
  uploadedAt: string;
}

export interface PrintOptions {
  paperType: PaperType;
  dimensionPreset: DimensionPreset;
  customWidth?: number;
  customHeight?: number;
  customUnit?: 'in' | 'cm' | 'mm';
  colorMode: ColorMode;
  duplexMode: DuplexMode;
  binding: BindingOption;
  pagesPerCopy: number;
}

export interface RequestItem {
  itemId: string;
  requestId: string;
  serviceId: string;
  serviceName?: string;
  copies: number;
  printOptions: PrintOptions;
  notes: string;
  estimatedItemTotal: number;
  files: UploadedFile[];
}

export interface PaymentRecord {
  paymentId: string;
  requestId: string;
  amount: number;
  paidAt: string;
  method: PaymentMethod;
  referenceNo?: string;
  recordedBy?: string;
}

export interface PrintingRequest {
  requestId: string;
  queueCode: string;
  queueOrder: number | null;
  customerId: string;
  customerName: string;
  customerEmail: string;
  submittedAt: string;
  updatedAt: string;
  status: RequestStatus;
  turnaround: TurnaroundOption;
  desiredPickupAt?: string;
  estimatedReadyAt: string;
  pickupInfo: string;
  specialInstructions: string;
  rejectionReason?: string;
  totalEstimatedPrice: number;
  items: RequestItem[];
  paymentRecord?: PaymentRecord | null;
}

export interface BootstrapPayload {
  services: PrintingService[];
  requests: PrintingRequest[];
  users: User[];
}

export const PAPER_MULTIPLIER: Record<PaperType, number> = {
  'Bond Paper 70gsm': 1.0,
  'Bond Paper 80gsm (Thesis Grade)': 1.25,
  'Glossy Photo Paper 200gsm': 3.5,
  'Matte Cardstock 250gsm': 3.0,
  'Parchment Certificate Paper': 2.5,
  'Sticker / Vinyl Sheet': 4.0,
};

export const BINDING_FEE: Record<BindingOption, number> = {
  NONE: 0,
  STAPLED: 5,
  RING_BOUND: 35,
  SOFTBOUND: 80,
  HARDBOUND: 220,
};

export const TURNAROUND_SURCHARGE: Record<TurnaroundOption, number> = {
  STANDARD: 0,
  PRIORITY_3H: 20,
  EXPRESS_1H: 45,
  SCHEDULED: 0,
};

export const TURNAROUND_LABELS: Record<TurnaroundOption, string> = {
  STANDARD: 'Standard Queue (Same Day)',
  PRIORITY_3H: 'Priority Academic (Within 2–3 hrs)',
  EXPRESS_1H: 'Express Rush (Within 1 hr)',
  SCHEDULED: 'Scheduled Date & Time',
};

export const STATUS_LABELS: Record<RequestStatus, string> = {
  SUBMITTED: 'Submitted',
  UNDER_REVIEW: 'Under Review',
  ACCEPTED: 'Accepted',
  REJECTED: 'Rejected',
  QUEUED: 'Queued',
  PROCESSING: 'Now Printing',
  COMPLETED: 'Ready for Pickup',
  PICKED_UP: 'Picked Up & Paid',
};

export function estimateItemPrice(
  basePrice: number,
  copies: number,
  options: PrintOptions
): number {
  const safeCopies = Math.max(1, Number(copies) || 1);
  const safePages = Math.max(1, Number(options.pagesPerCopy) || 1);
  const paperMult = PAPER_MULTIPLIER[options.paperType] ?? 1.0;
  const colorMult = options.colorMode === 'FULL_COLOR' ? 2.2 : 1.0;
  const sizeMult =
    options.dimensionPreset === 'A3 (297 × 420 mm)'
      ? 1.8
      : options.dimensionPreset === 'Legal / Long (8.5" × 13")'
      ? 1.15
      : options.dimensionPreset === '4R Photo (4" × 6")'
      ? 1.5
      : options.dimensionPreset === 'Custom'
      ? 1.4
      : 1.0;
  const duplexDiscount = options.duplexMode === 'BACK_TO_BACK' ? 0.9 : 1.0;
  const perPage = basePrice * paperMult * colorMult * sizeMult * duplexDiscount;
  const printCost = perPage * safePages * safeCopies;
  const bindCost = (BINDING_FEE[options.binding] ?? 0) * safeCopies;
  return Math.round((printCost + bindCost) * 100) / 100;
}

export function formatPHP(amount: number): string {
  return `₱${amount.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
