"use server";

import { asc, eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { attendanceRecords } from "@/server/db/schema";

export async function listAttendance(surveyConfigId: string) {
  return db
    .select({
      odkId: attendanceRecords.odkId,
      attDate: attendanceRecords.attDate,
      teamNumber: attendanceRecords.teamNumber,
      teamLeader: attendanceRecords.teamLeader,
      measurer: attendanceRecords.measurer,
      assistant: attendanceRecords.assistant,
      cashStart: attendanceRecords.cashStart,
      cashEnd: attendanceRecords.cashEnd,
      cashSpent: attendanceRecords.cashSpent,
      submittedAt: attendanceRecords.submittedAt,
    })
    .from(attendanceRecords)
    .where(eq(attendanceRecords.surveyConfigId, surveyConfigId))
    .orderBy(asc(attendanceRecords.teamNumber), asc(attendanceRecords.submittedAt));
}
