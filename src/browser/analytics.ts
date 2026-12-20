interface AnalyticsConfig {
  measurementId: string;
  hostname: string;
}

export function installAnalytics(config: AnalyticsConfig): void {
  if (window.location.hostname !== config.hostname) return;

  const global = window as Window & { dataLayer?: unknown[] };
  const dataLayer = (global.dataLayer ??= []);
  function gtag(..._args: unknown[]): void {
    // Preserve the Arguments object required by the standard Google tag bootstrap.
    // eslint-disable-next-line prefer-rest-params
    if (_args.length) dataLayer.push(arguments);
  }

  gtag('js', new Date());
  gtag('config', config.measurementId, {
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });

  const script = document.createElement('script');
  script.async = true;
  script.src =
    'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(config.measurementId);
  document.head.appendChild(script);
}
