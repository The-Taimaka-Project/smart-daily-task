import Link from "next/link";
import { notFound } from "next/navigation";
import { getSurveyConfig } from "@/server/actions/survey-configs";
import { listTransportClaims } from "@/server/actions/transport";
import { TRANSPORT_ALLOWANCE } from "@/server/pipeline/extract-transport";
import { NavTabs } from "../nav-tabs";
import { CopyTableButton } from "../copy-table-button";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-12-04" -> "4 Dec" */
function shortDate(iso: string): string {
  const [, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]}`;
}

const cellBase = "border border-neutral-200 px-2 py-1 dark:border-neutral-800";

export default async function TransportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const config = await getSurveyConfig(id);
  if (!config) notFound();

  const claims = config.transportFormId ? await listTransportClaims(id) : [];

  // name -> date -> { amount, submissions }
  const byName = new Map<string, Map<string, { amount: number; submissions: number }>>();
  for (const c of claims) {
    if (!c.expenseDate) continue;
    const name = c.name ?? "(no name)";
    const row = byName.get(name) ?? new Map();
    const cell = row.get(c.expenseDate) ?? { amount: 0, submissions: 0 };
    cell.amount += c.reimbursedAmount ?? 0;
    cell.submissions += 1;
    row.set(c.expenseDate, cell);
    byName.set(name, row);
  }
  const names = [...byName.keys()].sort((a, b) => a.localeCompare(b));
  const dates = [...new Set(claims.map((c) => c.expenseDate).filter((d): d is string => d !== null))].sort();

  const rowTotal = (name: string) => [...byName.get(name)!.values()].reduce((sum, c) => sum + c.amount, 0);
  const dateTotal = (date: string) => names.reduce((sum, n) => sum + (byName.get(n)!.get(date)?.amount ?? 0), 0);
  const grandTotal = names.reduce((sum, n) => sum + rowTotal(n), 0);
  const anyDuplicate = names.some((n) => [...byName.get(n)!.values()].some((c) => c.submissions > 1));

  const headers = ["Name", ...dates, "Total"];
  const copyRows = [
    ...names.map((n) => [n, ...dates.map((d) => byName.get(n)!.get(d)?.amount ?? ""), rowTotal(n)]),
    ["Total", ...dates.map(dateTotal), grandTotal],
  ];

  return (
    <div>
      <div className="mb-4">
        <h1 className="text-xl font-semibold">{config.name}</h1>
        <p className="text-sm text-neutral-500">Transport reimbursement</p>
      </div>

      <NavTabs surveyConfigId={id} active="transport" />

      {!config.transportFormId ? (
        <p className="text-sm text-neutral-500">
          No transport reimbursement form set -- add the form ID (e.g. transport_reimbursement) in{" "}
          <Link href={`/survey/${id}/edit`} className="underline">
            Edit settings
          </Link>
          , then pull data.
        </p>
      ) : names.length === 0 ? (
        <p className="text-sm text-neutral-500">
          No transport submissions yet for <span className="font-mono">{config.transportFormId}</span> -- pull data
          from the Overview tab to refresh.
        </p>
      ) : (
        <section className="rounded border border-neutral-200 p-4 dark:border-neutral-800">
          <div className="mb-1 flex items-center justify-between gap-4">
            <h2 className="text-lg font-semibold">Amount to reimburse (NGN)</h2>
            <CopyTableButton headers={headers} rows={copyRows} />
          </div>
          <p className="mb-3 text-sm text-neutral-500">
            Round-trip cost minus {TRANSPORT_ALLOWANCE.toLocaleString()} NGN, by the date the expense was incurred. 0
            means they submitted but spent {TRANSPORT_ALLOWANCE.toLocaleString()} or less; blank means no submission.
          </p>
          <div className="max-h-[75vh] overflow-auto rounded border border-neutral-200 dark:border-neutral-800">
            <table className="min-w-full border-separate border-spacing-0 text-xs">
              <thead>
                <tr>
                  {headers.map((h, i) => (
                    <th
                      key={h}
                      className={`sticky top-0 z-10 border border-neutral-200 border-b-2 border-b-neutral-400 bg-white px-2 py-1 whitespace-nowrap dark:border-neutral-800 dark:border-b-neutral-500 dark:bg-neutral-950 ${
                        i === 0 ? "left-0 z-20 text-left" : "text-right"
                      }`}
                    >
                      {i === 0 || i === headers.length - 1 ? h : shortDate(h)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {names.map((n) => (
                  <tr key={n}>
                    <td className={`${cellBase} sticky left-0 bg-white whitespace-nowrap dark:bg-neutral-950`}>{n}</td>
                    {dates.map((d) => {
                      const cell = byName.get(n)!.get(d);
                      const duplicate = (cell?.submissions ?? 0) > 1;
                      return (
                        <td
                          key={d}
                          className={`${cellBase} text-right tabular-nums ${duplicate ? "font-bold text-red-600" : ""}`}
                          title={duplicate ? `${cell!.submissions} submissions for this date -- amounts added up` : undefined}
                        >
                          {cell ? cell.amount.toLocaleString() : ""}
                        </td>
                      );
                    })}
                    <td className={`${cellBase} text-right font-medium tabular-nums`}>{rowTotal(n).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-neutral-50 font-medium dark:bg-neutral-900">
                  <td className={`${cellBase} sticky left-0 border-t-2 border-t-neutral-400 bg-neutral-50 dark:bg-neutral-900`}>
                    Total
                  </td>
                  {dates.map((d) => (
                    <td key={d} className={`${cellBase} border-t-2 border-t-neutral-400 text-right tabular-nums`}>
                      {dateTotal(d).toLocaleString()}
                    </td>
                  ))}
                  <td className={`${cellBase} border-t-2 border-t-neutral-400 text-right tabular-nums`}>
                    {grandTotal.toLocaleString()}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          {anyDuplicate && (
            <p className="mt-2 text-xs text-red-600">
              Red amounts: more than one submission from that person for that date -- the amounts are added up, so
              check for a duplicate.
            </p>
          )}
        </section>
      )}
    </div>
  );
}
