import { useMemo } from 'react';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Eye,
  FilePlus2,
  ListOrdered,
  Printer,
  Settings,
} from 'lucide-react';
import {
  STATUS_LABELS,
  formatPHP,
  type PrintingRequest,
  type PrintingService,
  type UploadedFile,
  type User,
} from '../types';

export type DashboardTargetView =
  | 'DASHBOARD'
  | 'NEW_REQUEST'
  | 'LIVE_QUEUE'
  | 'STAFF_DESK'
  | 'REPORTS'
  | 'ADMIN';

interface DashboardViewProps {
  user: User;
  requests: PrintingRequest[];
  services: PrintingService[];
  users: User[];
  onNavigate: (view: DashboardTargetView) => void;
  onInspectTicket: (queueCode: string) => void;
  onPreviewFile: (file: UploadedFile) => void;
}

const STATUS_TEXT_COLOR: Record<PrintingRequest['status'], string> = {
  SUBMITTED: 'text-slate-700',
  UNDER_REVIEW: 'text-sky-700',
  ACCEPTED: 'text-indigo-700',
  REJECTED: 'text-red-700',
  QUEUED: 'text-amber-700',
  PROCESSING: 'text-blue-700',
  COMPLETED: 'text-emerald-700',
  PICKED_UP: 'text-emerald-800',
};

