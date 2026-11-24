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
