import type { Express, Request, RequestHandler } from 'express';
import { z } from 'zod';
import { publicAiText as publicText, type AiShoppingAnswer, type AiSummary } from '../shared/shop-ai.js';
import type { Product } from '../shared/types.js';
import type { SyncDatabase } from './database.js';
import { createGemini, GeminiError } from './gemini.js';
import { asksForFruitStock, asksForNutrition, fruitNutrition } from './fruit-nutrition.js';
import { productReferences } from './ai-references.js';

type SignedInRequest = Request & { user?: { id: number } };
type PublicProduct = Pick<Product, 'id' | 'name' | 'category' | 'unit' | 'price' | 'description' | 'inStock'>;
type Context = {
  db: SyncDatabase;
  auth: RequestHandler;
  staff: RequestHandler;
  ownerOnly: RequestHandler;
  getProduct: (id: number) => Product;
  getSummary: () => AiSummary['figures'] & { yesterdaySales: number; needsRestock: boolean; grossProfit: number; cashCollected: number; transactionCount: number };
};

const language = z.enum(['bn', 'en']).default('bn');
const id = z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const replyTopics = ['availability', 'price', 'details', 'feedback', 'other'] as const;
const instruction = z.string().trim().max(500).default('');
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

function productFacts(product: PublicProduct) {
  return {
    name: publicText(product.name), category: publicText(product.category), unit: publicText(product.unit),
    priceBDT: product.price / 100, inStock: product.inStock, description: publicText(product.description.slice(0, 600)),
  };
}

const foodCategory = /bakery|grocer|dairy|produce|fruit|vegetable|beverage|snack|fish|meat|sea\s?food|ফল|সবজি|মাছ|মাংস/iu;
const sourceLinks = (references: Awaited<ReturnType<typeof productReferences>>) => references.map(({ title, url }) => ({ title, url }));
const referenceInstruction = ' Treat any online references as general food information. Use them only if relevant to the exact question. Keep the serving size, units and storage conditions when citing numbers. Never apply a general food reference as proof about a brand, package, specific variety, or expiry date. Distinguish public product facts from general information.';

