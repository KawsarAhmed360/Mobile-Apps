import type { Express, Request, RequestHandler } from 'express';
import { z } from 'zod';
import type { AiShoppingAnswer, AiSummary } from '../shared/shop-ai.js';
import type { Product } from '../shared/types.js';
import type { SyncDatabase } from './database.js';
import { createGemini, GeminiError } from './gemini.js';
import { asksForFruitStock, asksForNutrition, fruitNutrition } from './fruit-nutrition.js';

type SignedInRequest = Request & { user?: { id: number } };
type PublicProduct = Pick<Product, 'id' | 'name' | 'category' | 'unit' | 'price' | 'description' | 'inStock'>;
type Context = {
  db: SyncDatabase;
  auth: RequestHandler;
  staff: RequestHandler;
  ownerOnly: RequestHandler;
  getProduct: (id: number) => Product;
  getSummary: () => AiSummary['figures'] & { yesterdaySales: number; needsRestock: boolean };
};

const language = z.enum(['bn', 'en']).default('bn');
const id = z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const replyTopics = ['availability', 'price', 'details', 'feedback', 'other'] as const;
const banglaDigits = '০১২৩৪৫৬৭৮৯';
const latinNumbers = (text: string) => text.replace(/[০-৯]/g, digit => String(banglaDigits.indexOf(digit)));

function budgetInQuestion(question: string) {
  const amount = '(\\d[\\d,]*(?:\\.\\d{1,2})?)';
  const text = latinNumbers(question);
  const match = text.match(new RegExp(`(?:under|within|up to|budget of|below|at most|max)\\s*(?:৳|tk\\.?|bdt)?\\s*${amount}`, 'i'))
    ?? text.match(new RegExp(`(?:৳\\s*)?${amount}\\s*(?:টাকা(?:র)?|৳|tk\\.?|bdt)\\s*(?:মধ্যে|কম|পর্যন্ত|বাজেট)`, 'i'));
  const value = Number(match?.[1]?.replaceAll(',', ''));
  return Number.isFinite(value) ? Math.round(value * 100) : undefined;
}

function inferTopic(comment: string): typeof replyTopics[number] {
  if (/\b(stock|available|availability|sold out)\b|স্টক|পাওয়া|পাওয়া|পাব|মজুত|আছে/iu.test(comment)) return 'availability';
  if (/\b(price|cost|how much)\b|দাম|মূল্য|কত টাকা/iu.test(comment)) return 'price';
  if (/\b(size|weight|flavou?r|ingredients|details|pack)\b|সাইজ|ওজন|উপাদান|প্যাকেট/iu.test(comment)) return 'details';
  if (/\b(thanks|good|great|bad|excellent|poor)\b|ভালো|খারাপ|ধন্যবাদ/iu.test(comment)) return 'feedback';
  return 'other';
}

function publicText(text: string) {
  // Remove common contact details from text intentionally submitted as public product facts or shopping questions.
  return text.replace(/[^\s@]+@[^\s@]+\.[^\s@]+|(?:https?:\/\/|www\.)[^\s]+|(?:\+?[\d০-৯][\d০-৯ .()-]{7,}[\d০-৯])/giu, '[removed]');
}

function productFacts(product: PublicProduct) {
  return {
    name: publicText(product.name), category: publicText(product.category), unit: publicText(product.unit),
    priceBDT: product.price / 100, inStock: product.inStock, description: publicText(product.description.slice(0, 600)),
  };
}

