import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertOctagon,
  Cpu,
  KeyRound,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import type { LanguageCode, WalletAiExplanation } from '../types/scam';
import { decodeWalletRequest } from '../utils/walletDecoder';
import { RiskGauge } from './RiskGauge';

interface WalletXRayViewProps {
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
}

const WALLET_PRESETS = [
  {
    id: 'unlimited-approve',
    label: 'Unlimited USDT Approve',
    text: `Confirm Token Approval on Ethereum (chainId: 1)
Site: https://uniswap-airdrop-claim.xyz/claim
Method: approve(address spender, uint256 amount)
Spender: 0x4F9b82C1a7E3d09B21c44F8eA02D7193B5e6A108
Data: 0x095ea7b30000000000000000000000004f9b82c1a7e3d09b21c44f8ea02d7193b5e6a108ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff`,
  },
  {
    id: 'permit2',
    label: 'Permit2 Gasless Sign',
    text: `eth_signTypedData_v4 (Permit2 PermitSingle)
chainId: 137 (Polygon)
domain: Permit2
message:
  token: 0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174 (USDC)
  amount: 115792089237316195423570985008687907853269984665640564039457584007913129639935
  spender: 0x88e6A0c2dDD26FEEb64F039a2c41296FcB3f5640
  sigDeadline: 1796200000`,
  },
  {
    id: 'tron-mismatch',
    label: 'TRON Chain Mismatch',
    text: `Please confirm 1,500 USDT (TRC20 / TRON network) pool deposit to:
to: 0x4F9b82C1a7E3d09B21c44F8eA02D7193B5e6A108
value: 0x0`,
  },
];

const LANGUAGE_OPTIONS: Array<{ code: LanguageCode; label: string }> = [
  { code: 'en', label: 'English' },
  { code: 'zh', label: '中文' },
  { code: 'ms', label: 'Melayu' },
  { code: 'ta', label: 'தமிழ்' },
];

