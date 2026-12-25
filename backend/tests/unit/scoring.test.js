const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  isLegalExtrasType,
  formatOvers,
  calculateRunRate,
  computeScoreSnapshot,
} = require('../../src/utils/overs');

describe('Unit: Score & Legal-Ball Rules', () => {
  it('Distinguishes legal deliveries from wides and no-balls', () => {
    assert.equal(isLegalExtrasType('none'), true);
    assert.equal(isLegalExtrasType('bye'), true);
    assert.equal(isLegalExtrasType('leg_bye'), true);
    assert.equal(isLegalExtrasType('wide'), false);
    assert.equal(isLegalExtrasType('no_ball'), false);
  });

  it('Formats overs and calculates run rate from legal balls', () => {
    assert.equal(formatOvers(0), '0.0');
    assert.equal(formatOvers(6), '1.0');
    assert.equal(formatOvers(14), '2.2');
    assert.equal(calculateRunRate(10, 0), 0);
    assert.equal(calculateRunRate(24, 12), 12);
  });

  it('Computes score snapshot ignoring illegal deliveries in legalBalls', () => {
    const balls = [
      { runs: { total: 4 }, isWicket: false, isLegalDelivery: true },
      { runs: { total: 1 }, isWicket: false, isLegalDelivery: false }, // wide
      { runs: { total: 0 }, isWicket: true, isLegalDelivery: true },
      { runs: { total: 2 }, isWicket: false, isLegalDelivery: false }, // no-ball
    ];
    const snap = computeScoreSnapshot(balls);
    assert.deepEqual(snap, {
      runs: 7,
      wickets: 1,
      legalBalls: 2,
      overs: '0.2',
      runRate: 21,
    });
  });
});