export function DashboardView({
  user,
  requests,
  services,
  users,
  onNavigate,
  onInspectTicket,
  onPreviewFile,
}: DashboardViewProps) {
  const isCustomer = user.role === 'CUSTOMER';
  const isStaff = user.role === 'STAFF';
  const isAdmin = user.role === 'ADMIN';

  const summary = useMemo(() => {
    const needsReview = requests.filter(
      (r) => r.status === 'SUBMITTED' || r.status === 'UNDER_REVIEW' || r.status === 'ACCEPTED'
    );
    const processing = requests.filter((r) => r.status === 'PROCESSING');
    const queued = requests
      .filter((r) => r.status === 'QUEUED')
      .sort((a, b) => (a.queueOrder ?? 999) - (b.queueOrder ?? 999));
    const ready = requests.filter((r) => r.status === 'COMPLETED');
    const pickedUp = requests.filter((r) => r.status === 'PICKED_UP');

    const collectedRevenue = requests.reduce(
      (sum, r) => sum + (r.paymentRecord ? r.paymentRecord.amount : 0),
      0
    );
    const pendingCollection = requests
      .filter((r) => !r.paymentRecord && r.status !== 'REJECTED')
      .reduce((sum, r) => sum + r.totalEstimatedPrice, 0);

    const customerRequests = requests.filter(
      (r) =>
        r.customerId === user.userId ||
        r.customerEmail.toLowerCase() === user.email.toLowerCase()
    );
    const customerActive = customerRequests.filter(
      (r) => r.status !== 'PICKED_UP' && r.status !== 'REJECTED' && r.status !== 'COMPLETED'
    );
    const customerReady = customerRequests.filter((r) => r.status === 'COMPLETED');
    const customerCompletedTotal = customerRequests.filter(
      (r) => r.status === 'COMPLETED' || r.status === 'PICKED_UP'
    );
    const customerEstimatedTotal = customerRequests
      .filter((r) => r.status !== 'REJECTED')
      .reduce((sum, r) => sum + r.totalEstimatedPrice, 0);

    const priorityOrderedRequests = [...requests].sort((a, b) => {
      const weight = (s: PrintingRequest['status']) => {
        if (s === 'PROCESSING') return 1;
        if (s === 'QUEUED') return 2;
        if (s === 'SUBMITTED' || s === 'UNDER_REVIEW' || s === 'ACCEPTED') return 3;
        if (s === 'COMPLETED') return 4;
        if (s === 'PICKED_UP') return 5;
        return 6;
      };
      const diff = weight(a.status) - weight(b.status);
      if (diff !== 0) return diff;
      return new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime();
    });

    return {
      needsReview,
      processing,
      queued,
      ready,
      pickedUp,
      collectedRevenue,
      pendingCollection,
      customerRequests,
      customerActive,
      customerReady,
      customerCompletedTotal,
      customerEstimatedTotal,
      priorityOrderedRequests,
    };
  }, [requests, user]);

  const activeServices = useMemo(() => services.filter((s) => s.active), [services]);
  const visibleRequests = isCustomer
    ? summary.customerRequests.slice(0, 8)
    : summary.priorityOrderedRequests.slice(0, 8);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-blue-700">
            Hannah Enterprises · Shop Overview
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Welcome back, {user.name}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {isCustomer
              ? 'Monitor your print requests, check live counter wait times, or submit new documents.'
              : isStaff
              ? 'Review incoming customer print files, manage active print runs, and record counter pickups.'
              : 'Monitor-only overview of live queue volume, collected payments, and shop services.'}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {isCustomer && (
            <button
              type="button"
              onClick={() => onNavigate('NEW_REQUEST')}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              <FilePlus2 className="h-4 w-4" />
              New Print Request
            </button>
          )}
          {isStaff && (
            <button
              type="button"
              onClick={() => onNavigate('STAFF_DESK')}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              <Printer className="h-4 w-4" />
              Open Staff Desk
            </button>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('REPORTS')}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              <BarChart3 className="h-4 w-4" />
              View Reports &amp; Analytics
            </button>
          )}
        </div>
      </div>

      {/* 4-Column Role-Tailored KPI Strip */}
      {isCustomer ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">Your Active Jobs</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {summary.customerActive.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">In review, queued, or printing</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">Ready for Pickup</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
              {summary.customerReady.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">Available at counter</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">Shop Queue Ahead</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-blue-700 tabular-nums">
              {summary.processing.length + summary.queued.length}
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              {summary.processing.length} printing · {summary.queued.length} queued
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">Your Total Orders</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {summary.customerRequests.length}
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              Est. total {formatPHP(summary.customerEstimatedTotal)}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">Needs Staff Review</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-amber-700 tabular-nums">
              {summary.needsReview.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">Submitted &amp; awaiting check</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">Printing &amp; Queued</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-blue-700 tabular-nums">
              {summary.processing.length + summary.queued.length}
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              {summary.processing.length} printing · {summary.queued.length} in queue
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">Ready for Pickup</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
              {summary.ready.length}
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              {summary.pickedUp.length} picked up &amp; paid
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">Collected Revenue</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {formatPHP(summary.collectedRevenue)}
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              Pending pickup: {formatPHP(summary.pendingCollection)}
            </p>
          </div>
        </div>
      )}

      {/* Main 2-Column Operational Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Requests Table */}
        <section className="rounded-xl border border-slate-200 bg-white overflow-hidden lg:col-span-8">
          <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {isCustomer ? 'Your Print Requests' : 'Priority Shop Queue'}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {isCustomer
                  ? 'Click any ticket code to track its live position in the shop queue.'
                  : 'Ordered by active print priority: Now Printing, Queued, Review, then Pickup.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate(isCustomer ? 'LIVE_QUEUE' : 'STAFF_DESK')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0"
            >
              {isCustomer ? 'Live Queue' : isAdmin ? 'Queue Monitor' : 'Manage Queue'}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {visibleRequests.length === 0 ? (
            <div className="p-10 text-center">
              <Printer className="mx-auto h-8 w-8 text-slate-400" />
              <p className="mt-3 text-sm font-semibold text-slate-900">
                {isCustomer ? 'You have not submitted any print requests yet' : 'No print requests in queue'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {isCustomer
                  ? 'Upload your PDF, DOCX, or image files to receive a queue ticket and live price estimate.'
                  : 'Customer submissions will appear here automatically in real time.'}
              </p>
              {isCustomer && (
                <button
                  type="button"
                  onClick={() => onNavigate('NEW_REQUEST')}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                  Submit First Print Request
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold whitespace-nowrap">Ticket</th>
                    {!isCustomer && (
                      <th className="px-4 py-2.5 font-semibold whitespace-nowrap">Customer</th>
                    )}
                    <th className="px-4 py-2.5 font-semibold">Services &amp; Files</th>
                    <th className="px-4 py-2.5 font-semibold whitespace-nowrap">Status</th>
                    <th className="px-4 py-2.5 text-right font-semibold whitespace-nowrap">
                      Total
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {visibleRequests.map((req) => {
                    const firstFile = req.items.flatMap((it) => it.files)[0];
                    const totalFiles = req.items.reduce((sum, it) => sum + it.files.length, 0);
                    return (
                      <tr key={req.requestId} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onInspectTicket(req.queueCode)}
                            className="font-mono font-semibold text-blue-700 hover:underline"
                          >
                            {req.queueCode}
                          </button>
                          <p className="mt-0.5 font-mono text-[11px] text-slate-400 tabular-nums">
                            {new Date(req.submittedAt).toLocaleTimeString('en-PH', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </p>
                        </td>
                        {!isCustomer && (
                          <td className="px-4 py-3">
                            <p className="font-medium text-slate-900">{req.customerName}</p>
                            <p className="text-[11px] text-slate-500">{req.customerEmail}</p>
                          </td>
                        )}
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-800">
                            {req.items.map((it) => it.serviceName || 'Print Job').join(', ')}
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                            <span>{req.pickupInfo}</span>
                            {firstFile && (
                              <button
                                type="button"
                                onClick={() => onPreviewFile(firstFile)}
                                className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline"
                              >
                                <Eye className="h-3 w-3" />
                                {totalFiles === 1 ? firstFile.fileName : `${totalFiles} files`}
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className={`font-semibold ${STATUS_TEXT_COLOR[req.status]}`}>
                            {STATUS_LABELS[req.status]}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                          {formatPHP(req.totalEstimatedPrice)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Right: Live Station Status & Workspace Shortcuts */}
        <div className="space-y-6 lg:col-span-4">
          <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Live Counter Status</h2>
              <Clock className="h-4 w-4 text-slate-400" />
            </div>

            <div className="divide-y divide-slate-200 border-y border-slate-200 text-xs">
              <div className="py-3">
                <p className="text-slate-500">Now Printing</p>
                {summary.processing.length > 0 ? (
                  <p className="mt-1 font-mono font-semibold text-blue-700">
                    {summary.processing.map((r) => r.queueCode).join(', ')}
                  </p>
                ) : (
                  <p className="mt-1 text-slate-600">Stations idle</p>
                )}
              </div>

              <div className="py-3">
                <p className="text-slate-500">Next in Queue</p>
                {summary.queued.length > 0 ? (
                  <p className="mt-1 font-mono font-semibold text-slate-900">
                    {summary.queued
                      .slice(0, 3)
                      .map((r) => r.queueCode)
                      .join(', ')}
                  </p>
                ) : (
                  <p className="mt-1 text-slate-600">No waiting tickets</p>
                )}
              </div>

              <div className="py-3">
                <p className="text-slate-500">Ready at Counter</p>
                {summary.ready.length > 0 ? (
                  <p className="mt-1 font-mono font-semibold text-emerald-700">
                    {summary.ready.map((r) => r.queueCode).join(', ')}
                  </p>
                ) : (
                  <p className="mt-1 text-slate-600">None awaiting claim</p>
                )}
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <p className="text-xs font-semibold text-slate-800">Quick Navigation</p>
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('LIVE_QUEUE')}
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50"
                >
                  <span className="inline-flex items-center gap-2">
                    <ListOrdered className="h-3.5 w-3.5 text-blue-700" />
                    Open Live Queue Board
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                </button>

                {(isStaff || isAdmin) && (
                  <button
                    type="button"
                    onClick={() => onNavigate('REPORTS')}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50"
                  >
                    <span className="inline-flex items-center gap-2">
                      <BarChart3 className="h-3.5 w-3.5 text-emerald-700" />
                      Reports &amp; Analytics
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  </button>
                )}

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => onNavigate('ADMIN')}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Settings className="h-3.5 w-3.5 text-slate-700" />
                      Services, Pricing &amp; Users ({users.length})
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  </button>
                )}
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Active Shop Rates</h2>
              <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            </div>
            <div className="mt-4 divide-y divide-slate-200 border-t border-slate-200 text-xs">
              {activeServices.map((svc) => (
                <div key={svc.serviceId} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="font-medium text-slate-800">{svc.name}</span>
                  <span className="font-mono font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                    {formatPHP(svc.basePrice)} / {svc.unitLabel}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
