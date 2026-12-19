import { projects, site } from '../../src/data/site';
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
      const groups = [true, false]
        .map((featured) => ({
          title: featured ? t.projects : t.otherProjects,
          items: projects.filter((p) => p.featured === featured),
        }))
        .filter((group) => group.items.length);
      await expect(page.locator('#work h2')).toHaveText(groups.map((g) => g.title));
      await expect(page.locator('#about a[href^="mailto:"]')).toHaveAttribute(
        'href',
        'mailto:' + site.email,
      );
      for (const [index, group] of groups.entries()) {
        await expect(page.locator('#work section').nth(index).locator('h3')).toHaveText(
          group.items.map((p) => p.name),
        );
      }
      const cards = page.locator('#work .project');
      await expect(cards).toHaveCount(projects.length);
      for (const project of projects) {
        const card = cards.filter({
          has: page.getByRole('heading', { name: project.name, exact: true }),
        });
        await expect(card.locator('p').first()).toHaveText(t[project.description]);
        const path = '/' + locale + '/projects/' + project.slug + '/';
        await expect(card).toHaveAttribute('href', path);
        await expect(card).not.toHaveAttribute('target', '_blank');
        await card.click();
        await expect(page.locator('h1')).toHaveText(project.name);
        if (project.link) {
          const external = page.locator('main .links a');
          await expect(external).toHaveAttribute('href', project.link.url);
          await expect(external).toHaveAttribute('target', '_blank');
          await expect(external).toHaveAttribute('rel', 'noopener');
          await expect(external).toContainText(t[project.link.label]);
        } else await expect(page.locator('main .links a')).toHaveCount(0);
        const notes = page.locator('main .note-row');
        for (const link of await notes.all()) {
          const language = await link.getAttribute('hreflang');
          await link.click();
          const back = page.locator(`main a[href="/${language}/projects/${project.slug}/"]`);
          await expect(back).toBeVisible();
          if (language === locale) await back.click();
          else await page.goBack();
        }
        await page.locator('.back-link').click();
      }
    });
  }
}
