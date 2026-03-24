import { HoleResult, MatchSummary, PairHandicap, Player, PlayerId, RangeSummary, ScoreMap, Transfer } from '@/types';
export const HOLES = Array.from({ length: 18 }, (_, i) => i + 1);
export const FRONT_HOLES = HOLES.slice(0, 9);
export const BACK_HOLES = HOLES.slice(9);
export const PLAYER_IDS: PlayerId[] = ['A', 'B', 'C', 'D'];
export const MATCH_PAIRS: Array<[PlayerId, PlayerId]> = [['A','B'],['A','C'],['A','D'],['B','C'],['B','D'],['C','D']];
export const DEFAULT_PLAYERS: Player[] = PLAYER_IDS.map((id) => ({ id, name: `${id}さん` }));
export const createInitialScores = (): ScoreMap => HOLES.reduce((acc, hole) => { acc[hole] = { A:'', B:'', C:'', D:'' }; return acc; }, {} as ScoreMap);
export const pairKey = (a: PlayerId, b: PlayerId) => [a, b].sort().join('-');
export const createInitialHandicaps = (): Record<string, PairHandicap> => MATCH_PAIRS.reduce((acc, [p1,p2]) => { acc[pairKey(p1,p2)] = { mode:'all', strokesToP1:0, strokesToP2:0, holesForP1:[], holesForP2:[] }; return acc; }, {} as Record<string, PairHandicap>);
const holeHandicap = (playerId: PlayerId, p1: PlayerId, hole: number, handicap: PairHandicap): number => {
  if (handicap.mode === 'all') return playerId === p1 ? handicap.strokesToP1 : handicap.strokesToP2;
  return playerId === p1 ? (handicap.holesForP1.includes(hole) ? 1 : 0) : (handicap.holesForP2.includes(hole) ? 1 : 0);
};
export const evaluateHole = (scores: ScoreMap, hole: number, p1: PlayerId, p2: PlayerId, handicap: PairHandicap): HoleResult => {
  const raw1 = scores[hole][p1]; const raw2 = scores[hole][p2];
  if (raw1 === '' || raw2 === '') return { status:'pending', winner:null, net1:null, net2:null, pointDiff:0 };
  const gross1 = Number(raw1); const gross2 = Number(raw2);
  if (Number.isNaN(gross1) || Number.isNaN(gross2)) return { status:'pending', winner:null, net1:null, net2:null, pointDiff:0 };
  const net1 = gross1 - holeHandicap(p1, p1, hole, handicap);
  const net2 = gross2 - holeHandicap(p2, p1, hole, handicap);
  if (net1 < net2) return { status:'win', winner:p1, net1, net2, pointDiff:1 };
  if (net2 < net1) return { status:'win', winner:p2, net1, net2, pointDiff:-1 };
  return { status:'draw', winner:null, net1, net2, pointDiff:0 };
};
export const summarizeRange = (scores: ScoreMap, p1: PlayerId, p2: PlayerId, handicap: PairHandicap, holes: number[]): RangeSummary => {
  let p1Wins = 0; let p2Wins = 0;
  const details = holes.map((hole) => { const result = evaluateHole(scores, hole, p1, p2, handicap); if (result.pointDiff === 1) p1Wins += 1; if (result.pointDiff === -1) p2Wins += 1; return { hole, ...result }; });
  const diff = p1Wins - p2Wins;
  return { p1Wins, p2Wins, diff, winner: diff > 0 ? p1 : diff < 0 ? p2 : null, details };
};
export const calculateRoundSummary = (scores: ScoreMap, handicaps: Record<string, PairHandicap>): MatchSummary[] => MATCH_PAIRS.map(([p1,p2]) => {
  const handicap = handicaps[pairKey(p1,p2)];
  return { p1, p2, front: summarizeRange(scores,p1,p2,handicap,FRONT_HOLES), back: summarizeRange(scores,p1,p2,handicap,BACK_HOLES), total: summarizeRange(scores,p1,p2,handicap,HOLES) };
});
export const calculateSettlement = (summaries: MatchSummary[], unitPrice: number, players: Player[]): { balance: Record<PlayerId, number>; transfers: Transfer[] } => {
  const balance = players.reduce((acc, player) => { acc[player.id] = 0; return acc; }, {} as Record<PlayerId, number>);
  for (const summary of summaries) {
    for (const diff of [summary.front.diff, summary.back.diff, summary.total.diff]) {
      if (diff > 0) { balance[summary.p1] += diff * unitPrice; balance[summary.p2] -= diff * unitPrice; }
      else if (diff < 0) { balance[summary.p1] -= Math.abs(diff) * unitPrice; balance[summary.p2] += Math.abs(diff) * unitPrice; }
    }
  }
  const creditors = Object.entries(balance).filter(([,v]) => v > 0).map(([playerId, value]) => ({ playerId: playerId as PlayerId, value })).sort((a,b) => b.value - a.value);
  const debtors = Object.entries(balance).filter(([,v]) => v < 0).map(([playerId, value]) => ({ playerId: playerId as PlayerId, value })).sort((a,b) => a.value - b.value);
  const transfers: Transfer[] = []; let ci = 0; let di = 0;
  while (ci < creditors.length && di < debtors.length) {
    const creditor = creditors[ci]; const debtor = debtors[di]; const amount = Math.min(creditor.value, Math.abs(debtor.value));
    if (amount > 0) { transfers.push({ from: debtor.playerId, to: creditor.playerId, amount }); creditor.value -= amount; debtor.value += amount; }
    if (Math.abs(creditor.value) < 1e-9) ci += 1;
    if (Math.abs(debtor.value) < 1e-9) di += 1;
  }
  return { balance, transfers };
};
