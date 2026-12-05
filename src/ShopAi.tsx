import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Copy, LoaderCircle, Sparkles } from 'lucide-react';
import type { AiDraft, AiLanguage, AiShoppingAnswer, AiSummary } from '../shared/shop-ai';
import type { Product } from '../shared/types';
import { api } from './api';
import { asCents, dayLabel, ErrorNotice, Field, Modal, money } from './components';
import './shop-ai.css';

export function requestAi<Result extends AiDraft = AiDraft>(task: string, input: object, signal: AbortSignal) {
  return api<Result>(`/ai/${task}`, { method: 'POST', body: JSON.stringify(input), signal });
}

export function AiButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return <button className="button button-outline ai-button" type="button" onClick={onClick}>
    <Sparkles size={17} />{children}
  </button>;
}

export function AiPanel<Result extends AiDraft>({ request, label, children, disabled, renderResult, onUse, useLabel }: {
  request: (language: AiLanguage, signal: AbortSignal) => Promise<Result>;
  label: string;
  children?: ReactNode;
  disabled?: boolean;
  renderResult?: (result: Result) => ReactNode;
  onUse?: (text: string) => void;
  useLabel?: string;
}) {
  const [language, setLanguage] = useState<AiLanguage>('bn');
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  async function generate() {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError('');
    setResult(null);
    try {
      const answer = await request(language, controller.signal);
      if (!controller.signal.aborted) setResult(answer);
    } catch (error) {
      if (!controller.signal.aborted) setError(error instanceof Error ? error.message : 'Could not generate a response.');
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return <div className="ai-panel" aria-busy={busy}>
    {children}
    <div className="ai-controls">
      <Field label="Response language"><select value={language} disabled={busy} onChange={event => setLanguage(event.target.value as AiLanguage)}>
        <option value="bn">বাংলা</option><option value="en">English</option>
      </select></Field>
      <button className="button button-primary" type="button" disabled={disabled || busy} onClick={() => void generate()}>
        {busy ? <LoaderCircle size={17} className="spin" /> : <Sparkles size={17} />}{busy ? 'Generating…' : label}
      </button>
    </div>
    <ErrorNotice>{error}</ErrorNotice>
    {result && <div className="ai-result" aria-live="polite">
      <span className="ai-credit">{result.generatedByGemini === false
        ? 'Shop stock and nutrition references'
        : <><Sparkles size={14} /> Generated with Gemini</>}</span>
      {renderResult ? renderResult(result) : <p>{result.text}</p>}
      {!!result.sources?.length && <div className="ai-nutrition-sources" aria-label="Online references checked">
        <strong>Online references checked</strong>
        {result.sources.map(source => <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a>)}
      </div>}
      {onUse && <button type="button" className="button button-outline" onClick={() => onUse(result.text)}>{useLabel ?? 'Use draft'}</button>}
    </div>}
  </div>;
}

export function BusinessSummary({ onClose }: { onClose: () => void }) {
  const [question, setQuestion] = useState('');
  return <Modal title="AI Business Summary" onClose={onClose}>
    <AiPanel label={question.trim() ? 'Answer question' : 'Summarize today'}
      request={(language, signal) => requestAi<AiSummary>('summary', { language, question }, signal)}
      renderResult={({ text, figures }) => <><p>{text}</p>
        <dl className="ai-figures">
          <div><dt>Date</dt><dd>{dayLabel(figures.date)}</dd></div>
          <div><dt>Sales</dt><dd>{money(figures.sales)}</dd></div>
          <div><dt>Expenses</dt><dd>{money(figures.expenses)}</dd></div>
          <div><dt>Net profit</dt><dd>{money(figures.netProfit)}</dd></div>
          <div><dt>Customer dues</dt><dd>{money(figures.dues)}</dd></div>
          <div><dt>Top product by sales value</dt><dd>{figures.topProduct ?? '—'}</dd></div>
        </dl></>}>
      <Field label="Business question (optional)" hint="Ask about today’s figures or compare today’s sales with yesterday. Leave customer details and amounts out of the question.">
        <textarea value={question} onChange={event => setQuestion(event.target.value)} rows={2} maxLength={500}
          placeholder="আজকের বিক্রি গতকালের তুলনায় কেমন?" />
      </Field>
    </AiPanel>
  </Modal>;
}

function CaptionEditor({ initialText }: { initialText: string }) {
  const [text, setText] = useState(initialText);
  const [status, setStatus] = useState('');
  const editor = useRef<HTMLTextAreaElement>(null);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus('Caption copied.');
    } catch {
      editor.current?.focus();
      editor.current?.select();
      setStatus('Caption selected. Use your device’s Copy action.');
    }
  }
  return <>
    <Field label="Caption"><textarea ref={editor} rows={5} value={text} onChange={event => { setText(event.target.value); setStatus(''); }} /></Field>
    <button type="button" className="button button-outline" disabled={!text.trim()} onClick={() => void copy()}><Copy size={16} /> Copy caption</button>
    {status && <small role="status">{status}</small>}
  </>;
}

