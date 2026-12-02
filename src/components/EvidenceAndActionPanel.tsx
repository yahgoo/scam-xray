import React from 'react';
import {
  Check,
  Copy,
  Link2,
  ShieldCheck,
  Wallet,
  AlertOctagon,
  Languages,
} from 'lucide-react';
import type {
  AnalysisResult,
  LanguageCode,
  LocalForensicsReport,
} from '../types/scam';

interface EvidenceAndActionPanelProps {
  localReport: LocalForensicsReport;
  analysis: AnalysisResult | null;
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
}

const LANGUAGE_OPTIONS: Array<{ code: LanguageCode; label: string }> = [
  { code: 'en', label: 'English' },
  { code: 'zh', label: '中文' },
  { code: 'ms', label: 'Melayu' },
  { code: 'ta', label: 'தமிழ்' },
];

export const EvidenceAndActionPanel: React.FC<EvidenceAndActionPanelProps> = ({
  localReport,
  analysis,
  language,
  onLanguageChange,
}) => {
  const [copiedReply, setCopiedReply] = React.useState(false);

  const handleCopyReply = async () => {
    const reply = analysis?.safeAction.politeExitReply;
    if (!reply) return;
    try {
      await navigator.clipboard.writeText(reply);
      setCopiedReply(true);
      window.setTimeout(() => setCopiedReply(false), 1800);
    } catch {
      // Clipboard fallback unavailable
    }
  };

  return (
    <section
      aria-label="Hard Evidence and Safe Actions"
      className="flex flex-col h-full min-h-0 rounded-xl bg-[#121823] border border-slate-800/90 overflow-hidden"
    >
      {/* Section 1: Hard Evidence (Local deterministic checks, separated from AI judgement) */}
      <div className="px-3.5 py-2.5 border-b border-slate-800/80 shrink-0 max-h-[45%] flex flex-col min-h-0">
        <div className="flex items-center justify-between gap-2 mb-1.5 shrink-0">
          <div className="flex items-center gap-2">
            <AlertOctagon className="w-4 h-4 text-amber-400 shrink-0" />
            <h2 className="text-xs font-semibold text-slate-100">
              Hard Evidence
            </h2>
          </div>
          <span className="text-[11px] text-slate-400">
            Local rules · Not AI
          </span>
        </div>

        <div className="overflow-y-auto space-y-1.5 console-scroll pr-0.5">
          {localReport.items.length > 0 ? (
            localReport.items.map((item) => {
              const isHigh = item.severity === 'high';
              const isCrypto =
                item.category === 'crypto-address' ||
                item.category === 'chain-mismatch';
              return (
                <div
                  key={item.id}
                  data-testid={`hard-evidence-${item.category}`}
                  className={`rounded-lg border p-2 text-xs ${
                    isHigh
                      ? 'border-rose-500/45 bg-rose-950/20'
                      : 'border-amber-500/40 bg-amber-950/15'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    {isCrypto ? (
                      <Wallet
                        className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                          isHigh ? 'text-rose-400' : 'text-amber-400'
                        }`}
                      />
                    ) : (
                      <Link2
                        className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                          isHigh ? 'text-rose-400' : 'text-amber-400'
                        }`}
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`font-semibold leading-tight ${
                            isHigh ? 'text-rose-300' : 'text-amber-300'
                          }`}
                        >
                          {item.title}
                        </span>
                        <span className="font-mono text-[10px] text-slate-400 shrink-0">
                          {isHigh ? 'HIGH' : 'WARN'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] leading-snug text-slate-300">
                        {item.detail}
                      </p>
                      <div className="mt-1 rounded bg-[#0B0F17] px-2 py-0.5 font-mono text-[10.5px] text-slate-200 break-all border border-slate-800">
                        {item.artifact}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="rounded-lg border border-slate-800 bg-[#0E141E] p-2.5 text-xs text-slate-400">
              No suspicious URLs or crypto wallet addresses extracted locally from
              text. Uploaded screenshots without OCR text are inspected visually by
              Gemini.
            </div>
          )}
        </div>
      </div>

      {/* Section 2: Safe Action & Explain to Parent */}
      <div className="flex-1 min-h-0 flex flex-col p-3.5 overflow-y-auto console-scroll space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <h2 className="text-xs font-semibold text-slate-100">
              Safe Action
            </h2>
          </div>
          <span className="text-[11px] text-emerald-400/90">
            Official channels only
          </span>
        </div>

        {/* 3 Plain Steps */}
        <ol className="space-y-1.5">
          {(
            analysis?.safeAction.steps ?? [
              'Do not click links, call numbers inside the message, or send money.',
              'Verify using the official number on the back of your bank card or ScamShield (1799).',
              'Block the sender and report the message in ScamShield.',
            ]
          ).map((step, i) => (
            <li
              key={i}
              className="flex items-start gap-2 text-xs leading-relaxed text-slate-200"
            >
              <span className="font-mono text-[11px] font-bold text-emerald-400 tabular-nums mt-0.5 shrink-0">
                {i + 1}.
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>

        {/* Polite Exit Reply */}
        <div className="rounded-lg border border-slate-800 bg-[#0E141E] p-2.5">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-[11px] font-semibold text-slate-300">
              Polite reply to end contact
            </span>
            <button
              type="button"
              onClick={handleCopyReply}
              disabled={!analysis}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              {copiedReply ? (
                <>
                  <Check className="w-3 h-3 text-emerald-400" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>Copy reply</span>
                </>
              )}
            </button>
          </div>
          <p className="text-xs leading-relaxed text-slate-300 italic">
            “
            {analysis?.safeAction.politeExitReply ??
              'I do not verify accounts or send money over chat. I will check directly through official channels.'}
            ”
          </p>
        </div>

        {/* Explain to My Parent (EN / 中文 / Melayu / தமிழ்) */}
        <div className="rounded-lg border border-slate-800 bg-[#0E141E] p-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-200">
              <Languages className="w-3.5 h-3.5 text-slate-400" />
              <span>Explain to my parent</span>
            </div>
            <div
              className="flex items-center gap-1 bg-[#0B0F17] p-0.5 rounded-md border border-slate-800"
              role="group"
              aria-label="Select parent explanation language"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => onLanguageChange(opt.code)}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    language === opt.code
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          <p
            data-testid="parent-explanation-text"
            className="text-xs leading-relaxed text-slate-100"
          >
            {analysis?.safeAction.parentSummary[language] ??
              (language === 'zh'
                ? '请先停下来，不要回复或转账。我们可以一起用官方电话核实。'
                : language === 'ms'
                  ? 'Sila berhenti seketika dan jangan balas atau pindahkan wang. Mari kita semak menggunakan nombor rasmi.'
                  : language === 'ta'
                    ? 'தயவுசெய்து நிறுத்துங்கள், பதிலளிக்கவோ பணம் அனுப்பவோ வேண்டாம். அதிகாரப்பூர்வ எண் மூலம் சரிபார்க்கலாம்.'
                    : 'Please pause and do not reply or transfer money. Let us check together using official numbers.')}
          </p>
        </div>
      </div>
    </section>
  );
};
