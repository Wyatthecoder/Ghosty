<p align="center">
  <kbd>
    <img width="100px" src="https://raw.githubusercontent.com/cognetwork-dev/Metallic/refs/heads/main/static/assets/logo-180.png">
  </kbd>
</p>

<h1 align="center">
  Metallic
</h1>

<p align="center">
  A powerful web proxy built for speed and customization.
</p>

Access the web with this stylish web proxy made in Svelte supporting many sites. Metallic was originally created for [TitaniumNetwork](https://titaniumnetwork.org/)'s 2022 proxathon where it won 2nd place!

## Features

- Modern and clean design
- Customizable preset apps
- Quick settings
- Advanced search suggestions
- Support for many popular websites with Scramjet
- Large selection of games thanks to [Obsidian!](https://playobsidian.com/)

## Community

Metallic is still maintained by me (Nebelung) but does not have an active community. If you want to find more similar services join the [TitaniumNetwork Discord](https://discord.gg/unblock).

## Setup

### Development

> [!TIP]
> Run `pnpm install` to install the required dependencies.

Run `pnpm dev` to run Metallic in development mode

### Building

Run `pnpm build` to build Metallic to the `/build/` folder. If you are going to have an external wisp server and host Metallic statically use `pnpm run build-static` to bundle sw, controller, and Scramjet files.

### Service

Run `pnpm start` to run Metallic on `localhost:8000`

### DigitalOcean Droplet (Docker)

The Docker image runs the site, proxy WebSocket endpoint, profile service, and
Admin API together. On a Droplet with Docker Compose installed:

1. Point a domain's DNS record at the Droplet and configure a TLS reverse proxy
   such as Caddy. For Caddy, use this site block (replace the hostname):

   ```caddyfile
   your-domain.example {
       reverse_proxy 127.0.0.1:8000
   }
   ```

   WebSocket upgrades are handled by Caddy.
2. Copy `.env.example` to a private `.env` file. Set a long, unique
   `ADMIN_PASSWORD`, `ADMIN_TRUST_PROXY_HOPS=1`, and the SMTP settings described
   below, then restrict the file with `chmod 600 .env`. Do not commit or share
   this file.
3. Run `docker compose up -d --build`. The app listens only on localhost port
   8000 for the reverse proxy. Verify it with
   `curl http://127.0.0.1:8000/health`.
4. The named `ghosty-data` volume preserves visitor history, profile accounts,
   and bans when the container is rebuilt or restarted. Back up this volume;
   losing it loses those records.

Open only ports 80 and 443 in the Droplet firewall when using a host reverse
proxy. Set `ADMIN_TRUST_PROXY_HOPS` to match the trusted proxy chain. This
repository is not deployed to a DigitalOcean account by `docker compose`; the
Droplet, DNS, TLS, firewall, and backups must be configured by the account
owner.

### Cloudflare Workers Containers

The Cloudflare deployment runs the existing Node server in a Container, which
handles both the site and the Wisp WebSocket endpoint. It requires a Cloudflare
Workers Paid plan, Docker, and Node.js 22 or newer.

1. Sign in with `pnpm exec wrangler login`.
2. Set the initial admin password as a Worker secret with
   `pnpm exec wrangler secret put ADMIN_PASSWORD`.
3. Deploy with `pnpm deploy:cloudflare`.

Wrangler builds the Docker image and deploys the Worker and Container. The
Container needs outbound internet access for proxy requests. Add a Cloudflare
Access policy before sharing the URL so the instance is not an unrestricted
public proxy. Check current Cloudflare Container pricing and limits before
deploying. The Cloudflare deployment uses the Worker secret for the admin
panel's initial password. The email-based **Forgot password?** flow requires
SMTP settings in the Node container; it is currently available for the Node
server deployments described above, not the Cloudflare Worker deployment.

### Admin visitor history

The Admin button beside Settings opens a password-protected panel for viewing
visitor IPs, adding optional admin labels, and banning or unbanning IPs. The
server records first-seen and last-seen times, submitted searches, and
navigation addresses. Click a visitor IP to view its activity history. The
server does not capture page contents, passwords, or keystrokes. Visitor and
activity history is retained indefinitely, and the admin directory refreshes
every 10 seconds. Names are notes set by the admin,
not verified identities. People sharing a public IP appear as one entry, and
an IP ban can affect everyone on that network.

The Profile button supports optional username/password accounts with a
user-chosen display name. Passwords are stored as salted hashes and profile
sessions use HTTP-only cookies. Accounts and sessions are stored in the same
server data file. Profile usernames and display names are visible to admins
alongside activity for the IP address used while signed in.

To let selected profile accounts open the Admin panel without entering the
separate admin password, create those profile accounts first, then add their
usernames as a comma-separated `ADMIN_PROFILE_USERNAMES` value. For local or
Docker servers, set it in `.env`. For Cloudflare, add it as a Worker secret
with `pnpm exec wrangler secret put ADMIN_PROFILE_USERNAMES`. Only usernames
that already have accounts should be allowlisted; new registrations using an
allowlisted username are blocked.

Set `ADMIN_PASSWORD` in the server environment. For local development, the
ignored `.env.local` file is loaded by both `pnpm dev` and `pnpm start`. The
`pnpm preview` command also enables the admin API for local production-build
testing; serving the `build` folder as static files alone cannot run it. The
default data file is `data/admin-data.json`; it is ignored by Git and can be
changed with `ADMIN_DATA_FILE`. Visitor records and bans are kept indefinitely.
Use a host with persistent disk storage to retain them across server
replacements. A file-backed store is shared by one server instance; multiple
instances require a shared database. If the host uses a trusted reverse proxy,
set `ADMIN_TRUST_PROXY_HOPS` to the number of proxy hops so visitor IPs can be
identified without trusting arbitrary forwarded headers.

### Admin password reset email

The Admin sign-in screen's **Forgot password?** action sends a one-time reset
link to `ADMIN_RESET_EMAIL`. To enable it, configure `ADMIN_RESET_BASE_URL`
with the site's HTTPS origin, then set the SMTP host, port, security mode,
account, and authorized sender. SMTP can use `SMTP_PASSWORD`, or OAuth2 with
`SMTP_OAUTH_CLIENT_ID`, `SMTP_OAUTH_CLIENT_SECRET`, and
`SMTP_OAUTH_REFRESH_TOKEN`. For Cloudflare Containers, Worker secrets are
passed to the container when it starts. Outlook.com requires OAuth2 for SMTP;
use a refresh token with the `https://outlook.office.com/SMTP.Send` scope.
Reset links expire after 15 minutes and can be used once. Choosing a new
password stores a salted password hash in the persistent admin data file; that
password remains active across container restarts. On Cloudflare, the Worker
stores the reset password hash in Durable Object storage, so the new password
works there without changing the Worker secret.

## Developers

[Nebelung](https://github.com/Nebelung-Dev) - Creator and developer

## License

Metallic uses the AGPL-3.0 license.
