import { useMemo, useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import { generateBlenderPythonScript } from '../blender/generateBlenderScript';

interface BlenderScriptModalProps {
  open: boolean;
  onClose: () => void;
}

export function BlenderScriptModal({ open, onClose }: BlenderScriptModalProps) {
  const [copied, setCopied] = useState(false);
  const scriptContent = useMemo(() => generateBlenderPythonScript(), []);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(scriptContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleDownload = () => {
    const blob = new Blob([scriptContent], { type: 'text/x-python' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mountain_guard_stream_fair_2026.py';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="blender-modal-title"
    >
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col rounded-xl border border-slate-700 bg-[#12161f] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div>
            <h2
              id="blender-modal-title"
              className="font-display text-base font-semibold text-slate-100"
            >
              Blender 4.x Python Scene Generator
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Builds all 14 collections, 2 central Himalayan mountains, closed loop road, Cycles 1920×1080 (256 samples, AgX), 7+ cameras, and the interactive Blender Control Center panel.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#181f2b] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-[#222b3b]"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy Script</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download .py</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="overflow-auto p-4">
          <pre className="font-mono-tabular whitespace-pre rounded-lg border border-slate-800 bg-[#0b0e14] p-4 text-xs leading-relaxed text-slate-300">
            {scriptContent}
          </pre>
        </div>
      </div>
    </div>
  );
}
