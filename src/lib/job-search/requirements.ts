import { ROLE_SIGNALS } from '../semantic.ts';
import { canonicalSkill } from '../skills.ts';

export type JobRequirement = { skill: string; where: 'title' | 'tags' | 'description' };
type JobEvidence = { title: string; tags: string[]; description: string };

export function jobRequirements(job: JobEvidence): JobRequirement[] {
  const found = new Map<string, JobRequirement>();
  const add = (raw: string, where: JobRequirement['where']) => {
    const skill = canonicalSkill(raw);
    if (skill && !found.has(skill.name)) found.set(skill.name, { skill: skill.name, where });
  };
  for (const tag of job.tags) add(tag, 'tags');
  // Role signals first: a title like "Frontend Developer" carries skill
  // context even when no technology is named (semantic job search).
  const titleWithRole = `${job.title} ${job.tags.join(' ')}`;
  for (const signal of ROLE_SIGNALS) {
    if (signal.pattern.test(titleWithRole)) for (const skill of signal.skills) {
      if (!found.has(skill)) found.set(skill, { skill, where: 'title' });
    }
  }
  const titleTokens = tokens(job.title);
  for (let i = 0; i < titleTokens.length; i += 1) {
    add(titleTokens[i], 'title');
    if (i + 1 < titleTokens.length) add(`${titleTokens[i]} ${titleTokens[i + 1]}`, 'title');
  }
  const bodyTokens = tokens(job.description);
  for (let i = 0; i < bodyTokens.length; i += 1) {
    add(bodyTokens[i], 'description');
    if (i + 1 < bodyTokens.length) add(`${bodyTokens[i]} ${bodyTokens[i + 1]}`, 'description');
  }
  return [...found.values()];
}

function tokens(text: string): string[] {
  return text
    .replace(/<[^>]*>/g, ' ')
    .split(/[^a-zA-Z0-9+#.]+/)
    .filter(token => token.length >= 2 && token.length <= 30);
}
