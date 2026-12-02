import type { WalletDecodedSignal, WalletLocalDecode } from '../types/scam';
import { extractCryptoAddresses, extractUrls, inspectUrl } from './localForensics';

const KNOWN_EVM_SELECTORS: Record<string, { name: string; kind: 'approve' | 'nft-approve' | 'transfer' | 'other' }> = {
  '0x095ea7b3': { name: 'approve(address spender, uint256 amount)', kind: 'approve' },
  '0x39509351': { name: 'increaseAllowance(address spender, uint256 addedValue)', kind: 'approve' },
  '0xa22cb465': { name: 'setApprovalForAll(address operator, bool approved)', kind: 'nft-approve' },
  '0xa9059cbb': { name: 'transfer(address to, uint256 amount)', kind: 'transfer' },
  '0x23b872dd': { name: 'transferFrom(address from, address to, uint256 amount)', kind: 'transfer' },
  '0x3644e515': { name: 'DOMAIN_SEPARATOR()', kind: 'other' },
  '0xd505accf': { name: 'permit(address owner, address spender, uint256 value, uint256 deadline, ...)', kind: 'approve' },
};

const CHAIN_ID_MAP: Record<string, string> = {
  '1': 'Ethereum Mainnet (Chain ID 1)',
  '0x1': 'Ethereum Mainnet (Chain ID 1)',
  '56': 'BNB Smart Chain (Chain ID 56)',
  '0x38': 'BNB Smart Chain (Chain ID 56)',
  '137': 'Polygon PoS (Chain ID 137)',
  '0x89': 'Polygon PoS (Chain ID 137)',
  '42161': 'Arbitrum One (Chain ID 42161)',
  '0xa4b1': 'Arbitrum One (Chain ID 42161)',
  '10': 'Optimism (Chain ID 10)',
  '0xa': 'Optimism (Chain ID 10)',
  '8453': 'Base (Chain ID 8453)',
  '0x2105': 'Base (Chain ID 8453)',
};

function decodeAbiAddressWord(wordHex: string): string | null {
  if (!/^[0-9a-fA-F]{64}$/.test(wordHex)) return null;
  return `0x${wordHex.slice(24)}`;
}

function isMaxUint256Hex(wordHex: string): boolean {
  const clean = wordHex.toLowerCase();
  // Exact 2^256-1 or high-bit unlimited patterns (e.g. ffff...fff or >= 2^255)
  return /^f{64}$/.test(clean) || /^f{16,}/.test(clean);
}

function formatWeiHexToEth(hexValue: string): string | null {
  try {
    const clean = hexValue.trim().toLowerCase();
    if (!/^0x[0-9a-f]+$/.test(clean)) return null;
    const wei = BigInt(clean);
    if (wei === 0n) return '0 ETH';
    const whole = wei / 1000000000000000000n;
    const rem = wei % 1000000000000000000n;
    const frac = rem.toString().padStart(18, '0').slice(0, 6).replace(/0+$/, '');
    return frac ? `${whole}.${frac} ETH` : `${whole} ETH`;
  } catch {
    return null;
  }
}

