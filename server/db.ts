import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  PaymentRecord,
  PrintingRequest,
  PrintingService,
  RequestItem,
  RequestStatus,
  UploadedFile,
  User,
} from '../src/types';

export interface StoredUser extends User {
  passwordHash: string;
}

export interface DatabaseState {
  nextTicketNumber: number;
  users: StoredUser[];
  services: PrintingService[];
  requests: PrintingRequest[];
  sessions?: Record<string, string>;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'hannah-print-shop.json');
export const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function sanitizeUser(user: StoredUser): User {
  return {
    userId: user.userId,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

function ensureDirectories() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

function createDefaultUsers(isoOffset: (m: number) => string): StoredUser[] {
  return [
    {
      userId: 'usr-admin-1',
      name: 'Hannah Reyes',
      email: 'admin@hannahprint.ph',
      role: 'ADMIN',
      passwordHash: hashPassword('Admin@123'),
      createdAt: isoOffset(-43200),
    },
    {
      userId: 'usr-staff-1',
      name: 'Marco Villanueva',
      email: 'staff@hannahprint.ph',
      role: 'STAFF',
      passwordHash: hashPassword('Staff@123'),
      createdAt: isoOffset(-20000),
    },
    {
      userId: 'usr-cust-1',
      name: 'Alyssa G. Buiza',
      email: 'customer@hannahprint.ph',
      role: 'CUSTOMER',
      passwordHash: hashPassword('Customer@123'),
      createdAt: isoOffset(-10000),
    },
  ];
}

function createInitialState(): DatabaseState {
  const now = Date.now();
  const isoOffset = (minutesOffset: number) =>
    new Date(now + minutesOffset * 60_000).toISOString();

  const users = createDefaultUsers(isoOffset);

  const services: PrintingService[] = [
    {
      serviceId: 'srv-doc-bw',
      name: 'Document Printing',
      description: 'Crisp laser printing for academic papers, reviewers, and handouts.',
      basePrice: 2.0,
      unitLabel: 'per page',
      active: true,
    },
    {
      serviceId: 'srv-thesis-print',
      name: 'Thesis & Capstone Printing',
      description: 'High-opacity 80gsm thesis print with optional ring, soft, or hard binding.',
      basePrice: 3.0,
      unitLabel: 'per page',
      active: true,
    },
    {
      serviceId: 'srv-photocopy',
      name: 'Photocopy & Scanning',
      description: 'Fast bulk photocopying for forms, laboratory manuals, and references.',
      basePrice: 1.5,
      unitLabel: 'per page',
      active: true,
    },
    {
      serviceId: 'srv-photo-print',
      name: 'Photo & Certificate Printing',
      description: 'Borderless glossy photo sheets, ID packages, and parchment certificates.',
      basePrice: 15.0,
      unitLabel: 'per sheet',
      active: true,
    },
    {
      serviceId: 'srv-poster-a3',
      name: 'Large Format / A3 Poster',
      description: 'High-resolution color prints for flowcharts, defense boards, and flyers.',
      basePrice: 25.0,
      unitLabel: 'per sheet',
      active: true,
    },
  ];

  const requests: PrintingRequest[] = [
    {
      requestId: 'req-101',
      queueCode: 'HPS-101',
      queueOrder: null,
      customerId: 'usr-cust-1',
      customerName: 'Alyssa G. Buiza',
      customerEmail: 'customer@hannahprint.ph',
      submittedAt: isoOffset(-95),
      updatedAt: isoOffset(-15),
      status: 'COMPLETED',
      turnaround: 'PRIORITY_3H',
      estimatedReadyAt: isoOffset(-10),
      pickupInfo: 'Counter 1 · Ready for pickup & in-shop payment',
      specialInstructions: 'Please check Chapter 3 diagrams on pages 24–27 for full color clarity.',
      totalEstimatedPrice: 274.5,
      items: [
        {
          itemId: 'item-101-1',
          requestId: 'req-101',
          serviceId: 'srv-thesis-print',
          serviceName: 'Thesis & Capstone Printing',
          copies: 1,
          printOptions: {
            paperType: 'Bond Paper 80gsm (Thesis Grade)',
            dimensionPreset: 'Letter (8.5" × 11")',
            colorMode: 'FULL_COLOR',
            duplexMode: 'SINGLE_SIDED',
            binding: 'SOFTBOUND',
            pagesPerCopy: 24,
          },
          notes: 'Softbound with clear front acetate cover',
          estimatedItemTotal: 274.5,
          files: [],
        },
      ],
      paymentRecord: null,
    },
    {
      requestId: 'req-102',
      queueCode: 'HPS-102',
      queueOrder: 1,
      customerId: 'usr-cust-2',
      customerName: 'Jhon Paul Arado',
      customerEmail: 'jhonpaularado00@gmail.com',
      submittedAt: isoOffset(-42),
      updatedAt: isoOffset(-6),
      status: 'PROCESSING',
      turnaround: 'EXPRESS_1H',
      estimatedReadyAt: isoOffset(12),
      pickupInfo: 'Printer Station B · Printing in progress',
      specialInstructions: 'Leave 1.5" left margin for ring binding.',
      totalEstimatedPrice: 170.0,
      items: [
        {
          itemId: 'item-102-1',
          requestId: 'req-102',
          serviceId: 'srv-thesis-print',
          serviceName: 'Thesis & Capstone Printing',
          copies: 2,
          printOptions: {
            paperType: 'Bond Paper 80gsm (Thesis Grade)',
            dimensionPreset: 'A4 (210 × 297 mm)',
            colorMode: 'B&W',
            duplexMode: 'SINGLE_SIDED',
            binding: 'RING_BOUND',
            pagesPerCopy: 15,
          },
          notes: 'Black coil ring bind',
          estimatedItemTotal: 125.0,
          files: [],
        },
      ],
      paymentRecord: null,
    },
    {
      requestId: 'req-103',
      queueCode: 'HPS-103',
      queueOrder: 2,
      customerId: 'usr-cust-3',
      customerName: 'Jana Gerola',
      customerEmail: 'jana.gerola@sorsu.edu.ph',
      submittedAt: isoOffset(-22),
      updatedAt: isoOffset(-18),
      status: 'QUEUED',
      turnaround: 'STANDARD',
      estimatedReadyAt: isoOffset(30),
      pickupInfo: 'Queue #2 · Est. 30 mins',
      specialInstructions: 'Print 2 slides per page if possible, otherwise standard portrait.',
      totalEstimatedPrice: 43.2,
      items: [
        {
          itemId: 'item-103-1',
          requestId: 'req-103',
          serviceId: 'srv-doc-bw',
          serviceName: 'Document Printing',
          copies: 2,
          printOptions: {
            paperType: 'Bond Paper 70gsm',
            dimensionPreset: 'Letter (8.5" × 11")',
            colorMode: 'B&W',
            duplexMode: 'BACK_TO_BACK',
            binding: 'STAPLED',
            pagesPerCopy: 12,
          },
          notes: 'Stapled top-left',
          estimatedItemTotal: 43.2,
          files: [],
        },
      ],
      paymentRecord: null,
    },
    {
      requestId: 'req-104',
      queueCode: 'HPS-104',
      queueOrder: null,
      customerId: 'usr-cust-4',
      customerName: 'Hazel Ann Lomero',
      customerEmail: 'hazel.lomero@sorsu.edu.ph',
      submittedAt: isoOffset(-8),
      updatedAt: isoOffset(-8),
      status: 'SUBMITTED',
      turnaround: 'PRIORITY_3H',
      estimatedReadyAt: isoOffset(55),
      pickupInfo: 'Awaiting staff review',
      specialInstructions: 'Use matte cardstock for defense poster prototype.',
      totalEstimatedPrice: 290.0,
      items: [
        {
          itemId: 'item-104-1',
          requestId: 'req-104',
          serviceId: 'srv-poster-a3',
          serviceName: 'Large Format / A3 Poster',
          copies: 2,
          printOptions: {
            paperType: 'Matte Cardstock 250gsm',
            dimensionPreset: 'A3 (297 × 420 mm)',
            colorMode: 'FULL_COLOR',
            duplexMode: 'SINGLE_SIDED',
            binding: 'NONE',
            pagesPerCopy: 1,
          },
          notes: 'No border crop',
          estimatedItemTotal: 270.0,
          files: [],
        },
      ],
      paymentRecord: null,
    },
  ];

  return {
    nextTicketNumber: 105,
    users,
    services,
    requests,
    sessions: {},
  };
}

class PrintShopStore {
  private state: DatabaseState;

  constructor() {
    ensureDirectories();
    if (fs.existsSync(DATA_FILE)) {
      try {
        const raw = fs.readFileSync(DATA_FILE, 'utf-8');
        this.state = JSON.parse(raw) as DatabaseState;
        if (!this.state.sessions) {
          this.state.sessions = {};
        }
        this.ensureSeedCredentials();
      } catch {
        this.state = createInitialState();
        this.persist();
      }
    } else {
      this.state = createInitialState();
      this.persist();
    }
  }

  private ensureSeedCredentials() {
    const defaults = createDefaultUsers((m) => new Date(Date.now() + m * 60_000).toISOString());
    let mutated = false;
    for (const def of defaults) {
      const existing = this.state.users.find(
        (u) => u.userId === def.userId || u.email.toLowerCase() === def.email.toLowerCase()
      );
      if (!existing) {
        this.state.users.push(def);
        mutated = true;
      } else {
        if (existing.email !== def.email) {
          existing.email = def.email;
          mutated = true;
        }
        if (!existing.passwordHash) {
          existing.passwordHash = def.passwordHash;
          mutated = true;
        }
      }
    }
    if (mutated) this.persist();
  }

  private persist() {
    ensureDirectories();
    const tmpFile = `${DATA_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(this.state, null, 2), 'utf-8');
    fs.renameSync(tmpFile, DATA_FILE);
  }

  authenticateUser(email: string, password: string): User | null {
    const normalized = email.trim().toLowerCase();
    const found = this.state.users.find((u) => u.email.toLowerCase() === normalized);
    if (!found || !found.passwordHash) return null;
    if (!verifyPassword(password, found.passwordHash)) return null;
    return sanitizeUser(found);
  }

  registerCustomer(name: string, email: string, password: string): { user?: User; error?: string } {
    const normalized = email.trim().toLowerCase();
    const exists = this.state.users.some((u) => u.email.toLowerCase() === normalized);
    if (exists) {
      return { error: 'An account with this email address already exists.' };
    }
    const created: StoredUser = {
      userId: `usr-${Date.now()}`,
      name: name.trim(),
      email: normalized,
      role: 'CUSTOMER',
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };
    this.state.users.push(created);
    this.persist();
    return { user: sanitizeUser(created) };
  }

  isEmailRegistered(email: string): boolean {
    const normalized = email.trim().toLowerCase();
    return this.state.users.some((u) => u.email.toLowerCase() === normalized);
  }

  getUserById(userId: string): User | null {
    const found = this.state.users.find((u) => u.userId === userId);
    return found ? sanitizeUser(found) : null;
  }

  createSession(userId: string): string {
    const token = crypto.randomBytes(24).toString('hex');
    if (!this.state.sessions) {
      this.state.sessions = {};
    }
    this.state.sessions[token] = userId;
    this.persist();
    return token;
  }

  getUserIdBySession(token: string): string | null {
    if (!token || !this.state.sessions) return null;
    return this.state.sessions[token] || null;
  }

  deleteSession(token: string): void {
    if (!token || !this.state.sessions) return;
    if (this.state.sessions[token]) {
      delete this.state.sessions[token];
      this.persist();
    }
  }

  deleteUserSessions(userId: string): void {
    if (!this.state.sessions) return;
    let changed = false;
    for (const [token, uid] of Object.entries(this.state.sessions)) {
      if (uid === userId) {
        delete this.state.sessions[token];
        changed = true;
      }
    }
    if (changed) {
      this.persist();
    }
  }

  getBootstrap() {
    return {
      services: [...this.state.services],
      requests: [...this.state.requests].sort(
        (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
      ),
      users: this.state.users.map(sanitizeUser),
    };
  }

  getServices() {
    return [...this.state.services];
  }

  getRequests() {
    return [...this.state.requests].sort(
      (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
    );
  }

  getUsers(): User[] {
    return this.state.users.map(sanitizeUser);
  }

  findFileById(fileId: string): UploadedFile | null {
    for (const req of this.state.requests) {
      for (const item of req.items) {
        const found = item.files.find((f) => f.fileId === fileId);
        if (found) return found;
      }
    }
    return null;
  }

  isFileAttachedToRequest(storageName: string): boolean {
    for (const req of this.state.requests) {
      for (const item of req.items) {
        if (item.files.some((f) => f.storagePath === storageName || f.fileId === storageName)) {
          return true;
        }
      }
    }
    return false;
  }

  createRequest(input: {
    actorUserId?: string;
    customerName: string;
    customerEmail: string;
    turnaround: PrintingRequest['turnaround'];
    desiredPickupAt?: string;
    specialInstructions: string;
    totalEstimatedPrice: number;
    items: RequestItem[];
  }): PrintingRequest {
    const now = new Date();
    const ticketNum = this.state.nextTicketNumber++;
    const queueCode = `HPS-${ticketNum}`;

    let existingUser = input.actorUserId
      ? this.state.users.find((u) => u.userId === input.actorUserId)
      : undefined;
    if (!existingUser) {
      existingUser = this.state.users.find(
        (u) => u.email.toLowerCase() === input.customerEmail.toLowerCase()
      );
    }
    if (!existingUser) {
      existingUser = {
        userId: `usr-${Date.now()}`,
        name: input.customerName,
        email: input.customerEmail,
        role: 'CUSTOMER',
        passwordHash: hashPassword('Customer@123'),
        createdAt: now.toISOString(),
      };
      this.state.users.push(existingUser);
    }

    const activeQueueCount = this.state.requests.filter(
      (r) => r.status === 'QUEUED' || r.status === 'PROCESSING'
    ).length;

    const leadMinutes =
      input.turnaround === 'EXPRESS_1H'
        ? 35 + activeQueueCount * 5
        : input.turnaround === 'PRIORITY_3H'
        ? 60 + activeQueueCount * 10
        : 90 + activeQueueCount * 15;

    const estimatedReadyAt =
      input.turnaround === 'SCHEDULED' && input.desiredPickupAt
        ? new Date(input.desiredPickupAt).toISOString()
        : new Date(now.getTime() + leadMinutes * 60_000).toISOString();

    const newRequest: PrintingRequest = {
      requestId: `req-${ticketNum}-${Date.now()}`,
      queueCode,
      queueOrder: null,
      customerId: existingUser.userId,
      customerName: input.customerName,
      customerEmail: input.customerEmail,
      submittedAt: now.toISOString(),
      updatedAt: now.toISOString(),
      status: 'SUBMITTED',
      turnaround: input.turnaround,
      desiredPickupAt: input.desiredPickupAt,
      estimatedReadyAt,
      pickupInfo: 'Submitted online · Waiting for shop staff review',
      specialInstructions: input.specialInstructions,
      totalEstimatedPrice: input.totalEstimatedPrice,
      items: input.items,
      paymentRecord: null,
    };

    this.state.requests.unshift(newRequest);
    this.persist();
    return newRequest;
  }

  updateRequestStatus(
    requestId: string,
    nextStatus: RequestStatus,
    options?: { rejectionReason?: string; pickupInfo?: string }
  ): PrintingRequest | null {
    const req = this.state.requests.find((r) => r.requestId === requestId);
    if (!req) return null;

    if (req.status === 'PICKED_UP' && nextStatus !== 'PICKED_UP') {
      return null;
    }

    const now = new Date().toISOString();
    req.status = nextStatus;
    req.updatedAt = now;

    if (nextStatus === 'REJECTED') {
      req.queueOrder = null;
      this.normalizeQueueOrders();
      req.rejectionReason = options?.rejectionReason?.trim() || 'Please verify document formatting and resubmit.';
      req.pickupInfo = 'Request declined by staff';
    } else if (nextStatus === 'UNDER_REVIEW') {
      req.queueOrder = null;
      req.rejectionReason = undefined;
      this.normalizeQueueOrders();
      req.pickupInfo = options?.pickupInfo || 'Staff is reviewing uploaded files and print specifications';
    } else if (nextStatus === 'ACCEPTED' || nextStatus === 'QUEUED') {
      req.status = 'QUEUED';
      req.rejectionReason = undefined;
      if (req.queueOrder === null) {
        const maxOrder = this.state.requests.reduce(
          (max, item) => (item.queueOrder !== null && item.queueOrder > max ? item.queueOrder : max),
          0
        );
        req.queueOrder = maxOrder + 1;
      }
      req.pickupInfo = options?.pickupInfo || `Queue #${req.queueOrder} · Waiting for printer turn`;
    } else if (nextStatus === 'PROCESSING') {
      req.rejectionReason = undefined;
      if (req.queueOrder === null) {
        req.queueOrder = 1;
      }
      req.pickupInfo = options?.pickupInfo || 'Currently printing at Hannah Printing Shop';
    } else if (nextStatus === 'COMPLETED') {
      req.queueOrder = null;
      this.normalizeQueueOrders();
      req.pickupInfo =
        options?.pickupInfo || 'Ready at Counter 1 · Pay cash upon pickup';
    } else if (nextStatus === 'PICKED_UP') {
      req.queueOrder = null;
      this.normalizeQueueOrders();
      req.pickupInfo = options?.pickupInfo || 'Collected & paid at shop counter';
    }

    this.persist();
    return req;
  }

  cancelCustomerRequest(
    requestId: string,
    actorUserId: string,
    actorEmail: string
  ): { request?: PrintingRequest; error?: string; status?: number } {
    const req = this.state.requests.find((r) => r.requestId === requestId);
    if (!req) {
      return { status: 404, error: 'Print request not found.' };
    }
    const isOwner =
      req.customerId === actorUserId ||
      req.customerEmail.toLowerCase() === actorEmail.trim().toLowerCase();
    if (!isOwner) {
      return { status: 403, error: 'You can only cancel your own print requests.' };
    }
    if (req.status !== 'SUBMITTED' && req.status !== 'UNDER_REVIEW') {
      return {
        status: 409,
        error: 'Only requests awaiting review can be cancelled online. Please ask shop staff for assistance.',
      };
    }

    req.status = 'REJECTED';
    req.queueOrder = null;
    req.rejectionReason = 'Cancelled by customer';
    req.pickupInfo = 'Cancelled by customer';
    req.updatedAt = new Date().toISOString();
    this.persist();
    return { request: req };
  }

  private normalizeQueueOrders() {
    const queued = this.state.requests
      .filter((r) => r.status === 'QUEUED')
      .sort((a, b) => (a.queueOrder ?? 999) - (b.queueOrder ?? 999));
    queued.forEach((r, idx) => {
      r.queueOrder = idx + 1;
    });
  }

  reorderQueue(requestId: string, direction: 'UP' | 'DOWN'): PrintingRequest[] {
    const queued = this.state.requests
      .filter((r) => r.status === 'QUEUED')
      .sort((a, b) => (a.queueOrder ?? 999) - (b.queueOrder ?? 999));
    const idx = queued.findIndex((r) => r.requestId === requestId);
    if (idx === -1) return this.getRequests();

    const targetIdx = direction === 'UP' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= queued.length) return this.getRequests();

    const temp = queued[idx];
    queued[idx] = queued[targetIdx];
    queued[targetIdx] = temp;
    queued.forEach((r, i) => {
      r.queueOrder = i + 1;
      r.pickupInfo = `Queue #${i + 1} · Waiting for printer turn`;
      r.updatedAt = new Date().toISOString();
    });

    this.persist();
    return this.getRequests();
  }

  recordPayment(
    requestId: string,
    payload: { amount: number; method: PaymentRecord['method']; referenceNo?: string; recordedBy?: string }
  ): PrintingRequest | null {
    const req = this.state.requests.find((r) => r.requestId === requestId);
    if (!req) return null;

    const now = new Date().toISOString();
    req.paymentRecord = {
      paymentId: `pay-${Date.now()}`,
      requestId,
      amount: payload.amount,
      paidAt: now,
      method: payload.method,
      referenceNo: payload.referenceNo,
      recordedBy: payload.recordedBy || 'Shop Staff',
    };
    req.status = 'PICKED_UP';
    req.queueOrder = null;
    req.updatedAt = now;
    req.pickupInfo = `Collected & paid via ${payload.method} at counter`;
    this.normalizeQueueOrders();
    this.persist();
    return req;
  }

  upsertService(service: Omit<PrintingService, 'serviceId'> & { serviceId?: string }): PrintingService {
    if (service.serviceId) {
      const existing = this.state.services.find((s) => s.serviceId === service.serviceId);
      if (existing) {
        existing.name = service.name;
        existing.description = service.description;
        existing.basePrice = service.basePrice;
        existing.unitLabel = service.unitLabel;
        existing.active = service.active;
        this.persist();
        return existing;
      }
    }
    const created: PrintingService = {
      serviceId: `srv-${Date.now()}`,
      name: service.name,
      description: service.description,
      basePrice: service.basePrice,
      unitLabel: service.unitLabel,
      active: service.active,
    };
    this.state.services.push(created);
    this.persist();
    return created;
  }

  deleteService(serviceId: string): boolean {
    const idx = this.state.services.findIndex((s) => s.serviceId === serviceId);
    if (idx === -1) return false;
    this.state.services.splice(idx, 1);
    this.persist();
    return true;
  }

  upsertUser(
    user: Omit<User, 'userId' | 'createdAt'> & { userId?: string; password?: string }
  ): { user?: User; error?: string; status?: number } {
    const normalizedEmail = user.email.trim().toLowerCase();
    const duplicate = this.state.users.find(
      (u) => u.email.toLowerCase() === normalizedEmail && u.userId !== user.userId
    );
    if (duplicate) {
      return {
        status: 409,
        error: 'An account with this email address already exists.',
      };
    }

    if (user.userId) {
      const existing = this.state.users.find((u) => u.userId === user.userId);
      if (!existing) {
        return { status: 404, error: 'User account not found.' };
      }
      if (existing.role === 'ADMIN' && user.role !== 'ADMIN') {
        const adminCount = this.state.users.filter((u) => u.role === 'ADMIN').length;
        if (adminCount <= 1) {
          return {
            status: 400,
            error: 'At least one Administrator account must remain active.',
          };
        }
      }
      existing.name = user.name.trim();
      existing.email = normalizedEmail;
      existing.role = user.role;
      if (user.password) {
        existing.passwordHash = hashPassword(user.password);
      }
      this.persist();
      return { user: sanitizeUser(existing) };
    }

    const created: StoredUser = {
      userId: `usr-${Date.now()}`,
      name: user.name.trim(),
      email: normalizedEmail,
      role: user.role,
      passwordHash: hashPassword(user.password || 'Print@123'),
      createdAt: new Date().toISOString(),
    };
    this.state.users.push(created);
    this.persist();
    return { user: sanitizeUser(created) };
  }

  deleteUser(userId: string): { ok?: boolean; error?: string; status?: number } {
    const idx = this.state.users.findIndex((u) => u.userId === userId);
    if (idx === -1) {
      return { status: 404, error: 'User account not found.' };
    }
    const target = this.state.users[idx];
    if (target.role === 'ADMIN') {
      const adminCount = this.state.users.filter((u) => u.role === 'ADMIN').length;
      if (adminCount <= 1) {
        return {
          status: 400,
          error: 'Cannot delete the last remaining Administrator account.',
        };
      }
    }
    this.state.users.splice(idx, 1);
    this.deleteUserSessions(userId);
    this.persist();
    return { ok: true };
  }
}

export const db = new PrintShopStore();
