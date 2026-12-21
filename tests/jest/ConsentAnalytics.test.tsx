import { act, fireEvent, render } from '@testing-library/react';

import ConsentAnalytics from '@/components/layout/consent-analytics';

// jsdom serves the test page from `localhost`, so that is the "production"
// host of these tests and any other name stands for a foreign deployment.
const HOST = 'localhost';
const VISITOR_ID = '11111111-2222-4333-8444-555555555555';

// The init effect is deferred with a zero timeout: run it.
const settle = () => act(() => jest.runOnlyPendingTimers());

const counterScript = () => document.getElementById('oneentry-visits');
const consent = (name: string) =>
  document.querySelector(`[data-consent="${name}"]`);

const setGpc = (value: boolean | undefined) =>
  Object.defineProperty(window.navigator, 'globalPrivacyControl', {
    configurable: true,
    value,
  });

describe('ConsentAnalytics', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    window.localStorage.clear();
    counterScript()?.remove();
    setGpc(undefined);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('is inert on any host other than `onlyOnHost`', () => {
    window.localStorage.setItem('cookies', 'true');
    window.localStorage.setItem('visitor_id', VISITOR_ID);

    const { getByText } = render(
      <ConsentAnalytics site="demo.example" onlyOnHost="demo.example">
        <p>page</p>
      </ConsentAnalytics>,
    );
    settle();

    expect(getByText('page')).toBeInTheDocument();
    expect(consent('banner')).toBeNull();
    expect(consent('choices')).toBeNull();
    expect(counterScript()).toBeNull();
    // storage of a foreign deployment is not touched either
    expect(window.localStorage.getItem('visitor_id')).toBe(VISITOR_ID);
  });

  it('asks first: no counter and nothing stored before the choice', () => {
    render(<ConsentAnalytics site="demo.example" onlyOnHost={HOST} />);
    settle();

    expect(consent('accept')).toBeInTheDocument();
    expect(consent('reject')).toBeInTheDocument();
    expect(counterScript()).toBeNull();
    expect(window.localStorage.getItem('visitor_id')).toBeNull();
    expect(window.localStorage.getItem('metrics_saved_at')).toBeNull();
  });

  it('loads the counter only after "Accept"', () => {
    render(<ConsentAnalytics site="demo.example" onlyOnHost={HOST} />);
    settle();

    fireEvent.click(consent('accept')!);

    const script = counterScript();
    const visitorId = window.localStorage.getItem('visitor_id');
    expect(window.localStorage.getItem('cookies')).toBe('true');
    expect(visitorId).toMatch(/^[0-9a-f-]{36}$/);
    expect(script?.getAttribute('src')).toBe(
      'https://visits.oneentry.cloud/js/script.pageview-props.js',
    );
    expect(script?.getAttribute('data-domain')).toBe(
      'demo.example,all.oneentry.cloud',
    );
    expect(script?.getAttribute('event-visitor_id')).toBe(visitorId);
    expect(consent('banner')).toBeNull();
    expect(consent('choices')).toBeInTheDocument();
  });

  it('keeps the counter off after "Reject" and clears stored tags', () => {
    window.localStorage.setItem('utm_source', 'old');
    render(<ConsentAnalytics site="demo.example" onlyOnHost={HOST} />);
    settle();

    fireEvent.click(consent('reject')!);

    expect(window.localStorage.getItem('cookies')).toBe('false');
    expect(window.localStorage.getItem('utm_source')).toBeNull();
    expect(window.localStorage.getItem('visitor_id')).toBeNull();
    expect(counterScript()).toBeNull();
    expect(consent('banner')).toBeNull();
    expect(consent('choices')).toBeInTheDocument();
  });

  it('obeys Global Privacy Control over a stored "Accept"', () => {
    setGpc(true);
    window.localStorage.setItem('cookies', 'true');
    window.localStorage.setItem('visitor_id', VISITOR_ID);
    window.localStorage.setItem('utm_source', 'old');
    window.localStorage.setItem('metrics_saved_at', String(Date.now()));

    render(<ConsentAnalytics site="demo.example" onlyOnHost={HOST} />);
    settle();

    expect(counterScript()).toBeNull();
    expect(window.localStorage.getItem('visitor_id')).toBeNull();
    expect(window.localStorage.getItem('utm_source')).toBeNull();
    expect(window.localStorage.getItem('metrics_saved_at')).toBeNull();
    expect(consent('banner')).toBeNull();

    // the control stays reachable, but there is nothing to accept
    fireEvent.click(consent('choices')!);
    expect(consent('close')).toBeInTheDocument();
    expect(consent('accept')).toBeNull();
  });
});
