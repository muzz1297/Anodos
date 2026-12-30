# Putting the backend online

The app on a phone needs the backend at an `https` address. This guide uses
[Render](https://render.com) for the server and [Supabase](https://supabase.com) for the
database and photos. The setup is in `render.yaml`.

It takes about an hour. The owner of this GitHub repository has to do the Render part,
because Render needs access to the repository.

## What it costs

Prices from December 2026, in US dollars per month:

| | For testing | For real users |
| --- | --- | --- |
| Render | $7 | $7 |
| Supabase | $0, without backups | from $25, with daily backups |
| Resend (emails) | $0, up to 100 emails a day | $0, up to 100 emails a day |

Before real people use the app, get backups. Without them, a mistake can delete
everyone's workouts for good.

Render also has a free plan, but it sleeps after 15 minutes without visitors. The next
person then waits about a minute, and challenge results arrive late. See
[Trying it for free](#trying-it-for-free).

## 1. Supabase

1. Create a project in the region **Southeast Asia (Singapore)**. The server runs there
   too, and every request gets slower if they are far apart. The region can't be changed
   later. Save the database password, and use only letters and numbers in it.
2. Under Storage, create a bucket named `profile-photos` and make it **public**.
3. Note three values:
   - **Database address:** click Connect at the top, choose **Session pooler**, and copy
     the address. Put in your password and add `?connection_limit=5` at the end:
     `postgresql://postgres.abcd:PASSWORD@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres?connection_limit=5`
   - **Project address:** `https://abcd.supabase.co`, with the same `abcd` as above.
   - **Secret key:** under Settings > API Keys. It starts with `sb_secret_`.

The database address and the secret key give full access to everyone's data. Only enter
them on Render, and never send them in a chat or commit them.

## 2. Render

1. Create an account and connect it to GitHub, with access to this repository.
2. Choose New > Blueprint and pick this repository. Render reads `render.yaml` and asks
   for these values:

   | Name | Value |
   | --- | --- |
   | `DATABASE_URL` | the database address |
   | `SUPABASE_URL` | the project address |
   | `SUPABASE_SERVICE_ROLE_KEY` | the secret key |
   | `SUPPORT_EMAIL` | where users can write to. Everyone can see it |
   | `OPERATOR_NAME` | the person or company that runs ANODOS. Everyone can see it |

3. Start it and wait until the service is **Live**. Render creates the tables and the
   exercise list by itself. If it fails, the reason is in the logs of the deploy.

## 3. Check it

Copy the address from the top of the service's page on Render and run this in `server/`:

```
npm install
npm run check-online -- https://anodos-backend.onrender.com
```

Every line should have a ✓. If not, the text below it says what to do.

## 4. Emails

Password resets and reports are sent by email. This needs your own domain, and until it
is done, the app says that password reset isn't available.

1. Create an account on [Resend](https://resend.com), add your domain and follow the
   steps to verify it. Then create an API key.
2. On Render, under Environment, add `RESEND_API_KEY` with that key and `EMAIL_FROM`
   with the sender, for example `ANODOS <no-reply@your-domain.com>`.

## 5. Connect the app

Give the address to the builds on GitHub (README, "Automatic checks") and start a new
run. Install that APK and go through the [phone checklist](phone-checklist.md).

The address is built into the app. Before the app goes into the Play Store, add your own
domain on Render, for example `api.your-domain.com`, and use that. Otherwise you can
never leave Render without breaking the app for everyone who hasn't updated.

## Afterwards

- **Updates:** after a merge into main that changes `server/`, Render waits for the
  checks on GitHub and then puts the new version online. If a change to the tables would
  delete data, the update stops and the old version keeps running.
- **Changing a value:** on Render, under Environment. Values for settings that are added
  to `render.yaml` later also have to be entered there, because Render only asks once.
- **Subscriptions:** add `REVENUECAT_SECRET_KEY` and `REVENUECAT_PROJECT_ID` there when
  you set them up (README, "Subscriptions"). Render has already made up a value for
  `REVENUECAT_WEBHOOK_AUTH`. Copy it from there to RevenueCat.
- **Backups:** once Supabase makes backups, add `BACKUP_DAYS` with how many days it keeps
  them (7 on the Pro plan). The privacy policy mentions it.
- **More than one server:** don't raise the number of instances on Render. Each would
  count login attempts on its own, and the database allows few connections.

## Trying it for free

Render's free plan can't update the tables by itself, so you do that from your computer.

1. On a branch, change `plan` in `render.yaml` to `free` and delete the
   `preDeployCommand` line. Choose this branch when you create the Blueprint.
2. Put the database address in `server/.env`, as both `DATABASE_URL` and `DIRECT_URL`,
   and run `npm run db:update` in `server/`. Repeat this after every change to the
   tables.

Supabase pauses a free project after a week without use, which can happen while the
server sleeps.
