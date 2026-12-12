import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Printer,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import {
  STATUS_LABELS,
  TURNAROUND_LABELS,
  formatFileSize,
  formatPHP,
  type PrintingRequest,
  type RequestStatus,
  type UploadedFile,
  type User,
} from '../types';
import { readApiJson } from '../utils/api';

interface LiveQueueViewProps {
  requests: PrintingRequest[];
  initialSearchCode?: string;
  canSubmitRequest?: boolean;
  currentUser?: User | null;
  authToken?: string;
  onRefresh?: () => void;
  onPreviewFile: (file: UploadedFile) => void;
  onGoToNewRequest: () => void;
}

const STATE_STEPS: RequestStatus[] = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'QUEUED',
  'PROCESSING',
  'COMPLETED',
  'PICKED_UP',
];

function getStatusTone(status: RequestStatus): string {
  switch (status) {
    case 'PROCESSING':
      return 'text-blue-700';
    case 'COMPLETED':
    case 'PICKED_UP':
      return 'text-emerald-700';
    case 'REJECTED':
      return 'text-red-700';
    case 'QUEUED':
    case 'UNDER_REVIEW':
      return 'text-amber-700';
    default:
      return 'text-slate-700';
  }
}

export function LiveQueueView({
  requests,
  initialSearchCode,
  canSubmitRequest = false,
  currentUser = null,
  authToken,
  onRefresh,
  onPreviewFile,
  onGoToNewRequest,
}: LiveQueueViewProps) {
  const [searchQuery, setSearchQuery] = useState(initialSearchCode || '');
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);

  useEffect(() => {
    if (initialSearchCode !== undefined) {
      setSearchQuery(initialSearchCode);
    }
  }, [initialSearchCode]);

  async function handleCancelRequest(requestId: string) {
    if (!authToken) return;
    setCancellingId(requestId);
    setCancelError(null);
    try {
      const res = await fetch(`/api/requests/${encodeURIComponent(requestId)}/cancel`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });
      const data = await readApiJson<{ error?: string }>(res);
      if (!res.ok) {
        throw new Error(data.error || 'Unable to cancel print request.');
      }
      setConfirmCancelId(null);
      onRefresh?.();
    } catch (err) {
      setCancelError(err instanceof Error ? err.message : 'Unable to cancel print request.');
    } finally {
      setCancellingId(null);
    }
  }

  const processingList = useMemo(
    () => requests.filter((r) => r.status === 'PROCESSING'),
    [requests]
  );

  const queuedList = useMemo(
    () =>
      requests
        .filter((r) => r.status === 'QUEUED')
        .sort((a, b) => (a.queueOrder ?? 999) - (b.queueOrder ?? 999)),
    [requests]
  );

  const readyList = useMemo(
    () => requests.filter((r) => r.status === 'COMPLETED'),
    [requests]
  );

  const pendingReviewCount = useMemo(
    () => requests.filter((r) => r.status === 'SUBMITTED' || r.status === 'UNDER_REVIEW').length,
    [requests]
  );

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return requests;
    return requests.filter(
      (r) =>
        r.queueCode.toLowerCase().includes(q) ||
        r.customerName.toLowerCase().includes(q) ||
        r.customerEmail.toLowerCase().includes(q)
    );
  }, [requests, searchQuery]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-blue-700">
            Real-Time Queue & Order Tracking
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Live Shop Queue Board
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Updates automatically as shop staff review files, start printing, and mark orders ready for counter pickup.
          </p>
        </div>
        {canSubmitRequest && (
          <button
            type="button"
            onClick={onGoToNewRequest}
            className="inline-flex items-center justify-center rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            Submit New Print Request
          </button>
        )}
      </div>

      {/* 4-column Queue Summary Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Now Printing</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-blue-700 tabular-nums">
            {processingList.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 truncate">
            {processingList[0] ? `${processingList[0].queueCode} · ${processingList[0].customerName}` : 'No active press job'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">In Queue</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {queuedList.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">Waiting in FIFO order</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Ready for Pickup</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {readyList.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">Collect at Counter 1</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Awaiting Review</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-amber-700 tabular-nums">
            {pendingReviewCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">New online submissions</p>
        </div>
      </div>

      {/* Three-column Live Board */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Now Printing */}
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Printer className="h-4 w-4 text-blue-700" />
              Now Printing
            </h2>
            <span className="font-mono text-xs text-slate-500 tabular-nums">{processingList.length}</span>
          </div>
          {processingList.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">No job currently on the printer.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-200">
              {processingList.map((req) => (
                <li key={req.requestId} className="py-3 first:pt-1 last:pb-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-semibold text-blue-700 tabular-nums">
                      {req.queueCode}
                    </span>
                    <span className="text-xs text-slate-500 tabular-nums">
                      Est. {new Date(req.estimatedReadyAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-medium text-slate-900">{req.customerName}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{req.pickupInfo}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Up Next in Queue */}
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Clock className="h-4 w-4 text-amber-700" />
              Up Next in Queue
            </h2>
            <span className="font-mono text-xs text-slate-500 tabular-nums">{queuedList.length}</span>
          </div>
          {queuedList.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">Queue is currently clear.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-200">
              {queuedList.map((req) => (
                <li key={req.requestId} className="py-3 first:pt-1 last:pb-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      #{req.queueOrder} · {req.queueCode}
                    </span>
                    <span className="text-xs text-slate-500">
                      {TURNAROUND_LABELS[req.turnaround].split('(')[0].trim()}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-medium text-slate-900">{req.customerName}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {req.items.length} item(s) · Est. {new Date(req.estimatedReadyAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Ready for Pickup */}
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <CheckCircle2 className="h-4 w-4 text-emerald-700" />
              Ready for Pickup
            </h2>
            <span className="font-mono text-xs text-slate-500 tabular-nums">{readyList.length}</span>
          </div>
          {readyList.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">No completed orders waiting at counter.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-200">
              {readyList.map((req) => (
                <li key={req.requestId} className="py-3 first:pt-1 last:pb-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-semibold text-emerald-700 tabular-nums">
                      {req.queueCode}
                    </span>
                    <span className="font-mono text-xs font-medium text-slate-900 tabular-nums">
                      {formatPHP(req.totalEstimatedPrice)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-medium text-slate-900">{req.customerName}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{req.pickupInfo}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Detailed Request Lookup & Status Tracker */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Track Your Request Status</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Search by Queue Ticket (e.g., HPS-102), your full name, or email address.
            </p>
          </div>
          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ticket, name, or email..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {cancelError && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
          >
            {cancelError}
          </div>
        )}

        {filteredRequests.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm font-medium text-slate-900">No matching print requests found</p>
            <p className="mt-1 text-xs text-slate-500">
              Check your queue ticket number or clear the search filter.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {filteredRequests.map((req) => {
              const currentStepIdx = STATE_STEPS.indexOf(
                req.status === 'ACCEPTED' ? 'QUEUED' : req.status
              );

              const isCustomerOwner =
                currentUser?.role === 'CUSTOMER' &&
                Boolean(authToken) &&
                (req.customerId === currentUser.userId ||
                  req.customerEmail.toLowerCase() === currentUser.email.toLowerCase());
              const canCustomerCancel =
                isCustomerOwner &&
                (req.status === 'SUBMITTED' || req.status === 'UNDER_REVIEW');

              return (
                <article key={req.requestId} className="py-5 first:pt-4 last:pb-1">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {req.queueCode}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className={`font-semibold ${getStatusTone(req.status)}`}>
                          {STATUS_LABELS[req.status]}
                        </span>
                        {req.queueOrder !== null && (
                          <>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span className="font-mono text-xs text-slate-600 tabular-nums">
                              Queue Position #{req.queueOrder}
                            </span>
                          </>
                        )}
                      </div>
                      <p className="mt-1 text-sm font-medium text-slate-900">
                        {req.customerName}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Submitted {new Date(req.submittedAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })} · {req.pickupInfo}
                      </p>
                    </div>

                    <div className="flex flex-col items-start gap-2 sm:items-end">
                      <div className="text-left sm:text-right">
                        <p className="font-mono text-base font-semibold text-slate-900 tabular-nums">
                          {formatPHP(req.paymentRecord ? req.paymentRecord.amount : req.totalEstimatedPrice)}
                        </p>
                        <p className="text-xs text-slate-500">
                          {req.paymentRecord
                            ? `Paid via ${req.paymentRecord.method}`
                            : 'Pay at shop pickup'}
                        </p>
                      </div>

                      {canCustomerCancel &&
                        (confirmCancelId === req.requestId ? (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={cancellingId === req.requestId}
                              onClick={() => handleCancelRequest(req.requestId)}
                              className="rounded-md bg-red-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50"
                            >
                              {cancellingId === req.requestId ? 'Cancelling...' : 'Confirm Cancel'}
                            </button>
                            <button
                              type="button"
                              disabled={cancellingId === req.requestId}
                              onClick={() => setConfirmCancelId(null)}
                              className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              Keep
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmCancelId(req.requestId)}
                            className="rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
                          >
                            Cancel Request
                          </button>
                        ))}
                    </div>
                  </div>

                  {/* State Machine Progress Indicator */}
                  {req.status === 'REJECTED' ? (
                    <div className="mt-3 flex items-start gap-2 rounded-lg bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                      <div>
                        <span className="font-semibold">Staff Note:</span> {req.rejectionReason}
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6">
                      {STATE_STEPS.map((step, sIdx) => {
                        const completed = currentStepIdx >= sIdx;
                        const active = currentStepIdx === sIdx;
                        return (
                          <div key={step} className="space-y-1.5">
                            <div
                              className={`h-1.5 w-full rounded-full ${
                                active
                                  ? 'bg-blue-700'
                                  : completed
                                  ? 'bg-emerald-600'
                                  : 'bg-slate-200'
                              }`}
                            />
                            <p
                              className={`text-[11px] leading-tight ${
                                active
                                  ? 'font-semibold text-blue-700'
                                  : completed
                                  ? 'font-medium text-slate-700'
                                  : 'text-slate-400'
                              }`}
                            >
                              {STATUS_LABELS[step]}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Specs & Files */}
                  <div className="mt-4 space-y-2">
                    {req.items.map((item) => (
                      <div
                        key={item.itemId}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700"
                      >
                        <div>
                          <span className="font-medium text-slate-900">{item.serviceName}</span>
                          {' · '}
                          {item.copies} {item.copies === 1 ? 'copy' : 'copies'} × {item.printOptions.pagesPerCopy} pp
                          {' · '}
                          {item.printOptions.paperType}
                          {' · '}
                          {item.printOptions.dimensionPreset === 'Custom'
                            ? `${item.printOptions.customWidth}×${item.printOptions.customHeight} ${item.printOptions.customUnit}`
                            : item.printOptions.dimensionPreset}
                        </div>
                        {item.files.length > 0 && (
                          <div className="flex flex-wrap items-center gap-2">
                            {item.files.map((file) => (
                              <button
                                key={file.fileId}
                                type="button"
                                onClick={() => onPreviewFile(file)}
                                className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline"
                              >
                                <FileText className="h-3.5 w-3.5" />
                                {file.fileName} ({formatFileSize(file.fileSize)})
                                <Eye className="h-3 w-3" />
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
