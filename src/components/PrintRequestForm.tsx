import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Minus,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  BINDING_FEE,
  TURNAROUND_LABELS,
  TURNAROUND_SURCHARGE,
  estimateItemPrice,
  formatFileSize,
  formatPHP,
  type BindingOption,
  type ColorMode,
  type DimensionPreset,
  type DuplexMode,
  type PaperType,
  type PrintOptions,
  type PrintingRequest,
  type PrintingService,
  type TurnaroundOption,
  type UploadedFile,
  type User,
} from '../types';
import { readApiJson } from '../utils/api';

interface PrintRequestFormProps {
  services: PrintingService[];
  activeQueueCount: number;
  currentUser: User;
  authToken: string;
  onRequestCreated: (request: PrintingRequest) => void;
  onNavigateToQueue: (queueCode?: string) => void;
  onPreviewFile: (file: UploadedFile) => void;
}

interface DraftPrintItem {
  localId: string;
  serviceId: string;
  copies: number;
  printOptions: PrintOptions;
  notes: string;
  files: UploadedFile[];
  isUploading: boolean;
  uploadError: string | null;
}

const PAPER_TYPES: PaperType[] = [
  'Bond Paper 70gsm',
  'Bond Paper 80gsm (Thesis Grade)',
  'Glossy Photo Paper 200gsm',
  'Matte Cardstock 250gsm',
  'Parchment Certificate Paper',
  'Sticker / Vinyl Sheet',
];

const DIMENSION_PRESETS: DimensionPreset[] = [
  'Letter (8.5" × 11")',
  'A4 (210 × 297 mm)',
  'Legal / Long (8.5" × 13")',
  'A3 (297 × 420 mm)',
  '4R Photo (4" × 6")',
  'Custom',
];

const QUICK_INSTRUCTION_SNIPPETS = [
  'Leave 1.5" left margin for binding',
  'Fit to page / do not crop borders',
  'Check alignment before printing all copies',
  'Print color only on figures and charts',
];

function createBlankItem(defaultServiceId: string): DraftPrintItem {
  return {
    localId: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    serviceId: defaultServiceId,
    copies: 1,
    printOptions: {
      paperType: 'Bond Paper 80gsm (Thesis Grade)',
      dimensionPreset: 'Letter (8.5" × 11")',
      customWidth: 8.5,
      customHeight: 11,
      customUnit: 'in',
      colorMode: 'B&W',
      duplexMode: 'SINGLE_SIDED',
      binding: 'NONE',
      pagesPerCopy: 1,
    },
    notes: '',
    files: [],
    isUploading: false,
    uploadError: null,
  };
}

