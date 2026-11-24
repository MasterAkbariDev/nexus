export const LOCAL_WORKSPACE_ID = '00000000-0000-4000-8000-000000000001';

export function privateWorkspaceEnabled() {
  return process.env.NEXUS_PRIVATE_MODE === '1';
}
