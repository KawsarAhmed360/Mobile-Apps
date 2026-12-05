import type { AiLanguage, FruitNutrition } from '../shared/shop-ai.js';

const nutrients = {
  fibre: { en: 'Dietary fibre', bn: 'খাদ্য আঁশ' },
  vitaminA: { en: 'Vitamin A', bn: 'ভিটামিন এ' },
  vitaminC: { en: 'Vitamin C', bn: 'ভিটামিন সি' },
  potassium: { en: 'Potassium', bn: 'পটাশিয়াম' },
  folate: { en: 'Folate (B9)', bn: 'ফোলেট (ভিটামিন বি৯)' },
  magnesium: { en: 'Magnesium', bn: 'ম্যাগনেশিয়াম' },
  thiamin: { en: 'Thiamin (B1)', bn: 'থায়ামিন (ভিটামিন বি১)' },
};

// General nutrient presence in raw fruit, with source attribution. Varieties vary.
const references: { match: RegExp; keys: (keyof typeof nutrients)[]; source: FruitNutrition['source'] }[] = [
  { match: /\bpapayas?\b|পেঁপে|পেপে/iu, keys: ['vitaminC', 'folate', 'fibre', 'vitaminA'], source: 'bangladesh' },
  { match: /\bpineapples?\b|আনারস/iu, keys: ['vitaminC', 'fibre', 'thiamin'], source: 'bangladesh' },
  { match: /\bapples?\b|আপেল/iu, keys: ['fibre', 'potassium', 'vitaminC'], source: 'fda' },
  { match: /\bbananas?\b|কলা/iu, keys: ['potassium', 'fibre', 'vitaminC'], source: 'fda' },
  { match: /\bwater\s?melons?\b|তরমুজ/iu, keys: ['vitaminC', 'vitaminA', 'potassium'], source: 'bangladesh' },
  { match: /\bmango(?:es|s)?\b|(?<![\p{L}\p{M}])আম(?![\p{L}\p{M}])/iu, keys: ['vitaminC', 'vitaminA', 'folate'], source: 'bangladesh' },
  { match: /\bguavas?\b|পেয়ারা|পেয়ারা/iu, keys: ['vitaminC', 'fibre', 'folate'], source: 'bangladesh' },
  { match: /\boranges?\b|কমলা|মাল্টা/iu, keys: ['vitaminC', 'fibre', 'folate'], source: 'bangladesh' },
  { match: /\bgrapes?\b|আঙুর|আঙ্গুর/iu, keys: ['potassium', 'vitaminC', 'fibre'], source: 'fda' },
  { match: /\b(?:lychees?|litchis?)\b|লিচু/iu, keys: ['vitaminC', 'fibre', 'potassium'], source: 'bangladesh' },
  { match: /\bjack\s?fruits?\b|কাঁঠাল/iu, keys: ['potassium', 'magnesium', 'fibre'], source: 'bangladesh' },
  { match: /\bpomegranates?\b|ডালিম|বেদানা/iu, keys: ['vitaminC', 'folate', 'fibre'], source: 'bangladesh' },
  { match: /\bstrawberr(?:y|ies)\b|স্ট্রবেরি/iu, keys: ['vitaminC', 'fibre', 'potassium'], source: 'fda' },
];

const fruitCategory = /^(?:(?:fresh\s+)?fruits?|ফল|ফলমূল|তাজা ফল)$/iu;
const produceCategory = /^(?:fruit and vegetables|fruits?\s*(?:&|and)\s*vegetables|(?:fresh\s+)?produce|groceries|ফল ও সবজি)$/iu;
const prepared = /\b(juice|jam|jelly|nectar|dried|chips|candy|cake|drink|canned|powder|frozen|yogurt|unripe|plantain|salad|mix)\b|জুস|জ্যাম|জেলি|শুকনো|চিপস|কেক|গুঁড়া|কাঁচা\s*পেঁপে/iu;
const otherApple = /\b(?:custard|wood|java|rose) apples?\b/iu;

/** undefined is outside the raw fruit scope; null is a fruit without a verified reference. */
export function fruitNutrition(name: string, category: string, language: AiLanguage): FruitNutrition | null | undefined {
  const fruit = fruitCategory.test(category.trim());
  if ((!fruit && !produceCategory.test(category.trim())) || prepared.test(name)) return undefined;
  const reference = otherApple.test(name) ? undefined : references.find(entry => entry.match.test(name.normalize('NFC')));
  if (reference) {
    return { nutrients: reference.keys.map(key => nutrients[key][language]), source: reference.source };
  }
  return fruit ? null : undefined;
}

export function asksForNutrition(question: string) {
  return /\b(nutri\w*|vitamins?|minerals?|fib(?:re|er)|potassium|folate|calories|calorie|carbs?|carbohydrates?|protein|sugars?|fat|pusti|pushti|posti)\b|পুষ্টি|পুস্টি|ভিটামিন|আঁশ|ফাইবার|খনিজ|পটাশ|ক্যালোরি|ক্যালরি|প্রোটিন|শর্করা|চিনি/iu.test(question);
}

export function asksForFruitStock(question: string) {
  return /\b(fruits?|fol|phol)\b|ফল/iu.test(question)
    && /\b(available|in stock|do you have|list|ache|achhe|ase)\b|আছে|মজুত|পাওয়া|পাওয়া|পাব|তালিকা/iu.test(question);
}
