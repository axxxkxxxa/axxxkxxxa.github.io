import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPortfolioPath,
  parsePortfolioRoute,
  resolveRouteSeoMetadata,
} from './seoRouting';

test('parsePortfolioRoute maps clean URLs and trailing slashes to exact views', () => {
  assert.deepEqual(parsePortfolioRoute('/'), {
    activeView: 'cover',
    category: 'close-focus',
  });
  assert.deepEqual(parsePortfolioRoute('/close-focus/'), {
    activeView: 'gallery',
    category: 'close-focus',
  });
  assert.deepEqual(parsePortfolioRoute('/outdoor'), {
    activeView: 'gallery',
    category: 'outdoor',
  });
  assert.deepEqual(parsePortfolioRoute('/FANTASY/'), {
    activeView: 'gallery',
    category: 'fantasy',
  });
  assert.deepEqual(parsePortfolioRoute('/info'), {
    activeView: 'info',
    category: 'close-focus',
  });
  assert.deepEqual(parsePortfolioRoute('/unknown-path'), {
    activeView: 'cover',
    category: 'close-focus',
  });
});

test('buildPortfolioPath constructs 5 clean canonical URLs including /close-focus', () => {
  assert.equal(
    buildPortfolioPath({ activeView: 'cover', category: 'close-focus' }),
    '/'
  );
  assert.equal(
    buildPortfolioPath({ activeView: 'gallery', category: 'close-focus' }),
    '/close-focus'
  );
  assert.equal(
    buildPortfolioPath({ activeView: 'gallery', category: 'outdoor' }),
    '/outdoor'
  );
  assert.equal(
    buildPortfolioPath({ activeView: 'gallery', category: 'fantasy' }),
    '/fantasy'
  );
  assert.equal(
    buildPortfolioPath({ activeView: 'info', category: 'outdoor' }),
    '/info'
  );
});

test('resolveRouteSeoMetadata produces concise titles, descriptions, distinct h1s, and canonical URLs', () => {
  const home = resolveRouteSeoMetadata({
    activeView: 'cover',
    category: 'close-focus',
  });
  assert.equal(home.canonicalUrl, 'https://axxxkxxxa.com/');
  assert.ok(home.title.includes('AxxxKxxxA'));
  assert.ok(home.title.includes('Karina Aleksandrova'));
  assert.ok(home.title.length >= 30 && home.title.length <= 60);
  assert.ok(home.description.length >= 120 && home.description.length <= 175);
  assert.ok(home.description.includes('PhotoVogue'));
  assert.equal(home.description.includes('35AWARDS'), false);

  const closeFocus = resolveRouteSeoMetadata({
    activeView: 'gallery',
    category: 'close-focus',
  });
  assert.equal(closeFocus.canonicalUrl, 'https://axxxkxxxa.com/close-focus');
  assert.ok(closeFocus.title.includes('Close Focus'));

  const info = resolveRouteSeoMetadata({
    activeView: 'info',
    category: 'close-focus',
  });
  assert.equal(info.canonicalUrl, 'https://axxxkxxxa.com/info');
  assert.ok(info.description.toLowerCase().includes('prints'));
  assert.equal(info.description.includes('35AWARDS'), false);

  const outdoor = resolveRouteSeoMetadata({
    activeView: 'gallery',
    category: 'outdoor',
  });
  assert.equal(outdoor.canonicalUrl, 'https://axxxkxxxa.com/outdoor');

  const fantasy = resolveRouteSeoMetadata({
    activeView: 'gallery',
    category: 'fantasy',
  });
  assert.equal(fantasy.canonicalUrl, 'https://axxxkxxxa.com/fantasy');
  assert.equal(fantasy.description.includes('35AWARDS'), false);

  const uniqueHeadings = new Set([
    home.heading,
    closeFocus.heading,
    outdoor.heading,
    fantasy.heading,
    info.heading,
  ]);
  assert.equal(uniqueHeadings.size, 5);
});
