# PulseWorks AI

PulseWorks AI is a React, Express, and MongoDB task-management application with JWT authentication, admin-managed users, workspaces, Cloudinary attachments, Gemini task tools, and Socket.IO updates.

## Run locally

Requirements: Node.js LTS, npm, and a local MongoDB instance or MongoDB Atlas connection string.

1. Copy `backend/.env.example` to `backend/.env` and set `MONGO_URI`, `JWT_SECRET`, and any optional Cloudinary or Gemini credentials.
2. Start the backend:

   ```powershell
   cd backend
   npm install
   npm run dev
   ```

3. In another terminal, start the frontend:

   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

The API runs on port 3000 and Vite serves the frontend on port 5173. Vite proxies `/api` and `/socket.io` to the backend by default.

For a separately hosted API, set `VITE_API_URL` and add its exact origin to `VITE_API_ALLOWED_ORIGINS` in the frontend environment. Set `CLIENT_ORIGIN` in `backend/.env` to the frontend origin. The socket origin must also be in the frontend allowlist if `VITE_SOCKET_URL` is set.

## Authentication and access

Register and sign in using `/api/auth/register` and `/api/auth/login`. Login sets a one-day HttpOnly JWT cookie; logout clears it at `/api/auth/logout`. In production the cookie is Secure and SameSite is set to None; local development uses SameSite Lax. Protected task, AI, workspace, and user APIs require a valid cookie or a legacy `Authorization: Bearer <token>` header. User-management endpoints require the `admin` role.

## Tasks and attachments

Task CRUD is available under `/api/tasks`. Task records are scoped to the authenticated user. Attachments support PDF, Office, text, CSV, and common image files up to **5 MB**. Configure `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` to enable uploads. Cloudinary HTTPS URLs are stored with each task. Attachment upload, replacement, deletion, and retrieval require authentication and task ownership.

## AI tools

Set `GEMINI_API_KEY` to enable AI analysis, summaries, and task questions. Gemini credentials remain on the backend.

## Backend tests

With MongoDB available at `127.0.0.1:27017`, run:

```powershell
cd backend
npm test
```

The API integration tests use unique temporary databases and drop them when the suite finishes.

## Docker production stack

Docker Compose builds a production Express container and a static React container served by non-root Nginx. The frontend proxies `/api` and `/socket.io` to the backend on the private Compose network. The backend reads secrets at runtime from the repository-root `.env`; they are excluded from both build contexts and are not copied into either image. Compose sets `PULSEWORKS_DOCKER_LOCAL=true` only for the local HTTP origin; never set this exception on Render.

The existing setup uses MongoDB outside Docker. Keep `MONGO_URI` in the root `.env` pointed at that database. When MongoDB runs on the host, use `mongodb://host.docker.internal:27017/pulseworksai`; the Compose backend has a host-gateway mapping. MongoDB has no published port in the Compose stack.

From the repository root, build and start the stack:

```powershell
docker compose -f compose.yaml build
docker compose -f compose.yaml up -d
docker compose -f compose.yaml ps
docker compose -f compose.yaml logs --tail=100 backend frontend
```

Open `http://localhost:5173`. Check API health at `http://localhost:3000/api/health`, then sign in and create/list/update/delete a task. If using different host ports, set `FRONTEND_PORT`, `BACKEND_PORT`, and matching `CLIENT_ORIGIN` in the root `.env`. Stop the containers with `docker compose -f compose.yaml down`; the separately hosted MongoDB data is unaffected.

## Vercel, Render, and MongoDB Atlas preparation

Deployment configuration is prepared but no provider account or service has been created. The Render Blueprint is `render.yaml`; automatic deploys are disabled. The Vercel SPA rewrite is in `frontend/vercel.json`. Set provider values in their dashboards rather than committing `.env` files. Root `.gitignore` excludes local environment files while allowing the example templates.

### Render backend

Create a Node web service from the repository only after approval. Set Root Directory to `backend`, Build Command to `npm ci --omit=dev`, Start Command to `npm start`, and Health Check Path to `/api/health`. `backend/.node-version` selects Node 24.24.0. Render supplies `PORT`; the existing server reads `process.env.PORT` and listens on the default all-interface address required by Render. The production startup check rejects a missing, non-HTTPS, wildcard, or non-exact `CLIENT_ORIGIN`.

