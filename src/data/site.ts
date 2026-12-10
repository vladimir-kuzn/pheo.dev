import type { Messages, MessageKey } from '../i18n';

export const site = {
  name: 'pheo.dev',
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

export function skills(t: Messages): { name: string; stack: string; key?: MessageKey }[] {
  return [
    { name: 'Backend', stack: 'PHP, Laravel, Symfony' },
    { key: 'data', name: t.data, stack: 'PostgreSQL, Redis, Kafka' },
    { key: 'infra', name: t.infra, stack: 'Docker, Kubernetes, CI/CD' },
    { key: 'observability', name: t.observability, stack: 'Grafana, Loki, Prometheus' },
  ];
}
