import type { Shop } from './types.js';

export type CrystalSection = {
  title: string;
  description?: string;
  columns: string[];
  rows: string[][];
};

export type CrystalReport = {
  shop: Shop;
  owner: string;
  from: string;
  to: string;
  generatedAt: string;
  totals: { label: string; value: string }[];
  sections: CrystalSection[];
  sapAvailable: boolean;
};

const dhakaTimestamp = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Dhaka', dateStyle: 'medium', timeStyle: 'short',
});

export function crystalGeneratedTime(generatedAt: string) {
  return dhakaTimestamp.format(new Date(generatedAt));
}

export function crystalShopDetails({ shop, owner }: CrystalReport) {
  return [
    { label: 'Owner', value: owner },
    { label: 'Address', value: shop.address },
    { label: 'Phone', value: shop.phone },
    { label: 'Email', value: shop.email },
    { label: 'Opening hours', value: shop.openingHours },
    { label: 'Map coordinates', value: shop.latitude !== null && shop.longitude !== null ? `${shop.latitude}, ${shop.longitude}` : '' },
  ].filter(item => item.value);
}
