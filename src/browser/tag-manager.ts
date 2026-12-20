interface TagManagerConfig {
  containerId: string;
  hostname: string;
}

export function installTagManager(config: TagManagerConfig): void {
  // Local builds, tests and previews must never send analytics requests.
  if (window.location.hostname !== config.hostname) return;

  const global = window as Window & { dataLayer?: Array<Record<string, number | string>> };
  const dataLayer = (global.dataLayer ??= []);
  dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });

  const script = document.createElement('script');
  script.async = true;
  script.src =
    'https://www.googletagmanager.com/gtm.js?id=' +
    encodeURIComponent(config.containerId);
  document.head.appendChild(script);
}
