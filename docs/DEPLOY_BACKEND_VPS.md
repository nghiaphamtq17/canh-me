# Deploy backend to VPS

This project deploys only the NestJS backend and MongoDB to the VPS.

## VPS target

- Host: `180.93.113.137`
- SSH user: `root`
- App directory: `$HOME/canh-me`
- Backend port: `4000`
- Runtime: Docker Compose

Do not commit the VPS password, private SSH key, JWT secret, admin password, or production `.env`.

## 1. Prepare the VPS once

SSH into the VPS, then install Docker:

```sh
apt-get update
DEBIAN_FRONTEND=noninteractive apt-get install -y git docker.io docker-compose-v2
systemctl enable --now docker
```

Verify:

```sh
docker version
docker compose version
git --version
```

## 2. Add SSH key access

Add this machine's public key to the VPS user's `~/.ssh/authorized_keys`.

The GitHub Actions workflow will use the matching private key through a GitHub secret named `VPS_SSH_KEY`.

## 3. Add GitHub repository secrets

In GitHub, open:

`Settings` -> `Secrets and variables` -> `Actions` -> `New repository secret`

Add:

```txt
VPS_HOST=180.93.113.137
VPS_USER=root
VPS_SSH_KEY=<private SSH key for deployment>
```

Add one multiline secret named `BACKEND_ENV`:

```txt
JWT_SECRET=<long random value>
JWT_EXPIRES_IN=30d
ADMIN_USERNAME=<admin username>
ADMIN_PASSWORD=<strong admin password>
ADMIN_SECRET=<another long random value>
```

`MONGODB_URI`, `PORT`, and `NODE_ENV` are set by Docker Compose.

## 4. Deploy

Push to `main` with backend-related changes. GitHub Actions will:

1. Install backend dependencies.
2. Run `npm run typecheck`.
3. Run `npm run build`.
4. SSH into the VPS.
5. Upload the `backend` and `deploy/backend` folders to `$HOME/canh-me`.
6. Write `deploy/backend/.env` from the `BACKEND_ENV` secret.
7. Run Docker Compose for backend and MongoDB.

Manual deploy is also available from the GitHub Actions `Deploy backend` workflow using `Run workflow`.

## 5. Check after deploy

```sh
cd ~/canh-me
docker compose -f deploy/backend/docker-compose.yml ps
docker compose -f deploy/backend/docker-compose.yml logs -f backend
```

Open:

```txt
http://180.93.113.137:4000/admin
```

For production with a domain, put Cloudflare in front and reverse proxy HTTPS to port `4000`.
