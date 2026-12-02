import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreGymTaps } from './scamGymScoring';
import { decodeWalletRequest } from './walletDecoder';
import type { RedFlag } from '../types/scam';

test('Scam Gym scorer detects hits, missed boxes, and false alarms accurately', () => {
  const flags: RedFlag[] = [
    {
      id: 1,
      tactic: 'urgency',
      label: 'Time pressure',
      explanation: '20 mins left',
      box_2d: [200, 100, 260, 800],
    },
    {
      id: 2,
      tactic: 'link spoofing',
      label: 'Fake URL',
      explanation: 'Spoofed link',
      box_2d: [400, 100, 460, 800],
    },
  ];

  // 1 exact hit, 1 hit within margin, 1 false alarm
  const res = scoreGymTaps(
    [
      { id: 't1', x: 350, y: 230 },
      { id: 't2', x: 150, y: 475 }, // within 22-unit margin of 460
      { id: 't3', x: 500, y: 800 }, // false alarm
    ],
    flags
  );

  assert.deepEqual(res.hits, [1, 2]);
  assert.deepEqual(res.missed, []);
  assert.equal(res.falseAlarms, 1);
  assert.equal(res.score, 90);
});

test('Wallet decoder extracts ERC-20 approve with MaxUint256 unlimited allowance', () => {
  const spenderPadded = '0000000000000000000000004f9b82c1a7e3d09b21c44f8ea02d7193b5e6a108';
  const maxUint = 'ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff';
  const calldata = `0x095ea7b3${spenderPadded}${maxUint}`;

  const decoded = decodeWalletRequest(
    `Confirm on Ethereum (chainId: 1)\nContract data: ${calldata}`
  );

  assert.equal(decoded.isUnlimitedApproval, true);
  assert.equal(decoded.chain, 'Ethereum Mainnet (Chain ID 1)');
  assert.equal(
    decoded.spenderOrTarget?.toLowerCase(),
    '0x4f9b82c1a7e3d09b21c44f8ea02d7193b5e6a108'
  );
  assert.ok(decoded.methodName.includes('approve'));
  assert.ok(decoded.signals.some((s) => s.severity === 'high'));
});

test('Wallet decoder flags blind eth_sign and Permit2 unlimited patterns', () => {
  const ethSign = decodeWalletRequest(
    'eth_sign(["0x4f9b82c1a7e3d09b21c44f8ea02d7193b5e6a108", "0xdeadbeef"])'
  );
  assert.equal(ethSign.isBlindSigning, true);
  assert.ok(ethSign.signals.some((s) => s.id === 'blind-eth-sign'));

  const permit = decodeWalletRequest(
    'Permit2 PermitSingle: spender 0x4f9b82c1a7e3d09b21c44f8eA02D7193B5e6A108 amount: 115792089237316195423570985008687907853269984665640564039457584007913129639935'
  );
  assert.equal(permit.isUnlimitedApproval, true);
});
