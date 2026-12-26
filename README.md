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
| `PORT`, `NODE_BIN` | pm2 server | Port on 127.0.0.1 (default 3400) and, if needed, a separate Node for this site |
| `POSTGRES_PASSWORD`, `SITE_DOMAIN` | Docker | Database password (letters and digits only) and domain, for example `masterfinserv.com` |

## Starter content

`pnpm seed` reads `src/seed/content/*.json`. It can be run again at any time: it adds what is missing, updates entries nobody has touched, and leaves alone everything edited or deleted in the panel. `pnpm seed --force` overwrites edits too. It ends with a list of anything it could not use.

The seed makes the admin login only while there is no admin. On a live server it is the only way to make the first one: the sign-up page is refused there. After that, take `ADMIN_PASSWORD` out of `.env`. Locked out for good? Set a new `ADMIN_EMAIL` and `ADMIN_PASSWORD` and run the seed with `--force`, which also overwrites edited content.

## Deploy on the Contabo server (pm2 + nginx)

The server already runs another product. These steps add Master FinServe next to it: its own Linux user, folder (`/var/www/masterfinserv`), database, pm2 app and nginx file. Do not use Docker or Caddy there.

Commands marked **[you]** run from your normal login (with `sudo`). Commands marked **[app]** run as the new user: type `sudo -iu masterfinserv` first, and `exit` to come back.

**1. DNS (GoDaddy > My Products > masterfinserv.com > DNS)**

| Type | Name | Value | TTL |
|---|---|---|---|
| A | `@` | your Contabo server IP | 600 seconds |
| CNAME | `www` | `masterfinserv.com` | 600 seconds |

Delete the other `A`/`AAAA` records for `@` and `www`, and turn off "Forwarding". Do not touch `MX` or `TXT` records (email).

**2. [you] Make the user, the folder and get the code**

```bash
sudo adduser --disabled-password --gecos "" masterfinserv
sudo install -d -o masterfinserv -g masterfinserv /var/www/masterfinserv
sudo -iu masterfinserv git clone https://github.com/techadarsh/masterfinserv.com.git masterfinserv-src
```

If the repository is private, GitHub asks for a login: use a read-only access token or a deploy key.

**3. [you] Install only what is missing**

Check first: `nginx -v`, `psql --version`, `pm2 -v`, `certbot --version`.

```bash
sudo apt update
sudo apt install --no-upgrade git curl openssl nginx postgresql certbot python3-certbot-nginx
sudo npm install -g pm2        # only if `pm2 -v` did not work
```

`--no-upgrade` keeps what the other product already uses.

**4. [you] Node, only if `node -v` is below 22.23.5 / 24.22.3**

Do not upgrade the server's Node: the other product uses it. Put a second copy just for this site:

```bash
cd /tmp
curl -fsSLO https://nodejs.org/dist/latest-v24.x/SHASUMS256.txt
file=$(grep -o 'node-v24[^ ]*-linux-x64.tar.xz' SHASUMS256.txt)
curl -fsSLO "https://nodejs.org/dist/latest-v24.x/$file"
grep " $file\$" SHASUMS256.txt | sha256sum -c
sudo mkdir -p /opt/masterfinserv-node
sudo tar -xJf "$file" -C /opt/masterfinserv-node --strip-components=1
```

Then in step 5 set `NODE_BIN=/opt/masterfinserv-node/bin/node`.

**5. [app] Create the settings file**

```bash
masterfinserv-src/deploy/init-env.sh
nano /var/www/masterfinserv/shared/.env
```

Passwords and secrets are filled in for you. You fill in `ADMIN_EMAIL`, `ADMIN_PASSWORD` (10+ characters) and, from step 4, `NODE_BIN`. Put quotes around values with spaces. Keep a private copy of this file.

**6. [you] Check the server (changes nothing)**

```bash
sudo /home/masterfinserv/masterfinserv-src/deploy/preflight.sh
```

Fix every `FAIL`. If port 3400 is taken by something else, set a free `PORT` in the settings file.

**7. [you] Create the database**

```bash
sudo /home/masterfinserv/masterfinserv-src/deploy/setup-db.sh
```

**8. [app] Deploy, then load the content and the first admin**

```bash
masterfinserv-src/deploy/deploy.sh
/var/www/masterfinserv/current/deploy/seed.sh
```

The build takes several minutes and runs at low priority. Do this before step 9, so that nobody else can become the admin.

**9. [you] Put it on the internet**

```bash
sudo /home/masterfinserv/masterfinserv-src/deploy/nginx/install.sh
sudo certbot --nginx -d masterfinserv.com -d www.masterfinserv.com
```

In certbot, choose to redirect HTTP to HTTPS if it asks. `install.sh` reloads nginx only if the whole configuration passes `nginx -t`.

**10. Start after reboot, and the timed jobs**

```bash
# [app]
pm2 save
crontab -e        # paste the two lines from masterfinserv-src/deploy/crontab.example
# [you]
sudo env PATH=$PATH pm2 startup systemd -u masterfinserv --hp /home/masterfinserv
```

**11. First admin login**

