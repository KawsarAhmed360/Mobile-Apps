import { Capacitor } from '@capacitor/core';
import { LoaderCircle, ScanLine } from 'lucide-react';
import { useRef, useState } from 'react';
import { ErrorNotice } from './components';
import { suggestProductPhotoCategory } from './product-photo-category';

type Result = Awaited<ReturnType<typeof suggestProductPhotoCategory>>;

export function ProductCategorySuggestion({ category, onUse, disabled }: {
  category: string;
  onUse: (category: string) => void;
  disabled: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | undefined>();
  const [error, setError] = useState('');
  const platform = Capacitor.getPlatform();
  if (platform !== 'android' && platform !== 'web') return null;

  async function choose(file?: File) {
    if (!file || busy) return;
    setBusy(true);
    setResult(undefined);
    setError('');
    try {
      setResult(await suggestProductPhotoCategory(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not analyze this photo.');
    } finally {
      setBusy(false);
    }
  }

  return <div className="product-category-suggestion">
    <input ref={input} type="file" className="upload-file-input" tabIndex={-1}
      aria-label="Photo for category suggestion" accept="image/jpeg,image/png,image/webp" disabled={disabled || busy}
      onChange={event => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = '';
        void choose(file);
      }} />
    <button type="button" className="button button-outline button-small" disabled={disabled || busy} onClick={() => input.current?.click()}>
      {busy ? <LoaderCircle size={16} className="spin" /> : <ScanLine size={16} />}
      {busy ? 'Analyzing photo…' : 'Suggest category from photo'}
    </button>
    {result === null && <p role="status">Try a clearer photo or choose a category manually.</p>}
    {result && <>
      <p role="status"><strong>{result.category}</strong> · Matched {result.label} ({Math.round(result.score * 100)}%)</p>
      <button type="button" className="button button-outline button-small"
        disabled={disabled || category === result.category} onClick={() => onUse(result.category)}>
        {category === result.category ? 'Category applied' : `Use ${result.category}`}
      </button>
    </>}
    <ErrorNotice>{error}</ErrorNotice>
  </div>;
}
