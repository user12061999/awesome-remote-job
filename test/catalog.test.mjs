import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseCatalog } from '../scripts/catalog.mjs';
import { filterEntries, readState, stateToSearch, normalize } from '../assets/domain.mjs';

test('imports only supported resource sections and preserves tool subsections', () => {
  const entries = parseCatalog(`
## Table of Contents
- [Unrelated](https://example.com/toc)
## Job boards
1. [Python Board](https://example.com/jobs) - Remote Python opportunities.
## Tools
#### Communication
1. [Video Tool](https://example.com/video) - Talk with your team.
#### Others
1. [Focus Tool](https://example.com/focus) - Focus timer.
## License
1. [License](https://example.com/license)
`);
  assert.equal(entries.length, 3);
  assert.equal(entries[0].type, 'board');
  assert.ok(entries[0].categories.includes('engineering'));
  assert.equal(entries[1].subsection, 'Communication');
  assert.equal(entries[2].subsection, 'Others');
});

test('repairs the source URL typo and rejects non-web and malformed destinations', () => {
  const entries = parseCatalog(`
## Job boards
1. [Fixed](https//devtooljobs.com/) - Developer roles.
1. [Script](javascript:alert(1)) - Invalid.
1. [Data](data:text/html,hello) - Invalid.
1. [File](file:///C:/secret) - Invalid.
1. [Malformed](https://) - Invalid.
1. [Relative](/jobs) - Invalid.
1. [HTTP](http://example.com/) - Public web source.
`);
  assert.deepEqual(entries.map((entry) => entry.url), ['https://devtooljobs.com/', 'http://example.com/']);
});

test('deduplicates equivalent URLs within a type while keeping IDs stable across reordering', () => {
  const entries = parseCatalog(`
## Job boards
1. [First](https://example.com/jobs/)
1. [Duplicate](https://example.com/jobs)
1. [Second](https://other.example/)
## Companies with "remote DNA"
1. [Company](https://example.com/jobs)
`);
  assert.equal(entries.length, 3);
  assert.equal(new Set(entries.map((entry) => entry.id)).size, 3);
  const reordered = parseCatalog(`## Job boards\n1. [Second](https://other.example/)\n1. [First](https://example.com/jobs/)`);
  assert.equal(entries[0].id, reordered[1].id);
  assert.equal(entries[1].id, reordered[0].id);
});

test('cleans Markdown descriptions and supplies usable fallbacks', () => {
  const entries = parseCatalog(`
## Job boards
1. [Developer Source](https://example.com/) – Use **Remote** and [filters](https://example.com/filter).
## Companies with "remote DNA"
1. [Empty](https://empty.example/) - .
`);
  assert.equal(entries[0].description, 'Use Remote and filters.');
  assert.ok(entries[1].description.includes('Empty'));
  assert.ok(!entries[1].description.includes('undefined'));
});

const fixtures = parseCatalog(`
## Job boards
1. [Python Worldwide](https://python.example/) - Python developer jobs. Work from anywhere.
1. [Design Europe](https://design.example/) - Design jobs in Europe.
1. [AI Data US](https://data.example/) - AI and data jobs. US only.
## Job boards aggregators
1. [Python Aggregate](https://aggregate.example/) - Python jobs in Europe.
## Companies with "remote DNA"
1. [Python Company](https://company.example/) - Python developer. Globally distributed team.
## Interviewing
1. [Practice](https://practice.example/) - Coding interview exercises.
`);

test('combines scope, all search words, category, region, and source type', () => {
  const state = { ...readState(), query: 'python', category: 'engineering', region: 'worldwide', type: 'board' };
  assert.deepEqual(filterEntries(fixtures, state).map((entry) => entry.name), ['Python Worldwide']);
  assert.equal(filterEntries(fixtures, { ...state, region: 'europe' }).length, 0);
  assert.equal(filterEntries(fixtures, { ...state, query: 'python missing' }).length, 0);
  assert.deepEqual(filterEntries(fixtures, { ...state, scope: 'companies', type: '' }).map((entry) => entry.name), ['Python Company']);
});

test('search accepts Vietnamese with or without accents and finds source sections', () => {
  assert.equal(normalize('THIẾT KẾ ĐẸP'), 'thiet ke dep');
  const state = readState();
  assert.equal(filterEntries(fixtures, { ...state, query: 'THIẾT KẾ' })[0].name, 'Design Europe');
  assert.equal(filterEntries(fixtures, { ...state, query: 'thiet ke' })[0].name, 'Design Europe');
  assert.equal(filterEntries(fixtures, { ...state, scope: 'resources', query: 'phong van' })[0].name, 'Practice');
});

test('saved scope only includes saved resources, then applies remaining filters', () => {
  const saved = new Set([fixtures[0].id, fixtures[4].id]);
  assert.equal(filterEntries(fixtures, { ...readState(), scope: 'saved' }, saved).length, 2);
  assert.equal(filterEntries(fixtures, { ...readState(), scope: 'saved', type: 'company' }, saved)[0].name, 'Python Company');
  assert.equal(filterEntries(fixtures, { ...readState(), scope: 'saved' }, new Set()).length, 0);
});

test('sorts alphabetically in both directions without changing source data', () => {
  const originalOrder = fixtures.map((entry) => entry.id);
  const ascending = filterEntries(fixtures, { ...readState(), sort: 'az' });
  const descending = filterEntries(fixtures, { ...readState(), sort: 'za' });
  assert.deepEqual(ascending.map((entry) => entry.id), descending.map((entry) => entry.id).reverse());
  assert.deepEqual(fixtures.map((entry) => entry.id), originalOrder);
});

test('shareable URLs round-trip and unknown filter values fall back safely', () => {
  const state = { scope: 'saved', query: 'c# & thiết kế', category: 'engineering', region: 'europe', type: 'company', sort: 'za' };
  assert.deepEqual(readState(stateToSearch(state)), state);
  assert.deepEqual(readState('?scope=unknown&category=bad&region=bad&type=bad&sort=bad'), readState());
  assert.equal(readState(`?q=${'x'.repeat(500)}`).query.length, 200);
  assert.equal(stateToSearch(readState()), '');
});

test('the actual README produces a complete, unique directory with safe destinations', async () => {
  const markdown = await readFile(new URL('../README.md', import.meta.url), 'utf8');
  const entries = parseCatalog(markdown);
  assert.ok(entries.length > 400);
  assert.equal(new Set(entries.map((entry) => entry.id)).size, entries.length);
  for (const type of ['board', 'aggregator', 'company', 'resource']) {
    assert.ok(entries.some((entry) => entry.type === type));
  }
  for (const entry of entries) {
    assert.match(entry.url, /^https?:\/\//);
    assert.ok(entry.name && entry.description && entry.domain);
    assert.ok(Array.isArray(entry.categories) && Array.isArray(entry.regions));
  }
  assert.ok(entries.some((entry) => entry.name === 'devtooljobs' && entry.url === 'https://devtooljobs.com/'));
});
