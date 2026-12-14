import { deepGet, toStringLike } from "@/server/odk/deep-get";

/** True when a submission is marked "Rejected" in ODK Central (the
 * "ReviewState" column of the CSV export). Used to leave rejected
 * attendance and transport forms out. */
export function isRejected(raw: Record<string, unknown>): boolean {
  return toStringLike(deepGet(raw, "ReviewState"))?.trim().toLowerCase() === "rejected";
}
