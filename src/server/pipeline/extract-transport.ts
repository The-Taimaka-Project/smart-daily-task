import { deepGet, toNumberLike, toStringLike } from "@/server/odk/deep-get";
import { SYSTEM_PATHS } from "./field-paths";

const TRANSPORT_PATHS = {
  expenseDate: "survey_date",
  name: "name",
  jobTitle: "job_title",
  teamNumber: "team_number",
  expense: "expense",
  submittedAt: "SubmissionDate",
  reviewState: "ReviewState", // ODK Central's review status column in the CSV export
} as const;

/** Submissions marked "Rejected" in ODK Central aren't paid. */
export function isRejected(raw: Record<string, unknown>): boolean {
  return toStringLike(deepGet(raw, TRANSPORT_PATHS.reviewState))?.trim().toLowerCase() === "rejected";
}

/** The form reimburses whatever a round trip cost above this (its own
 * `reimbursed_amount = expense - 2000`). */
export const TRANSPORT_ALLOWANCE = 2000;

export type TransportClaim = {
  odkId: string;
  expenseDate: string | null;
  name: string | null;
  jobTitle: string | null;
  teamNumber: number | null;
  expense: number | null;
  reimbursedAmount: number | null;
  submittedAt: Date | null;
};

export function extractTransportClaim(
  raw: Record<string, unknown>,
  names: Map<string, string>,
  jobTitles: Map<string, string>,
): TransportClaim {
  const name = toStringLike(deepGet(raw, TRANSPORT_PATHS.name))?.trim() || null;
  const jobTitle = toStringLike(deepGet(raw, TRANSPORT_PATHS.jobTitle))?.trim() || null;
  const teamNumber = toNumberLike(deepGet(raw, TRANSPORT_PATHS.teamNumber));
  const expense = toNumberLike(deepGet(raw, TRANSPORT_PATHS.expense));
  const submitted = toStringLike(deepGet(raw, TRANSPORT_PATHS.submittedAt));
  const submittedAt = submitted ? new Date(submitted) : null;
  return {
    odkId: toStringLike(deepGet(raw, SYSTEM_PATHS.odkId)) ?? "",
    expenseDate: toStringLike(deepGet(raw, TRANSPORT_PATHS.expenseDate))?.slice(0, 10) || null,
    name: name ? (names.get(name)?.trim() ?? name) : null,
    jobTitle: jobTitle ? (jobTitles.get(jobTitle) ?? jobTitle) : null,
    teamNumber: teamNumber !== null ? Math.trunc(teamNumber) : null,
    expense: expense !== null ? Math.round(expense) : null,
    // Negative when the trip cost less than the allowance -- nothing to pay.
    reimbursedAmount: expense !== null ? Math.max(0, Math.round(expense) - TRANSPORT_ALLOWANCE) : null,
    submittedAt: submittedAt && !Number.isNaN(submittedAt.getTime()) ? submittedAt : null,
  };
}
