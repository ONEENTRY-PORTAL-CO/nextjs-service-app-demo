'use client';

import { usePathname } from 'next/navigation';
import type { JSX, ReactNode } from 'react';
import { useCallback, useEffect, useState } from 'react';

import ConsentBanner from './components/ConsentBanner';
import {
  CHOICE_KEY,
  clearMetrics,
  isGpc,
  readStored,
  rememberArrival,
  ROLLUP_SITE,
  saveMetrics,
  SCRIPT_ID,
  SCRIPT_SRC,
  withMetrics,
} from './consentMetrics';
import { CONSENT_TEXTS_EN, type ConsentTexts } from './consentTexts';

/** Path of the sign-in callback pages: their address carries a one-time code. */
const AUTH_CALLBACK_PATH = '/auth/callback/';

/**
 * ConsentAnalytics — cookie banner and visit counter of OneEntry's own demo
 * deployment.
 *
 * The visit counter (OneEntry's own Plausible server) is loaded only after the
 * visitor selects "Accept". With no choice, with "Reject" and with the Global
 * Privacy Control browser signal nothing is loaded, stored or sent.
 *
 * After "Accept" the page also keeps the campaign tags (`utm_*`) and a random
 * visit identifier in localStorage for 90 days, sends the identifier to the
 * counter as the `visitor_id` property and adds both to links to other
 * OneEntry sites, so the visitor's path across those sites can be followed.
 * No e-mail, phone or account id is ever sent to the counter.
 *
 * `onlyOnHost` matters because this repository is a public template: on any
 * other host name (localhost, a clone deployed on someone else's domain) the
 * component renders only its children and does nothing — no banner, no
 * storage access, no request.
 * @param   {object}       props              - Component properties
 * @param   {string}       props.site         - Site name on the counter server; events with an unknown name are dropped there
 * @param   {string}       [props.onlyOnHost] - When set, the banner and the counter work on this host name only
 * @param   {string}       [props.policyUrl]  - Privacy policy address
 * @param   {ConsentTexts} [props.texts]      - Banner copy, English by default
 * @param   {ReactNode}    [props.children]   - Page content; the "Your Privacy Choices" strip is rendered after it
 * @returns {JSX.Element}                     The children, plus the strip and the banner when active
 */
const ConsentAnalytics = ({
  site,
  onlyOnHost,
  // the policy in effect; /legal/privacy on oneentry.cloud replaces it once published
  policyUrl = 'https://oneentry.cloud/assets/docs/CONFIDENTIALITY_POLICY_en.pdf',
  texts = CONSENT_TEXTS_EN,
  children,
}: {
  site: string;
  onlyOnHost?: string | undefined;
  policyUrl?: string | undefined;
  texts?: ConsentTexts | undefined;
  children?: ReactNode;
}): JSX.Element => {
  const pathname = usePathname();
  const [ready, setReady] = useState(false);
  const [gpc, setGpc] = useState(false);
  const [allowed, setAllowed] = useState(false);
  const [visitorId, setVisitorId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  // The choice lives in the browser, so it is read right after the first render
  useEffect(() => {
    /** Read the stored choice and the GPC signal; on a foreign host do nothing. */
    const init = () => {
      if (onlyOnHost && window.location.hostname !== onlyOnHost) {
        return;
      }

      rememberArrival();

      const signal = isGpc();
      const choice = readStored(CHOICE_KEY);
      const consent = choice === 'true' && !signal;

      if (consent) {
        setVisitorId(saveMetrics());
      } else {
        clearMetrics();
      }

      setGpc(signal);
      setAllowed(consent);
      setOpen(choice === null && !signal);
      setReady(true);
    };
    const timer = window.setTimeout(init, 0);

    return () => window.clearTimeout(timer);
  }, [onlyOnHost]);

  /**
   * The sign-in callback address carries a one-time code, and the counter
   * receives the full page address, so the counter stays off on that page.
   */
  const onAuthCallback = (pathname ?? '').includes(AUTH_CALLBACK_PATH);

  // The counter script is added to the page only with consent
  useEffect(() => {
    if (!allowed || onAuthCallback || document.getElementById(SCRIPT_ID)) {
      return;
    }

    const script = document.createElement('script');

    script.id = SCRIPT_ID;
    script.defer = true;
    script.src = SCRIPT_SRC;
    script.setAttribute('data-domain', `${site},${ROLLUP_SITE}`);
    if (visitorId) {
      script.setAttribute('event-visitor_id', visitorId);
    }
    document.head.appendChild(script);
  }, [allowed, visitorId, site, onAuthCallback]);

  // Links to our other sites get the tags and the identifier at the moment of the click
  useEffect(() => {
    if (!allowed) {
      return;
    }

    /**
     * Rewrite the clicked link when it leads to another OneEntry site.
     * @param {MouseEvent} event - Click / middle-click event
     */
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.(
        'a[href]',
      ) as HTMLAnchorElement | null;

      if (link) {
        const href = withMetrics(link.href);
        // untouched links keep their attribute exactly as authored
        if (href !== link.href) {
          link.href = href;
        }
      }
    };

    document.addEventListener('click', onClick, true);
    document.addEventListener('auxclick', onClick, true);

    return () => {
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('auxclick', onClick, true);
    };
  }, [allowed]);

  const choose = useCallback(
    (accept: boolean) => {
      try {
        window.localStorage.setItem(CHOICE_KEY, String(accept));
      } catch {
        // storage is unavailable: the choice lasts for this page only
      }
      setOpen(false);

      if (accept) {
        setVisitorId(saveMetrics());
        setAllowed(true);

        return;
      }

      clearMetrics();
      // a script that is already running cannot be unloaded: reload without it
      if (allowed) {
        window.location.reload();
      }
    },
    [allowed],
  );

  return (
    <>
      {children}

      {ready && (
        <div className="bg-charcoal px-4 py-3 text-center text-sm text-white max-md:in-[body:has([data-bottom-menu])]:pb-18">
          <button
            type="button"
            className="cursor-pointer underline"
            data-consent="choices"
            onClick={() => setOpen(true)}
          >
            {texts.choices}
          </button>
        </div>
      )}

      {ready && open && (
        <ConsentBanner
          texts={texts}
          policyUrl={policyUrl}
          gpc={gpc}
          onAccept={() => choose(true)}
          onReject={() => choose(false)}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
};

export default ConsentAnalytics;
