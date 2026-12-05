import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import { createApp } from '../server/app.js';

test('shop AI respects account roles, sends limited context and returns reviewable drafts', { timeout: 15_000 }, async t => {
  const originalKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'test-only-key';
  const fixture = createApp({ dbPath: ':memory:' });
  if (originalKey === undefined) delete process.env.GEMINI_API_KEY;
  else process.env.GEMINI_API_KEY = originalKey;
  const server = fixture.app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.closeAllConnections();
    await new Promise<void>(resolve => server.close(() => resolve()));
    fixture.close();
  });
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const realFetch = globalThis.fetch;
  const inputs: Record<string, unknown>[] = [];
  const webLookups: string[] = [];
  let providerStatus = 200;
  t.mock.method(globalThis, 'fetch', async (url: string, options: RequestInit) => {
    if (url.startsWith(base)) return realFetch(url, options);
    if (url.startsWith('https://www.fda.gov/')) {
      assert.equal(options.redirect, 'error');
      assert.equal(options.body, undefined);
      assert.equal(options.headers, undefined);
      webLookups.push(url);
      return new Response('<table><tr><th>Fruit</th><th>Potassium (mg)</th></tr><tr><td>Apple (242 g)</td><td>260</td></tr></table>',
        { headers: { 'Content-Type': 'text/html' } });
    }
    assert.equal(url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent');
    assert.equal(new Headers(options.headers).get('x-goog-api-key'), 'test-only-key');
    const body = JSON.parse(String(options.body));
    assert.equal(body.generationConfig.responseMimeType, 'application/json');
    assert.equal(body.tools, undefined);
    const input = JSON.parse(body.contents[0].parts[0].text);
    inputs.push(input);
    if (providerStatus !== 200) return Response.json({ error: { message: 'provider-only error detail' } }, { status: providerStatus });
    const reply = { text: input.availableFigures ? 'Sales: {{SALES}}; top product: {{TOP_PRODUCT}}.' : 'Sample generated draft',
      ...(body.generationConfig.responseJsonSchema.properties.productIds ? { productIds: [6, 5, 8, 99999] } : {}) };
    return Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(reply) }] } }] });
  });

  const request = async (path: string, body?: unknown, token?: string) => {
    const response = await fetch(`${base}/api${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, data: await response.json() };
  };
  const owner = (await request('/auth/login', { email: 'owner@smartshop.local', password: 'SmartShop@123' })).data.token;
  const customer = (await request('/auth/login', { email: 'customer@smartshop.local', password: 'Customer@123' })).data.token;
  const comment = await request('/products/1/comments', { body: 'Is this in stock? My email is private@example.test' }, customer);
  assert.equal(comment.status, 201);
  const replyInput = { productId: 1, commentId: comment.data.id };
  const description = { name: 'Green Tea', category: 'Beverages', unit: 'box', facts: '25 tea bags, contact private@example.test', request: 'Focus on the pack size.' };
  assert.equal((await request('/ai/shopping', { question: 'What snacks are available?' })).status, 401);
  for (const [path, body] of [['description', description], ['summary', {}], ['promotion', { productId: 1, channel: 'facebook' }], ['reply', replyInput]] as const) {
    assert.equal((await request(`/ai/${path}`, body, customer)).status, 403);
  }
  assert.equal(inputs.length, 0);
  assert.equal((await request('/ai/description', description, owner)).data.text, 'Sample generated draft');
  assert.equal(inputs[0].name, 'Green Tea');
  assert.equal(inputs[0].request, 'Focus on the pack size.');
  assert.doesNotMatch(JSON.stringify(inputs[0]), /private@example\.test/);
  assert.equal((await request('/products/8')).data.description, 'A refreshing box of green tea bags.');

  const summary = await request('/ai/summary', { language: 'en', question: 'What were sales today, and which product sold the most by value?' }, owner);
  const dashboard = (await request('/dashboard', undefined, owner)).data;
  assert.equal(summary.status, 200);
  for (const field of ['sales', 'expenses', 'netProfit', 'dues']) assert.equal(summary.data.figures[field], dashboard[field]);
  assert.equal(summary.data.figures.topProduct, 'Miniket Rice');
  assert.deepEqual(Object.keys(inputs[1]).sort(), ['availableFigures', 'expensesRecorded', 'needsRestock', 'netResult', 'outstandingBalances', 'question', 'salesRecorded', 'salesVersusYesterday']);
  assert.doesNotMatch(JSON.stringify(inputs[1]), /Miniket Rice|19600|৳196|Ayesha Rahman/);
  assert.match(summary.data.text, /৳196; top product: Miniket Rice/);

  assert.equal((await request('/ai/promotion', { productId: 1, channel: 'whatsapp', request: 'Make it one line.' }, owner)).status, 200);
  assert.equal(inputs[2].channel, 'whatsapp');
  assert.equal(inputs[2].request, 'Make it one line.');
  assert.doesNotMatch(JSON.stringify(inputs[2]), /supplier|reorderLevel|6400/);
  assert.equal((await request('/ai/reply', { ...replyInput, productId: 2 }, owner)).status, 404);
  assert.equal((await request('/ai/reply', { ...replyInput, question: 'Is this in stock and what is the price per kg? private@example.test' }, owner)).status, 200);
  assert.equal(inputs[3].question, 'Is this in stock and what is the price per kg? [removed]');
  assert.equal(inputs[3].topic, undefined);
  assert.doesNotMatch(JSON.stringify(inputs[3]), /private@example\.test|Demo Customer/);
  assert.equal((await request('/products/1/comments')).data.total, 1);

  const shopping = await request('/ai/shopping', { question: '২০০ টাকার মধ্যে কী নাস্তা আছে?' }, customer);
  assert.equal(shopping.status, 200);
  assert.equal(inputs[4].maximumBudgetBDT, 200);
  assert.deepEqual(shopping.data.products.map((product: { id: number }) => product.id), [6]);
  assert.equal(shopping.data.products[0].price, 4000);
  assert.equal(shopping.data.products[0].cost, undefined);
  assert.equal(shopping.data.products[0].nutrition, undefined);

  const insertFruit = fixture.db.prepare(`INSERT INTO products(name,category,unit,price,cost,stock,reorder_level,description,emoji,created_at)
    VALUES (?, 'Fruits', 'piece', 7000, 6000, ?, 0, '', '🍎', ?)`);
  for (const name of ['Papaya', 'Pineapple', 'Red Banana', 'Watermelon', 'Dragon Fruit', 'Apple Juice']) insertFruit.run(name, 3, new Date().toISOString());
  insertFruit.run('Orange', 0, new Date().toISOString());
  const fruitAnswer = await request('/ai/shopping', { question: 'এখন দোকানে কোন কোন ফল আছে আর কোন ফলের কী কী পুষ্টি উপাদান আছে?' }, customer);
  assert.equal(fruitAnswer.status, 200);
  assert.equal(fruitAnswer.data.language, 'bn');
  assert.deepEqual(fruitAnswer.data.products.map((product: { name: string }) => product.name).sort(),
    ['Dragon Fruit', 'Papaya', 'Pineapple', 'Red Apples', 'Red Banana', 'Watermelon']);
  const papaya = fruitAnswer.data.products.find((product: { name: string }) => product.name === 'Papaya');
  assert.deepEqual(papaya.nutrition, { nutrients: ['ভিটামিন সি', 'ফোলেট (ভিটামিন বি৯)', 'খাদ্য আঁশ', 'ভিটামিন এ'], source: 'bangladesh' });
  assert.equal(fruitAnswer.data.products.find((product: { name: string }) => product.name === 'Dragon Fruit').nutrition, null);
  assert.match(JSON.stringify(inputs[5].products), /ফোলেট/);
  assert.doesNotMatch(JSON.stringify(inputs[5].products), /Apple Juice|Orange|Potato Chips/);
  assert.match(JSON.stringify(inputs[5].onlineReferences), /Apple \(242 g\) \| 260/);
  assert.equal(fruitAnswer.data.sources[0].url, webLookups[0]);
  providerStatus = 429;
  const fallback = await request('/ai/shopping', { question: 'Which fruits are in stock and what are their nutrients?', language: 'en' }, customer);
  assert.equal(fallback.status, 200);
  assert.equal(fallback.data.generatedByGemini, false);
  assert.equal(fallback.data.products.length, 6);
  assert.match(fallback.data.products.find((product: { name: string }) => product.name === 'Papaya').nutrition.nutrients.join(' '), /Folate/);
  const quota = await request('/ai/summary', {}, owner);
  assert.equal(quota.status, 429);
  assert.match(quota.data.error, /quota/);
  assert.doesNotMatch(quota.data.error, /provider-only/);
});
