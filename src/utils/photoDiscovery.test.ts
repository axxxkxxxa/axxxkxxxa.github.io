import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWorksFromGlob,
  comparePhotoStems,
  parsePhotoFilePath,
} from './photoDiscovery';

test('parsePhotoFilePath extracts category and stem cleanly', () => {
  assert.deepEqual(parsePhotoFilePath('/src/photos/close-focus/1.jpg'), {
    category: 'close-focus',
    stem: '1',
    key: 'close-focus/1',
  });
  assert.deepEqual(parsePhotoFilePath('/src/photos/fantasy/10.webp'), {
    category: 'fantasy',
    stem: '10',
    key: 'fantasy/10',
  });
  assert.equal(parsePhotoFilePath('/src/photos/unknown/1.jpg'), null);
});

test('comparePhotoStems sorts 1..10 numerically rather than alphabetically', () => {
  const stems = ['10', '2', '1', '9', '3'];
  stems.sort(comparePhotoStems);
  assert.deepEqual(stems, ['1', '2', '3', '9', '10']);
});

test('buildWorksFromGlob groups photos by folder, sorts 1..10, and merges optional captions', () => {
  const globMap = {
    '/src/photos/close-focus/10.jpg': '/assets/10.jpg',
    '/src/photos/close-focus/2.jpg': '/assets/2.jpg',
    '/src/photos/close-focus/1.jpg': '/assets/1.jpg',
    '/src/photos/outdoor/1.webp': '/assets/out1.webp',
    '/src/photos/fantasy/1.jpg': '/assets/fan1.jpg',
  };

  const result = buildWorksFromGlob(globMap, {
    'close-focus/1': {
      title: 'STILLNESS NO. IV',
      subtitle: 'Still life, Linen & ceramic',
      location: 'Paris',
      year: '2026',
    },
  });

  assert.deepEqual(
    result['close-focus'].map((w) => w.orderKey),
    ['1', '2', '10']
  );
  assert.equal(result['close-focus'][0].title, 'STILLNESS NO. IV');
  // Uncaptioned photos stay clean (no ugly "10.jpg" raw title)
  assert.equal(result['close-focus'][2].title, '');
  assert.equal(result.outdoor.length, 1);
  assert.equal(result.fantasy.length, 1);
});

test('comparePhotoStems sorts descriptive SEO slugs with numeric prefixes 01..10 in exact order', () => {
  const stems = [
    '10-editorial-still-life-heirloom-tomatoes-wooden-spoons-karina-aleksandrova',
    '02-fine-art-still-life-smoked-fish-antique-plate-axxxkxxxa',
    '01-food-still-life-raw-egg-yolk-carton-karina-aleksandrova-axxxkxxxa',
    '07-award-winning-food-still-life-egg-yolks-silver-spoons-axxxkxxxa',
  ];
  stems.sort(comparePhotoStems);
  assert.deepEqual(
    stems.map((s) => s.slice(0, 2)),
    ['01', '02', '07', '10']
  );
});
