import { expect, test } from '@playwright/test';

test('public pages expose metadata', async ({ page }) => {
  await page.goto('/blog');
  await expect(page).toHaveTitle(/블로그/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'ko');

  const script = page.locator('script[type="application/ld+json"]');
  const jsonLd = await script.textContent();
  expect(JSON.parse(jsonLd ?? '{}')).toMatchObject({
    '@type': 'Organization',
    name: 'kgu developers',
  });
});

test('the browser tab and web app manifest serve the KD logo', async ({
  page,
  request,
}) => {
  await page.goto('/blog');
  const icon = page.locator('link[rel="icon"]');
  const manifestLink = page.locator('link[rel="manifest"]');
  await expect(icon).toHaveAttribute('href', '/images/kd-logo.svg');
  await expect(manifestLink).toHaveAttribute('href', '/manifest.webmanifest');

  const manifestResponse = await request.get('/manifest.webmanifest');
  expect(manifestResponse.ok()).toBe(true);
  const manifest = await manifestResponse.json();
  expect(manifest).toMatchObject({
    short_name: 'KD',
    start_url: '/blog',
    icons: [
      { src: '/images/kd-logo.svg', sizes: 'any', type: 'image/svg+xml' },
    ],
  });
  const imageResponse = await request.get(manifest.icons[0].src);
  expect(imageResponse.ok()).toBe(true);
  expect(imageResponse.headers()['content-type']).toContain('image/svg+xml');
});

test('SEO endpoints stay non-indexable without a build-time origin', async ({
  request,
}) => {
  const [robots, sitemap] = await Promise.all([
    request.get('/robots.txt'),
    request.get('/sitemap.xml'),
  ]);

  expect(robots.ok()).toBe(true);
  expect(sitemap.ok()).toBe(true);
  expect(sitemap.headers()['content-type']).toContain('application/xml');

  const robotsText = await robots.text();
  expect(robotsText).toContain('User-Agent: *');
  expect(robotsText).toContain('Disallow: /');
  expect(robotsText).not.toContain('Sitemap:');

  const sitemapXml = await sitemap.text();
  expect(sitemapXml).toContain('<urlset');
  expect(sitemapXml).not.toContain('<loc>');
});
