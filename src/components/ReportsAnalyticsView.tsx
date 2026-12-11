import { useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  FileSpreadsheet,
  Printer,
  RotateCcw,
  Search,
} from 'lucide-react';
import {
  STATUS_LABELS,
  TURNAROUND_LABELS,
  formatPHP,
  type PaymentMethod,
  type PrintingRequest,
  type PrintingService,
  type RequestStatus,
  type TurnaroundOption,
  type User,
} from '../types';

interface ReportsAnalyticsViewProps {
  requests: PrintingRequest[];
  services: PrintingService[];
  users: User[];
}

type TimeRangeFilter = 'ALL' | 'TODAY' | '7D' | '30D';
type StatusScopeFilter = 'ALL' | 'ACTIVE' | 'COMPLETED_PAID' | 'REJECTED';

const ACTIVE_STATUSES: RequestStatus[] = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'ACCEPTED',
  'QUEUED',
  'PROCESSING',
];

const COMPLETED_STATUSES: RequestStatus[] = ['COMPLETED', 'PICKED_UP'];

const STATUS_BAR_FILL: Record<RequestStatus, string> = {
  SUBMITTED: 'fill-slate-400',
  UNDER_REVIEW: 'fill-sky-500',
  ACCEPTED: 'fill-indigo-500',
  QUEUED: 'fill-amber-500',
  PROCESSING: 'fill-blue-600',
  COMPLETED: 'fill-emerald-500',
  PICKED_UP: 'fill-emerald-700',
  REJECTED: 'fill-red-500',
};

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function getDateKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Unknown';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatShortDate(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' });
}

