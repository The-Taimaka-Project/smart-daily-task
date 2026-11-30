"use client";

import { useActionState } from "react";
import { uploadSettlementXlsx, type UploadSettlementsState } from "@/server/actions/settlement-geopoints";

export function SettlementUpload({ surveyConfigId }: { surveyConfigId: string }) {
  const [state, formAction, pending] = useActionState<UploadSettlementsState, FormData>(
    uploadSettlementXlsx,
    {},
  );

  return (
    <form action={formAction} className="flex flex-wrap items-center gap-3 text-sm">
      <input type="hidden" name="surveyConfigId" value={surveyConfigId} />
      <input
        type="file"
        name="file"
        accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        required
        className="text-sm"
      />
      <button
        type="submit"
        disabled={pending}
        className="rounded border border-neutral-300 px-3 py-1 disabled:opacity-50 dark:border-neutral-700"
      >
        {pending ? "Uploading…" : "Upload"}
      </button>
      {state.error && <span className="text-red-600 dark:text-red-400">{state.error}</span>}
      {state.message && <span className="text-green-700 dark:text-green-400">{state.message}</span>}
    </form>
  );
}
