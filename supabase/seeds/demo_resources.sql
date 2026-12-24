-- LOCAL DEVELOPMENT ONLY. Fictional resources and a sample finance page. Safe to re-run.
-- This repo is public: never put real document links here.
update private.resource_access set is_open = true;

insert into public.resources (title, url, kind, category_slug, updated_on, is_pinned) values
  ('Sample Finances Handbook',       '/resources/finance/sample-handbook',        'web_page',     'finance',         null,         false),
  ('Sample Coordinator Handbook',    'https://example.test/coordinator-handbook', 'google_doc',   'onboarding',      '2026-12-01', false),
  ('Sample Annual Planning Guide',   'https://example.test/planning-guide',       'google_doc',   'annual-planning', '2026-11-01', false),
  ('Sample NeighborNet Mastersheet', 'https://example.test/mastersheet',          'google_sheet', 'annual-planning', '2026-12-01', false),
  ('Sample Halaqah Toolkit',         'https://example.test/halaqah-toolkit',      'pdf',          'halaqah',         '2026-08-01', false),
  ('Sample Annual Waiver',           'https://example.test/waiver',               'google_form',  'safety',          '2026-10-01', false),
  ('Sample Budget Policy',           'https://example.test/budget-policy',        'google_doc',   'finance',         '2026-03-01', false),
  ('Sample Reimbursement Form',      'https://example.test/reimbursement',        'form',         'finance',         null,         false),
  ('Sample Logos',                   'https://example.test/logos',                'drive_folder', 'branding',        '2026-09-01', false),
  ('Sample Annual Report 2025',      'https://example.test/report-2025',          'pdf',          'reports',         null,         false),
  ('Sample Annual Report 2024',      'https://example.test/report-2024',          'pdf',          'reports',         null,         false)
on conflict (url) do nothing;

-- Never checked against GitHub: there is no such repo.
insert into public.finance_pages (slug, repo, file, commit_sha, changed_at, checked_at, html) values ('sample-handbook', 'example/sample', 'index.html', 'sample', '2026-12-22T18:00:00Z', 'infinity', $html$<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sample finance handbook</title>
<style>
  html { scroll-behavior: smooth; scroll-padding-top: 16px }
  body { margin: 0; color: #1d3226; font: 16px/1.65 system-ui, sans-serif }
  nav { padding: 24px; background: #f3f8f4 }
  nav strong { display: block; margin-bottom: 8px }
  nav a { display: block; padding: 7px 0; color: #397451; text-decoration: none }
  nav a:hover { text-decoration: underline }
  main { max-width: 720px; padding: 32px 24px 80px }
  h1 { margin: 0 0 8px; color: #043222; font-size: 32px; line-height: 1.25 }
  h2 { margin: 44px 0 8px; color: #043222; font-size: 22px }
  .note { padding: 14px 18px; border-radius: 10px; background: #f3e7b3 }
  @media (min-width: 800px) {
    nav { position: fixed; inset: 0 auto 0 0; width: 220px; overflow-y: auto }
    main { margin-left: 268px; padding-top: 40px }
  }
</style>
</head>
<body>
<nav aria-label="Handbook sections"><strong>Sections</strong>
  <a href="#accounts">Where money is kept</a><a href="#income">Logging income</a><a href="#expenses">Logging expenses</a>
  <a href="#cash">Cash on hand</a><a href="#help">Getting help</a></nav>
<main>
  <h1>Finance handbook</h1>
  <p class="note"><b>This is a sample</b> for local development.</p>
  <h2 id="accounts">Where money is kept</h2><p>Sample text. The handbook keeps its own design, sections and links inside this frame.</p>
  <p>The finance team edits it in GitHub, and this page follows.</p>
  <h2 id="income">Logging income</h2><p>Sample text for how a NeighborNet records money it received.</p>
  <ol><li>Collect the money.</li><li>Submit the form.</li><li>Keep the receipt.</li></ol>
  <h2 id="expenses">Logging expenses</h2><p>Sample text for how a NeighborNet records money it spent.</p>
  <ul><li>What needs a receipt</li><li>What needs approval first</li><li>How long it takes</li></ul>
  <h2 id="cash">Cash on hand</h2><p>Sample text for who holds cash and how it is counted.</p>
  <p>More sample text, so there is something to scroll through.</p>
  <h2 id="help">Getting help</h2><p>Sample text. See the <a href="https://example.test/finance-help" target="_blank" rel="noopener">finance help page</a>.</p>
</main>
</body>
</html>$html$)
on conflict (slug) do nothing;
