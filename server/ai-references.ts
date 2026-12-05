import { asksForNutrition } from './fruit-nutrition.js';

const fruitTable = {
  title: 'FDA: Nutrition information for raw fruits',
  url: 'https://www.fda.gov/food/nutrition-food-labeling-and-critical-foods/raw-fruits-poster-text-version-accessible-version',
  match: /\b(potassium|dietary\s*fiber|vitamin\s*c)\b/i,
};
const coldStorage = {
  title: 'FoodSafety.gov: Cold food storage chart',
  url: 'https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts',
  match: /refrigerator|freezer/i,
};
const maxPageBytes = 400_000;
type Reference = { title: string; url: string; data: string };
const cache = new Map<string, { expires: number; result: Promise<Reference | null> }>();

function tableText(html: string) {
  return Array.from(html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi), ([, row]) =>
    Array.from(row.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi), ([, cell]) =>
      cell.replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&deg;|&#176;/g, '°')
        .replace(/&amp;/g, '&').replace(/&ndash;|&#8211;/g, '–').replace(/\s+/g, ' ').trim(),
    ).join(' | '),
  ).filter(Boolean).join('\n');
}

async function readReference({ title, url, match }: typeof fruitTable): Promise<Reference | null> {
  try {
    // Fixed public URLs only. No query, comment, credentials, or shop record is sent to these sites.
    const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(4500) });
    if (!response.ok || !response.body || !response.headers.get('content-type')?.includes('text/html')) return null;
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let bytes = 0;
    let html = '';
    try {
      for (let part = await reader.read(); !part.done; part = await reader.read()) {
        bytes += part.value.byteLength;
        if (bytes > maxPageBytes) return null;
        html += decoder.decode(part.value, { stream: true });
      }
    } finally { await reader.cancel().catch(() => {}); }
    const tables = html.match(/<table\b[^>]*>[\s\S]*?<\/table>/gi) ?? [];
    const data = tables.map(tableText).find(table => match.test(table));
    return data ? { title, url, data: data.split('\n').slice(0, 80).join('\n').slice(0, 8500) } : null;
  } catch { return null; }
}

export async function productReferences(question: string, hasRawFruit: boolean, hasFood: boolean) {
  const isStorage = /\b(refrigerat\w*|fridge|freez\w*|storage|shelf life|how long (?:can|does|will)|store it)\b|ফ্রিজ|সংরক্ষণ|কতদিন|কত দিন/iu.test(question);
  const needed = [hasRawFruit && asksForNutrition(question) ? fruitTable : null, hasFood && isStorage ? coldStorage : null];
  const results = await Promise.all(needed.flatMap(source => {
    if (!source) return [];
    const saved = cache.get(source.url);
    if (saved && saved.expires > Date.now()) return [saved.result];
    const result = readReference(source).then(value => {
      if (!value) cache.delete(source.url);
      return value;
    });
    cache.set(source.url, { result, expires: Date.now() + 60 * 60_000 });
    return [result];
  }));
  return results.filter((result): result is Reference => result !== null);
}
