/**
 * Storage and link helpers of the visit-consent banner.
 *
 * The localStorage key names and value formats are shared with oneentry.cloud
 * and the Account Portal, which read what this app writes (and the other way
 * round): do not rename them. Nothing here runs before the visitor's consent
 * except {@link rememberArrival} (memory only) and {@link clearMetrics}.
 */

/** The counter script variant that sends the `event-*` attributes with every page view. */
export const SCRIPT_SRC =
  'https://visits.oneentry.cloud/js/script.pageview-props.js';
/** DOM id of the injected counter script — keeps it from being added twice. */
export const SCRIPT_ID = 'oneentry-visits';
/** Roll-up site on the counter server that sums the visits of every OneEntry site. */
export const ROLLUP_SITE = 'all.oneentry.cloud';

/** The visitor's choice: `'true'` (accepted) or `'false'` (rejected). */
export const CHOICE_KEY = 'cookies';
/** Random visit identifier (UUID). */
export const VISITOR_KEY = 'visitor_id';
/** Timestamp (ms) of the moment the tags and the identifier were stored. */
export const SAVED_AT_KEY = 'metrics_saved_at';
/** Campaign tags kept with consent. */
export const UTM_KEYS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'utm_creative',
  'utm_country',
];

/** The tags and the identifier are kept for 90 days. */
const MAX_AGE_MS = 90 * 24 * 60 * 60 * 1000;
/** Longest tag value taken from the address. */
const MAX_LENGTH = 200;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Our own sites: links to them carry the campaign tags and the visit identifier. */
const OWN_HOSTS = /(^|\.)(oneentry\.cloud|1entry\.cloud|1entry\.app)$/;

/**
 * Tags and identifier from the address the visitor arrived with. Kept in memory
 * only until the visitor selects "Accept".
 */
let arrived: Record<string, string> | null = null;

/**
 * isGpc — whether the browser sends the Global Privacy Control signal.
 * @returns {boolean} `true` when `navigator.globalPrivacyControl` is set
 */
export const isGpc = (): boolean =>
  (navigator as Navigator & { globalPrivacyControl?: boolean })
    .globalPrivacyControl === true;

/**
 * readStored — `localStorage.getItem` with blocked storage treated as empty.
 * @param   {string}        key - Storage key
 * @returns {string | null}     Stored value, or `null`
 */
export const readStored = (key: string): string | null => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

/**
 * rememberArrival — take the campaign tags and the identifier from the page
 * address into memory (not into storage) and remove `visitor_id` from the
 * address bar right away.
 * @returns {void}
 */
export const rememberArrival = (): void => {
  if (arrived) {
    return;
  }
  const params = new URLSearchParams(window.location.search);
  const found: Record<string, string> = {};

  [...UTM_KEYS, VISITOR_KEY].forEach((key) => {
    const value = (params.get(key) || '').slice(0, MAX_LENGTH);
    if (value) {
      found[key] = value;
    }
  });
  arrived = found;

  // the identifier must not stay in the page address
  if (params.has(VISITOR_KEY)) {
    const url = new URL(window.location.href);

    url.searchParams.delete(VISITOR_KEY);
    window.history.replaceState(
      window.history.state,
      '',
      url.pathname + url.search + url.hash,
    );
  }
};

/**
 * clearMetrics — remove the stored tags, identifier and their timestamp.
 * @returns {void}
 */
export const clearMetrics = (): void => {
  try {
    [...UTM_KEYS, VISITOR_KEY, SAVED_AT_KEY].forEach((key) =>
      window.localStorage.removeItem(key),
    );
  } catch {
    // storage is unavailable: nothing to clear
  }
};

/**
 * randomUuid — a random (version 4) UUID.
 *
 * `crypto.randomUUID` exists only in secure contexts (https, localhost) and in
 * recent browsers; without it the identifier is built from
 * `crypto.getRandomValues`, which is available everywhere.
 * @returns {string} Random UUID
 */
const randomUuid = (): string => {
  if (typeof window.crypto.randomUUID === 'function') {
    return window.crypto.randomUUID();
  }

  const bytes = window.crypto.getRandomValues(new Uint8Array(16));
  // version 4, RFC 4122 variant
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0'));

  return [
    hex.slice(0, 4),
    hex.slice(4, 6),
    hex.slice(6, 8),
    hex.slice(8, 10),
    hex.slice(10, 16),
  ]
    .map((part) => part.join(''))
    .join('-');
};

/**
 * saveMetrics — store the tags and the identifier. Call only with consent.
 * @returns {string | null} The visit identifier, or `null` when storage is unavailable
 */
export const saveMetrics = (): string | null => {
  try {
    const storage = window.localStorage;
    const savedAt = Number(storage.getItem(SAVED_AT_KEY));

    if (savedAt && Date.now() - savedAt > MAX_AGE_MS) {
      clearMetrics();
    }

    // first tags win: two campaigns are never mixed
    if (!UTM_KEYS.some((key) => storage.getItem(key))) {
      UTM_KEYS.forEach((key) => {
        const value = arrived?.[key];
        if (value) {
          storage.setItem(key, value);
        }
      });
    }

    if (!UUID_RE.test(storage.getItem(VISITOR_KEY) || '')) {
      const fromUrl = arrived?.[VISITOR_KEY] || '';

      storage.setItem(
        VISITOR_KEY,
        UUID_RE.test(fromUrl) ? fromUrl : randomUuid(),
      );
    }

    if (!Number(storage.getItem(SAVED_AT_KEY))) {
      storage.setItem(SAVED_AT_KEY, String(Date.now()));
    }

    return storage.getItem(VISITOR_KEY);
  } catch {
    return null;
  }
};

/**
 * withMetrics — add the stored tags and identifier to a link to another
 * OneEntry site. Links to the current host and to foreign hosts stay as is.
 * @param   {string} href - Link address
 * @returns {string}      The address, with the tags when it leads to our other site
 */
export const withMetrics = (href: string): string => {
  try {
    const url = new URL(href, window.location.href);

    if (
      !OWN_HOSTS.test(url.hostname) ||
      url.hostname === window.location.hostname
    ) {
      return href;
    }

    UTM_KEYS.forEach((key) => {
      const value = (readStored(key) || '').slice(0, MAX_LENGTH);
      if (value) {
        url.searchParams.set(key, value);
      }
    });

    const visitorId = readStored(VISITOR_KEY) || '';

    if (UUID_RE.test(visitorId)) {
      url.searchParams.set(VISITOR_KEY, visitorId);
    }

    return url.toString();
  } catch {
    return href;
  }
};
