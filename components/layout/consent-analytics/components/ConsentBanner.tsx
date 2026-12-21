import type { JSX } from 'react';

import type { ConsentTexts } from '../consentTexts';

/**
 * ConsentBanner — the fixed bar that asks for the visitor's choice.
 *
 * With the Global Privacy Control signal there is nothing to choose: the bar
 * only explains that analytics stays off and offers "Close".
 *
 * Stacking: `z-1000` keeps the bar above the app's modals and the mobile
 * bottom menu (both `z-500`), so the choice is reachable from any state. On
 * phones the bar is lifted by the height of the bottom menu (`h-15`) when that
 * menu is rendered, so neither hides the other. The `data-consent` attributes
 * are relied on by the external check script — keep them.
 * @param   {object}       props           - Component properties
 * @param   {ConsentTexts} props.texts     - Banner copy
 * @param   {string}       props.policyUrl - Privacy policy address
 * @param   {boolean}      props.gpc       - Whether the browser sends Global Privacy Control
 * @param   {() => void}   props.onAccept  - Visitor accepted analytics
 * @param   {() => void}   props.onReject  - Visitor rejected analytics
 * @param   {() => void}   props.onClose   - Close the bar without a choice (GPC only)
 * @returns {JSX.Element}                  The consent bar
 */
const ConsentBanner = ({
  texts,
  policyUrl,
  gpc,
  onAccept,
  onReject,
  onClose,
}: {
  texts: ConsentTexts;
  policyUrl: string;
  gpc: boolean;
  onAccept: () => void;
  onReject: () => void;
  onClose: () => void;
}): JSX.Element => {
  const solidButton =
    'cursor-pointer rounded-full bg-white px-5 py-2 font-bold text-charcoal';

  return (
    <aside
      role="dialog"
      aria-label={texts.choices}
      data-consent="banner"
      className="fixed inset-x-0 bottom-0 z-1000 flex flex-col items-center gap-3 bg-charcoal/95 p-4 text-center text-sm text-white max-md:in-[body:has([data-bottom-menu])]:bottom-15 md:flex-row md:justify-center md:text-left"
    >
      <p className="m-0 max-w-3xl">
        {gpc ? texts.gpc : texts.text}{' '}
        <a
          className="underline"
          href={policyUrl}
          target="_blank"
          rel="noopener"
        >
          {texts.policy}
        </a>
      </p>
      <div className="flex shrink-0 gap-2">
        {gpc ? (
          <button
            type="button"
            className={solidButton}
            data-consent="close"
            onClick={onClose}
          >
            {texts.close}
          </button>
        ) : (
          <>
            <button
              type="button"
              className={solidButton}
              data-consent="accept"
              onClick={onAccept}
            >
              {texts.accept}
            </button>
            <button
              type="button"
              className="cursor-pointer rounded-full border border-white px-5 py-2 font-bold text-white"
              data-consent="reject"
              onClick={onReject}
            >
              {texts.reject}
            </button>
          </>
        )}
      </div>
    </aside>
  );
};

export default ConsentBanner;
