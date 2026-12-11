# Hannah Printing Shop — Request & Queue Management System

A full-stack web application for managing printing service requests, file uploads, and real-time queue tracking for **Hannah Printing Shop** (Sorsogon State University – Bulan Campus).

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide React
- **Backend:** Express (`server.ts`), `tsx`, Multer (`uploads/`), WebSockets (`ws`)
- **Build & Tooling:** Vite 8, TypeScript (`tsc --noEmit`)
- **Persistence:** Atomic JSON datastore (`data/hannah-print-shop.json`) and local private file storage (`uploads/`)

---

## Project Structure

```text
├── server.ts                         # Express server, Vite middleware, REST API, Multer & WebSocket server
├── server/
│   └── db.ts                         # Persistent JSON database store, auth hashing, and queue state transitions
├── src/
│   ├── main.tsx                      # React entry point
│   ├── App.tsx                       # Auth session handling, WebSocket sync, and role-based navigation
│   ├── types.ts                      # Shared TypeScript interfaces, enums, and price estimation helpers
│   ├── index.css                     # Tailwind CSS v4 theme tokens and base typography
│   └── components/
│       ├── LoginPage.tsx             # Sign-in, customer registration, and credentials guide
│       ├── PrintRequestForm.tsx      # Customer file upload, paper/dimension/quantity specs, turnaround & notes
│       ├── LiveQueueView.tsx         # Real-time queue board (Now Printing, Up Next, Ready for Pickup) & lookup
│       ├── StaffConsoleView.tsx      # Staff processing desk (and Admin read-only Queue Monitor mode)
│       ├── AdminPanelView.tsx        # Service pricing catalog, user role management, and shop totals
│       └── FilePreviewModal.tsx      # Inline preview and download modal for PDF and image files
├── data/                             # Auto-created at runtime (hannah-print-shop.json)
├── uploads/                          # Auto-created at runtime for uploaded customer print files
├── index.html                        # HTML entry point & Google Fonts
├── package.json                      # Scripts and dependencies
└── vite.config.ts                    # Vite configuration
```

---

## Running in VS Code

### 1. Prerequisites
- **Node.js** v18 or higher (v20 or v22 recommended)
- **npm** (included with Node.js)

### 2. Setup & Start
1. Open the project folder in **VS Code** (**File → Open Folder...**).
2. Open the integrated terminal (`Ctrl + ~` or **Terminal → New Terminal**).
3. Install dependencies:
   ```bash
   npm install
   ```
4. Start the development server (Express + Vite + WebSocket on port `3000`):
   ```bash
   npm run dev
   ```
5. Open your browser to:
   ```text
   http://localhost:3000
   ```

### Opening on Mobile (Phone / Tablet)
1. Click **Open on Mobile** in the top header to view a scannable **QR code** and your computer's local Wi-Fi URL (for example `http://192.168.1.x:3000`, which is also printed in the VS Code terminal on startup).
2. Make sure your phone and PC are on the **same Wi-Fi network** (do not type `localhost` on your phone). If Windows blocks access, allow TCP port `3000` in Windows Defender Firewall.
3. On Android Chrome or iOS Safari, you can tap **Install App** / **Add to Home Screen** to install Hannah Printing Shop as a standalone mobile web app (PWA).

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Runs `tsx server.ts` with Vite middleware and live WebSocket queue sync on port `3000` |
| `npm run build` | Compiles the frontend production bundle into `dist/` |
| `npm start` | Runs the production server (`NODE_ENV=production tsx server.ts`) serving `dist/` |
| `npm run lint` | Runs TypeScript type-checking (`tsc --noEmit`) |

---

## User Roles & Valid Credentials

Authentication uses `scrypt` password hashing and Bearer session tokens verified on the backend.

| Role | Email | Password | Permissions |
| :--- | :--- | :--- | :--- |
| **Customer** | `customer@hannahprint.ph` | `Customer@123` | Upload files, submit print requests, and track live queue status |
| **Shop Staff** | `staff@hannahprint.ph` | `Staff@123` | Review customer requests/files, manage queue order, print jobs, and record pickup payments |
| **Administrator** | `admin@hannahprint.ph` | `Admin@123` | Monitor queue & shop totals (read-only on requests), manage printing services and user roles |

> **Role Rules Enforced on Both UI & API:**
> - Only **Customers** can upload files (`POST /api/upload`) and submit print requests (`POST /api/requests`).
> - Only **Shop Staff** can process, print, reorder, and record payments (`PATCH /api/requests/:id/*`, `POST /api/requests/:id/payment`).
> - **Administrators** operate in monitor-only mode for requests and cannot upload files or process print jobs.

---

## Request Status Workflow

Requests move through the following state machine:

```text
SUBMITTED ──► UNDER_REVIEW ──► QUEUED ──► PROCESSING ──► COMPLETED ──► PICKED_UP
                   │
                   └──► REJECTED
```

---

## Key API Endpoints

| Method & Path | Role Required | Purpose |
| :--- | :--- | :--- |
| `POST /api/auth/login` | Public | Authenticate with email and password |
| `POST /api/auth/register` | Public | Register a new Customer account |
| `GET /api/auth/me` | Authenticated | Validate current session token |
| `GET /api/bootstrap` | Public / App | Fetch services, requests, and users |
| `POST /api/upload` | `CUSTOMER` | Upload up to 10 print files (PDF, DOCX, PPTX, PNG, JPG, TIFF; 50 MB max) |
| `GET /api/files/:storageName` | Public / App | Stream or download an uploaded file from `uploads/` |
| `POST /api/requests` | `CUSTOMER` | Submit a new multi-item printing request |
| `PATCH /api/requests/:id/status` | `STAFF` | Update request status (`UNDER_REVIEW`, `QUEUED`, `PROCESSING`, `COMPLETED`, `REJECTED`) |
| `PATCH /api/requests/:id/reorder` | `STAFF` | Move a queued request up or down |
| `POST /api/requests/:id/payment` | `STAFF` | Record in-shop cash payment (`CASH`) and mark `PICKED_UP` |
| `POST /api/services` | `ADMIN` | Add, edit, or toggle printing services |
| `POST /api/users` | `ADMIN` | Create users or update user roles |
