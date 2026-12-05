import type { Express, RequestHandler } from 'express';
import { z } from 'zod';
import type { CrystalReport } from '../shared/crystal-report.js';
import { documentMoney } from '../shared/document.js';
import type { Shop } from '../shared/types.js';
import type { SyncDatabase } from './database.js';
import { saleLineItems } from './sale-lines.js';
import { readLocalImage } from './services.js';
import { detectImageMime } from './uploads.js';

const businessDate = z.iso.date();
const dateRange = z.object({ from: businessDate, to: businessDate })
  .refine(({ from, to }) => from <= to, 'The end date must be on or after the start date.');
const dhaka = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', dateStyle: 'short' });
const amount = documentMoney;
const bill = (id: number) => `#${id}`;
const details = (...values: (string | null)[]) => values.filter(Boolean).join(' / ') || '—';
const quantity = (count: number, unit: string) => `${count} ${unit}`;

type Context = {
  db: SyncDatabase;
  auth: RequestHandler;
  ownerOnly: RequestHandler;
  getShop: () => Shop;
  render?: (xml: string) => Promise<Buffer>;
};

function shopReport({ db, getShop, render }: Context, { from, to }: z.infer<typeof dateRange>): CrystalReport {
  const shop = getShop();
  const since = new Date(`${from}T00:00:00+06:00`).toISOString();
  const until = new Date(Date.parse(`${to}T00:00:00+06:00`) + 86_400_000).toISOString();
  const owner = db.prepare("SELECT name FROM users WHERE role='owner' AND disabled=0 ORDER BY is_demo,id LIMIT 1").get();
  const sales = db.prepare(`SELECT s.id,s.business_date,s.total,s.cost,s.paid,
      COALESCE(NULLIF(s.customer_name,''),c.name,'Walk-in customer') customer,
      COALESCE((SELECT SUM(a.amount) FROM receipt_allocations a JOIN customer_receipts r ON r.id=a.receipt_id
        WHERE a.sale_id=s.id AND r.business_date<=?),0) settled
    FROM sales s LEFT JOIN customers c ON c.id=s.customer_id
    WHERE s.business_date BETWEEN ? AND ? ORDER BY s.business_date,s.id`).all(to, from, to);
  const lines = saleLineItems(db, sales.map(row => row.id));
  const purchases = db.prepare(`SELECT p.id,p.created_at,p.supplier,p.reference,p.quantity,p.unit_cost,
      COALESCE(p.product_name,i.name) name,COALESCE(p.product_unit,i.unit) unit
    FROM purchases p JOIN products i ON i.id=p.product_id
    WHERE p.created_at>=? AND p.created_at<? ORDER BY p.created_at,p.id`).all(since, until);
  const expenses = db.prepare(`SELECT id,business_date,title,amount FROM expenses
    WHERE business_date BETWEEN ? AND ? ORDER BY business_date,id`).all(from, to);
  const receipts = db.prepare(`SELECT r.id,r.business_date,r.amount,r.method,r.note,c.name customer
    FROM customer_receipts r JOIN customers c ON c.id=r.customer_id
    WHERE r.business_date BETWEEN ? AND ? ORDER BY r.business_date,r.id`).all(from, to);
  const balances = db.prepare(`WITH balances AS (
      SELECT c.id,c.name,c.opening_due-COALESCE((SELECT SUM(r.opening_amount) FROM customer_receipts r WHERE r.customer_id=c.id),0)
        +COALESCE((SELECT SUM(s.total-s.paid-COALESCE((SELECT SUM(a.amount) FROM receipt_allocations a
          WHERE a.sale_id=s.id),0)) FROM sales s WHERE s.customer_id=c.id),0) due
      FROM customers c
    ) SELECT * FROM balances WHERE due>0 ORDER BY due DESC,id`).all();
  const stock = db.prepare(`SELECT name,category,unit,price,cost,stock,reorder_level,supplier,reference
    FROM products WHERE archived_at IS NULL ORDER BY category COLLATE NOCASE,name COLLATE NOCASE,id`).all();

  const saleTotal = sales.reduce((sum, row) => sum + row.total, 0);
  const costTotal = sales.reduce((sum, row) => sum + row.cost, 0);
  const expenseTotal = expenses.reduce((sum, row) => sum + row.amount, 0);
  const receiptsTotal = receipts.reduce((sum, row) => sum + row.amount, 0);
  const lowStock = stock.filter(row => row.stock <= row.reorder_level).length;
  return {
    shop, owner: owner?.name ?? '', from, to, generatedAt: new Date().toISOString(),
    sapAvailable: Boolean(render),
    totals: [
      { label: 'Sales', value: amount(saleTotal) },
      { label: 'Cost of goods sold', value: amount(costTotal) },
      { label: 'Gross profit', value: amount(saleTotal - costTotal) },
      { label: 'Expenses', value: amount(expenseTotal) },
      { label: 'Net profit', value: amount(saleTotal - costTotal - expenseTotal) },
      { label: 'Purchases', value: amount(purchases.reduce((sum, row) => sum + row.quantity * row.unit_cost, 0)) },
      { label: 'Due payments received', value: amount(receiptsTotal) },
      { label: 'Collected on sales at checkout', value: amount(sales.reduce((sum, row) => sum + row.paid, 0)) },
    ],
    sections: [
      {
        title: 'Sales and invoices', description: 'Payments and dues for these sales through the report end date.',
        columns: ['Bill', 'Date', 'Customer', 'Bill total', 'Paid at sale', 'Received total', 'Still due'],
        rows: sales.map(row => [bill(row.id), row.business_date, row.customer, amount(row.total),
          amount(row.paid), amount(row.paid + row.settled), amount(row.total - row.paid - row.settled)]),
      },
      {
        title: 'Products sold', columns: ['Sale bill', 'Product', 'Quantity', 'Unit price', 'Line total'],
        rows: sales.flatMap(row => (lines.get(row.id) ?? []).map(line => [
          bill(row.id), line.name, quantity(line.quantity, line.unit), amount(line.unitPrice), amount(line.total),
        ])),
      },
      {
        title: 'Stock purchases', columns: ['Bill', 'Date', 'Product', 'Quantity', 'Unit cost', 'Supplier / reference', 'Total'],
        rows: purchases.map(row => [bill(row.id), dhaka.format(new Date(row.created_at)), row.name,
          quantity(row.quantity, row.unit), amount(row.unit_cost), details(row.supplier, row.reference), amount(row.quantity * row.unit_cost)]),
      },
      {
        title: 'Expenses', columns: ['Entry', 'Date', 'Description', 'Amount'],
        rows: expenses.map(row => [bill(row.id), row.business_date, row.title, amount(row.amount)]),
      },
      {
        title: 'Customer due payments', description: 'Payments recorded in this period, including collections against older bills or opening balances.',
        columns: ['Receipt', 'Date', 'Customer', 'Method', 'Note', 'Amount'],
        rows: receipts.map(row => [bill(row.id), row.business_date, row.customer, row.method, row.note || '—', amount(row.amount)]),
      },
      {
        title: 'Current customer dues',
        description: `Balance at generation time · ${amount(balances.reduce((sum, row) => sum + row.due, 0))} outstanding across ${balances.length} customers.`,
        columns: ['Customer ID', 'Customer', 'Balance due'],
        rows: balances.map(row => [bill(row.id), row.name, amount(row.due)]),
      },
      {
        title: 'Current products and stock',
        description: `Stock at generation time · ${stock.length} active products · ${lowStock} at or below reorder level · ${amount(stock.reduce((sum, row) => sum + row.stock * row.cost, 0))} stock value at cost.`,
        columns: ['Product', 'Category', 'In stock', 'Reorder at', 'Unit cost', 'Selling price', 'Supplier / reference'],
        rows: stock.map(row => [row.name, row.category, quantity(row.stock, row.unit), String(row.reorder_level),
          amount(row.cost), amount(row.price), details(row.supplier, row.reference)]),
      },
    ],
  };
}

