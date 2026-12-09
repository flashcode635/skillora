import { getDatabase } from '../db';
import { normalizeSearchText } from './normalize';

export const preferenceFields = {
  targetRole: true,
  targetLocation: true,
  experienceYears: true,
} as const;

export function parsePreferences(input: unknown) {
  if (typeof input !== 'object' || input === null) return null;
  const { targetRole, targetLocation, experienceYears } = input as Record<string, unknown>;
  if (typeof targetRole !== 'string' || typeof targetLocation !== 'string' || typeof experienceYears !== 'number') {
    return null;
  }

  const role = targetRole.trim();
  const location = targetLocation.trim();
  if ([role, location].some(value => value.length < 2 || value.length > 80 ||
    !/[\p{L}\p{N}]/u.test(normalizeSearchText(value)) || /[\x00-\x1f\x7f]/u.test(value))) return null;
  if (!Number.isInteger(experienceYears) || experienceYears < 0 || experienceYears > 40) return null;

  return { targetRole: role, targetLocation: location, experienceYears };
}

export async function getJobAccess(userId: string) {
  const database = getDatabase();
  const [profile, scan] = await Promise.all([
    database.userProfile.findUnique({ where: { userId }, select: preferenceFields }),
    database.scan.findFirst({ where: { userId, status: 'DONE', skills: { some: {} } }, select: { id: true } }),
  ]);
  return { hasProfile: !!profile && !!scan, preferences: profile };
}
