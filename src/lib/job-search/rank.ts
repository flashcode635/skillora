import { minimumRequiredExperience } from './experience';
import { matchJob, type SkillInput } from './matcher';
import { searchIdentity, normalizeSearchText } from './normalize';

export type JobFilters = { location: string; minMatch: number; fresher: boolean };
export type SkillEvidence = { skill: string; repoName: string };

type ListingInput = {
  id: string;
  title: string;
  company: string;
  location: string;
  description: string;
  applyUrl: string | null;
  tags: string[];
};

export type RelatedSkill = { missing: string; fromYourSkill: string };

export type RankedListing = Pick<ListingInput, 'id' | 'title' | 'company' | 'location' | 'applyUrl'> & {
  experienceMinimum: number | null;
  matchPercent: number | null;
  matchedSkills: string[];
  requiredSkills: string[];
  missingSkills: string[];
  inferredSkills: string[];
  evidence: SkillEvidence[];
  fresherFriendly: boolean;
  relatedSkills: RelatedSkill[] | null;
};

const entryLevel = /\b(?:intern|internship|fresher|entry level|graduate|trainee|junior|0 [12] years?)\b/i;

export function rankEligibleListings(
  listings: ListingInput[],
  skills: SkillInput[],
  evidence: SkillEvidence[],
  experienceYears: number,
) {
  const bySkill = new Map<string, SkillEvidence[]>();
  for (const item of evidence) {
    const group = bySkill.get(item.skill) ?? [];
    group.push(item);
    bySkill.set(item.skill, group);
  }

  const ranked = listings.flatMap((listing): RankedListing[] => {
    const { id, title, company, location, description, applyUrl, tags } = listing;
    const experienceMinimum = minimumRequiredExperience(title, description);
    if (experienceMinimum !== null && experienceMinimum > experienceYears) return [];

    const match = matchJob({
      id, title, company, location, description, tags,
      url: applyUrl ?? '', source: 'serpapi', posted_at: '',
    }, skills);
    const matchedSkills = match?.matched ?? [];

    return [{
      id, title, company, location, applyUrl, experienceMinimum,
      matchPercent: match?.match_pct ?? null,
      matchedSkills,
      requiredSkills: match?.requirements ?? [],
      missingSkills: match?.gaps ?? [],
      inferredSkills: match?.related ?? [],
      evidence: matchedSkills.flatMap(skill => bySkill.get(skill) ?? []),
      fresherFriendly: (experienceMinimum === null || experienceMinimum < 3)
        && (entryLevel.test(normalizeSearchText(title)) || entryLevel.test(normalizeSearchText(description))),
      relatedSkills: null,
    }];
  });

  return ranked.sort((a, b) => (b.matchPercent ?? -1) - (a.matchPercent ?? -1) || a.id.localeCompare(b.id));
}

export function filterListings(items: RankedListing[], filters: JobFilters) {
  const location = normalizeSearchText(searchIdentity('', filters.location).location);
  return items.filter(item =>
    (!filters.minMatch || (item.matchPercent !== null && item.matchPercent >= filters.minMatch)) &&
    (!filters.fresher || item.fresherFriendly) &&
    (!location || normalizeSearchText(searchIdentity('', item.location).location).includes(location))
  );
}

const jobPageSize = 10;

export function paginateListings<T>(items: T[], requestedPage: number, resetPage = false) {
  const lastPage = Math.max(1, Math.ceil(items.length / jobPageSize));
  const page = resetPage ? 1 : Math.max(1, Math.min(requestedPage, lastPage));
  return {
    items: items.slice((page - 1) * jobPageSize, page * jobPageSize),
    page,
    pageSize: jobPageSize,
    total: items.length,
    hasNext: page < lastPage,
    hasPrev: page > 1,
  };
}
