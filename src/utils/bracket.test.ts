import test from 'node:test';
import assert from 'node:assert/strict';
import {
  drawPerformanceOrder,
  generateEliminationBracket,
  splitIntoGroups,
} from './bracket';

test('drawPerformanceOrder assigns deterministic seeded SBD sequence', () => {
  const teams = [
    { id: '1', name: '6A1' },
    { id: '2', name: '7A1' },
    { id: '3', name: '8A1' },
  ];
  const drawn = drawPerformanceOrder(teams, 'CH', 42);
  assert.equal(drawn.length, 3);
  assert.deepEqual(
    drawn.map((d) => d.sbd),
    ['CH001', 'CH002', 'CH003'],
  );
  assert.equal(new Set(drawn.map((d) => d.id)).size, 3);
});

test('splitIntoGroups distributes teams evenly', () => {
  const teams = Array.from({ length: 7 }, (_, i) => ({
    id: String(i + 1),
    name: `Đội ${i + 1}`,
  }));
  const groups = splitIntoGroups(teams, 2, 123);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].groupName, 'Bảng A');
  assert.equal(groups[1].groupName, 'Bảng B');
  assert.equal(groups[0].members.length + groups[1].members.length, 7);
});

test('generateEliminationBracket handles odd team count with byes', () => {
  const teams = [
    { id: '1', name: '6A1' },
    { id: '2', name: '6A2' },
    { id: '3', name: '7A1' },
    { id: '4', name: '8A1' },
    { id: '5', name: '9A1' },
  ];
  const bracket = generateEliminationBracket(teams, 99);
  assert.equal(bracket.bracketSize, 8);
  assert.equal(bracket.totalRounds, 3);
  const r1 = bracket.matches.filter((m) => m.round === 1);
  assert.equal(r1.length, 4);
  const byes = r1.filter((m) => m.isBye);
  assert.equal(byes.length, 3);
  assert.ok(byes.every((m) => m.winner !== null));
});
