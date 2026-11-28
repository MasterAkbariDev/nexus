'use client';

import Link from 'next/link';
import { ArrowDownUp, Pencil, Plus, Trash2, X } from 'lucide-react';
import { type ReactNode, useRef, useState, useTransition } from 'react';
import {
  getCoreRowModel,
  flexRender,
  useReactTable,
  type ColumnDef,
} from '@tanstack/react-table';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { copy } from './copy';
import { bulkStatusAction } from '../operations/actions';
import { MutationForm } from '../operations/controls';
import { statuses, customerSchema, type CustomerInput } from './contracts';
import {
  deleteCustomer,
  updateCustomer,
  type CustomerActionResult,
} from './actions';

type Customer = CustomerInput & { id: string };
type DialogState =
  { kind: 'add' } | { kind: 'edit' | 'delete'; customer: Customer };
type Language = keyof typeof copy;

export function CustomerTable({
  rows,
  language,
  canEdit,
  canDelete,
  sortUrl,
  children,
}: {
  rows: Customer[];
  language: Language;
  canEdit: boolean;
  canDelete: boolean;
  sortUrl: string;
  children: ReactNode;
}) {
  const text = copy[language];
  const dialog = useRef<HTMLDialogElement>(null);
  const [kind, setKind] = useState<DialogState>({ kind: 'add' });
  const [result, setResult] = useState<Exclude<
    CustomerActionResult,
    'ok'
  > | null>(null);
  const [notice, setNotice] = useState('');
  const [pending, startTransition] = useTransition();
  const form = useForm<CustomerInput>({
    resolver: zodResolver(customerSchema),
    defaultValues: { name: '', email: '', company: '', status: 'ACTIVE' },
  });

  function open(state: DialogState) {
    setResult(null);
    setKind(state);
    form.reset(
      state.kind === 'add'
        ? { name: '', email: '', company: '', status: 'ACTIVE' }
        : state.customer,
    );
    dialog.current?.showModal();
  }

  function complete(
    operation: () => Promise<CustomerActionResult>,
    success: string,
  ) {
    startTransition(async () => {
      const response = await operation().catch(() => 'error' as const);
      if (response === 'ok') {
        dialog.current?.close();
        setNotice(success);
      } else setResult(response);
    });
  }

  const columns: ColumnDef<Customer>[] = [
    {
      accessorKey: 'name',
      header: () => (
        <Link href={sortUrl} aria-label={text.sort}>
          {text.name} <ArrowDownUp size={13} />
        </Link>
      ),
      cell: ({ row }) => (
        <span className="entity-cell">
          <span className="entity-avatar" aria-hidden="true">
            {row.original.name.slice(0, 2).toUpperCase()}
          </span>
          <Link className="text-link" href={'/customers/' + row.original.id}>
            {row.original.name}
          </Link>
        </span>
      ),
    },
    {
      accessorKey: 'email',
      header: text.email,
      cell: ({ row }) => <bdi>{row.original.email}</bdi>,
    },
    { accessorKey: 'company', header: text.company },
    {
      accessorKey: 'status',
      header: text.status,
      cell: ({ row }) => (
        <span className={'status status-' + row.original.status.toLowerCase()}>
          {text[row.original.status]}
        </span>
      ),
    },
  ];
  if (canEdit || canDelete)
    columns.push({
      id: 'actions',
      header: text.actions,
      cell: ({ row }) => (
        <span className="tools">
          {canEdit && (
            <button
              className="icon-button"
              onClick={() => open({ kind: 'edit', customer: row.original })}
              aria-label={text.edit + ' ' + row.original.name}
            >
              <Pencil size={15} />
            </button>
          )}
          {canDelete && (
            <button
              className="icon-button"
              onClick={() => open({ kind: 'delete', customer: row.original })}
              aria-label={text.remove + ' ' + row.original.name}
            >
              <Trash2 size={15} />
            </button>
          )}
        </span>
      ),
    });
  if (canEdit && rows.length > 0)
    columns.push({
      id: 'selection',
      header: language === 'fa' ? 'انتخاب' : 'Select',
      cell: ({ row }) => (
        <input
          type="checkbox"
          className="bulk-select"
          name="selected"
          form="bulk-customers"
          value={row.original.id}
          aria-label={
            (language === 'fa' ? 'انتخاب ' : 'Select ') + row.original.name
          }
        />
      ),
    });
  // TanStack Table intentionally exposes instance functions that read the current options.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (row) => row.id,
  });
  return (
    <>
      {canEdit && (
        <button
          className="primary add-customer"
          onClick={() => open({ kind: 'add' })}
        >
          <Plus size={18} />
          {text.add}
        </button>
      )}
      {children}
      <p role="status" className="feedback">
        {notice}
      </p>
      {canEdit && rows.length > 0 && (
        <MutationForm
          className="bulk-controls"
          action={bulkStatusAction}
          language={language}
          id="bulk-customers"
        >
          <label className="field">
            {language === 'fa'
              ? 'وضعیت مشتریان انتخاب‌شده'
              : 'Status for selected customers'}
            <select name="status" defaultValue="" required>
              <option value="" disabled>
                {language === 'fa' ? 'انتخاب وضعیت' : 'Select status'}
              </option>
              {statuses.map((value) => (
                <option key={value} value={value}>
                  {text[value]}
                </option>
              ))}
            </select>
          </label>
          <button className="outline">
            {language === 'fa'
              ? 'به‌روزرسانی انتخاب‌شده‌ها'
              : 'Update selected'}
          </button>
        </MutationForm>
      )}
      <div className="table-frame customer-table">
        <table>
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => (
                  <th key={header.id} scope="col">
                    {flexRender(
                      header.column.columnDef.header,
                      header.getContext(),
                    )}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id}>
                {row.getVisibleCells().map((cell) => (
                  <td data-column={cell.column.id} key={cell.id}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="empty">{text.empty}</p>}
      </div>
      <dialog
        className={kind.kind === 'delete' ? 'confirmation' : 'drawer'}
        ref={dialog}
        aria-labelledby="customer-dialog-title"
        onCancel={(event) => {
          if (pending) event.preventDefault();
        }}
      >
        <div className="dialog-heading">
          <h2 id="customer-dialog-title">
            {kind.kind === 'add'
              ? text.add
              : kind.kind === 'edit'
                ? text.edit
                : text.confirm}
          </h2>
          <button
            className="icon-button"
            aria-label={text.cancel}
            disabled={pending}
            onClick={() => dialog.current?.close()}
          >
            <X size={18} />
          </button>
        </div>
        {kind.kind === 'delete' ? (
          <>
            <p>{text.confirmDescription}</p>
            <button
              className="danger"
              disabled={pending}
              onClick={() =>
                complete(() => deleteCustomer(kind.customer.id), text.deleted)
              }
            >
              {text.remove}
            </button>
          </>
        ) : (
          <form
            onSubmit={form.handleSubmit((input) =>
              complete(
                () =>
                  updateCustomer(
                    input,
                    kind.kind === 'edit' ? kind.customer.id : undefined,
                  ),
                text.saved,
              ),
            )}
          >
            {(['name', 'email', 'company'] as const).map((name) => (
              <label key={name}>
                {text[name]}
                <input
                  {...form.register(name)}
                  type={name === 'email' ? 'email' : 'text'}
                  aria-invalid={Boolean(form.formState.errors[name])}
                />
              </label>
            ))}
            <label>
              {text.status}
              <select {...form.register('status')}>
                {statuses.map((status) => (
                  <option key={status} value={status}>
                    {text[status]}
                  </option>
                ))}
              </select>
            </label>
            {Object.keys(form.formState.errors).length > 0 && (
              <p role="alert">{text.invalid}</p>
            )}
            <div className="dialog-actions">
              <button
                type="button"
                className="outline"
                disabled={pending}
                onClick={() => dialog.current?.close()}
              >
                {text.cancel}
              </button>
              <button className="primary" disabled={pending}>
                {text.save}
              </button>
            </div>
          </form>
        )}
        {result && <p role="alert">{text[result]}</p>}
      </dialog>
    </>
  );
}
