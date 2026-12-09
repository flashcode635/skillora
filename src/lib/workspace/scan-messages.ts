export const scanMessages: Record<string, string> = {
  EMPTY: 'No eligible public repositories were found.',
  NO_SKILLS: 'Repositories were scanned, but no recognizable skills were found.',
  NOT_FOUND: 'GitHub could not find your account.',
  RATE_LIMIT: 'GitHub is limiting requests. Your scan will resume automatically.',
  RATE_LIMIT_EXHAUSTED: 'GitHub is still limiting requests. Try again later.',
  GITHUB_DOWN: 'GitHub did not respond. Try scanning again.',
  INTERNAL: 'The scan could not finish. Try again.',
};
