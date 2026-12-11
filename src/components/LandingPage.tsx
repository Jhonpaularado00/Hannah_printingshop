import { ArrowRight, CheckCircle2, Clock, FileCheck, Printer, QrCode } from 'lucide-react';
import { formatPHP, type PrintingRequest, type PrintingService } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface LandingPageProps {
  services: PrintingService[];
  requests: PrintingRequest[];
  onSignInClick: () => void;
  onOpenMobileClick?: () => void;
}

const LOGO_URL = '/assets/aistudio/913886386_1293191609634206_6408442170834510884_n_8323c2a7.jpg';
const HERO_BG_URL = '/assets/aistudio/915421686_1882211872953667_961479555155364056_n_ee15e14d.jpg';
const SHOP_FLYER_BG_URL = '/assets/aistudio/901793713_2748964605521615_2064604228751970763_n_c5f1fc1c.jpg';

export function LandingPage({
  services,
  requests,
  onSignInClick,
  onOpenMobileClick,
}: LandingPageProps) {
  const activeServices = services.filter((s) => s.active);
  const nowPrintingCount = requests.filter((r) => r.status === 'PROCESSING').length;
  const queuedCount = requests.filter((r) => r.status === 'QUEUED').length;
  const readyCount = requests.filter((r) => r.status === 'COMPLETED').length;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Three-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
          {/* Zone 1: Single-line brand lockup */}
          <a
            href="#top"
            className="flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            <img
              src={LOGO_URL}
              alt="Hannah Enterprises logo"
              referrerPolicy="no-referrer"
              className="h-9 w-9 rounded-full border border-slate-200 object-cover shrink-0"
            />
            <span>Hannah Enterprises</span>
          </a>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a
              href="#services"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Services
            </a>
            <a
              href="#workflow"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#queue-status"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Live Queue
            </a>
            <a
              href="#rates"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Paper & Binding
            </a>
          </nav>

          {/* Zone 3: Mobile & Sign In Actions */}
          <div className="flex items-center gap-2 shrink-0">
            {onOpenMobileClick && (
              <button
                type="button"
                onClick={onOpenMobileClick}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <QrCode className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Open on Mobile</span>
                <span className="sm:hidden">Mobile</span>
              </button>
            )}
            <PWAInstallButton />
            <button
              type="button"
              onClick={onSignInClick}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap shrink-0"
            >
              Sign In
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero Split with Uploaded Hannah ENT. Background */}
        <section className="relative overflow-hidden border-b border-slate-200 bg-white">
          <img
            src={HERO_BG_URL}
            alt="Hannah Enterprises printing services banner featuring photocopy, digital printing, book binding, t-shirt printing, encoding, and lamination"
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover object-center opacity-35"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/88 to-white/70"
          />

          <div className="relative z-10 mx-auto grid max-w-7xl grid-cols-1 items-stretch gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:py-20">
            <div className="flex flex-col justify-center lg:col-span-7">
              <p className="text-xs font-semibold text-emerald-800">
                Hannah Enterprises · Asuncion St. Zone 4, Bulan, Sorsogon (In front of 3N&apos;s Bakery)
              </p>
              <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl [text-wrap:balance]">
                Submit print files online and skip the counter queue.
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-700">
                Upload PDFs, thesis chapters, handouts, and large-format layouts directly to Hannah Enterprises. Choose your paper stock, exact dimensions, quantity, and pickup timeline, then monitor your print status in real time.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-5">
                <button
                  type="button"
                  onClick={onSignInClick}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-800 whitespace-nowrap"
                >
                  Submit Print Request
                  <ArrowRight className="h-4 w-4" />
                </button>
                <a
                  href="#queue-status"
                  className="text-sm font-semibold text-slate-800 underline-offset-4 hover:text-slate-950 hover:underline whitespace-nowrap"
                >
                  Check current shop queue
                </a>
              </div>
            </div>

            <div className="flex flex-col items-center justify-center rounded-xl border border-white/60 bg-white/88 p-6 text-center shadow-sm backdrop-blur-sm sm:p-8 lg:col-span-5">
              <img
                src={LOGO_URL}
                alt="Hannah Enterprises Printing Shop Official Emblem"
                referrerPolicy="no-referrer"
                className="h-40 w-40 rounded-full border border-slate-200 bg-white object-cover shadow-sm sm:h-56 sm:w-56"
              />
              <p className="mt-5 text-sm font-semibold text-slate-900">
                Hannah Enterprises · Printing & Document Services
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Open for online file intake · Cash payment at counter upon pickup (no online payment)
              </p>
            </div>
          </div>
        </section>

        {/* Full-Width 4-Column Shop Queue & Capacity Strip */}
        <section id="queue-status" className="border-b border-slate-200 bg-slate-50">
          <div className="mx-auto grid max-w-7xl grid-cols-2 divide-y divide-slate-200 sm:grid-cols-4 sm:divide-x sm:divide-y-0 px-4 sm:px-6">
            <div className="py-6 sm:pr-6">
              <p className="text-xs text-slate-500">Now Printing</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {nowPrintingCount} {nowPrintingCount === 1 ? 'job' : 'jobs'}
              </p>
            </div>
            <div className="py-6 sm:px-6">
              <p className="text-xs text-slate-500">Waiting in Queue</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {queuedCount} {queuedCount === 1 ? 'order' : 'orders'}
              </p>
            </div>
            <div className="py-6 sm:px-6">
              <p className="text-xs text-slate-500">Ready for Pickup</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
                {readyCount} {readyCount === 1 ? 'order' : 'orders'}
              </p>
            </div>
            <div className="py-6 sm:pl-6">
              <p className="text-xs text-slate-500">Available Services</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {activeServices.length} active
              </p>
            </div>
          </div>
        </section>

        {/* Printing Services Catalog */}
        <section id="services" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-medium text-emerald-700">Printing Services</p>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl [text-wrap:balance]">
                Academic, thesis, and commercial print services
              </h2>
            </div>
            <p className="max-w-md text-sm text-slate-600">
              Transparent per-page base rates configured directly in the shop catalog.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
            {activeServices.map((service, index) => {
              const isFeatured = index === 1;
              return (
                <article
                  key={service.serviceId}
                  className={`flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 ${
                    isFeatured ? 'md:col-span-2' : ''
                  }`}
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-4">
                      <span className="font-mono text-xs text-slate-400 tabular-nums">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span className="font-mono text-sm font-semibold text-emerald-700 tabular-nums">
                        {formatPHP(service.basePrice)} {service.unitLabel}
                      </span>
                    </div>
                    <h3 className="mt-3 font-display text-lg font-semibold text-slate-900">
                      {service.name}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                      {service.description}
                    </p>
                  </div>
                  <div className="mt-5 border-t border-slate-100 pt-3 text-xs text-slate-500">
                    Online file upload · Custom paper & dimensions supported
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* How It Works */}
        <section id="workflow" className="border-y border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-emerald-700">Digital Queue Workflow</p>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl [text-wrap:balance]">
                Three steps from file upload to counter pickup
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-3">
              <div className="space-y-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-emerald-700">
                  <FileCheck className="h-5 w-5" />
                </div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  01. Upload files & print specs
                </h3>
                <p className="text-sm leading-relaxed text-slate-600">
                  Attach PDF, DOCX, PPTX, or image files, choose paper grade (70gsm, 80gsm thesis bond, glossy photo, matte cardstock), dimensions, quantity, and special instructions.
                </p>
              </div>

              <div className="space-y-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-emerald-700">
                  <Printer className="h-5 w-5" />
                </div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  02. Staff review & live queue
                </h3>
                <p className="text-sm leading-relaxed text-slate-600">
                  Shop staff inspect formatting, assign your sequential queue ticket (e.g. HPS-105), and print your order in clear FIFO or rush priority order.
                </p>
              </div>

              <div className="space-y-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-emerald-700">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  03. Track status & pay at pickup
                </h3>
                <p className="text-sm leading-relaxed text-slate-600">
                  Watch your ticket move from Queued to Now Printing to Ready for Pickup. Walk in only when your documents are ready and pay cash at the counter (online payment is not included).
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Paper, Dimensions & Turnaround Overview */}
        <section id="rates" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-slate-200 bg-white lg:grid-cols-12">
            <div className="flex flex-col justify-center p-8 lg:col-span-7">
              <p className="text-xs font-medium text-emerald-700">Specifications & Turnaround</p>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
                Ready for thesis deadlines and everyday printing
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Supports Letter (8.5&quot; × 11&quot;), A4, Legal / Long (8.5&quot; × 13&quot;), A3 posters, 4R photos, and custom dimensions, plus stapling, ring binding, softbound, and hardbound thesis finishing.
              </p>

              <div className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-200 pt-5 text-xs text-slate-600 sm:grid-cols-3">
                <div>
                  <p className="font-semibold text-slate-900">Standard Queue</p>
                  <p className="mt-0.5">Regular FIFO processing · No surcharge</p>
                </div>
                <div>
                  <p className="font-semibold text-slate-900">Priority Academic</p>
                  <p className="mt-0.5">2–3 hour turnaround · +₱20.00</p>
                </div>
                <div>
                  <p className="font-semibold text-slate-900">Express Rush</p>
                  <p className="mt-0.5">1 hour urgent handling · +₱45.00</p>
                </div>
              </div>
            </div>

            <div className="relative flex min-h-[340px] flex-col justify-end overflow-hidden bg-slate-900 p-8 text-white lg:col-span-5">
              <img
                src={SHOP_FLYER_BG_URL}
                alt="Hannah Enterprises Bulan Sorsogon shop branch locations, services offered, and contact details"
                referrerPolicy="no-referrer"
                className="absolute inset-0 h-full w-full object-cover object-top"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/75 to-slate-900/25"
              />
              <div className="relative z-10 flex flex-col items-start gap-4">
                <div className="flex items-start gap-3">
                  <Clock className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                  <div>
                    <p className="text-base font-semibold text-white">
                      Start your print request online
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-200">
                      Sign in or create a free customer account to upload files and receive your queue ticket immediately.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onSignInClick}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-500"
                >
                  Sign In to Continue
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-6">
          <div className="flex flex-wrap items-center gap-2.5">
            <img
              src={LOGO_URL}
              alt="Hannah Enterprises logo"
              referrerPolicy="no-referrer"
              className="h-6 w-6 rounded-full border border-slate-200 object-cover"
            />
            <span className="font-medium text-slate-800">
              Hannah Enterprises · Hannah Printing Shop
            </span>
            <span aria-hidden="true">·</span>
            <span>Asuncion St. Zone 4, Bulan, Sorsogon</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">09515299879</span>
          </div>

          <div className="flex items-center gap-5">
            <span>hannahenterprises0@gmail.com</span>
            <button
              type="button"
              onClick={onSignInClick}
              className="font-medium text-emerald-700 hover:underline whitespace-nowrap"
            >
              Sign In
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
