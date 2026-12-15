(() => {
  const measurementId = 'G-VGX4HLW2VL';
  const preferenceKey = 'yuege-analytics';
  let preference;
  let started = false;

  function startAnalytics() {
    if (started) return;
    started = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () {
      window.dataLayer.push(arguments);
    };
    window.gtag('js', new Date());
    window.gtag('config', measurementId, {
      allow_google_signals: false,
      allow_ad_personalization_signals: false
    });

    const tag = document.createElement('script');
    tag.async = true;
    tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId;
    document.head.append(tag);
  }

  try {
    preference = localStorage.getItem(preferenceKey);
  } catch {
    // The current page can still honor a choice when storage is unavailable.
  }

  const settings = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = 'Analytics settings';
  const description = document.createElement('p');
  description.textContent = 'With your permission, this website uses Google Analytics cookies to measure visits, campaign sources, and offer interactions. You can change your choice here.';
  const status = document.createElement('p');
  status.setAttribute('role', 'status');

  function choose(allowed) {
    preference = allowed ? 'yes' : 'no';
    try {
      localStorage.setItem(preferenceKey, preference);
    } catch {
      // Keep the choice in memory for this page.
    }
    window['ga-disable-' + measurementId] = !allowed;
    if (allowed) startAnalytics();
    updateStatus();
  }

  function updateStatus() {
    status.textContent = preference === 'yes' ? 'Analytics allowed.' : 'Analytics off.';
  }

  const allow = document.createElement('button');
  allow.type = 'button';
  allow.textContent = 'Allow analytics';
  allow.addEventListener('click', () => choose(true));
  const decline = document.createElement('button');
  decline.type = 'button';
  decline.textContent = 'Keep analytics off';
  decline.addEventListener('click', () => choose(false));

  settings.style.cssText = 'max-width:65ch;margin:1rem auto;padding:0 1rem';
  settings.open = preference !== 'yes' && preference !== 'no';
  updateStatus();
  settings.append(summary, description, allow, ' ', decline, status);
  (document.querySelector('footer') || document.body).append(settings);

  if (preference === 'yes') startAnalytics();
})();
