import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import type { CrystalReport } from '../shared/crystal-report.js';
import { createApp } from '../server/app.js';

test('Crystal report is owner-only and reconciles period records with current stock and dues', async () => {
  const app = createApp({ dbPath: ':memory:' });
  const { db } = app;
  const server = app.app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;

  async function signIn(email: string, password: string) {
    const res = await fetch(`${base}/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }),
    });
    assert.equal(res.status, 200);
    return (await res.json()).token as string;
  }

  try {
    const owner = await signIn('owner@smartshop.local', 'SmartShop@123');
    const customer = await signIn('customer@smartshop.local', 'Customer@123');
    const date = '2025-03-05';
    const query = `from=${date}&to=${date}`;
    const request = (path: string, token: string) => fetch(`${base}${path}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    for (const endpoint of ['', '/data', '/pdf']) {
      assert.equal((await fetch(`${base}/crystal-report${endpoint}?${query}`)).status, 401);
      assert.equal((await request(`/crystal-report${endpoint}?${query}`, customer)).status, 403);
    }
    assert.equal((await request('/crystal-report?from=2025-02-30&to=2025-03-05', owner)).status, 400);
    assert.equal((await request('/crystal-report?from=2025-03-06&to=2025-03-05', owner)).status, 400);
    assert.equal((await request(`/crystal-report/pdf?${query}`, owner)).status, 503);

    db.prepare('UPDATE shop SET name=?').run('শপ & <বাজার>');
    const buyer = db.prepare('INSERT INTO customers(name,created_at,opening_due) VALUES(?,?,?)').run('Report buyer', date, 300).lastInsertRowid;
    db.prepare(`INSERT INTO products(id,name,category,unit,price,cost,stock,reorder_level,description,emoji,created_at,supplier,reference)
      VALUES(999,'Crystal product','Report category','box',1000,550,2,3,'','📦',?,'Example Supplier','REF-12')`).run(date);
    const sale = db.prepare('INSERT INTO sales(customer_id,total,paid,cost,created_at,business_date) VALUES(?,?,?,?,?,?)')
      .run(buyer, 2_000, 400, 1_100, date, date).lastInsertRowid;
    db.prepare(`INSERT INTO sale_items(sale_id,product_id,quantity,unit_price,unit_cost,product_name,product_unit)
      VALUES(?,999,2,1000,550,'Original product','box')`).run(sale);
    const ownerId = db.prepare("SELECT id FROM users WHERE role='owner'").get()!.id;
    const insertReceipt = db.prepare(`INSERT INTO customer_receipts(customer_id,user_id,amount,opening_amount,method,business_date,created_at)
      VALUES(?,?,?,?,'cash',?,?)`);
    const settled = insertReceipt.run(buyer, ownerId, 750, 300, date, date).lastInsertRowid;
    const later = insertReceipt.run(buyer, ownerId, 200, 0, '2025-03-06', date).lastInsertRowid;
    db.prepare('INSERT INTO receipt_allocations(receipt_id,sale_id,amount) VALUES(?,?,?),(?,?,?)')
      .run(settled, sale, 450, later, sale, 200);
    db.prepare('INSERT INTO expenses(title,amount,business_date,created_at) VALUES(?,?,?,?)').run('Paper', 150, date, date);
    const purchase = db.prepare(`INSERT INTO purchases(product_id,quantity,unit_cost,reference,created_at,supplier)
      VALUES(999,3,500,'IN-01',?,'Supplier XYZ')`);
    purchase.run('2025-03-04T18:00:00.000Z');
    purchase.run('2025-03-05T17:59:59.999Z');
    purchase.run('2025-03-05T18:00:00.000Z');

    const response = await request(`/crystal-report?${query}`, owner);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const report: CrystalReport = await response.json();
    const sections = Object.fromEntries(report.sections.map(section => [section.title, section]));
    const totals = Object.fromEntries(report.totals.map(item => [item.label, item.value]));
    assert.equal(report.shop.name, 'শপ & <বাজার>');
    assert.equal(report.sapAvailable, false);
    assert.equal(totals.Sales, 'BDT 20.00');
    assert.equal(totals['Gross profit'], 'BDT 9.00');
    assert.equal(totals['Net profit'], 'BDT 7.50');
    assert.equal(totals['Due payments received'], 'BDT 7.50');
    assert.equal(totals.Purchases, 'BDT 30.00');
    assert.deepEqual(sections['Sales and invoices'].rows[0].slice(4), ['BDT 4.00', 'BDT 8.50', 'BDT 11.50']);
    assert.equal(sections['Products sold'].rows[0][1], 'Original product');
    assert.equal(sections['Stock purchases'].rows.length, 2);
    assert.ok(sections['Stock purchases'].rows.every(row => row[1] === date));
    assert.ok(sections['Current customer dues'].rows.some(row => row[1] === 'Report buyer' && row[2] === 'BDT 9.50'));
    assert.ok(sections['Current products and stock'].rows.some(row => row[0] === 'Crystal product' && row[2] === '2 box'));

    const data = await request(`/crystal-report/data?${query}`, owner);
    assert.equal(data.status, 200);
    assert.match(data.headers.get('content-type') ?? '', /^application\/xml/);
    assert.match(data.headers.get('content-disposition') ?? '', /SmartShop-Crystal-2025-03-05-to-2025-03-05\.xml/);
    const xml = await data.text();
    assert.match(xml, /<ShopName>শপ &amp; &lt;বাজার&gt;<\/ShopName>/);
    assert.match(xml, /<SectionTitle>Sales and invoices<\/SectionTitle>/);
    assert.equal((xml.match(/<ShopName>/g) ?? []).length, 1);
    assert.doesNotMatch(xml, /password_hash|refresh_token|original_name/);
  } finally {
    await new Promise<void>((resolve, reject) => server.close(err => err ? reject(err) : resolve()));
    app.close();
  }
});
