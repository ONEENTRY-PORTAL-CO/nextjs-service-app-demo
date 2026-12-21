/** Copy of the visit-consent banner and of the "Your Privacy Choices" control. */
export type ConsentTexts = {
  text: string;
  gpc: string;
  accept: string;
  reject: string;
  close: string;
  choices: string;
  policy: string;
};

/**
 * English defaults.
 *
 * Kept in code on purpose, not in the `system_content` dictionary: this is the
 * consent wording of OneEntry's own demo deployment (the banner is inert on any
 * other host), not template copy for a content editor to rewrite.
 */
export const CONSENT_TEXTS_EN: ConsentTexts = {
  text: 'With your consent, OneEntry counts visits to this page with its own analytics. Rejecting keeps it disabled.',
  gpc: 'Your browser sends the Global Privacy Control signal, so optional analytics stays off on this page.',
  accept: 'Accept',
  reject: 'Reject',
  close: 'Close',
  choices: 'Your Privacy Choices',
  policy: 'Privacy Policy',
};
