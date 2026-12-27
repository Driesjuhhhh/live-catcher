// Run: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseChannel, isStreamTab, pointsGain } from './lib.js';

test('parseChannel', () => {
  for (const input of ['Shroud', ' @shroud ', 'twitch.tv/shroud', 'https://www.twitch.tv/Shroud/videos?x=1']) {
    assert.equal(parseChannel(input), 'shroud', input);
  }
  for (const input of ['', 'a b', 'https://evil.com/x', 'x'.repeat(26)]) {
    assert.equal(parseChannel(input), null, input);
  }
});

test('isStreamTab', () => {
  const t = (url) => isStreamTab(url, 'shroud');
  assert.ok(t('https://www.twitch.tv/shroud'));
  assert.ok(t('https://www.twitch.tv/shroud?x=1'));
  assert.ok(t('https://www.twitch.tv/other?referrer=raid'));
  assert.ok(!t('https://www.twitch.tv/other'));
  assert.ok(!t('https://www.twitch.tv/shroud/videos'));
  assert.ok(!t('https://evil.com/shroud'));
  assert.ok(!t(undefined));
});

test('pointsGain', () => {
  assert.equal(pointsGain(undefined, 500), 0); // first reading is the baseline
  assert.equal(pointsGain(500, 510), 10);
  assert.equal(pointsGain(500, 100), 0); // spent
});