export const WalletXRayView: React.FC<WalletXRayViewProps> = ({
  language,
  onLanguageChange,
}) => {
  const [requestText, setRequestText] = useState<string>(WALLET_PRESETS[0].text);
  const [aiExplanation, setAiExplanation] =
    useState<WalletAiExplanation | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const localDecode = useMemo(
    () => decodeWalletRequest(requestText),
    [requestText]
  );

  const handleExplainLive = async (overrideText?: string) => {
    const targetText = (overrideText ?? requestText).trim();
    if (!targetText) return;
    setIsLoading(true);
    setError(null);

    try {
      const decoded = decodeWalletRequest(targetText);
      const res = await fetch('/api/wallet-xray', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: targetText,
          localDecode: decoded,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok || !payload.explanation) {
        throw new Error(
          payload?.error || `Wallet X-Ray failed (${res.status}).`
        );
      }
      setAiExplanation(payload.explanation);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to explain wallet request.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const verdict =
    aiExplanation?.verdict ??
    (localDecode.isUnlimitedApproval ||
    localDecode.isBlindSigning ||
    localDecode.signals.some((s) => s.severity === 'high')
      ? 'Likely scam'
      : localDecode.signals.length > 0
        ? 'Suspicious'
        : 'Suspicious');

  const riskScore =
    aiExplanation?.risk ??
    (localDecode.isUnlimitedApproval || localDecode.isBlindSigning
      ? 92
      : localDecode.signals.some((s) => s.severity === 'high')
        ? 85
        : localDecode.signals.length > 0
          ? 55
          : 25);

  const VerdictIcon =
    verdict === 'Likely scam'
      ? ShieldAlert
      : verdict === 'Suspicious'
        ? AlertTriangle
        : ShieldCheck;

  const verdictColor =
    verdict === 'Likely scam'
      ? 'text-rose-400'
      : verdict === 'Suspicious'
        ? 'text-amber-400'
        : 'text-emerald-400';

  return (
    <main className="flex-1 min-h-0 max-w-[1440px] w-full mx-auto px-4 py-3 flex flex-col gap-3">
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Left: Input + Quick Presets */}
        <section
          aria-label="Wallet Request Input"
          className="lg:col-span-4 min-h-[380px] lg:min-h-0 flex flex-col rounded-xl bg-[#121823] border border-slate-800/90 overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-slate-800/80 shrink-0">
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-rose-400 shrink-0" />
              <h2 className="text-xs font-semibold text-slate-100">
                Wallet Request Input
              </h2>
            </div>
            <button
              type="button"
              onClick={() => handleExplainLive()}
              disabled={isLoading || !requestText.trim()}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isLoading ? 'Explaining…' : 'Explain with Gemini'}</span>
            </button>
          </div>

          <div className="p-3 border-b border-slate-800/60 flex flex-wrap gap-1.5 shrink-0">
            {WALLET_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setRequestText(preset.text);
                  setAiExplanation(null);
                  setError(null);
                }}
                className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#0B0F17] hover:bg-slate-800 text-slate-300 border border-slate-800 cursor-pointer whitespace-nowrap"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="flex-1 min-h-0 p-3 flex flex-col">
            <label htmlFor="wallet-request-input" className="sr-only">
              Paste crypto payment, JSON-RPC, EIP-712, or calldata request
            </label>
            <textarea
              id="wallet-request-input"
              value={requestText}
              onChange={(e) => {
                setRequestText(e.target.value);
                setAiExplanation(null);
              }}
              placeholder="Paste MetaMask / WalletConnect prompt, raw 0x095ea7b3 calldata, eth_sign, Permit2 JSON, or crypto payment instructions..."
              className="w-full h-full min-h-[220px] rounded-lg bg-[#0B0F17] border border-slate-700/80 p-3 font-mono text-xs leading-relaxed text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-rose-500 resize-none console-scroll"
            />
          </div>
        </section>

        {/* Center: Local Deterministic Decoder */}
        <section
          aria-label="Local Deterministic Wallet Decoder"
          className="lg:col-span-4 min-h-[380px] lg:min-h-0 flex flex-col rounded-xl bg-[#121823] border border-slate-800/90 overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-slate-800/80 shrink-0">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-amber-400 shrink-0" />
              <h2 className="text-xs font-semibold text-slate-100">
                Local Decoder
              </h2>
            </div>
            <span className="text-[11px] text-slate-400">
              Instant rules · Not AI
            </span>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2.5 console-scroll">
            {/* Decoded Fields */}
            <div className="rounded-lg border border-slate-800 bg-[#0E141E] divide-y divide-slate-800/80 text-xs">
              <div className="p-2.5 flex justify-between gap-3">
                <span className="text-slate-400 shrink-0">Address type</span>
                <span
                  data-testid="wallet-decoded-address-type"
                  className="font-mono text-slate-100 text-right break-all"
                >
                  {localDecode.addressType}
                </span>
              </div>
              <div className="p-2.5 flex justify-between gap-3">
                <span className="text-slate-400 shrink-0">Chain</span>
                <span
                  data-testid="wallet-decoded-chain"
                  className="font-mono text-slate-100 text-right"
                >
                  {localDecode.chain}
                </span>
              </div>
              <div className="p-2.5 flex justify-between gap-3">
                <span className="text-slate-400 shrink-0">Method</span>
                <span
                  data-testid="wallet-decoded-method"
                  className="font-mono text-amber-300 text-right break-all"
                >
                  {localDecode.methodName}
                </span>
              </div>
              <div className="p-2.5 flex justify-between gap-3">
                <span className="text-slate-400 shrink-0">Amount / Cap</span>
                <span
                  data-testid="wallet-decoded-amount"
                  className={`font-mono text-right break-all ${
                    localDecode.isUnlimitedApproval
                      ? 'text-rose-400 font-bold'
                      : 'text-slate-100'
                  }`}
                >
                  {localDecode.amountSummary}
                </span>
              </div>
              {localDecode.spenderOrTarget && (
                <div className="p-2.5">
                  <div className="text-slate-400 mb-1">Spender / Target</div>
                  <div className="font-mono text-[11px] text-slate-200 bg-[#0B0F17] rounded px-2 py-1 border border-slate-800 break-all">
                    {localDecode.spenderOrTarget}
                  </div>
                </div>
              )}
            </div>

            {/* Decoded Risk Signals */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                <AlertOctagon className="w-3.5 h-3.5 text-amber-400" />
                <span>Decoded Danger Patterns</span>
              </div>

              {localDecode.signals.length > 0 ? (
                localDecode.signals.map((sig) => (
                  <div
                    key={sig.id}
                    data-testid={`wallet-signal-${sig.id}`}
                    className={`rounded-lg border p-2.5 text-xs ${
                      sig.severity === 'high'
                        ? 'border-rose-500/45 bg-rose-950/25'
                        : 'border-amber-500/40 bg-amber-950/20'
                    }`}
                  >
                    <div
                      className={`font-semibold ${
                        sig.severity === 'high'
                          ? 'text-rose-300'
                          : 'text-amber-300'
                      }`}
                    >
                      {sig.title}
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                      {sig.detail}
                    </p>
                  </div>
                ))
              ) : (
                <div className="rounded-lg border border-slate-800 bg-[#0E141E] p-3 text-xs text-slate-400">
                  No unlimited-approval calldata or blind-signing patterns spotted
                  locally. Still verify the recipient and click{' '}
                  <strong className="text-slate-200">Explain with Gemini</strong>.
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Right: Plain-English Gemini Explanation */}
        <section
          aria-label="Plain-English Signing Impact"
          className="lg:col-span-4 min-h-[380px] lg:min-h-0 flex flex-col rounded-xl bg-[#121823] border border-slate-800/90 overflow-hidden"
        >
          <div className="px-3.5 py-2.5 border-b border-slate-800/80 flex items-center justify-between gap-3 shrink-0">
            <div>
              <div className="text-[11px] text-slate-400">
                {aiExplanation
                  ? 'AI Plain-English Impact'
                  : 'Preliminary Assessment (Click Explain with Gemini)'}
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                <VerdictIcon className={`w-5 h-5 ${verdictColor}`} />
                <h2 className={`text-xl font-bold ${verdictColor}`}>
                  {verdict}
                </h2>
              </div>
            </div>
            <RiskGauge
              risk={riskScore}
              verdict={verdict}
              isScanning={isLoading}
            />
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-3 console-scroll">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-950/35 px-3 py-2 text-xs text-rose-200"
              >
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {isLoading ? (
              <div className="space-y-2.5" aria-busy="true">
                <div className="h-24 rounded-lg border border-slate-800 bg-[#0E141E] animate-pulse" />
                <div className="h-20 rounded-lg border border-slate-800 bg-[#0E141E] animate-pulse" />
              </div>
            ) : aiExplanation ? (
              <>
                <div className="rounded-lg border border-slate-800 bg-[#0E141E] p-3">
                  <div className="text-xs font-semibold text-white mb-1">
                    What signing this actually allows
                  </div>
                  <p
                    data-testid="wallet-ai-allows"
                    className="text-xs leading-relaxed text-slate-200"
                  >
                    {aiExplanation.whatSigningAllows}
                  </p>
                </div>

                <div className="rounded-lg border border-rose-500/35 bg-rose-950/20 p-3">
                  <div className="text-xs font-semibold text-rose-300 mb-1">
                    Worst-case outcome
                  </div>
                  <p className="text-xs leading-relaxed text-rose-100">
                    {aiExplanation.worstCaseOutcome}
                  </p>
                </div>

                <div className="rounded-lg border border-slate-800 bg-[#0E141E] p-3">
                  <div className="text-xs font-semibold text-emerald-300 mb-1.5">
                    Safe steps
                  </div>
                  <ol className="space-y-1.5">
                    {aiExplanation.safeSteps.map((s, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-2 text-xs text-slate-200"
                      >
                        <span className="font-mono font-bold text-emerald-400">
                          {i + 1}.
                        </span>
                        <span>{s}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="rounded-lg border border-slate-800 bg-[#0E141E] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-semibold text-slate-200">
                      Explain to my parent
                    </span>
                    <div className="flex items-center gap-1 bg-[#0B0F17] p-0.5 rounded border border-slate-800">
                      {LANGUAGE_OPTIONS.map((opt) => (
                        <button
                          key={opt.code}
                          type="button"
                          onClick={() => onLanguageChange(opt.code)}
                          className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer ${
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
                  <p className="text-xs leading-relaxed text-slate-100">
                    {aiExplanation.parentSummary[language]}
                  </p>
                </div>
              </>
            ) : (
              <div className="rounded-lg border border-slate-800 bg-[#0E141E] p-4 space-y-2.5 text-xs text-slate-300">
                <p className="font-semibold text-white">
                  Instant local decoding is ready on the left.
                </p>
                <p className="leading-relaxed">
                  Click <strong className="text-rose-300">Explain with Gemini</strong>{' '}
                  to get a plain-English breakdown of exactly what signing this
                  request permits, worst-case impact, and safe next steps.
                </p>
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
};