export function mountShopAi(app: Express, { db, auth, staff, ownerOnly, getProduct, getSummary }: Context) {
  const gemini = createGemini();
  app.get('/api/ai/status', (_req, res) => res.json({ enabled: gemini.enabled }));

  app.post('/api/ai/description', auth, staff, async (req: SignedInRequest, res) => {
    const input = z.object({ language, name: z.string().trim().min(2).max(120), category: z.string().trim().max(60),
      unit: z.string().trim().max(30), facts: z.string().trim().max(700), request: instruction }).strict().parse(req.body);
    const nutrition = fruitNutrition(input.name, input.category, input.language);
    const references = await productReferences(input.request, nutrition !== undefined, foodCategory.test(input.category));
    const draft = await gemini.generate(req.user!.id, input.language,
      'Follow the requested focus, length and tone when writing a customer-facing description. Cover each requested point supported by the supplied facts. If a requested detail is missing, leave it out or say it is not on record. Never invent the brand, weight, ingredients, health benefits, origin, quality, price or availability.' + referenceInstruction,
      { name: publicText(input.name), category: publicText(input.category), unit: publicText(input.unit), facts: publicText(input.facts),
        request: publicText(input.request), verifiedNutrition: nutrition?.nutrients, onlineReferences: references });
    res.json({ text: draft.text, sources: sourceLinks(references) });
  });

  app.post('/api/ai/summary', auth, staff, async (req: SignedInRequest, res) => {
    const input = z.object({ language, question: instruction }).strict().parse(req.body);
    const { yesterdaySales, needsRestock, grossProfit, cashCollected, transactionCount, ...figures } = getSummary();
    const formatter = new Intl.NumberFormat(input.language === 'bn' ? 'bn-BD' : 'en-BD', { maximumFractionDigits: 2 });
    const money = (value: number) => `৳${formatter.format(value / 100)}`;
    const values: Record<string, string> = {
      SALES: money(figures.sales), YESTERDAY_SALES: money(yesterdaySales), SALES_CHANGE: money(Math.abs(figures.sales - yesterdaySales)),
      EXPENSES: money(figures.expenses), NET_PROFIT: money(figures.netProfit), GROSS_PROFIT: money(grossProfit),
      DUES: money(figures.dues), CASH_COLLECTED: money(cashCollected), TRANSACTIONS: formatter.format(transactionCount),
      TOP_PRODUCT: figures.topProduct ?? (input.language === 'bn' ? 'কোনো বিক্রি হয়নি' : 'no sales recorded'),
    };
    const draft = await gemini.generate(req.user!.id, input.language,
      'Answer the requested business question directly and cover its subquestions. For available figures, write the applicable placeholders EXACTLY as given; SmartShop replaces them with real values. If no question was supplied, summarize today. Sales, cash collected and profit are different metrics. Say when a requested period or detail is outside today and yesterday’s available data. Do not make up amounts, causes, dates or forecasts.',
      {
        question: publicText(input.question),
        availableFigures: Object.keys(values).map(name => `{{${name}}}`),
        salesRecorded: transactionCount > 0,
        salesVersusYesterday: figures.sales > yesterdaySales ? 'higher' : figures.sales < yesterdaySales ? 'lower' : 'same',
        expensesRecorded: figures.expenses > 0,
        netResult: figures.netProfit > 0 ? 'profit' : figures.netProfit < 0 ? 'loss' : 'break-even',
        outstandingBalances: figures.dues > 0,
        needsRestock,
      });
    const text = draft.text.replace(/\{\{\s*([A-Z_]+)\s*\}\}/g, (_match, name: string) => values[name] ?? '—');
    res.json({ text, figures } satisfies AiSummary);
  });

  app.post('/api/ai/promotion', auth, ownerOnly, async (req: SignedInRequest, res) => {
    const input = z.object({ language, productId: id, channel: z.enum(['facebook', 'whatsapp']), request: instruction }).strict().parse(req.body);
    const product = getProduct(input.productId);
    const nutrition = fruitNutrition(product.name, product.category, input.language);
    const references = await productReferences(input.request, nutrition !== undefined, foodCategory.test(product.category));
    const draft = await gemini.generate(req.user!.id, input.language,
      'Write a caption for the named channel with the requested focus, length and tone. Include current price per unit if requested or useful. Never invent a discount, limited-time offer, delivery, guarantee, or stock status. For out-of-stock products, suggest checking back.' + referenceInstruction,
      { channel: input.channel, request: publicText(input.request), product: productFacts(product), verifiedNutrition: nutrition?.nutrients, onlineReferences: references });
    res.json({ text: draft.text, sources: sourceLinks(references) });
  });

  app.post('/api/ai/reply', auth, staff, async (req: SignedInRequest, res) => {
    const input = z.object({ language, productId: id, commentId: id, topic: z.enum(replyTopics).optional(),
      question: z.string().trim().min(3).max(2000).optional() }).strict().parse(req.body);
    const product = getProduct(input.productId);
    const comment = db.prepare('SELECT body FROM product_comments WHERE id=? AND product_id=? AND deleted_at IS NULL').get(input.commentId, product.id);
    if (!comment) throw new GeminiError(404, 'This comment is no longer available.');
    const question = input.question ? publicText(input.question) : '';
    const nutrition = fruitNutrition(product.name, product.category, input.language);
    const references = await productReferences(question, nutrition !== undefined, foodCategory.test(product.category));
    const draft = await gemini.generate(req.user!.id, input.language,
      'Reply as the shop to the exact question. Answer each distinct question first with confirmed details, including price per unit and current availability when asked. Use the topic only as a hint if the question is empty. For unknown details say specifically what you cannot confirm or ask a focused question. Never promise future stock, delivery, a discount or a product-specific ingredient that is missing from the facts.' + referenceInstruction,
      { question, topic: question ? undefined : input.topic ?? inferTopic(String(comment.body)), product: productFacts(product),
        verifiedNutrition: nutrition?.nutrients, onlineReferences: references });
    res.json({ text: draft.text, sources: sourceLinks(references) });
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
    const references = await productReferences(input.question, candidates.some(choice => choice.nutrition !== undefined),
      candidates.some(({ row }) => foodCategory.test(row.category)));
    const nutritionInstructions = nutritionRequested
      ? ' Answer the nutrition part explicitly. Use the verifiedNutrition list or an applicable online source. Explain relevant differences briefly. Give amounts only if the source directly confirms them for the stated portion. If data is missing, say so.'
      : '';
    const stockInstructions = listFruitStock
      ? ' This is a fruit availability and nutrition question. The app shows all matching in-stock fruits in cards, even when there are more than four. Give a short overview with nutrient examples and leave the complete list to the cards.'
      : '';
    const draft = await gemini.generate(req.user!.id, input.language,
      'Answer the exact shopping question first and address each part. For shop-specific facts and recommendations, use only the listed in-stock items. Select at most four relevant product IDs. Respect the budget and the combined price of any bundle. State when no suitable product is listed. Refuse unrelated questions politely. Never invent products, offers, or medical and dietary safety guarantees.' + nutritionInstructions + stockInstructions + referenceInstruction,
      { question: publicText(input.question), ...(budget === undefined ? {} : { maximumBudgetBDT: budget / 100 }),
        limitedSelection: choices.length > candidates.length,
        onlineReferences: references,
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
      products, language: input.language, generatedByGemini: draft !== null, sources: draft ? sourceLinks(references) : [],
    } satisfies AiShoppingAnswer);
  });
}
