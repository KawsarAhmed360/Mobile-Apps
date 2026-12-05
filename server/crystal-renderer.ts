import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const exporter = fileURLToPath(new URL('../crystal/Export-CrystalReport.ps1', import.meta.url));
const maxPdfBytes = 16 * 1024 * 1024;

export function configuredCrystalRenderer() {
  const setting = process.env.SMARTSHOP_CRYSTAL_TEMPLATE?.trim();
  if (process.platform !== 'win32' || process.arch !== 'x64' || !setting || !process.env.SystemRoot) return;
  const template = resolve(setting);
  if (!existsSync(template)) return;
  const powershell = join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  let rendering = false;

  return (xml: string) => new Promise<Buffer>((done, fail) => {
    if (rendering) {
      fail(new Error('A Crystal export is already running.'));
      return;
    }
    rendering = true;
    const child = spawn(powershell, ['-NoLogo', '-NoProfile', '-NonInteractive', '-File', exporter, '-Template', template], {
      stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true,
    });
    const chunks: Buffer[] = [];
    let length = 0;
    const timer = setTimeout(() => child.kill(), 60_000);
    child.stdin.on('error', () => child.kill());
    child.stdout.on('data', (chunk: Buffer) => {
      length += chunk.length;
      if (length > maxPdfBytes) child.kill();
      else chunks.push(chunk);
    });
    child.once('error', fail);
    child.once('close', code => {
      clearTimeout(timer);
      rendering = false;
      const pdf = Buffer.concat(chunks);
      if (code === 0 && length <= maxPdfBytes && pdf.toString('ascii', 0, 5) === '%PDF-') done(pdf);
      else fail(new Error('SAP Crystal export failed.'));
    });
    child.stdin.end(xml, 'utf8');
  });
}
