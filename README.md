# Scam X-Ray

A scam detector you give to your parents — drop in a suspicious message or screenshot and see every manipulation tactic boxed directly on the image.

## Demo video

[Watch the Scam X-Ray demo video](https://youtu.be/-UsZg4ql47Q)

## How it works

1. **Local hard-evidence checks**: Deterministic rules run directly on your device to inspect links (lookalike domains, punycode, shorteners, raw IP URLs) and detect crypto wallet addresses (BTC, EVM `0x`, TRON) with chain-mismatch warnings (such as asking for USDT TRC20 while giving an `0x` address).
2. **Gemini vision & text analysis**: Gemini reads the screenshot or message alongside those local findings, returns a verdict and risk score, identifies the kill-chain stage and likely next scammer message, and draws numbered boxes around the exact manipulation phrases.

## Features

- **X-Ray Samples, Upload & Paste**: Explore built-in Singapore-context scam chats, upload or paste screenshots (`Ctrl+V`), or paste raw text.
- **Critique**: Captures the full console and asks Gemini Vision to audit box alignment, 2-second verdict readability, Elder Mode simplicity, contrast, and clutter.
- **Scam Gym**: Practice spotting red flags on freshly generated scam phone chats, then reveal the hidden boxes and score your taps.
- **Wallet X-Ray**: Paste a crypto payment or token-approval request to decode address type, chain, amount, and unlimited-approval risks locally, with a plain-English explanation from Gemini.
- **Elder Mode**: Large-print, calm one-sentence verdict view with safe steps and browser **Read Aloud** speech synthesis.
- **Multi-language parent explanations**: Switch **"Explain to my parent"** across English, 中文, Melayu, and தமிழ்.

## Run locally

```bash
npm install
```

Create `.env.local` in the project root and set your Gemini API key:

```env
GEMINI_API_KEY="your_gemini_api_key_here"
```

Start the development server:

```bash
npm run dev
```

## Tech stack

- React
- TypeScript
- Tailwind CSS
- `@google/genai` (Gemini API)

---

Built in Google AI Studio for the Gemini Prompt Maxxing challenge.
