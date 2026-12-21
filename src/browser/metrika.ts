interface Metrika {
  (...args: unknown[]): void;
  a?: IArguments[];
  l?: number;
}

export function installMetrika(config: { id: number; hostname: string }): void {
  if (window.location.hostname !== config.hostname) return;

  const src = 'https://mc.yandex.ru/metrika/tag.js?id=' + config.id;
  if (Array.from(document.scripts).some((script) => script.src === src)) return;

  const global = window as Window & { ym?: Metrika; dataLayer?: unknown[] };
  global.dataLayer ??= [];
  const ym: Metrika = (global.ym ??= function () {
    // Keep the Arguments objects expected by the Metrika loader.
    // eslint-disable-next-line prefer-rest-params
    (ym.a ??= []).push(arguments);
  });
  ym.l = Date.now();
  ym(config.id, 'init', {
    ssr: true,
    clickmap: true,
    ecommerce: 'dataLayer',
    referrer: document.referrer,
    url: window.location.href,
    accurateTrackBounce: true,
    trackLinks: true,
  });

  const script = document.createElement('script');
  script.async = true;
  script.src = src;
  document.head.appendChild(script);
}
