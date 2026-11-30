"use server";

import { revalidatePath } from "next/cache";
import { and, asc, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/server/db/client";
import { clusterPlanEntries, householdListerNames, settlementGeopoints } from "@/server/db/schema";

export async function listSettlementGeopoints(surveyConfigId: string) {
  return db
    .select({
      site: settlementGeopoints.site,
      settlementName: settlementGeopoints.settlementName,
      lat: settlementGeopoints.lat,
      lon: settlementGeopoints.lon,
      clusterNumbers: settlementGeopoints.clusterNumbers,
      households: settlementGeopoints.households,
      dispersed: settlementGeopoints.dispersed,
    })
    .from(settlementGeopoints)
    .where(eq(settlementGeopoints.surveyConfigId, surveyConfigId))
    .orderBy(asc(settlementGeopoints.site), asc(settlementGeopoints.settlementName));
}

export async function listClusterPlan(surveyConfigId: string) {
  return db
    .select({
      visitDate: clusterPlanEntries.visitDate,
      teamNumber: clusterPlanEntries.teamNumber,
      label: clusterPlanEntries.label,
      clusterNumber: clusterPlanEntries.clusterNumber,
    })
    .from(clusterPlanEntries)
    .where(eq(clusterPlanEntries.surveyConfigId, surveyConfigId))
    .orderBy(asc(clusterPlanEntries.visitDate), asc(clusterPlanEntries.teamNumber));
}

export async function listHouseholdListerNames(surveyConfigId: string): Promise<Record<number, string>> {
  const rows = await db
    .select({ teamNumber: householdListerNames.teamNumber, names: householdListerNames.names })
    .from(householdListerNames)
    .where(eq(householdListerNames.surveyConfigId, surveyConfigId));
  return Object.fromEntries(rows.map((r) => [r.teamNumber, r.names]));
}

/** Saves the lister name(s) for every team in `names` (blank clears a team). */
export async function saveHouseholdListerNames(surveyConfigId: string, names: Record<number, string>) {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");

  await db.transaction(async (tx) => {
    for (const [team, value] of Object.entries(names)) {
      const teamNumber = parseInt(team, 10);
      const trimmed = value.trim();
      const where = and(
        eq(householdListerNames.surveyConfigId, surveyConfigId),
        eq(householdListerNames.teamNumber, teamNumber),
      );
      if (trimmed === "") {
        await tx.delete(householdListerNames).where(where);
      } else {
        await tx
          .insert(householdListerNames)
          .values({ surveyConfigId, teamNumber, names: trimmed })
          .onConflictDoUpdate({
            target: [householdListerNames.surveyConfigId, householdListerNames.teamNumber],
            set: { names: trimmed },
          });
      }
    }
  });
  revalidatePath(`/survey/${surveyConfigId}/household-listers`);
}
