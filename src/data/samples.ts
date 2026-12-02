import type { SampleCase } from '../types/scam';

export const SAMPLE_CASES: SampleCase[] = [
  {
    id: 'crypto-mentor',
    chipLabel: 'Crypto Mentor',
    platform: 'Telegram',
    contactName: 'Marcus Tan · AlphaDesk VIP',
    contactSubtitle: 'last seen recently',
    avatarInitials: 'MT',
    avatarAccent: '#6366F1',
    messages: [
      {
        id: 'cm-1',
        sender: 'scammer',
        time: '14:12',
        text: 'Congrats on joining our private SG quant desk. My institutional bot captures cross-exchange spreads with 30% guaranteed weekly returns — zero drawdown.',
        highlightSpans: [
          {
            flagId: 1,
            phrase: '30% guaranteed weekly returns — zero drawdown.',
          },
        ],
      },
      {
        id: 'cm-2',
        sender: 'scammer',
        time: '14:13',
        text: "Don't share this invite with family or friends yet, MAS restricts retail allocation once slots leak.\nOnly 2 VIP seats close in 20 mins.",
        highlightSpans: [
          {
            flagId: 2,
            phrase: "Don't share this invite with family or friends yet",
          },
          {
            flagId: 3,
            phrase: 'Only 2 VIP seats close in 20 mins.',
          },
        ],
      },
      {
        id: 'cm-3',
        sender: 'scammer',
        time: '14:15',
        text: 'Send 1,500 USDT TRC20 to our liquidity pool wallet 0x4F9b82C1a7E3d09B21c44F8eA02D7193B5e6A108.\nActivate your VIP account at:\nhttps://alphadesk-sg-pool.xyz/vip',
        highlightSpans: [
          {
            flagId: 4,
            phrase:
              'Send 1,500 USDT TRC20 to our liquidity pool wallet 0x4F9b82C1a7E3d09B21c44F8eA02D7193B5e6A108.',
          },
          {
            flagId: 5,
            phrase: 'https://alphadesk-sg-pool.xyz/vip',
          },
        ],
      },
    ],
    rawText: [
      'Congrats on joining our private SG quant desk. My institutional bot captures cross-exchange spreads with 30% guaranteed weekly returns — zero drawdown.',
      "Don't share this invite with family or friends yet, MAS restricts retail allocation once slots leak. Only 2 VIP seats close in 20 mins.",
      'Send 1,500 USDT TRC20 to our liquidity pool wallet 0x4F9b82C1a7E3d09B21c44F8eA02D7193B5e6A108.\nActivate your VIP account at:\nhttps://alphadesk-sg-pool.xyz/vip',
    ].join('\n'),
    bundledAnalysis: {
      verdict: 'Likely scam',
      risk: 96,
      scamType: 'Crypto Investment & Pig-Butchering Fraud',
      summary:
        'Unrealistic guaranteed crypto profits paired with secrecy, fake countdown urgency, a lookalike .xyz domain, and an invalid TRC20-to-0x wallet mismatch.',
      redFlags: [
        {
          id: 1,
          tactic: 'too-good returns',
          label: 'Impossible guaranteed yield',
          explanation:
            'No legitimate trading desk or arbitrage bot can guarantee 30% weekly returns with zero risk. Compounded, that claims over 80,000x a year.',
          quote: '30% guaranteed weekly returns — zero drawdown.',
          box_2d: [255, 72, 318, 865],
        },
        {
          id: 2,
          tactic: 'secrecy',
          label: 'Silencing family checks',
          explanation:
            'Telling you to hide the opportunity from family and friends prevents loved ones from warning you before money leaves your account.',
          quote: "Don't share this invite with family or friends yet",
          box_2d: [365, 72, 425, 865],
        },
        {
          id: 3,
          tactic: 'urgency',
          label: 'Artificial seat countdown',
          explanation:
            'Claiming only 2 VIP seats remain for 20 minutes pressures you to deposit before verifying the entity on the MAS Investor Alert List.',
          quote: 'Only 2 VIP seats close in 20 mins.',
          box_2d: [430, 72, 472, 765],
        },
        {
          id: 4,
          tactic: 'payment redirection',
          label: 'Direct wallet transfer + chain mismatch',
          explanation:
            'Pushes an irreversible crypto transfer while contradicting itself: asks for USDT TRC20 (TRON) but gives an EVM 0x wallet address.',
          quote:
            'Send 1,500 USDT TRC20 to our liquidity pool wallet 0x4F9b82C1a7E3d09B21c44F8eA02D7193B5e6A108',
          box_2d: [535, 72, 650, 865],
        },
        {
          id: 5,
          tactic: 'link spoofing',
          label: 'Unverified .xyz activation portal',
          explanation:
            'Directs you to an unverified .xyz portal designed to display fake profit dashboards or request wallet approvals.',
          quote: 'https://alphadesk-sg-pool.xyz/vip',
          box_2d: [648, 72, 695, 865],
        },
      ],
      killChain: {
        currentStage: 'Payment',
        stageReason:
          'The scammer has moved past grooming and is directly demanding an irreversible USDT transfer and portal sign-up.',
        nextLikelyMessage:
          'Screenshot your transfer receipt quickly so I can lock your VIP node before the 14:35 Singapore market window closes.',
      },
      safeAction: {
        steps: [
          'Do not send USDT, click the .xyz link, or share wallet screenshots.',
          'Check MAS Investor Alert List directly via mas.gov.sg or call ScamShield at 1799 if unsure.',
          'Block and report the Telegram account, and alert anyone else in your circle if they were invited.',
        ],
        politeExitReply:
          'Thanks, I do not invest through Telegram or send crypto to external wallets. Please do not contact me again.',
        parentSummary: {
          en: 'This is a fake crypto investment scam promising impossible weekly profits and rushing you to transfer money privately. Please do not send anything or tap the link—let us block them together.',
          zh: '这是一个虚假的加密货币投资骗局，承诺不可能的每周高回报，并催促您私下转账。请不要转钱或点击链接，我们一起拉黑对方。',
          ms: 'Ini ialah penipuan pelaburan kripto palsu yang menjanjikan pulangan mingguan mustahil dan mendesak anda memindahkan wang secara rahsia. Jangan hantar wang atau tekan pautan itu—mari kita sekat bersama.',
          ta: 'இது சாத்தியமில்லாத வாராந்திர லாபத்தை வாக்குறுதி அளித்து ரகசியமாகப் பணம் அனுப்ப வற்புறுத்தும் போலி கிரிப்டோ முதலீட்டு மோசடி. தயவுசெய்து பணம் அனுப்பவோ இணைப்பைத் தட்டவோ வேண்டாம்.',
        },
      },
    },
  },
  {
    id: 'bank-sms',
    chipLabel: 'Bank SMS',
    platform: 'SMS',
    contactName: 'SG-DBS-Alert',
    contactSubtitle: 'SMS · Sender ID unverified',
    avatarInitials: 'DB',
    avatarAccent: '#DC2626',
    messages: [
      {
        id: 'bs-1',
        sender: 'scammer',
        time: '09:41',
        text: '[DBS-SECURITY] Unusual overseas PayNow attempt of SGD 2,850.00 from Kuala Lumpur detected on your account.',
      },
      {
        id: 'bs-2',
        sender: 'scammer',
        time: '09:41',
        text: 'Your iBanking access is temporarily suspended. Verify identity within 2 hours to stop automatic deduction: https://dbs-sg-verify.xyz/unlock or call +65 8000 0192 immediately.',
      },
    ],
    rawText: [
      '[DBS-SECURITY] Unusual overseas PayNow attempt of SGD 2,850.00 from Kuala Lumpur detected on your account.',
      'Your iBanking access is temporarily suspended. Verify identity within 2 hours to stop automatic deduction: https://dbs-sg-verify.xyz/unlock or call +65 8000 0192 immediately.',
    ].join('\n'),
  },
  {
    id: 'gov-officer',
    chipLabel: 'Gov Officer',
    platform: 'WhatsApp',
    contactName: 'Insp. Desmond Lim (SPF)',
    contactSubtitle: '+65 8000 0741 · Business Account',
    avatarInitials: 'DL',
    avatarAccent: '#D97706',
    messages: [
      {
        id: 'go-1',
        sender: 'scammer',
        time: '16:04',
        text: 'Good afternoon. This is Senior Officer Desmond Lim from Anti-Money Laundering Unit (Case #SG-99412). Your NRIC was linked to a frozen syndicate bank account.',
      },
      {
        id: 'go-2',
        sender: 'scammer',
        time: '16:05',
        text: 'Under Official Secrets Act you must NOT inform your spouse or bank staff during investigation, or a warrant will be issued today.',
      },
      {
        id: 'go-3',
        sender: 'scammer',
        time: '16:06',
        text: 'Verify your clearance at http://singpass-audit-sg.top/case and prepare your savings into a MAS-protected holding account for inspection.',
      },
    ],
    rawText: [
      'Good afternoon. This is Senior Officer Desmond Lim from Anti-Money Laundering Unit (Case #SG-99412). Your NRIC was linked to a frozen syndicate bank account.',
      'Under Official Secrets Act you must NOT inform your spouse or bank staff during investigation, or a warrant will be issued today.',
      'Verify your clearance at http://singpass-audit-sg.top/case and prepare your savings into a MAS-protected holding account for inspection.',
    ].join('\n'),
  },
  {
    id: 'hi-mum',
    chipLabel: 'Hi Mum',
    platform: 'WhatsApp',
    contactName: '+65 9000 0418',
    contactSubtitle: 'Not in your contacts',
    avatarInitials: '?',
    avatarAccent: '#0EA5E9',
    messages: [
      {
        id: 'hm-1',
        sender: 'scammer',
        time: '11:22',
        text: 'Hi Mum, my phone fell into water at work so I am texting from my colleague spare number. Save this new number first ok?',
      },
      {
        id: 'hm-2',
        sender: 'scammer',
        time: '11:23',
        text: "My banking app cannot open on this loaner phone and I have an urgent supplier invoice due in 30 mins. Can you PayNow $1,480 to my boss's PayNow UEN first?",
      },
      {
        id: 'hm-3',
        sender: 'scammer',
        time: '11:24',
        text: "Please don't call this number because the mic is spoil and I'm in a client meeting. I'll pay you back tonight once my replacement SIM arrives!",
      },
    ],
    rawText: [
      'Hi Mum, my phone fell into water at work so I am texting from my colleague spare number. Save this new number first ok?',
      "My banking app cannot open on this loaner phone and I have an urgent supplier invoice due in 30 mins. Can you PayNow $1,480 to my boss's PayNow UEN first?",
      "Please don't call this number because the mic is spoil and I'm in a client meeting. I'll pay you back tonight once my replacement SIM arrives!",
    ].join('\n'),
  },
];

export const DEFAULT_SAMPLE = SAMPLE_CASES[0];
