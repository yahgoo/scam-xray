import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

const ANALYSIS_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  required: [
    'verdict',
    'risk',
    'scamType',
    'summary',
    'redFlags',
    'killChain',
    'safeAction',
  ],
  properties: {
    verdict: {
      type: Type.STRING,
      enum: ['Likely scam', 'Suspicious', 'Looks OK'],
      description:
        'Overall assessment. Never output Looks OK if any suspicious signal or uncertainty exists; output Suspicious when unsure.',
    },
    risk: {
      type: Type.INTEGER,
      description: 'Risk score from 0 to 100.',
    },
    scamType: {
      type: Type.STRING,
      description:
        'Short classification such as Crypto Arbitrage Pig-Butchering, Fake Bank Phishing SMS, Government Official Impersonation, or Family Emergency Impersonation.',
    },
    summary: {
      type: Type.STRING,
      description: 'One concise plain-language sentence explaining what this is.',
    },
    redFlags: {
      type: Type.ARRAY,
      description: 'Up to 6 distinct manipulation tactics spotted in the message or screenshot.',
      items: {
        type: Type.OBJECT,
        required: ['tactic', 'label', 'explanation'],
        properties: {
          tactic: {
            type: Type.STRING,
            enum: [
              'urgency',
              'authority',
              'too-good returns',
              'secrecy',
              'isolation',
              'payment redirection',
              'link spoofing',
              'emotional hook',
            ],
          },
          label: {
            type: Type.STRING,
            description: 'Short 2-5 word title for the flag.',
          },
          explanation: {
            type: Type.STRING,
            description: 'Clear 1-2 sentence explanation of how this tactic manipulates the target.',
          },
          quote: {
            type: Type.STRING,
            description: 'Exact phrase quoted verbatim from the message or screenshot.',
          },
          box_2d: {
            type: Type.ARRAY,
            description:
              'When an image is provided, bounding box [ymin, xmin, ymax, xmax] normalized 0-1000 around the exact offending phrase or link in the image.',
            items: {
              type: Type.INTEGER,
            },
          },
        },
      },
    },
    killChain: {
      type: Type.OBJECT,
      required: ['currentStage', 'stageReason', 'nextLikelyMessage'],
      properties: {
        currentStage: {
          type: Type.STRING,
          enum: ['Hook', 'Trust', 'Urgency', 'Payment', 'Vanish'],
        },
        stageReason: {
          type: Type.STRING,
          description: 'One brief sentence explaining why the chat is at this stage.',
        },
        nextLikelyMessage: {
          type: Type.STRING,
          description:
            'Realistic next message the scammer is likely to send to push the victim toward payment or compliance.',
        },
      },
    },
    safeAction: {
      type: Type.OBJECT,
      required: ['steps', 'politeExitReply', 'parentSummary'],
      properties: {
        steps: {
          type: Type.ARRAY,
          description: 'Exactly 3 plain-language safe action steps.',
          items: {
            type: Type.STRING,
          },
        },
        politeExitReply: {
          type: Type.STRING,
          description: 'A calm, polite one-or-two-sentence reply that ends contact immediately.',
        },
        parentSummary: {
          type: Type.OBJECT,
          required: ['en', 'zh', 'ms', 'ta'],
          properties: {
            en: {
              type: Type.STRING,
              description: 'Simple, warm 2-sentence explanation for an older parent in English.',
            },
            zh: {
              type: Type.STRING,
              description: 'Simple, warm 2-sentence explanation for an older parent in Simplified Chinese.',
            },
            ms: {
              type: Type.STRING,
              description: 'Simple, warm 2-sentence explanation for an older parent in Bahasa Melayu.',
            },
            ta: {
              type: Type.STRING,
              description: 'Simple, warm 2-sentence explanation for an older parent in Tamil.',
            },
          },
        },
      },
    },
  },
};

