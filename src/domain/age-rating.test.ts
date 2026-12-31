import { describe, expect, it } from 'vitest';
import { contrast } from '@/test/contrast';
import { AGE_LABELS, ageLabel } from './age-rating';

describe('ageLabel', () => {
  it.each([
    ['FSK-0', '', '#ffffff'],
    ['FSK-6', '', '#fee800'],
    ['FSK-12', '', '#23b14d'],
    ['FSK-16', '', '#00a4e1'],
    ['FSK-18', '', '#ed1b24'],
    ['FSK 12', '', '#23b14d'],
    ['USK 16', '', '#00a4e1'],
    ['DE-6', '', '#fee800'],
    ['GB-12A', '', '#ff7d13'],
    ['UK:15', '', '#fb4f93'],
    ['ES-7/i', '', '#008ed6'],
    ['IT-VM14', '', '#e95227'],
    ['AU-MA 15+', '', '#ff0000'],
    ['BR-A14', '', '#f58220'],
    // Without a country, the one chosen on the server counts.
    ['ab 16', 'DE', '#00a4e1'],
    ['18', 'de', '#ed1b24'],
    ['18', 'ES', '#e8112d'],
    ['PG', 'GB', '#fbad00'],
    ['PG', 'CA', '#01a5d5'],
    // A rating's own country counts more.
    ['GB-18', 'DE', '#dc0a0a'],
  ])('%s on a server set to "%s" is %s', (rating, country, background) => {
    expect(ageLabel(rating, country)?.background).toBe(background);
  });

  it.each(['PG-13', 'TV-14', 'NC-17', 'R', 'NL-16', 'US:PG-13', 'FSK-21', 'NR', '16+ (de)', ''])(
    'leaves "%s" without a color',
    (rating) => {
      expect(ageLabel(rating)).toBeUndefined();
      expect(ageLabel(rating, 'US')).toBeUndefined();
      expect(ageLabel(rating, 'DE')).toBeUndefined();
    },
  );

  const all = Object.entries(AGE_LABELS).flatMap(([country, labels = {}]) =>
    Object.entries(labels).map(([name, background = '']) => [`${country}-${name}`, background]),
  );
  it.each(all)('%s is found and easy to read', (rating = '', background = '') => {
    const label = ageLabel(rating);
    expect(label?.background).toBe(background);
    expect(contrast(label?.color ?? '', background)).toBeGreaterThanOrEqual(4.5);
  });
});
