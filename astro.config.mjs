import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

export default defineConfig({
  integrations: [react()],
  output: 'static',
  // Preserve the existing whitespace behavior when upgrading Astro.
  compressHTML: true,
  build: { format: 'directory' },
  redirects: {
    '/about': { status: 301, destination: '/project/#data-sourcing' },
  },
  site: 'https://gsocorganizations.xyz',
});
