import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyScore,
  computeWeeklyRankings,
  DEFAULT_EMULATION_CONFIG,
} from './emulation';

test('classifyScore follows default thresholds', () => {
  assert.equal(classifyScore(9.5), 'Xuất sắc');
  assert.equal(classifyScore(9.0), 'Xuất sắc');
  assert.equal(classifyScore(7.0), 'Tốt');
  assert.equal(classifyScore(5.0), 'Đạt');
  assert.equal(classifyScore(4.99), 'Chưa đạt');
});

test('computeWeeklyRankings deduplicates linked records and ranks accurately', () => {
  const results = computeWeeklyRankings(
    [
      {
        teamId: 1,
        teamName: '6A1',
        grade: 6,
        emulationGroup: 'Đại trà',
        soDauBaiScore: 9.5,
        totalPeriods: 28,
        manualBonus: 0.5,
        manualDeduction: 0,
        violationRecords: [
          { id: 10, deductedPoints: 1 },
          { id: 10, deductedPoints: 1 }, // duplicate ID must not double-count
        ],
        goodDeedRecords: [
          { id: 20, bonusPoints: 1 },
          { id: 20, bonusPoints: 1 }, // duplicate ID must not double-count
        ],
        movementRecords: [{ id: 30, awardedPoints: 0.5 }],
        previousRank: 3,
      },
      {
        teamId: 2,
        teamName: '7A1',
        grade: 7,
        emulationGroup: 'Đại trà',
        soDauBaiScore: 8.0,
        totalPeriods: 28,
        manualBonus: 0,
        manualDeduction: 0,
        violationRecords: [{ id: 11, deductedPoints: 2 }],
        goodDeedRecords: [],
        movementRecords: [],
        previousRank: 1,
      },
    ],
    { ...DEFAULT_EMULATION_CONFIG, flagCount: 1 },
  );

  assert.equal(results[0].teamName, '6A1');
  assert.equal(results[0].violationDeduction, 1);
  assert.equal(results[0].goodDeedBonus, 1);
  assert.equal(results[0].totalScore, 10.5);
  assert.equal(results[0].rank, 1);
  assert.equal(results[0].rankDelta, 2); // 3 -> 1 (+2)
  assert.equal(results[0].hasFlag, true);

  assert.equal(results[1].teamName, '7A1');
  assert.equal(results[1].totalScore, 6);
  assert.equal(results[1].classification, 'Đạt');
  assert.equal(results[1].rank, 2);
  assert.equal(results[1].rankDelta, -1); // 1 -> 2 (-1)
  assert.equal(results[1].hasFlag, false);
});
