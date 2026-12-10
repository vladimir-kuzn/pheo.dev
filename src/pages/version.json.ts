import type { APIRoute } from 'astro';

export const GET: APIRoute = () => {
  const sha = process.env.GITHUB_SHA ?? 'local';
  if (sha !== 'local' && !/^[a-f0-9]{40}$/.test(sha)) throw new Error('Invalid build revision');
  return Response.json({ sha });
};
