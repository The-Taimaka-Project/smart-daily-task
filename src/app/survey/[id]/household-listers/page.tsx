import { notFound } from "next/navigation";
import { getSurveyConfig } from "@/server/actions/survey-configs";
import {
  listClusterPlan,
  listHouseholdListerNames,
  listSettlementGeopoints,
} from "@/server/actions/settlement-geopoints";
import { NavTabs } from "../nav-tabs";
import { SettlementUpload } from "./settlement-upload";
import { SettlementMapLink } from "./settlement-map-link";
import { ListerMessageDraft } from "./lister-message-draft";
import { listingDays } from "./lister-message";

export default async function HouseholdListersPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const config = await getSurveyConfig(id);
  if (!config) notFound();

  const [settlements, plan, listerNames] = await Promise.all([
    listSettlementGeopoints(id),
    listClusterPlan(id),
    listHouseholdListerNames(id),
  ]);

  // Default to the first schedule day whose listing date is today or later.
  const today = new Date().toISOString().slice(0, 10);
  const days = listingDays(plan);
  const defaultListingDate = (days.find((d) => d.listingDate >= today) ?? days[days.length - 1])?.listingDate;

  return (
    <div>
      <div className="mb-4">
        <h1 className="text-xl font-semibold">{config.name}</h1>
        <p className="text-sm text-neutral-500">Household listers</p>
      </div>

      <NavTabs surveyConfigId={id} active="household-listers" />

      <section className="mb-6 rounded border border-neutral-200 p-4 dark:border-neutral-800">
        <h2 className="mb-1 text-lg font-semibold">Daily message</h2>
        <p className="mb-3 text-sm text-neutral-500">
          Pick the household listing date -- the schedule shown is the enumerators&apos; plan two survey days later
          on the &ldquo;Plan-survey&rdquo; sheet.
        </p>
        {!defaultListingDate ? (
          <p className="text-sm text-neutral-500">
            No schedule uploaded yet -- upload the &ldquo;random selection of clusters&rdquo; workbook below.
          </p>
        ) : (
          <ListerMessageDraft
            surveyConfigId={id}
            settlements={settlements}
            plan={plan}
            initialNames={listerNames}
            defaultListingDate={defaultListingDate}
          />
        )}
      </section>

      <section className="mb-6 rounded border border-neutral-200 p-4 dark:border-neutral-800">
        <h2 className="mb-1 text-lg font-semibold">Settlement location</h2>
        <p className="mb-3 text-sm text-neutral-500">
          Pick a site and settlement to get a Google Maps link to the settlement&apos;s geopoint.
        </p>
        {settlements.length === 0 ? (
          <p className="text-sm text-neutral-500">
            No settlements uploaded yet -- upload the &ldquo;random selection of clusters&rdquo; workbook below.
          </p>
        ) : (
          <SettlementMapLink settlements={settlements} />
        )}
      </section>

      <section className="mb-6 rounded border border-neutral-200 p-4 dark:border-neutral-800">
        <h2 className="mb-1 text-lg font-semibold">Cluster workbook</h2>
        <p className="mb-3 text-sm text-neutral-500">
          Upload the &ldquo;random selection of clusters&rdquo; .xlsx -- settlements (site, settlement_name, lat, lon,
          Cluster, number of hhs, dispersed) come from its &ldquo;Cluster&rdquo; sheet and the team schedule from
          &ldquo;Plan-survey&rdquo;. Uploading again replaces both
          {settlements.length > 0 ? ` (${settlements.length} settlements, ${plan.length} team-days loaded)` : ""}.
        </p>
        <SettlementUpload surveyConfigId={id} />
      </section>
    </div>
  );
}
