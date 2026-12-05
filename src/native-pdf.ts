import { registerPlugin } from '@capacitor/core';

const nativePdf = registerPlugin<{
  save(options: { filename: string; base64: string }): Promise<{ saved: boolean }>;
}>('SmartShopPdf');

let saveOpen = false;

export async function saveAndroidPdf(filename: string, getBase64: () => string | Promise<string>) {
  if (saveOpen) throw new Error('Finish saving the open PDF first.');
  saveOpen = true;
  try {
    await nativePdf.save({ filename, base64: await getBase64() });
  } finally {
    saveOpen = false;
  }
}
