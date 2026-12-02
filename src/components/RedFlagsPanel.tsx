import React from 'react';
import {
  AlertTriangle,
  ShieldAlert,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import type { AnalysisResult } from '../types/scam';
import { RiskGauge } from './RiskGauge';

interface RedFlagsPanelProps {
  analysis: AnalysisResult | null;
  isScanning: boolean;
  isLiveLoading: boolean;
  analysisError: string | null;
  activeFlagId: number | null;
  onHoverFlag: (id: number | null) => void;
  sourceNote: string;
}

const TACTIC_LABELS: Record<string, string> = {
  urgency: 'Urgency',
  authority: 'Fake Authority',
  'too-good returns': 'Too-Good Returns',
  secrecy: 'Secrecy',
  isolation: 'Isolation',
  'payment redirection': 'Payment Redirection',
  'link spoofing': 'Link Spoofing',
  'emotional hook': 'Emotional Hook',
};

export const RedFlagsPanel: React.FC<RedFlagsPanelProps> = ({
  analysis,
  isScanning,
  isLiveLoading,
  analysisError,
  activeFlagId,
  onHoverFlag,
  sourceNote,
}) => {
  const verdict = analysis?.verdict ?? 'Suspicious';
  const risk = analysis?.risk ?? 0;

  const verdictStyle =
    verdict === 'Likely scam'
      ? {
          icon: ShieldAlert,
          text: 'text-rose-400',
          border: 'border-rose-500/40',
          bg: 'bg-rose-950/30',
        }
      : verdict === 'Suspicious'
        ? {
            icon: AlertTriangle,
            text: 'text-amber-400',
            border: 'border-amber-500/40',
            bg: 'bg-amber-950/25',
          }
        : {
            icon: ShieldCheck,
            text: 'text-emerald-400',
            border: 'border-emerald-500/40',
            bg: 'bg-emerald-950/25',
          };

  const VerdictIcon = verdictStyle.icon;

  return (
    <section
      aria-label="AI Threat Analysis and Red Flags"
      className="flex flex-col h-full min-h-0 rounded-xl bg-[#121823] border border-slate-800/90 overflow-hidden"
    >
      {/* Top Verdict + Risk Gauge */}
      <div className="px-3.5 py-2.5 border-b border-slate-800/80 shrink-0">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-[11px] text-slate-400 mb-0.5">
              <span>AI Assessment</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{sourceNote}</span>
            </div>

            {isLiveLoading && !analysis ? (
              <div className="h-7 w-40 rounded bg-slate-800 animate-pulse" />
            ) : (
              <div className="flex items-center gap-2">
                <VerdictIcon
                  className={`w-5 h-5 shrink-0 ${verdictStyle.text}`}
                />
                <h2
                  data-testid="verdict-heading"
                  className={`text-2xl font-bold tracking-tight leading-tight ${verdictStyle.text}`}
                >
                  {analysis ? analysis.verdict : 'Awaiting analysis'}
                </h2>
              </div>
            )}

            <p className="mt-1 text-xs font-medium text-slate-200 truncate">
              {isLiveLoading && !analysis
                ? 'Inspecting manipulation tactics…'
                : analysis?.scamType || 'Submit a message or screenshot'}
            </p>
          </div>

          <RiskGauge
            risk={risk}
            verdict={verdict}
            isScanning={isScanning || isLiveLoading}
          />
        </div>

        {analysis?.summary && (
          <p className="mt-1.5 text-xs leading-snug text-slate-300">
            {analysis.summary}
          </p>
        )}

        {analysisError && (
          <div
            role="alert"
            className="mt-2 flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-950/35 px-3 py-2 text-xs text-rose-200"
          >
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{analysisError}</span>
          </div>
        )}
      </div>

      {/* Red Flags List */}
      <div className="flex items-center justify-between px-3.5 py-1.5 border-b border-slate-800/60 bg-[#0F1520] shrink-0">
        <h3 className="text-xs font-semibold text-slate-200">
          Manipulation Tactics & Red Flags
        </h3>
        <span className="font-mono text-xs text-slate-400 tabular-nums">
          {analysis ? `${analysis.redFlags.length} spotted` : '0 spotted'}
        </span>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-1.5 console-scroll">
        {isLiveLoading && !analysis ? (
          <div className="space-y-2" aria-busy="true">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-16 rounded-lg border border-slate-800 bg-[#0E141E] animate-pulse"
              />
            ))}
          </div>
        ) : analysis && analysis.redFlags.length > 0 ? (
          analysis.redFlags.map((flag) => {
            const isActive = activeFlagId === flag.id;
            return (
              <button
                key={flag.id}
                type="button"
                data-testid={`red-flag-card-${flag.id}`}
                onMouseEnter={() => onHoverFlag(flag.id)}
                onMouseLeave={() => onHoverFlag(null)}
                onFocus={() => onHoverFlag(flag.id)}
                onBlur={() => onHoverFlag(null)}
                onClick={() => onHoverFlag(isActive ? null : flag.id)}
                className={`w-full text-left rounded-lg border px-2.5 py-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 ${
                  isActive
                    ? 'border-rose-500/80 bg-rose-950/25'
                    : 'border-slate-800/90 bg-[#0E141E] hover:border-slate-700 hover:bg-[#151D2B]'
                }`}
              >
                <div className="flex items-start gap-2">
                  <span
                    className={`mt-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded px-1 font-mono text-[10px] font-bold tabular-nums shrink-0 ${
                      isActive
                        ? 'bg-rose-500 text-white'
                        : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                    }`}
                  >
                    {flag.id}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="text-xs font-semibold text-slate-100">
                        {flag.label}
                      </span>
                      <span
                        aria-hidden="true"
                        className="text-xs text-slate-600"
                      >
                        ·
                      </span>
                      <span className="text-[11px] font-medium text-rose-300">
                        {TACTIC_LABELS[flag.tactic] || flag.tactic}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11.5px] leading-snug text-slate-300">
                      {flag.explanation}
                    </p>
                  </div>
                </div>
              </button>
            );
          })
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-center px-4 py-8 text-xs text-slate-400">
            <ShieldCheck className="w-6 h-6 text-slate-500 mb-2" />
            <p className="font-medium text-slate-300">
              {analysis
                ? 'No specific manipulation tactics flagged.'
                : 'Ready to inspect.'}
            </p>
            <p className="mt-1 text-slate-500">
              {analysis
                ? 'Still verify independently through official channels before acting.'
                : 'Pick a sample above, paste text, or upload a screenshot.'}
            </p>
          </div>
        )}
      </div>
    </section>
  );
};
