'use client';

import { useMemo, useState } from 'react';
import MedicationForm from './MedicationForm';
import StatusWord from './StatusWord';
import SupplyStrip from './SupplyStrip';
import { calculateRefillForecast, type RefillForecast } from '@/lib/forecast';
import type { Medication, MedicationInput } from '@/lib/medications';

type Props = {
  medications: Medication[];
  hasLoaded: boolean;
  onAdd: (input: MedicationInput) => Promise<unknown>;
  onUpdate: (id: string, patch: Partial<MedicationInput>) => Promise<unknown>;
  onRemove: (id: string) => Promise<void>;
};

type Row = { med: Medication; forecast: RefillForecast | null };

// Soonest refill first; as-needed medications (no forecast) go last.
function buildRows(medications: Medication[]): Row[] {
  const rows: Row[] = medications.map((med) => ({
    med,
    forecast:
      med.dosesPerDay === 0
        ? null
        : calculateRefillForecast({
            drugName: med.name,
            pillsRemaining: med.pillsRemaining,
            dosesPerDay: med.dosesPerDay,
          }),
  }));

  return rows.sort((a, b) => {
    if (a.forecast && b.forecast) return a.forecast.daysRemaining - b.forecast.daysRemaining;
    if (a.forecast) return -1;
    if (b.forecast) return 1;
    return a.med.name.localeCompare(b.med.name);
  });
}

function dayCount(n: number) {
  return `${n} ${n === 1 ? 'day' : 'days'}`;
}

function pillCount(n: number) {
  return `${n} ${n === 1 ? 'pill' : 'pills'}`;
}

export default function MedicationDashboard({
  medications,
  hasLoaded,
  onAdd,
  onUpdate,
  onRemove,
}: Props) {
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const rows = useMemo(() => buildRows(medications), [medications]);
  const soonest = rows.find((r) => r.forecast)?.forecast ?? null;

  return (
    <div className="max-w-3xl mx-auto px-5 py-6 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold">Medications</h1>
        {hasLoaded && rows.length > 0 && !adding && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="bg-ink text-paper px-4 py-2 rounded-[3px] font-bold hover:bg-ink/90"
          >
            Add medication
          </button>
        )}
      </div>

      {soonest && (
        <p className="text-ink-soft -mt-3">
          Next refill: <strong className="text-ink">{soonest.drugName}</strong> in{' '}
          {dayCount(soonest.daysRemaining)}, by {soonest.refillByDate}.
        </p>
      )}

      {adding && (
        <div className="bg-panel border border-rule rounded-sm p-4">
          <MedicationForm
            submitLabel="Add medication"
            onSubmit={async (input) => {
              await onAdd(input);
              setAdding(false);
            }}
            onCancel={() => setAdding(false)}
          />
        </div>
      )}

      {!hasLoaded ? (
        <div role="status" aria-label="Loading medications" className="space-y-3">
          <div className="h-28 rounded-[3px] bg-rule motion-safe:animate-pulse" />
          <div className="h-28 rounded-[3px] bg-rule motion-safe:animate-pulse" />
        </div>
      ) : rows.length === 0 ? (
        !adding && (
          <div className="py-10 px-4 bg-panel border border-dashed border-ink/30 rounded-sm">
            <p className="font-display text-2xl font-semibold mb-1">Nothing tracked yet.</p>
            <p className="text-ink-soft mb-4 max-w-md">
              Add what you take and how many pills you have left, and this page will show when each
              one needs a refill.
            </p>
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="bg-ink text-paper px-4 py-2 rounded-[3px] font-bold hover:bg-ink/90"
            >
              Add your first medication
            </button>
          </div>
        )
      ) : (
        <ul className="bg-panel border border-rule rounded-sm px-4 divide-y divide-dashed divide-rule">
          {rows.map(({ med, forecast }) => (
            <li key={med.id} className="py-4">
              {editingId === med.id ? (
                <MedicationForm
                  initial={{
                    name: med.name,
                    pillsRemaining: med.pillsRemaining,
                    dosesPerDay: med.dosesPerDay,
                  }}
                  submitLabel="Save changes"
                  onSubmit={async (input) => {
                    await onUpdate(med.id, input);
                    setEditingId(null);
                  }}
                  onCancel={() => setEditingId(null)}
                />
              ) : (
                <>
                  <div className="flex items-baseline justify-between gap-3">
                    <h2 className="font-display text-2xl font-semibold leading-tight">
                      {med.name}
                    </h2>
                    {forecast ? (
                      <StatusWord status={forecast.status} />
                    ) : (
                      <span className="text-sm text-ink-soft">As needed</span>
                    )}
                  </div>

                  {forecast && (
                    <div className="my-2">
                      <SupplyStrip daysLeft={forecast.daysRemaining} status={forecast.status} />
                    </div>
                  )}

                  <p className="text-sm text-ink-soft">
                    {forecast
                      ? `${dayCount(forecast.daysRemaining)} left, refill by ${forecast.refillByDate}. ${pillCount(med.pillsRemaining)} at ${med.dosesPerDay} a day.`
                      : `${pillCount(med.pillsRemaining)} left. No fixed schedule, so no refill date.`}
                  </p>

                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                    <button
                      type="button"
                      onClick={() => setEditingId(med.id)}
                      aria-label={`Edit ${med.name}`}
                      className="underline underline-offset-4"
                    >
                      Edit
                    </button>
                    {deletingId === med.id ? (
                      <>
                        <span className="text-critical">
                          Delete {med.name}? This can't be undone.
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            await onRemove(med.id);
                            setDeletingId(null);
                          }}
                          aria-label={`Confirm delete ${med.name}`}
                          className="font-bold text-critical underline underline-offset-4"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingId(null)}
                          className="underline underline-offset-4"
                        >
                          Keep
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setDeletingId(med.id)}
                        aria-label={`Delete ${med.name}`}
                        className="underline underline-offset-4 text-ink-soft hover:text-ink"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}