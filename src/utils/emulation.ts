export interface EmulationThresholds {
  xuatSac: number; // >= 9
  tot: number;     // >= 7
  dat: number;     // >= 5
}

export interface EmulationConfig {
  baseScore: number;
  soDauBaiWeight: number;
  violationWeight: number;
  goodDeedWeight: number;
  movementWeight: number;
  flagCount: number;
  thresholds: EmulationThresholds;
  groupFormulas?: Record<string, {
    baseScore: number;
    soDauBaiWeight: number;
  }>;
}

export const DEFAULT_EMULATION_CONFIG: EmulationConfig = {
  baseScore: 0,
  soDauBaiWeight: 1,
  violationWeight: 1,
  goodDeedWeight: 1,
  movementWeight: 1,
  flagCount: 3,
  thresholds: {
    xuatSac: 9,
    tot: 7,
    dat: 5,
  },
};

export interface TeamScoreInput {
  teamId: number;
  teamName: string;
  grade: number;
  emulationGroup: string;
  soDauBaiScore: number;
  totalPeriods: number;
  manualBonus: number;
  manualDeduction: number;
  violationRecords: Array<{ id: number; deductedPoints: number }>;
  goodDeedRecords: Array<{ id: number; bonusPoints: number }>;
  movementRecords: Array<{ id: number; awardedPoints: number }>;
  previousRank?: number | null;
}

export interface ComputedTeamScore {
  teamId: number;
  teamName: string;
  grade: number;
  emulationGroup: string;
  soDauBaiScore: number;
  totalPeriods: number;
  violationDeduction: number;
  goodDeedBonus: number;
  movementBonus: number;
  manualBonus: number;
  manualDeduction: number;
  totalScore: number;
  classification: 'Xuất sắc' | 'Tốt' | 'Đạt' | 'Chưa đạt';
  rank: number;
  rankDelta: number | null;
  hasFlag: boolean;
}

function sumDeduplicated<T extends { id: number }>(
  items: T[],
  getValue: (item: T) => number,
): number {
  const seen = new Set<number>();
  let total = 0;
  for (const item of items) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    total += Number(getValue(item)) || 0;
  }
  return Math.round(total * 100) / 100;
}

export function classifyScore(
  score: number,
  thresholds: EmulationThresholds = DEFAULT_EMULATION_CONFIG.thresholds,
): 'Xuất sắc' | 'Tốt' | 'Đạt' | 'Chưa đạt' {
  if (score >= thresholds.xuatSac) return 'Xuất sắc';
  if (score >= thresholds.tot) return 'Tốt';
  if (score >= thresholds.dat) return 'Đạt';
  return 'Chưa đạt';
}

export function computeWeeklyRankings(
  inputs: TeamScoreInput[],
  config: EmulationConfig = DEFAULT_EMULATION_CONFIG,
): ComputedTeamScore[] {
  const computed = inputs.map((item) => {
    const groupCfg = config.groupFormulas?.[item.emulationGroup];
    const base = groupCfg ? groupCfg.baseScore : config.baseScore;
    const sdbWeight = groupCfg ? groupCfg.soDauBaiWeight : config.soDauBaiWeight;

    const violationDeduction = sumDeduplicated(item.violationRecords, (v) => v.deductedPoints);
    const goodDeedBonus = sumDeduplicated(item.goodDeedRecords, (g) => g.bonusPoints);
    const movementBonus = sumDeduplicated(item.movementRecords, (m) => m.awardedPoints);

    const rawTotal =
      base +
      item.soDauBaiScore * sdbWeight +
      goodDeedBonus * config.goodDeedWeight +
      movementBonus * config.movementWeight +
      item.manualBonus -
      violationDeduction * config.violationWeight -
      item.manualDeduction;

    const totalScore = Math.round(rawTotal * 100) / 100;
    const classification = classifyScore(totalScore, config.thresholds);

    return {
      teamId: item.teamId,
      teamName: item.teamName,
      grade: item.grade,
      emulationGroup: item.emulationGroup,
      soDauBaiScore: item.soDauBaiScore,
      totalPeriods: item.totalPeriods,
      violationDeduction,
      goodDeedBonus,
      movementBonus,
      manualBonus: item.manualBonus,
      manualDeduction: item.manualDeduction,
      totalScore,
      classification,
      rank: 1,
      rankDelta: null as number | null,
      hasFlag: false,
      previousRank: item.previousRank ?? null,
    };
  });

  computed.sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    if (a.violationDeduction !== b.violationDeduction) {
      return a.violationDeduction - b.violationDeduction;
    }
    return a.teamName.localeCompare(b.teamName, 'vi');
  });

  let currentRank = 1;
  for (let i = 0; i < computed.length; i++) {
    if (i > 0 && computed[i].totalScore < computed[i - 1].totalScore) {
      currentRank = i + 1;
    }
    computed[i].rank = currentRank;
    computed[i].hasFlag = i < config.flagCount && computed[i].totalScore >= config.thresholds.tot;
    if (computed[i].previousRank !== null && computed[i].previousRank !== undefined) {
      computed[i].rankDelta = (computed[i].previousRank as number) - currentRank;
    }
  }

  return computed.map(({ previousRank: _prev, ...rest }) => rest);
}
