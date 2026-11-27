import type { MarketplaceArea } from '@/config/catalog';

const MATCHERS: Array<[MarketplaceArea, RegExp]> = [
  ['ijebu-ode', /ijebu/i],
  ['ijagun', /ijagun|tasued/i],
];

export function serviceAreas(area: string, locations: string[]): MarketplaceArea[] {
  const text = [area, ...locations].join(' ');
  const found = MATCHERS.filter(([, pattern]) => pattern.test(text)).map(([key]) => key);
  return found.length > 0 ? found : ['ijebu-ode'];
}
