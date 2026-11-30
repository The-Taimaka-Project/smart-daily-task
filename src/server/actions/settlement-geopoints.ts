"use server";

import { revalidatePath } from "next/cache";
import { and, asc, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/server/db/client";
import { clusterPlanEntries, householdListerNames, settlementGeopoints } from "@/server/db/schema";
import { parseClusterWorkbook } from "@/server/pipeline/settlement-xlsx";

export type UploadSettlementsState = { error?: string; message?: string };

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

/** Replaces this survey's settlements and schedule with the uploaded workbook's "Cluster" and "Plan-survey" sheets. */
export async function uploadSettlementXlsx(
  _prev: UploadSettlementsState,
  formData: FormData,
): Promise<UploadSettlementsState> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Not authenticated" };

  const surveyConfigId = String(formData.get("surveyConfigId") ?? "");
  const file = formData.get("file") as File | null;
  if (!surveyConfigId || !file || file.size === 0) return { error: "Choose an .xlsx file first." };

  let workbook;
  try {
    workbook = await parseClusterWorkbook(await file.arrayBuffer());
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not read the workbook." };
  }
  const { settlements, plan } = workbook;
  if (settlements.length === 0) return { error: 'No site / settlement_name rows found in the "Cluster" sheet.' };

  await db.transaction(async (tx) => {
    await tx.delete(settlementGeopoints).where(eq(settlementGeopoints.surveyConfigId, surveyConfigId));
    await tx.insert(settlementGeopoints).values(settlements.map((r) => ({ surveyConfigId, ...r })));
    await tx.delete(clusterPlanEntries).where(eq(clusterPlanEntries.surveyConfigId, surveyConfigId));
    if (plan.length > 0) {
      await tx.insert(clusterPlanEntries).values(plan.map((r) => ({ surveyConfigId, ...r })));
    }
  });

  revalidatePath(`/survey/${surveyConfigId}/household-listers`);
  return {
    message: `Loaded ${settlements.length} settlements and ${plan.length} team-days of schedule from ${file.name}.`,
  };
}
