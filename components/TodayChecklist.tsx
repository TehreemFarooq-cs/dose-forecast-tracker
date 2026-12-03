'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import DoseStrip from './DoseStrip';
import { useMedications } from '@/lib/use-medications';
import { useDoseLog } from '@/lib/use-dose-log';
import { countTakenOn, localDateKey } from '@/lib/dose-log';
import type { Medication } from '@/lib/medications';

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
});

function pills(n: number) {
  return `${n} ${n === 1 ? 'pill' : 'pills'}`;
}

type Pop = { id: string; index: number; nonce: number };

export default function TodayChecklist() {
  const { medications, hasLoaded: medsLoaded, refresh } = useMedications();
  const { logs, hasLoaded: logsLoaded, takeDose, undoDose } = useDoseLog(refresh);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [pop, setPop] = useState<Pop | null>(null);

  // Anything that depends on the date waits for `loaded`, so the server-rendered
  // HTML and the first client render match (no hydration mismatch).
  const loaded = medsLoaded && logsLoaded;
  const todayKey = localDateKey();

  const rows = useMemo(
    () =>
      medications
        .map((med) => ({ med, taken: countTakenOn(logs, med.id, todayKey) }))
        .sort((a, b) => {
          const aScheduled = a.med.dosesPerDay > 0;
          const bScheduled = b.med.dosesPerDay > 0;
          if (aScheduled !== bScheduled) return aScheduled ? -1 : 1;
          return a.med.name.localeCompare(b.med.name);
        }),
    [medications, logs, todayKey],
  );

  const scheduled = rows.filter((r) => r.med.dosesPerDay > 0);
  const done = scheduled.filter((r) => r.taken >= r.med.dosesPerDay).length;

  const run = async (id: string, action: () => Promise<void>) => {
    if (busyId) return;
    setBusyId(id);
    try {
      await action();
    } finally {
      setBusyId(null);
    }
  };

  const handleTake = (med: Medication, takenBefore: number) =>
    run(med.id, async () => {
      const left = await takeDose(med.id);
      if (left !== null) {
        // The cell at index `takenBefore` is the one that pops.
        setPop({ id: med.id, index: takenBefore, nonce: Date.now() });
      }
      setMessage(
        left === null ? `${med.name} is out of stock.` : `Logged ${med.name}. ${pills(left)} left.`,
      );
    });

  const handleUndo = (med: Medication) =>
    run(med.id, async () => {
      const left = await undoDose(med.id);
      setPop(null);
      setMessage(
        left === null
          ? `No ${med.name} dose to undo today.`
          : `Undid the last ${med.name} dose. ${pills(left)} left.`,
      );
    });

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-3xl mx-auto px-5 py-6">
        <h1 className="font-display text-3xl font-bold">Today</h1>
        {loaded && (
          <p className="text-ink-soft mb-4">
            {dateFormatter.format(new Date())}.
            {scheduled.length > 0 &&
              ` ${done} of ${scheduled.length} scheduled ${
                scheduled.length === 1 ? 'medication' : 'medications'
              } done.`}
          </p>
        )}

        {/* Always rendered so screen readers announce changes to it. */}
        <p role="status" className="min-h-6 mb-2">
          {message}
        </p>

        {!loaded ? (
          <div role="status" aria-label="Loading today's doses" className="space-y-3">
            <div className="h-24 rounded-[3px] bg-rule motion-safe:animate-pulse" />
            <div className="h-24 rounded-[3px] bg-rule motion-safe:animate-pulse" />
          </div>
        ) : rows.length === 0 ? (
          <div className="py-10 px-4 bg-panel border border-dashed border-ink/30 rounded-sm">
            <p className="font-display text-2xl font-semibold mb-1">Nothing to log yet.</p>
            <p className="text-ink-soft mb-4 max-w-md">
              Add a medication first, then come back here each day to mark doses as taken.
            </p>
            <Link
              href="/medications"
              className="inline-block bg-ink text-paper px-4 py-2 rounded-[3px] font-bold hover:bg-ink/90"
            >
              Add a medication
            </Link>
          </div>
        ) : (
          <ul className="bg-panel border border-rule rounded-sm px-4 divide-y divide-dashed divide-rule">
            {rows.map(({ med, taken }) => {
              const isScheduled = med.dosesPerDay > 0;
              const complete = isScheduled && taken >= med.dosesPerDay;
              const outOfStock = med.pillsRemaining <= 0;

              return (
                <li key={med.id} className="py-4">
                  <div className="flex items-baseline justify-between gap-3">
                    <h2 className="font-display text-2xl font-semibold leading-tight">
                      {med.name}
                    </h2>
                    {complete && (
                      <span className="inline-flex items-center gap-1.5 text-sm font-bold text-ok">
                        <span aria-hidden="true" className="size-2 rounded-[1px] bg-ok" />
                        Done
                      </span>
                    )}
                    {!isScheduled && <span className="text-sm text-ink-soft">As needed</span>}
                  </div>

                  {isScheduled && (
                    <div className="my-2">
                      <DoseStrip
                        total={med.dosesPerDay}
                        taken={taken}
                        pop={pop && pop.id === med.id ? pop : null}
                      />
                    </div>
                  )}

                  <p className="text-sm text-ink-soft">
                    {isScheduled
                      ? `${taken} of ${med.dosesPerDay} taken today. `
                      : `${taken} taken today. `}
                    {pills(med.pillsRemaining)} left.
                  </p>

                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
                    <button
                      type="button"
                      onClick={() => handleTake(med, taken)}
                      disabled={busyId !== null || outOfStock}
                      aria-label={`Mark ${med.name} taken`}
                      className="bg-ink text-paper px-3 py-1.5 rounded-[3px] text-sm font-bold hover:bg-ink/90 disabled:opacity-40"
                    >
                      Mark taken
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUndo(med)}
                      disabled={busyId !== null || taken === 0}
                      aria-label={`Undo last ${med.name} dose`}
                      className="text-sm underline underline-offset-4 disabled:no-underline disabled:opacity-40"
                    >
                      Undo
                    </button>
                    {outOfStock && (
                      <span className="text-sm text-critical">
                        Out of stock.{' '}
                        <Link href="/medications" className="underline underline-offset-4">
                          Update stock
                        </Link>
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}