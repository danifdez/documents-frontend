import { expect, it } from 'vitest';
import { passageLinks } from '@/components/resources/passageLinks';

const original = '<article data-page="8"><p>Shaded   route</p><p>Sensor</p></article><p data-page="9">Sensor</p>';
const translation = '<article data-page="8"><p>Ruta con sombra</p><p>Sensor</p></article><p data-page="9">Sensor</p>';

it('links only an unambiguous original or aligned translation to its page', () => {
  const links = passageLinks(original, translation);
  const passage = { sourcePage: 8, quote: 'Shaded route' };
  expect(links.get('Shaded route')).toEqual(passage);
  expect(links.get('Ruta con sombra')).toEqual(passage);
  expect(links.has('Sensor')).toBe(false);
  expect(links.has('Shaded')).toBe(false);
});

it('does not guess pages from position, invalid metadata or changed structure', () => {
  expect(passageLinks('<p>Unmarked</p><p data-page="0">Invalid</p>').size).toBe(0);
  for (const html of [translation.replace('"8"', '"7"'), translation.slice(0, -27), translation.replace('<p>', '<h2>')]) {
    expect(passageLinks(original, html).has('Ruta con sombra')).toBe(false);
  }
});

it('drops a translation that conflicts with a different original quote', () => {
  const links = passageLinks('<div data-page="8"><p>Park</p><p>Plaza</p></div>',
    '<div data-page="8"><p>Plaza</p><p>Square</p></div>');
  expect(links.has('Plaza')).toBe(false);
  expect(links.get('Square')?.quote).toBe('Plaza');
});
