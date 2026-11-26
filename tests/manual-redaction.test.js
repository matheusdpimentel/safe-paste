import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitize, rebaseManualRanges } from '../src/sanitize.js';

test('manual selections replace only selected occurrences and preserve original offsets', () => {
  const source = 'Invented Ada and Invented Ada';
  const result = sanitize(source, {}, [{ start: 0, end: 12 }, { start: 17, end: 29 }]);
  assert.equal(result.text, '[REDACTED] and [REDACTED]');
  assert.deepEqual(result.hits.map(hit => hit.original), ['Invented Ada', 'Invented Ada']);
  assert.equal(sanitize(source, {}, [{ start: 0, end: 12 }]).text, '[REDACTED] and Invented Ada');
  assert.equal(sanitize(source).text, source);
});

test('overlapping manual selections union with entire automatic matches', () => {
  const source = 'Contact: synthetic@example.invalid';
  const result = sanitize(source, {}, [{ start: 0, end: 12 }, { start: 2, end: 5 }]);
  assert.equal(result.text, '[REDACTED]');
  assert.equal(result.hits.length, 1);
  assert.equal(result.hits[0].original, source);
  assert.equal(sanitize('abc def', {}, [{ start: 0, end: 4 }, { start: 2, end: 7 }]).text, '[REDACTED]');
});

test('invalid manual ranges are ignored', () => {
  assert.equal(sanitize('safe', {}, [{ start: -1, end: 2 }, { start: 0, end: 8 }, { start: 1, end: 1 }, { start: 0.5, end: 3 }]).text, 'safe');
});

test('manual ranges follow typing, replacement, deletion and insertion at boundaries', () => {
  const ranges = [{ start: 2, end: 5 }];
  for (const [before, after, expected] of [
    ['abXYZcd', '!abXYZcd', [{ start: 3, end: 6 }]],
    ['abXYZcd', 'abXQYZcd', [{ start: 2, end: 6 }]],
    ['abXYZcd', 'abQcd', [{ start: 2, end: 3 }]],
    ['abXYZcd', 'abcd', []],
    ['abXYZcd', 'ab!XYZcd', [{ start: 3, end: 6 }]],
    ['abXYZcd', 'abXYZ!cd', ranges],
    ['abXYZcd', 'abXYZcd!', ranges],
  ]) assert.deepEqual(rebaseManualRanges(before, after, ranges), expected);
});

test('progressive typing inside manual selections remains concealed', () => {
  let before = 'aXZb', ranges = [{ start: 1, end: 3 }];
  for (const after of ['aXY Zb', 'aXY SECRETZb', 'aXY SECRET_123Zb']) {
    ranges = rebaseManualRanges(before, after, ranges);
    assert.equal(sanitize(after, {}, ranges).text, 'a[REDACTED]b');
    before = after;
  }
});
