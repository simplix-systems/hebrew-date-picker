// Global configuration, dates helpers and leap-year stepping.
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  setGlobalConfig, getGlobalConfig, resetGlobalConfig,
  splitDateTime, sameHebMonthInYear, getHoliday, getParasha, buildYear, hebToGreg, toISO
} from '../lib-cjs/core/index.js';
import { createRequire } from 'node:module';

afterEach(resetGlobalConfig);

test('one configuration for every copy of the library on the page', () => {
  const require = createRequire(import.meta.url);
  const path = require.resolve('../lib-cjs/core/config.js');
  delete require.cache[path];
  const copy = require(path); // what a second bundle (…/vue, …/react) gets
  setGlobalConfig({ calendar: 'gregorian' });
  assert.equal(copy.getGlobalConfig().calendar, 'gregorian');
  copy.resetGlobalConfig();
  assert.equal(getGlobalConfig().calendar, 'hebrew');
});

test('setGlobalConfig does not modify the object it is given', () => {
  const mine = { calendar: 'gregorian', labels: { today: 'X' } };
  setGlobalConfig(mine);
  assert.deepEqual(mine, { calendar: 'gregorian', labels: { today: 'X' } });
});

test('reset restores exactly the initial settings', () => {
  const initial = getGlobalConfig();
  setGlobalConfig({ outsideDays: false, headerBorder: false, lang: 'en', labels: { today: 'X' } });
  resetGlobalConfig();
  assert.deepEqual(getGlobalConfig(), initial);
  assert.equal(initial.outsideDays, true);
});

test('splitDateTime accepts what servers send, in local time', () => {
  assert.deepEqual(splitDateTime('2026-06-10'), { date: '2026-06-10', time: '' });
  assert.deepEqual(splitDateTime('2026-06-10 17:45'), { date: '2026-06-10', time: '17:45:00' });
  assert.deepEqual(splitDateTime('2026-06-10T17:45:09.000'), { date: '2026-06-10', time: '17:45:09' });
  const utc = '2026-06-09T21:00:00.000000Z';
  assert.equal(splitDateTime(utc).date, toISO(new Date(utc)));
  assert.deepEqual(splitDateTime('nonsense'), { date: '', time: '' });
});

test('the same Hebrew month in another year: Adar ↔ Adar II, Adar I → Adar', () => {
  assert.equal(sameHebMonthInYear(5787, 'Adar').num, 'Adar II');
  assert.equal(sameHebMonthInYear(5786, 'Adar II').num, 'Adar');
  assert.equal(sameHebMonthInYear(5786, 'Adar I').num, 'Adar');
  assert.equal(sameHebMonthInYear(5786, 'Sivan').num, 'Sivan');
});

test('17 Tammuz, and all eight days of Chanukah in short and long Kislev years', () => {
  assert.match(getHoliday(new Date(2026, 6, 2)).name, /תמוז/);
  for (const year of [5784, 5785, 5786, 5787]) {
    const first = hebToGreg(year, 'Kislev', 25);
    const names = Array.from({ length: 9 }, (_, i) =>
      getHoliday(new Date(first.getFullYear(), first.getMonth(), first.getDate() + i))?.name ?? ''
    );
    assert.equal(names.filter((n) => n.includes('חנוכה')).length, 8, `${year}: ${names}`);
  }
});
