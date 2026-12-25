const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  VALID_BUCKETS,
  getBucketForRuns,
  calculatePredictionPoints,
} = require('../../src/services/prediction.service');

describe('Unit: Prediction Buckets & Scoring', () => {
  it('Maps run totals to the correct prediction bucket', () => {
    assert.deepEqual(VALID_BUCKETS, ['0-5', '6-10', '11+']);
    assert.equal(getBucketForRuns(0), '0-5');
    assert.equal(getBucketForRuns(5), '0-5');
    assert.equal(getBucketForRuns(6), '6-10');
    assert.equal(getBucketForRuns(10), '6-10');
    assert.equal(getBucketForRuns(11), '11+');
    assert.equal(getBucketForRuns(24), '11+');
  });

  it('Awards 10 for exact, 3 for adjacent, and 0 for non-adjacent buckets', () => {
    assert.equal(calculatePredictionPoints('0-5', 4), 10);
    assert.equal(calculatePredictionPoints('0-5', 8), 3);
    assert.equal(calculatePredictionPoints('0-5', 14), 0);

    assert.equal(calculatePredictionPoints('6-10', 7), 10);
    assert.equal(calculatePredictionPoints('6-10', 3), 3);
    assert.equal(calculatePredictionPoints('6-10', 12), 3);

    assert.equal(calculatePredictionPoints('11+', 15), 10);
    assert.equal(calculatePredictionPoints('11+', 9), 3);
    assert.equal(calculatePredictionPoints('11+', 2), 0);
  });
});
