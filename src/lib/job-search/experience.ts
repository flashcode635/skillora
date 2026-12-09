const qualificationHeading = /^(?:(preferred|desired)\s+(?:qualifications|experience|requirements)|(?:nice|good)\s+to\s+have|(?:minimum|required|basic|essential)\s+(?:qualifications|skills|requirements)|requirements|qualifications|responsibilities|benefits|about (?:us|the company)|what (?:you(?:'ll| will) need|we offer))\s*(?::|$)/i;
const preferredWords = /\b(?:preferred|preferably|desirable|desired|nice to have|good to have|a plus|bonus|advantageous|optional|encouraged)\b/i;
const alternatives = /\b(?:degree|diploma|certification|education|enrollment)\b[^.;]*\bor\b|\bor\s+(?:(?:an? |the )?(?:degree|diploma|certification|equivalent|education|enrollment)|\d+(?:\.\d+)?\s*(?:\+\s*)?(?:years?|yrs?)\b)/i;
const negative = /\b(?:no (?:prior |previous )?experience|(?:experience|years?) (?:is |are )?not required|no minimum|less than|no more than|up to|maximum|at most|must not exceed)\b/i;
const experienceContext = /\b(?:experience|background|work history|worked|working with|professional practice)\b/i;
const experienceLabel = /\b(?:years? of experience|(?:minimum|required|total|relevant|professional) experience)\s*[:=]\s*(\d{1,2}(?:\.\d+)?)(?:\s*(?:\+|(?:-|to)\s*\d{1,2}(?:\.\d+)?))?\s*(?=$|[),]|years?\b|yrs?\b)/i;
const years = /(?<![\w.])(\d{1,2}(?:\.\d+)?)\s*(?:\+|(?:(?:years?|yrs?)\s*)?(?:-|\bto\b)\s*\d{1,2}(?:\.\d+)?\s*)?\s*(?:years?|yrs?)\b/gi;
const titleYears = /(?:\(|,| - )\s*\d{1,2}(?:\.\d+)?\s*(?:\+|(?:-|to)\s*\d{1,2}(?:\.\d+)?)?\s*(?:years?|yrs?)(?:\s+(?:of\s+)?(?:experience|required|exp\.?))?\s*\)?\s*$/i;
const businessExperience = /\b(?:we|our (?:company|business|team)|the company)\s+(?:(?:collectively|currently)\s+)?(?:have|has|bring|brings|offer|offers)\b/i;
const nonExperience = /\b(?:company history|in business|(?:contract|term|project|programme|program) (?:duration|length)|anniversary|leave entitlement|(?:founded|established|incorporated)\b|since inception|warranty)\b/i;

function normalize(value: string) {
  return value.normalize('NFKC').replace(/[–—−]/g, '-').replace(/[’‘]/g, "'")
    .replace(/<\/?(?:p|br|li|div|h[1-6])\b[^>]*>/gi, '\n').replace(/<[^>]*>/g, ' ');
}

function experienceFromClause(clause: string, requiredHeading: boolean, title: boolean) {
  if (preferredWords.test(clause) || negative.test(clause) || alternatives.test(clause)
    || nonExperience.test(clause) || businessExperience.test(clause)) return [];

  const labeled = experienceLabel.exec(clause);
  const headingValue = labeled ? [Number(labeled[1])] : [];
  const candidates = [...clause.matchAll(years)];
  if (!candidates.length) return headingValue;

  return [...headingValue, ...candidates.flatMap(candidate => {
    const start = candidate.index ?? 0;
    const after = clause.slice(start + candidate[0].length, start + candidate[0].length + 90);
    const before = clause.slice(Math.max(0, start - 80), start);
    const local = before + candidate[0] + after;
    const explicitlyRequired = /^\s*(?:is |are )?(?:required|mandatory|minimum)\b/i.test(after);
    const contextual = experienceContext.test(local) || explicitlyRequired || (title && titleYears.test(clause));
    const requiredSkill = requiredHeading && (!after.trim() || /^\s*(?:of |in |with |using |hands-on )/i.test(after));
    return contextual || requiredSkill ? [Number(candidate[1])] : [];
  })];
}

export function minimumRequiredExperience(title: string, description: string): number | null {
  const values = experienceFromClause(normalize(title), false, true);
  let section: 'general' | 'required' | 'skip' = 'general';

  for (const text of normalize(description).split(/\n+|[;•]|(?<=[.!?])\s+|,\s+(?=(?:at least |minimum(?: of)? |preferred: )?\d)/i)) {
    let clause = text.trim().replace(/^[-*]\s+/, '');
    if (!clause) continue;
    const heading = qualificationHeading.exec(clause);
    if (heading) {
      const name = heading[0];
      section = /^(?:preferred|desired|nice|good|responsibilities|benefits|about|what we offer)/i.test(name)
        ? 'skip' : 'required';
      clause = clause.slice(name.length).trim();
    }
    if (section !== 'skip' && clause) values.push(...experienceFromClause(clause, section === 'required', false));
  }

  return values.length ? Math.max(...values) : null;
}
