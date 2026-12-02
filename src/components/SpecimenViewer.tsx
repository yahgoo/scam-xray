import React from 'react';
import { RefreshCw, ScanLine, UploadCloud, FileText } from 'lucide-react';
import type { RedFlag } from '../types/scam';

interface SpecimenViewerProps {
  mode: 'image' | 'text';
  imageUrl: string | null;
  imageLabel: string;
  pastedText: string;
  onPastedTextChange: (value: string) => void;
  onAnalyseText: () => void;
  onReanalyseLive: () => void;
  onUploadFile: (file: File) => void;
  onSwitchToTextMode: () => void;
  redFlags: RedFlag[];
  isScanning: boolean;
  isLiveLoading: boolean;
  boxesVisible: boolean;
  activeFlagId: number | null;
  onHoverFlag: (id: number | null) => void;
}

export const SpecimenViewer: React.FC<SpecimenViewerProps> = ({
  mode,
  imageUrl,
  imageLabel,
  pastedText,
  onPastedTextChange,
  onAnalyseText,
  onReanalyseLive,
  onUploadFile,
  onSwitchToTextMode,
  redFlags,
  isScanning,
  isLiveLoading,
  boxesVisible,
  activeFlagId,
  onHoverFlag,
}) => {
  const [isDragging, setIsDragging] = React.useState(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      onUploadFile(file);
    }
  };

  const renderHighlightedText = () => {
    if (!pastedText.trim()) return null;
    const flagsWithQuotes = redFlags.filter(
      (f) => f.quote && f.quote.trim().length > 2
    );
    if (!boxesVisible || flagsWithQuotes.length === 0) {
      return (
        <pre className="whitespace-pre-wrap break-words [overflow-wrap:anywhere] font-sans text-sm leading-relaxed text-slate-200">
          {pastedText}
        </pre>
      );
    }

    interface MatchRange {
      start: number;
      end: number;
      flag: RedFlag;
    }
    const ranges: MatchRange[] = [];
    const lowerSource = pastedText.toLowerCase();

    for (const flag of flagsWithQuotes) {
      const q = flag.quote!.trim();
      const idx = lowerSource.indexOf(q.toLowerCase());
      if (idx !== -1) {
        const overlaps = ranges.some(
          (r) => idx < r.end && idx + q.length > r.start
        );
        if (!overlaps) {
          ranges.push({ start: idx, end: idx + q.length, flag });
        }
      }
    }
    ranges.sort((a, b) => a.start - b.start);

    const nodes: React.ReactNode[] = [];
    let cursor = 0;
    for (const r of ranges) {
      if (r.start > cursor) {
        nodes.push(
          <span key={`plain-${cursor}`}>{pastedText.slice(cursor, r.start)}</span>
        );
      }
      const isActive = activeFlagId === r.flag.id;
      nodes.push(
        <mark
          key={`flag-${r.flag.id}`}
          onMouseEnter={() => onHoverFlag(r.flag.id)}
          onMouseLeave={() => onHoverFlag(null)}
          className={`inline rounded px-1 py-0.5 text-rose-50 transition-all cursor-pointer border ${
            isActive
              ? 'bg-rose-500/35 border-rose-400 ring-2 ring-rose-400/50'
              : 'bg-rose-500/20 border-rose-500/80 hover:bg-rose-500/30'
          }`}
        >
          <span className="mr-1 inline-flex items-center justify-center rounded bg-rose-600 px-1 font-mono text-[10px] font-bold text-white">
            {r.flag.id}
          </span>
          {pastedText.slice(r.start, r.end)}
        </mark>
      );
      cursor = r.end;
    }
    if (cursor < pastedText.length) {
      nodes.push(<span key="tail">{pastedText.slice(cursor)}</span>);
    }

    return (
      <div className="whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-sm leading-relaxed text-slate-200">
        {nodes}
      </div>
    );
  };

  return (
    <section
      aria-label="Message X-Ray Specimen"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={`flex flex-col h-full min-h-0 rounded-xl bg-[#121823] border transition-colors ${
        isDragging ? 'border-rose-500 bg-rose-950/10' : 'border-slate-800/90'
      }`}
    >
      {/* Specimen Header */}
      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-slate-800/80 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <ScanLine className="w-4 h-4 text-rose-400 shrink-0" />
          <span className="text-xs font-semibold text-slate-200 truncate">
            {mode === 'text' ? 'Text Specimen' : imageLabel}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {mode === 'image' ? (
            <button
              type="button"
              onClick={onReanalyseLive}
              disabled={isLiveLoading || !imageUrl}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isLiveLoading ? 'animate-spin' : ''}`}
              />
              {isLiveLoading ? 'Analysing…' : 'Re-analyse live'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onAnalyseText}
              disabled={isLiveLoading || !pastedText.trim()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              <ScanLine className="w-3.5 h-3.5" />
              {isLiveLoading ? 'Analysing…' : 'Analyse text'}
            </button>
          )}
        </div>
      </div>

      {/* Specimen Canvas / Body */}
      <div className="flex-1 min-h-0 p-3 flex flex-col items-center justify-center overflow-hidden">
        {mode === 'image' ? (
          imageUrl ? (
            <div className="relative h-full w-full flex items-center justify-center">
              <div
                className="relative max-h-full max-w-full inline-block overflow-hidden rounded-xl border border-slate-700/70 bg-[#0B0F17]"
                data-testid="xray-image-stage"
              >
                <img
                  src={imageUrl}
                  alt={`Suspicious message screenshot: ${imageLabel}`}
                  referrerPolicy="no-referrer"
                  className="block max-h-[590px] w-auto max-w-full object-contain select-none"
                />

                {/* Scan-line Sweep Overlay */}
                {isScanning && (
                  <div
                    className="pointer-events-none absolute inset-0 overflow-hidden z-20"
                    data-testid="xray-scan-line"
                  >
                    <div className="animate-xray-scan absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-transparent via-rose-500/30 to-rose-400/75 border-b-2 border-rose-400" />
                  </div>
                )}

                {/* Numbered Red Manipulation Boxes */}
                {boxesVisible &&
                  redFlags.map((flag, index) => {
                    if (!flag.box_2d) return null;
                    const [ymin, xmin, ymax, xmax] = flag.box_2d;
                    const top = `${ymin / 10}%`;
                    const left = `${xmin / 10}%`;
                    const height = `${Math.max(2, (ymax - ymin) / 10)}%`;
                    const width = `${Math.max(4, (xmax - xmin) / 10)}%`;
                    const isActive = activeFlagId === flag.id;

                    return (
                      <button
                        key={flag.id}
                        type="button"
                        data-testid={`xray-box-${flag.id}`}
                        aria-label={`Red flag ${flag.id}: ${flag.label}`}
                        onMouseEnter={() => onHoverFlag(flag.id)}
                        onMouseLeave={() => onHoverFlag(null)}
                        onClick={() =>
                          onHoverFlag(isActive ? null : flag.id)
                        }
                        style={{
                          top,
                          left,
                          width,
                          height,
                          animationDelay: `${index * 90}ms`,
                        }}
                        className={`animate-box-pop absolute z-10 rounded-[5px] border-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                          isActive
                            ? 'border-rose-300 bg-rose-500/25 ring-2 ring-rose-400/60 z-20'
                            : 'border-rose-500 bg-rose-500/12 hover:bg-rose-500/20'
                        }`}
                      >
                        <span
                          className={`absolute -top-3.5 -left-1 flex h-4 min-w-4 items-center justify-center rounded px-1 font-mono text-[9.5px] font-bold leading-none text-white ${
                            isActive ? 'bg-rose-500 scale-110' : 'bg-rose-600'
                          }`}
                        >
                          {flag.id}
                        </span>
                      </button>
                    );
                  })}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center text-center p-6 border border-dashed border-slate-700 rounded-xl w-full h-full">
              <UploadCloud className="w-8 h-8 text-slate-400 mb-2" />
              <p className="text-sm font-medium text-slate-200">
                Drop or paste a screenshot here
              </p>
              <p className="text-xs text-slate-400 mt-1">
                PNG or JPG, or switch to text mode
              </p>
            </div>
          )
        ) : (
          <div className="w-full h-full flex flex-col gap-2.5 min-h-0">
            <label htmlFor="scam-text-input" className="sr-only">
              Paste suspicious SMS, WhatsApp, or email text
            </label>
            <textarea
              id="scam-text-input"
              value={pastedText}
              onChange={(e) => onPastedTextChange(e.target.value)}
              placeholder="Paste any suspicious SMS, WhatsApp, Telegram, or email message here (links and wallet addresses are checked instantly)..."
              className="w-full h-44 shrink-0 rounded-lg bg-[#0B0F17] border border-slate-700/80 p-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-rose-500 resize-none console-scroll"
            />
            <div className="flex-1 min-h-0 rounded-lg bg-[#0B0F17] border border-slate-800 p-3 overflow-y-auto console-scroll">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-400 mb-2">
                <FileText className="w-3.5 h-3.5" />
                <span>X-Ray Phrase Highlights</span>
              </div>
              {pastedText.trim() ? (
                renderHighlightedText()
              ) : (
                <p className="text-xs text-slate-500">
                  Highlighted manipulation phrases will appear here once analysed.
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Specimen Footer Hint */}
      <div className="px-3.5 py-2 border-t border-slate-800/80 flex items-center justify-between gap-2 text-[11px] text-slate-400 shrink-0">
        <span>Drop or paste screenshot (Ctrl+V)</span>
        {mode === 'image' && (
          <button
            type="button"
            onClick={onSwitchToTextMode}
            className="text-slate-300 hover:text-white underline underline-offset-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            Paste text instead
          </button>
        )}
      </div>
    </section>
  );
};
