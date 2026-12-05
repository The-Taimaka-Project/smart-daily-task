"use server";

import { asc, eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { transportClaims } from "@/server/db/schema";

export async function listTransportClaims(surveyConfigId: string) {
  return db
    .select({
      expenseDate: transportClaims.expenseDate,
      name: transportClaims.name,
      jobTitle: transportClaims.jobTitle,
      teamNumber: transportClaims.teamNumber,
      expense: transportClaims.expense,
      reimbursedAmount: transportClaims.reimbursedAmount,
    })
    .from(transportClaims)
    .where(eq(transportClaims.surveyConfigId, surveyConfigId))
    .orderBy(asc(transportClaims.name), asc(transportClaims.expenseDate));
}
