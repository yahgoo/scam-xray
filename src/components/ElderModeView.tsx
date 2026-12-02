import React from 'react';
import {
  Check,
  Copy,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Volume2,
  VolumeX,
  ArrowLeft,
} from 'lucide-react';
import type {
  AnalysisResult,
  LanguageCode,
  LocalForensicsReport,
} from '../types/scam';

interface ElderModeViewProps {
  analysis: AnalysisResult | null;
  localReport: LocalForensicsReport;
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  onExitElderMode: () => void;
}

const LANGUAGE_OPTIONS: Array<{
  code: LanguageCode;
  label: string;
  speechLang: string;
}> = [
  { code: 'en', label: 'English', speechLang: 'en-SG' },
  { code: 'zh', label: '中文', speechLang: 'zh-CN' },
  { code: 'ms', label: 'Melayu', speechLang: 'ms-MY' },
  { code: 'ta', label: 'தமிழ்', speechLang: 'ta-IN' },
];

export const ElderModeView: React.FC<ElderModeViewProps> = ({
  analysis,
  localReport,
  language,
  onLanguageChange,
  onExitElderMode,
}) => {
  const [isSpeaking, setIsSpeaking] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const verdict = analysis?.verdict ?? (localReport.hasCriticalEvidence ? 'Likely scam' : 'Suspicious');

  const headline =
    verdict === 'Likely scam'
      ? 'STOP — THIS IS LIKELY A SCAM'
      : verdict === 'Suspicious'
        ? 'BE CAREFUL — THIS LOOKS SUSPICIOUS'
        : 'STAY CAUTIOUS — STILL VERIFY FIRST';

  const oneSentenceVerdict =
    analysis?.safeAction.parentSummary[language] ??
    'Please stop and do not send any money or click any links. Ask a family member or call your bank using the number on the back of your card.';

  const speechSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  const handleToggleSpeak = () => {
    if (!speechSupported) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }

    window.speechSynthesis.cancel();
    const stepsText = (analysis?.safeAction.steps || []).join('. ');
    const fullSpeech = `${oneSentenceVerdict} ${language === 'en' ? stepsText : ''}`.trim();
    const utterance = new SpeechSynthesisUtterance(fullSpeech);
    const targetLang =
      LANGUAGE_OPTIONS.find((l) => l.code === language)?.speechLang || 'en-SG';
    utterance.lang = targetLang;
    utterance.rate = 0.92;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const handleCopyReply = async () => {
    const reply =
      analysis?.safeAction.politeExitReply ??
      'I do not handle money or account checks over chat. Please do not contact me.';
    try {
      await navigator.clipboard.writeText(reply);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const bannerClasses =
    verdict === 'Likely scam'
      ? 'border-rose-500 bg-rose-950/45 text-rose-100'
      : verdict === 'Suspicious'
        ? 'border-amber-500 bg-amber-950/35 text-amber-100'
        : 'border-emerald-500 bg-emerald-950/35 text-emerald-100';

  const VerdictIcon =
    verdict === 'Likely scam'
      ? ShieldAlert
      : verdict === 'Suspicious'
        ? AlertTriangle
        : ShieldCheck;

  return (
    <div
      data-testid="elder-mode-view"
      className="flex-1 min-h-0 overflow-y-auto px-4 py-3 console-scroll"
    >
      <div className="max-w-4xl mx-auto space-y-3.5">
        {/* Huge Verdict Banner */}
        <div
          className={`rounded-2xl border-2 p-5 md:p-6 ${bannerClasses}`}
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-start gap-4">
              <VerdictIcon className="w-10 h-10 shrink-0 mt-1" />
              <div>
                <h2 className="text-2xl md:text-3xl font-bold tracking-tight">
                  {headline}
                </h2>
                <p className="mt-2 text-lg md:text-xl leading-relaxed font-medium">
                  {oneSentenceVerdict}
                </p>
              </div>
            </div>
          </div>

          {/* Language + Read Aloud Row */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/15">
            <div
              className="flex flex-wrap items-center gap-2"
              role="group"
              aria-label="Choose language for parent explanation"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => {
                    if (isSpeaking && speechSupported) {
                      window.speechSynthesis.cancel();
                      setIsSpeaking(false);
                    }
                    onLanguageChange(opt.code);
                  }}
                  className={`px-4 py-2 rounded-xl text-base font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    language === opt.code
                      ? 'bg-white text-slate-950'
                      : 'bg-slate-900/70 text-slate-200 hover:bg-slate-800 border border-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleToggleSpeak}
              disabled={!speechSupported}
              className="inline-flex items-center gap-2.5 px-5 py-2.5 rounded-xl text-base font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {isSpeaking ? (
                <>
                  <VolumeX className="w-5 h-5" />
                  <span>Stop Reading</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-5 h-5" />
                  <span>Read Aloud</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* 3 Large Safe Steps */}
        <div className="rounded-2xl border border-slate-700 bg-[#121823] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3 pb-2.5 border-b border-slate-800">
            <h3 className="text-lg md:text-xl font-bold text-white">
              What to do right now
            </h3>
            <span className="text-sm font-semibold text-emerald-300">
              Official help: ScamShield 1799 · Number on back of bank card
            </span>
          </div>
          <ol className="space-y-3">
            {(
              analysis?.safeAction.steps ?? [
                'Do not tap any links, call any numbers in the message, or send money.',
                'Call the official number on the back of your bank card or ScamShield at 1799.',
                'Show this message to a trusted family member and block the sender.',
              ]
            ).map((step, i) => (
              <li
                key={i}
                className="flex items-start gap-3.5 text-base md:text-lg leading-snug text-slate-100"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600/25 border border-emerald-500/50 font-mono text-base font-bold text-emerald-300">
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>

        {/* Polite Reply + Back */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-[#121823] p-5">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-400">
              Safe reply you can copy and send to end the chat:
            </p>
            <p className="mt-1.5 text-lg text-slate-100">
              “
              {analysis?.safeAction.politeExitReply ??
                'I do not handle money or account checks over chat. Please do not contact me.'}
              ”
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleCopyReply}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-base font-bold bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 cursor-pointer whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="w-5 h-5 text-emerald-400" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-5 h-5" />
                  <span>Copy Safe Reply</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onExitElderMode}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-base font-semibold bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-5 h-5" />
              <span>Full Console</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
