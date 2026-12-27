import { defineConfig } from 'vite';

// A shared link's picture (public/share.jpg) has to be given by its full address, so only a build that knows its site
// has one: SITE_URL (npm run build:online).
const site = process.env.SITE_URL?.replace(/\/$/, '');
const sharePicture = {
  name: 'share-picture',
  transformIndexHtml: () => (!site ? [] : [
    ['og:url', `${site}/`], ['og:image', `${site}/share.jpg`], ['og:image:type', 'image/jpeg'], ['og:image:width', '1200'], ['og:image:height', '630'],
    ['og:image:alt', 'A full moon over the title Midnight Shift'],
  ].map(([property, content]) => ({ tag: 'meta', attrs: { property, content }, injectTo: 'head' }))
    .concat({ tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' }, injectTo: 'head' })),
};

// Which commit this is, for error reports (src/app/errorReport.js): in the page, not the code, so tools/read-error.mjs can
// build the very same code again. Cloudflare's builds name it.
const commit = process.env.WORKERS_CI_COMMIT_SHA?.slice(0, 12);
const buildName = { name: 'build-name', transformIndexHtml: () => (commit ? [{ tag: 'meta', attrs: { name: 'build', content: commit }, injectTo: 'head' }] : []) };

// Relative base so the built app works from any subpath (e.g. GitHub Pages).
export default defineConfig({
  base: './',
  plugins: [sharePicture, buildName],
});
