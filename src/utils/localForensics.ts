import type {
  LocalEvidenceItem,
  LocalForensicsReport,
  Severity,
} from '../types/scam';

const OFFICIAL_ROOT_DOMAINS = [
  'dbs.com',
  'dbs.com.sg',
  'posb.com.sg',
  'ocbc.com',
  'ocbc.com.sg',
  'uob.com.sg',
  'uobgroup.com',
  'sc.com',
  'citibank.com.sg',
  'hsbc.com.sg',
  'maybank2u.com.sg',
  'gov.sg',
  'scamalert.sg',
  'singpost.com',
  'binance.com',
  'coinbase.com',
  'kraken.com',
  'metamask.io',
  'trustwallet.com',
  'telegram.org',
  't.me',
  'whatsapp.com',
  'wa.me',
  'google.com',
  'apple.com',
];

const URL_SHORTENERS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'cutt.ly',
  'rb.gy',
  'is.gd',
  'shorturl.at',
  'goo.su',
  'rebrand.ly',
  'ow.ly',
  'tiny.cc',
  'v.gd',
  's.id',
  'cli.re',
  'bl.ink',
  'buff.ly',
  'short.io',
]);

const PROTECTED_BRANDS = [
  'dbs',
  'posb',
  'ocbc',
  'uob',
  'paynow',
  'singpass',
  'scamshield',
  'singpost',
  'mas',
  'iras',
  'ica',
  'cpf',
  'mom',
  'moh',
  'binance',
  'coinbase',
  'metamask',
  'trustwallet',
  'ledger',
  'trezor',
  'grab',
  'shopee',
  'lazada',
  'whatsapp',
  'telegram',
];

const SUSPICIOUS_TLDS = new Set([
  'xyz',
  'top',
  'vip',
  'icu',
  'buzz',
  'club',
  'click',
  'online',
  'site',
  'work',
  'support',
  'tk',
  'ml',
  'ga',
  'cf',
  'gq',
  'cc',
  'live',
  'pro',
]);

const LURE_KEYWORDS = [
  'verify',
  'secure',
  'login',
  'signin',
  'auth',
  'update',
  'claim',
  'refund',
  'wallet',
  'airdrop',
  'kyc',
  'unlock',
  'suspend',
  'frozen',
  'confirm',
  'portal',
  'tax',
  'fine',
  'arbitrage',
  'yield',
  'profit',
  'vip',
  'pool',
  'activate',
];

function isOfficialHost(host: string): boolean {
  const clean = host.toLowerCase().replace(/\.$/, '');
  return OFFICIAL_ROOT_DOMAINS.some(
    (root) => clean === root || clean.endsWith(`.${root}`)
  );
}

function isIpv4(host: string): boolean {
  const match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!match) return false;
  return match.slice(1).every((octet) => {
    const n = Number(octet);
    return n >= 0 && n <= 255;
  });
}

function isIpv6(host: string): boolean {
  return /^\[[0-9a-fA-F:]+\]$/.test(host);
}

function normalizeLeetspeak(label: string): string {
  return label
    .toLowerCase()
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/7/g, 't')
    .replace(/rn/g, 'm');
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array(n + 1).fill(0)
  );
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

