import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import http from 'http';
import multer from 'multer';
import nodemailer from 'nodemailer';
import os from 'os';
import path from 'path';
import fs from 'fs';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import { db, UPLOADS_DIR } from './server/db';
import {
  TURNAROUND_SURCHARGE,
  estimateItemPrice,
  type PrintingRequest,
  type RequestItem,
  type RequestStatus,
} from './src/types';

const PORT = Number(process.env.PORT) || 3000;
const OTP_EXPIRY_MS = 10 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 30 * 1000;
const OTP_MAX_ATTEMPTS = 5;

interface PendingOtpRecord {
  name: string;
  email: string;
  password: string;
  otpHash: string;
  expiresAt: number;
  lastSentAt: number;
  attempts: number;
}

function hashOtp(email: string, otp: string): string {
  return crypto.createHash('sha256').update(`${email.toLowerCase()}:${otp}`).digest('hex');
}

function isRealEnvValue(value: string | undefined): boolean {
  const trimmed = value?.trim() || '';
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (lower === '123' || lower === 'test' || lower === 'changeme' || trimmed.startsWith('MY_')) {
    return false;
  }
  return true;
}

function isBrevoConfigured(): boolean {
  return Boolean(
    isRealEnvValue(process.env.BREVO_API_KEY) &&
      isRealEnvValue(process.env.BREVO_SENDER_EMAIL)
  );
}

async function sendOtpViaBrevo(
  recipientEmail: string,
  recipientName: string,
  otp: string
): Promise<void> {
  const apiKey = process.env.BREVO_API_KEY!.trim();
  const senderEmail = process.env.BREVO_SENDER_EMAIL!.trim();
  const senderName =
    process.env.BREVO_SENDER_NAME?.trim() || 'Hannah Printing Shop';
  const safeHtmlName = recipientName
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'api-key': apiKey,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      sender: {
        name: senderName,
        email: senderEmail,
      },
      to: [{ email: recipientEmail, name: recipientName }],
      subject: `Hannah Printing Shop — Your Verification Code (${otp})`,
      textContent: `Hello ${recipientName},\n\nYour Hannah Printing Shop email verification code is: ${otp}\n\nThis code expires in 10 minutes. If you did not request an account, you can ignore this email.\n\n— Hannah Enterprises · Bulan, Sorsogon`,
      htmlContent: `
        <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; color: #1e293b;">
          <h2 style="margin-bottom: 8px; color: #0f172a;">Verify your email address</h2>
          <p style="font-size: 14px; color: #475569;">Hello ${safeHtmlName}, use the 6-digit code below to finish creating your Hannah Printing Shop customer account:</p>
          <div style="margin: 20px 0; padding: 16px; border-radius: 10px; background: #f8fafc; border: 1px solid #e2e8f0; text-align: center;">
            <span style="font-family: monospace; font-size: 28px; font-weight: 700; letter-spacing: 6px; color: #0f172a;">${otp}</span>
          </div>
          <p style="font-size: 12px; color: #64748b;">This verification code expires in 10 minutes.</p>
        </div>
      `,
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Brevo API error (${response.status}): ${errorBody}`);
  }
}

function isSmtpConfigured(): boolean {
  if (isBrevoConfigured()) return false;
  const host = process.env.SMTP_HOST?.trim() || '';
  return (
    isRealEnvValue(host) &&
    host.includes('.') &&
    isRealEnvValue(process.env.SMTP_USER) &&
    isRealEnvValue(process.env.SMTP_PASS)
  );
}

async function deliverOtpEmail(
  recipientEmail: string,
  recipientName: string,
  otp: string
): Promise<void> {
  if (isBrevoConfigured()) {
    await sendOtpViaBrevo(recipientEmail, recipientName, otp);
    return;
  }

  if (!isSmtpConfigured()) {
    throw new Error(
      'Email sending is not configured yet. Add BREVO_API_KEY and BREVO_SENDER_EMAIL (or SMTP credentials) to send OTP codes to user emails.'
    );
  }

  const host = process.env.SMTP_HOST!.trim();
  const parsedPort = Number(process.env.SMTP_PORT);
  const port = Number.isFinite(parsedPort) && parsedPort > 0 && parsedPort !== 123 ? parsedPort : 587;
  const rawPass = process.env.SMTP_PASS!.trim();
  const pass = host.toLowerCase().includes('gmail') ? rawPass.replace(/\s+/g, '') : rawPass;

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: {
      user: process.env.SMTP_USER!.trim(),
      pass,
    },
  });

  const smtpFromRaw = process.env.SMTP_FROM?.trim();
  const fromAddress = isRealEnvValue(smtpFromRaw)
    ? smtpFromRaw!
    : `Hannah Printing Shop <${process.env.SMTP_USER!.trim()}>`;
  const safeHtmlName = recipientName
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  await transporter.sendMail({
    from: fromAddress,
    to: recipientEmail,
    subject: `Hannah Printing Shop — Your Verification Code (${otp})`,
    text: `Hello ${recipientName},\n\nYour Hannah Printing Shop email verification code is: ${otp}\n\nThis code expires in 10 minutes. If you did not request an account, you can ignore this email.\n\n— Hannah Enterprises · Bulan, Sorsogon`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; color: #1e293b;">
        <h2 style="margin-bottom: 8px; color: #0f172a;">Verify your email address</h2>
        <p style="font-size: 14px; color: #475569;">Hello ${safeHtmlName}, use the 6-digit code below to finish creating your Hannah Printing Shop customer account:</p>
        <div style="margin: 20px 0; padding: 16px; border-radius: 10px; background: #f8fafc; border: 1px solid #e2e8f0; text-align: center;">
          <span style="font-family: monospace; font-size: 28px; font-weight: 700; letter-spacing: 6px; color: #0f172a;">${otp}</span>
        </div>
        <p style="font-size: 12px; color: #64748b;">This verification code expires in 10 minutes.</p>
      </div>
    `,
  });
}