export function ReportsAnalyticsView({
  requests,
  services,
  users,
}: ReportsAnalyticsViewProps) {
  const [timeRange, setTimeRange] = useState<TimeRangeFilter>('ALL');
  const [statusScope, setStatusScope] = useState<StatusScopeFilter>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [hoveredDayKey, setHoveredDayKey] = useState<string | null>(null);

  const filteredRequests = useMemo(() => {
    const now = Date.now();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const todayMs = startOfToday.getTime();
    const q = searchTerm.trim().toLowerCase();

    return requests.filter((req) => {
      const submittedMs = new Date(req.submittedAt).getTime();
      if (timeRange === 'TODAY' && submittedMs < todayMs) return false;
      if (timeRange === '7D' && submittedMs < now - 7 * 86_400_000) return false;
      if (timeRange === '30D' && submittedMs < now - 30 * 86_400_000) return false;

      if (statusScope === 'ACTIVE' && !ACTIVE_STATUSES.includes(req.status)) return false;
      if (statusScope === 'COMPLETED_PAID' && !COMPLETED_STATUSES.includes(req.status)) {
        return false;
      }
      if (statusScope === 'REJECTED' && req.status !== 'REJECTED') return false;

      if (q) {
        const matchesTicket = req.queueCode.toLowerCase().includes(q);
        const matchesCustomer = req.customerName.toLowerCase().includes(q);
        const matchesEmail = req.customerEmail.toLowerCase().includes(q);
        const matchesService = req.items.some((it) =>
          (it.serviceName || '').toLowerCase().includes(q)
        );
        if (!matchesTicket && !matchesCustomer && !matchesEmail && !matchesService) {
          return false;
        }
      }

      return true;
    });
  }, [requests, timeRange, statusScope, searchTerm]);

  const metrics = useMemo(() => {
    let collectedRevenue = 0;
    let paidOrders = 0;
    let pendingReceivable = 0;
    let totalEstimatedValue = 0;
    let totalPages = 0;
    let totalCopies = 0;
    let totalItems = 0;
    let completedOrPickedUp = 0;
    let nonRejected = 0;
    let rushOrPriorityCount = 0;
    let colorItems = 0;
    let bwItems = 0;

    const statusCounts: Record<RequestStatus, number> = {
      SUBMITTED: 0,
      UNDER_REVIEW: 0,
      ACCEPTED: 0,
      REJECTED: 0,
      QUEUED: 0,
      PROCESSING: 0,
      COMPLETED: 0,
      PICKED_UP: 0,
    };

    const turnaroundCounts: Record<TurnaroundOption, number> = {
      STANDARD: 0,
      PRIORITY_3H: 0,
      EXPRESS_1H: 0,
      SCHEDULED: 0,
    };

    const paymentMethodTotals: Record<PaymentMethod, { count: number; amount: number }> = {
      CASH: { count: 0, amount: 0 },
    };

    const serviceMap = new Map<
      string,
      { name: string; orders: Set<string>; pages: number; estimated: number }
    >();

    for (const svc of services) {
      serviceMap.set(svc.serviceId, {
        name: svc.name,
        orders: new Set<string>(),
        pages: 0,
        estimated: 0,
      });
    }

    const paperMap = new Map<string, { sheets: number; items: number }>();
    const bindingMap = new Map<string, number>();
    const dailyMap = new Map<
      string,
      { dateKey: string; count: number; estimated: number; collected: number }
    >();

    for (const req of filteredRequests) {
      statusCounts[req.status] = (statusCounts[req.status] || 0) + 1;
      turnaroundCounts[req.turnaround] = (turnaroundCounts[req.turnaround] || 0) + 1;

      if (req.turnaround === 'PRIORITY_3H' || req.turnaround === 'EXPRESS_1H') {
        rushOrPriorityCount += 1;
      }

      if (req.status !== 'REJECTED') {
        nonRejected += 1;
        totalEstimatedValue += req.totalEstimatedPrice;
      }

      if (COMPLETED_STATUSES.includes(req.status)) {
        completedOrPickedUp += 1;
      }

      if (req.paymentRecord) {
        collectedRevenue += req.paymentRecord.amount;
        paidOrders += 1;
        paymentMethodTotals.CASH.count += 1;
        paymentMethodTotals.CASH.amount += req.paymentRecord.amount;
      } else if (req.status !== 'REJECTED') {
        pendingReceivable += req.totalEstimatedPrice;
      }

      const dateKey = getDateKey(req.submittedAt);
      const dayBucket = dailyMap.get(dateKey) || {
        dateKey,
        count: 0,
        estimated: 0,
        collected: 0,
      };
      dayBucket.count += 1;
      if (req.status !== 'REJECTED') {
        dayBucket.estimated += req.totalEstimatedPrice;
      }
      if (req.paymentRecord) {
        dayBucket.collected += req.paymentRecord.amount;
      }
      dailyMap.set(dateKey, dayBucket);

      for (const item of req.items) {
        totalItems += 1;
        const copies = Math.max(1, item.copies || 1);
        const pagesPerCopy = Math.max(1, item.printOptions.pagesPerCopy || 1);
        const itemSheets = copies * pagesPerCopy;

        totalCopies += copies;
        totalPages += itemSheets;

        if (item.printOptions.colorMode === 'FULL_COLOR') {
          colorItems += 1;
        } else {
          bwItems += 1;
        }

        const svcEntry = serviceMap.get(item.serviceId) || {
          name: item.serviceName || 'Custom Print Service',
          orders: new Set<string>(),
          pages: 0,
          estimated: 0,
        };
        svcEntry.orders.add(req.requestId);
        svcEntry.pages += itemSheets;
        if (req.status !== 'REJECTED') {
          svcEntry.estimated += item.estimatedItemTotal;
        }
        serviceMap.set(item.serviceId, svcEntry);

        const paperName = item.printOptions.paperType;
        const paperBucket = paperMap.get(paperName) || { sheets: 0, items: 0 };
        paperBucket.sheets += itemSheets;
        paperBucket.items += 1;
        paperMap.set(paperName, paperBucket);

        const bindName = item.printOptions.binding;
        bindingMap.set(bindName, (bindingMap.get(bindName) || 0) + copies);
      }
    }

    const avgOrderValue = nonRejected > 0 ? totalEstimatedValue / nonRejected : 0;
    const completionRate =
      nonRejected > 0 ? Math.round((completedOrPickedUp / nonRejected) * 100) : 0;

    const serviceRows = Array.from(serviceMap.entries())
      .map(([serviceId, s]) => ({
        serviceId,
        name: s.name,
        orderCount: s.orders.size,
        pages: s.pages,
        estimated: s.estimated,
      }))
      .sort((a, b) => b.estimated - a.estimated || b.orderCount - a.orderCount);

    const paperRows = Array.from(paperMap.entries())
      .map(([paperType, p]) => ({
        paperType,
        sheets: p.sheets,
        items: p.items,
      }))
      .sort((a, b) => b.sheets - a.sheets);

    const dailySeries = Array.from(dailyMap.values()).sort((a, b) =>
      a.dateKey.localeCompare(b.dateKey)
    );

    const bindingRows = Array.from(bindingMap.entries())
      .map(([binding, copies]) => ({ binding, copies }))
      .sort((a, b) => b.copies - a.copies);

    return {
      collectedRevenue,
      paidOrders,
      pendingReceivable,
      totalEstimatedValue,
      totalPages,
      totalCopies,
      totalItems,
      avgOrderValue,
      completionRate,
      completedOrPickedUp,
      rushOrPriorityCount,
      colorItems,
      bwItems,
      statusCounts,
      turnaroundCounts,
      paymentMethodTotals,
      serviceRows,
      paperRows,
      dailySeries,
      bindingRows,
    };
  }, [filteredRequests, services]);

  function handleExportCsv() {
    const headers = [
      'Queue Code',
      'Submitted At',
      'Customer Name',
      'Customer Email',
      'Status',
      'Turnaround',
      'Services',
      'Total Sheets',
      'Estimated Total (PHP)',
      'Paid Amount (PHP)',
      'Payment Method',
      'Paid At',
    ];

    const rows = filteredRequests.map((req) => {
      const serviceNames = req.items
        .map((it) => it.serviceName || it.serviceId)
        .join(' + ');
      const totalSheets = req.items.reduce(
        (sum, it) =>
          sum + Math.max(1, it.copies || 1) * Math.max(1, it.printOptions.pagesPerCopy || 1),
        0
      );
      return [
        req.queueCode,
        new Date(req.submittedAt).toLocaleString('en-PH'),
        req.customerName,
        req.customerEmail,
        STATUS_LABELS[req.status],
        TURNAROUND_LABELS[req.turnaround],
        serviceNames,
        totalSheets,
        req.totalEstimatedPrice.toFixed(2),
        req.paymentRecord ? req.paymentRecord.amount.toFixed(2) : '0.00',
        req.paymentRecord ? req.paymentRecord.method : 'UNPAID',
        req.paymentRecord ? new Date(req.paymentRecord.paidAt).toLocaleString('en-PH') : '',
      ];
    });

    const csvContent = [
      headers.map(escapeCsvCell).join(','),
      ...rows.map((r) => r.map(escapeCsvCell).join(',')),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.setAttribute('download', `hannah-print-report-${dateStamp}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function handleResetFilters() {
    setTimeRange('ALL');
    setStatusScope('ALL');
    setSearchTerm('');
  }

  const maxDailyValue = Math.max(
    1,
    ...metrics.dailySeries.map((d) => Math.max(d.estimated, d.collected))
  );
  const maxServiceEstimated = Math.max(1, ...metrics.serviceRows.map((s) => s.estimated));
  const maxPaperSheets = Math.max(1, ...metrics.paperRows.map((p) => p.sheets));
  const customerCount = users.filter((u) => u.role === 'CUSTOMER').length;
  const activeHoverDay =
    metrics.dailySeries.find((d) => d.dateKey === hoveredDayKey) ||
    metrics.dailySeries[metrics.dailySeries.length - 1] ||
    null;

  return (
    <div className="space-y-8">
      {/* Header + Primary Report Actions */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-blue-700">Shop Reports & Analytics</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Print Volume, Revenue & Turnaround Insights
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Live operational analytics computed from {requests.length} shop requests and{' '}
            {customerCount} registered customers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Printer className="h-3.5 w-3.5" />
            Print Report
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredRequests.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Interactive Filter Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between print:hidden">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(
              [
                { id: 'ALL', label: 'All Time' },
                { id: 'TODAY', label: 'Today' },
                { id: '7D', label: 'Last 7 Days' },
                { id: '30D', label: 'Last 30 Days' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTimeRange(opt.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  timeRange === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by request status group"
            value={statusScope}
            onChange={(e) => setStatusScope(e.target.value as StatusScopeFilter)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active Queue Only</option>
            <option value="COMPLETED_PAID">Ready & Picked Up</option>
            <option value="REJECTED">Rejected Only</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search ticket, customer, service..."
              className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400"
            />
          </div>
          {(timeRange !== 'ALL' || statusScope !== 'ALL' || searchTerm) && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* 4-Column KPI Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Collected Revenue</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {formatPHP(metrics.collectedRevenue)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {metrics.paidOrders} paid · {formatPHP(metrics.pendingReceivable)} pending pickup
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Print Requests</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {filteredRequests.length}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {metrics.completedOrPickedUp} ready/picked up · {metrics.completionRate}% completion
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total Pages Ordered</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {metrics.totalPages.toLocaleString()}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {metrics.totalCopies} copies across {metrics.totalItems} print items
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Average Order Value</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatPHP(metrics.avgOrderValue)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            Est. pipeline {formatPHP(metrics.totalEstimatedValue)} · {metrics.rushOrPriorityCount} rush
          </p>
        </div>
      </div>

      {filteredRequests.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <BarChart3 className="mx-auto h-8 w-8 text-slate-400" />
          <h2 className="mt-3 text-base font-semibold text-slate-900">
            No print requests match the current filter
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Adjust the timeframe, status scope, or search text to inspect shop volume and revenue reports.
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Filters
          </button>
        </div>
      ) : (
        <>
          {/* Row 1: Daily Volume/Value Chart + Pipeline Status Distribution */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Daily Order Value & Collection Trend
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Estimated billable volume vs. collected payments grouped by submission date.
                  </p>
                </div>
                {activeHoverDay && (
                  <div className="text-left sm:text-right">
                    <p className="text-xs font-semibold text-slate-900">
                      {formatShortDate(activeHoverDay.dateKey)} ·{' '}
                      <span className="font-mono tabular-nums">{activeHoverDay.count} orders</span>
                    </p>
                    <p className="font-mono text-xs text-slate-600 tabular-nums">
                      Est. {formatPHP(activeHoverDay.estimated)} · Paid{' '}
                      {formatPHP(activeHoverDay.collected)}
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-6">
                <div className="flex h-52 items-end gap-3 border-b border-slate-200 pb-2">
                  {metrics.dailySeries.map((day) => {
                    const estHeight = Math.max(8, Math.round((day.estimated / maxDailyValue) * 128));
                    const paidHeight =
                      day.collected > 0
                        ? Math.max(6, Math.round((day.collected / maxDailyValue) * 128))
                        : 0;
                    const isFocused = activeHoverDay?.dateKey === day.dateKey;

                    return (
                      <button
                        key={day.dateKey}
                        type="button"
                        onMouseEnter={() => setHoveredDayKey(day.dateKey)}
                        onFocus={() => setHoveredDayKey(day.dateKey)}
                        className={`group flex flex-1 flex-col items-center justify-end gap-1.5 rounded-t px-1 pt-2 transition-colors ${
                          isFocused ? 'bg-slate-50' : 'hover:bg-slate-50/70'
                        }`}
                      >
                        <span className="font-mono text-[11px] font-medium text-slate-600 tabular-nums">
                          {day.count}
                        </span>
                        <svg
                          viewBox="0 0 44 136"
                          className="h-36 w-full max-w-[52px]"
                          role="img"
                          aria-label={`${formatShortDate(day.dateKey)}: ${day.count} orders, estimated ${formatPHP(day.estimated)}, collected ${formatPHP(day.collected)}`}
                        >
                          <rect
                            x="4"
                            y={136 - estHeight}
                            width="16"
                            height={estHeight}
                            rx="3"
                            className="fill-blue-600/85"
                          />
                          {paidHeight > 0 && (
                            <rect
                              x="24"
                              y={136 - paidHeight}
                              width="16"
                              height={paidHeight}
                              rx="3"
                              className="fill-emerald-600"
                            />
                          )}
                        </svg>
                        <span className="font-mono text-[10px] text-slate-500 whitespace-nowrap">
                          {formatShortDate(day.dateKey)}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="inline-block h-2.5 w-2.5 rounded-xs bg-blue-600/85" />
                      Estimated Order Total
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="inline-block h-2.5 w-2.5 rounded-xs bg-emerald-600" />
                      Collected Payment
                    </span>
                  </div>
                  <span className="font-mono tabular-nums">
                    {metrics.dailySeries.length}{' '}
                    {metrics.dailySeries.length === 1 ? 'active day' : 'active days'}
                  </span>
                </div>
              </div>
            </section>

            {/* Pipeline Status Distribution */}
            <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
              <h2 className="text-base font-semibold text-slate-900">
                Queue Status Distribution
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Current request counts across every print workflow stage.
              </p>

              <div className="mt-5 space-y-3">
                {(Object.keys(STATUS_LABELS) as RequestStatus[]).map((status) => {
                  const count = metrics.statusCounts[status];
                  const pct =
                    filteredRequests.length > 0
                      ? Math.round((count / filteredRequests.length) * 100)
                      : 0;
                  return (
                    <div key={status} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700">
                          {STATUS_LABELS[status]}
                        </span>
                        <span className="font-mono text-slate-600 tabular-nums">
                          {count} ({pct}%)
                        </span>
                      </div>
                      <svg
                        viewBox="0 0 100 6"
                        preserveAspectRatio="none"
                        className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
                        aria-hidden="true"
                      >
                        <rect
                          x="0"
                          y="0"
                          width={pct}
                          height="6"
                          className={STATUS_BAR_FILL[status]}
                        />
                      </svg>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Row 2: Service Revenue Breakdown + Paper / Turnaround / Payment Mix */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6">
              <h2 className="text-base font-semibold text-slate-900">
                Service Category Performance
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Print jobs, sheet volume, and estimated revenue per service type.
              </p>

              <div className="mt-5 space-y-4">
                {metrics.serviceRows.map((svc) => {
                  const widthPct =
                    svc.estimated > 0
                      ? Math.max(4, Math.round((svc.estimated / maxServiceEstimated) * 100))
                      : 0;
                  return (
                    <div key={svc.serviceId} className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-3 text-xs">
                        <span className="font-medium text-slate-900">{svc.name}</span>
                        <span className="font-mono text-slate-700 tabular-nums shrink-0">
                          {svc.orderCount} orders · {svc.pages} pgs ·{' '}
                          <strong className="font-semibold text-slate-900">
                            {formatPHP(svc.estimated)}
                          </strong>
                        </span>
                      </div>
                      <svg
                        viewBox="0 0 100 6"
                        preserveAspectRatio="none"
                        className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
                        aria-hidden="true"
                      >
                        <rect x="0" y="0" width={widthPct} height="6" className="fill-blue-700" />
                      </svg>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6 space-y-6">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Paper Stock Demand
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Total sheets ordered by paper grade.
                </p>

                <div className="mt-4 space-y-3">
                  {metrics.paperRows.map((paper) => {
                    const pct = Math.max(4, Math.round((paper.sheets / maxPaperSheets) * 100));
                    return (
                      <div key={paper.paperType} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-700">{paper.paperType}</span>
                          <span className="font-mono text-slate-700 tabular-nums">
                            {paper.sheets} sheets ({paper.items} items)
                          </span>
                        </div>
                        <svg
                          viewBox="0 0 100 6"
                          preserveAspectRatio="none"
                          className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100"
                          aria-hidden="true"
                        >
                          <rect x="0" y="0" width={pct} height="6" className="fill-emerald-600" />
                        </svg>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-5 sm:grid-cols-2">
                <div>
                  <h3 className="text-xs font-semibold text-slate-800">
                    In-Shop Cash Collection
                  </h3>
                  <dl className="mt-2.5 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <dt className="text-slate-600">Paid at Counter (Cash)</dt>
                      <dd className="font-mono font-medium text-emerald-700 tabular-nums">
                        {metrics.paymentMethodTotals.CASH.count} ·{' '}
                        {formatPHP(metrics.paymentMethodTotals.CASH.amount)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="text-slate-600">Pending Pickup Cash</dt>
                      <dd className="font-mono font-medium text-slate-900 tabular-nums">
                        {formatPHP(metrics.pendingReceivable)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="text-slate-600">Online Payment</dt>
                      <dd className="font-medium text-slate-500">Not included</dd>
                    </div>
                  </dl>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-slate-800">
                    Turnaround & Color Mix
                  </h3>
                  <dl className="mt-2.5 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <dt className="text-slate-600">Full Color / B&amp;W Items</dt>
                      <dd className="font-mono font-medium text-slate-900 tabular-nums">
                        {metrics.colorItems} / {metrics.bwItems}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="text-slate-600">Express / Priority SLA</dt>
                      <dd className="font-mono font-medium text-slate-900 tabular-nums">
                        {metrics.turnaroundCounts.EXPRESS_1H} /{' '}
                        {metrics.turnaroundCounts.PRIORITY_3H}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="text-slate-600">Standard / Scheduled</dt>
                      <dd className="font-mono font-medium text-slate-900 tabular-nums">
                        {metrics.turnaroundCounts.STANDARD} /{' '}
                        {metrics.turnaroundCounts.SCHEDULED}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
            </section>
          </div>

          {/* Row 3: Financial & Job Ledger Table */}
          <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex flex-col gap-2 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-4 w-4 text-blue-700" />
                <h2 className="text-base font-semibold text-slate-900">
                  Print Order &amp; Payment Ledger
                </h2>
              </div>
              <p className="font-mono text-xs text-slate-500 tabular-nums">
                Showing {filteredRequests.length}{' '}
                {filteredRequests.length === 1 ? 'record' : 'records'}
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold whitespace-nowrap">Ticket</th>
                    <th className="px-4 py-2.5 font-semibold whitespace-nowrap">Submitted</th>
                    <th className="px-4 py-2.5 font-semibold whitespace-nowrap">Customer</th>
                    <th className="px-4 py-2.5 font-semibold">Services &amp; Specs</th>
                    <th className="px-4 py-2.5 font-semibold whitespace-nowrap">Turnaround</th>
                    <th className="px-4 py-2.5 font-semibold whitespace-nowrap">Status</th>
                    <th className="px-4 py-2.5 text-right font-semibold whitespace-nowrap">
                      Estimated
                    </th>
                    <th className="px-4 py-2.5 text-right font-semibold whitespace-nowrap">
                      Paid / Method
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredRequests.map((req) => {
                    const totalSheets = req.items.reduce(
                      (sum, it) =>
                        sum +
                        Math.max(1, it.copies || 1) *
                          Math.max(1, it.printOptions.pagesPerCopy || 1),
                      0
                    );
                    const servicesLabel = req.items
                      .map((it) => it.serviceName || 'Print Job')
                      .join(', ');

                    return (
                      <tr key={req.requestId} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5 font-mono font-semibold text-slate-900 whitespace-nowrap">
                          {req.queueCode}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-slate-500 whitespace-nowrap tabular-nums">
                          {new Date(req.submittedAt).toLocaleString('en-PH', {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                        <td className="px-4 py-2.5">
                          <p className="font-medium text-slate-900">{req.customerName}</p>
                          <p className="text-[11px] text-slate-500">{req.customerEmail}</p>
                        </td>
                        <td className="px-4 py-2.5 text-slate-700">
                          <p className="font-medium text-slate-800">{servicesLabel}</p>
                          <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                            {totalSheets} sheets total
                          </p>
                        </td>
                        <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap">
                          {req.turnaround === 'EXPRESS_1H'
                            ? 'Express 1h'
                            : req.turnaround === 'PRIORITY_3H'
                            ? 'Priority 2–3h'
                            : req.turnaround === 'SCHEDULED'
                            ? 'Scheduled'
                            : 'Standard'}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-slate-800 whitespace-nowrap">
                          {STATUS_LABELS[req.status]}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-medium text-slate-900 whitespace-nowrap tabular-nums">
                          {formatPHP(req.totalEstimatedPrice)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono whitespace-nowrap tabular-nums">
                          {req.paymentRecord ? (
                            <span className="font-semibold text-emerald-700">
                              {formatPHP(req.paymentRecord.amount)} · {req.paymentRecord.method}
                            </span>
                          ) : (
                            <span className="text-slate-400">Pending</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
