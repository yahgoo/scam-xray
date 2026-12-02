import React, { useCallback, useEffect, useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import {
  AlertCircle,
  CheckCircle2,
  Crosshair,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import type {
  Box2D,
  GymGeneratedScenario,
  GymScoreBreakdown,
  GymTap,
  RedFlag,
  SampleCase,
} from '../types/scam';
import { scoreGymTaps } from '../utils/scamGymScoring';
import { SamplePhoneRenderer } from './SamplePhoneRenderer';

const GYM_THEMES = [
  { id: 'random', label: 'Surprise me' },
  { id: 'fake Singapore job task scam paying commissions via USDT', label: 'Job Task' },
  { id: 'fake SingPost parcel customs fee phishing SMS', label: 'SingPost SMS' },
  { id: 'WhatsApp friend asking for urgent PayNow loan', label: 'Friend PayNow' },
  { id: 'Telegram fake gold and crypto arbitrage mentor', label: 'Crypto VIP' },
];

export const ScamGymView: React.FC = () => {
  const [selectedTheme, setSelectedTheme] = useState<string>('random');
  const [scenario, setScenario] = useState<GymGeneratedScenario | null>(null);
  const [phoneSample, setPhoneSample] = useState<SampleCase | null>(null);
  const [phonePngUrl, setPhonePngUrl] = useState<string | null>(null);
  const [hiddenFlags, setHiddenFlags] = useState<RedFlag[]>([]);

  const [taps, setTaps] = useState<GymTap[]>([]);
  const [submitted, setSubmitted] = useState<boolean>(false);
  const [scoreResult, setScoreResult] = useState<GymScoreBreakdown | null>(null);

  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [boxesRevealed, setBoxesRevealed] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [activeFlagId, setActiveFlagId] = useState<number | null>(null);

  const captureRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const scanTimerRef = useRef<number | null>(null);
  const reqIdRef = useRef<number>(0);

  const generateChallenge = useCallback(async (themeChoice = selectedTheme) => {
    const reqId = ++reqIdRef.current;
    if (scanTimerRef.current !== null) {
      window.clearTimeout(scanTimerRef.current);
    }

    setIsGenerating(true);
    setError(null);
    setTaps([]);
    setSubmitted(false);
    setScoreResult(null);
    setBoxesRevealed(false);
    setIsScanning(false);
    setActiveFlagId(null);

    try {
      const res = await fetch('/api/gym/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          theme: themeChoice === 'random' ? undefined : themeChoice,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (reqId !== reqIdRef.current) return;

      if (!res.ok || !payload.scenario) {
        throw new Error(
          payload?.error || `Scam Gym generation failed (${res.status}).`
        );
      }

      const gen: GymGeneratedScenario = payload.scenario;
      setScenario(gen);

      const messagesWithHighlights = gen.messages.map((m, idx) => ({
        id: `gym-m-${idx}`,
        sender: 'scammer' as const,
        text: m.text,
        time: m.time,
        highlightSpans: gen.hiddenFlags
          .filter((f) => f.quote && m.text.includes(f.quote))
          .map((f) => ({ flagId: f.id, phrase: f.quote })),
      }));

      const sampleObj: SampleCase = {
        id: 'crypto-mentor',
        chipLabel: 'Scam Gym',
        platform: gen.platform,
        contactName: gen.contactName,
        contactSubtitle: gen.contactSubtitle,
        avatarInitials: gen.avatarInitials || 'SG',
        avatarAccent: gen.avatarAccent || '#DC2626',
        messages: messagesWithHighlights,
        rawText: gen.messages.map((m) => m.text).join('\n'),
      };

      setPhoneSample(sampleObj);

      if (typeof document !== 'undefined' && 'fonts' in document) {
        await document.fonts.ready;
      }
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      );

      if (reqId !== reqIdRef.current) return;
      const el = captureRef.current;
      if (!el) throw new Error('Phone mockup renderer not ready.');

      const containerRect = el.getBoundingClientRect();
      const measuredBoxes: Record<number, Box2D> = {};
      el.querySelectorAll<HTMLElement>('[data-xray-flag]').forEach((span) => {
        const flagId = Number(span.dataset.xrayFlag);
        if (!flagId || containerRect.width === 0 || containerRect.height === 0) {
          return;
        }
        const rects = Array.from(span.getClientRects()).filter(
          (r) => r.width > 1 && r.height > 1
        );
        const sourceRects =
          rects.length > 0 ? rects : [span.getBoundingClientRect()];

        const minTop = Math.min(...sourceRects.map((r) => r.top));
        const minLeft = Math.min(...sourceRects.map((r) => r.left));
        const maxBottom = Math.max(...sourceRects.map((r) => r.bottom));
        const maxRight = Math.max(...sourceRects.map((r) => r.right));

        const ymin = Math.max(
          0,
          Math.round(((minTop - containerRect.top + 3) / containerRect.height) * 1000)
        );
        const xmin = Math.max(
          0,
          Math.round(((minLeft - containerRect.left - 3) / containerRect.width) * 1000)
        );
        const ymax = Math.min(
          1000,
          Math.round(((maxBottom - containerRect.top + 6) / containerRect.height) * 1000)
        );
        const xmax = Math.min(
          1000,
          Math.round(((maxRight - containerRect.left + 3) / containerRect.width) * 1000)
        );
        if (ymax > ymin && xmax > xmin) {
          measuredBoxes[flagId] = [ymin, xmin, ymax, xmax];
        }
      });

      const canvas = await html2canvas(el, {
        scale: 2,
        backgroundColor: null,
        useCORS: true,
        logging: false,
        scrollX: 0,
        scrollY: 0,
      });

      if (reqId !== reqIdRef.current) return;
      setPhonePngUrl(canvas.toDataURL('image/png'));
      setHiddenFlags(
        gen.hiddenFlags.map((f) => ({
          id: f.id,
          tactic: f.tactic,
          label: f.label,
          explanation: f.explanation,
          quote: f.quote,
          box_2d: measuredBoxes[f.id],
        }))
      );
      setIsGenerating(false);
    } catch (err: unknown) {
      if (reqId !== reqIdRef.current) return;
      setError(
        err instanceof Error ? err.message : 'Unable to generate Scam Gym challenge.'
      );
      setIsGenerating(false);
    }
  }, [selectedTheme]);

  useEffect(() => {
    generateChallenge('random');
    return () => {
      if (scanTimerRef.current !== null) {
        window.clearTimeout(scanTimerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleImageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (submitted || isGenerating || !imgRef.current) return;
    const rect = imgRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const x = Math.round(((e.clientX - rect.left) / rect.width) * 1000);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 1000);
    if (x < 0 || x > 1000 || y < 0 || y > 1000) return;

    // Remove existing tap if user clicks close to it
    const nearIdx = taps.findIndex(
      (t) => Math.hypot(t.x - x, t.y - y) < 35
    );
    if (nearIdx !== -1) {
      setTaps((prev) => prev.filter((_, i) => i !== nearIdx));
      return;
    }

    setTaps((prev) => [
      ...prev,
      { id: `tap-${Date.now()}-${prev.length}`, x, y },
    ]);
  };

  const handleSubmitAndScore = () => {
    if (submitted || hiddenFlags.length === 0) return;
    const breakdown = scoreGymTaps(taps, hiddenFlags);
    setScoreResult(breakdown);
    setSubmitted(true);
    setBoxesRevealed(false);
    setIsScanning(true);

    scanTimerRef.current = window.setTimeout(() => {
      setIsScanning(false);
      setBoxesRevealed(true);
    }, 1000);
  };

  return (
    <main className="flex-1 min-h-0 max-w-[1440px] w-full mx-auto px-4 py-3 flex flex-col gap-3">
      {phoneSample && (
        <SamplePhoneRenderer sample={phoneSample} captureRef={captureRef} />
      )}

      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Left: Interactive Phone Challenge PNG */}
        <section
          aria-label="Scam Gym Interactive Phone Screen"
          className="lg:col-span-5 xl:col-span-4 min-h-[420px] lg:min-h-0 flex flex-col rounded-xl bg-[#121823] border border-slate-800/90 overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-slate-800/80 shrink-0">
            <div className="flex items-center gap-2">
              <Crosshair className="w-4 h-4 text-amber-400 shrink-0" />
              <h2 className="text-xs font-semibold text-slate-100">
                {submitted
                  ? 'Revealed Red Flags'
                  : 'Tap Suspicious Phrases on Screen'}
              </h2>
            </div>
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              {taps.length} {taps.length === 1 ? 'tap' : 'taps'}
            </span>
          </div>

          <div className="flex-1 min-h-0 p-3 flex items-center justify-center overflow-hidden">
            {isGenerating ? (
              <div className="flex flex-col items-center justify-center text-center p-6 gap-3">
                <RefreshCw className="w-7 h-7 text-amber-400 animate-spin" />
                <p className="text-sm font-medium text-slate-200">
                  Generating fresh scam scenario…
                </p>
                <p className="text-xs text-slate-400">
                  Building realistic phone chat & hidden answer boxes
                </p>
              </div>
            ) : phonePngUrl ? (
              <div
                onClick={handleImageClick}
                data-testid="gym-image-stage"
                className={`relative inline-block max-h-full max-w-full rounded-xl overflow-hidden border border-slate-700/80 bg-[#0B0F17] ${
                  submitted ? 'cursor-default' : 'cursor-crosshair'
                }`}
              >
                <img
                  ref={imgRef}
                  src={phonePngUrl}
                  alt="Scam Gym generated chat challenge"
                  referrerPolicy="no-referrer"
                  className="block max-h-[600px] w-auto max-w-full object-contain select-none"
                />

                {/* Scan-line sweep on reveal */}
                {isScanning && (
                  <div className="pointer-events-none absolute inset-0 overflow-hidden z-20">
                    <div className="animate-xray-scan absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-transparent via-amber-400/35 to-amber-300/80 border-b-2 border-amber-300" />
                  </div>
                )}

                {/* User Tap Pins */}
                {taps.map((tap, idx) => (
                  <div
                    key={tap.id}
                    style={{
                      left: `${tap.x / 10}%`,
                      top: `${tap.y / 10}%`,
                    }}
                    title={submitted ? `Your tap #${idx + 1}` : 'Click to remove tap'}
                    className="absolute -translate-x-1/2 -translate-y-1/2 z-30 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-sky-500 font-mono text-[10px] font-bold text-white shadow-md"
                  >
                    {idx + 1}
                  </div>
                ))}

                {/* Revealed Gemini Hidden Boxes */}
                {boxesRevealed &&
                  hiddenFlags.map((flag, idx) => {
                    if (!flag.box_2d) return null;
                    const [ymin, xmin, ymax, xmax] = flag.box_2d;
                    const isHit = scoreResult?.hits.includes(flag.id);
                    const isActive = activeFlagId === flag.id;

                    return (
                      <div
                        key={flag.id}
                        style={{
                          top: `${ymin / 10}%`,
                          left: `${xmin / 10}%`,
                          height: `${Math.max(2, (ymax - ymin) / 10)}%`,
                          width: `${Math.max(4, (xmax - xmin) / 10)}%`,
                          animationDelay: `${idx * 90}ms`,
                        }}
                        className={`animate-box-pop pointer-events-none absolute z-20 rounded-[5px] border-2 ${
                          isHit
                            ? isActive
                              ? 'border-emerald-300 bg-emerald-500/25 ring-2 ring-emerald-400/60'
                              : 'border-emerald-400 bg-emerald-500/15'
                            : isActive
                              ? 'border-rose-300 bg-rose-500/25 ring-2 ring-rose-400/60'
                              : 'border-rose-500 bg-rose-500/15'
                        }`}
                      >
                        <span
                          className={`absolute -top-2.5 -left-2 flex h-5 min-w-5 items-center justify-center rounded px-1 font-mono text-[10px] font-bold text-white ${
                            isHit ? 'bg-emerald-600' : 'bg-rose-600'
                          }`}
                        >
                          {flag.id}
                        </span>
                      </div>
                    );
                  })}
              </div>
            ) : (
              <div className="text-xs text-slate-400">No challenge loaded.</div>
            )}
          </div>

          <div className="px-3.5 py-2 border-t border-slate-800/80 flex items-center justify-between gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setTaps([])}
              disabled={submitted || taps.length === 0}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear taps</span>
            </button>
            <button
              type="button"
              onClick={handleSubmitAndScore}
              disabled={submitted || isGenerating || taps.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>{submitted ? 'Scored' : 'Submit & Score'}</span>
            </button>
          </div>
        </section>

        {/* Right: Controls, Score Breakdown & Revealed Explanations */}
        <section
          aria-label="Scam Gym Scoring and Explanations"
          className="lg:col-span-7 xl:col-span-8 min-h-[380px] lg:min-h-0 flex flex-col rounded-xl bg-[#121823] border border-slate-800/90 overflow-hidden"
        >
          {/* Top Scenario Generator Bar */}
          <div className="p-3.5 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div>
              <div className="flex items-center gap-2 text-[11px] text-slate-400">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>Scam Gym · Interactive Training</span>
              </div>
              <h2 className="text-lg font-bold text-white mt-0.5">
                {scenario ? scenario.scamType : 'Spot the Red Flags'}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 bg-[#0B0F17] p-1 rounded-lg border border-slate-800">
                {GYM_THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setSelectedTheme(t.id);
                      generateChallenge(t.id);
                    }}
                    disabled={isGenerating}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      selectedTheme === t.id
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => generateChallenge(selectedTheme)}
                disabled={isGenerating}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin' : ''}`}
                />
                <span>New Challenge</span>
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="m-3.5 flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-950/35 px-3 py-2.5 text-xs text-rose-200"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Body: Instructions OR Score + Answers */}
          <div className="flex-1 min-h-0 overflow-y-auto p-3.5 console-scroll space-y-3">
            {!submitted ? (
              <div className="rounded-xl border border-slate-800 bg-[#0E141E] p-5 space-y-3">
                <h3 className="text-sm font-bold text-white">
                  How to play
                </h3>
                <ol className="space-y-2 text-xs leading-relaxed text-slate-300">
                  <li>
                    <span className="font-mono font-bold text-amber-400 mr-2">
                      1.
                    </span>
                    Read the freshly generated phone chat on the left carefully.
                  </li>
                  <li>
                    <span className="font-mono font-bold text-amber-400 mr-2">
                      2.
                    </span>
                    Click or tap directly on every suspicious phrase, fake link, or pressure tactic (tap a pin again to remove it).
                  </li>
                  <li>
                    <span className="font-mono font-bold text-amber-400 mr-2">
                      3.
                    </span>
                    Click <strong className="text-white">Submit & Score</strong> to trigger the X-Ray scan line and reveal how many hidden traps you caught.
                  </li>
                </ol>
              </div>
            ) : (
              <>
                {/* Score Card */}
                {scoreResult && (
                  <div className="rounded-xl border border-slate-700 bg-[#0E141E] p-4 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="text-xs text-slate-400">Your Score</div>
                      <div className="flex items-baseline gap-2 mt-0.5">
                        <span
                          data-testid="gym-score-value"
                          className={`font-mono text-3xl font-bold tabular-nums ${
                            scoreResult.score >= 80
                              ? 'text-emerald-400'
                              : scoreResult.score >= 55
                                ? 'text-amber-400'
                                : 'text-rose-400'
                          }`}
                        >
                          {scoreResult.score}%
                        </span>
                        <span className="text-sm font-semibold text-slate-100">
                          {scoreResult.gradeLabel}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 text-xs font-mono tabular-nums">
                      <div className="text-emerald-400">
                        Hits: {scoreResult.hits.length}/{hiddenFlags.length}
                      </div>
                      <div className="text-rose-400">
                        Missed: {scoreResult.missed.length}
                      </div>
                      <div className="text-amber-300">
                        False taps: {scoreResult.falseAlarms}
                      </div>
                    </div>
                  </div>
                )}

                {/* Revealed Answer Cards */}
                <div className="space-y-2">
                  {hiddenFlags.map((flag) => {
                    const isHit = scoreResult?.hits.includes(flag.id);
                    const isActive = activeFlagId === flag.id;
                    return (
                      <div
                        key={flag.id}
                        onMouseEnter={() => setActiveFlagId(flag.id)}
                        onMouseLeave={() => setActiveFlagId(null)}
                        className={`rounded-lg border p-3 transition-colors ${
                          isActive
                            ? 'border-slate-500 bg-[#172030]'
                            : 'border-slate-800 bg-[#0E141E]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className={`flex h-5 min-w-5 items-center justify-center rounded px-1 font-mono text-[10px] font-bold text-white ${
                                isHit ? 'bg-emerald-600' : 'bg-rose-600'
                              }`}
                            >
                              {flag.id}
                            </span>
                            <span className="text-xs font-semibold text-white">
                              {flag.label}
                            </span>
                            <span className="text-xs text-slate-600">·</span>
                            <span className="text-[11px] text-amber-300">
                              {flag.tactic}
                            </span>
                          </div>
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                              isHit ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {isHit ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Spotted</span>
                              </>
                            ) : (
                              <>
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Missed</span>
                              </>
                            )}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                          {flag.explanation}
                        </p>
                        {flag.quote && (
                          <p className="mt-1 font-mono text-[11px] text-slate-400">
                            “{flag.quote}”
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </section>
      </div>
    </main>
  );
};
