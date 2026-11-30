import { eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { clusterPlanEntries, settlementGeopoints } from "@/server/db/schema";
import type { ClusterWorkbook } from "@/server/pipeline/settlement-xlsx";

/** Replaces a survey's settlements and schedule with a parsed "random selection of clusters" workbook. */
export async function saveClusterWorkbook(surveyConfigId: string, { settlements, plan }: ClusterWorkbook) {
  await db.transaction(async (tx) => {
    await tx.delete(settlementGeopoints).where(eq(settlementGeopoints.surveyConfigId, surveyConfigId));
    if (settlements.length > 0) {
      await tx.insert(settlementGeopoints).values(settlements.map((r) => ({ surveyConfigId, ...r })));
    }
    await tx.delete(clusterPlanEntries).where(eq(clusterPlanEntries.surveyConfigId, surveyConfigId));
    if (plan.length > 0) {
      await tx.insert(clusterPlanEntries).values(plan.map((r) => ({ surveyConfigId, ...r })));
    }
  });
}
