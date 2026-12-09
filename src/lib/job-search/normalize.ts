import { createHash } from 'node:crypto';

const roleAliases = new Map([
  ['sde', 'software engineer'],
  ['swe', 'software engineer'],
  ['software developer', 'software engineer'],
  ['frontend developer', 'front end developer'],
]);
const cityAliases = new Map([
  ['bangalore', 'bengaluru'],
  ['gurgaon', 'gurugram'],
  ['bombay', 'mumbai'],
]);

export function normalizeSearchText(input: string) {
  return input.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}+#]+/gu, ' ').trim();
}

export function searchIdentity(role: string, location: string) {
  const roleKey = normalizeSearchText(role);
  const roleName = roleAliases.get(roleKey) ?? roleKey;
  const city = location.split(',')[0].trim();
  const resolvedCity = cityAliases.get(normalizeSearchText(city));
  const locationName = resolvedCity ? resolvedCity + location.slice(location.indexOf(city) + city.length) : location;
  const locationKey = normalizeSearchText(locationName);
  const key = createHash('sha256').update(JSON.stringify([roleName, locationKey, 'en'])).digest('hex');
  return { key: `jobs:v1:${key}`, role: roleName, location: locationName };
}
