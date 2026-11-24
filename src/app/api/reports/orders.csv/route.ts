import { currentUser } from '@/lib/auth';
import { canEdit } from '@/features/customers/service';
import {
  exportOrders,
  reportQuery,
  toCsv,
} from '@/features/operations/reports';

export async function GET(request: Request) {
  const actor = await currentUser();
  if (!actor) return new Response('Sign in to export orders.', { status: 401 });
  if (!canEdit(actor.role))
    return new Response('This role cannot export orders.', { status: 403 });
  const period = reportQuery(
    Object.fromEntries(new URL(request.url).searchParams),
  );
  if (!period.valid)
    return new Response('Use a valid date range of at most 366 days.', {
      status: 400,
    });
  const rows = await exportOrders(actor.workspaceId, period);
  if (rows.length > 10000)
    return new Response(
      'Narrow the date range to export 10,000 or fewer orders.',
      { status: 422 },
    );
  return new Response(toCsv(rows), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition':
        'attachment; filename="nexus-orders-' +
        period.from +
        '-to-' +
        period.to +
        '.csv"',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
