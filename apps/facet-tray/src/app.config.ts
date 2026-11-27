/**
 * App configuration. No React imports here: tools/seed-fabric.mjs loads this file in Node.
 */
import type { Persona } from '@x10/shared/identity';
import type { AppConfig } from '@x10/shared/runtime';

import { defs, type Schema } from './model';
import { seed } from './seed';

export const personas: Persona[] = [
  { sub: 'demo-lead', name: 'Alex Rivera', email: 'alex@example.com', isAdmin: true, role: 'Study lead' },
  { sub: 'demo-sam', name: 'Sam Taylor', email: 'sam@example.com', isAdmin: false, role: 'Candidate (FA-400)' },
  { sub: 'demo-maya', name: 'Maya Chen', email: 'maya@example.com', isAdmin: false, role: 'Candidate (Go ready)' },
];

export const config: AppConfig<Schema> = {
  appId: 'facet-tray',
  title: 'Facet Tray',
  tagline: 'Certification study plans weighted by exam blueprint',
  accent: 'violet',
  logoPaths: [
    'M6 4h12l4 6-10 11L2 10z',
    'M2 10h20',
    'M12 21L8 10l4-6 4 6z',
  ],
  defs,
  personas,
  seed,
  nav: [
    { to: '/', label: 'Tray', end: true },
    { to: '/bench', label: "Glazier's bench" },
    { to: '/cut-list', label: 'Cut list' },
    { to: '/kiln', label: 'Kiln' },
    { to: '/light-meter', label: 'Light meter' },
    { to: '/about', label: 'About' },
  ],
};
