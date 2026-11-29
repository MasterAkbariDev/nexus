export const dealStages = [
  'NEW',
  'QUALIFIED',
  'PROPOSAL',
  'WON',
  'LOST',
] as const;
export type DealStage = (typeof dealStages)[number];

export const dealTransitions: Record<DealStage, readonly DealStage[]> = {
  NEW: ['QUALIFIED', 'LOST'],
  QUALIFIED: ['PROPOSAL', 'LOST'],
  PROPOSAL: ['WON', 'LOST'],
  WON: [],
  LOST: [],
};

export function isOpenDeal(stage: DealStage) {
  return dealTransitions[stage].length > 0;
}
