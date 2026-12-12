import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Smartphone, Wifi, X } from 'lucide-react';
import QRCode from 'qrcode';
import { readApiJson } from '../utils/api';

interface MobileAccessModalProps {
  open: boolean;
  onClose: () => void;
}

interface NetworkInfo {
  port: number;
  localUrl: string;
  networkUrls: string[];
  appUrl: string | null;
}

export function MobileAccessModal({ open, onClose }: MobileAccessModalProps) {
  const [networkInfo, setNetworkInfo] = useState<NetworkInfo | null>(null);
  const [selectedUrl, setSelectedUrl] = useState('');
  const [qrSvg, setQrSvg] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const isLocalHostBrowser = useMemo(() => {
    const host = window.location.hostname;
    return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
  }, []);

  useEffect(() => {
    if (!open) return;
    let active = true;

    fetch('/api/network-info')
      .then((res) => (res.ok ? readApiJson<NetworkInfo>(res) : null))
      .then((data: NetworkInfo | null) => {
        if (!active) return;
        setNetworkInfo(data);
        if (isLocalHostBrowser) {
          const preferred =
            data?.networkUrls?.[0] || data?.appUrl || window.location.origin;
          setSelectedUrl(preferred);
        } else {
          setSelectedUrl(window.location.origin);
        }
      })
      .catch(() => {
        if (!active) return;
        setSelectedUrl(window.location.origin);
      });

    return () => {
      active = false;
    };
  }, [open, isLocalHostBrowser]);

  useEffect(() => {
    if (!open || !selectedUrl) return;
    let active = true;
    QRCode.toDataURL(selectedUrl, {
      width: 220,
      margin: 2,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
      .then((dataUrl) => {
        if (active) setQrSvg(dataUrl);
      })
      .catch(() => {
        if (active) setQrSvg('');
      });

    return () => {
      active = false;
    };
  }, [open, selectedUrl]);

  if (!open) return null;

  const candidateUrls = Array.from(
    new Set(
      [
        ...(isLocalHostBrowser ? [] : [window.location.origin]),
        ...(networkInfo?.networkUrls || []),
        ...(networkInfo?.appUrl ? [networkInfo.appUrl] : []),
      ].filter(Boolean)
    )
  );

  async function handleCopy() {
    if (!selectedUrl) return;
    try {
      await navigator.clipboard.writeText(selectedUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be unavailable on non-HTTPS origins
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mobile-access-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <h2 id="mobile-access-title" className="text-base font-semibold text-slate-900">
                Open on Mobile Phone
              </h2>
              <p className="text-xs text-slate-500">
                Scan the QR code or open the link below on your phone
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close mobile instructions"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 flex flex-col items-center rounded-xl border border-slate-200 bg-slate-50 p-5">
          {qrSvg ? (
            <img
              src={qrSvg}
              alt={`QR code to open ${selectedUrl} on mobile`}
              className="h-44 w-44 rounded-lg border border-slate-200 bg-white p-2"
            />
          ) : (
            <div className="flex h-44 w-44 items-center justify-center rounded-lg border border-slate-200 bg-white text-xs text-slate-400">
              Generating QR...
            </div>
          )}

          <div className="mt-4 flex w-full items-center gap-2">
            <input
              type="text"
              readOnly
              value={selectedUrl}
              aria-label="Mobile URL"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>

          {candidateUrls.length > 1 && (
            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              {candidateUrls.map((url) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => setSelectedUrl(url)}
                  className={`rounded-md border px-2 py-1 font-mono text-[11px] transition-colors ${
                    selectedUrl === url
                      ? 'border-emerald-600 bg-emerald-50 font-semibold text-emerald-800'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {url.replace(/^https?:\/\//, '')}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="mt-4 space-y-2 rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-600">
          <p className="flex items-center gap-1.5 font-semibold text-slate-900">
            <Wifi className="h-3.5 w-3.5 text-emerald-700" />
            Quick Tips for Mobile Connection
          </p>
          {isLocalHostBrowser ? (
            <ol className="space-y-1.5 pl-4 list-decimal">
              <li>
                Do not type <span className="font-mono font-semibold">localhost</span> on your phone—use the{' '}
                <span className="font-mono font-semibold">http://192.168.x.x:3000</span> link above.
              </li>
              <li>Connect both your computer and mobile phone to the same Wi-Fi network.</li>
              <li>
                If it still cannot load on Windows, allow port <span className="font-mono font-semibold">3000</span> in Windows Defender Firewall.
              </li>
            </ol>
          ) : (
            <ol className="space-y-1.5 pl-4 list-decimal">
              <li>Scan the QR code with your phone camera to open the live web app directly.</li>
              <li>
                Tap <strong>Add to Home Screen</strong> (iOS Safari) or <strong>Install App</strong> (Android Chrome) to save it as a mobile app.
              </li>
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}
