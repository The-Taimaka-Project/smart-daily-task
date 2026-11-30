"use client";

import { useMemo, useState } from "react";

export type Settlement = {
  site: string;
  settlementName: string;
  lat: number | null;
  lon: number | null;
};

function mapsUrl(lat: number, lon: number): string {
  return `https://www.google.com/maps?q=${lat},${lon}`;
}

/** Site dropdown + type-to-search settlement box (limited to the chosen
 * site) -> Google Maps link to that settlement's geopoint. */
export function SettlementMapLink({ settlements }: { settlements: Settlement[] }) {
  const sites = useMemo(() => [...new Set(settlements.map((s) => s.site))].sort(), [settlements]);

  const [site, setSite] = useState("");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Settlement | null>(null);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const siteSettlements = useMemo(
    () => settlements.filter((s) => s.site === site),
    [settlements, site],
  );
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q === "" ? siteSettlements : siteSettlements.filter((s) => s.settlementName.toLowerCase().includes(q));
  }, [siteSettlements, query]);

  function chooseSite(value: string) {
    setSite(value);
    setQuery("");
    setSelected(null);
  }

  function chooseSettlement(s: Settlement) {
    setSelected(s);
    setQuery(s.settlementName);
    setOpen(false);
  }

  const url = selected && selected.lat !== null && selected.lon !== null ? mapsUrl(selected.lat, selected.lon) : null;

  async function copy() {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard access can be denied by the browser; the link is still shown to copy by hand.
    }
  }

  return (
    <div className="text-sm">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1">
          Site
          <select
            value={site}
            onChange={(e) => chooseSite(e.target.value)}
            className="w-56 rounded border border-neutral-300 px-2 py-1 dark:border-neutral-700 dark:bg-neutral-900"
          >
            <option value="">Select a site</option>
            {sites.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>

        <label className="relative flex flex-col gap-1">
          Settlement
          <input
            type="text"
            value={query}
            disabled={!site}
            placeholder={site ? "Type to search…" : "Select a site first"}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelected(null);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && matches.length > 0) {
                e.preventDefault();
                chooseSettlement(matches[0]);
              } else if (e.key === "Escape") {
                setOpen(false);
              }
            }}
            className="w-80 rounded border border-neutral-300 px-2 py-1 disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-900"
          />
          {open && site && (
            <ul className="absolute top-full z-10 mt-1 max-h-64 w-80 overflow-y-auto rounded border border-neutral-300 bg-white shadow dark:border-neutral-700 dark:bg-neutral-900">
              {matches.length === 0 ? (
                <li className="px-2 py-1 text-neutral-500">No matching settlement</li>
              ) : (
                matches.map((s, i) => (
                  <li key={`${s.settlementName}-${i}`}>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => chooseSettlement(s)}
                      className="w-full px-2 py-1 text-left hover:bg-neutral-100 dark:hover:bg-neutral-800"
                    >
                      {s.settlementName}
                    </button>
                  </li>
                ))
              )}
            </ul>
          )}
        </label>
      </div>

      {selected && (
        <div className="mt-4 rounded border border-neutral-200 p-3 dark:border-neutral-800">
          <p className="mb-2 font-medium">
            {selected.site} · {selected.settlementName}
          </p>
          {url ? (
            <div className="flex flex-wrap items-center gap-3">
              <a href={url} target="_blank" rel="noreferrer" className="break-all text-blue-600 underline dark:text-blue-400">
                {url}
              </a>
              <button
                type="button"
                onClick={copy}
                className="rounded border border-neutral-300 px-2 py-1 text-xs dark:border-neutral-700"
              >
                {copied ? "Copied!" : "Copy link"}
              </button>
            </div>
          ) : (
            <p className="text-neutral-500">No lat/lon for this settlement in the uploaded sheet.</p>
          )}
        </div>
      )}
    </div>
  );
}
