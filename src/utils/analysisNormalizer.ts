import type {
  AnalysisResult,
  Box2D,
  KillChainStage,
  LocalForensicsReport,
  TacticType,
  Verdict,
} from '../types/scam';

const VALID_TACTICS = new Set<TacticType>([
  'urgency',
  'authority',
  'too-good returns',
  'secrecy',
  'isolation',
  'payment redirection',
  'link spoofing',
  'emotional hook',
]);

const VALID_STAGES = new Set<KillChainStage>([
  'Hook',
  'Trust',
  'Urgency',
  'Payment',
  'Vanish',
]);

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function normalizeBox(box: unknown): Box2D | undefined {
  if (!Array.isArray(box) || box.length !== 4) return undefined;
  const nums = box.map((v) => Number(v));
  if (nums.some((n) => Number.isNaN(n))) return undefined;
  const ymin = clamp(Math.round(nums[0]), 0, 1000);
  const xmin = clamp(Math.round(nums[1]), 0, 1000);
  const ymax = clamp(Math.round(nums[2]), 0, 1000);
  const xmax = clamp(Math.round(nums[3]), 0, 1000);
  if (ymax <= ymin || xmax <= xmin) return undefined;
  return [ymin, xmin, ymax, xmax];
}

function normalizeVerdict(
  rawVerdict: string | undefined,
  risk: number,
  flagCount: number,
  localReport: LocalForensicsReport
): Verdict {
  // Hard guardrail: never allow "Looks OK" when local hard evidence has high-severity flags,
  // or when any red flags exist, or when risk > 20. If unsure, say Suspicious, never Safe.
  if (localReport.hasCriticalEvidence || risk >= 65) {
    return 'Likely scam';
  }
  if (localReport.items.length > 0 || flagCount > 0 || risk > 20) {
    if (rawVerdict === 'Likely scam') return 'Likely scam';
    return 'Suspicious';
  }
  if (rawVerdict === 'Likely scam') return 'Likely scam';
  if (rawVerdict === 'Suspicious') return 'Suspicious';
  if (rawVerdict === 'Looks OK' && risk <= 20 && flagCount === 0) {
    return 'Looks OK';
  }
  return 'Suspicious';
}

export function normalizeAnalysisResult(
  raw: Partial<AnalysisResult>,
  localReport: LocalForensicsReport
): AnalysisResult {
  const redFlags = Array.isArray(raw.redFlags)
    ? raw.redFlags.slice(0, 8).map((flag, idx) => {
        const tactic = VALID_TACTICS.has(flag.tactic as TacticType)
          ? (flag.tactic as TacticType)
          : 'urgency';
        return {
          id: idx + 1,
          tactic,
          label: String(flag.label || `Indicator ${idx + 1}`).slice(0, 80),
          explanation: String(
            flag.explanation || 'Manipulation signal detected in this message.'
          ),
          quote: flag.quote ? String(flag.quote) : undefined,
          box_2d: normalizeBox(flag.box_2d),
        };
      })
    : [];

  let risk = clamp(Math.round(Number(raw.risk ?? 50)), 0, 100);
  if (localReport.hasCriticalEvidence && risk < 78) {
    risk = 78;
  } else if (localReport.items.length > 0 && risk < 45) {
    risk = 45;
  }

  const verdict = normalizeVerdict(
    raw.verdict,
    risk,
    redFlags.length,
    localReport
  );

  const stage = VALID_STAGES.has(raw.killChain?.currentStage as KillChainStage)
    ? (raw.killChain!.currentStage as KillChainStage)
    : 'Urgency';

  const rawSteps = raw.safeAction?.steps;
  const fallbackSteps: [string, string, string] = [
    'Do not click any links, reply, or transfer money or crypto.',
    'Verify directly using official channels: call the number on the back of your bank card or check ScamShield (1799).',
    'Block the sender and report the message in the ScamShield app.',
  ];
  const steps: [string, string, string] =
    Array.isArray(rawSteps) && rawSteps.length >= 3
      ? [
          String(rawSteps[0] || fallbackSteps[0]),
          String(rawSteps[1] || fallbackSteps[1]),
          String(rawSteps[2] || fallbackSteps[2]),
        ]
      : fallbackSteps;

  return {
    verdict,
    risk,
    scamType: String(raw.scamType || 'Suspicious Solicitation'),
    summary: String(
      raw.summary ||
        'This message shows patterns commonly used in financial or impersonation scams. Verify independently before taking action.'
    ),
    redFlags,
    killChain: {
      currentStage: stage,
      stageReason: String(
        raw.killChain?.stageReason ||
          'The sender is actively moving the conversation toward action.'
      ),
      nextLikelyMessage: String(
        raw.killChain?.nextLikelyMessage ||
          'Please complete the verification quickly before the window closes and send me a screenshot once done.'
      ),
    },
    safeAction: {
      steps,
      politeExitReply: String(
        raw.safeAction?.politeExitReply ||
          'Thank you, I do not handle financial or account matters over chat. I will verify directly through official channels.'
      ),
      parentSummary: {
        en: String(
          raw.safeAction?.parentSummary?.en ||
            'Please pause and do not reply or send money. We can verify this together using the official number on your card or ScamShield.'
        ),
        zh: String(
          raw.safeAction?.parentSummary?.zh ||
            '请先停下来，不要回复或转账。我们可以拨打银行卡背面的官方电话或通过 ScamShield 来核实。'
        ),
        ms: String(
          raw.safeAction?.parentSummary?.ms ||
            'Sila berhenti seketika dan jangan balas atau pindahkan wang. Kita boleh semak melalui nombor rasmi di belakang kad bank atau ScamShield.'
        ),
        ta: String(
          raw.safeAction?.parentSummary?.ta ||
            'தயவுசெய்து நிறுத்துங்கள், பதிலளிக்கவோ பணம் அனுப்பவோ வேண்டாம். வங்கி அட்டையின் பின்புறத்தில் உள்ள அதிகாரப்பூர்வ எண் அல்லது ScamShield மூலம் சரிபார்க்கலாம்.'
        ),
      },
    },
  };
}
