import { sql } from "drizzle-orm";
import { db } from "@/server/db/client";

/**
 * Creates the tables added after the initial deploy if they're missing, so a
 * deploy brings the database up to date without a manual `drizzle-kit push`.
 * Every statement is IF NOT EXISTS: safe to run on every boot, and it never
 * changes or drops anything already there. Names match what drizzle-kit
 * generates from schema.ts, so a later `db:push` sees nothing to do.
 *
 * When adding a table or column to schema.ts, add the matching statement
 * here too.
 */
const STATEMENTS = [
  // Household listers tab: settlements from the cluster workbook's "Cluster" sheet.
  `CREATE TABLE IF NOT EXISTS settlement_geopoints (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    survey_config_id uuid NOT NULL,
    site text NOT NULL,
    settlement_name text NOT NULL,
    lat double precision,
    lon double precision,
    CONSTRAINT settlement_geopoints_pkey PRIMARY KEY (id),
    CONSTRAINT settlement_geopoints_survey_config_id_survey_configs_id_fk
      FOREIGN KEY (survey_config_id) REFERENCES survey_configs(id) ON DELETE CASCADE
  )`,
  `ALTER TABLE settlement_geopoints ADD COLUMN IF NOT EXISTS cluster_numbers text`,
  `ALTER TABLE settlement_geopoints ADD COLUMN IF NOT EXISTS households integer`,
  `ALTER TABLE settlement_geopoints ADD COLUMN IF NOT EXISTS dispersed boolean DEFAULT false NOT NULL`,
  `CREATE INDEX IF NOT EXISTS settlement_geopoints_survey_config_id ON settlement_geopoints (survey_config_id)`,

  // Household listers tab: team schedule from the workbook's "Plan-survey" sheet.
  `CREATE TABLE IF NOT EXISTS cluster_plan_entries (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    survey_config_id uuid NOT NULL,
    visit_date date NOT NULL,
    team_number integer NOT NULL,
    label text NOT NULL,
    cluster_number integer,
    CONSTRAINT cluster_plan_entries_pkey PRIMARY KEY (id),
    CONSTRAINT cluster_plan_entries_survey_config_id_survey_configs_id_fk
      FOREIGN KEY (survey_config_id) REFERENCES survey_configs(id) ON DELETE CASCADE
  )`,
  `CREATE INDEX IF NOT EXISTS cluster_plan_entries_survey_config_id ON cluster_plan_entries (survey_config_id)`,

  // Household listers tab: lister name(s) per team.
  `CREATE TABLE IF NOT EXISTS household_lister_names (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    survey_config_id uuid NOT NULL,
    team_number integer NOT NULL,
    names text NOT NULL,
    CONSTRAINT household_lister_names_pkey PRIMARY KEY (id),
    CONSTRAINT household_lister_names_survey_config_id_survey_configs_id_fk
      FOREIGN KEY (survey_config_id) REFERENCES survey_configs(id) ON DELETE CASCADE
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS household_lister_names_team ON household_lister_names (survey_config_id, team_number)`,

  // Attendance tab: the attendance form id, and the pulled team composition.
  `ALTER TABLE survey_configs ADD COLUMN IF NOT EXISTS attendance_form_id text`,
  `CREATE TABLE IF NOT EXISTS attendance_records (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    survey_config_id uuid NOT NULL,
    odk_id text NOT NULL,
    att_date date,
    team_number integer,
    team_leader text,
    measurer text,
    assistant text,
    submitted_at timestamp with time zone,
    CONSTRAINT attendance_records_pkey PRIMARY KEY (id),
    CONSTRAINT attendance_records_survey_config_id_survey_configs_id_fk
      FOREIGN KEY (survey_config_id) REFERENCES survey_configs(id) ON DELETE CASCADE
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS attendance_records_odk_id_unique ON attendance_records (survey_config_id, odk_id)`,
  `ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS cash_start integer`,
  `ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS cash_end integer`,
  `ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS cash_spent integer`,

  // Transport reimbursement tab: the form id, and the pulled claims.
  `ALTER TABLE survey_configs ADD COLUMN IF NOT EXISTS transport_form_id text`,
  `CREATE TABLE IF NOT EXISTS transport_claims (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    survey_config_id uuid NOT NULL,
    odk_id text NOT NULL,
    expense_date date,
    name text,
    job_title text,
    team_number integer,
    expense integer,
    reimbursed_amount integer,
    submitted_at timestamp with time zone,
    CONSTRAINT transport_claims_pkey PRIMARY KEY (id),
    CONSTRAINT transport_claims_survey_config_id_survey_configs_id_fk
      FOREIGN KEY (survey_config_id) REFERENCES survey_configs(id) ON DELETE CASCADE
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS transport_claims_odk_id_unique ON transport_claims (survey_config_id, odk_id)`,
];

export async function ensureSchema() {
  for (const statement of STATEMENTS) {
    await db.execute(sql.raw(statement));
  }
}