const SYSTEM_INSTRUCTION = `You are Scam X-Ray, a Singapore-context cybersecurity and anti-scam forensic analyst helping everyday families protect themselves and older parents.

Analyze the submitted screenshot or text message together with the deterministic local findings provided.

CRITICAL SAFETY RULES:
1. NEVER suggest clicking links in the message, calling phone numbers written inside the message, replying with personal/OTP details, or sending any money/crypto/test deposits.
2. ALWAYS direct users to official verification channels: e.g. calling the number printed on the back of their physical bank card, opening their official bank app directly, or using Singapore's official ScamShield app / 1799 helpline (and 999 only for immediate danger).
3. If you are unsure or the message is ambiguous, set verdict to "Suspicious" — NEVER "Looks OK" unless it is unmistakably benign with zero risk indicators.
4. When an image is supplied, locate every red flag's exact phrase in the image and return accurate normalized box_2d [ymin, xmin, ymax, xmax] coordinates (integers 0 to 1000). Keep boxes tight around the specific manipulative sentence, link, or wallet address.
5. Keep language plain, concrete, and non-technical so both younger users and older parents immediately understand why each phrase is dangerous.`;

let aiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : 'Unexpected error calling Gemini API.';
  let clean = raw;
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.error?.message) {
      clean = String(parsed.error.message);
    }
  } catch {
    // Not JSON string
  }
  const status =
    raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED')
      ? 403
      : raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')
        ? 429
        : raw.includes('UNAVAILABLE') || raw.includes('503')
          ? 503
          : 500;
  return { status, message: clean };
}

