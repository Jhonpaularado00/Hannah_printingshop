import { Download, FileText, X } from 'lucide-react';
import { formatFileSize, type UploadedFile } from '../types';

interface FilePreviewModalProps {
  file: UploadedFile | null;
  onClose: () => void;
}

export function FilePreviewModal({ file, onClose }: FilePreviewModalProps) {
  if (!file) return null;

  const fileUrl = `/api/files/${encodeURIComponent(file.storagePath)}`;
  const downloadUrl = `${fileUrl}?download=1`;
  const isImage = file.mimeType.startsWith('image/');
  const isPdf = file.mimeType === 'application/pdf' || file.fileName.toLowerCase().endsWith('.pdf');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="file-preview-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-3.5">
          <div className="min-w-0">
            <h3 id="file-preview-title" className="truncate text-base font-semibold text-slate-900">
              {file.fileName}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
              {file.mimeType} · {formatFileSize(file.fileSize)}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={downloadUrl}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Download
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close file preview"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-slate-100 p-4">
          {isImage ? (
            <div className="flex items-center justify-center">
              <img
                src={fileUrl}
                alt={file.fileName}
                referrerPolicy="no-referrer"
                className="max-h-[72vh] rounded-lg border border-slate-200 bg-white object-contain"
              />
            </div>
          ) : isPdf ? (
            <iframe
              src={fileUrl}
              title={file.fileName}
              className="h-[72vh] w-full rounded-lg border border-slate-200 bg-white"
            />
          ) : (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600">
                <FileText className="h-6 w-6" />
              </div>
              <p className="mt-4 text-sm font-medium text-slate-900">
                Browser preview is unavailable for this document format
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Download the file to inspect margins, fonts, and layout in its native editor before printing.
              </p>
              <a
                href={downloadUrl}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800"
              >
                <Download className="h-3.5 w-3.5" />
                Download {file.fileName}
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
