"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/app/ui";
import SearchableSelect, { type Choice } from "@/components/portal/searchable-select";
import type { PlaceOptions } from "@/lib/portal-find-doctor";

const input =
  "w-full rounded-sm border border-outline bg-surface px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-outline focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20";

/**
 * The search form on Find a doctor. Country, state and doctor type are searchable dropdowns. Choosing a country
 * fills the state list with that country's states. The form is a plain GET, so the search works without script.
 */
export default function DoctorSearchForm({ q, country, state, speciality, places }: { q: string; country: string; state: string; speciality: string; places: PlaceOptions }) {
  const [selectedCountry, setSelectedCountry] = useState(country);

  const countryChoices = useMemo<Choice[]>(() => places.countries.map((c) => ({ value: c.code, label: c.name })), [places.countries]);
  const stateChoices = useMemo<Choice[]>(
    () => (selectedCountry ? (places.regionsByCountry[selectedCountry] ?? []).map((s) => ({ value: s, label: s })) : []),
    [places.regionsByCountry, selectedCountry],
  );
  const specialityChoices = useMemo<Choice[]>(
    () => places.specialityGroups.flatMap((g) => g.options.map((s) => ({ value: s, label: s, group: g.label }))),
    [places.specialityGroups],
  );

  return (
    <form action="/portal/find-doctor" role="search" className="flex flex-col gap-gutter-sm md:flex-row md:items-center">
      <label className="flex-1">
        <span className="sr-only">Search doctors</span>
        <input name="q" defaultValue={q} placeholder="Name, speciality or clinic" autoComplete="off" className={input} />
      </label>

      <div className="md:w-52">
        <SearchableSelect name="country" label="Country" allLabel="All countries" choices={countryChoices} defaultValue={country} onChange={setSelectedCountry} />
      </div>

      <div className="md:w-52">
        <SearchableSelect
          key={selectedCountry}
          name="state"
          label="State"
          allLabel={selectedCountry ? "All states" : "Choose a country first"}
          choices={stateChoices}
          defaultValue={selectedCountry === country ? state : ""}
          disabled={!selectedCountry || stateChoices.length === 0}
        />
      </div>

      <div className="md:w-60">
        <SearchableSelect name="speciality" label="Doctor type" allLabel="All doctor types" choices={specialityChoices} defaultValue={speciality} />
      </div>

      <button type="submit" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover">
        <Icon name="search" className="text-title-md" />
        Search
      </button>
    </form>
  );
}
