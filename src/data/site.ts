import type { Messages } from '../i18n';
import { SITE_ORIGIN } from '../config/site.ts';

export const site = {
  name: new URL(SITE_ORIGIN).hostname,
  github: 'https://github.com/vladimir-kuzn',
  email: 'work@pheo.dev',
  source: 'https://github.com/vladimir-kuzn/pheo.dev',
  copyrightYear: 2026,
} as const;

export interface Project {
  name: string;
  url?: string;
  mark: string;
  theme: 'fresh' | 'rent' | 'ever' | 'webhooks' | 'pheo';
  description: 'freshcraft' | 'rentInHand' | 'everstyle' | 'serverWebhooks' | 'pheo';
  stack: readonly string[];
}

export const projects = [
  {
    name: 'FreshCraft',
    url: 'https://freshcraft.org/',
    mark: 'F',
    theme: 'fresh',
    description: 'freshcraft',
    stack: ['PHP', 'Laravel', 'Filament', 'REST API', 'OAuth 2.0', 'Redis', 'S3', 'CDN'],
  },
  {
    name: 'Rent In Hand',
    url: 'https://rentinhand.ru/',
    mark: 'R',
    theme: 'rent',
    description: 'rentInHand',
    stack: ['PHP', 'Backend', 'REST API', 'Business Logic'],
  },
  {
    name: 'Everstyle',
    mark: 'E',
    theme: 'ever',
    description: 'everstyle',
    stack: ['Java', 'Fabric', 'Rendering', 'MoLang', 'Gradle'],
  },
  {
    name: 'Server Webhooks',
    url: 'https://modrinth.com/project/qdAcOGwb',
    mark: 'S',
    theme: 'webhooks',
    description: 'serverWebhooks',
    stack: ['Java', 'Forge', 'HTTP', 'Webhooks', 'Gradle'],
  },
  {
    name: 'pheo.dev',
    url: site.source,
    mark: 'P',
    theme: 'pheo',
    description: 'pheo',
    stack: ['Astro', 'TypeScript', 'Playwright', 'GitHub Actions', 'Open Source'],
  },
] as const satisfies readonly Project[];

export function skills(t: Messages): { name: string; stack: string }[] {
  return [
    { name: 'Backend', stack: 'PHP, Laravel, Symfony' },
    { name: t.data, stack: 'PostgreSQL, Redis, Kafka' },
    { name: t.infra, stack: 'Docker, Kubernetes, CI/CD' },
    { name: t.observability, stack: 'Grafana, Loki, Prometheus' },
  ];
}
