import type { DemoScript } from '@x10/shared/demo';

export const script: DemoScript = {
  title: 'Facet Tray: certification study plans weighted by exam blueprint',
  persona: 'demo-sam',
  scenes: [
    {
      id: 'hook',
      say: [
        'Each certification exam sits as a velvet lapidary tray where every skill area is a gemstone sized by exam weight.',
        'Measured areas gleam with cut facets, while unmeasured heavy domains stay frosted at a forty-percent prior.',
      ],
      run: async (h) => {
        await h.goto('/', 'demo-sam');
        await h.pause(1800);
      },
    },
    {
      id: 'lenses',
      say: [
        'Switching lenses moves from weighted mastery to time invested, latest practice scores, and readiness checks.',
        'The Readiness lens highlights any domain sitting below the fifty-percent floor that blocks a Go verdict.',
      ],
      run: async (h) => {
        await h.click(h.page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: 'Time' }));
        await h.pause(1100);
        await h.click(h.page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: 'Readiness' }));
        await h.pause(1100);
        await h.click(h.page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: 'Mastery' }));
        await h.pause(700);
      },
    },
    {
      id: 'today-focus',
      say: [
        'The Today panel ranks the highest-return domain to study next, overdue spaced reviews, and voucher warnings.',
        'Clicking the top item opens the stone inspector for the frosted twenty-four-percent Lakehouse domain.',
      ],
      run: async (h) => {
        await h.click(h.page.locator('aside button').first());
        await h.pause(1500);
      },
    },
    {
      id: 'cut-list',
      say: [
        'On the Cut list, weekly study hours allocate automatically to the biggest weighted gaps in exact fifteen-minute increments.',
        'Feasibility tells you immediately whether you have enough hours left before exam day.',
      ],
      run: async (h) => {
        await h.goto('/cut-list', 'demo-sam');
        await h.pause(1500);
      },
    },
    {
      id: 'kiln',
      say: [
        'In the Kiln, logging a second practice test polishes the frosted stone and schedules the next spaced review automatically.',
        'Scores under sixty percent return tomorrow; ninety percent and above wait fourteen days.',
      ],
      run: async (h) => {
        await h.goto('/kiln', 'demo-sam');
        await h.fill(h.page.getByLabel('Score (%)'), '84');
        await h.click(h.page.getByRole('button', { name: 'Record session' }));
        await h.pause(1400);
      },
    },
    {
      id: 'voucher-guard',
      say: [
        'On the Glazier bench, booking an exam after your voucher expiry date is blocked with both dates shown clearly.',
      ],
      run: async (h) => {
        await h.goto('/bench', 'demo-lead');
        await h.pause(1400);
      },
    },
    {
      id: 'light-meter',
      say: [
        'The Light meter gives an honest Go or Hold verdict and lets a study lead review cohort readiness and expiring vouchers.',
        'Built on Microsoft Fabric Apps, Facet Tray turns certification prep into a measured weekly plan.',
      ],
      run: async (h) => {
        await h.goto('/light-meter', 'demo-lead');
        await h.pause(1800);
      },
    },
  ],
};
