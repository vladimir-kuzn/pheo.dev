import type { Messages } from '../i18n';
import { SITE_ORIGIN } from '../config/site.ts';

export const site = {
  name: new URL(SITE_ORIGIN).hostname,
  github: 'https://github.com/vladimir-kuzn',
  email: 'vladimir@pheo.dev',
  source: 'https://github.com/vladimir-kuzn/pheo.dev',
  copyrightYear: 2026,
} as const;

export interface Project {
  name: string;
  url: string;
  mark: string;
  theme: 'fresh' | 'ever';
  description: 'freshcraft' | 'everstyle';
  stack: readonly string[];
}

export const projects = [
  {
    name: 'FreshCraft',
    url: 'https://freshcraft.org/',
    mark: 'F',
    theme: 'fresh',
    description: 'freshcraft',
    stack: ['Laravel', 'REST API', 'S3', 'CDN'],
  },
  {
    name: 'Everstyle',
    url: 'https://github.com/vladimir-kuzn/Everstyle-Public-Assets',
    mark: 'E',
    theme: 'ever',
    description: 'everstyle',
    stack: ['Java', 'Fabric', 'Open Source'],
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
