export interface DrawParticipant {
  id: string;
  name: string;
  unit?: string;
}

export interface BracketMatch {
  matchId: string;
  round: number;
  roundName: string;
  slot: number;
  teamA: DrawParticipant | null;
  teamB: DrawParticipant | null;
  isBye: boolean;
  winner: DrawParticipant | null;
}

export function shuffleWithSeed<T>(items: T[], seed?: number): T[] {
  const copy = [...items];
  let s = seed ?? Date.now();
  const nextRand = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function drawPerformanceOrder(
  participants: DrawParticipant[],
  prefix = 'SBD',
  seed?: number,
): Array<DrawParticipant & { order: number; sbd: string }> {
  const shuffled = shuffleWithSeed(participants, seed);
  return shuffled.map((p, idx) => ({
    ...p,
    order: idx + 1,
    sbd: `${prefix}${String(idx + 1).padStart(3, '0')}`,
  }));
}

export function splitIntoGroups(
  participants: DrawParticipant[],
  groupCount: number,
  seed?: number,
): Array<{ groupName: string; members: DrawParticipant[] }> {
  const count = Math.max(1, Math.min(groupCount, participants.length || 1));
  const shuffled = shuffleWithSeed(participants, seed);
  const groups: Array<{ groupName: string; members: DrawParticipant[] }> = [];
  for (let i = 0; i < count; i++) {
    groups.push({
      groupName: `Bảng ${String.fromCharCode(65 + i)}`,
      members: [],
    });
  }
  shuffled.forEach((p, idx) => {
    groups[idx % count].members.push(p);
  });
  return groups;
}

export function generateEliminationBracket(
  participants: DrawParticipant[],
  seed?: number,
): { bracketSize: number; totalRounds: number; matches: BracketMatch[] } {
  if (participants.length < 2) {
    return { bracketSize: participants.length, totalRounds: 0, matches: [] };
  }
  const shuffled = shuffleWithSeed(participants, seed);
  let bracketSize = 2;
  let totalRounds = 1;
  while (bracketSize < shuffled.length) {
    bracketSize *= 2;
    totalRounds++;
  }

  const slots: Array<DrawParticipant | null> = Array(bracketSize).fill(null);
  // Distribute byes evenly across pairs so no match is bye vs bye
  const firstHalf = Math.ceil(shuffled.length / 2);
  let idx = 0;
  for (let pair = 0; pair < bracketSize / 2; pair++) {
    if (idx < shuffled.length) {
      slots[pair * 2] = shuffled[idx++];
    }
  }
  for (let pair = 0; pair < bracketSize / 2; pair++) {
    if (idx < shuffled.length) {
      slots[pair * 2 + 1] = shuffled[idx++];
    }
  }
  void firstHalf;

  const matches: BracketMatch[] = [];
  const roundLabel = (r: number) => {
    const remaining = totalRounds - r + 1;
    if (remaining === 1) return 'Chung kết';
    if (remaining === 2) return 'Bán kết';
    if (remaining === 3) return 'Tứ kết';
    return `Vòng ${r}`;
  };

  for (let pair = 0; pair < bracketSize / 2; pair++) {
    const teamA = slots[pair * 2];
    const teamB = slots[pair * 2 + 1];
    const isBye = !teamA || !teamB;
    matches.push({
      matchId: `R1-M${pair + 1}`,
      round: 1,
      roundName: roundLabel(1),
      slot: pair + 1,
      teamA,
      teamB,
      isBye,
      winner: isBye ? (teamA ?? teamB) : null,
    });
  }

  let matchCount = bracketSize / 4;
  for (let r = 2; r <= totalRounds; r++) {
    for (let s = 1; s <= matchCount; s++) {
      matches.push({
        matchId: `R${r}-M${s}`,
        round: r,
        roundName: roundLabel(r),
        slot: s,
        teamA: null,
        teamB: null,
        isBye: false,
        winner: null,
      });
    }
    matchCount = Math.max(1, matchCount / 2);
  }

  return { bracketSize, totalRounds, matches };
}
