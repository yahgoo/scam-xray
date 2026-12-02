export type Verdict = 'Likely scam' | 'Suspicious' | 'Looks OK';

export type TacticType =
  | 'urgency'
  | 'authority'
  | 'too-good returns'
  | 'secrecy'
  | 'isolation'
  | 'payment redirection'
  | 'link spoofing'
  | 'emotional hook';

export type KillChainStage = 'Hook' | 'Trust' | 'Urgency' | 'Payment' | 'Vanish';

export type LanguageCode = 'en' | 'zh' | 'ms' | 'ta';

export type Severity = 'high' | 'medium' | 'low';

export type Box2D = [number, number, number, number]; // [ymin, xmin, ymax, xmax] normalized 0-1000

export interface RedFlag {
  id: number;
  tactic: TacticType;
  label: string;
  explanation: string;
  quote?: string;
  box_2d?: Box2D;
}

export interface ParentExplanation {
  en: string;
  zh: string;
  ms: string;
  ta: string;
}

export interface AnalysisResult {
  verdict: Verdict;
  risk: number; // 0-100
  scamType: string;
  summary: string;
  redFlags: RedFlag[];
  killChain: {
    currentStage: KillChainStage;
    stageReason: string;
    nextLikelyMessage: string;
  };
  safeAction: {
    steps: [string, string, string];
    politeExitReply: string;
    parentSummary: ParentExplanation;
  };
}

export type LocalEvidenceCategory =
  | 'lookalike-domain'
  | 'punycode'
  | 'shortener'
  | 'raw-ip'
  | 'suspicious-tld'
  | 'crypto-address'
  | 'chain-mismatch';

export interface LocalEvidenceItem {
  id: string;
  category: LocalEvidenceCategory;
  severity: Severity;
  title: string;
  detail: string;
  artifact: string;
  chain?: 'BTC' | 'EVM' | 'TRON';
  claimedNetwork?: string;
}

export interface LocalForensicsReport {
  items: LocalEvidenceItem[];
  urlsFound: string[];
  cryptoAddressesFound: Array<{
    address: string;
    chain: 'BTC' | 'EVM' | 'TRON';
  }>;
  hasCriticalEvidence: boolean;
}

export type SampleId = 'crypto-mentor' | 'bank-sms' | 'gov-officer' | 'hi-mum';

export interface ChatMessageItem {
  id: string;
  sender: 'scammer' | 'victim' | 'system';
  text: string;
  time: string;
  /** Optional highlights mapped to red flag IDs for bundled ground-truth positioning */
  highlightSpans?: Array<{
    flagId: number;
    phrase: string;
  }>;
}

export interface SampleCase {
  id: SampleId;
  chipLabel: string;
  platform: 'Telegram' | 'SMS' | 'WhatsApp';
  contactName: string;
  contactSubtitle: string;
  avatarInitials: string;
  avatarAccent: string;
  messages: ChatMessageItem[];
  rawText: string;
  bundledAnalysis?: AnalysisResult;
}

/* Visual Self-Critique */
export interface CritiqueIssue {
  id: number;
  category:
    | 'box-alignment'
    | 'verdict-readability'
    | 'elder-mode'
    | 'contrast'
    | 'clutter';
  severity: Severity;
  title: string;
  observation: string;
  concreteFix: string;
  box_2d?: Box2D;
}

export interface VisualCritiqueReport {
  overallImpression: string;
  passedChecklist: boolean;
  issues: CritiqueIssue[];
}

/* Scam Gym */
export interface GymTap {
  id: string;
  x: number; // 0-1000
  y: number; // 0-1000
}

export interface GymGeneratedScenario {
  platform: 'Telegram' | 'SMS' | 'WhatsApp';
  contactName: string;
  contactSubtitle: string;
  avatarInitials: string;
  avatarAccent: string;
  scamType: string;
  messages: Array<{
    text: string;
    time: string;
  }>;
  hiddenFlags: Array<{
    id: number;
    tactic: TacticType;
    label: string;
    explanation: string;
    quote: string;
  }>;
}

export interface GymScoreBreakdown {
  score: number; // 0-100
  hits: number[];
  missed: number[];
  falseAlarms: number;
  gradeLabel: string;
}

/* Wallet Request X-Ray */
export interface WalletDecodedSignal {
  id: string;
  severity: Severity;
  title: string;
  detail: string;
}

export interface WalletLocalDecode {
  addressType: string;
  detectedAddresses: Array<{ address: string; chain: 'BTC' | 'EVM' | 'TRON' }>;
  chain: string;
  methodName: string;
  spenderOrTarget: string | null;
  amountSummary: string;
  isUnlimitedApproval: boolean;
  isBlindSigning: boolean;
  signals: WalletDecodedSignal[];
}

export interface WalletAiExplanation {
  verdict: Verdict;
  risk: number;
  actionType: string;
  whatSigningAllows: string;
  worstCaseOutcome: string;
  safeSteps: [string, string, string];
  parentSummary: ParentExplanation;
}
