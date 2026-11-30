"use client";

import { useMemo, useState, useTransition } from "react";
import { saveHouseholdListerNames } from "@/server/actions/settlement-geopoints";
import {
  buildListerMessage,
  formatDay,
  groupSchedule,
  listingDays,
  type MessageSettlement,
  stripCluster,
  type PlanEntry,
} from "./lister-message";
import { ScheduleImage } from "./schedule-image";

export function ListerMessageDraft({
  surveyConfigId,
  settlements,
  plan,
  initialNames,
  defaultListingDate,
}: {
  surveyConfigId: string;
  settlements: MessageSettlement[];
  plan: PlanEntry[];
  initialNames: Record<number, string>;
  defaultListingDate: string;
}) {
  const days = useMemo(() => listingDays(plan), [plan]);
  const teams = useMemo(() => [...new Set(plan.map((p) => p.teamNumber))].sort((a, b) => a - b), [plan]);

  const [listingDate, setListingDate] = useState(defaultListingDate);
  const [names, setNames] = useState<Record<number, string>>(initialNames);
  const [savedNames, setSavedNames] = useState<Record<number, string>>(initialNames);
  const [saving, startSaving] = useTransition();
  const [saveError, setSaveError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const visitDate = days.find((d) => d.listingDate === listingDate)?.visitDate ?? days[0].visitDate;
  const groups = useMemo(
    () => groupSchedule(plan.filter((p) => p.visitDate === visitDate), settlements),
    [plan, visitDate, settlements],
  );
  const scheduleRows = useMemo(
    () =>
      plan
        .filter((p) => p.visitDate === visitDate)
        .sort((a, b) => a.teamNumber - b.teamNumber)
        .map((p) => ({ team: `Team ${p.teamNumber}`, settlement: stripCluster(p.label) })),
    [plan, visitDate],
  );
  const message = buildListerMessage(listingDate, visitDate, groups, names);
  const unmatched = groups.filter((g) => !g.settlement || g.settlement.households === null);
  const dirty = teams.some((t) => (names[t] ?? "").trim() !== (savedNames[t] ?? "").trim());

  function save() {
    setSaveError(null);
    const payload = Object.fromEntries(teams.map((t) => [t, names[t] ?? ""]));
    startSaving(async () => {
      try {
        await saveHouseholdListerNames(surveyConfigId, payload);
        setSavedNames(payload);
      } catch (e) {
        setSaveError(e instanceof Error ? e.message : "Could not save names.");
      }
    });
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard access can be denied by the browser; the text can still be selected and copied by hand.
    }
  }

  return (
    <div className="grid gap-6 text-sm lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <div>
        <label className="mb-4 flex flex-col gap-1">
          Household listing date
          <select
            value={listingDate}
            onChange={(e) => setListingDate(e.target.value)}
            className="w-80 rounded border border-neutral-300 px-2 py-1 dark:border-neutral-700 dark:bg-neutral-900"
          >
            {days.map((d) => (
              <option key={d.listingDate} value={d.listingDate}>
                {formatDay(d.listingDate)} (teams visit {formatDay(d.visitDate)})
              </option>
            ))}
          </select>
        </label>

        <h3 className="mb-1 font-semibold">Household listers by team</h3>
        <p className="mb-2 text-neutral-500">Separate names with a comma if a team has more than one lister.</p>
        <div className="mb-3 grid gap-2">
          {teams.map((t) => (
            <label key={t} className="flex items-center gap-2">
              <span className="w-16 shrink-0 text-neutral-500">Team {t}</span>
              <input
                type="text"
                value={names[t] ?? ""}
                onChange={(e) => setNames({ ...names, [t]: e.target.value })}
                className="w-full rounded border border-neutral-300 px-2 py-1 dark:border-neutral-700 dark:bg-neutral-900"
              />
            </label>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={save}
            disabled={saving || !dirty}
            className="rounded border border-neutral-300 px-3 py-1 disabled:opacity-50 dark:border-neutral-700"
          >
            {saving ? "Saving…" : "Save names"}
          </button>
          {saveError ? (
            <span className="text-red-600 dark:text-red-400">{saveError}</span>
          ) : dirty ? (
            <span className="text-neutral-500">Unsaved changes</span>
          ) : null}
        </div>
      </div>

      <div>
        <div className="mb-6">
          <ScheduleImage rows={scheduleRows} label={`Team schedule for ${formatDay(visitDate)}`} />
        </div>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="font-semibold">WhatsApp message</h3>
          <button
            type="button"
            onClick={copy}
            className="rounded border border-neutral-300 px-2 py-1 text-xs dark:border-neutral-700"
          >
            {copied ? "Copied!" : "Copy message"}
          </button>
        </div>
        {unmatched.length > 0 && (
          <p className="mb-2 text-amber-700 dark:text-amber-400">
            No household count found in the Cluster sheet for: {unmatched.map((g) => g.label).join("; ")}
          </p>
        )}
        <textarea
          readOnly
          value={message}
          rows={Math.max(12, message.split("\n").length + groups.length * 2)}
          className="w-full rounded border border-neutral-300 p-2 font-mono text-xs dark:border-neutral-700 dark:bg-neutral-900"
        />
      </div>
    </div>
  );
}
