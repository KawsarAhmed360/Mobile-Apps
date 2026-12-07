import { Capacitor, registerPlugin } from '@capacitor/core';

type PhotoPrediction = { label: string; score: number };
const classifier = registerPlugin<{ classify(input: { rgb: string }): Promise<PhotoPrediction> }>('ProductPhotoClassifier');
export const productPhotoInputSize = 224;
const minimumScore = 0.4;
const categoryLabels = {
  Produce: [
    'head cabbage', 'broccoli', 'cauliflower', 'zucchini', 'spaghetti squash', 'acorn squash', 'butternut squash',
    'cucumber', 'artichoke', 'bell pepper', 'cardoon', 'mushroom', 'granny smith', 'strawberry', 'orange', 'lemon',
    'fig', 'pineapple', 'banana', 'jackfruit', 'custard apple', 'pomegranate',
  ],
  Bakery: ['french loaf', 'bagel'],
  Dairy: ['ice cream'],
  Snacks: ['pretzel', 'ice lolly'],
  Groceries: ['chocolate sauce'],
  Beverages: ['water bottle', 'espresso', 'eggnog', 'beer bottle', 'beer glass', 'red wine', 'wine bottle'],
  'Personal care': ['sunscreen', 'lotion'],
  Household: ['broom', 'bucket', 'frying pan', 'iron', 'paper towel', 'pillow', 'soap dispenser', 'toilet tissue'],
  Stationery: ['ballpoint', 'envelope', 'notebook', 'pencil box', 'pencil sharpener', 'rubber eraser'],
};
const categoryByLabel = new Map(Object.entries(categoryLabels).flatMap(([category, labels]) =>
  labels.map(label => [label, category] as const)));

export function suggestedCategoryFor({ label, score }: PhotoPrediction) {
  if (!Number.isFinite(score) || score < minimumScore || score > 1) return null;
  const category = categoryByLabel.get(label.trim().toLowerCase());
  return category ? { category, label, score } : null;
}

async function decodePhoto(file: File) {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read this photo.'));
    reader.readAsDataURL(file);
  });
  const image = new Image();
  image.src = dataUrl;
  await image.decode().catch(() => {
    throw new Error('Could not open this photo. Try another JPG, PNG or WebP image.');
  });
  return image;
}

export async function suggestProductPhotoCategory(file: File) {
  const imageSize = productPhotoInputSize;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || !file.size || file.size > 5 * 1024 * 1024) {
    throw new Error('Choose a JPG, PNG or WebP photo up to 5 MB.');
  }
  const image = await decodePhoto(file);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = imageSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not prepare the photo.');
  const { naturalWidth: width, naturalHeight: height } = image;
  const side = Math.min(width, height);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, imageSize, imageSize);
  ctx.drawImage(image, (width - side) / 2, (height - side) / 2, side, side, 0, 0, imageSize, imageSize);
  const rgba = ctx.getImageData(0, 0, imageSize, imageSize).data;
  const rgb = new Uint8Array(imageSize * imageSize * 3);
  for (let pixel = 0; pixel < imageSize * imageSize; pixel++) {
    const source = pixel * 4;
    const target = pixel * 3;
    rgb[target] = rgba[source];
    rgb[target + 1] = rgba[source + 1];
    rgb[target + 2] = rgba[source + 2];
  }
  if (!import.meta.env.SMARTSHOP_NATIVE_PREVIEW && Capacitor.getPlatform() === 'web') {
    const { classifyProductPhotoInBrowser } = await import('./product-photo-browser');
    return suggestedCategoryFor(await classifyProductPhotoInBrowser(rgb));
  }
  const chunks: string[] = [];
  for (let start = 0; start < rgb.length; start += 8192) {
    chunks.push(String.fromCharCode(...rgb.subarray(start, start + 8192)));
  }
  return suggestedCategoryFor(await classifier.classify({ rgb: btoa(chunks.join('')) }));
}
