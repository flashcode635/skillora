'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import type { JobFilters, RankedListing } from '@/lib/job-search/rank';

type SearchResults = {
  items: RankedListing[];
  page: number;
  pageSize: number;
  total: number;
  sourceTotal: number;
  eligibleTotal: number;
  revision: string;
  hasNext: boolean;
  hasPrev: boolean;
  lastRefreshedAt: string;
  stale: boolean;
};

type View =
  | { status: 'loading' | 'unavailable' | 'signed-out' }
  | { status: 'ready'; results: SearchResults };
type SearchRequest = { filters: JobFilters; page: number; revision?: string };
const defaultFilters: JobFilters = { location: '', minMatch: 0, fresher: false };

function ListingCard({ listing }: { listing: RankedListing }) {
  const hints = new Map(listing.relatedSkills?.map(hint => [hint.missing, hint.fromYourSkill]));
  return (
    <Card className="job-listing">
      <CardHeader>
        <div className="flex items-center flex-wrap gap-2 justify-between">
          <h2>{listing.title}</h2>
          <span className="p-[4px_8px] rounded-lg text-green-ink bg-mint text-[0.82rem] font-bold">
            {listing.matchPercent === null ? 'Match unavailable' : `${listing.matchPercent}% skill match`}
          </span>
        </div>
        <p>{[listing.company, listing.location].filter(Boolean).join(' · ')}</p>
        <p>
          {listing.experienceMinimum === null
            ? 'Experience minimum unspecified'
            : `Minimum experience: ${listing.experienceMinimum} ${listing.experienceMinimum === 1 ? 'year' : 'years'}`}
        </p>
      </CardHeader>
      <CardContent>
        {listing.matchedSkills.length > 0 && (
          <div className="job-skill-group">
            <h3>Matched skills</h3>
            <ul className="p-0 list-none flex flex-wrap gap-1.25 m-[0_0_12px] [&_li]:p-[4px_8px] [&_li]:rounded-full
              [&_li]:text-green-ink [&_li]:bg-mint [&_li]:text-[0.75rem]">
              {listing.matchedSkills.map(skill => <li key={skill}>{skill}</li>)}
            </ul>
          </div>
        )}
        {listing.inferredSkills.length > 0 && (
          <div className="job-skill-group">
            <h3>Skills matched through related evidence</h3>
            <p>{listing.inferredSkills.join(', ')}</p>
          </div>
        )}
        {listing.missingSkills.length > 0 && (
          <div className="job-skill-group">
            <h3>Skills to build</h3>
            <ul className="m-[0_0_12px] text-[0.85rem] [&_span]:text-quiet">
              {listing.missingSkills.map(skill => (
                <li key={skill}>
                  {skill}
                  {hints.has(skill) && <span> · Often appears in listings with {hints.get(skill)}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
        {listing.evidence.length > 0 && (
          <details className="m-[0_0_12px] text-[0.85rem] [&_summary]:cursor-pointer">
            <summary>Repository evidence</summary>
            <ul>
              {listing.evidence.map(({ skill, repoName }) => (
                <li key={`${skill}:${repoName}`}>{skill} · {repoName}</li>
              ))}
            </ul>
          </details>
        )}
        {listing.applyUrl && (
          <Button asChild variant="outline">
            <a href={listing.applyUrl} target="_blank" rel="noopener noreferrer">
              View listing <ArrowUpRight size={15} aria-hidden="true" />
            </a>
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

export function JobResults() {
  const [query, setQuery] = useState<SearchRequest>({ filters: defaultFilters, page: 1 });
  const [draft, setDraft] = useState(defaultFilters);
  const [view, setView] = useState<View>({ status: 'loading' });
  const resultCount = useRef<HTMLDivElement>(null);
  const focusAfterPaging = useRef(false);

  useEffect(() => {
    if (view.status !== 'loading' && focusAfterPaging.current) {
      resultCount.current?.focus();
      focusAfterPaging.current = false;
    }
  }, [view]);

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const deadline = Date.now() + 62_000;
    const params = new URLSearchParams({
      page: String(query.page),
      minMatch: String(query.filters.minMatch),
      fresher: String(query.filters.fresher),
      location: query.filters.location,
    });
    if (query.revision) params.set('revision', query.revision);

    async function load() {
      try {
        const response = await fetch(`/api/jobs?${params}`, { cache: 'no-store', signal: controller.signal });
        if (controller.signal.aborted) return;
        if (response.status === 401) {
          setView({ status: 'signed-out' });
          return;
        }
        if (response.status === 503 && response.headers.has('Retry-After') && Date.now() < deadline) {
          timer = setTimeout(load, 2000);
          return;
        }
        if (!response.ok) throw new Error('Job search unavailable');
        const results = await response.json() as SearchResults;
        if (!controller.signal.aborted) setView({ status: 'ready', results });
      } catch {
        if (!controller.signal.aborted) setView({ status: 'unavailable' });
      }
    }

    void load();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [query]);

  function request(next: SearchRequest) {
    setView({ status: 'loading' });
    setQuery(next);
  }

  function goToPage(page: number, revision: string) {
    focusAfterPaging.current = true;
    request({ ...query, page, revision });
  }

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    request({ filters: { ...draft, location: draft.location.trim() }, page: 1 });
  }

  function clearFilters(filters: JobFilters) {
    setDraft(filters);
    request({ filters, page: 1 });
  }

  const activeFilters = [
    ...(query.filters.location ? [{ label: query.filters.location, key: 'location' as const }] : []),
    ...(query.filters.minMatch ? [{ label: `${query.filters.minMatch}% minimum`, key: 'minMatch' as const }] : []),
    ...(query.filters.fresher ? [{ label: 'Fresher-friendly', key: 'fresher' as const }] : []),
  ];

  const results = view.status === 'ready' ? view.results : null;

  return (
    <>
      <form data-ui="job-filters" className="flex flex-wrap items-end gap-3 mb-3.5 p-3.5 border border-solid border-border rounded-[14px]
        [&_label]:grid [&_label]:flex-[1_1_150px] [&_label]:gap-1.25 [&_label]:text-[0.85rem] [&_label]:font-[650]
        [&_input:not([type=checkbox],[type=range])]:box-border
        [&_input:not([type=checkbox],[type=range])]:w-full
        [&_input:not([type=checkbox],[type=range])]:min-h-9.25
        [&_input:not([type=checkbox],[type=range])]:p-[7px_9px]
        [&_input:not([type=checkbox],[type=range])]:border
        [&_input:not([type=checkbox],[type=range])]:border-solid
        [&_input:not([type=checkbox],[type=range])]:border-border
        [&_input:not([type=checkbox],[type=range])]:rounded-[7px]
        [&_input:not([type=checkbox],[type=range])]:[font:inherit] [&_input[type=range]]:w-full
        [&_input[type=range]]:min-h-9.25 [&_input[type=range]]:m-0
        [&_input[type=range]]:accent-primary" onSubmit={applyFilters}>
        <label>
          Location
          <input placeholder="Filter listing locations" value={draft.location} maxLength={80}
            onChange={event => setDraft({ ...draft, location: event.target.value })} />
        </label>
        <label>
          Minimum skill match: {draft.minMatch}%
          <input type="range" min={0} max={100} step={1} value={draft.minMatch}
            onChange={event => setDraft({ ...draft, minMatch: Number(event.target.value) })} />
        </label>
        <label className="[[data-ui=job-filters]_&]:flex [[data-ui=job-filters]_&]:min-h-9.25 [[data-ui=job-filters]_&]:items-center
          [&_input]:accent-primary">
          <input type="checkbox" checked={draft.fresher} onChange={event => setDraft({ ...draft, fresher: event.target.checked })} />
          Fresher-friendly (best effort)
        </label>
        <Button type="submit">Apply filters</Button>
      </form>

      {activeFilters.length > 0 && (
        <div className="flex items-center flex-wrap gap-2 mb-3.5" aria-label="Active filters">
          {activeFilters.map(({ label, key }) => (
            <Button key={key} type="button" variant="outline" aria-label={`Remove ${label} filter`}
              onClick={() => clearFilters({ ...query.filters, [key]: defaultFilters[key] })}>
              {label} <X size={14} aria-hidden="true" />
            </Button>
          ))}
          <Button type="button" variant="ghost" onClick={() => clearFilters(defaultFilters)}>Clear all</Button>
        </div>
      )}

      {view.status === 'loading' && <p role="status">Finding job listings…</p>}
      {view.status === 'signed-out' && <p><Link href="/">Sign in again</Link> to see job listings.</p>}
      {view.status === 'unavailable' && (
        <Card className="job-listing">
          <CardHeader><h2>Job listings are temporarily unavailable</h2></CardHeader>
          <CardContent><Button variant="outline" onClick={() => request({ ...query })}>Try again</Button></CardContent>
        </Card>
      )}

      {results && (
          <>
            <p className="text-quiet">
              {results.stale ? 'Showing saved results from ' : 'Last refreshed '}
              <time dateTime={results.lastRefreshedAt}>{new Date(results.lastRefreshedAt).toLocaleString()}</time>
            </p>
            <div ref={resultCount} className="mt-1.25 font-[650]" role="status" tabIndex={-1}>
              {results.total > 0 ? `${results.total} eligible ${results.total === 1 ? 'listing' : 'listings'}` :
                results.sourceTotal === 0 ? 'No listings were found for this search.' :
                  results.eligibleTotal === 0 ? 'No listings fit your experience level.' : 'No eligible listings match these filters.'}
            </div>
            {results.items.length > 0 && (
              <ul className="p-0 list-none grid gap-3">
                {results.items.map(listing => <li key={listing.id}><ListingCard listing={listing} /></li>)}
              </ul>
            )}
            {results.total > results.pageSize && (
              <nav className="flex items-center flex-wrap gap-2 justify-between my-4.5 max-[480px]:[.workspace-page_&]:justify-start" aria-label="Job results pages">
                <Button variant="outline" disabled={!results.hasPrev}
                  onClick={() => goToPage(results.page - 1, results.revision)}>
                  <ArrowLeft size={15} aria-hidden="true" /> Previous
                </Button>
                <span>Page {results.page} of {Math.ceil(results.total / results.pageSize)}</span>
                <Button variant="outline" disabled={!results.hasNext}
                  onClick={() => goToPage(results.page + 1, results.revision)}>
                  Next <ArrowRight size={15} aria-hidden="true" />
                </Button>
              </nav>
            )}
          </>
      )}
    </>
  );
}
