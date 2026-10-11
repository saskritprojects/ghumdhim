import { chat as mockChat } from './mockAssistant.js';
import {
  chat as geminiChat,
  isGeminiConfigured,
} from './geminiAssistant.js';

/**
 * Prefer Gemini when GEMINI_API_KEY is set; otherwise fall back to the
 * offline rule-based assistant so the UI still works without a key.
 */
export function getAssistant() {
  if (isGeminiConfigured()) {
    return {
      chat: async (args) => {
        try {
          return await geminiChat(args);
        } catch (error) {
          console.warn('Gemini chat fallback:', error.message);
          const fallback = await mockChat(args);
          return {
            ...fallback,
            provider: 'mock',
            fallback: true,
          };
        }
      },
      name: 'gemini',
    };
  }
  return {
    chat: mockChat,
    name: 'mock',
  };
}

export async function chat(args) {
  return getAssistant().chat(args);
}
