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
  slug: string;
  featured: boolean;
  name: string;
  link?: { url: string; label: 'website' | 'source' | 'modrinth' };
  mark: string;
  theme: 'fresh' | 'rent' | 'ever' | 'webhooks' | 'pheo';
  description: 'freshcraft' | 'rentInHand' | 'everstyle' | 'serverWebhooks' | 'pheo';
  stack: readonly string[];
}

export const projects: readonly Project[] = [
  {
    name: 'FreshCraft',
    slug: 'freshcraft',
    featured: true,
    link: { url: 'https://freshcraft.org/', label: 'website' },
    mark: 'F',
    theme: 'fresh',
    description: 'freshcraft',
    stack: [
      'PHP',
      'Laravel',
      'PostgreSQL',
      'Redis',
      'Filament',
      'REST API',
      'OAuth 2.0',
      'RCON',
      'S3',
      'CDN',
      'Docker',
    ],
  },
  {
    name: 'Rent In Hand',
    slug: 'rent-in-hand',
    featured: true,
    link: { url: 'https://rentinhand.ru/', label: 'website' },
    mark: 'R',
    theme: 'rent',
    description: 'rentInHand',
    stack: ['PHP', 'REST API'],
  },
  {
    name: 'pheo.dev',
    slug: 'pheo-dev',
    featured: true,
    link: { url: site.source, label: 'source' },
    mark: 'P',
    theme: 'pheo',
    description: 'pheo',
    stack: ['Astro', 'TypeScript', 'Playwright', 'GitHub Actions'],
  },
  {
    name: 'Everstyle',
    slug: 'everstyle',
    featured: false,
    mark: 'E',
    theme: 'ever',
    description: 'everstyle',
    stack: ['Java', 'Fabric', 'Rendering', 'MoLang', 'Gradle'],
  },
  {
    name: 'Server Webhooks',
    slug: 'server-webhooks',
    featured: false,
    link: { url: 'https://modrinth.com/project/qdAcOGwb', label: 'modrinth' },
    mark: 'S',
    theme: 'webhooks',
    description: 'serverWebhooks',
    stack: ['Java', 'Forge', 'HTTP', 'Webhooks', 'Gradle'],
  },
];

export function skills(t: Messages): { name: string; stack: string }[] {
  return [
    { name: 'Backend', stack: 'PHP, Laravel' },
    { name: t.data, stack: 'PostgreSQL, Redis' },
    { name: t.infra, stack: 'Docker, CI/CD' },
    { name: t.observability, stack: 'Grafana, Loki' },
  ];
}