function detectLookalikeBrand(host: string): string | null {
  const lower = host.toLowerCase();
  const labels = lower.split('.');
  // Check without TLD
  const bodyLabels = labels.length > 1 ? labels.slice(0, -1) : labels;
  const joinedBody = bodyLabels.join('-');

  for (const brand of PROTECTED_BRANDS) {
    // Direct substring match in compound domain (e.g. dbs-sg-verify.xyz, singpass-update.com)
    const tokens = joinedBody.split(/[-_]/).filter(Boolean);
    if (tokens.includes(brand)) {
      return brand;
    }
    if (brand.length >= 4 && joinedBody.includes(brand)) {
      return brand;
    }

    // Check individual labels for typosquatting / leetspeak
    for (const label of bodyLabels) {
      const normalized = normalizeLeetspeak(label);
      if (normalized === brand) return brand;
      if (brand.length >= 5) {
        if (levenshtein(label, brand) <= 1 || levenshtein(normalized, brand) <= 1) {
          return brand;
        }
      } else if (brand.length >= 3) {
        // Short brands like dbs, uob, mas: check leetspeak or single-char substitution of same length
        if (
          label.length === brand.length &&
          (levenshtein(label, brand) === 1 || levenshtein(normalized, brand) <= 1)
        ) {
          // Avoid flagging common unrelated 3-letter words like "max" for "mas" unless paired with lure words
          const hasLure = LURE_KEYWORDS.some((kw) => lower.includes(kw));
          if (hasLure || normalized === brand) {
            return brand;
          }
        }
      }
    }
  }
  return null;
}

