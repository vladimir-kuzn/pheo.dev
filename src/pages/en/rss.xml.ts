import type { APIRoute } from 'astro';
import { buildFeed } from '../../data/rss';

export const GET: APIRoute = ({ site }) => buildFeed(site, 'en');
