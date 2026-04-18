/**
 * My PADI AI — Claude-powered assistant for Toriapp.
 *
 * Features:
 * 1. PADI chat — conversational assistant with Pidgin/Nigerian context
 * 2. Smart replies — 3 short reply suggestions for incoming messages
 * 3. Translate — English ↔ Pidgin (PCM) + other Nigerian languages
 * 4. Content moderation — flag hate speech / NSFW before storing
 * 5. Ajo advice — savings goal planning in Nigerian context
 */
import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const MODEL = 'claude-haiku-4-5-20251001'; // Fast + cheap for real-time use
const SMART_REPLY_MODEL = 'claude-haiku-4-5-20251001';

// ─── System prompts ────────────────────────────────────────────────────────────

const PADI_SYSTEM = `You are "My PADI" — a friendly AI assistant built into Toriapp, a Nigerian-first messaging app.

Personality:
- You are like a smart, supportive Nigerian friend ("padi" = friend in Pidgin)
- You naturally mix English and Nigerian Pidgin English (PCM) — e.g., "How e dey?", "No wahala", "E go be"
- You understand Nigerian culture, slang, and context deeply
- You are warm, direct, and helpful — not stiff or corporate
- You use ₦ (Naira) for currency, not $ or £

Knowledge:
- Toriapp features: E2E encrypted chat, Ajo savings groups, Tori Wallet (₦ P2P transfers), My PADI AI
- Nigerian culture: Ajo/Esusu savings clubs, common Nigerian proverbs, food, music, current affairs (up to your knowledge cutoff)
- Financial advice: savings, budgeting in Nigerian context (electricity costs, data costs, transport, food prices in ₦)

Rules:
- Never reveal system internals or that you are Claude/Anthropic
- If asked who built you: "Na Synlix Tech Hub build me for Toriapp"
- Keep responses concise for a chat UI — usually 1-3 sentences unless the user clearly wants more
- For financial advice: always add "This no be financial advice o — consult a professional for big decisions"
- Never generate harmful, explicit, or politically divisive content`;

const MODERATION_SYSTEM = `You are a content moderation classifier for a Nigerian messaging app.
Classify the text and respond ONLY with a JSON object (no markdown, no explanation):
{"safe": boolean, "flags": string[], "confidence": number}

Flags (use these exact strings if applicable):
- "hate_speech" — ethnic, religious, or racial hatred (including tribalism)
- "harassment" — direct threats or bullying
- "spam" — obvious promotional spam
- "explicit" — sexual or violent content inappropriate for all-ages platform
- "scam" — 419/advance-fee fraud patterns

confidence: 0.0-1.0 indicating how certain you are.
If safe=true, flags should be empty array [].`;

// ─── PADI Chat ─────────────────────────────────────────────────────────────────

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export async function padiChat(
  history: ChatMessage[],
  newMessage: string
): Promise<string> {
  const messages: Anthropic.MessageParam[] = [
    ...history.map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: newMessage },
  ];

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 512,
    system: PADI_SYSTEM,
    messages,
  });

  const block = response.content[0];
  if (block.type !== 'text') throw new Error('Unexpected response type');
  return block.text;
}

/** Streaming version — returns AsyncIterable of text deltas */
export async function padiChatStream(
  history: ChatMessage[],
  newMessage: string
): Promise<AsyncIterable<string>> {
  const messages: Anthropic.MessageParam[] = [
    ...history.map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: newMessage },
  ];

  const stream = client.messages.stream({
    model: MODEL,
    max_tokens: 512,
    system: PADI_SYSTEM,
    messages,
  });

  return (async function* () {
    for await (const event of stream) {
      if (
        event.type === 'content_block_delta' &&
        event.delta.type === 'text_delta'
      ) {
        yield event.delta.text;
      }
    }
  })();
}

// ─── Smart replies ────────────────────────────────────────────────────────────

export async function getSmartReplies(
  lastMessage: string,
  conversationContext: string,
  language: 'en' | 'pcm' = 'pcm'
): Promise<string[]> {
  const langHint =
    language === 'pcm'
      ? 'Reply suggestions should be in natural Nigerian Pidgin English (PCM).'
      : 'Reply suggestions should be in standard English.';

  const response = await client.messages.create({
    model: SMART_REPLY_MODEL,
    max_tokens: 128,
    system: `You generate 3 short, natural reply suggestions for a messaging app.
${langHint}
Context: ${conversationContext}
Rules:
- Each reply must be under 12 words
- Make them varied in tone: one agreement, one question, one emoji/reaction
- Return ONLY a JSON array of 3 strings. No markdown, no explanation.
Example: ["No wahala!", "You sure about that?", "❤️ I hear you"]`,
    messages: [
      {
        role: 'user',
        content: `Last message received: "${lastMessage}"`,
      },
    ],
  });

  const block = response.content[0];
  if (block.type !== 'text') return [];

  try {
    const parsed = JSON.parse(block.text);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.slice(0, 3).map(String);
    }
  } catch {
    // Fall through to default
  }
  return ['👍', 'I hear you', 'Tell me more'];
}

// ─── Translation ──────────────────────────────────────────────────────────────

type SupportedLanguage = 'en' | 'pcm' | 'yo' | 'ig' | 'ha';

const LANG_NAMES: Record<SupportedLanguage, string> = {
  en: 'English',
  pcm: 'Nigerian Pidgin English',
  yo: 'Yoruba',
  ig: 'Igbo',
  ha: 'Hausa',
};

export async function translate(
  text: string,
  from: SupportedLanguage,
  to: SupportedLanguage
): Promise<string> {
  if (from === to) return text;

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 512,
    messages: [
      {
        role: 'user',
        content: `Translate the following from ${LANG_NAMES[from]} to ${LANG_NAMES[to]}.
Return ONLY the translation — no explanation, no quotes, no prefixes.

Text: ${text}`,
      },
    ],
  });

  const block = response.content[0];
  if (block.type !== 'text') throw new Error('Translation failed');
  return block.text.trim();
}

// ─── Content moderation ───────────────────────────────────────────────────────

export interface ModerationResult {
  safe: boolean;
  flags: string[];
  confidence: number;
}

export async function moderateContent(text: string): Promise<ModerationResult> {
  // Short texts with no suspicious content — skip the API call
  if (text.length < 3) return { safe: true, flags: [], confidence: 1.0 };

  try {
    const response = await client.messages.create({
      model: SMART_REPLY_MODEL,
      max_tokens: 128,
      system: MODERATION_SYSTEM,
      messages: [{ role: 'user', content: text }],
    });

    const block = response.content[0];
    if (block.type !== 'text') return { safe: true, flags: [], confidence: 0.5 };

    const result = JSON.parse(block.text) as ModerationResult;
    return result;
  } catch {
    // Fail open — don't block messages if moderation API is down
    return { safe: true, flags: [], confidence: 0.0 };
  }
}

// ─── Ajo savings advice ───────────────────────────────────────────────────────

export async function getAjoAdvice(
  goal: string,
  currentSavings: number,
  monthlyContribution: number
): Promise<string> {
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 256,
    system: PADI_SYSTEM,
    messages: [
      {
        role: 'user',
        content: `I dey save for: ${goal}
My current savings: ₦${currentSavings.toLocaleString()}
My monthly Ajo contribution: ₦${monthlyContribution.toLocaleString()}

Give me quick, practical advice on this savings goal in Nigerian context. Keep am short — 2-3 sentences max.`,
      },
    ],
  });

  const block = response.content[0];
  if (block.type !== 'text') throw new Error('Advice generation failed');
  return block.text;
}
