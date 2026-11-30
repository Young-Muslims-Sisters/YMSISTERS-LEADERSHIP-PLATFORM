# SRC notification emails

**How it works:** when someone submits the form, one short email goes to the SRC for their subregion right after the submission is saved. It is only an update, so there is nothing to approve. It includes their name, email, location, involvement and current positions, and who to contact if something is wrong. It never includes birthday, ethnicity, address or other private answers.

- **No SRC for the subregion** (Louisiana, Maryland, Massachusetts) **or a region-only answer:** the email goes to the fallback address instead.
- **Someone answers "No, I need one" to the YM email question:** a separate email goes to IT (aleeza.bhatti@ymsisters.com) with their name, personal email, phone and location, so a YM email can be made for them.
- **Links:** SRC emails link to the directory; YM email alerts link to the IT dashboard.
- **Sending fails:** it is retried (after 5, 20, 45 and 80 minutes, up to 5 tries) by a daily Vercel Cron job. An email is never sent twice.
- **IT dashboard** shows each submission's email as Queued, Sending, Sent, Failed or No route, with the recipient and last error. An email stuck in "Sending" may or may not have gone out, so it is not retried automatically.

## Recipients (2027)

Kept in [`supabase/notification_recipients.sql`](../supabase/notification_recipients.sql). To change one, edit that file and run it on the live database.

| Subregion | SRC |
|---|---|
| Connecticut | yaqeen.el@ymsisters.com |
| Chicago | yumna.alikhan@ymsisters.com |
| Dallas | sulphia.iqbal@ymsisters.com |
| Houston | nadia.siddiqi@ymsisters.com |
| Florida | maryam.hoosain@ymsisters.com |
| Georgia | wardah.siraj@ymsisters.com |
| Virginia | ayesha.shaik@ymsisters.com |
| New York West | uswa@ymsisters.com |
| New York East | loubna.bensmail@ymsisters.com |
| New Jersey North | reem.abouganba@ymsisters.com |
| New Jersey Central | saadia.shaik@ymsisters.com |
| New Jersey South | simra.arshad@ymsisters.com |
| **Everyone else** | aleeza.bhatti@ymsisters.com |
| **Needs a YM email** (IT alert) | aleeza.bhatti@ymsisters.com |

These are personal addresses, so update them when SRCs change.

## Still needed before emails go out for real

| Setting (Vercel) | Value |
|---|---|
| `EMAIL_TRANSPORT` | `smtp` |
| `EMAIL_FROM` | The sending address, e.g. `YM Sisters Leadership <leadership@ymsisters.com>` |
| `SMTP_HOST`, `SMTP_PORT` | `smtp.gmail.com`, `465` for Google Workspace |
| `SMTP_USER`, `SMTP_PASSWORD` | The sending account and its [app password](https://support.google.com/accounts/answer/185833) (mark **Sensitive**) |
| `IT_CONTACT_EMAIL` | Who SRCs email about wrong information |
| `CRON_SECRET` | Any long random string |
| `EMAIL_START_AT` (optional) | Hold all emails until this time, e.g. `2026-12-04T12:00:00Z`. Held emails go out on the next daily run (1pm UTC). |

Until `EMAIL_TRANSPORT` is set, emails wait as "Queued" and go out on the first daily run after it is set. Submissions from before the live database was updated stay "No route" and are not emailed.