export function ProductPromotion({ product, onClose }: { product: Product; onClose: () => void }) {
  const [channel, setChannel] = useState('facebook');
  const [captionRequest, setCaptionRequest] = useState('');
  return <Modal title="Create promotional post" eyebrow={product.name} onClose={onClose}>
    <AiPanel label="Create caption" request={(language, signal) => requestAi('promotion', { language, channel, productId: product.id, request: captionRequest }, signal)}
      renderResult={result => <CaptionEditor key={result.text} initialText={result.text} />}>
      <Field label="Platform"><select value={channel} onChange={event => setChannel(event.target.value)}>
        <option value="facebook">Facebook</option><option value="whatsapp">WhatsApp</option>
      </select></Field>
      <Field label="Caption request (optional)"><textarea value={captionRequest} onChange={event => setCaptionRequest(event.target.value)}
        rows={2} maxLength={500} placeholder="e.g. Write two friendly lines focused on price and pack size." /></Field>
    </AiPanel>
  </Modal>;
}

const nutritionSources = {
  bangladesh: { label: 'Food Composition Table for Bangladesh', url: 'https://www.fao.org/food-composition/tables-and-databases/detail/%28country--date%29-title-1/en' },
  fda: { label: 'FDA: Raw fruits', url: 'https://www.fda.gov/food/nutrition-food-labeling-and-critical-foods/raw-fruits-poster-text-version-accessible-version' },
};

function ShoppingAnswer({ answer, onSelect }: { answer: AiShoppingAnswer; onSelect: (product: Product) => void }) {
  const bangla = answer.language === 'bn';
  const sources = Array.from(new Set(answer.products.flatMap(product => product.nutrition ? [product.nutrition.source] : [])))
    .filter(source => !answer.sources?.some(reference => reference.url === nutritionSources[source].url));
  return <>
    <p>{answer.text}</p>
    {answer.products.length > 0 && <ul className="ai-product-list">
      {answer.products.map(product => <li key={product.id}>
        <button className="text-button" type="button" onClick={() => onSelect(product)}>{product.name}</button>
        <span>{money(product.price)} / {product.unit}</span>
        {product.nutrition !== undefined && <p className="ai-fruit-nutrition">
          {product.nutrition
            ? <><strong>{bangla ? 'পুষ্টি উপাদান' : 'Nutrients'}</strong> · {product.nutrition.nutrients.join(', ')}</>
            : bangla ? 'যাচাই করা পুষ্টিতথ্য পাওয়া যায়নি।' : 'Verified nutrition information unavailable.'}
        </p>}
      </li>)}
    </ul>}
    {sources.length > 0 && <div className="ai-nutrition-sources">
      <p>{bangla ? 'তাজা ফলের সাধারণ পুষ্টিতথ্য। জাত ও পাকার অবস্থায় পরিমাণ বদলাতে পারে।' : 'General nutrition information for fresh, raw fruit. Amounts vary with variety and ripeness.'}</p>
      {sources.map(source => <a key={source} href={nutritionSources[source].url} target="_blank" rel="noopener noreferrer">{nutritionSources[source].label}</a>)}
    </div>}
  </>;
}

export function ShoppingAssistant({ onClose, onSelect }: { onClose: () => void; onSelect: (product: Product) => void }) {
  const [question, setQuestion] = useState('');
  const [budget, setBudget] = useState('');
  const maxBudget = budget.trim() ? asCents(budget) : undefined;
  const invalidBudget = maxBudget !== undefined && (!Number.isFinite(maxBudget) || maxBudget < 0 || maxBudget > 100_000_000);
  return <Modal title="Ask SmartShop" onClose={onClose}>
    <AiPanel label="Ask SmartShop" disabled={question.trim().length < 3 || invalidBudget}
      request={(language, signal) => requestAi<AiShoppingAnswer>('shopping', { language, question, budget: maxBudget }, signal)}
      renderResult={answer => <ShoppingAnswer answer={answer} onSelect={onSelect} />}>
      <Field label="What are you looking for?" hint="Ask about shop products. Keep personal details out of the question.">
        <textarea rows={3} value={question} onChange={event => setQuestion(event.target.value)} maxLength={350} placeholder="২০০ টাকার মধ্যে কী নাস্তা আছে?" />
      </Field>
      <Field label="Budget in taka (optional)"><input type="number" min="0" max="1000000" step="0.01" value={budget} onChange={event => setBudget(event.target.value)} placeholder="200" /></Field>
    </AiPanel>
  </Modal>;
}