export function PrintRequestForm({
  services,
  activeQueueCount,
  currentUser,
  authToken,
  onRequestCreated,
  onNavigateToQueue,
  onPreviewFile,
}: PrintRequestFormProps) {
  const activeServices = useMemo(() => services.filter((s) => s.active), [services]);
  const defaultServiceId = activeServices[0]?.serviceId || services[0]?.serviceId || '';

  const [customerName, setCustomerName] = useState(currentUser.name);
  const [customerEmail, setCustomerEmail] = useState(currentUser.email);
  const [turnaround, setTurnaround] = useState<TurnaroundOption>('STANDARD');
  const [desiredPickupAt, setDesiredPickupAt] = useState('');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [items, setItems] = useState<DraftPrintItem[]>(() => [createBlankItem(defaultServiceId)]);

  const [dragOverItemId, setDragOverItemId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedRequest, setSubmittedRequest] = useState<PrintingRequest | null>(null);

  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // Sync default serviceId if services load asynchronously
  React.useEffect(() => {
    if (defaultServiceId) {
      setItems((prev) =>
        prev.map((item) => (item.serviceId ? item : { ...item, serviceId: defaultServiceId }))
      );
    }
  }, [defaultServiceId]);

  const itemTotals = useMemo(() => {
    return items.map((item) => {
      const svc = services.find((s) => s.serviceId === item.serviceId);
      const base = svc?.basePrice ?? 2.0;
      return estimateItemPrice(base, item.copies, item.printOptions);
    });
  }, [items, services]);

  const itemsSubtotal = useMemo(
    () => itemTotals.reduce((acc, v) => acc + v, 0),
    [itemTotals]
  );
  const turnaroundFee = TURNAROUND_SURCHARGE[turnaround] ?? 0;
  const totalEstimate = Math.round((itemsSubtotal + turnaroundFee) * 100) / 100;

  const estimatedMinutes = useMemo(() => {
    if (turnaround === 'EXPRESS_1H') return 35 + activeQueueCount * 5;
    if (turnaround === 'PRIORITY_3H') return 60 + activeQueueCount * 10;
    return 90 + activeQueueCount * 15;
  }, [turnaround, activeQueueCount]);

  function updateItem(localId: string, updater: (item: DraftPrintItem) => DraftPrintItem) {
    setItems((prev) => prev.map((it) => (it.localId === localId ? updater(it) : it)));
  }

  function updateItemOptions(localId: string, patch: Partial<PrintOptions>) {
    updateItem(localId, (it) => ({
      ...it,
      printOptions: { ...it.printOptions, ...patch },
    }));
  }

  async function handleFilesUpload(localId: string, fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;

    updateItem(localId, (it) => ({ ...it, isUploading: true, uploadError: null }));
    setSubmitError(null);

    try {
      const formData = new FormData();
      Array.from(fileList).forEach((file) => {
        formData.append('files', file);
      });

      const response = await fetch('/api/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
        body: formData,
      });

      const data = await readApiJson<{ files?: UploadedFile[]; error?: string }>(response);
      if (!response.ok) {
        throw new Error(data.error || 'File upload failed.');
      }

      const uploaded: UploadedFile[] = data.files || [];
      updateItem(localId, (it) => ({
        ...it,
        isUploading: false,
        files: [...it.files, ...uploaded],
      }));
    } catch (err) {
      updateItem(localId, (it) => ({
        ...it,
        isUploading: false,
        uploadError: err instanceof Error ? err.message : 'Unable to upload file.',
      }));
    }
  }

  function handleRemoveFile(localId: string, fileId: string) {
    const targetItem = items.find((it) => it.localId === localId);
    const targetFile = targetItem?.files.find((f) => f.fileId === fileId);
    updateItem(localId, (it) => ({
      ...it,
      files: it.files.filter((f) => f.fileId !== fileId),
    }));
    if (targetFile?.storagePath) {
      void fetch(`/api/upload/${encodeURIComponent(targetFile.storagePath)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      }).catch(() => {});
    }
  }

  function handleAddItem() {
    setItems((prev) => [...prev, createBlankItem(defaultServiceId)]);
  }

  function handleRemoveItem(localId: string) {
    if (items.length <= 1) return;
    const targetItem = items.find((it) => it.localId === localId);
    setItems((prev) => prev.filter((it) => it.localId !== localId));
    if (targetItem) {
      for (const file of targetItem.files) {
        if (file.storagePath) {
          void fetch(`/api/upload/${encodeURIComponent(file.storagePath)}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${authToken}` },
          }).catch(() => {});
        }
      }
    }
  }

  function appendSnippet(snippet: string) {
    setSpecialInstructions((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return snippet;
      if (trimmed.toLowerCase().includes(snippet.toLowerCase())) return prev;
      return `${trimmed}\n• ${snippet}`;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);

    if (!customerName.trim()) {
      setSubmitError('Please enter your full name so staff can call your name at pickup.');
      return;
    }
    if (!customerEmail.trim() || !customerEmail.includes('@')) {
      setSubmitError('Please provide a valid email address to track your request.');
      return;
    }
    for (let i = 0; i < items.length; i++) {
      if (items[i].isUploading) {
        setSubmitError(`Please wait for files in Print Item ${i + 1} to finish uploading.`);
        return;
      }
      if (items[i].files.length === 0) {
        setSubmitError(`Please upload at least one file (PDF, DOCX, or image) for Print Item ${i + 1}.`);
        return;
      }
      if (items[i].printOptions.dimensionPreset === 'Custom') {
        const w = Number(items[i].printOptions.customWidth);
        const h = Number(items[i].printOptions.customHeight);
        if (!w || w <= 0 || !h || h <= 0) {
          setSubmitError(`Please enter valid custom width and height values for Print Item ${i + 1}.`);
          return;
        }
      }
    }
    if (turnaround === 'SCHEDULED' && !desiredPickupAt) {
      setSubmitError('Please choose your desired pickup date and time.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/requests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerEmail: customerEmail.trim(),
          turnaround,
          desiredPickupAt: turnaround === 'SCHEDULED' ? desiredPickupAt : undefined,
          specialInstructions: specialInstructions.trim(),
          items: items.map((it) => ({
            serviceId: it.serviceId,
            copies: it.copies,
            printOptions: it.printOptions,
            notes: it.notes,
            files: it.files,
          })),
        }),
      });

      const data = await readApiJson<{ request: PrintingRequest; error?: string }>(response);
      if (!response.ok) {
        throw new Error(data.error || 'Failed to submit printing request.');
      }

      const created = data.request as PrintingRequest;
      onRequestCreated(created);
      setSubmittedRequest(created);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to submit print request.');
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleResetForm() {
    setSubmittedRequest(null);
    setSpecialInstructions('');
    setItems([createBlankItem(defaultServiceId)]);
    setSubmitError(null);
  }

  if (submittedRequest) {
    return (
      <div className="mx-auto max-w-3xl py-4">
        <div className="rounded-xl border border-slate-200 bg-white p-8">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-emerald-700">
                Print Request Submitted · Sent to Staff Review
              </p>
              <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
                Ticket {submittedRequest.queueCode}
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Your files are securely stored and queued for Hannah Printing Shop review. Pay in-shop upon pickup.
              </p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 border-y border-slate-200 py-5 sm:grid-cols-3">
            <div>
              <p className="text-xs text-slate-500">Customer</p>
              <p className="mt-1 text-sm font-medium text-slate-900">{submittedRequest.customerName}</p>
              <p className="text-xs text-slate-500">{submittedRequest.customerEmail}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Turnaround & Ready Estimate</p>
              <p className="mt-1 text-sm font-medium text-slate-900">
                {TURNAROUND_LABELS[submittedRequest.turnaround]}
              </p>
              <p className="text-xs text-slate-500 tabular-nums">
                Est. {new Date(submittedRequest.estimatedReadyAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Estimated Total (Pay at Pickup)</p>
              <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                {formatPHP(submittedRequest.totalEstimatedPrice)}
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-3">
            <p className="text-xs font-medium text-slate-700">Submitted Print Items</p>
            {submittedRequest.items.map((item, idx) => (
              <div
                key={item.itemId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-medium text-slate-900">
                    {idx + 1}. {item.serviceName} · {item.copies} {item.copies === 1 ? 'copy' : 'copies'} ({item.printOptions.pagesPerCopy} pp)
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {item.printOptions.paperType} · {item.printOptions.dimensionPreset} · {item.printOptions.colorMode === 'FULL_COLOR' ? 'Full Color' : 'B&W'} · {item.files.length} file(s)
                  </p>
                </div>
                <span className="font-mono text-sm font-medium text-slate-900 tabular-nums">
                  {formatPHP(item.estimatedItemTotal)}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigateToQueue(submittedRequest.queueCode)}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-800 whitespace-nowrap"
            >
              Track {submittedRequest.queueCode} in Live Queue
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleResetForm}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              Submit Another Request
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-col gap-2 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-blue-700">
            Hannah Printing Shop · Sorsogon State University – Bulan Campus
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl [text-wrap:balance]">
            Submit a Printing Service Request
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
            Upload your documents or images online, specify paper grade, exact dimensions, quantity, and pickup timeline—skip counter waiting lines.
          </p>
        </div>
        <div className="text-left sm:text-right shrink-0">
          <p className="text-xs text-slate-500">Current Shop Queue</p>
          <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
            {activeQueueCount} active {activeQueueCount === 1 ? 'job' : 'jobs'} · ~{estimatedMinutes} min est.
          </p>
        </div>
      </div>

      {submitError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span>{submitError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        {/* Left Main Form Column */}
        <div className="space-y-6 lg:col-span-8">
          {/* 1. Customer Identification */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900">
              01. Customer Details
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Used for your queue ticket, real-time pickup lookup, and counter release verification.
            </p>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="customer-name" className="block text-xs font-medium text-slate-700">
                  Full Name <span className="text-red-600">*</span>
                </label>
                <input
                  id="customer-name"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g., Alyssa G. Buiza"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
              </div>

              <div>
                <label htmlFor="customer-email" className="block text-xs font-medium text-slate-700">
                  Email Address <span className="text-red-600">*</span>
                </label>
                <input
                  id="customer-email"
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="e.g., customer@hannahprint.ph"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
              </div>
            </div>
          </section>

          {/* 2. Print Items (File Upload + Paper + Dimensions + Quantity) */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  02. Print Files & Specifications
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Upload PDFs, documents, or images and configure paper stock, dimensions, and copy count.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddItem}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Another Item
              </button>
            </div>

            <div className="mt-5 divide-y divide-slate-200">
              {items.map((item, index) => {
                const itemSubtotal = itemTotals[index] ?? 0;
                const isDragging = dragOverItemId === item.localId;

                return (
                  <div key={item.localId} className={index > 0 ? 'pt-6 mt-6' : ''}>
                    <div className="flex items-center justify-between gap-4">
                      <h3 className="text-sm font-semibold text-slate-900">
                        Print Item {index + 1}
                      </h3>
                      <div className="flex items-center gap-4">
                        <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                          {formatPHP(itemSubtotal)}
                        </span>
                        {items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(item.localId)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Remove
                          </button>
                        )}
                      </div>
                    </div>

                    {/* File Upload Dropzone */}
                    <div className="mt-4">
                      <label className="block text-xs font-medium text-slate-700">
                        Upload Files (PDF, DOCX, PPTX, PNG, JPG, TIFF) <span className="text-red-600">*</span>
                      </label>
                      <div
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragOverItemId(item.localId);
                        }}
                        onDragLeave={() => setDragOverItemId(null)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setDragOverItemId(null);
                          handleFilesUpload(item.localId, e.dataTransfer.files);
                        }}
                        onClick={() => fileInputRefs.current[item.localId]?.click()}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            fileInputRefs.current[item.localId]?.click();
                          }
                        }}
                        className={`mt-1.5 flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-4 py-6 text-center transition-colors ${
                          isDragging
                            ? 'border-blue-600 bg-blue-50/70'
                            : 'border-slate-300 bg-slate-50/70 hover:border-slate-400 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          ref={(el) => {
                            fileInputRefs.current[item.localId] = el;
                          }}
                          type="file"
                          multiple
                          accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.png,.jpg,.jpeg,.webp,.tiff,.tif,.txt"
                          className="hidden"
                          onChange={(e) => {
                            handleFilesUpload(item.localId, e.target.files);
                            e.target.value = '';
                          }}
                        />
                        <Upload className="h-5 w-5 text-slate-500" />
                        <p className="mt-2 text-sm font-medium text-slate-800">
                          {item.isUploading ? 'Uploading files to private shop storage...' : 'Drop files here or click to browse'}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Up to 10 files per item · 50 MB max per file
                        </p>
                      </div>

                      {item.uploadError && (
                        <p className="mt-2 text-xs font-medium text-red-600">{item.uploadError}</p>
                      )}

                      {item.files.length > 0 && (
                        <ul className="mt-3 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
                          {item.files.map((file) => (
                            <li
                              key={file.fileId}
                              className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <FileText className="h-4 w-4 shrink-0 text-blue-700" />
                                <div className="min-w-0">
                                  <p className="truncate font-medium text-slate-900">{file.fileName}</p>
                                  <p className="text-xs text-slate-500 tabular-nums">
                                    {file.mimeType.split('/').pop()?.toUpperCase() || 'FILE'} · {formatFileSize(file.fileSize)}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => onPreviewFile(file)}
                                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  Preview
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveFile(item.localId, file.fileId)}
                                  aria-label={`Remove ${file.fileName}`}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {/* Service & Paper Type */}
                    <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-medium text-slate-700">
                          Printing Service
                        </label>
                        <select
                          value={item.serviceId}
                          onChange={(e) => updateItem(item.localId, (it) => ({ ...it, serviceId: e.target.value }))}
                          className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                        >
                          {activeServices.map((svc) => (
                            <option key={svc.serviceId} value={svc.serviceId}>
                              {svc.name} ({formatPHP(svc.basePrice)} {svc.unitLabel})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-700">
                          Paper Type / Media
                        </label>
                        <select
                          value={item.printOptions.paperType}
                          onChange={(e) =>
                            updateItemOptions(item.localId, { paperType: e.target.value as PaperType })
                          }
                          className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                        >
                          {PAPER_TYPES.map((paper) => (
                            <option key={paper} value={paper}>
                              {paper}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Dimensions, Copies, Pages */}
                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700">
                          Dimensions / Paper Size
                        </label>
                        <select
                          value={item.printOptions.dimensionPreset}
                          onChange={(e) =>
                            updateItemOptions(item.localId, {
                              dimensionPreset: e.target.value as DimensionPreset,
                            })
                          }
                          className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                        >
                          {DIMENSION_PRESETS.map((dim) => (
                            <option key={dim} value={dim}>
                              {dim}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-700">
                          Quantity (Copies)
                        </label>
                        <div className="mt-1.5 flex items-center rounded-lg border border-slate-300 bg-white">
                          <button
                            type="button"
                            onClick={() =>
                              updateItem(item.localId, (it) => ({
                                ...it,
                                copies: Math.max(1, it.copies - 1),
                              }))
                            }
                            aria-label="Decrease quantity"
                            className="flex h-9 w-9 items-center justify-center text-slate-600 hover:bg-slate-50"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <input
                            type="number"
                            min={1}
                            max={1000}
                            value={item.copies}
                            onChange={(e) =>
                              updateItem(item.localId, (it) => ({
                                ...it,
                                copies: Math.max(1, parseInt(e.target.value || '1', 10)),
                              }))
                            }
                            className="w-full border-x border-slate-200 bg-transparent py-1.5 text-center font-mono text-sm text-slate-900 tabular-nums focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateItem(item.localId, (it) => ({
                                ...it,
                                copies: it.copies + 1,
                              }))
                            }
                            aria-label="Increase quantity"
                            className="flex h-9 w-9 items-center justify-center text-slate-600 hover:bg-slate-50"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-700">
                          Pages per Copy
                        </label>
                        <div className="mt-1.5 flex items-center rounded-lg border border-slate-300 bg-white">
                          <button
                            type="button"
                            onClick={() =>
                              updateItemOptions(item.localId, {
                                pagesPerCopy: Math.max(1, item.printOptions.pagesPerCopy - 1),
                              })
                            }
                            aria-label="Decrease pages per copy"
                            className="flex h-9 w-9 items-center justify-center text-slate-600 hover:bg-slate-50"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <input
                            type="number"
                            min={1}
                            max={2000}
                            value={item.printOptions.pagesPerCopy}
                            onChange={(e) =>
                              updateItemOptions(item.localId, {
                                pagesPerCopy: Math.max(1, parseInt(e.target.value || '1', 10)),
                              })
                            }
                            className="w-full border-x border-slate-200 bg-transparent py-1.5 text-center font-mono text-sm text-slate-900 tabular-nums focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateItemOptions(item.localId, {
                                pagesPerCopy: item.printOptions.pagesPerCopy + 1,
                              })
                            }
                            aria-label="Increase pages per copy"
                            className="flex h-9 w-9 items-center justify-center text-slate-600 hover:bg-slate-50"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Custom Dimensions Input Row */}
                    {item.printOptions.dimensionPreset === 'Custom' && (
                      <div className="mt-4 grid grid-cols-1 gap-3 rounded-lg bg-slate-50 p-3.5 sm:grid-cols-3">
                        <div>
                          <label className="block text-xs font-medium text-slate-700">Width</label>
                          <input
                            type="number"
                            step="0.1"
                            min="0.5"
                            value={item.printOptions.customWidth ?? ''}
                            onChange={(e) =>
                              updateItemOptions(item.localId, {
                                customWidth: parseFloat(e.target.value) || 0,
                              })
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm tabular-nums focus:border-blue-600 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700">Height</label>
                          <input
                            type="number"
                            step="0.1"
                            min="0.5"
                            value={item.printOptions.customHeight ?? ''}
                            onChange={(e) =>
                              updateItemOptions(item.localId, {
                                customHeight: parseFloat(e.target.value) || 0,
                              })
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm tabular-nums focus:border-blue-600 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700">Unit</label>
                          <select
                            value={item.printOptions.customUnit ?? 'in'}
                            onChange={(e) =>
                              updateItemOptions(item.localId, {
                                customUnit: e.target.value as 'in' | 'cm' | 'mm',
                              })
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
                          >
                            <option value="in">Inches (in)</option>
                            <option value="cm">Centimeters (cm)</option>
                            <option value="mm">Millimeters (mm)</option>
                          </select>
                        </div>
                      </div>
                    )}

                    {/* Color Mode, Duplex, Binding */}
                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <div>
                        <span className="block text-xs font-medium text-slate-700">Color Mode</span>
                        <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
                          {(['B&W', 'FULL_COLOR'] as ColorMode[]).map((mode) => (
                            <button
                              key={mode}
                              type="button"
                              onClick={() => updateItemOptions(item.localId, { colorMode: mode })}
                              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                                item.printOptions.colorMode === mode
                                  ? 'bg-white text-slate-900 shadow-xs'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {mode === 'B&W' ? 'Black & White' : 'Full Color'}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <span className="block text-xs font-medium text-slate-700">Print Sides</span>
                        <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
                          {(['SINGLE_SIDED', 'BACK_TO_BACK'] as DuplexMode[]).map((side) => (
                            <button
                              key={side}
                              type="button"
                              onClick={() => updateItemOptions(item.localId, { duplexMode: side })}
                              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                                item.printOptions.duplexMode === side
                                  ? 'bg-white text-slate-900 shadow-xs'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {side === 'SINGLE_SIDED' ? 'Single-Sided' : 'Back-to-Back'}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-700">
                          Finishing / Binding
                        </label>
                        <select
                          value={item.printOptions.binding}
                          onChange={(e) =>
                            updateItemOptions(item.localId, {
                              binding: e.target.value as BindingOption,
                            })
                          }
                          className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                        >
                          <option value="NONE">Loose Sheets (₱0)</option>
                          <option value="STAPLED">Corner Stapled (+{formatPHP(BINDING_FEE.STAPLED)}/copy)</option>
                          <option value="RING_BOUND">Ring Bound (+{formatPHP(BINDING_FEE.RING_BOUND)}/copy)</option>
                          <option value="SOFTBOUND">Thesis Softbound (+{formatPHP(BINDING_FEE.SOFTBOUND)}/copy)</option>
                          <option value="HARDBOUND">Thesis Hardbound (+{formatPHP(BINDING_FEE.HARDBOUND)}/copy)</option>
                        </select>
                      </div>
                    </div>

                    {/* Item-level Note */}
                    <div className="mt-4">
                      <label className="block text-xs font-medium text-slate-700">
                        Item-Specific Notes (optional)
                      </label>
                      <input
                        type="text"
                        value={item.notes}
                        onChange={(e) => updateItem(item.localId, (it) => ({ ...it, notes: e.target.value }))}
                        placeholder="e.g., Clear front acetate cover, black coil ring"
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 3. Desired Turnaround Time & Special Instructions */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900">
              03. Desired Turnaround Time & Special Instructions
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Choose when you need your prints ready and share any formatting or pickup notes for the shop staff.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(['STANDARD', 'PRIORITY_3H', 'EXPRESS_1H', 'SCHEDULED'] as TurnaroundOption[]).map(
                (option) => {
                  const selected = turnaround === option;
                  const surcharge = TURNAROUND_SURCHARGE[option];
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setTurnaround(option)}
                      className={`flex items-start justify-between gap-3 rounded-lg border p-3.5 text-left transition-colors ${
                        selected
                          ? 'border-blue-700 bg-blue-50/60 ring-1 ring-blue-700'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900">{TURNAROUND_LABELS[option]}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {option === 'STANDARD' && 'Processed in regular FIFO queue order'}
                          {option === 'PRIORITY_3H' && 'Ideal for same-afternoon class or defense'}
                          {option === 'EXPRESS_1H' && 'Front-of-queue handling for urgent deadlines'}
                          {option === 'SCHEDULED' && 'Pick a specific date & time for counter pickup'}
                        </p>
                      </div>
                      <span className="font-mono text-xs font-semibold text-slate-800 tabular-nums shrink-0">
                        {surcharge > 0 ? `+${formatPHP(surcharge)}` : 'Standard'}
                      </span>
                    </button>
                  );
                }
              )}
            </div>

            {turnaround === 'SCHEDULED' && (
              <div className="mt-4">
                <label htmlFor="desired-pickup" className="block text-xs font-medium text-slate-700">
                  Desired Pickup Date & Time <span className="text-red-600">*</span>
                </label>
                <input
                  id="desired-pickup"
                  type="datetime-local"
                  value={desiredPickupAt}
                  onChange={(e) => setDesiredPickupAt(e.target.value)}
                  className="mt-1.5 w-full max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
              </div>
            )}

            <div className="mt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="special-instructions" className="block text-xs font-medium text-slate-700">
                  Special Instructions for Shop Staff
                </label>
                <span className="text-xs text-slate-400">Optional</span>
              </div>
              <textarea
                id="special-instructions"
                rows={4}
                value={specialInstructions}
                onChange={(e) => setSpecialInstructions(e.target.value)}
                placeholder="Example: Print pages 1–10 in Black & White and pages 11–14 in Full Color. Please double-check margins before ring binding."
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-500">Quick add:</span>
                {QUICK_INSTRUCTION_SNIPPETS.map((snippet) => (
                  <button
                    key={snippet}
                    type="button"
                    onClick={() => appendSnippet(snippet)}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700 hover:border-slate-300 hover:bg-slate-100"
                  >
                    + {snippet}
                  </button>
                ))}
              </div>
            </div>
          </section>
        </div>

        {/* Right Sticky Summary Column */}
        <aside className="lg:sticky lg:top-6 lg:col-span-4">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900">Request Summary</h2>
            <p className="mt-1 text-xs text-slate-500">
              Review cost estimate and turnaround before joining the shop queue.
            </p>

            <div className="mt-5 space-y-3 border-t border-slate-200 pt-4 text-sm">
              {items.map((item, idx) => {
                const svc = services.find((s) => s.serviceId === item.serviceId);
                return (
                  <div key={item.localId} className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">
                        {idx + 1}. {svc?.name || 'Printing Service'}
                      </p>
                      <p className="text-xs text-slate-500">
                        {item.copies} × {item.printOptions.pagesPerCopy} pp · {item.printOptions.paperType}
                      </p>
                      <p className="text-xs text-slate-500">
                        {item.printOptions.dimensionPreset === 'Custom'
                          ? `${item.printOptions.customWidth}×${item.printOptions.customHeight} ${item.printOptions.customUnit}`
                          : item.printOptions.dimensionPreset}{' '}
                        · {item.files.length} file(s)
                      </p>
                    </div>
                    <span className="font-mono text-sm font-medium text-slate-900 tabular-nums shrink-0">
                      {formatPHP(itemTotals[idx] ?? 0)}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 space-y-2 border-t border-slate-200 pt-4 text-sm">
              <div className="flex items-center justify-between text-slate-600">
                <span>Items Subtotal</span>
                <span className="font-mono tabular-nums">{formatPHP(itemsSubtotal)}</span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>Turnaround ({TURNAROUND_LABELS[turnaround].split('(')[0].trim()})</span>
                <span className="font-mono tabular-nums">
                  {turnaroundFee > 0 ? formatPHP(turnaroundFee) : '₱0.00'}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-slate-200 pt-3 text-base font-semibold text-slate-900">
                <span>Estimated Total</span>
                <span className="font-mono text-lg tabular-nums">{formatPHP(totalEstimate)}</span>
              </div>
            </div>

            <div className="mt-4 flex items-start gap-2.5 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
              <div>
                <p className="font-medium text-slate-900">
                  {turnaround === 'SCHEDULED' && desiredPickupAt
                    ? `Scheduled for ${new Date(desiredPickupAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`
                    : `Estimated ready in ~${estimatedMinutes} minutes`}
                </p>
                <p className="mt-0.5">
                  Cash payment is collected in-shop when you pick up your prints (online payment is not included).
                </p>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? 'Submitting Request...' : 'Submit Print Request'}
              {!isSubmitting && <ArrowRight className="h-4 w-4" />}
            </button>
          </div>
        </aside>
      </div>
    </form>
  );
}
