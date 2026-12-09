import assert from 'node:assert/strict';
import test from 'node:test';
import { minimumRequiredExperience } from '../src/lib/job-search/experience';
import { filterListings, paginateListings, rankEligibleListings } from '../src/lib/job-search/rank';

test('extracts explicit experience minima and uses the lower end of a range', () => {
  for (const [title, description, expected] of [
    ['Developer', 'Experience: 2–4 years', 2],
    ['Developer', '3+ years required', 3],
    ['Developer', 'At least 3 years of professional experience.', 3],
    ['Developer', 'Years of experience: 5', 5],
    ['Developer (2–4 years)', '', 2],
    ['Developer', 'Qualifications:\n2 years using React\n5 years of engineering experience', 5],
    ['Developer', '3+ years required, 5 years preferred.', 3],
    ['Developer', 'Minimum experience: 1.5 years', 1.5],
    ['Developer', '3 years of experience with React or Angular.', 3],
    ['Developer', 'Requirements:\n2 to 4 years with React\nPreferred Qualifications:\n8 years of experience', 2],
  ] as const) {
    assert.equal(minimumRequiredExperience(title, description), expected, `${title} / ${description}`);
  }
});

test('optional, alternative, and unrelated years leave a listing eligible', () => {
  for (const description of [
    'We have 20 years of experience serving our clients.',
    'Nice to have: 6 years of experience',
    'Preferred qualifications\n5 years of experience',
    'Contract duration: 2 years.',
    'A degree or 4 years of relevant experience.',
    'Up to 2 years of experience.',
    'No prior experience required.',
    'Paid leave accrues after 1 year.',
    'Three colleagues joined two years ago.',
  ]) {
    assert.equal(minimumRequiredExperience('Developer', description), null, description);
  }
});

test('experience gates results before skill ranking and filters preserve deterministic order', () => {
  const base = { title: 'Developer', company: 'Company', location: 'Bengaluru, India', applyUrl: null, tags: [] };
  const inputs = [
    { ...base, id: 'a', description: '3+ years required. React.' },
    { ...base, id: 'd', description: 'React. Experience: 2–4 years.' },
    { ...base, id: 'b', description: 'React.' },
    { ...base, id: 'e', description: 'Build and learn.' },
    { ...base, id: 'c', title: 'React intern', location: 'Pune', description: 'React.' },
  ];
  const skills = [{ name: 'React', topicOnly: false }];
  const evidence = [{ skill: 'React', repoName: 'frontend' }];
  const results = rankEligibleListings(inputs, skills, evidence, 2);

  assert.deepEqual(results.map(item => item.id), ['b', 'c', 'd', 'e']);
  assert.deepEqual(results[0].evidence, evidence);
  assert.equal(results[3].matchPercent, null);
  assert.deepEqual(filterListings(results, { minMatch: 50, location: 'Bangalore', fresher: false }).map(item => item.id), ['b', 'd']);
  assert.deepEqual(filterListings(results, { minMatch: 0, location: '', fresher: true }).map(item => item.id), ['c']);
  assert.equal(rankEligibleListings(inputs, skills, evidence, 3).some(item => item.id === 'a'), true);
});

test('pagination produces distinct pages and resets when the source revision changes', () => {
  const ids = Array.from({ length: 25 }, (_, index) => index);
  const first = paginateListings(ids, 1);
  const second = paginateListings(ids, 2);
  const third = paginateListings(ids, 3);
  assert.deepEqual([first.items.length, second.items.length, third.items.length], [10, 10, 5]);
  assert.deepEqual([...first.items, ...second.items, ...third.items], ids);
  assert.equal(first.hasPrev, false);
  assert.equal(third.hasNext, false);
  assert.equal(paginateListings(ids, 3, true).page, 1);
  assert.deepEqual(paginateListings([], 1).items, []);
});
