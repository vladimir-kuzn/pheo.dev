import { defaultConfig, desktopConfig } from 'lighthouse';
import RobotsTxt from 'lighthouse/core/gather/gatherers/seo/robots-txt.js';
import { profiles } from './performance-budget.mjs';

const device = process.env.LIGHTHOUSE_FORM_FACTOR ?? 'desktop';
const preset = device === 'mobile' ? defaultConfig.settings : desktopConfig.settings;

// Robots crawlers fetch independently of the document's CSP. Supply the actual
// HTTP response to Lighthouse's existing audits through the same artifact.
class RobotsHttp extends RobotsTxt {
  async getArtifact({ baseArtifacts }) {
    const url = new URL('/robots.txt', baseArtifacts.URL.finalDisplayedUrl);
    if (url.origin !== 'http://127.0.0.1:4173') throw new Error('Unexpected test origin');
    const response = await fetch(url, {
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    });
    if (response.status !== 200) throw new Error('robots.txt HTTP ' + response.status);
    return { status: response.status, content: await response.text() };
  }
}

export default {
  ...defaultConfig,
  settings: {
    ...defaultConfig.settings,
    ...preset,
    throttling: { ...preset.throttling, ...profiles[device] },
  },
  artifacts: defaultConfig.artifacts.map((artifact) =>
    artifact.id === 'RobotsTxt'
      ? { ...artifact, gatherer: { implementation: RobotsHttp } }
      : artifact,
  ),
};