export function decodeWalletRequest(rawText: string): WalletLocalDecode {
  const text = rawText.trim();
  const lower = text.toLowerCase();
  const signals: WalletDecodedSignal[] = [];

  const detectedAddresses = extractCryptoAddresses(text).map(({ address, chain }) => ({
    address,
    chain,
  }));

  const uniqueChains = Array.from(new Set(detectedAddresses.map((a) => a.chain)));
  const addressType =
    uniqueChains.length === 0
      ? 'No wallet address detected'
      : uniqueChains
          .map((c) =>
            c === 'EVM'
              ? 'EVM (0x… 40-hex)'
              : c === 'TRON'
                ? 'TRON (T… Base58)'
                : 'Bitcoin (BTC)'
          )
          .join(' + ');

  // Detect chain from explicit chainId or network keywords
  let chain = 'Unspecified';
  const chainIdMatch = text.match(/chainId["']?\s*[:=]\s*["']?(0x[0-9a-fA-F]+|\d+)/i);
  if (chainIdMatch) {
    const rawId = chainIdMatch[1].toLowerCase();
    chain = CHAIN_ID_MAP[rawId] || `EVM Chain ID ${chainIdMatch[1]}`;
  } else if (/\btrc[-_\s]?20\b|\btron\b/i.test(text)) {
    chain = 'TRON (TRC20)';
  } else if (/\bbsc\b|\bbnb smart chain\b|\bbep[-_\s]?20\b/i.test(text)) {
    chain = 'BNB Smart Chain (BEP20)';
  } else if (/\bpolygon\b|\bmatic\b/i.test(text)) {
    chain = 'Polygon PoS';
  } else if (/\barbitrum\b/i.test(text)) {
    chain = 'Arbitrum One';
  } else if (/\bbase\b/i.test(text) && /\beth|usdc|0x/i.test(text)) {
    chain = 'Base';
  } else if (/\bethereum\b|\berc[-_\s]?20\b/i.test(text)) {
    chain = 'Ethereum (ERC20)';
  } else if (/\bbitcoin\b|\bbtc\b/i.test(text)) {
    chain = 'Bitcoin';
  } else if (uniqueChains.includes('EVM')) {
    chain = 'EVM-compatible network (0x)';
  } else if (uniqueChains.includes('TRON')) {
    chain = 'TRON network';
  } else if (uniqueChains.includes('BTC')) {
    chain = 'Bitcoin network';
  }

  // Check raw calldata (0x + 4-byte selector + 32-byte words)
  let methodName = 'Plain transfer / signature request';
  let spenderOrTarget: string | null = detectedAddresses[0]?.address ?? null;
  let amountSummary = 'Not specified';
  let isUnlimitedApproval = false;
  let isBlindSigning = false;

  const calldataMatch = text.match(/\b(0x[0-9a-fA-F]{8})([0-9a-fA-F]{64,})?\b/);
  if (calldataMatch) {
    const selector = calldataMatch[1].toLowerCase();
    const argsHex = calldataMatch[2] || '';
    const selectorInfo = KNOWN_EVM_SELECTORS[selector];
    if (selectorInfo) {
      methodName = selectorInfo.name;
      const word1 = argsHex.slice(0, 64);
      const word2 = argsHex.slice(64, 128);
      const decodedAddr = decodeAbiAddressWord(word1);
      if (decodedAddr) {
        spenderOrTarget = decodedAddr;
      }

      if (selectorInfo.kind === 'approve') {
        if (word2 && isMaxUint256Hex(word2)) {
          isUnlimitedApproval = true;
          amountSummary = 'UNLIMITED (MaxUint256 / 2^256 - 1)';
          signals.push({
            id: 'unlimited-maxuint',
            severity: 'high',
            title: 'Unlimited token allowance (MaxUint256)',
            detail: `Calldata ${selector} grants ${spenderOrTarget || 'the spender'} permission to spend ALL tokens of this type without prompting you again.`,
          });
        } else if (word2 && /^[0-9a-fA-F]{64}$/.test(word2)) {
          const rawAmount = BigInt(`0x${word2}`);
          amountSummary = `${rawAmount.toString()} raw units (check token decimals)`;
        }
      } else if (selectorInfo.kind === 'nft-approve') {
        const flagVal = word2 ? BigInt(`0x${word2}`) : 1n;
        if (flagVal !== 0n) {
          isUnlimitedApproval = true;
          amountSummary = 'ALL NFTs in collection (approved = true)';
          signals.push({
            id: 'nft-set-approval-for-all',
            severity: 'high',
            title: 'Full NFT collection approval (setApprovalForAll)',
            detail:
              'Signing this grants the operator permission to transfer EVERY NFT from this collection out of your wallet.',
          });
        } else {
          amountSummary = 'Revoke approval (approved = false)';
        }
      } else if (selectorInfo.kind === 'transfer' && word2 && /^[0-9a-fA-F]{64}$/.test(word2)) {
        const rawAmount = BigInt(`0x${word2}`);
        amountSummary = `${rawAmount.toString()} base units`;
      }
    }
  }

  // Check JSON-RPC / EIP-712 / Permit / human-readable approval patterns
  if (/\beth_sign\b/i.test(text) && !/\beth_signTypedData/i.test(text)) {
    isBlindSigning = true;
    methodName = 'eth_sign (Raw Blind Hash Signature)';
    signals.push({
      id: 'blind-eth-sign',
      severity: 'high',
      title: 'Dangerous blind signature (eth_sign)',
      detail:
        'eth_sign signs an opaque 32-byte hash that can be a valid transaction draining your wallet. Modern legitimate dApps almost never ask for raw eth_sign.',
    });
  } else if (/\bpersonal_sign\b/i.test(text)) {
    methodName = 'personal_sign (Off-chain Message Signature)';
  } else if (/\beth_signTypedData/i.test(text) || /\bPermit(Single|Batch|2)?\b/i.test(text)) {
    methodName = /\bPermit2\b/i.test(text)
      ? 'EIP-712 Permit2 Signature'
      : 'EIP-712 Typed Data / Permit Signature';
    if (/\b(spender|operator|allowance)\b/i.test(text)) {
      signals.push({
        id: 'eip712-permit',
        severity: 'medium',
        title: 'Off-chain gasless Permit / allowance signature',
        detail:
          'Even without paying gas, signing a Permit message gives the spender on-chain permission to move your tokens later.',
      });
    }
  } else if (/\bsetApprovalForAll\b/i.test(text)) {
    methodName = 'setApprovalForAll(address operator, bool approved)';
    if (!/\bfalse\b/i.test(text)) {
      isUnlimitedApproval = true;
      amountSummary = 'ALL NFTs in collection';
      if (!signals.some((s) => s.id === 'nft-set-approval-for-all')) {
        signals.push({
          id: 'nft-set-approval-for-all-text',
          severity: 'high',
          title: 'Full NFT collection approval (setApprovalForAll)',
          detail:
            'Authorizes the operator address to transfer all NFTs in this contract.',
        });
      }
    }
  } else if (/\bapprove\b/i.test(text) && methodName === 'Plain transfer / signature request') {
    methodName = 'Token Approval (approve)';
  }

  // Check textual unlimited-approval indicators
  if (
    !isUnlimitedApproval &&
    (/\bunlimited\b|\binfinite\b|\bmax_?uint256\b|\b2\^256\b|115792089237316195423570985008687907853269984665640564039457584007913129639935/.test(
      lower
    ))
  ) {
    isUnlimitedApproval = true;
    amountSummary = 'UNLIMITED token allowance';
    signals.push({
      id: 'unlimited-text-pattern',
      severity: 'high',
      title: 'Unlimited token spending approval',
      detail:
        'Approving an unlimited allowance lets the spender contract withdraw your entire token balance at any time in the future.',
    });
  }

  // Extract explicit human amount or hex Wei value if amountSummary still unset
  if (amountSummary === 'Not specified') {
    const humanAmount = text.match(
      /\b(\d{1,3}(?:,\d{3})*(?:\.\d+)?|\d+(?:\.\d+)?)\s*(USDT|USDC|ETH|BTC|TRX|BNB|SOL|MATIC|DAI|WETH)\b/i
    );
    if (humanAmount) {
      amountSummary = `${humanAmount[1]} ${humanAmount[2].toUpperCase()}`;
    } else {
      const weiMatch = text.match(/value["']?\s*[:=]\s*["']?(0x[0-9a-fA-F]+)/i);
      if (weiMatch) {
        const eth = formatWeiHexToEth(weiMatch[1]);
        if (eth) amountSummary = eth;
      }
    }
  }

  // Extract spender/to explicitly if labeled in JSON/text
  const spenderMatch = text.match(
    /(?:spender|operator|to|recipient)["']?\s*[:=]\s*["']?(0x[a-fA-F0-9]{40}|T[1-9A-HJ-NP-Za-km-z]{33})\b/i
  );
  if (spenderMatch) {
    spenderOrTarget = spenderMatch[1];
  }

  // Check URLs inside the wallet request too
  for (const u of extractUrls(text)) {
    const urlFindings = inspectUrl(u);
    for (const f of urlFindings) {
      signals.push({
        id: f.id,
        severity: f.severity,
        title: f.title,
        detail: f.detail,
      });
    }
  }

  // Check chain mismatch (e.g. TRC20 vs 0x)
  if (chain.includes('TRON') && uniqueChains.includes('EVM') && !uniqueChains.includes('TRON')) {
    signals.push({
      id: 'wallet-chain-mismatch',
      severity: 'high',
      title: 'Chain mismatch: TRON network vs 0x EVM address',
      detail:
        'The request mentions TRON/TRC20, but the address is an EVM 0x address. Sending on the wrong chain or trusting a mismatched prompt is a major red flag.',
    });
  }

  return {
    addressType,
    detectedAddresses,
    chain,
    methodName,
    spenderOrTarget,
    amountSummary,
    isUnlimitedApproval,
    isBlindSigning,
    signals,
  };
}
