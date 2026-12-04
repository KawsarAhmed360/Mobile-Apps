import type { Product } from './types.js';

export type AiLanguage = 'bn' | 'en';

export interface AiDraft {
  text: string;
  generatedByGemini?: boolean;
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
