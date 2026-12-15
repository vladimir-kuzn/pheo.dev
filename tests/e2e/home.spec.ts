import { projects, site, type Project } from '../../src/data/site';
import { test, expect, languages, route } from './fixtures';
import { translate } from './site-assertions';

for (const locale of languages) {
  for (const device of ['desktop', 'mobile'] as const) {
    test('portfolio renders configured projects ' + locale + ' ' + device, async ({ page }) => {
      await page.setViewportSize(
        device === 'mobile' ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      );
      expect((await page.goto(route(locale)))?.ok()).toBe(true);
      const t = translate(locale);
      await expect(page.locator('h1')).toHaveText(t.name + '.');
      await expect(page.locator('#work h2')).toHaveText(t.projects);
      await expect(page.locator('#about a[href^="mailto:"]')).toHaveAttribute(
        'href',
        'mailto:' + site.email,
      );
      const cards = page.locator('#work .project');
      await expect(cards).toHaveCount(projects.length);
      await expect(cards.locator('h3')).toHaveText(projects.map((project) => project.name));
      for (const project of projects as readonly Project[]) {
        const card = cards.filter({
          has: page.getByRole('heading', { name: project.name, exact: true }),
        });
        await expect(card.locator('p').first()).toHaveText(t[project.description]);
        if (project.url) {
          await expect(card).toHaveJSProperty('tagName', 'A');
          await expect(card).toHaveAttribute('href', project.url);
          await expect(card.locator('.arrow')).toHaveCount(1);
        } else {
          await expect(card).toHaveJSProperty('tagName', 'ARTICLE');
          await expect(card.locator('a, .arrow')).toHaveCount(0);
          await expect(card).not.toHaveAttribute('href', /.+/);
        }
      }
    });
  }
}