function xmlString(value: string) {
  return value.replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
    .replace(/[&<>]/g, c => c === '&' ? '&amp;' : c === '<' ? '&lt;' : '&gt;');
}

export function crystalXml(report: CrystalReport, logo?: Buffer) {
  const { shop, sections, totals } = report;
  const header = {
    ShopName: shop.name, Tagline: shop.tagline, OwnerName: report.owner, Address: shop.address,
    Phone: shop.phone, Email: shop.email, OpeningHours: shop.openingHours,
    MapCoordinates: shop.latitude !== null && shop.longitude !== null ? `${shop.latitude}, ${shop.longitude}` : '',
    Period: `${report.from} to ${report.to} (Dhaka)`,
    GeneratedAt: new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Dhaka' }).format(new Date(report.generatedAt)),
  };
  const toElements = (fields: Record<string, string | number>) => Object.entries(fields)
    .map(([key, value]) => `<${key}>${xmlString(String(value))}</${key}>`).join('');
  const sectionRows = [{ title: 'Period summary', columns: ['Measure', 'Value'], rows: totals.map(total => [total.label, total.value]) }, ...sections];
  const table = sectionRows.flatMap(({ title, description, columns, rows }, section) => {
    return (rows.length ? rows : [['No records']]).map((row, index) => {
      const cells = Object.fromEntries(Array.from({ length: 7 }, (_, c) =>
        [[`Heading${c + 1}`, columns[c] ?? ''], [`Cell${c + 1}`, row[c] ?? '']]).flat());
      return `<ShopReportRows>${toElements({
        SectionOrder: section, RowOrder: index, SectionTitle: title, SectionNote: description ?? '', ...cells,
        ...(section === 0 && index === 0 ? { ...header, ...(logo ? { Logo: logo.toString('base64') } : {}) } : {}),
      })}</ShopReportRows>`;
    });
  });
  return `<?xml version="1.0" encoding="utf-8"?>\n<SmartShopCrystalReport>\n${table.join('\n')}\n</SmartShopCrystalReport>\n`;
}

