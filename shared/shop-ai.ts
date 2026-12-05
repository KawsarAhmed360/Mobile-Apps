import type { Product } from './types.js';

export type AiLanguage = 'bn' | 'en';

export function publicAiText(text: string) {
  return text.replace(/[^\s@]+@[^\s@]+\.[^\s@]+|(?:https?:\/\/|www\.)[^\s]+|(?:\+?[\d০-৯][\d০-৯ .()-]{7,}[\d০-৯])/giu, '[removed]');
}

export interface AiDraft {
  text: string;
  generatedByGemini?: boolean;
  sources?: { title: string; url: string }[];
}

export interface AiSummary extends AiDraft {
  figures: { date: string; sales: number; expenses: number; netProfit: number; dues: number; topProduct: string | null };
}

export interface FruitNutrition {
  nutrients: string[];
  source: 'bangladesh' | 'fda';
}

export interface AiShoppingAnswer extends AiDraft {
  products: (Product & { nutrition?: FruitNutrition | null })[];
  language?: AiLanguage;
}
