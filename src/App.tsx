import React, { useCallback, useEffect, useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import {
  Dumbbell,
  Eye,
  FileText,
  KeyRound,
  Shield,
  Sparkles,
  Upload,
} from 'lucide-react';
import { DEFAULT_SAMPLE, SAMPLE_CASES } from './data/samples';
import type {
  AnalysisResult,
  Box2D,
  LanguageCode,
  LocalForensicsReport,
  SampleCase,
  SampleId,
  VisualCritiqueReport,
} from './types/scam';
import { runLocalForensics } from './utils/localForensics';
import { normalizeAnalysisResult } from './utils/analysisNormalizer';
import { captureElementToPng } from './utils/pageCapture';
import { SamplePhoneRenderer } from './components/SamplePhoneRenderer';
import { SpecimenViewer } from './components/SpecimenViewer';
import { RedFlagsPanel } from './components/RedFlagsPanel';
import { EvidenceAndActionPanel } from './components/EvidenceAndActionPanel';
import { KillChainBar } from './components/KillChainBar';
import { ElderModeView } from './components/ElderModeView';
import { CritiqueModal } from './components/CritiqueModal';
import { ScamGymView } from './components/ScamGymView';
import { WalletXRayView } from './components/WalletXRayView';

const EMPTY_LOCAL_REPORT: LocalForensicsReport = {
  items: [],
  urlsFound: [],
  cryptoAddressesFound: [],
  hasCriticalEvidence: false,
};

type AppTab = 'xray' | 'gym' | 'wallet';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('xray');
  const [selectedSample, setSelectedSample] = useState<SampleCase>(DEFAULT_SAMPLE);
  const [sourceKind, setSourceKind] = useState<'sample' | 'upload' | 'text'>('sample');
  const [mode, setMode] = useState<'image' | 'text'>('image');

  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageMime, setImageMime] = useState<string>('image/png');
  const [imageLabel, setImageLabel] = useState<string>(
    `${DEFAULT_SAMPLE.platform} · ${DEFAULT_SAMPLE.contactName}`
  );
  const [pastedText, setPastedText] = useState<string>('');

  const [localReport, setLocalReport] = useState<LocalForensicsReport>(() =>
    runLocalForensics(DEFAULT_SAMPLE.rawText)
  );
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(
    DEFAULT_SAMPLE.bundledAnalysis ?? null
  );
  const [sourceNote, setSourceNote] = useState<string>('Bundled snapshot');
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const [isScanning, setIsScanning] = useState<boolean>(true);
  const [isLiveLoading, setIsLiveLoading] = useState<boolean>(false);
  const [boxesVisible, setBoxesVisible] = useState<boolean>(false);
  const [activeFlagId, setActiveFlagId] = useState<number | null>(null);

  const [language, setLanguage] = useState<LanguageCode>('en');
  const [elderMode, setElderMode] = useState<boolean>(false);

  // Visual Self-Critique modal state
  const [critiqueOpen, setCritiqueOpen] = useState<boolean>(false);
  const [critiqueLoading, setCritiqueLoading] = useState<boolean>(false);
  const [critiqueError, setCritiqueError] = useState<string | null>(null);
  const [critiqueScreenshot, setCritiqueScreenshot] = useState<string | null>(null);
  const [critiqueReport, setCritiqueReport] = useState<VisualCritiqueReport | null>(null);

  const appRootRef = useRef<HTMLDivElement | null>(null);
  const captureRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scanTimerRef = useRef<number | null>(null);
  const requestIdRef = useRef<number>(0);

  const clearScanTimer = () => {
    if (scanTimerRef.current !== null) {
      window.clearTimeout(scanTimerRef.current);
      scanTimerRef.current = null;
    }
  };

  const triggerScanReveal = useCallback((durationMs = 1050) => {
    clearScanTimer();
    setBoxesVisible(false);
    setIsScanning(true);
    scanTimerRef.current = window.setTimeout(() => {
      setIsScanning(false);
      setBoxesVisible(true);
    }, durationMs);
  }, []);

  /**
   * Captures the currently mounted SamplePhoneRenderer into a PNG data URL via html2canvas
   * and measures calibrated bounding boxes for [data-xray-flag] spans inside the capture target.
   */
  const captureSampleToPng = useCallback(async (): Promise<{
    dataUrl: string;
    measuredBoxes: Record<number, Box2D>;
  }> => {
    if (typeof document !== 'undefined' && 'fonts' in document) {
      await document.fonts.ready;
    }
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    );

    const el = captureRef.current;
    if (!el) {
      throw new Error('Sample phone container is not mounted.');
    }

    const containerRect = el.getBoundingClientRect();
    const measuredBoxes: Record<number, Box2D> = {};

    const flagSpans = el.querySelectorAll<HTMLElement>('[data-xray-flag]');
    flagSpans.forEach((span) => {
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

      // Calibrated +3px/+6px vertical compensation for html2canvas canvas2D text baseline vs Blink DOM rect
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

    return {
      dataUrl: canvas.toDataURL('image/png'),
      measuredBoxes,
    };
  }, []);

  const callGeminiAnalyse = useCallback(
    async (params: {
      imageBase64?: string;
      mimeType?: string;
      text?: string;
      report: LocalForensicsReport;
      reqId: number;
    }) => {
      setIsLiveLoading(true);
      setIsScanning(true);
      setBoxesVisible(false);
      setAnalysisError(null);

      try {
        const res = await fetch('/api/analyse', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: params.imageBase64,
            mimeType: params.mimeType,
            text: params.text,
            localFindings: params.report.items,
          }),
        });

        const payload = await res.json().catch(() => ({}));
        if (params.reqId !== requestIdRef.current) return;

        if (!res.ok) {
          throw new Error(
            payload?.error || `Analysis failed with status ${res.status}.`
          );
        }

        const normalized = normalizeAnalysisResult(
          payload.analysis || {},
          params.report
        );
        setAnalysis(normalized);
        setSourceNote('Live Gemini Flash');
        setIsLiveLoading(false);
        triggerScanReveal(750);
      } catch (err: unknown) {
        if (params.reqId !== requestIdRef.current) return;
        const msg =
          err instanceof Error
            ? err.message
            : 'Failed to reach Gemini analysis endpoint.';
        setAnalysisError(msg);
        setIsLiveLoading(false);
        setIsScanning(false);
      }
    },
    [triggerScanReveal]
  );

  // Initial load: render Crypto Mentor sample via html2canvas, show bundled JSON & replay scan-line < 3s
  useEffect(() => {
    let cancelled = false;
    const reqId = ++requestIdRef.current;

    (async () => {
      try {
        const { dataUrl, measuredBoxes } = await captureSampleToPng();
        if (cancelled || reqId !== requestIdRef.current) return;

        setImageUrl(dataUrl);
        setImageMime('image/png');
        if (DEFAULT_SAMPLE.bundledAnalysis) {
          const calibratedFlags = DEFAULT_SAMPLE.bundledAnalysis.redFlags.map(
            (flag) => ({
              ...flag,
              box_2d: measuredBoxes[flag.id] ?? flag.box_2d,
            })
          );
          setAnalysis({
            ...DEFAULT_SAMPLE.bundledAnalysis,
            redFlags: calibratedFlags,
          });
        }
        triggerScanReveal(1050);
      } catch (err) {
        console.error('Initial html2canvas capture error:', err);
        setIsScanning(false);
        setBoxesVisible(true);
      }
    })();

    return () => {
      cancelled = true;
      clearScanTimer();
    };
  }, [captureSampleToPng, triggerScanReveal]);

  // Select any of the 4 built-in samples
  const handleSelectSample = async (sample: SampleCase) => {
    const reqId = ++requestIdRef.current;
    clearScanTimer();

    setActiveTab('xray');
    setElderMode(false);
    setSelectedSample(sample);
    setSourceKind('sample');
    setMode('image');
    setActiveFlagId(null);
    setAnalysisError(null);
    setImageLabel(`${sample.platform} · ${sample.contactName}`);

    const report = runLocalForensics(sample.rawText);
    setLocalReport(report);

    try {
      const { dataUrl, measuredBoxes } = await captureSampleToPng();
      if (reqId !== requestIdRef.current) return;
      setImageUrl(dataUrl);
      setImageMime('image/png');

      if (sample.bundledAnalysis) {
        const calibratedFlags = sample.bundledAnalysis.redFlags.map((flag) => ({
          ...flag,
          box_2d: measuredBoxes[flag.id] ?? flag.box_2d,
        }));
        setAnalysis({
          ...sample.bundledAnalysis,
          redFlags: calibratedFlags,
        });
        setSourceNote('Bundled snapshot');
        setIsLiveLoading(false);
        triggerScanReveal(1050);
      } else {
        setAnalysis(null);
        setSourceNote('Live Gemini Flash');
        await callGeminiAnalyse({
          imageBase64: dataUrl,
          mimeType: 'image/png',
          text: sample.rawText,
          report,
          reqId,
        });
      }
    } catch (err) {
      if (reqId !== requestIdRef.current) return;
      setAnalysisError(
        err instanceof Error ? err.message : 'Failed to render sample PNG.'
      );
      setIsScanning(false);
    }
  };

  // Re-analyse live button
  const handleReanalyseLive = async () => {
    const reqId = ++requestIdRef.current;
    if (mode === 'text') {
      const report = runLocalForensics(pastedText);
      setLocalReport(report);
      await callGeminiAnalyse({
        text: pastedText,
        report,
        reqId,
      });
      return;
    }

    if (!imageUrl) return;
    const contextText =
      sourceKind === 'sample' ? selectedSample.rawText : undefined;
    await callGeminiAnalyse({
      imageBase64: imageUrl,
      mimeType: imageMime,
      text: contextText,
      report: localReport,
      reqId,
    });
  };

  // Handle uploaded or pasted screenshot image file
  const handleUploadFile = useCallback(
    (file: File) => {
      const reqId = ++requestIdRef.current;
      clearScanTimer();

      const reader = new FileReader();
      reader.onload = async () => {
        if (reqId !== requestIdRef.current) return;
        const dataUrl = String(reader.result || '');
        if (!dataUrl) return;

        setActiveTab('xray');
        setElderMode(false);
        setSourceKind('upload');
        setMode('image');
        setImageUrl(dataUrl);
        setImageMime(file.type || 'image/png');
        setImageLabel(file.name || 'Uploaded Screenshot');
        setActiveFlagId(null);
        setLocalReport(EMPTY_LOCAL_REPORT);
        setAnalysis(null);
        setSourceNote('Live Gemini Flash');

        await callGeminiAnalyse({
          imageBase64: dataUrl,
          mimeType: file.type || 'image/png',
          report: EMPTY_LOCAL_REPORT,
          reqId,
        });
      };
      reader.readAsDataURL(file);
    },
    [callGeminiAnalyse]
  );

  // Global clipboard paste support for screenshots (only when not typing in Wallet/Text)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            handleUploadFile(file);
            return;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [handleUploadFile]);

  const handleSwitchToTextMode = () => {
    requestIdRef.current++;
    clearScanTimer();
    setActiveTab('xray');
    setElderMode(false);
    setSourceKind('text');
    setMode('text');
    setIsScanning(false);
    setIsLiveLoading(false);
    setBoxesVisible(false);
    setActiveFlagId(null);
    setAnalysisError(null);

    if (!pastedText.trim()) {
      setLocalReport(EMPTY_LOCAL_REPORT);
      setAnalysis(null);
      setSourceNote('Text mode');
    } else {
      setLocalReport(runLocalForensics(pastedText));
    }
  };

  const handlePastedTextChange = (value: string) => {
    setPastedText(value);
    const report = runLocalForensics(value);
    setLocalReport(report);
  };

  const handleAnalyseText = async () => {
    if (!pastedText.trim()) return;
    const reqId = ++requestIdRef.current;
    const report = runLocalForensics(pastedText);
    setLocalReport(report);
    setAnalysis(null);
    setSourceNote('Live Gemini Flash');
    await callGeminiAnalyse({
      text: pastedText,
      report,
      reqId,
    });
  };

  // Visual Self-Critique loop trigger
  const handleRunCritique = async () => {
    if (!appRootRef.current) return;
    setCritiqueOpen(true);
    setCritiqueLoading(true);
    setCritiqueError(null);
    setCritiqueReport(null);

    try {
      const shotUrl = await captureElementToPng(appRootRef.current);
      setCritiqueScreenshot(shotUrl);

      const res = await fetch('/api/critique', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: shotUrl,
          elderModeActive: elderMode,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok || !payload.critique) {
        throw new Error(
          payload?.error || `Visual critique failed (${res.status}).`
        );
      }
      const raw = payload.critique;
      const normalizedIssues = Array.isArray(raw.issues)
        ? raw.issues.slice(0, 5).map((iss: Record<string, unknown>, idx: number) => ({
            id: idx + 1,
            category: String(iss.category || 'clutter') as VisualCritiqueReport['issues'][number]['category'],
            severity: (iss.severity === 'high' || iss.severity === 'medium' ? iss.severity : 'low') as 'high' | 'medium' | 'low',
            title: String(iss.title || `Issue ${idx + 1}`),
            observation: String(iss.observation || ''),
            concreteFix: String(iss.concreteFix || ''),
            box_2d:
              Array.isArray(iss.box_2d) && iss.box_2d.length === 4
                ? (iss.box_2d.map((n) => Math.max(0, Math.min(1000, Math.round(Number(n))))) as Box2D)
                : undefined,
          }))
        : [];
      setCritiqueReport({
        overallImpression: String(raw.overallImpression || ''),
        passedChecklist: Boolean(raw.passedChecklist),
        issues: normalizedIssues,
      });
    } catch (err: unknown) {
      setCritiqueError(
        err instanceof Error ? err.message : 'Unable to capture or critique page.'
      );
    } finally {
      setCritiqueLoading(false);
    }
  };

  const activeSampleId: SampleId | null =
    activeTab === 'xray' && sourceKind === 'sample' ? selectedSample.id : null;

  return (
    <div
      ref={appRootRef}
      className="min-h-screen lg:h-screen w-full lg:overflow-hidden flex flex-col bg-[#0B0F17] text-slate-100"
    >
      {/* Offscreen phone chat renderer captured to PNG via html2canvas */}
      <SamplePhoneRenderer sample={selectedSample} captureRef={captureRef} />

      {/* Top Navigation & Mode Bar */}
      <header className="shrink-0 border-b border-slate-800/90 bg-[#0F141F] px-4 py-2">
        <div className="max-w-[1440px] mx-auto flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5">
          {/* Brand */}
          <div className="flex items-center gap-2 shrink-0">
            <Shield className="w-5 h-5 text-rose-500 shrink-0" />
            <h1 className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
              Scam X-Ray
            </h1>
          </div>

          {/* Samples + Text + Scam Gym + Wallet X-Ray */}
          <nav
            aria-label="Sample cases and tools"
            className="flex items-center gap-1 p-1 rounded-lg bg-[#0B0F17] border border-slate-800 overflow-x-auto max-w-full"
          >
            {SAMPLE_CASES.map((sample) => {
              const isSelected =
                activeSampleId === sample.id && mode === 'image' && !elderMode;
              return (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => handleSelectSample(sample)}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-slate-800 text-white border border-slate-700'
                      : 'text-slate-400 hover:text-slate-100 border border-transparent'
                  }`}
                >
                  {sample.chipLabel}
                </button>
              );
            })}
            <button
              type="button"
              onClick={handleSwitchToTextMode}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'xray' && mode === 'text' && !elderMode
                  ? 'bg-slate-800 text-white border border-slate-700'
                  : 'text-slate-400 hover:text-slate-100 border border-transparent'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Paste Text</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setElderMode(false);
                setActiveTab('gym');
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'gym' && !elderMode
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'text-slate-400 hover:text-slate-100 border border-transparent'
              }`}
            >
              <Dumbbell className="w-3.5 h-3.5" />
              <span>Scam Gym</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setElderMode(false);
                setActiveTab('wallet');
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'wallet' && !elderMode
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                  : 'text-slate-400 hover:text-slate-100 border border-transparent'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Wallet X-Ray</span>
            </button>
          </nav>

          {/* Upload + Critique + Elder Mode */}
          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              aria-label="Upload screenshot image"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  handleUploadFile(file);
                }
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload</span>
            </button>

            <button
              type="button"
              onClick={handleRunCritique}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[#121823] hover:bg-slate-800 text-amber-300 border border-amber-500/40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Critique</span>
            </button>

            <button
              type="button"
              aria-pressed={elderMode}
              onClick={() => setElderMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                elderMode
                  ? 'bg-emerald-600 border-emerald-500 text-white'
                  : 'bg-[#121823] hover:bg-slate-800 border-slate-700 text-slate-200'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Elder Mode</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      {elderMode ? (
        <ElderModeView
          analysis={analysis}
          localReport={localReport}
          language={language}
          onLanguageChange={setLanguage}
          onExitElderMode={() => setElderMode(false)}
        />
      ) : activeTab === 'gym' ? (
        <ScamGymView />
      ) : activeTab === 'wallet' ? (
        <WalletXRayView
          language={language}
          onLanguageChange={setLanguage}
        />
      ) : (
        <main className="flex-1 min-h-0 max-w-[1440px] w-full mx-auto px-4 py-3 flex flex-col gap-3">
          {/* Top 3-Column Console Workspace */}
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3">
            {/* Left: Phone Mockup / Screenshot / Text Specimen */}
            <div className="lg:col-span-4 xl:col-span-3 min-h-[420px] lg:min-h-0">
              <SpecimenViewer
                mode={mode}
                imageUrl={imageUrl}
                imageLabel={imageLabel}
                pastedText={pastedText}
                onPastedTextChange={handlePastedTextChange}
                onAnalyseText={handleAnalyseText}
                onReanalyseLive={handleReanalyseLive}
                onUploadFile={handleUploadFile}
                onSwitchToTextMode={handleSwitchToTextMode}
                redFlags={analysis?.redFlags ?? []}
                isScanning={isScanning}
                isLiveLoading={isLiveLoading}
                boxesVisible={boxesVisible}
                activeFlagId={activeFlagId}
                onHoverFlag={setActiveFlagId}
              />
            </div>

            {/* Center: Risk Gauge, Verdict, Scam Type & Red-Flag Cards */}
            <div className="lg:col-span-4 xl:col-span-5 min-h-[380px] lg:min-h-0">
              <RedFlagsPanel
                analysis={analysis}
                isScanning={isScanning}
                isLiveLoading={isLiveLoading}
                analysisError={analysisError}
                activeFlagId={activeFlagId}
                onHoverFlag={setActiveFlagId}
                sourceNote={sourceNote}
              />
            </div>

            {/* Right: Hard Evidence + Safe Action + Parent Languages */}
            <div className="lg:col-span-4 xl:col-span-4 min-h-[380px] lg:min-h-0">
              <EvidenceAndActionPanel
                localReport={localReport}
                analysis={analysis}
                language={language}
                onLanguageChange={setLanguage}
              />
            </div>
          </div>

          {/* Bottom: Kill Chain & Predicted Next Message */}
          <KillChainBar analysis={analysis} isLiveLoading={isLiveLoading} />
        </main>
      )}

      {/* Visual Self-Critique Modal */}
      <CritiqueModal
        isOpen={critiqueOpen}
        isLoading={critiqueLoading}
        error={critiqueError}
        screenshotUrl={critiqueScreenshot}
        report={critiqueReport}
        onClose={() => setCritiqueOpen(false)}
        onRerun={handleRunCritique}
      />

      {/* Quiet Grounded Footer */}
      <footer className="shrink-0 border-t border-slate-800/80 bg-[#0B0F17] px-4 py-1.5 text-center text-[11px] text-slate-400">
        Built by Sum · samples are fictional · not a substitute for ScamShield or your bank
      </footer>
    </div>
  );
}
