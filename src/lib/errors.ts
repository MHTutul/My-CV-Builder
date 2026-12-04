/**
 * Every failure message says three things: what did not work, why (when known, in plain words),
 * and what the person can do next.
 */
export function explain(error: unknown, what: string, next: string): string {
  return `${what}${reason(error)} ${next}`;
}

/** The reason as " because …." or "." when there is nothing useful to add. */
function reason(error: unknown): string {
  const message =
    error instanceof Error ? error.message.trim() : typeof error === 'string' ? error.trim() : '';
  if (!message) return '.';
  if (/failed to fetch|networkerror|load failed|network request failed|err_internet|offline/i.test(message))
    return ': the internet could not be reached.';
  if (/quota|no space|disk.*full|QuotaExceeded/i.test(message))
    return ': the device is out of storage space.';
  if (/permission|NotAllowedError|denied/i.test(message)) return ': permission was not given.';
  if (/abort/i.test(message)) return ': it was stopped before it finished.';
  // Already a full sentence written for people: show it as it is.
  return `: ${message.replace(/\.$/, '')}.`;
}
