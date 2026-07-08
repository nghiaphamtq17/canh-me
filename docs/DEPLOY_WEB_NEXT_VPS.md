# Deploy web-next to VPS

This deploys only the Next.js PWA in `web-next`.

## VPS target

- Host: `180.93.113.137`
- SSH user: `root`
- App directory: `$HOME/canh-me`
- Web port: `5175`
- Runtime: Docker Compose

The VPS already has Docker, Docker Compose v2, and SSH key access configured.

## GitHub repository secrets

Reuse the existing VPS secrets:

```txt
VPS_HOST=180.93.113.137
VPS_USER=root
VPS_SSH_KEY=<private SSH key for deployment>
```

Add one multiline secret named `WEB_NEXT_ENV`:

```txt
NEXT_PUBLIC_API_BASE_URL=http://180.93.113.137
```

If backend is later exposed through a domain, change this to the public backend URL.

## Deploy

Push to `main` with web-next-related changes. GitHub Actions will:

1. Install `web-next` dependencies with pnpm.
2. Run `pnpm build`.
3. Upload `web-next` and `deploy/web-next` to `$HOME/canh-me`.
4. Write `deploy/web-next/.env` from `WEB_NEXT_ENV`.
5. Run Docker Compose for the Next.js app.

Manual deploy is also available from the GitHub Actions `Deploy web-next` workflow using `Run workflow`.

## Check after deploy

```sh
cd ~/canh-me
docker compose -f deploy/web-next/docker-compose.yml ps
docker compose -f deploy/web-next/docker-compose.yml logs -f web-next
```

Open:

```txt
http://180.93.113.137
```

The VPS uses Nginx on port `80` to proxy web traffic to `127.0.0.1:5175` and backend API traffic to `127.0.0.1:4000`.

Nginx config lives at `deploy/nginx/canh-me.conf`.