async function callGeminiWithRetry(
  ai: GoogleGenAI,
  params: Parameters<GoogleGenAI['models']['generateContent']>[0],
  maxAttempts = 3
) {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await ai.models.generateContent(params);
    } catch (err: unknown) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : '';
      const isTransient =
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('429') ||
        msg.includes('RESOURCE_EXHAUSTED');
      if (!isTransient || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, attempt * 700));
    }
  }
  throw lastErr;
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.post('/api/analyse', async (req, res) => {
    try {
      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({
          error:
            'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to run live analysis.',
        });
      }

      const { imageBase64, mimeType, text, localFindings } = req.body ?? {};
      if (!imageBase64 && (!text || typeof text !== 'string' || !text.trim())) {
        return res.status(400).json({
          error: 'Please provide either a screenshot image or message text to analyse.',
        });
      }

      const findingsSummary =
        Array.isArray(localFindings) && localFindings.length > 0
          ? JSON.stringify(localFindings, null, 2)
          : 'None detected by deterministic URL/crypto checks.';

      const promptText = [
        'Analyse this suspicious communication and return the structured forensic JSON.',
        `Local deterministic hard-evidence findings:\n${findingsSummary}`,
        text && typeof text === 'string' && text.trim()
          ? `Message text / context:\n"""\n${text.trim()}\n"""`
          : 'No separate plain text supplied; inspect the attached screenshot directly.',
      ].join('\n\n');

      const parts: Array<
        | { inlineData: { mimeType: string; data: string } }
        | { text: string }
      > = [];

      if (imageBase64 && typeof imageBase64 === 'string') {
        const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, '');
        parts.push({
          inlineData: {
            mimeType: typeof mimeType === 'string' && mimeType ? mimeType : 'image/png',
            data: cleanBase64,
          },
        });
      }
      parts.push({ text: promptText });

      const response = await callGeminiWithRetry(ai, {
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: ANALYSIS_RESPONSE_SCHEMA,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      });

      const rawJson = (response.text ?? '').trim();
      if (!rawJson) {
        return res.status(502).json({
          error: 'Gemini returned an empty response. Please try again.',
        });
      }

      const parsed = JSON.parse(rawJson);
      return res.json({ analysis: parsed });
    } catch (err: unknown) {
      const { status, message } = formatGeminiError(err);
      console.error('[/api/analyse] error:', message);
      return res.status(status).json({ error: message });
    }
  });

  app.post('/api/critique', async (req, res) => {
    try {
      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({
          error:
            'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to run visual self-critique.',
        });
      }
      const { imageBase64, elderModeActive } = req.body ?? {};
      if (!imageBase64 || typeof imageBase64 !== 'string') {
        return res.status(400).json({ error: 'Screenshot image is required.' });
      }
      const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, '');

      const CRITIQUE_SCHEMA = {
        type: Type.OBJECT,
        required: ['overallImpression', 'passedChecklist', 'issues'],
        properties: {
          overallImpression: { type: Type.STRING },
          passedChecklist: { type: Type.BOOLEAN },
          issues: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              required: ['category', 'severity', 'title', 'observation', 'concreteFix'],
              properties: {
                category: {
                  type: Type.STRING,
                  enum: [
                    'box-alignment',
                    'verdict-readability',
                    'elder-mode',
                    'contrast',
                    'clutter',
                  ],
                },
                severity: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
                title: { type: Type.STRING },
                observation: { type: Type.STRING },
                concreteFix: { type: Type.STRING },
                box_2d: {
                  type: Type.ARRAY,
                  items: { type: Type.INTEGER },
                  description:
                    'Normalized [ymin, xmin, ymax, xmax] 0-1000 pointing to the exact region on the screenshot where this issue occurs.',
                },
              },
            },
          },
        },
      };

      const prompt = `Critique this Scam X-Ray UI screenshot strictly against these 5 criteria (Elder Mode currently ${elderModeActive ? 'ON' : 'OFF'}):
1. box-alignment: Do the red X-Ray boxes line up accurately with their target phrases inside the phone screen?
2. verdict-readability: Is the verdict + risk score readable in under 2 seconds?
3. elder-mode: Is Elder Mode (if visible) or the parent explanation truly large, calm, and simple?
4. contrast: Are all text, labels, and badges high-contrast and effortless to read on the dark console?
5. clutter: Is there overlapping text, truncated copy, or crowded layout?

Return up to 5 concrete issues (most severe first), each with a tight box_2d [ymin, xmin, ymax, xmax] on the screenshot and a specific CSS/layout fix.`;

      const response = await callGeminiWithRetry(ai, {
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            { inlineData: { mimeType: 'image/png', data: cleanBase64 } },
            { text: prompt },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: CRITIQUE_SCHEMA,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json({ critique: parsed });
    } catch (err: unknown) {
      const { status, message } = formatGeminiError(err);
      console.error('[/api/critique] error:', message);
      return res.status(status).json({ error: message });
    }
  });

  app.post('/api/gym/generate', async (req, res) => {
    try {
      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({
          error:
            'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to generate Scam Gym challenges.',
        });
      }

      const themes = [
        'fake Singapore job task scam paying commissions via USDT',
        'fake SingPost / parcel customs fee phishing SMS',
        'fake Mas / Police impersonation calling about frozen account',
        'WhatsApp compromised friend asking for urgent PayNow loan',
        'Telegram fake stock / gold options mentor group',
        'fake Shopee / Lazada lucky draw refund requiring bank login',
      ];
      const pick =
        typeof req.body?.theme === 'string' && req.body.theme.trim()
          ? req.body.theme.trim()
          : themes[Math.floor(Math.random() * themes.length)];

      const GYM_SCHEMA = {
        type: Type.OBJECT,
        required: [
          'platform',
          'contactName',
          'contactSubtitle',
          'avatarInitials',
          'avatarAccent',
          'scamType',
          'messages',
          'hiddenFlags',
        ],
        properties: {
          platform: { type: Type.STRING, enum: ['Telegram', 'SMS', 'WhatsApp'] },
          contactName: { type: Type.STRING },
          contactSubtitle: { type: Type.STRING },
          avatarInitials: { type: Type.STRING },
          avatarAccent: { type: Type.STRING },
          scamType: { type: Type.STRING },
          messages: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              required: ['text', 'time'],
              properties: {
                text: { type: Type.STRING },
                time: { type: Type.STRING },
              },
            },
          },
          hiddenFlags: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              required: ['id', 'tactic', 'label', 'explanation', 'quote'],
              properties: {
                id: { type: Type.INTEGER },
                tactic: {
                  type: Type.STRING,
                  enum: [
                    'urgency',
                    'authority',
                    'too-good returns',
                    'secrecy',
                    'isolation',
                    'payment redirection',
                    'link spoofing',
                    'emotional hook',
                  ],
                },
                label: { type: Type.STRING },
                explanation: { type: Type.STRING },
                quote: {
                  type: Type.STRING,
                  description:
                    'Exact verbatim substring appearing inside one of the messages so it can be boxed accurately.',
                },
              },
            },
          },
        },
      };

      const prompt = `Generate a brand-new, realistic fictional Singapore scam chat for Scam Gym training on this theme: "${pick}".
Requirements:
- All names, phone numbers (+65 8000/9000 XXXX), links (.xyz/.top lookalikes), and wallet addresses MUST be fictional.
- Provide 2 to 3 short, crisp chat messages that fit inside a single phone screen.
- Provide 3 to 4 hiddenFlags. CRITICAL: Each hiddenFlag.quote MUST be an EXACT verbatim character-for-character substring of one of the message texts, and the quotes must NOT overlap each other.
- Keep avatarAccent as a valid hex color like #6366F1 or #DC2626 and avatarInitials as 1-2 uppercase letters.`;

      const response = await callGeminiWithRetry(ai, {
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: GYM_SCHEMA,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json({ scenario: parsed });
    } catch (err: unknown) {
      const { status, message } = formatGeminiError(err);
      console.error('[/api/gym/generate] error:', message);
      return res.status(status).json({ error: message });
    }
  });

  app.post('/api/wallet-xray', async (req, res) => {
    try {
      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({
          error:
            'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to run Wallet X-Ray.',
        });
      }
      const { text, localDecode } = req.body ?? {};
      if (!text || typeof text !== 'string' || !text.trim()) {
        return res.status(400).json({ error: 'Wallet request text is required.' });
      }

      const WALLET_SCHEMA = {
        type: Type.OBJECT,
        required: [
          'verdict',
          'risk',
          'actionType',
          'whatSigningAllows',
          'worstCaseOutcome',
          'safeSteps',
          'parentSummary',
        ],
        properties: {
          verdict: {
            type: Type.STRING,
            enum: ['Likely scam', 'Suspicious', 'Looks OK'],
          },
          risk: { type: Type.INTEGER },
          actionType: { type: Type.STRING },
          whatSigningAllows: { type: Type.STRING },
          worstCaseOutcome: { type: Type.STRING },
          safeSteps: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          parentSummary: {
            type: Type.OBJECT,
            required: ['en', 'zh', 'ms', 'ta'],
            properties: {
              en: { type: Type.STRING },
              zh: { type: Type.STRING },
              ms: { type: Type.STRING },
              ta: { type: Type.STRING },
            },
          },
        },
      };

      const prompt = `Explain what signing or confirming this crypto payment / token-approval request actually allows in plain English for a non-expert user.

Local deterministic decoder output:
${JSON.stringify(localDecode ?? {}, null, 2)}

Raw pasted wallet request:
"""
${text.trim()}
"""

Rules:
- Never output "Looks OK" if there is an unlimited approval (MaxUint256 / setApprovalForAll), blind eth_sign, Permit/Permit2 allowance, chain mismatch, or unknown spender.
- Be concrete about token/NFT draining risks vs normal one-time transfers.
- Never suggest clicking links or proceeding with unverified dApps.`;

      const response = await callGeminiWithRetry(ai, {
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: WALLET_SCHEMA,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json({ explanation: parsed });
    } catch (err: unknown) {
      const { status, message } = formatGeminiError(err);
      console.error('[/api/wallet-xray] error:', message);
      return res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Scam X-Ray listening on http://localhost:${PORT}`);
  });
}

createServer();
