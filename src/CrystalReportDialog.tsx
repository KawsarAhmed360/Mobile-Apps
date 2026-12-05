import { Capacitor } from '@capacitor/core';
import { ArrowDownToLine, FileCode, Printer, Store } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { crystalGeneratedTime, crystalShopDetails, type CrystalReport } from '../shared/crystal-report';
import { api, downloadFromApi } from './api';
import { ErrorNotice, Field, Modal, SubmitButton } from './components';
import { MediaImage } from './MediaImage';
import { saveAndroidPdf } from './native-pdf';
import './crystal-report.css';

const dateFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit',
});

function saveBrowserFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

function pdfBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = () => reject(new Error('The PDF file could not be prepared.'));
    reader.readAsDataURL(blob);
  });
}

export function CrystalReportDialog({ onClose }: { onClose: () => void }) {
  const [today] = useState(() => dateFormat.format(new Date()));
  const [from, setFrom] = useState(today.slice(0, 8) + '01');
  const [to, setTo] = useState(today);
  const [report, setReport] = useState<CrystalReport>();
  const [busy, setBusy] = useState<'preview' | 'pdf' | 'xml' | 'sap'>();
  const [error, setError] = useState('');
  const request = useRef<AbortController>(null);
  useEffect(() => () => request.current?.abort(), []);
  const android = Capacitor.getPlatform() === 'android';
  const validRange = Boolean(from && to && from <= to);

  async function run(task: NonNullable<typeof busy>, work: (signal: AbortSignal) => Promise<void>) {
    const controller = new AbortController();
    request.current = controller;
    setBusy(task);
    setError('');
    try {
      await work(controller.signal);
    } catch (err) {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : 'The report could not be prepared.');
    } finally {
      if (!controller.signal.aborted) setBusy(undefined);
    }
  }

  function load(event: FormEvent) {
    event.preventDefault();
    if (!validRange || busy) return;
    const query = new URLSearchParams({ from, to });
    void run('preview', async signal => {
      const result = await api<CrystalReport>(`/crystal-report?${query}`, { signal });
      if (!signal.aborted) setReport(result);
    });
  }

  function downloadPdf(current: CrystalReport) {
    void run('pdf', async signal => {
      const { createCrystalPdf } = await import('./pdf-documents');
      if (signal.aborted) return;
      const pdf = await createCrystalPdf(current);
      if (signal.aborted) return;
      const filename = `SmartShop-Crystal-Report-${current.from}-to-${current.to}.pdf`;
      if (android) await saveAndroidPdf(filename, () => pdf.output('datauristring').split(',')[1]);
      else saveBrowserFile(pdf.output('blob'), filename);
    });
  }

  function downloadCrystalFile(format: 'xml' | 'pdf', current: CrystalReport) {
    const query = new URLSearchParams({ from: current.from, to: current.to });
    const filename = `SmartShop-Crystal-${current.from}-to-${current.to}.${format}`;
    const endpoint = format === 'xml' ? 'data' : 'pdf';
    void run(format === 'xml' ? 'xml' : 'sap', async signal => {
      const file = await downloadFromApi(`/crystal-report/${endpoint}?${query}`, `application/${format}`, { signal });
      if (signal.aborted) return;
      if (format === 'pdf' && android) await saveAndroidPdf(filename, () => pdfBase64(file));
      else saveBrowserFile(file, filename);
    });
  }

  const current = report?.from === from && report.to === to ? report : undefined;
  return <Modal title="Crystal Report" eyebrow="SHOP RECORDS" wide onClose={onClose}>
    <div className="crystal-report">
      <form className="form-stack crystal-controls" onSubmit={load}>
        <div className="form-grid">
          <Field label="From date"><input type="date" required value={from} max={to || undefined} disabled={!!busy} onChange={event => setFrom(event.target.value)} /></Field>
          <Field label="To date"><input type="date" required value={to} min={from || undefined} disabled={!!busy} onChange={event => setTo(event.target.value)} /></Field>
        </div>
        <p className="crystal-note">Dates include both days in Dhaka time. Inventory and current dues reflect the shop when the report is generated.</p>
        <div className="crystal-actions">
          <SubmitButton busy={busy === 'preview'} disabled={!validRange || !!busy} className={current ? 'button button-outline' : 'button button-primary'}>Preview report</SubmitButton>
          {current && <button type="button" className="button button-primary" disabled={!!busy} onClick={() => downloadPdf(current)}><ArrowDownToLine size={16} />{busy === 'pdf' ? 'Preparing PDF…' : 'Download PDF'}</button>}
          {current && !android && <button type="button" className="button button-outline" disabled={!!busy} onClick={() => window.print()}><Printer size={16} /> Print preview</button>}
          {current && !android && <button type="button" className="button button-outline" disabled={!!busy} onClick={() => downloadCrystalFile('xml', current)}><FileCode size={16} />{busy === 'xml' ? 'Preparing data…' : 'Download Crystal data'}</button>}
          {current?.sapAvailable && <button type="button" className="button button-outline" disabled={!!busy} onClick={() => downloadCrystalFile('pdf', current)}><ArrowDownToLine size={16} />{busy === 'sap' ? 'Generating PDF…' : 'Download SAP Crystal PDF'}</button>}
        </div>
        {current && !current.sapAvailable && <p className="crystal-note">SAP Crystal PDF export becomes available with the Windows runtime and report template.</p>}
        <ErrorNotice>{error || (!validRange && 'Choose a start date and an end date in order.')}</ErrorNotice>
      </form>
      {current && <CrystalPreview report={current} />}
    </div>
  </Modal>;
}

function CrystalPreview({ report }: { report: CrystalReport }) {
  const { shop } = report;
  return <article className="crystal-sheet" aria-label="Shop report preview">
    <header className="crystal-cover">
      <div className="crystal-logo">
        <MediaImage src={shop.logoUrl} alt="" fallback={<Store size={27} />} />
      </div>
      <div className="crystal-brand">
        <p>{shop.name}</p>
        <h3>Shop performance report</h3>
        {shop.tagline && <p className="crystal-tagline">{shop.tagline}</p>}
      </div>
      <div className="crystal-period">
        <strong>{report.from} to {report.to}</strong>
        <span>Asia/Dhaka · {shop.currency}</span>
      </div>
    </header>
    <dl className="crystal-identity">
      {crystalShopDetails(report).map(item => <div key={item.label}>
        <dt>{item.label}</dt><dd>{item.value}</dd>
      </div>)}
    </dl>
    <section className="crystal-summary" aria-label="Period summary">
      <h4>Period summary</h4>
      <dl>{report.totals.map(item => <div key={item.label}>
        <dt>{item.label}</dt><dd>{item.value}</dd>
      </div>)}</dl>
    </section>
    {report.sections.map(section => <section className="crystal-section" key={section.title}>
      <h4>{section.title}</h4>
      {section.description && <p>{section.description}</p>}
      {section.rows.length ? <div className="crystal-scroll" tabIndex={0} role="region" aria-label={section.title}>
        <table aria-label={section.title}>
          <thead><tr>{section.columns.map(column => <th key={column} scope="col">{column}</th>)}</tr></thead>
          <tbody>{section.rows.map((row, index) => <tr key={index}>
            {row.map((cell, position) => <td key={position}>{cell}</td>)}
          </tr>)}</tbody>
        </table>
      </div> : <p className="crystal-empty">No records.</p>}
    </section>)}
    <footer className="crystal-footer">SmartShop report preview · Generated {crystalGeneratedTime(report.generatedAt)} Dhaka time</footer>
  </article>;
}
