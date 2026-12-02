import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractCryptoAddresses,
  extractUrls,
  inspectUrl,
  runLocalForensics,
} from './localForensics';
import { normalizeAnalysisResult } from './analysisNormalizer';

test('URL inspector detects lookalike Singapore bank and gov domains', () => {
  const urls = extractUrls(
    'Urgent: verify your DBS account at https://dbs-sg-verify.xyz/login or check http://singpass-update.com/auth'
  );
  assert.equal(urls.length, 2);

  const dbsFindings = inspectUrl('https://dbs-sg-verify.xyz/login');
  assert.ok(dbsFindings.some((f) => f.category === 'lookalike-domain' && f.severity === 'high'));

  const spFindings = inspectUrl('http://singpass-update.com/auth');
  assert.ok(spFindings.some((f) => f.category === 'lookalike-domain' && f.severity === 'high'));
});

test('URL inspector does not falsely flag official Singapore domains', () => {
  assert.equal(inspectUrl('https://www.dbs.com.sg/personal/default.page').length, 0);
  assert.equal(inspectUrl('https://www.scamshield.gov.sg').length, 0);
  assert.equal(inspectUrl('https://www.singpass.gov.sg').length, 0);
});

test('URL inspector flags raw IP links, punycode, and URL shorteners', () => {
  const ipFindings = inspectUrl('http://45.133.1.99:8080/dbs/verify');
  assert.equal(ipFindings[0]?.category, 'raw-ip');
  assert.equal(ipFindings[0]?.severity, 'high');

  const punyFindings = inspectUrl('https://xn--dbs-9ua.com/login');
  assert.ok(punyFindings.some((f) => f.category === 'punycode' && f.severity === 'high'));

  const shortFindings = inspectUrl('https://bit.ly/3xTaxRefund');
  assert.equal(shortFindings[0]?.category, 'shortener');
  assert.equal(shortFindings[0]?.severity, 'medium');
});

test('Crypto detector identifies BTC, EVM 0x, and TRON addresses', () => {
  const text = `
    BTC: bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh
    ETH: 0x4F9b82C1a7E3d09B21c44F8eA02D7193B5e6A108
    TRX: T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb
  `;
  const addrs = extractCryptoAddresses(text);
  assert.equal(addrs.length, 3);
  assert.deepEqual(
    addrs.map((a) => a.chain),
    ['EVM', 'TRON', 'BTC']
  );
});

test('Chain-mismatch detector flags USDT TRC20 paired with EVM 0x address', () => {
  const report = runLocalForensics(
    'Send 500 USDT TRC20 to my mentor pool wallet: 0x4F9b82C1a7E3d09B21c44F8eA02D7193B5e6A108 immediately.'
  );
  assert.equal(report.hasCriticalEvidence, true);
  const mismatch = report.items.find((i) => i.category === 'chain-mismatch');
  assert.ok(mismatch);
  assert.equal(mismatch.severity, 'high');
  assert.equal(mismatch.chain, 'EVM');
});

test('Chain-mismatch detector flags ERC20 paired with TRON T-address', () => {
  const report = runLocalForensics(
    'Deposit USDT ERC20 to T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb'
  );
  assert.equal(report.hasCriticalEvidence, true);
  assert.ok(report.items.some((i) => i.category === 'chain-mismatch'));
});

test('Normalizer enforces "if unsure, say Suspicious, never Safe"', () => {
  const localReport = runLocalForensics(
    'Deposit USDT TRC20 to 0x4F9b82C1a7E3d09B21c44F8eA02D7193B5e6A108'
  );
  const result = normalizeAnalysisResult(
    {
      verdict: 'Looks OK',
      risk: 10,
      scamType: 'Test',
      redFlags: [],
    },
    localReport
  );
  assert.equal(result.verdict, 'Likely scam');
  assert.ok(result.risk >= 78);

  const cleanReport = runLocalForensics('Hello mum, dinner at 7pm?');
  const ambiguousResult = normalizeAnalysisResult(
    {
      verdict: 'Looks OK',
      risk: 35,
      redFlags: [
        {
          id: 1,
          tactic: 'urgency',
          label: 'Mild urgency',
          explanation: 'Asks quickly',
        },
      ],
    },
    cleanReport
  );
  assert.equal(ambiguousResult.verdict, 'Suspicious');
});
