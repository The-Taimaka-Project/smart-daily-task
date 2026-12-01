export type MessageSettlement = {
  site: string;
  settlementName: string;
  clusterNumbers: string | null;
  households: number | null;
  dispersed: boolean;
};

export type PlanEntry = {
  visitDate: string;
  teamNumber: number;
  label: string;
  clusterNumber: number | null;
};

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function parseIso(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

export function weekdayOf(iso: string): string {
  return WEEKDAYS[parseIso(iso).getUTCDay()];
}

/** "Wednesday 9 Dec" */
export function formatDay(iso: string): string {
  const d = parseIso(iso);
  return `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

export type ListingDay = { listingDate: string; visitDate: string };

/** Two working days (Mon-Fri) before `iso`. */
function twoWorkingDaysBefore(iso: string): string {
  const d = parseIso(iso);
  let remaining = 2;
  while (remaining > 0) {
    d.setUTCDate(d.getUTCDate() - 1);
    const day = d.getUTCDay();
    if (day !== 0 && day !== 6) remaining--;
  }
  return d.toISOString().slice(0, 10);
}

/** Household listers go two survey days ahead of the enumerators: on each
 * "Plan-survey" date they list the clusters planned two dates later. The
 * first two survey dates have no earlier plan date, so their listing day is
 * two working days before instead. */
export function listingDays(plan: PlanEntry[]): ListingDay[] {
  const dates = [...new Set(plan.map((p) => p.visitDate))].sort();
  return dates.map((visitDate, i) => ({
    listingDate: i >= 2 ? dates[i - 2] : twoWorkingDaysBefore(visitDate),
    visitDate,
  }));
}

/** "Tumfure - Dukku Town - Lafiya [115]" -> "Tumfure - Dukku Town - Lafiya" */
export function stripCluster(label: string): string {
  return label.replace(/\s*\[\s*\d+\s*\]\s*$/, "").trim();
}

function findSettlement(entry: PlanEntry, settlements: MessageSettlement[]): MessageSettlement | null {
  if (entry.clusterNumber !== null) {
    const n = String(entry.clusterNumber);
    const byCluster = settlements.find((s) => s.clusterNumbers?.split(",").includes(n));
    if (byCluster) return byCluster;
  }
  const name = stripCluster(entry.label).toLowerCase();
  return settlements.find((s) => `${s.site} - ${s.settlementName}`.trim().toLowerCase() === name) ?? null;
}

/** Lister names typed for a team -> "@A @B"; comma/newline separates several listers. */
function tagsFor(teamNumber: number, listerNames: Record<number, string>): string[] {
  const names = (listerNames[teamNumber] ?? "")
    .split(/[,\n]/)
    .map((n) => n.trim())
    .filter(Boolean);
  return names.length > 0 ? names.map((n) => `@${n}`) : [`@[Team ${teamNumber} lister]`];
}

function segmentsFor(households: number): number {
  return households <= 100 ? 1 : Math.ceil(households / 100);
}

export type ScheduleGroup = {
  teams: number[];
  label: string;
  settlement: MessageSettlement | null;
};

/** Groups one date's plan entries by settlement, so listers sharing a settlement get one line. */
export function groupSchedule(entries: PlanEntry[], settlements: MessageSettlement[]): ScheduleGroup[] {
  const groups = new Map<string, ScheduleGroup>();
  for (const e of [...entries].sort((a, b) => a.teamNumber - b.teamNumber)) {
    const settlement = findSettlement(e, settlements);
    const key = settlement ? `s:${settlement.site}|${settlement.settlementName}` : `l:${stripCluster(e.label).toLowerCase()}`;
    const group = groups.get(key);
    if (group) group.teams.push(e.teamNumber);
    else groups.set(key, { teams: [e.teamNumber], label: stripCluster(e.label), settlement });
  }
  return [...groups.values()];
}

function groupLine(group: ScheduleGroup, listerNames: Record<number, string>): string {
  const tagList = group.teams.flatMap((t) => tagsFor(t, listerNames));
  const tags = tagList.join(" ");
  const listers = tagList.length;
  const s = group.settlement;
  const parts: string[] = [];

  if (!s || s.households === null) {
    parts.push(`${tags}: ${group.label} (number of hhs not found -- please check).`);
  } else {
    const segments = segmentsFor(s.households);
    let instruction: string;
    if (listers === 1) {
      instruction = segments === 1 ? "cover all" : `divide into ${segments} and cover 1`;
    } else if (listers >= segments) {
      instruction = `divide into ${listers} and cover all`;
    } else {
      instruction = `divide into ${segments} and cover ${listers}`;
    }
    parts.push(`${tags}: ${group.label} has ${s.households} hhs, so please ${instruction}.`);
  }

  if (listers > 1) parts.push("Remember that you should meet and do the segmentation together!!");

  const settlementCount = (s?.settlementName ?? group.label).split("+").length;
  if (settlementCount > 1) {
    parts.push(
      `You will visit ${settlementCount} settlements: please list them on the same household listing form, draw a line, and indicate the settlement name when it changes.`,
    );
  }

  if (s?.dispersed) {
    parts.push(
      `${s.settlementName} is a dispersed settlement. Please try to find a local guide who has a phone number, because the local guide's role is very important to trace the households in a dispersed settlement. Also please make a note on each household about the location and direction you followed in the form, and share the phone number of the bike man as well.`,
    );
  }

  return parts.join(" ");
}

export function buildListerMessage(
  listingDate: string,
  visitDate: string,
  groups: ScheduleGroup[],
  listerNames: Record<number, string>,
): string {
  const visitDay = weekdayOf(visitDate).toUpperCase();
  return [
    `*Household listing -- ${formatDay(listingDate)}*`,
    `Survey teams will visit these clusters on *${visitDay} ${formatDay(visitDate).split(" ").slice(1).join(" ")}*.`,
    "",
    `Please inform the local guide that the survey team will be visiting on ${visitDay} and write down the meeting point on the household listing form.`,
    "",
    ...groups.map((g) => groupLine(g, listerNames)),
  ].join("\n");
}
