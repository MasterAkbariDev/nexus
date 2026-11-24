import { expect, test } from 'vitest';
import {
  dealTransitions,
  orderTransitions,
  parseCents,
} from '../../src/features/operations/contracts';
import { csvCell, reportQuery } from '../../src/features/operations/reports';
import { money } from '../../src/features/operations/i18n';

test('converts currency exactly and bounds inputs', () => {
  expect(parseCents(' 12.3 ')).toBe(1230n);
  expect(parseCents('0.01')).toBe(1n);
  expect(() => parseCents('0.001')).toThrow();
  expect(() => parseCents('1e3')).toThrow();
  expect(() => parseCents('-1.00')).toThrow();
  expect(money('en', 123456789n)).toBe('$1,234,567.89');
});

test('reports use inclusive UTC display dates and reject overly broad ranges', () => {
  const time = new Date('2026-11-24T20:00:00Z');
  expect(
    reportQuery({ from: '2026-11-24', to: '2026-11-24' }, time),
  ).toMatchObject({
    start: new Date('2026-11-24T00:00:00Z'),
    end: new Date('2026-11-25T00:00:00Z'),
    valid: true,
  });
  expect(
    reportQuery({ from: '2025-01-01', to: '2026-11-24' }, time).valid,
  ).toBe(false);
  expect(reportQuery({ from: ['2026-11-24'] }, time).valid).toBe(false);
  expect(
    reportQuery({ from: '2026-11-25', to: '2026-11-24' }, time).valid,
  ).toBe(false);
});

test('escapes spreadsheet formula prefixes and preserves quoted text', () => {
  expect(csvCell('  =2+2')).toBe('"\'  =2+2"');
  expect(csvCell('@example')).toBe('"\'@example"');
  expect(csvCell('Name, "quoted"')).toBe('"Name, ""quoted"""');
});

test('closed stages are terminal and skipping fulfillment is rejected', () => {
  expect(orderTransitions.DRAFT).toEqual(['CONFIRMED', 'CANCELLED']);
  expect(orderTransitions.FULFILLED).toEqual([]);
  expect(dealTransitions.NEW).not.toContain('WON');
  expect(dealTransitions.WON).toEqual([]);
});
