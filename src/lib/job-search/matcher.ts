import type { NormalizedSkill } from '../types';
import { coverageOf, DIRECT_WEIGHT, TOPIC_WEIGHT } from '../semantic.ts';
import { jobRequirements } from './requirements.ts';

export type StoredJob = {
  id: string; source: string; title: string; company: string; url: string;
  location: string; tags: string[]; description: string; posted_at: string;
};
export type JobMatch = {
  id: string; source: string; title: string; company: string; url: string;
  location: string; posted_at: string; requirements: string[];
  matched: string[]; related?: string[]; gaps: string[]; match_pct: number; fresher_friendly: boolean;
};
export type SkillInput = Pick<NormalizedSkill, 'name' | 'topicOnly'>;
const FRESHER_WORDS = /\b(junior|entry[- ]?level|fresher|graduate|intern(ship)?|trainee|traineeship|associate)\b/i;
const YEARS = /\b([1-9][0-9]*)\s*\+?\s*(?:to\s*[1-9][0-9]*\s*)?(?:years?|yrs?)\b/gi;
export function fresherFriendly(title: string, description: string): boolean {
  if (FRESHER_WORDS.test(title)) return true;
  let minimum = Infinity;
  for (const match of description.matchAll(YEARS)) {
    const years = Number(match[1]);
    if (match[0].trim().startsWith('0') || years < minimum) minimum = years;
  }
  return minimum === Infinity || minimum <= 2;
}

// Deterministic, evidence-weighted ranking.
// - Requirements the user covers with byte-backed language evidence weigh 1;
//   topic-only evidence weighs 0.75 (proficiency signal).
// - A requirement covered only through a related technology (e.g. React
//   implied by JavaScript+HTML evidence) counts at the relation strength,
//   so related roles surface without inflating the match to 100%.
// - Skills required by the job title get a ranking bonus over description-only
//   skills. match_pct = weighted covered share of the job's requirements.
const TITLE_BONUS = 0.2;
export function matchJob(job: StoredJob, skills: SkillInput[]): JobMatch | null {
  const requirements = jobRequirements(job);
  if (requirements.length === 0) return null;
  const known = skills.map(skill => skill.name);
  const evidence = new Map(skills.map(skill => [skill.name, skill.topicOnly]));
  const matched: string[] = [], related: string[] = [], gaps: string[] = [];
  let weight = 0, titleWeight = 0;
  for (const requirement of requirements) {
    const direct = evidence.get(requirement.skill);
    if (direct !== undefined) {
      matched.push(requirement.skill);
      const covered = direct ? TOPIC_WEIGHT : DIRECT_WEIGHT;
      weight += covered;
      if (requirement.where === 'title') titleWeight += covered;
      continue;
    }
    const inferred = coverageOf(requirement.skill, known);
    if (inferred.weight > 0) {
      related.push(requirement.skill);
      weight += inferred.weight;
    } else {
      gaps.push(requirement.skill);
    }
  }
  const totalWeight = requirements.length;
  const base = (100 * weight) / totalWeight;
  const titleShare = requirements.filter(r => r.where === 'title').length;
  const bonus = titleWeight > 0 && titleShare > 0 ? TITLE_BONUS * (100 * titleWeight / titleShare) : 0;
  return {
    id: job.id, source: job.source, title: job.title, company: job.company, url: job.url,
    location: job.location, posted_at: job.posted_at, requirements: requirements.map(r => r.skill),
    matched, gaps, related: related.length > 0 ? related : undefined,
    match_pct: Math.min(100, Math.round(base + bonus)),
    fresher_friendly: fresherFriendly(job.title, job.description),
  };
}