Set these Render environment variables:

| Variable | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `CLIENT_ORIGIN` | Exact Vercel production origin, for example `https://pulseworks.example.com` |
| `MONGO_URI` | MongoDB Atlas `mongodb+srv://` URI for the application database |
| `JWT_SECRET` | Unique, high-entropy secret generated for this deployment |
| `GEMINI_API_KEY` | Optional; set in Render only to enable Gemini |
| `GEMINI_MODEL` | Optional; defaults to the existing model value |
| `CLOUDINARY_CLOUD_NAME` | Optional; Render environment value |
| `CLOUDINARY_API_KEY` | Optional; Render secret value |
| `CLOUDINARY_API_SECRET` | Optional; Render secret value |

Do not set frontend `VITE_*` variables on Render. Render terminates inbound HTTPS and forwards to the Node service; use its generated `onrender.com` HTTPS URL. The `/api/health` route only responds after the server has connected to MongoDB.

### MongoDB Atlas

Create a dedicated database user with `readWrite` access only to the PulseWorks database; do not use the Atlas project owner or an administrative database user in `MONGO_URI`. Copy the Atlas SRV connection string, replace its user/database placeholders, URL-encode reserved characters in the password, and store the completed value only in Render's `MONGO_URI` environment variable.

In Atlas Network Access, allow the Render service's outbound IP ranges shown in that service's Render dashboard. If stable allowlisting is needed, use a supported dedicated outbound IP option. Do not use `0.0.0.0/0`. Atlas warns that `/0` access permits connections from anywhere ([Atlas IP access-list guidance](https://www.mongodb.com/docs/atlas/security/ip-access-list/)); Render documents service outbound ranges and dedicated-IP options ([Render outbound IPs](https://render.com/docs/outbound-ip-addresses)).

### Vercel frontend

Create a Vercel project from the existing repository after approval. Set Root Directory to `frontend`, Framework Preset to Vite, Build Command to `npm run build`, and Output Directory to `dist`. The `frontend/vercel.json` rewrite supports direct navigation to React Router routes.

Set these Vercel **Production** environment variables, substituting the final Render URL:

| Variable | Value |
| --- | --- |
| `VITE_API_URL` | `https://<render-service>.onrender.com/api` |
| `VITE_API_ALLOWED_ORIGINS` | `https://<render-service>.onrender.com` |
| `VITE_SOCKET_URL` | `https://<render-service>.onrender.com` |
| `VITE_APP_ENV` | `production` |

All `VITE_*` values are bundled into public frontend assets. Only public URLs and display values belong there—never API keys, JWT secrets, or database credentials. Set these values for Production; Vercel preview origins are intentionally rejected unless individually added to Render `CLIENT_ORIGIN`. Vercel provides HTTPS certificates for deployment URLs ([Vercel security](https://vercel.com/docs/security)); Render provisions TLS and redirects inbound HTTP to HTTPS ([Render TLS](https://render.com/docs/tls)).

For reliable HttpOnly cookie authentication across browsers, prefer frontend and backend custom hostnames under the same parent domain (for example `app.example.com` and `api.example.com`). The production cookie is `Secure`, `HttpOnly`, and `SameSite=None` to support the default Vercel/Render cross-site deployment; some browsers restrict third-party cookies for unrelated default domains.

### Production checks after approval and deployment

1. Confirm `https://<render-service>.onrender.com/api/health` returns `200` and `status: running`; confirm startup logs say MongoDB connected.
2. Open the Vercel HTTPS URL and directly refresh `/tasks`, `/analytics`, and `/settings` to verify the SPA rewrite.
3. Register and log in; confirm `pulseworks_token` is Secure, HttpOnly, and SameSite=None, then exercise protected task CRUD.
4. Upload an attachment and request a Gemini summary after configuring those provider keys.
5. Connect Socket.IO from the frontend and verify a valid session connects while an invalid JWT is rejected.
6. Send an OPTIONS preflight with the exact Vercel Origin; confirm `Access-Control-Allow-Origin` matches it and `Access-Control-Allow-Credentials: true`. Repeat with an unlisted origin and confirm it receives no allow-origin header.
7. Confirm both URLs use HTTPS and no browser request to the Render API or Socket.IO uses `http://`.
