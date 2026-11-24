'use client';

import { useId, useState } from 'react';
import { say, type Language } from './i18n';

type Line = { description: string; quantity: number; price: string };

export function OrderLines({
  language,
  initial,
}: {
  language: Language;
  initial?: Line[];
}) {
  const baseId = useId();
  const [rows, setRows] = useState(() =>
    (initial?.length
      ? initial
      : [{ description: '', quantity: 1, price: '' }]
    ).map((line, index) => ({ line, key: baseId + '-' + index })),
  );
  return (
    <section className="stack">
      <h2>{say(language, 'Line items', 'اقلام سفارش')}</h2>
      {rows.map(({ key, line }, index) => (
        <div className="order-line" key={key}>
          <label className="field">
            {say(language, 'Description', 'شرح')}
            <input
              name="description"
              defaultValue={line.description}
              required
              maxLength={160}
            />
          </label>
          <label className="field">
            {say(language, 'Quantity', 'تعداد')}
            <input
              name="quantity"
              type="number"
              min={1}
              max={1000}
              defaultValue={line.quantity}
              required
            />
          </label>
          <label className="field">
            {say(language, 'Unit price (USD)', 'قیمت واحد (دلار)')}
            <input
              name="price"
              type="number"
              step="0.01"
              min="0"
              max="9999999.99"
              defaultValue={line.price}
              required
            />
          </label>
          {rows.length > 1 && (
            <button
              type="button"
              className="outline"
              onClick={() => setRows(rows.filter((row) => row.key !== key))}
              aria-label={
                say(language, 'Remove item', 'حذف قلم') + ' ' + (index + 1)
              }
            >
              {say(language, 'Remove', 'حذف')}
            </button>
          )}
        </div>
      ))}
      <button
        type="button"
        className="outline fit"
        disabled={rows.length >= 12}
        onClick={() =>
          setRows([
            ...rows,
            {
              key: crypto.randomUUID(),
              line: { description: '', quantity: 1, price: '' },
            },
          ])
        }
      >
        {say(language, 'Add line item', 'افزودن قلم')}
      </button>
    </section>
  );
}
