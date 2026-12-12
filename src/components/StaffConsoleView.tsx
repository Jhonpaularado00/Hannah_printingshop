import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  CreditCard,
  Download,
  Eye,
  FileText,
  Printer,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import {
  STATUS_LABELS,
  TURNAROUND_LABELS,
  formatFileSize,
  formatPHP,
  type PrintingRequest,
  type RequestStatus,
  type UploadedFile,
} from '../types';
import { readApiJson } from '../utils/api';

interface StaffConsoleViewProps {
  requests: PrintingRequest[];
  authToken: string;
  currentUserName?: string;
  readOnly?: boolean;
  onPreviewFile: (file: UploadedFile) => void;
  onRefresh: () => void;
}

type StaffFilter = 'ALL_ACTIVE' | 'NEEDS_REVIEW' | 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'ARCHIVE';

export function StaffConsoleView({
  requests,
  authToken,
  currentUserName = 'Shop Staff',
  readOnly = false,
  onPreviewFile,
  onRefresh,
}: StaffConsoleViewProps) {
  const [filter, setFilter] = useState<StaffFilter>('ALL_ACTIVE');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(
    () => requests[0]?.requestId || null
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Reject note state
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  // Payment modal / inline state
  const [payingRequest, setPayingRequest] = useState<PrintingRequest | null>(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentRef, setPaymentRef] = useState('');
  const drawerRef = useRef<HTMLElement | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      if (filter === 'ALL_ACTIVE') {
        if (r.status === 'PICKED_UP' || r.status === 'REJECTED') return false;
      } else if (filter === 'NEEDS_REVIEW') {
        if (r.status !== 'SUBMITTED' && r.status !== 'UNDER_REVIEW') return false;
      } else if (filter === 'QUEUED') {
        if (r.status !== 'QUEUED') return false;
      } else if (filter === 'PROCESSING') {
        if (r.status !== 'PROCESSING') return false;
      } else if (filter === 'COMPLETED') {
        if (r.status !== 'COMPLETED') return false;
      } else if (filter === 'ARCHIVE') {
        if (r.status !== 'PICKED_UP' && r.status !== 'REJECTED') return false;
      }

      if (!q) return true;
      return (
        r.queueCode.toLowerCase().includes(q) ||
        r.customerName.toLowerCase().includes(q) ||
        r.customerEmail.toLowerCase().includes(q)
      );
    });
  }, [requests, filter, search]);

  const selectedRequest = useMemo(
    () =>
      requests.find((r) => r.requestId === selectedId) ||
      filtered[0] ||
      null,
    [requests, filtered, selectedId]
  );

  useEffect(() => {
    setRejectingId(null);
    setRejectionReason('');
    setPayingRequest(null);
    setPaymentRef('');
  }, [selectedRequest?.requestId]);

  async function updateStatus(
    requestId: string,
    status: RequestStatus,
    extra?: { rejectionReason?: string; pickupInfo?: string }
  ) {
    setBusyId(requestId);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/requests/${encodeURIComponent(requestId)}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ status, ...extra }),
      });
      const data = await readApiJson<{ error?: string }>(res);
      if (!res.ok) throw new Error(data.error || 'Failed to update status.');
      setRejectingId(null);
      setRejectionReason('');
      onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Status update failed.');
    } finally {
      setBusyId(null);
    }
  }

  async function reorderQueue(requestId: string, direction: 'UP' | 'DOWN') {
    setBusyId(requestId);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/requests/${encodeURIComponent(requestId)}/reorder`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ direction }),
      });
      const data = await readApiJson<{ error?: string }>(res);
      if (!res.ok) throw new Error(data.error || 'Unable to reorder queue.');
      onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Queue reorder failed.');
    } finally {
      setBusyId(null);
    }
  }

  async function submitPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!payingRequest) return;
    const numericAmount = parseFloat(paymentAmount);
    if (isNaN(numericAmount) || numericAmount < 0) {
      setErrorMsg('Please enter a valid payment amount.');
      return;
    }
    setBusyId(payingRequest.requestId);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/requests/${encodeURIComponent(payingRequest.requestId)}/payment`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            amount: numericAmount,
            method: 'CASH',
            referenceNo: paymentRef.trim() || undefined,
            recordedBy: currentUserName || 'Shop Staff',
          }),
        }
      );
      const data = await readApiJson<{ error?: string }>(res);
      if (!res.ok) throw new Error(data.error || 'Payment recording failed.');
      setPayingRequest(null);
      setPaymentRef('');
      onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to record payment.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-blue-700">
            {readOnly ? 'Administrator Monitoring · Read-Only' : 'Shop Staff Operations'}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {readOnly ? 'Queue & Production Monitor' : 'Queue & Request Desk'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {readOnly
              ? 'Monitor incoming print requests, queue sequence, production status, and pickup records.'
              : 'Review incoming print files, assign queue sequence, update production progress, and record counter payments.'}
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by ticket or customer..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear filter"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
          {errorMsg}
        </div>
      )}

      {/* Segmented Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
        {(
          [
            ['ALL_ACTIVE', 'All Active'],
            ['NEEDS_REVIEW', 'Needs Review'],
            ['QUEUED', 'Queued'],
            ['PROCESSING', 'Printing'],
            ['COMPLETED', 'Ready for Pickup'],
            ['ARCHIVE', 'Picked Up / Rejected'],
          ] as Array<[StaffFilter, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              filter === key
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left Queue Table */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-7">
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              No print requests match the selected filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Ticket</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Est. Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filtered.map((req) => {
                    const isSelected = selectedRequest?.requestId === req.requestId;
                    return (
                      <tr
                        key={req.requestId}
                        onClick={() => {
                          setSelectedId(req.requestId);
                          if (window.innerWidth < 1024) {
                            window.setTimeout(() => {
                              drawerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                            }, 50);
                          }
                        }}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {req.queueCode}
                          {req.queueOrder !== null && (
                            <span className="ml-1.5 text-slate-500">#{req.queueOrder}</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-900">{req.customerName}</p>
                          <p className="text-xs text-slate-500">
                            {req.items.length} item(s) · {TURNAROUND_LABELS[req.turnaround].split('(')[0].trim()}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs font-medium whitespace-nowrap">
                          <span
                            className={
                              req.status === 'PROCESSING'
                                ? 'text-blue-700'
                                : req.status === 'COMPLETED' || req.status === 'PICKED_UP'
                                ? 'text-emerald-700'
                                : req.status === 'REJECTED'
                                ? 'text-red-700'
                                : 'text-amber-700'
                            }
                          >
                            {STATUS_LABELS[req.status]}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatPHP(req.totalEstimatedPrice)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right Inspection & Action Drawer */}
        <aside ref={drawerRef} className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          {!selectedRequest ? (
            <p className="py-12 text-center text-sm text-slate-500">
              Select a print request from the table to inspect files and update status.
            </p>
          ) : (
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <p className="font-mono text-sm font-semibold text-blue-700 tabular-nums">
                    {selectedRequest.queueCode}
                    {selectedRequest.queueOrder !== null ? ` · Queue #${selectedRequest.queueOrder}` : ''}
                  </p>
                  <h2 className="mt-1 text-lg font-semibold text-slate-900">
                    {selectedRequest.customerName}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {selectedRequest.customerEmail}
                  </p>
                </div>
                <span className="text-xs font-semibold text-slate-800 whitespace-nowrap">
                  {STATUS_LABELS[selectedRequest.status]}
                </span>
              </div>

              {/* Turnaround & Special Instructions */}
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between text-slate-600">
                  <span>Turnaround Target</span>
                  <span className="font-medium text-slate-900">
                    {TURNAROUND_LABELS[selectedRequest.turnaround]}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>Estimated Ready</span>
                  <span className="font-mono font-medium text-slate-900 tabular-nums">
                    {new Date(selectedRequest.estimatedReadyAt).toLocaleString([], {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                {selectedRequest.specialInstructions && (
                  <div className="mt-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-950">
                    <p className="font-semibold">Special Instructions:</p>
                    <p className="mt-1 whitespace-pre-line">{selectedRequest.specialInstructions}</p>
                  </div>
                )}
              </div>

              {/* Items & Attached Files */}
              <div className="space-y-3 border-t border-slate-200 pt-4">
                <p className="text-xs font-semibold text-slate-800">
                  Print Items & Uploaded Documents
                </p>
                {selectedRequest.items.map((item, idx) => (
                  <div key={item.itemId} className="rounded-lg bg-slate-50 p-3.5 text-xs space-y-2">
                    <div className="flex items-center justify-between font-medium text-slate-900">
                      <span>
                        {idx + 1}. {item.serviceName}
                      </span>
                      <span className="font-mono tabular-nums">{formatPHP(item.estimatedItemTotal)}</span>
                    </div>
                    <p className="text-slate-600">
                      {item.copies} {item.copies === 1 ? 'copy' : 'copies'} × {item.printOptions.pagesPerCopy} pp ·{' '}
                      {item.printOptions.paperType} ·{' '}
                      {item.printOptions.dimensionPreset === 'Custom'
                        ? `${item.printOptions.customWidth}×${item.printOptions.customHeight} ${item.printOptions.customUnit}`
                        : item.printOptions.dimensionPreset}
                    </p>
                    <p className="text-slate-600">
                      {item.printOptions.colorMode === 'FULL_COLOR' ? 'Full Color' : 'Black & White'} ·{' '}
                      {item.printOptions.duplexMode === 'BACK_TO_BACK' ? 'Back-to-Back' : 'Single-Sided'} ·{' '}
                      Binding: {item.printOptions.binding}
                    </p>
                    {item.notes && <p className="text-slate-700 italic">Note: {item.notes}</p>}

                    {item.files.length === 0 ? (
                      <p className="text-slate-400">Sample record (no physical file attached)</p>
                    ) : (
                      <div className="space-y-1.5 pt-1">
                        {item.files.map((file) => (
                          <div
                            key={file.fileId}
                            className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5"
                          >
                            <span className="flex min-w-0 items-center gap-1.5 font-medium text-slate-800">
                              <FileText className="h-3.5 w-3.5 shrink-0 text-blue-700" />
                              <span className="truncate">{file.fileName}</span>
                              <span className="text-slate-400 shrink-0">
                                ({formatFileSize(file.fileSize)})
                              </span>
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => onPreviewFile(file)}
                                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-blue-700 hover:bg-blue-50"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                View
                              </button>
                              <a
                                href={`/api/files/${encodeURIComponent(file.storagePath)}?download=1`}
                                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-slate-700 hover:bg-slate-100"
                              >
                                <Download className="h-3.5 w-3.5" />
                              </a>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Staff Workflow Actions (or Monitor-only notice for Admin) */}
              {readOnly ? (
                <div className="space-y-2.5 border-t border-slate-200 pt-4">
                  <p className="text-xs font-semibold text-slate-800">Monitoring Status</p>
                  <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                    Monitor-only view. Shop staff review files, process and print requests, and record counter payments.
                  </p>
                  {selectedRequest.paymentRecord && (
                    <div className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-900">
                      <p className="font-semibold">Payment Recorded</p>
                      <p className="mt-0.5 font-mono tabular-nums">
                        {formatPHP(selectedRequest.paymentRecord.amount)} via {selectedRequest.paymentRecord.method} ·{' '}
                        {new Date(selectedRequest.paymentRecord.paidAt).toLocaleString()}
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5 border-t border-slate-200 pt-4">
                  <p className="text-xs font-semibold text-slate-800">Staff Actions</p>

                {(selectedRequest.status === 'SUBMITTED' ||
                  selectedRequest.status === 'UNDER_REVIEW') && (
                  <div className="flex flex-wrap gap-2">
                    {selectedRequest.status === 'SUBMITTED' && (
                      <button
                        type="button"
                        disabled={busyId === selectedRequest.requestId}
                        onClick={() => updateStatus(selectedRequest.requestId, 'UNDER_REVIEW')}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Mark Under Review
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busyId === selectedRequest.requestId}
                      onClick={() => updateStatus(selectedRequest.requestId, 'QUEUED')}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Accept & Assign Queue
                    </button>
                    <button
                      type="button"
                      onClick={() => setRejectingId(selectedRequest.requestId)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-100"
                    >
                      <X className="h-3.5 w-3.5" />
                      Reject
                    </button>
                  </div>
                )}

                {rejectingId === selectedRequest.requestId && (
                  <div className="space-y-2 rounded-lg border border-red-200 bg-red-50 p-3">
                    <label className="block text-xs font-medium text-red-900">
                      Reason for declining request
                    </label>
                    <input
                      type="text"
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      placeholder="e.g., File corrupted or missing page layout"
                      className="w-full rounded-md border border-red-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busyId === selectedRequest.requestId}
                        onClick={() =>
                          updateStatus(selectedRequest.requestId, 'REJECTED', {
                            rejectionReason,
                          })
                        }
                        className="rounded-md bg-red-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50"
                      >
                        Confirm Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => setRejectingId(null)}
                        className="rounded-md px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-white"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {selectedRequest.status === 'QUEUED' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busyId === selectedRequest.requestId}
                      onClick={() => updateStatus(selectedRequest.requestId, 'PROCESSING')}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      Start Printing
                    </button>
                    <button
                      type="button"
                      disabled={busyId === selectedRequest.requestId}
                      onClick={() => reorderQueue(selectedRequest.requestId, 'UP')}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                      Move Up
                    </button>
                    <button
                      type="button"
                      disabled={busyId === selectedRequest.requestId}
                      onClick={() => reorderQueue(selectedRequest.requestId, 'DOWN')}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                      Move Down
                    </button>
                  </div>
                )}

                {selectedRequest.status === 'PROCESSING' && (
                  <button
                    type="button"
                    disabled={busyId === selectedRequest.requestId}
                    onClick={() => updateStatus(selectedRequest.requestId, 'COMPLETED')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Mark Ready for Pickup
                  </button>
                )}

                {selectedRequest.status === 'COMPLETED' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPayingRequest(selectedRequest);
                        setPaymentAmount(String(selectedRequest.totalEstimatedPrice));
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800"
                    >
                      <CreditCard className="h-3.5 w-3.5" />
                      Confirm Pickup & Record Payment
                    </button>
                    {!selectedRequest.paymentRecord && (
                      <button
                        type="button"
                        disabled={busyId === selectedRequest.requestId}
                        onClick={() => updateStatus(selectedRequest.requestId, 'PROCESSING')}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Return to Printing
                      </button>
                    )}
                  </div>
                )}

                {selectedRequest.status === 'REJECTED' && (
                  <div className="space-y-2">
                    {selectedRequest.rejectionReason && (
                      <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800">
                        <span className="font-semibold">Note:</span> {selectedRequest.rejectionReason}
                      </p>
                    )}
                    <button
                      type="button"
                      disabled={busyId === selectedRequest.requestId}
                      onClick={() => updateStatus(selectedRequest.requestId, 'UNDER_REVIEW')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reopen for Review
                    </button>
                  </div>
                )}

                {payingRequest?.requestId === selectedRequest.requestId && (
                  <form
                    onSubmit={submitPayment}
                    className="mt-3 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5"
                  >
                    <p className="text-xs font-semibold text-slate-900">
                      Record In-Shop Cash Payment
                    </p>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-600">
                          Amount (PHP)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          required
                          value={paymentAmount}
                          onChange={(e) => setPaymentAmount(e.target.value)}
                          className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-600">
                          Payment Type
                        </label>
                        <div className="mt-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700">
                          Cash (In-Shop Counter)
                        </div>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600">
                        Receipt / Counter Note (optional)
                      </label>
                      <input
                        type="text"
                        value={paymentRef}
                        onChange={(e) => setPaymentRef(e.target.value)}
                        placeholder="e.g., OR #1042 or paid at pickup"
                        className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        disabled={busyId === selectedRequest.requestId}
                        className="rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
                      >
                        Save & Complete Pickup
                      </button>
                      <button
                        type="button"
                        onClick={() => setPayingRequest(null)}
                        className="rounded-md px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-white"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                  {selectedRequest.paymentRecord && (
                    <div className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-900">
                      <p className="font-semibold">Payment Recorded</p>
                      <p className="mt-0.5 font-mono tabular-nums">
                        {formatPHP(selectedRequest.paymentRecord.amount)} via {selectedRequest.paymentRecord.method} ·{' '}
                        {new Date(selectedRequest.paymentRecord.paidAt).toLocaleString()}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
