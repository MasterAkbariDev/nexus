import type { ComponentProps } from 'react';
import { dealSave } from './actions';
import { MutationForm } from './controls';
import { say, type Language } from './i18n';
import { CustomerSelect, Empty } from './views';
import { decimalAmount } from './reports';

export function DealEditor({
  language,
  customers,
  deal,
}: {
  language: Language;
  customers: ComponentProps<typeof CustomerSelect>['customers'];
  deal?: {
    id: string;
    title: string;
    version: number;
    customerId: string | null;
    valueCents: bigint;
  };
}) {
  if (!customers.length)
    return (
      <Empty>
        {say(
          language,
          'Add a customer before creating an opportunity.',
          'پیش از ایجاد فرصت فروش یک مشتری اضافه کنید.',
        )}
      </Empty>
    );
  return (
    <MutationForm
      key={deal?.version}
      language={language}
      action={dealSave.bind(null, deal?.id)}
      className="ops-form"
    >
      {deal && <input name="version" type="hidden" value={deal.version} />}
      <label className="field">
        {say(language, 'Opportunity name', 'نام فرصت فروش')}
        <input
          name="title"
          minLength={2}
          maxLength={100}
          required
          defaultValue={deal?.title}
        />
      </label>
      <CustomerSelect
        language={language}
        customers={customers}
        value={deal?.customerId ?? undefined}
      />
      <label className="field">
        {say(language, 'Estimated value (USD)', 'ارزش برآوردی (دلار)')}
        <input
          name="value"
          defaultValue={deal ? decimalAmount(deal.valueCents) : undefined}
          type="number"
          step=".01"
          min="0"
          max="9999999.99"
          required
        />
      </label>
      <button className="primary fit">
        {deal
          ? say(language, 'Save opportunity', 'ذخیره فرصت')
          : say(language, 'Create opportunity', 'ایجاد فرصت')}
      </button>
    </MutationForm>
  );
}
