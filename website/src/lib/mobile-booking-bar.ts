export function initializeMobileBookingBar(): void {

  const bar = document.querySelector<HTMLElement>(
    '[data-mobile-booking-bar]'
  );

  const sidebar = document.querySelector<HTMLElement>(
    '#experience-booking'
  );

  if (!bar || !sidebar) return;

  if (bar.dataset.initialized === 'true') return;

  bar.dataset.initialized = 'true';

  const media = window.matchMedia(
    '(max-width: 1000px)'
  );

  const inquiryOnly =
    bar.dataset.inquiryOnly === 'true';

  const priceSource = sidebar.querySelector<HTMLElement>(
    '[data-starting-price]'
  );

  const priceTarget = bar.querySelector<HTMLElement>(
    '[data-mobile-price]'
  );

  const labelTarget = bar.querySelector<HTMLElement>(
    '[data-mobile-price-label]'
  );

  const conditionTarget = bar.querySelector<HTMLElement>(
    '[data-mobile-price-condition]'
  );

  const currencyTarget = bar.querySelector<HTMLElement>(
    '[data-mobile-currency-note]'
  );

  const de =
    document.documentElement.lang === 'de';

  let bookingVisible = false;

  function synchronizePrice(): void {

    if (inquiryOnly) return;

    const amount = priceSource?.querySelector(
      '[data-starting-amount]'
    )?.textContent?.trim();

    const condition = priceSource?.querySelector(
      '[data-starting-condition]'
    )?.textContent?.trim();

    const currencyNote =
      priceSource?.querySelector<HTMLElement>(
        '[data-starting-currency-note]'
      );

    const validPrice = Boolean(
      priceSource &&
      !priceSource.hidden &&
      amount
    );

    if (priceTarget) {
      priceTarget.textContent = validPrice
        ? amount!
        : de ? 'Auf Anfrage' : 'On request';
    }

    if (labelTarget) {
      labelTarget.hidden = !validPrice;
    }

    if (conditionTarget) {
      conditionTarget.textContent = condition ?? '';
      conditionTarget.hidden =
        !validPrice || !condition;
    }

    if (currencyTarget) {
      currencyTarget.textContent =
        currencyNote?.textContent ?? '';

      currencyTarget.hidden =
        !validPrice ||
        !currencyNote ||
        currencyNote.hidden;
    }
  }

  function updateVisibility(): void {

    if (!bar) return;

    const shouldHide =
      !media.matches ||
      bookingVisible;

    if (
      shouldHide &&
      sidebar &&
      !bar.hidden &&
      bar.contains(document.activeElement)
    ) {
      if (!sidebar.hasAttribute('tabindex')) {
        sidebar.setAttribute('tabindex', '-1');
      }

      sidebar.focus({ preventScroll: true });
    }

    if (bar.hidden !== shouldHide) {
      bar.hidden = shouldHide;
    }

    document.body.style.setProperty(
      '--mobile-booking-space',
      bar.hidden
        ? '0px'
        : `${Math.ceil(bar.getBoundingClientRect().height)}px`
    );
  }

  function checkBookingVisibility(): void {

    if (!sidebar) return;

    const bounds = sidebar.getBoundingClientRect();

    const headerHeight =
      document.querySelector('header.header')
        ?.getBoundingClientRect().bottom ?? 0;

    bookingVisible =
      bounds.top < window.innerHeight - 80 &&
      bounds.bottom > headerHeight + 80;

    updateVisibility();
  }

  // Keep the reserved viewport space synchronized
  // with the actual rendered booking bar height.
  if (typeof ResizeObserver !== 'undefined') {

    const barResizeObserver = new ResizeObserver(() => {

      const height = bar.hidden || !media.matches
        ? 0
        : Math.ceil(bar.getBoundingClientRect().height);

      const value = `${height}px`;

      if (
        document.body.style.getPropertyValue(
          '--mobile-booking-space'
        ) !== value
      ) {
        document.body.style.setProperty(
          '--mobile-booking-space',
          value
        );
      }
    });

    barResizeObserver.observe(bar);
  }

  if (priceSource) {

    const priceObserver = new MutationObserver(() => {
      synchronizePrice();
      updateVisibility();
    });

    priceObserver.observe(priceSource, {
      childList: true,
      characterData: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['hidden']
    });
  }

  if (typeof IntersectionObserver !== 'undefined') {

    const visibilityObserver =
      new IntersectionObserver(
        checkBookingVisibility,
        {
          rootMargin: '-80px 0px -80px 0px',
          threshold: 0
        }
      );

    visibilityObserver.observe(sidebar);
  }

  let scheduled = false;

  function scheduleVisibilityCheck(): void {

    if (scheduled) return;

    scheduled = true;

    requestAnimationFrame(() => {
      scheduled = false;
      checkBookingVisibility();
    });
  }

  window.addEventListener(
    'scroll',
    scheduleVisibilityCheck,
    { passive: true }
  );

  window.addEventListener(
    'resize',
    scheduleVisibilityCheck,
    { passive: true }
  );

  media.addEventListener(
    'change',
    checkBookingVisibility
  );

  window.addEventListener(
    'vh:currency-change',
    () => {
      requestAnimationFrame(() => {
        synchronizePrice();
        updateVisibility();
      });
    }
  );

  window.addEventListener('pageshow', () => {
    synchronizePrice();
    checkBookingVisibility();
  });

  bar.querySelector<HTMLAnchorElement>(
    '.mobile-booking-action'
  )?.addEventListener('click', event => {

    event.preventDefault();

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    sidebar.focus({ preventScroll: true });

    sidebar.scrollIntoView({
      behavior: reducedMotion ? 'instant' : 'smooth',
      block: 'start'
    });
  });

  synchronizePrice();
  checkBookingVisibility();
}
