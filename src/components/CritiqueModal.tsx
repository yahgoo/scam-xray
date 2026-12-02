import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Sparkles,
  X,
} from 'lucide-react';
import type { VisualCritiqueReport } from '../types/scam';

interface CritiqueModalProps {
  isOpen: boolean;
  isLoading: boolean;
  error: string | null;
  screenshotUrl: string | null;
  report: VisualCritiqueReport | null;
  onClose: () => void;
  onRerun: () => void;
}

const CATEGORY_LABELS: Record<string, string> = {
  'box-alignment': 'Box Alignment',
  'verdict-readability': '2s Verdict Readability',
  'elder-mode': 'Elder Mode Simplicity',
  contrast: 'Contrast',
  clutter: 'Layout & Clutter',
};

export const CritiqueModal: React.FC<CritiqueModalProps> = ({
  isOpen,
  isLoading,
  error,
  screenshotUrl,
  report,
  onClose,
  onRerun,
}) => {
  const [activeIssueId, setActiveIssueId] = useState<number | null>(null);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="critique-modal-title"
      data-critique-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
    >
      <div className="w-full max-w-6xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-700 bg-[#111722] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <h2
                id="critique-modal-title"
                className="text-base font-bold text-white"
              >
                Visual Self-Critique (Gemini Vision Audit)
              </h2>
              <p className="text-xs text-slate-400">
                Checklist: box alignment · 2s verdict readability · Elder Mode · contrast · clutter
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRerun}
              disabled={isLoading}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              {isLoading ? 'Inspecting…' : 'Re-run critique'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close critique modal"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Left: Annotated Page Screenshot */}
          <div className="lg:col-span-7 p-4 bg-[#0B0F17] flex items-center justify-center overflow-auto console-scroll border-b lg:border-b-0 lg:border-r border-slate-800">
            {screenshotUrl ? (
              <div className="relative inline-block max-w-full rounded-lg overflow-hidden border border-slate-700">
                <img
                  src={screenshotUrl}
                  alt="Captured page screenshot for visual self-critique"
                  referrerPolicy="no-referrer"
                  className="block max-h-[68vh] w-auto max-w-full object-contain"
                />
                {!isLoading &&
                  report?.issues.map((issue) => {
                    if (!issue.box_2d) return null;
                    const [ymin, xmin, ymax, xmax] = issue.box_2d;
                    const isActive = activeIssueId === issue.id;
                    return (
                      <button
                        key={issue.id}
                        type="button"
                        onMouseEnter={() => setActiveIssueId(issue.id)}
                        onMouseLeave={() => setActiveIssueId(null)}
                        aria-label={`Critique issue ${issue.id}: ${issue.title}`}
                        style={{
                          top: `${ymin / 10}%`,
                          left: `${xmin / 10}%`,
                          height: `${Math.max(3, (ymax - ymin) / 10)}%`,
                          width: `${Math.max(4, (xmax - xmin) / 10)}%`,
                        }}
                        className={`absolute rounded border-2 transition-colors cursor-pointer ${
                          isActive
                            ? 'border-amber-300 bg-amber-400/25 z-20'
                            : 'border-amber-500 bg-amber-500/12 z-10'
                        }`}
                      >
                        <span className="absolute -top-2.5 -left-2 flex h-5 min-w-5 items-center justify-center rounded bg-amber-500 px-1 font-mono text-[10px] font-bold text-slate-950">
                          {issue.id}
                        </span>
                      </button>
                    );
                  })}
              </div>
            ) : (
              <div className="text-xs text-slate-400">
                Capturing screenshot…
              </div>
            )}
          </div>

          {/* Right: Critique Issues & Fixes */}
          <div className="lg:col-span-5 p-4 overflow-y-auto console-scroll space-y-3">
            {isLoading && (
              <div className="space-y-3" aria-busy="true">
                <div className="rounded-lg border border-slate-800 bg-[#0E141E] p-3 text-xs text-slate-300">
                  Sending captured screenshot to Gemini Flash for layout & box-alignment critique…
                </div>
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-24 rounded-lg border border-slate-800 bg-[#0E141E] animate-pulse"
                  />
                ))}
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-950/35 p-3 text-xs text-rose-200"
              >
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {!isLoading && report && (
              <>
                <div
                  className={`rounded-lg border p-3 text-xs ${
                    report.passedChecklist
                      ? 'border-emerald-500/40 bg-emerald-950/20 text-emerald-100'
                      : 'border-amber-500/40 bg-amber-950/20 text-amber-100'
                  }`}
                >
                  <div className="flex items-center gap-2 font-semibold mb-1">
                    {report.passedChecklist ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-amber-400" />
                    )}
                    <span>
                      {report.passedChecklist
                        ? 'Checklist passed with minor notes'
                        : `${report.issues.length} UI issues spotted`}
                    </span>
                  </div>
                  <p className="text-slate-200 leading-relaxed">
                    {report.overallImpression}
                  </p>
                </div>

                {report.issues.map((issue) => {
                  const isActive = activeIssueId === issue.id;
                  return (
                    <div
                      key={issue.id}
                      onMouseEnter={() => setActiveIssueId(issue.id)}
                      onMouseLeave={() => setActiveIssueId(null)}
                      className={`rounded-lg border p-3 transition-colors ${
                        isActive
                          ? 'border-amber-400 bg-amber-950/20'
                          : 'border-slate-800 bg-[#0E141E]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="flex h-5 min-w-5 items-center justify-center rounded bg-amber-500 px-1 font-mono text-[10px] font-bold text-slate-950 shrink-0">
                            {issue.id}
                          </span>
                          <span className="text-xs font-semibold text-white truncate">
                            {issue.title}
                          </span>
                        </div>
                        <span className="font-mono text-[10px] text-amber-300 shrink-0 uppercase">
                          {issue.severity}
                        </span>
                      </div>

                      <div className="text-[11px] text-slate-400 mb-1.5">
                        {CATEGORY_LABELS[issue.category] || issue.category}
                      </div>

                      <p className="text-xs text-slate-300 leading-relaxed">
                        {issue.observation}
                      </p>

                      <div className="mt-2 rounded bg-[#0B0F17] border border-slate-800 px-2.5 py-1.5 text-[11px] text-emerald-300">
                        <span className="font-semibold">Fix: </span>
                        {issue.concreteFix}
                      </div>
                    </div>
                  );
                })}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
