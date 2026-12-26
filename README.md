# Master FinServe

Website and lead desk for a loan facilitator (DSA). Next.js 16, Payload CMS 3 and PostgreSQL 16 in one app: the public site at `/`, the admin panel at `/admin`. The design and rules are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Run it on your computer

You need Node 24 (or 22.23.5+), pnpm 10 and PostgreSQL 16.

```bash
createdb masterfinserv
cp .env.example .env        # fill in DATABASE_URL, PAYLOAD_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
pnpm install
pnpm migrate                # creates the tables
pnpm seed                   # starter content and the first admin
pnpm dev                    # http://localhost:3100 and http://localhost:3100/admin
```

| Command | What it does |
|---|---|
| `pnpm build` / `pnpm start` | Production build (needs no database) / run that build on port 3100 |
| `pnpm typecheck`, `pnpm lint`, `pnpm test` | Checks that need nothing running |
| `pnpm test:int` | Enquiry tests against the database in `.env`. Use a throwaway one |
| `pnpm test:e2e` | Browser and API tests against a seeded database |
| `pnpm generate` | Run after changing a collection, global or admin component; commit the result |
| `pnpm migrate:create <name>` | Run after changing fields; commit the new files in `src/migrations` |

The server applies committed migrations by itself when it starts in production.

## Settings (`.env`)

| Name | Needed | Meaning |
|---|---|---|
| `DATABASE_URL` | yes | PostgreSQL address |
| `PAYLOAD_SECRET` | yes | 32+ random characters (`openssl rand -hex 32`). Changing it signs everyone out |
| `SITE_URL` | yes | Public address without a final slash. **The admin panel rejects actions if it differs from the address in the browser** |
| `SITE_INDEXABLE` | at launch | Every page says "noindex" until this is `true`. Set it on the live domain only, then restart |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | first seed | The first admin. The password (10+ characters) is only used to create it |
| `CRON_SECRET` | yes | 16+ random characters. Without it nothing is published on schedule and old leads are never deleted |
| `TRUSTED_PROXY_HOPS` | yes behind a proxy | Proxies in front of the app: Caddy or nginx 1, Vercel 1, none 0. Too high lets visitors fake their address; at 0 the consent record has no address and the enquiry limit is shared by everyone |
| `MEDIA_DIR` | no | Upload folder, default `./media` |
| `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | on Vercel | S3-compatible storage, used when `S3_BUCKET` is set |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`, `EMAIL_FROM_NAME` | no | Lead alerts, replies and password resets. Without them leads are still saved |
| `POSTGRES_PASSWORD`, `SITE_DOMAIN` | Docker | Database password (letters and digits only) and domain, for example `masterfinserv.com` |

## Starter content

`pnpm seed` reads `src/seed/content/*.json`. It can be run again at any time: it adds what is missing, updates entries nobody has touched, and leaves alone everything edited or deleted in the panel. `pnpm seed --force` overwrites edits too. It ends with a list of anything it could not use.

The seed makes the admin login only while there is no admin. On a live server it is the only way to make the first one: the sign-up page is refused there. After that, take `ADMIN_PASSWORD` out of `.env`. Locked out for good? Set a new `ADMIN_EMAIL` and `ADMIN_PASSWORD` and run the seed with `--force`, which also overwrites edited content.

## Deploy on a VPS with Docker

2 GB of memory is the minimum for building; 4 GB is comfortable.

```bash
git clone <this repository> && cd masterfinserv.com
cp .env.example .env        # SITE_URL=https://your-domain, SITE_DOMAIN=your-domain, secrets, admin login
docker compose up -d --build
docker compose run --rm --build seed
```

Point the domain and its `www` name at the server first: Caddy then gets the HTTPS certificate. Open ports 80 and 443 only. To update: `git pull && docker compose up -d --build`.

### Customers' personal data

- **Keeping time.** The privacy policy promises 24 months. `/api/cron` deletes a lead once nobody has changed it and the person has not written for 24 months. A follow-up date in the future keeps a lead longer, for a dispute or a lender agreement. Export what your accounts need before that.
- **Withdrawal.** An admin opens the lead, sets "Permission withdrawn on" under "Source and consent", and closes the lead. The export then says "no" for offers.
- **Erasure.** An admin deletes the lead. Backups still hold it until they are deleted too.
- Database and mail errors are logged without the values that caused them.

### Backups

Keep copies away from the server, and try a restore once.

```bash
mkdir -p backups
docker compose exec -T db pg_dump -U masterfinserv -Fc masterfinserv > backups/db-$(date +%F).dump
docker compose cp app:/app/media backups/media-$(date +%F)
# restore the database
docker compose exec -T db pg_restore -U masterfinserv -d masterfinserv --clean --if-exists < backups/db-2027-01-01.dump
```

Run the first two from the server's crontab every night and copy the folder elsewhere. The dump holds customers' personal data: encrypt it and delete old ones.

## Deploy on Vercel with Neon and S3

1. Create a Neon database near India and copy the **pooled** connection string.
2. Create an S3-compatible bucket. Allow `PUT` from your site's address in its CORS settings, because uploads go straight from the browser to the bucket.
3. Import the repository in Vercel (the Pro plan: Hobby is not for business use). Set the variables above, including the `S3_*` ones, for both build and runtime.
4. Deploy, then seed from your computer with the production values: `DATABASE_URL=... PAYLOAD_SECRET=... SITE_URL=... CRON_SECRET=... ADMIN_EMAIL=... ADMIN_PASSWORD=... pnpm seed`.

`vercel.json` runs the scheduled publishing every five minutes from Mumbai. Neon keeps its own history; also take a `pg_dump` regularly.

## Drafts, preview and redirects

"Preview" on an article or loan type opens it on the website as it will look, drafts included. It works only for a signed-in admin or editor; "Exit preview" at the top goes back to the public view.

Content > Redirects sends old addresses to new ones. Renaming a published article or loan type adds one by itself. A page with a changeable address must call `redirectOrNotFound` (`src/lib/redirect-or-404.ts`) instead of `notFound()`.

## Who can do what

Admin: everything. Editor: content, offers and media; can read settings; no leads. Staff: leads only, without delete or export. The rules live in the `access` functions and are tested over HTTP in `tests/e2e/access.api.spec.ts`.
