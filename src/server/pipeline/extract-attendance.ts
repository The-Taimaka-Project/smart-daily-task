import Papa from "papaparse";
import { deepGet, toNumberLike, toStringLike } from "@/server/odk/deep-get";
import { SYSTEM_PATHS } from "./field-paths";

/** The attendance form's choice file for the team leader / measurer / assistant questions. */
export const ATTENDANCE_PEOPLE_FILE = "round_people.csv";

const ATTENDANCE_PATHS = {
  attDate: "att_date",
  teamNumber: "team_grp.team_no",
  teamLeader: "team_grp.tl",
  measurer: "team_grp.measurer",
  assistant: "team_grp.assistant",
  cashStart: "cash_grp.cash_start",
  cashEnd: "cash_grp.cash_end",
  cashSpent: "cash_spent",
  submittedAt: "SubmissionDate",
} as const;

export type AttendanceRecord = {
  odkId: string;
  attDate: string | null;
  teamNumber: number | null;
  teamLeader: string | null;
  measurer: string | null;
  assistant: string | null;
  cashStart: number | null;
  cashEnd: number | null;
  cashSpent: number | null;
  submittedAt: Date | null;
};

/** choice value -> display label from a select_one_from_file CSV ("name" plus
 * "label" or "label::<language>" columns). */
export function parsePeopleChoices(csvText: string): Map<string, string> {
  const { data, meta } = Papa.parse<Record<string, string>>(csvText, { header: true, skipEmptyLines: true });
  const labelColumn = (meta.fields ?? []).find((f) => f === "label") ?? (meta.fields ?? []).find((f) => f.startsWith("label"));
  const choices = new Map<string, string>();
  for (const row of data) {
    const name = row.name?.trim();
    const label = labelColumn ? row[labelColumn]?.trim() : undefined;
    if (name) choices.set(name, label || name);
  }
  return choices;
}

export function extractAttendance(raw: Record<string, unknown>, people: Map<string, string>): AttendanceRecord {
  const person = (path: string) => {
    const value = toStringLike(deepGet(raw, path))?.trim();
    return value ? (people.get(value) ?? value) : null;
  };
  const amount = (path: string) => {
    const n = toNumberLike(deepGet(raw, path));
    return n !== null ? Math.round(n) : null;
  };
  const cashStart = amount(ATTENDANCE_PATHS.cashStart);
  const cashEnd = amount(ATTENDANCE_PATHS.cashEnd);
  const teamNumber = toNumberLike(deepGet(raw, ATTENDANCE_PATHS.teamNumber));
  const submitted = toStringLike(deepGet(raw, ATTENDANCE_PATHS.submittedAt));
  const submittedAt = submitted ? new Date(submitted) : null;
  return {
    odkId: toStringLike(deepGet(raw, SYSTEM_PATHS.odkId)) ?? "",
    attDate: toStringLike(deepGet(raw, ATTENDANCE_PATHS.attDate))?.slice(0, 10) || null,
    teamNumber: teamNumber !== null ? Math.trunc(teamNumber) : null,
    teamLeader: person(ATTENDANCE_PATHS.teamLeader),
    measurer: person(ATTENDANCE_PATHS.measurer),
    assistant: person(ATTENDANCE_PATHS.assistant),
    cashStart,
    cashEnd,
    // The form's own calculation, or start - end if it's missing.
    cashSpent:
      amount(ATTENDANCE_PATHS.cashSpent) ?? (cashStart !== null && cashEnd !== null ? cashStart - cashEnd : null),
    submittedAt: submittedAt && !Number.isNaN(submittedAt.getTime()) ? submittedAt : null,
  };
}
