const test = require('node:test');
const assert = require('node:assert/strict');
const { agePriorityReason } = require('../src/queuePriority');

test('age priority applies the 60-year and under-6 cutoffs on the birthday', () => {
  assert.equal(agePriorityReason('1966-11-04', '2026-11-04'), 'ELDERLY');
  assert.equal(agePriorityReason('1966-11-05', '2026-11-04'), null);
  assert.equal(agePriorityReason('2020-11-05', '2026-11-04'), 'CHILD');
  assert.equal(agePriorityReason('2020-11-04', '2026-11-04'), null);
});

test('age priority ignores missing, malformed, and future dates of birth', () => {
  assert.equal(agePriorityReason(null, '2026-11-04'), null);
  assert.equal(agePriorityReason(null, '2040-11-04'), null);
  assert.equal(agePriorityReason('not-a-date', '2026-11-04'), null);
  assert.equal(agePriorityReason('2026-11-05', '2026-11-04'), null);
});