function localShopLogo(db: SyncDatabase): Buffer | undefined {
  const image = db.prepare(`SELECT u.url,u.storage_path,u.mime_type,u.size FROM shop s
    JOIN uploads u ON u.id=s.logo_upload_id WHERE s.id=1 AND u.provider='local' AND u.purpose='shop-logo'`).get();
  if (!image || !['image/jpeg', 'image/png'].includes(image.mime_type)) return;
  try {
    const data = readLocalImage(image.url.replace(/^\/api\/media\//, ''), image.storage_path);
    if (data.length === image.size && detectImageMime(data) === image.mime_type) return data;
  } catch { /* The shop name remains available if the original image is missing. */ }
}

export function mountCrystalReport(app: Express, options: Context) {
  const { db, auth, ownerOnly, render } = options;
  app.get('/api/crystal-report', auth, ownerOnly, (req, res) => {
    res.set('Cache-Control', 'no-store').json(shopReport(options, dateRange.parse(req.query)));
  });
  app.get('/api/crystal-report/data', auth, ownerOnly, (req, res) => {
    const query = dateRange.parse(req.query);
    const xml = crystalXml(shopReport(options, query), localShopLogo(db));
    res.set('Cache-Control', 'no-store').attachment(`SmartShop-Crystal-${query.from}-to-${query.to}.xml`)
      .type('application/xml').send(xml);
  });
  app.get('/api/crystal-report/pdf', auth, ownerOnly, async (req, res) => {
    const query = dateRange.parse(req.query);
    res.set('Cache-Control', 'no-store');
    if (!render) {
      res.status(503).json({ error: 'SAP Crystal PDF needs the Windows runtime and report template.' });
      return;
    }
    try {
      const pdf = await render(crystalXml(shopReport(options, query), localShopLogo(db)));
      res.attachment(`SmartShop-Crystal-${query.from}-to-${query.to}.pdf`).type('application/pdf').send(pdf);
    } catch {
      res.status(503).json({ error: 'SAP Crystal could not prepare the PDF. Check the Windows runtime and report template.' });
    }
  });
}
