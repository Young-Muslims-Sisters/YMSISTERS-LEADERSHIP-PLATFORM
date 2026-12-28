# Resources

Handbooks, guides, reports and forms in one place, plus the finance team's handbooks and quarterly reports.

## Pages

| Page | What it shows | Who can open it |
|---|---|---|
| `/resources` | Everything, with search and a list of categories | Anyone who can see the directory |
| `/resources?category=finance` | One category already chosen. Works for any of them | Same |
| `/resources/finance/<page>` | One finance handbook or report, such as `nn-handbook`, filling the whole window | Same |

Resources are links. A Google file still needs its own sharing set so YM emails can open it.

## Who can edit

IT admins, and anyone listed in `private.resource_editors`. They see **Add a resource** and **Edit**. "Pin to the top" in that form shows a resource in a Pinned section above the list. Nothing is pinned for now, so the section is hidden.

```sql
insert into private.resource_editors values ('name@ymsisters.com');
```

The database enforces this (`supabase/migrations/20261223000001_resources.sql`, tested in `10_resources.test.sql`). Every change is kept in `audit_log`.

Categories are rows in `resource_categories`, listed A to Z. Keep the slug `reports` (sorted newest first).

## Testing before everyone sees it

Resources starts closed: only editors (IT admins and `private.resource_editors`) see the tab and its pages. Open it to everyone in the directory with:

```sql
update private.resource_access set is_open = true;
```

## The real links

This repo is public, so real document links are never committed. They live in `supabase/private/resources.sql`, which Git ignores. `seeds/demo_resources.sql` has fictional ones for local use.

## Finance handbooks and reports

The finance team edits these web pages in their own GitHub repos. The portal keeps a copy of each in `finance_pages`.

1. Someone pushes to the repo's main branch.
2. The next time anyone opens the page, the portal looks for a newer version, at most once every 10 minutes. The daily cron looks too.
3. The newer version is saved, and shows from the next visit.

- If GitHub is down or the file is broken, the last working copy stays up. Vercel's logs say why (search for `[finance]`).
- Images stored next to the page in the repo are placed inside the copy. Changing only an image shows after the page itself changes.
- Google Sheets that a report reads (its NN balances) are fetched by the server and handed to the page. The sheet must stay published as CSV.
- Pages open in a new tab, full screen, exactly as the finance team made them. They are served sandboxed, so their code cannot reach the portal or anyone's sign-in, and cannot use cookies or browser storage.
- Drafts belong on another branch. Only the main branch is shown.

**A page needs to be** one complete HTML file under 3 MB, with its styles inside it, and outside links that open in a new tab (`target="_blank"`).

### Connect the repos

The portal reads private repos with a token. An owner of the GitHub organization makes it:

1. GitHub > Settings > Developer settings > Personal access tokens > Fine-grained tokens > Generate new token.
2. Resource owner: the organization. Repository access: **Only select repositories**, then the finance repos.
3. Permissions > Repository permissions > **Contents: Read-only**.
4. Save it on Vercel as `FINANCE_GITHUB_TOKEN`, marked **Sensitive**, and redeploy.

The token expires. Note the date, because pages stop updating (but stay up) once it does.

### Add a page, such as the next quarterly report

Any editor can do this, with no code:

1. On GitHub, open the finished `.html` file on the main branch and copy the link from the address bar.
2. In Resources, choose **Add a resource**, paste the link, add a title, and choose Reports for a report or Finance for a handbook.

The portal copies the page before saving, so a wrong link shows an error instead of an empty page. Only GitHub accounts already used by a finance page are accepted. IT adds the first page from any other account:

```sql
insert into public.finance_pages (slug, repo, file) values ('page-name', 'owner/repo', 'file-name.html');
insert into public.resources (title, url, kind, category_slug) values ('Page name', '/resources/finance/page-name', 'web_page', 'finance');
```

A new private repo also has to be added to the token. Removing a page from Resources hides it.