const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.ppt',
  '.pptx',
  '.xls',
  '.xlsx',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.tiff',
  '.tif',
  '.txt',
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const unique = `file-${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`;
    cb(null, unique);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50 MB per file
    files: 10,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_EXTENSIONS.has(ext)) {
      cb(null, true);
    } else {
      cb(
        new Error(
          `Unsupported file type (${ext || file.mimetype}). Accepted: PDF, DOCX, PPTX, PNG, JPG, TIFF.`
        )
      );
    }
  },
});

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const reqPath = (request.url || '').split('?')[0];
    if (reqPath === '/ws') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  function broadcastSync(eventType: string, payload?: unknown) {
    const message = JSON.stringify({
      type: eventType,
      payload,
      bootstrap: db.getBootstrap(),
      timestamp: new Date().toISOString(),
    });
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    }
  }

  wss.on('connection', (socket) => {
    socket.send(
      JSON.stringify({
        type: 'init',
        bootstrap: db.getBootstrap(),
        timestamp: new Date().toISOString(),
      })
    );
  });

  // Short-lived pending OTP registrations + persisted sessions in db
  const pendingOtps = new Map<string, PendingOtpRecord>();

  function getAuthenticatedUser(req: express.Request) {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) return null;
    const userId = db.getUserIdBySession(token);
    if (!userId) return null;
    return db.getUserById(userId);
  }

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, shop: 'Hannah Printing Shop' });
  });

  // Network URLs for opening the app on mobile phones over the same Wi-Fi
  app.get('/api/network-info', (_req, res) => {
    const rawIps: string[] = [];
    const nets = os.networkInterfaces();
    for (const ifaceList of Object.values(nets)) {
      for (const iface of ifaceList || []) {
        if (iface.family === 'IPv4' && !iface.internal && !iface.address.startsWith('169.254.')) {
          rawIps.push(iface.address);
        }
      }
    }
    rawIps.sort((a, b) => {
      const score = (ip: string) => (ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : 2);
      return score(a) - score(b);
    });
    const networkUrls = rawIps.map((ip) => `http://${ip}:${PORT}`);
    res.json({
      port: PORT,
      localUrl: `http://localhost:${PORT}`,
      networkUrls,
      appUrl: process.env.APP_URL?.trim() || null,
    });
  });

  // Authentication endpoints
  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body as { email?: string; password?: string };
    if (!email?.trim() || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }
    const user = db.authenticateUser(email, password);
    if (!user) {
      res.status(401).json({ error: 'Invalid email or password. Please check your credentials.' });
      return;
    }
    const token = db.createSession(user.userId);
    res.json({ token, user });
  });

  app.post('/api/auth/register/request-otp', async (req, res) => {
    const { name, email, password } = req.body as {
      name?: string;
      email?: string;
      password?: string;
    };

    const cleanName = name?.trim() || '';
    const normalizedEmail = email?.trim().toLowerCase() || '';
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (cleanName.length < 2 || !emailPattern.test(normalizedEmail) || !password || password.length < 6) {
      res.status(400).json({
        error: 'Please enter your full name, a valid email address, and a password of at least 6 characters.',
      });
      return;
    }

    if (db.isEmailRegistered(normalizedEmail)) {
      res.status(409).json({ error: 'An account with this email address already exists.' });
      return;
    }

    const existing = pendingOtps.get(normalizedEmail);
    const now = Date.now();
    if (existing && now - existing.lastSentAt < OTP_RESEND_COOLDOWN_MS) {
      const waitSeconds = Math.ceil((OTP_RESEND_COOLDOWN_MS - (now - existing.lastSentAt)) / 1000);
      res.status(429).json({
        error: `Please wait ${waitSeconds}s before requesting another verification code.`,
      });
      return;
    }

    if (!isSmtpConfigured() && !isBrevoConfigured()) {
      res.status(503).json({
        error:
          'Email sending is not configured yet. Add BREVO_API_KEY and BREVO_SENDER_EMAIL (or SMTP credentials) in .env to send OTP codes directly to your email.',
      });
      return;
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    pendingOtps.set(normalizedEmail, {
      name: cleanName,
      email: normalizedEmail,
      password,
      otpHash: hashOtp(normalizedEmail, otp),
      expiresAt: now + OTP_EXPIRY_MS,
      lastSentAt: now,
      attempts: 0,
    });

    try {
      await deliverOtpEmail(normalizedEmail, cleanName, otp);
      res.json({
        ok: true,
        email: normalizedEmail,
        expiresInSeconds: OTP_EXPIRY_MS / 1000,
      });
    } catch (err) {
      pendingOtps.delete(normalizedEmail);
      res.status(500).json({
        error:
          err instanceof Error
            ? `Unable to send verification email: ${err.message}`
            : 'Unable to send verification email.',
      });
    }
  });

  app.post('/api/auth/register/verify-otp', (req, res) => {
    const { email, otp } = req.body as { email?: string; otp?: string };
    const normalizedEmail = email?.trim().toLowerCase() || '';
    const cleanOtp = otp?.trim() || '';

    if (!normalizedEmail || !/^\d{6}$/.test(cleanOtp)) {
      res.status(400).json({ error: 'Please enter the 6-digit verification code sent to your email.' });
      return;
    }

    const pending = pendingOtps.get(normalizedEmail);
    if (!pending) {
      res.status(400).json({
        error: 'No active verification code found for this email. Please request a new code.',
      });
      return;
    }

    if (Date.now() > pending.expiresAt) {
      pendingOtps.delete(normalizedEmail);
      res.status(400).json({
        error: 'Your verification code has expired. Please request a new code.',
      });
      return;
    }

    if (pending.attempts >= OTP_MAX_ATTEMPTS) {
      pendingOtps.delete(normalizedEmail);
      res.status(429).json({
        error: 'Too many invalid verification attempts. Please request a new code.',
      });
      return;
    }

    const candidateBuf = Buffer.from(hashOtp(normalizedEmail, cleanOtp), 'hex');
    const expectedBuf = Buffer.from(pending.otpHash, 'hex');
    const isMatch =
      candidateBuf.length === expectedBuf.length && crypto.timingSafeEqual(candidateBuf, expectedBuf);

    if (!isMatch) {
      pending.attempts += 1;
      const remaining = OTP_MAX_ATTEMPTS - pending.attempts;
      if (remaining <= 0) {
        pendingOtps.delete(normalizedEmail);
        res.status(429).json({
          error: 'Too many invalid attempts. Please request a new code.',
        });
        return;
      }
      res.status(400).json({
        error: `Invalid verification code. ${remaining} ${remaining === 1 ? 'attempt' : 'attempts'} remaining.`,
      });
      return;
    }

    pendingOtps.delete(normalizedEmail);
    const result = db.registerCustomer(pending.name, pending.email, pending.password);
    if (result.error || !result.user) {
      res.status(409).json({ error: result.error || 'Unable to create account.' });
      return;
    }

    const token = db.createSession(result.user.userId);
    broadcastSync('users:updated', result.user);
    res.status(201).json({ token, user: result.user });
  });

  app.post('/api/auth/register', (_req, res) => {
    res.status(400).json({
      error: 'Email OTP verification is required to create an account.',
    });
  });

  app.get('/api/auth/me', (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Session expired or invalid.' });
      return;
    }
    res.json({ user });
  });

  app.post('/api/auth/logout', (req, res) => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (token) db.deleteSession(token);
    res.json({ ok: true });
  });

  // Bootstrap initial data
  app.get('/api/bootstrap', (_req, res) => {
    res.json(db.getBootstrap());
  });

  // Upload files privately to disk (Customers only)
  app.post('/api/upload', (req, res) => {
    const actor = getAuthenticatedUser(req);
    if (!actor || actor.role !== 'CUSTOMER') {
      res.status(403).json({
        error: 'Only customer accounts can upload print files.',
      });
      return;
    }
    upload.array('files', 10)(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'File upload failed.' });
        return;
      }
      const files = (req.files as Express.Multer.File[]) || [];
      if (files.length === 0) {
        res.status(400).json({ error: 'Please select at least one file to upload.' });
        return;
      }
      const uploaded = files.map((file) => ({
        fileId: path.parse(file.filename).name,
        itemId: '',
        fileName: file.originalname,
        storagePath: file.filename,
        mimeType: file.mimetype || 'application/octet-stream',
        fileSize: file.size,
        uploadedAt: new Date().toISOString(),
      }));
      res.status(201).json({ files: uploaded });
    });
  });

  // Remove an unsubmitted uploaded file from private storage (Customers only)
  app.delete('/api/upload/:storageName', (req, res) => {
    const actor = getAuthenticatedUser(req);
    if (!actor || actor.role !== 'CUSTOMER') {
      res.status(403).json({ error: 'Only customer accounts can remove draft uploaded files.' });
      return;
    }
    const safeName = path.basename(req.params.storageName || '');
    if (!safeName || safeName === '.' || safeName === '..') {
      res.status(400).json({ error: 'Invalid file identifier.' });
      return;
    }
    if (db.isFileAttachedToRequest(safeName)) {
      res.status(409).json({ error: 'Cannot delete a file already attached to a submitted request.' });
      return;
    }
    const fullPath = path.resolve(UPLOADS_DIR, safeName);
    if (!fullPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid storage path.' });
      return;
    }
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
    res.json({ ok: true });
  });

  // Stream uploaded file from private storage
  app.get('/api/files/:storageName', (req, res) => {
    const safeName = path.basename(req.params.storageName || '');
    const fullPath = path.resolve(UPLOADS_DIR, safeName);
    if (!fullPath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(fullPath)) {
      res.status(404).json({ error: 'Uploaded file not found in private storage.' });
      return;
    }

    const allRequests = db.getRequests();
    let originalName = safeName;
    let mimeType = 'application/octet-stream';
    for (const r of allRequests) {
      for (const item of r.items) {
        const match = item.files.find((f) => f.storagePath === safeName || f.fileId === safeName);
        if (match) {
          originalName = match.fileName;
          mimeType = match.mimeType;
          break;
        }
      }
    }

    res.setHeader('Content-Type', mimeType);
    const disposition = req.query.download === '1' ? 'attachment' : 'inline';
    res.setHeader('Content-Disposition', `${disposition}; filename="${encodeURIComponent(originalName)}"`);
    fs.createReadStream(fullPath).pipe(res);
  });

  // Create printing request (Customers only)
  app.post('/api/requests', (req, res) => {
    const actor = getAuthenticatedUser(req);
    if (!actor || actor.role !== 'CUSTOMER') {
      res.status(403).json({
        error: 'Only customer accounts can submit printing requests.',
      });
      return;
    }
    try {
      const {
        customerName,
        customerEmail,
        turnaround,
        desiredPickupAt,
        specialInstructions,
        items,
      } = req.body as {
        customerName?: string;
        customerEmail?: string;
        turnaround?: PrintingRequest['turnaround'];
        desiredPickupAt?: string;
        specialInstructions?: string;
        items?: Array<{
          serviceId: string;
          copies: number;
          printOptions: RequestItem['printOptions'];
          notes?: string;
          files?: RequestItem['files'];
        }>;
      };

      if (!customerName?.trim()) {
        res.status(400).json({ error: 'Customer full name is required.' });
        return;
      }
      if (!customerEmail?.trim() || !customerEmail.includes('@')) {
        res.status(400).json({ error: 'A valid email address is required for status updates.' });
        return;
      }
      if (!Array.isArray(items) || items.length === 0) {
        res.status(400).json({ error: 'At least one print item must be included in your request.' });
        return;
      }

      const services = db.getServices();
      const validatedItems: RequestItem[] = [];
      let itemsSubtotal = 0;

      for (let i = 0; i < items.length; i++) {
        const raw = items[i];
        const svc = services.find((s) => s.serviceId === raw.serviceId);
        if (!svc) {
          res.status(400).json({ error: `Invalid printing service selected on item ${i + 1}.` });
          return;
        }
        if (!raw.files || raw.files.length === 0) {
          res.status(400).json({
            error: `Please upload at least one document or image file for "${svc.name}".`,
          });
          return;
        }
        if (raw.printOptions.dimensionPreset === 'Custom') {
          const w = Number(raw.printOptions.customWidth);
          const h = Number(raw.printOptions.customHeight);
          if (!w || w <= 0 || !h || h <= 0) {
            res.status(400).json({
              error: `Please enter valid positive custom width and height dimensions for item ${i + 1}.`,
            });
            return;
          }
        }

        const itemId = `item-${Date.now()}-${i}`;
        const estimatedItemTotal = estimateItemPrice(svc.basePrice, raw.copies, raw.printOptions);
        itemsSubtotal += estimatedItemTotal;

        validatedItems.push({
          itemId,
          requestId: '',
          serviceId: svc.serviceId,
          serviceName: svc.name,
          copies: Math.max(1, Number(raw.copies) || 1),
          printOptions: raw.printOptions,
          notes: (raw.notes || '').trim(),
          estimatedItemTotal,
          files: raw.files.map((f) => ({
            ...f,
            storagePath: path.basename(f.storagePath),
            itemId,
          })),
        });
      }

      const selectedTurnaround = turnaround || 'STANDARD';
      if (selectedTurnaround === 'SCHEDULED' && !desiredPickupAt) {
        res.status(400).json({ error: 'Please specify a desired pickup date and time.' });
        return;
      }

      const surcharge = TURNAROUND_SURCHARGE[selectedTurnaround] ?? 0;
      const totalEstimatedPrice = Math.round((itemsSubtotal + surcharge) * 100) / 100;

      const created = db.createRequest({
        actorUserId: actor.userId,
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        turnaround: selectedTurnaround,
        desiredPickupAt,
        specialInstructions: (specialInstructions || '').trim(),
        totalEstimatedPrice,
        items: validatedItems,
      });

      broadcastSync('request:created', created);
      res.status(201).json({ request: created });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Unable to submit print request.',
      });
    }
  });

  // Cancel own pending print request (Customers only)
  app.post('/api/requests/:id/cancel', (req, res) => {
    const actor = getAuthenticatedUser(req);
    if (!actor || actor.role !== 'CUSTOMER') {
      res.status(403).json({
        error: 'Only customer accounts can cancel their own pending print requests.',
      });
      return;
    }

    const result = db.cancelCustomerRequest(req.params.id, actor.userId, actor.email);
    if (result.error || !result.request) {
      res.status(result.status || 400).json({ error: result.error || 'Unable to cancel request.' });
      return;
    }

    broadcastSync('request:updated', result.request);
    res.json({ request: result.request });
  });

  // Update request status (Shop Staff only)
  app.patch('/api/requests/:id/status', (req, res) => {
    const actor = getAuthenticatedUser(req);
    if (!actor || actor.role !== 'STAFF') {
      res.status(403).json({
        error: 'Only shop staff can process and update print requests.',
      });
      return;
    }
    const { status, rejectionReason, pickupInfo } = req.body as {
      status?: RequestStatus;
      rejectionReason?: string;
      pickupInfo?: string;
    };
    if (!status) {
      res.status(400).json({ error: 'Target status is required.' });
      return;
    }

    const updated = db.updateRequestStatus(req.params.id, status, {
      rejectionReason,
      pickupInfo,
    });
    if (!updated) {
      res.status(404).json({ error: 'Print request not found.' });
      return;
    }
    broadcastSync('request:updated', updated);
    res.json({ request: updated });
  });

  // Reorder queued request (Shop Staff only)
  app.patch('/api/requests/:id/reorder', (req, res) => {
    const actor = getAuthenticatedUser(req);
    if (!actor || actor.role !== 'STAFF') {
      res.status(403).json({
        error: 'Only shop staff can reorder the print queue.',
      });
      return;
    }
    const { direction } = req.body as { direction?: 'UP' | 'DOWN' };
    if (direction !== 'UP' && direction !== 'DOWN') {
      res.status(400).json({ error: 'Direction must be UP or DOWN.' });
      return;
    }
    const requests = db.reorderQueue(req.params.id, direction);
    broadcastSync('queue:reordered', { requestId: req.params.id });
    res.json({ requests });
  });

  // Record in-shop payment and mark picked up (Shop Staff only)
  app.post('/api/requests/:id/payment', (req, res) => {
    const actor = getAuthenticatedUser(req);
    if (!actor || actor.role !== 'STAFF') {
      res.status(403).json({
        error: 'Only shop staff can confirm pickup and record payments.',
      });
      return;
    }
    const { amount, referenceNo, recordedBy } = req.body as {
      amount?: number;
      method?: 'CASH';
      referenceNo?: string;
      recordedBy?: string;
    };
    if (typeof amount !== 'number' || amount < 0) {
      res.status(400).json({ error: 'Valid payment amount is required.' });
      return;
    }

    const updated = db.recordPayment(req.params.id, {
      amount,
      method: 'CASH',
      referenceNo,
      recordedBy: recordedBy?.trim() || actor.name,
    });
    if (!updated) {
      res.status(404).json({ error: 'Print request not found.' });
      return;
    }
    broadcastSync('payment:recorded', updated);
    res.json({ request: updated });
  });

  // Admin: upsert printing service
  app.post('/api/services', (req, res) => {
    const actor = getAuthenticatedUser(req);
    if (!actor || actor.role !== 'ADMIN') {
      res.status(403).json({ error: 'Administrator access required.' });
      return;
    }
    const { serviceId, name, description, basePrice, unitLabel, active } = req.body;
    if (!name?.trim() || typeof basePrice !== 'number' || Number.isNaN(basePrice) || basePrice < 0) {
      res.status(400).json({ error: 'Service name and valid base price are required.' });
      return;
    }
    const service = db.upsertService({
      serviceId,
      name: name.trim(),
      description: (description || '').trim(),
      basePrice,
      unitLabel: (unitLabel || 'per page').trim(),
      active: active ?? true,
    });
    broadcastSync('services:updated', service);
    res.json({ service });
  });

  // Admin: delete printing service
  app.delete('/api/services/:id', (req, res) => {
    const actor = getAuthenticatedUser(req);
    if (!actor || actor.role !== 'ADMIN') {
      res.status(403).json({ error: 'Administrator access required.' });
      return;
    }
    const removed = db.deleteService(req.params.id);
    if (!removed) {
      res.status(404).json({ error: 'Printing service not found.' });
      return;
    }
    broadcastSync('services:deleted', { serviceId: req.params.id });
    res.json({ ok: true });
  });

  // Admin: upsert user
  app.post('/api/users', (req, res) => {
    const actor = getAuthenticatedUser(req);
    if (!actor || actor.role !== 'ADMIN') {
      res.status(403).json({ error: 'Administrator access required.' });
      return;
    }
    const { userId, name, email, role, password } = req.body as {
      userId?: string;
      name?: string;
      email?: string;
      role?: 'CUSTOMER' | 'STAFF' | 'ADMIN';
      password?: string;
    };
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!name?.trim() || !email?.trim() || !emailPattern.test(email.trim()) || !role) {
      res.status(400).json({ error: 'Valid name, email address, and role are required.' });
      return;
    }
    if (!['CUSTOMER', 'STAFF', 'ADMIN'].includes(role)) {
      res.status(400).json({ error: 'Invalid user role specified.' });
      return;
    }
    if (userId && userId === actor.userId && role !== 'ADMIN') {
      res.status(400).json({
        error: 'You cannot remove Administrator access from your own signed-in account.',
      });
      return;
    }
    if (password && String(password).trim().length > 0 && String(password).trim().length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }
    const result = db.upsertUser({
      userId,
      name: name.trim(),
      email: email.trim(),
      role,
      password: password ? String(password).trim() : undefined,
    });
    if (result.error || !result.user) {
      res.status(result.status || 400).json({ error: result.error || 'Unable to save user.' });
      return;
    }
    broadcastSync('users:updated', result.user);
    res.json({ user: result.user });
  });

  // Admin: delete user
  app.delete('/api/users/:id', (req, res) => {
    const actor = getAuthenticatedUser(req);
    if (!actor || actor.role !== 'ADMIN') {
      res.status(403).json({ error: 'Administrator access required.' });
      return;
    }
    if (req.params.id === actor.userId) {
      res.status(400).json({
        error: 'You cannot delete your own signed-in Administrator account.',
      });
      return;
    }
    const result = db.deleteUser(req.params.id);
    if (result.error) {
      res.status(result.status || 400).json({ error: result.error });
      return;
    }
    broadcastSync('users:deleted', { userId: req.params.id });
    res.json({ ok: true });
  });

  // Ensure /api/* never falls through to Vite SPA HTML or Express HTML error pages
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use(
    '/api',
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      const status =
        typeof err === 'object' &&
        err !== null &&
        'status' in err &&
        typeof (err as { status?: unknown }).status === 'number'
          ? (err as { status: number }).status
          : 500;
      const message =
        err instanceof Error && err.message ? err.message : 'Internal server error.';
      res.status(status).json({ error: message });
    }
  );

  // Serve Vite middleware in development or static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        host: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        ws: { server, path: '/vite-hmr' },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Hannah Printing Shop server running:`);
    console.log(`  - Local:   http://localhost:${PORT}`);
    const nets = os.networkInterfaces();
    for (const ifaceList of Object.values(nets)) {
      for (const iface of ifaceList || []) {
        if (iface.family === 'IPv4' && !iface.internal && !iface.address.startsWith('169.254.')) {
          console.log(`  - Network: http://${iface.address}:${PORT} (open on mobile over same Wi-Fi)`);
        }
      }
    }
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});