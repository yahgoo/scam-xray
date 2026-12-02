import React from 'react';
import { ChevronRight, MessageSquareDashed } from 'lucide-react';
import type { AnalysisResult, KillChainStage } from '../types/scam';

interface KillChainBarProps {
  analysis: AnalysisResult | null;
  isLiveLoading: boolean;
}

const STAGES: KillChainStage[] = [
  'Hook',
  'Trust',
  'Urgency',
  'Payment',
  'Vanish',
];

export const KillChainBar: React.FC<KillChainBarProps> = ({
  analysis,
  isLiveLoading,
}) => {
  const currentStage = analysis?.killChain.currentStage;
  const currentIdx = currentStage ? STAGES.indexOf(currentStage) : -1;

  return (
    <section
      aria-label="Scam Kill Chain Progression"
      className="rounded-xl bg-[#121823] border border-slate-800/90 px-4 py-2.5 shrink-0"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
        {/* 5-Stage Kill Chain */}
        <div className="lg:col-span-7 flex flex-col gap-1.5 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-200">
              Scam Kill Chain
            </span>
            {analysis?.killChain.stageReason && (
              <span className="text-[11px] text-slate-400 truncate">
                {analysis.killChain.stageReason}
              </span>
            )}
          </div>

          <div
            className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
            role="list"
          >
            {STAGES.map((stage, idx) => {
              const isCurrent = idx === currentIdx;
              const isPassed = currentIdx !== -1 && idx < currentIdx;

              return (
                <React.Fragment key={stage}>
                  <div
                    role="listitem"
                    aria-current={isCurrent ? 'step' : undefined}
                    data-testid={`kill-stage-${stage.toLowerCase()}`}
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      isCurrent
                        ? 'border-rose-500 bg-rose-950/40 text-rose-200'
                        : isPassed
                          ? 'border-amber-500/40 bg-amber-950/20 text-amber-200'
                          : 'border-slate-800 bg-[#0B0F17] text-slate-500'
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full shrink-0 ${
                        isCurrent
                          ? 'bg-rose-500 animate-pulse'
                          : isPassed
                            ? 'bg-amber-400'
                            : 'bg-slate-700'
                      }`}
                    />
                    <span>{stage}</span>
                  </div>
                  {idx < STAGES.length - 1 && (
                    <ChevronRight className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {/* Predicted Next Scammer Message (Ghost Bubble) */}
        <div className="lg:col-span-5 min-w-0">
          <div className="rounded-lg border border-dashed border-slate-700 bg-[#0B0F17]/80 px-3 py-2">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400 mb-0.5">
              <MessageSquareDashed className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span>Likely next message from scammer</span>
            </div>
            <p
              data-testid="next-scammer-message"
              className="text-xs leading-snug text-slate-200 line-clamp-2"
            >
              {isLiveLoading && !analysis
                ? 'Predicting scammer’s next escalation tactic…'
                : analysis?.killChain.nextLikelyMessage ||
                  'Once analysed, the scammer’s predicted next move appears here.'}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
