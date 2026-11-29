import type { DealStage } from './deal-stages';

export type Feedback =
  | {
      code?:
        | 'SAVED'
        | 'FORBIDDEN'
        | 'INVALID'
        | 'MISSING'
        | 'CONFLICT'
        | 'DUPLICATE'
        | 'CREDENTIALS'
        | 'LAST_ADMIN'
        | 'DEMO_LIMIT'
        | 'ERROR';
    }
  | { code: 'INVITE'; path: string };

export type DealMoveFeedback = Exclude<Feedback, { code: 'INVITE' }> & {
  moved?: { id: string; title: string; stage: DealStage };
};