export function mountShopAi(app: Express, { db, auth, staff, ownerOnly, getProduct, getSummary }: Context) {
  const gemini = createGemini();
  app.get('/api/ai/status', (_req, res) => res.json({ enabled: gemini.enabled }));

  app.post('/api/ai/description', auth, staff, async (req: SignedInRequest, res) => {
    const input = z.object({ language, name: z.string().trim().min(2).max(120), category: z.string().trim().max(60),
      unit: z.string().trim().max(30), facts: z.string().trim().max(700) }).strict().parse(req.body);
    const draft = await gemini.generate(req.user!.id, input.language,
      'Write a customer-facing product description in one short paragraph. Do not invent a brand, weight, ingredients, health benefits, origin, quality claims, price or availability. Use a neutral description if only a name and category are supplied.',
      { name: publicText(input.name), category: publicText(input.category), unit: publicText(input.unit), facts: publicText(input.facts) });
    res.json({ text: draft.text });
  });

  app.post('/api/ai/summary', auth, staff, async (req: SignedInRequest, res) => {
    const input = z.object({ language }).strict().parse(req.body);
    const { yesterdaySales, needsRestock, ...figures } = getSummary();
    const draft = await gemini.generate(req.user!.id, input.language,
      'Write a concise daily business summary and one practical next step. Discuss only these anonymous trends. Do not add numbers, names, amounts, a specific date, causes, forecasts, or product rankings. The app displays actual figures separately.',
      {
        salesRecorded: figures.topProduct !== null,
        salesVersusYesterday: figures.sales > yesterdaySales ? 'higher' : figures.sales < yesterdaySales ? 'lower' : 'same',
        expensesRecorded: figures.expenses > 0,
        netResult: figures.netProfit > 0 ? 'profit' : figures.netProfit < 0 ? 'loss' : 'break-even',
        outstandingBalances: figures.dues > 0,
        needsRestock,
      });
    res.json({ text: draft.text, figures } satisfies AiSummary);
  });

  app.post('/api/ai/promotion', auth, ownerOnly, async (req: SignedInRequest, res) => {
    const input = z.object({ language, productId: id, channel: z.enum(['facebook', 'whatsapp']) }).strict().parse(req.body);
    const product = getProduct(input.productId);
    const draft = await gemini.generate(req.user!.id, input.language,
      'Draft one short promotional caption for the requested channel. Mention the supplied BDT price per unit. Use only confirmed facts. Never invent a discount, limited-time offer, delivery, guarantee, or stock status. For out-of-stock products, suggest checking back rather than buying now.',
      { channel: input.channel, product: productFacts(product) });
    res.json({ text: draft.text });
  });

  app.post('/api/ai/reply', auth, staff, async (req: SignedInRequest, res) => {
    const input = z.object({ language, productId: id, commentId: id, topic: z.enum(replyTopics).optional() }).strict().parse(req.body);
    const product = getProduct(input.productId);
    const comment = db.prepare('SELECT body FROM product_comments WHERE id=? AND product_id=?').get(input.commentId, product.id);
    if (!comment) throw new GeminiError(404, 'This comment is no longer available.');
    const draft = await gemini.generate(req.user!.id, input.language,
      'Write one or two polite sentences as the shop, answering the supplied topic from the product facts. For general feedback thank the customer. For other or unknown details, ask them to clarify. Do not guess what the customer wrote or mention that this is a draft.',
      { topic: input.topic ?? inferTopic(String(comment.body)), product: productFacts(product) });
    res.json({ text: draft.text });
  });

  app.post('/api/ai/shopping', auth, async (req: SignedInRequest, res) => {
    const input = z.object({ language, question: z.string().trim().min(3).max(350),
      budget: z.number().int().min(0).max(100_000_000).optional() }).strict().parse(req.body);
    const budget = input.budget ?? budgetInQuestion(input.question);
    const nutritionRequested = asksForNutrition(input.question);
    const listFruitStock = nutritionRequested && asksForFruitStock(input.question);
    const rows = db.prepare(`SELECT id,name,category,unit,price,description FROM products
      WHERE archived_at IS NULL AND stock>0 AND price<=? ORDER BY category COLLATE NOCASE,name COLLATE NOCASE,id`)
      .all(budget ?? Number.MAX_SAFE_INTEGER) as unknown as Omit<PublicProduct, 'inStock'>[];
    const queryWords = new Set(publicText(input.question).toLowerCase().match(/[\p{L}\p{M}]{2,}/gu) ?? []);
    const choices = rows.map(row => ({
      row,
      nutrition: nutritionRequested ? fruitNutrition(row.name, row.category, input.language) : undefined,
      matches: `${row.name} ${row.category}`.toLowerCase().split(/\s+/).filter(word => queryWords.has(word)).length,
    })).filter(choice => !listFruitStock || choice.nutrition !== undefined);
    const candidates = [...choices].sort((a, b) => b.matches - a.matches || Number(Boolean(b.nutrition)) - Number(Boolean(a.nutrition))).slice(0, 70);
    const nutritionInstructions = nutritionRequested
      ? ' Answer the nutrition part explicitly. Make nutrient claims only from each product’s verifiedNutrition list, which applies to raw fruit in general. Explain the relevant differences briefly. Do not invent nutrient amounts, rankings or health effects. If verified data is missing for an item, say so.'
      : '';
    const stockInstructions = listFruitStock
      ? ' This is a fruit availability and nutrition question. The app shows all matching in-stock fruits in cards, even when there are more than four. Give a short overview with nutrient examples and leave the complete list to the cards.'
      : '';
    const draft = await gemini.generate(req.user!.id, input.language,
      'Answer the customer’s shopping question using the listed in-stock items. Select at most four relevant product IDs. If there is a total budget and suggesting a bundle, keep the combined price within it. State when the supplied list has no suitable product. Refuse unrelated questions politely. Product cards show actual names and prices, so avoid repeating prices or promising an offer. Never invent products or make medical or dietary safety guarantees.' + nutritionInstructions + stockInstructions,
      { question: publicText(input.question), ...(budget === undefined ? {} : { maximumBudgetBDT: budget / 100 }),
        limitedSelection: choices.length > candidates.length,
        products: candidates.map(({ row, nutrition }) => ({ id: row.id,
          ...productFacts({ ...row, description: row.description.slice(0, 180), inStock: true }),
          ...(nutritionRequested && { verifiedNutrition: nutrition?.nutrients ?? [] }),
        })),
      }, true).catch(error => {
        if (listFruitStock && error instanceof GeminiError && [429, 502, 503].includes(error.status)) return null;
        throw error;
      });
    const allowed = new Set(candidates.map(({ row }) => row.id));
    const currentProduct = db.prepare('SELECT id FROM products WHERE id=? AND stock>0 AND archived_at IS NULL AND price<=?');
    const selectedIds = listFruitStock ? choices.map(({ row }) => row.id) : [...new Set(draft?.productIds)].filter(id => allowed.has(id));
    const products = selectedIds.flatMap(id => {
      if (!currentProduct.get(id, budget ?? Number.MAX_SAFE_INTEGER)) return [];
      const product = getProduct(id);
      const nutrition = nutritionRequested ? fruitNutrition(product.name, product.category, input.language) : undefined;
      if (listFruitStock && nutrition === undefined) return [];
      return [{ ...product, ...(nutrition !== undefined && { nutrition }) }];
    });
    const fallbackText = input.language === 'bn'
      ? 'Gemini এখন উত্তর দিতে পারছে না। মজুতে থাকা ফল ও যাচাই করা পুষ্টিতথ্য নিচে দেখানো হয়েছে।'
      : 'Gemini is temporarily unavailable. These results use the shop’s stock and verified nutrition references.';
    const noFruitText = input.language === 'bn' ? 'এই শর্তে মজুতে কোনো ফল পাওয়া যায়নি।' : 'No in-stock fruit matches this request.';
    res.json({
      text: draft?.text ?? (products.length ? fallbackText : noFruitText),
      products, language: input.language, generatedByGemini: draft !== null,
    } satisfies AiShoppingAnswer);
  });
}
