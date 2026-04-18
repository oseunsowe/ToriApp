/**
 * Pidgin Nigerian Creole utilities
 *
 * Provides:
 * - Greeting phrases keyed by time of day
 * - Common Pidgin ↔ English phrase map
 * - Smart-reply suggestion localization
 */

// ─── Time-of-day greetings ────────────────────────────────────────────────────

export type AppLanguage = 'en' | 'pcm' | 'ha' | 'yo' | 'ig';

const GREETINGS: Record<AppLanguage, { morning: string; afternoon: string; evening: string; night: string }> = {
  en: {
    morning: 'Good morning',
    afternoon: 'Good afternoon',
    evening: 'Good evening',
    night: 'Good night',
  },
  pcm: {
    morning: 'E don dey bright 🌅',
    afternoon: 'How afternoon dey treat you?',
    evening: 'Evening oh! 🌇',
    night: 'Night night! 🌙',
  },
  ha: {
    morning: 'Ina kwana',
    afternoon: 'Ina wuni',
    evening: 'Ina yini',
    night: 'Sai gobe',
  },
  yo: {
    morning: 'Ẹ káàárọ̀',
    afternoon: 'Ẹ káàsán',
    evening: 'Ẹ kúùrọlẹ́',
    night: 'Ó dáàrọ̀',
  },
  ig: {
    morning: 'Ụtụtụ ọma',
    afternoon: 'Ehihie ọma',
    evening: 'Anyasị ọma',
    night: 'Ka ọ bụrụ ụtụtụ',
  },
};

export function getGreeting(lang: AppLanguage = 'pcm'): string {
  const hour = new Date().getHours();
  const phrases = GREETINGS[lang] ?? GREETINGS.pcm;

  if (hour >= 5 && hour < 12) return phrases.morning;
  if (hour >= 12 && hour < 17) return phrases.afternoon;
  if (hour >= 17 && hour < 21) return phrases.evening;
  return phrases.night;
}

// ─── Pidgin phrase dictionary ─────────────────────────────────────────────────

export const PIDGIN_PHRASES: Record<string, string> = {
  'How are you?': 'How you dey?',
  'I am fine': 'I dey fine',
  'Thank you': 'E don do / Thank you die',
  'You are welcome': 'Oya now',
  'Where are you?': 'Where you dey?',
  'I am coming': 'I dey come',
  'Wait a moment': 'Hold on small',
  'I do not understand': 'I no sabi wetin you talk',
  'Let us go': 'Make we go',
  'No problem': 'No wahala',
  'Too much': 'E don do!',
  'Really?': 'Na wa oh!',
  'It is okay': 'E don okay',
  'Send me money': 'Send me money abeg',
  'I will pay you back': 'I go pay you back',
};

/** Translate a short English phrase to Pidgin (best-effort) */
export function toPidgin(english: string): string {
  return PIDGIN_PHRASES[english] ?? english;
}

// ─── Smart reply suggestions ──────────────────────────────────────────────────

interface SmartReplySuggestion {
  label: string;
  text: string;
  type: 'text' | 'payment';
}

/**
 * Returns context-aware reply chips based on the last incoming message.
 * Called by SmartReplyChips component.
 */
export function getSmartReplies(
  lastMessage: string,
  lang: AppLanguage = 'pcm'
): SmartReplySuggestion[] {
  const lower = lastMessage.toLowerCase();

  const isMoneyMention =
    lower.includes('₦') ||
    lower.includes('naira') ||
    lower.includes('money') ||
    lower.includes('send') ||
    lower.includes('pay') ||
    lower.includes('owe');

  const isQuestion =
    lastMessage.trim().endsWith('?') ||
    lower.startsWith('how') ||
    lower.startsWith('when') ||
    lower.startsWith('where');

  const isGreeting =
    lower.includes('hello') ||
    lower.includes('hi ') ||
    lower.includes('hey') ||
    lower.includes('good morning') ||
    lower.includes('how you dey');

  const replies: SmartReplySuggestion[] = [];

  if (lang === 'pcm') {
    if (isGreeting) {
      replies.push(
        { label: 'I dey fine 👋', text: 'I dey fine! How you dey?', type: 'text' },
        { label: 'Ah, e don do!', text: 'Ah, e don do! E don tey!', type: 'text' }
      );
    } else if (isQuestion) {
      replies.push(
        { label: 'No wahala', text: 'No wahala at all!', type: 'text' },
        { label: 'I go check', text: 'Make I check first, I go tell you', type: 'text' }
      );
    } else {
      replies.push(
        { label: 'Alright o!', text: 'Alright, I see you! 👋', type: 'text' },
        { label: 'No problem', text: 'No problem at all 😊', type: 'text' }
      );
    }
  } else {
    if (isGreeting) {
      replies.push(
        { label: 'Hi! 👋', text: 'Hi! How are you?', type: 'text' },
        { label: 'Hey there!', text: 'Hey! Good to hear from you!', type: 'text' }
      );
    } else if (isQuestion) {
      replies.push(
        { label: 'Sure thing', text: 'Sure, no problem!', type: 'text' },
        { label: "Let me check", text: "Let me check and get back to you.", type: 'text' }
      );
    } else {
      replies.push(
        { label: 'Alright, see you! 👋', text: 'Alright, see you later!', type: 'text' },
        { label: 'No problem 😊', text: 'No problem at all!', type: 'text' }
      );
    }
  }

  // Always offer payment if money was mentioned
  if (isMoneyMention) {
    replies.push({ label: '₦ Send money', text: '', type: 'payment' });
  }

  return replies.slice(0, 3); // Max 3 chips
}