export function extractUrls(text: string): string[] {
  const results = new Set<string>();
  // 1. Explicit protocol URLs (including non-ASCII domains for homograph detection)
  const protoRegex = /https?:\/\/[^\s<>"'()]+/gi;
  for (const m of text.matchAll(protoRegex)) {
    const cleaned = m[0].replace(/[.,!?;:'")\]}]+$/, '');
    results.add(cleaned);
  }

  // 2. Bare domains (e.g. bit.ly/abc, dbs-verify.xyz/login, xn--dbs-9ua.com)
  // Exclude email-preceded domains and common file extensions like .png/.jpg
  const bareRegex =
    /(?<![\w@/.])(?:[a-z0-9\u00a1-\uffff-]+\.)+(?:com|net|org|sg|gov\.sg|com\.sg|io|co|ly|me|xyz|top|vip|icu|buzz|club|click|online|site|work|support|info|biz|tv|cc|tk|ml|ga|cf|gq|at|gd|gy|su|re|id)(?:\/[^\s<>"'()]*)?/gi;
  for (const m of text.matchAll(bareRegex)) {
    const raw = m[0].replace(/[.,!?;:'")\]}]+$/, '');
    const alreadyCovered = Array.from(results).some((u) => u.includes(raw));
    if (!alreadyCovered) {
      results.add(raw);
    }
  }

  return Array.from(results);
}

function parseHost(rawUrl: string): string | null {
  try {
    const withProto = /^https?:\/\//i.test(rawUrl)
      ? rawUrl
      : `https://${rawUrl}`;
    const parsed = new URL(withProto);
    return parsed.hostname || null;
  } catch {
    // Fallback for malformed / non-ASCII hosts that URL() might normalize or reject
    const stripped = rawUrl.replace(/^https?:\/\//i, '').split(/[/?#]/)[0];
    const hostOnly = stripped.includes('[')
      ? stripped.replace(/:\d+$/, '')
      : stripped.split(':')[0];
    return hostOnly || null;
  }
}

function hasNonAsciiOrPunycode(rawHost: string, parsedHost: string): boolean {
  if (rawHost.toLowerCase().includes('xn--') || parsedHost.toLowerCase().includes('xn--')) {
    return true;
  }
  return /[^\x00-\x7F]/.test(rawHost);
}

export function inspectUrl(rawUrl: string): LocalEvidenceItem[] {
  const findings: LocalEvidenceItem[] = [];
  const rawWithoutProto = rawUrl.replace(/^https?:\/\//i, '').split(/[/?#]/)[0];
  const rawHost = rawWithoutProto.includes('[')
    ? rawWithoutProto.replace(/:\d+$/, '')
    : rawWithoutProto.split(':')[0];
  const parsedHost = parseHost(rawUrl) || rawHost;
  const hostLower = parsedHost.toLowerCase();

  if (!hostLower) return findings;

  // Raw IP check
  if (isIpv4(hostLower) || isIpv6(hostLower)) {
    findings.push({
      id: `url-ip-${rawUrl}`,
      category: 'raw-ip',
      severity: 'high',
      title: 'Raw IP address link',
      detail: `Uses bare numeric IP (${hostLower}) instead of a registered domain. Legitimate banks and agencies never send login links via raw IPs.`,
      artifact: rawUrl,
    });
    return findings;
  }

  // Punycode / IDN homograph check
  if (hasNonAsciiOrPunycode(rawHost, hostLower)) {
    findings.push({
      id: `url-punycode-${rawUrl}`,
      category: 'punycode',
      severity: 'high',
      title: 'Punycode / homograph domain',
      detail: `Domain uses internationalized/homograph characters (${rawHost}) that visually mimic standard Latin letters.`,
      artifact: rawUrl,
    });
  }

  // URL Shortener check
  if (URL_SHORTENERS.has(hostLower)) {
    findings.push({
      id: `url-shortener-${rawUrl}`,
      category: 'shortener',
      severity: 'medium',
      title: 'Link shortener obscures destination',
      detail: `Uses ${hostLower} to hide the real landing domain before you click.`,
      artifact: rawUrl,
    });
    return findings;
  }

  // Skip brand lookalike warnings for genuinely official hosts
  if (isOfficialHost(hostLower)) {
    return findings;
  }

  // Lookalike / brand spoofing check
  const matchedBrand = detectLookalikeBrand(hostLower);
  if (matchedBrand) {
    findings.push({
      id: `url-lookalike-${rawUrl}`,
      category: 'lookalike-domain',
      severity: 'high',
      title: `Lookalike domain impersonating "${matchedBrand.toUpperCase()}"`,
      detail: `Domain "${hostLower}" is NOT an official ${matchedBrand.toUpperCase()} domain. Attackers register lookalike domains to steal credentials.`,
      artifact: rawUrl,
    });
    return findings;
  }

  // Suspicious TLD + lure keyword check
  const tld = hostLower.split('.').pop() || '';
  const lowerUrl = rawUrl.toLowerCase();
  if (
    SUSPICIOUS_TLDS.has(tld) &&
    LURE_KEYWORDS.some((kw) => lowerUrl.includes(kw))
  ) {
    findings.push({
      id: `url-tld-${rawUrl}`,
      category: 'suspicious-tld',
      severity: 'medium',
      title: `High-risk .${tld} domain with lure terms`,
      detail: `Combines a low-trust .${tld} domain (${hostLower}) with account/verification lure keywords.`,
      artifact: rawUrl,
    });
  }

  return findings;
}

export interface DetectedCryptoAddress {
  address: string;
  chain: 'BTC' | 'EVM' | 'TRON';
  index: number;
}

export function extractCryptoAddresses(text: string): DetectedCryptoAddress[] {
  const found: DetectedCryptoAddress[] = [];
  const seen = new Set<string>();

  // 1. EVM 0x addresses (40 hex chars)
  const evmRegex = /\b0x[a-fA-F0-9]{40}\b/g;
  for (const m of text.matchAll(evmRegex)) {
    const address = m[0];
    if (!seen.has(address)) {
      seen.add(address);
      found.push({ address, chain: 'EVM', index: m.index ?? 0 });
    }
  }

  // 2. TRON T-addresses (Base58, 34 chars starting with T)
  const tronRegex = /\bT[1-9A-HJ-NP-Za-km-z]{33}\b/g;
  for (const m of text.matchAll(tronRegex)) {
    const address = m[0];
    if (!seen.has(address)) {
      seen.add(address);
      found.push({ address, chain: 'TRON', index: m.index ?? 0 });
    }
  }

  // 3. Bitcoin Bech32 (bc1...)
  const btcBechRegex = /\bbc1[ac-hj-np-z02-9]{25,87}\b/gi;
  for (const m of text.matchAll(btcBechRegex)) {
    const address = m[0];
    if (!seen.has(address)) {
      seen.add(address);
      found.push({ address, chain: 'BTC', index: m.index ?? 0 });
    }
  }

  // 4. Bitcoin Legacy/P2SH (1... or 3..., 26-35 chars, must include at least 2 digits to avoid normal strings)
  const btcLegacyRegex = /\b[13][a-km-zA-HJ-NP-Z1-9]{25,34}\b/g;
  for (const m of text.matchAll(btcLegacyRegex)) {
    const address = m[0];
    const digitCount = (address.match(/\d/g) || []).length;
    if (digitCount >= 2 && !seen.has(address)) {
      seen.add(address);
      found.push({ address, chain: 'BTC', index: m.index ?? 0 });
    }
  }

  return found;
}

interface NetworkClaim {
  expectedChain: 'BTC' | 'EVM' | 'TRON';
  label: string;
}

function detectClaimedNetwork(snippet: string): NetworkClaim | null {
  const upper = snippet.toUpperCase();
  if (/\bTRC[-_\s]?20\b|\bTRON\b/.test(upper)) {
    return { expectedChain: 'TRON', label: 'TRC20 / TRON' };
  }
  if (
    /\bERC[-_\s]?20\b|\bBEP[-_\s]?20\b|\bETHEREUM\b|\bBSC\b|\bBINANCE SMART CHAIN\b|\bPOLYGON\b|\bARBITRUM\b/.test(
      upper
    )
  ) {
    const matched =
      upper.match(/\b(ERC[-_\s]?20|BEP[-_\s]?20|ETHEREUM|BSC|POLYGON|ARBITRUM)\b/)?.[1] ||
      'EVM';
    return { expectedChain: 'EVM', label: matched };
  }
  if (/\bBITCOIN\b|\bBTC\s*(?:NETWORK|ADDRESS|CHAIN|WALLET)\b/.test(upper)) {
    return { expectedChain: 'BTC', label: 'Bitcoin (BTC)' };
  }
  return null;
}

export function runLocalForensics(text: string): LocalForensicsReport {
  const items: LocalEvidenceItem[] = [];
  const urlsFound = extractUrls(text);

  for (const url of urlsFound) {
    items.push(...inspectUrl(url));
  }

  const cryptoAddresses = extractCryptoAddresses(text);
  for (const addr of cryptoAddresses) {
    const windowStart = Math.max(0, addr.index - 140);
    const windowEnd = Math.min(text.length, addr.index + addr.address.length + 140);
    const localContext = text.slice(windowStart, windowEnd);
    const claim =
      detectClaimedNetwork(localContext) ||
      (cryptoAddresses.length === 1 ? detectClaimedNetwork(text) : null);

    const chainLabel =
      addr.chain === 'EVM'
        ? 'EVM (0x — Ethereum / BSC / Polygon)'
        : addr.chain === 'TRON'
          ? 'TRON (T...)'
          : 'Bitcoin (BTC)';

    if (claim && claim.expectedChain !== addr.chain) {
      items.push({
        id: `crypto-mismatch-${addr.address}`,
        category: 'chain-mismatch',
        severity: 'high',
        title: `Chain mismatch: claims ${claim.label}, provides ${addr.chain} address`,
        detail: `The message asks for ${claim.label}, but ${addr.address.slice(0, 10)}... is a ${chainLabel} address. This is a strong indicator of copy-pasted or fraudulent wallet instructions.`,
        artifact: addr.address,
        chain: addr.chain,
        claimedNetwork: claim.label,
      });
    } else {
      items.push({
        id: `crypto-addr-${addr.address}`,
        category: 'crypto-address',
        severity: 'medium',
        title: `${addr.chain} wallet address detected`,
        detail: `Identified ${chainLabel} address. Unsolicited crypto payment requests cannot be reversed once sent.`,
        artifact: addr.address,
        chain: addr.chain,
      });
    }
  }

  const hasCriticalEvidence = items.some((item) => item.severity === 'high');

  return {
    items,
    urlsFound,
    cryptoAddressesFound: cryptoAddresses.map(({ address, chain }) => ({
      address,
      chain,
    })),
    hasCriticalEvidence,
  };
}

export function severityRank(s: Severity): number {
  return s === 'high' ? 3 : s === 'medium' ? 2 : 1;
}
