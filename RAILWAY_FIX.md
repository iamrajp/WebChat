# Railway Deployment Fix Guide

## Issue Identified
Railway doesn't use `railway.toml` for monorepo multi-service deployments. Each service must be created separately.

## Correct Deployment Steps

### Step 1: Add PostgreSQL Database FIRST
1. Go to https://railway.app/dashboard
2. Click **"New Project"** → **"Provision PostgreSQL"**
3. This creates your database

### Step 2: Deploy Backend Service
1. In the same project, click **"+ New"**
2. Select **"GitHub Repo"** → Choose **"iamrajp/WebChat"**
3. Railway creates a service

**Configure Backend:**
- Go to service **Settings** → **General**
  - **Service Name**: `backend`
  - **Root Directory**: `backend`
  - **Build Command**: (leave empty, nixpacks will handle it)
  - **Start Command**: (leave empty, nixpacks.toml handles it)

- Go to **Variables** tab, add:
  ```
  DATABASE_URL=${{Postgres.DATABASE_URL}}
  SECRET_KEY=your-secret-key-here-min-32-chars
  ACCESS_TOKEN_EXPIRE_MINUTES=15
  REFRESH_TOKEN_EXPIRE_DAYS=30
  CORS_ORIGINS=*
  ```

**Generate SECRET_KEY:**
```bash
python3 -c "import secrets; print(secrets.token_urlsafe(32))"
```

Example: `kF8xL2mN9pQ3rS5tU7vW9xY0zA1bC3dE5fG7hJ9kL1mN3pQ5r`

- Go to **Settings** → **Networking**
  - Click **"Generate Domain"**
  - Copy the URL (e.g., `backend-production-abc123.up.railway.app`)

### Step 3: Deploy Frontend Service
1. Click **"+ New"** again
2. Select **"GitHub Repo"** → Choose **"iamrajp/WebChat"** (same repo)
3. Railway creates another service

**Configure Frontend:**
- Go to service **Settings** → **General**
  - **Service Name**: `frontend`
  - **Root Directory**: `frontend`
  - **Build Command**: (leave empty)
  - **Start Command**: (leave empty)

- Go to **Variables** tab, add (replace with YOUR backend URL from Step 2):
  ```
  VITE_API_BASE_URL=https://backend-production-abc123.up.railway.app/api/v1
  VITE_WS_URL=https://backend-production-abc123.up.railway.app
  ```

- Go to **Settings** → **Networking**
  - Click **"Generate Domain"**
  - Copy the URL (e.g., `frontend-production-xyz789.up.railway.app`)

### Step 4: Update CORS
1. Go back to **Backend service** → **Variables**
2. Update `CORS_ORIGINS` with your frontend URL:
   ```
   CORS_ORIGINS=https://frontend-production-xyz789.up.railway.app
   ```
3. Backend will redeploy automatically

## Verify Deployment

### Backend Health Check:
```bash
curl https://your-backend-url.up.railway.app/health
```
Should return: `{"status":"ok"}`

### Frontend:
Open `https://your-frontend-url.up.railway.app` in browser

## Common Issues & Fixes

### 1. Backend Build Fails - "alembic: command not found"
**Fix**: Already fixed in nixpacks.toml - migrations run at start, not build

### 2. Backend Runtime Error - "DATABASE_URL not set"
**Fix**: Ensure `DATABASE_URL=${{Postgres.DATABASE_URL}}` in backend variables

### 3. Frontend Shows "Network Error"
**Fix**: Check `VITE_API_BASE_URL` points to correct backend domain with `/api/v1`

### 4. CORS Error in Browser
**Fix**: Update backend `CORS_ORIGINS` to match frontend domain exactly

### 5. WebSocket Connection Failed
**Fix**: Ensure `VITE_WS_URL` points to backend domain (no /api/v1 suffix)

## Project Structure After Deployment

```
Railway Project: WebChat
├── PostgreSQL (Database)
│   └── Provides: DATABASE_URL
├── Backend Service
│   ├── Root: /backend
│   ├── Domain: backend-production-xxx.up.railway.app
│   └── Port: $PORT (auto-assigned)
└── Frontend Service
    ├── Root: /frontend
    ├── Domain: frontend-production-xxx.up.railway.app
    └── Port: $PORT (auto-assigned)
```

## Check Deployment Logs

If deployment fails:
1. Click on the failed service
2. Click **"Deployments"** tab
3. Click the failed deployment
4. Read the **Build Logs** and **Deploy Logs**
5. Share the error with me if you need help

## Updated Configuration Files

✅ `backend/nixpacks.toml` - Fixed migrations to run at start
✅ `frontend/nixpacks.toml` - Proper build configuration
✅ `.railwayignore` - Ignore unnecessary files

All files are ready in your GitHub repo!
