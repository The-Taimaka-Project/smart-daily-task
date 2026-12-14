import Link from "next/link";
import { notFound } from "next/navigation";
import { getSurveyConfig } from "@/server/actions/survey-configs";
import { listAttendance } from "@/server/actions/attendance";
import { odkEditHref } from "@/server/odk/client";
import { NavTabs } from "../nav-tabs";
import { DateSelect } from "../date-select";

export default async function AttendancePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ date?: string }>;
}) {
  const { id } = await params;
  const { date } = await searchParams;

  const config = await getSurveyConfig(id);
  if (!config) notFound();

  const records = config.attendanceFormId ? await listAttendance(id) : [];
  const dates = [...new Set(records.map((r) => r.attDate).filter((d): d is string => d !== null))].sort().reverse();
  const today = new Date().toISOString().slice(0, 10);
  const selectedDate = date && dates.includes(date) ? date : (dates.find((d) => d <= today) ?? dates[0]);
  const rows = records.filter((r) => r.attDate === selectedDate);

  // The form asks for one submission per team per day; flag teams that sent more.
  const perTeam = new Map<number | null, number>();
  for (const r of rows) perTeam.set(r.teamNumber, (perTeam.get(r.teamNumber) ?? 0) + 1);

  return (
    <div>
      <div className="mb-4">
        <h1 className="text-xl font-semibold">{config.name}</h1>
        <p className="text-sm text-neutral-500">Attendance</p>
      </div>

      <NavTabs surveyConfigId={id} active="attendance" />

      {!config.attendanceFormId ? (
        <p className="text-sm text-neutral-500">
          No attendance form set -- add the attendance form ID (e.g. rp_attendance) in{" "}
          <Link href={`/survey/${id}/edit`} className="underline">
            Edit settings
          </Link>
          , then pull data.
        </p>
      ) : !selectedDate ? (
        <p className="text-sm text-neutral-500">
          No attendance submissions yet for <span className="font-mono">{config.attendanceFormId}</span> -- pull data
          from the Overview tab to refresh.
        </p>
      ) : (
        <section className="rounded border border-neutral-200 p-4 dark:border-neutral-800">
          <div className="mb-3 flex items-center justify-between gap-4">
            <h2 className="text-lg font-semibold">Team composition</h2>
            <DateSelect surveyConfigId={id} dates={dates} selectedDate={selectedDate} tab="attendance" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-neutral-200 text-left dark:border-neutral-800">
                  <th className="px-2 py-1">Team</th>
                  <th className="px-2 py-1">Team leader</th>
                  <th className="px-2 py-1">Measurer</th>
                  <th className="px-2 py-1">Assistant</th>
                  <th className="px-2 py-1 text-right">Cash start</th>
                  <th className="px-2 py-1 text-right">Cash end</th>
                  <th className="px-2 py-1 text-right">Cash spent</th>
                  <th className="px-2 py-1">ODK</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const duplicate = (perTeam.get(r.teamNumber) ?? 0) > 1;
                  return (
                    <tr key={r.odkId} className="border-b border-neutral-100 dark:border-neutral-900">
                      <td
                        className={`px-2 py-1 ${duplicate ? "font-bold text-red-600" : ""}`}
                        title={duplicate ? "More than one attendance form for this team on this date" : undefined}
                      >
                        {r.teamNumber ?? "?"}
                      </td>
                      <td className="px-2 py-1">{r.teamLeader ?? ""}</td>
                      <td className="px-2 py-1">{r.measurer ?? ""}</td>
                      <td className="px-2 py-1">{r.assistant ?? ""}</td>
                      <td className="px-2 py-1 text-right tabular-nums">{r.cashStart?.toLocaleString() ?? ""}</td>
                      <td className="px-2 py-1 text-right tabular-nums">{r.cashEnd?.toLocaleString() ?? ""}</td>
                      <td className="px-2 py-1 text-right tabular-nums">{r.cashSpent?.toLocaleString() ?? ""}</td>
                      <td className="px-2 py-1 whitespace-nowrap">
                        <a
                          href={odkEditHref(id, config.attendanceFormId!, r.odkId)}
                          target="_blank"
                          rel="noreferrer"
                          className="text-blue-600 underline dark:text-blue-400"
                        >
                          Open in ODK
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {[...perTeam.values()].some((n) => n > 1) && (
            <p className="mt-2 text-xs text-red-600">Teams in red sent more than one attendance form for this date.</p>
          )}
        </section>
      )}
    </div>
  );
}
