// Run with: node --test tests/helpers.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const code = html.match(/<script id="helpers">([\s\S]*?)<\/script>/)[1];
const h = vm.runInNewContext(code + `
;({ esc, ytUrl, parseDur, fmtDur, parseChannelInput, isShort, visibleVideos, findNextUnwatched, addVideoIds })`);

test('parseDur reads ISO 8601 durations', () => {
  assert.equal(h.parseDur('PT45S'), 45);
  assert.equal(h.parseDur('PT12M3S'), 723);
  assert.equal(h.parseDur('PT1H2M3S'), 3723);
  assert.equal(h.parseDur('P1DT1H'), 90000);
  assert.equal(h.parseDur('P0D'), 0);
  assert.equal(h.parseDur(undefined), 0);
});

test('fmtDur formats seconds as m:ss or h:mm:ss', () => {
  assert.equal(h.fmtDur(0), '');
  assert.equal(h.fmtDur(5), '0:05');
  assert.equal(h.fmtDur(723), '12:03');
  assert.equal(h.fmtDur(3723), '1:02:03');
});

test('esc escapes HTML special characters', () => {
  assert.equal(h.esc(`<a href="x">Tom's & co</a>`), '&lt;a href=&quot;x&quot;&gt;Tom&#39;s &amp; co&lt;/a&gt;');
});

test('ytUrl adds a start time only when given', () => {
  assert.equal(h.ytUrl('abcdefghijk'), 'https://www.youtube.com/watch?v=abcdefghijk');
  assert.equal(h.ytUrl('abcdefghijk', 90), 'https://www.youtube.com/watch?v=abcdefghijk&t=90s');
});

test('parseChannelInput understands ids, handles and URLs', () => {
  const id = 'UC8wIqZCt9h6uJbOBCQVuUmg';
  assert.deepEqual({ ...h.parseChannelInput(id) }, { id });
  assert.deepEqual({ ...h.parseChannelInput(`https://www.youtube.com/channel/${id}/videos`) }, { id });
  assert.deepEqual({ ...h.parseChannelInput('@twoodfrd') }, { forHandle: '@twoodfrd' });
  assert.deepEqual({ ...h.parseChannelInput(' twoodfrd ') }, { forHandle: '@twoodfrd' });
  assert.deepEqual({ ...h.parseChannelInput('https://www.youtube.com/@twoodfrd/videos') }, { forHandle: '@twoodfrd' });
  assert.deepEqual({ ...h.parseChannelInput('https://www.youtube.com/@caf%C3%A9') }, { forHandle: '@café' });
  assert.deepEqual({ ...h.parseChannelInput('https://www.youtube.com/user/someone') }, { forUsername: 'someone' });
  assert.deepEqual({ ...h.parseChannelInput('https://www.youtube.com/c/Custom') }, { forHandle: '@Custom' });
});

test('isShort treats 1 to 180 seconds as short and unknown durations as not', () => {
  assert.equal(h.isShort({ dur: 0 }), false);
  assert.equal(h.isShort({ dur: 60 }), true);
  assert.equal(h.isShort({ dur: 180 }), true);
  assert.equal(h.isShort({ dur: 181 }), false);
});

test('visibleVideos hides short videos only when asked', () => {
  const vids = [{ id: 'a', dur: 30 }, { id: 'b', dur: 600 }, { id: 'c', dur: 0 }];
  assert.deepEqual(h.visibleVideos(vids, false).map(v => v.id), ['a', 'b', 'c']);
  assert.deepEqual(h.visibleVideos(vids, true).map(v => v.id), ['b', 'c']);
});

test('findNextUnwatched picks the next unwatched video after the current one', () => {
  const list = ['a', 'b', 'c', 'd'].map(id => ({ id }));
  assert.equal(h.findNextUnwatched(list, {}, null).id, 'a');
  assert.equal(h.findNextUnwatched(list, { a: 1, b: 1 }, null).id, 'c');
  assert.equal(h.findNextUnwatched(list, { c: 1 }, 'b').id, 'd');
  assert.equal(h.findNextUnwatched(list, {}, 'unknown').id, 'a');
});

test('findNextUnwatched wraps round to earlier gaps and returns undefined when all watched', () => {
  const list = ['a', 'b', 'c'].map(id => ({ id }));
  assert.equal(h.findNextUnwatched(list, { b: 1, c: 1 }, 'c').id, 'a');
  assert.equal(h.findNextUnwatched(list, { a: 1, b: 1, c: 1 }, 'b'), undefined);
});

test('addVideoIds finds ids in Takeout HTML and JSON', () => {
  const htmlHistory = 'Watched <a href="https://www.youtube.com/watch?v=JK0duhf1pek">Mid-60&#39;s Mustang!</a>'
    + '<a href="https://www.youtube.com/watch?v=abc_DEF-123">x</a>';
  const jsonHistory = '[{"titleUrl": "https://www.youtube.com/watch?v\\u003dXYZ-abc_987"}]';
  assert.deepEqual([...h.addVideoIds(htmlHistory, new Set())], ['JK0duhf1pek', 'abc_DEF-123']);
  assert.deepEqual([...h.addVideoIds(jsonHistory, new Set())], ['XYZ-abc_987']);
});

test('addVideoIds ignores channel links and adds to an existing set without duplicates', () => {
  const ids = new Set(['JK0duhf1pek']);
  h.addVideoIds('<a href="https://www.youtube.com/channel/UC8wIqZCt9h6uJbOBCQVuUmg">twoodfrd</a>'
    + '<a href="https://www.youtube.com/watch?v=JK0duhf1pek">again</a>', ids);
  assert.deepEqual([...ids], ['JK0duhf1pek']);
});
