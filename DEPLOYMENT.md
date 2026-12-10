# BuildCore CMS — Step-by-Step Deployment Guide (Neon PostgreSQL + Cloud/VPS)

## 1. Prerequisites
- Node.js 20+ and npm
- A [Neon PostgreSQL](https://neon.tech) account (or any PostgreSQL 15+ instance)
- Git repository hosted on GitHub/GitLab (for Vercel/Railway) or an Ubuntu 22.04+ VPS

## 2. Create Neon PostgreSQL Database
1. Sign in to the Neon Console and create a new project (e.g., `buildcore-cms`).
2. Select your target region closest to your office and construction sites.
3. Copy the **Pooled Connection String**:
   `postgresql://<user>:<password>@<endpoint>.neon.tech/neondb?sslmode=require`
4. `src/db/index.ts` automatically enables TLS/SSL whenever `DATABASE_URL` includes `neon.tech` or `sslmode=require`.

## 3. Configure Environment Variables
Set the following environment variables in `.env` (or your cloud platform dashboard):
```env
DATABASE_URL="postgresql://<user>:<password>@<endpoint>.neon.tech/neondb?sslmode=require"
SESSION_SECRET="<generate-a-random-64-char-secret>"
COOKIE_SECURE="true"
```
Generate a secure `SESSION_SECRET`:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## 4. Push Schema & Seed Initial Roles/Data
Install dependencies, push all 20 PostgreSQL tables via Drizzle ORM, and run the idempotent seed script:
```bash
npm install
npx drizzle-kit push --force
npx tsx src/db/seed.ts
```
*(After initial deployment, change the default `Admin@1234` password for the `admin` username or create your production Super Admin account via `/users`.)*

## 5. Deploy Option A — Vercel / Railway (Recommended)
1. Push the repository to GitHub.
2. Import the project in **Vercel** or **Railway**.
3. Add `DATABASE_URL`, `SESSION_SECRET`, and `COOKIE_SECURE=true` in Environment Variables.
4. Set build command to `npm run build` and deploy.
5. Verify `/api/health` returns `{"ok":true}`.

## 6. Deploy Option B — Linux VPS (PM2 + Nginx + HTTPS)
```bash
npm ci
npm run build
npm install -g pm2
pm2 start npm --name "buildcore-cms" -- start
pm2 save && pm2 startup
```
Configure Nginx as a reverse proxy to `http://127.0.0.1:3000` with `proxy_set_header X-Forwarded-Proto $scheme;` and provision SSL with Certbot (`sudo certbot --nginx -d cms.yourcompany.com`).