Open `https://masterfinserv.com/admin` and sign in with `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Then empty the `ADMIN_PASSWORD=` line in the settings file. Send one test enquiry from the website and find it under Leads.

**12. Google listing: only after the owner approves the site**

Set `SITE_INDEXABLE=true` in `/var/www/masterfinserv/shared/.env`, then **[app]** `pm2 restart masterfinserv`. Until then every page says "noindex".

**13. Email (optional)**

Fill in `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` in the same file and restart as in step 12. Without it enquiries are still saved, but no alert or password reset email is sent.

### Updating

**[app]**

```bash
cd masterfinserv-src && git pull && deploy/deploy.sh
```

Each deploy makes a new folder in `releases/`, backs up the database, runs migrations, restarts only `masterfinserv` (a few seconds of downtime) and checks the site. If the check fails it goes back to the old release by itself. The last 5 releases are kept. Logs: `pm2 logs masterfinserv`.

### Rollback

**[app]** `masterfinserv-src/deploy/deploy.sh --rollback`

This changes the code only, not the database. If an update changed the database and the old code does not work with it, also restore the backup taken just before that update (next section). Anything entered after that backup is lost.

### Backup and restore

A backup runs every night (step 10) into `/var/www/masterfinserv/backups` and is kept 14 days. It holds customers' personal data: copy it to another computer often and keep it private.

**[app]**

```bash
cd /var/www/masterfinserv
current/deploy/backup.sh                                  # back up now
ls backups
current/deploy/restore.sh --yes backups/db-<date>.dump backups/media-<date>.tar.gz
```

Restore replaces the database (it takes a fresh backup first). Try it once before launch.

### If building on the server is too heavy

GitHub builds the same thing on every push to `main` (or press Actions > CI > Run workflow). In GitHub open Actions > CI > the latest green run > Artifacts, download `masterfinserv-build`, unzip it, copy `masterfinserv-build.tgz` to the server, then **[app]**:

```bash
masterfinserv-src/deploy/deploy.sh --artifact /path/to/masterfinserv-build.tgz
```

The app runs its database changes itself when it starts. For the very first content load (step 8) run `cd masterfinserv-src && corepack pnpm install && deploy/seed.sh` (if you did step 4, first type `export PATH=/opt/masterfinserv-node/bin:$PATH`).

## Deploy with Docker (empty server only)

> **WARNING: do not use this on a server that already runs another site.** The `caddy` service takes ports 80 and 443 and would break the other product. It only starts with `--profile caddy`.

2 GB of memory is the minimum for building; 4 GB is comfortable.

```bash
git clone <this repository> && cd masterfinserv.com
cp .env.example .env        # SITE_URL=https://your-domain, SITE_DOMAIN=your-domain, secrets, admin login
docker compose --profile caddy up -d --build
docker compose run --rm --build seed
```

Point the domain and its `www` name at the server first: Caddy then gets the HTTPS certificate. Open ports 80 and 443 only. To update: `git pull && docker compose --profile caddy up -d --build`.

Without `--profile caddy` the app listens only on `127.0.0.1:3000` (`APP_PORT`) for your own proxy.

Backups:

```bash
mkdir -p backups
docker compose exec -T db pg_dump -U masterfinserv -Fc masterfinserv > backups/db-$(date +%F).dump
docker compose cp app:/app/media backups/media-$(date +%F)
# restore the database
docker compose exec -T db pg_restore -U masterfinserv -d masterfinserv --clean --if-exists < backups/db-2027-01-01.dump
```

## Deploy on Vercel with Neon and S3

1. Create a Neon database near India and copy the **pooled** connection string.
2. Create an S3-compatible bucket. Allow `PUT` from your site's address in its CORS settings, because uploads go straight from the browser to the bucket.
3. Import the repository in Vercel (the Pro plan: Hobby is not for business use). Set the variables above, including the `S3_*` ones, for both build and runtime.
4. Deploy, then seed from your computer with the production values: `DATABASE_URL=... PAYLOAD_SECRET=... SITE_URL=... CRON_SECRET=... ADMIN_EMAIL=... ADMIN_PASSWORD=... pnpm seed`.

`vercel.json` runs the scheduled publishing every five minutes from Mumbai. Neon keeps its own history; also take a `pg_dump` regularly.

## Drafts, preview and redirects

"Preview" on an article or loan type opens it on the website as it will look, drafts included. It works only for a signed-in admin or editor; "Exit preview" at the top goes back to the public view.

Content > Redirects sends old addresses to new ones. Renaming a published article or loan type adds one by itself. A page with a changeable address must call `redirectOrNotFound` (`src/lib/redirect-or-404.ts`) instead of `notFound()`.

## Customers' personal data

- **Keeping time.** The privacy policy promises 24 months. `/api/cron` deletes a lead once nobody has changed it and the person has not written for 24 months. A follow-up date in the future keeps a lead longer, for a dispute or a lender agreement. Export what your accounts need before that.
- **Withdrawal.** An admin opens the lead, sets "Permission withdrawn on" under "Source and consent", and closes the lead. The export then says "no" for offers.
- **Erasure.** An admin deletes the lead. Backups still hold it until they are deleted too.
- Database and mail errors are logged without the values that caused them.

## Who can do what

Admin: everything. Editor: content, offers and media; can read settings; no leads. Staff: leads only, without delete or export. The rules live in the `access` functions and are tested over HTTP in `tests/e2e/access.api.spec.ts`.
