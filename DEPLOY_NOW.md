# Deploy WebChat to Railway - Quick Guide

Your GitHub repository is ready: https://github.com/iamrajp/WebChat

## Deploy via Railway Dashboard (5 minutes)

### Step 1: Create New Project
1. Go to https://railway.app/dashboard
2. Click **"New Project"**
3. Select **"Deploy from GitHub repo"**
4. Choose **"iamrajp/WebChat"**

### Step 2: Add PostgreSQL Database
1. In your project, click **"+ New"**
2. Select **"Database"** → **"Add PostgreSQL"**
3. Railway creates the database automatically

### Step 3: Deploy Backend
1. Click **"+ New"** → **"GitHub Repo"**
2. Select **"iamrajp/WebChat"**
3. Railway will auto-detect and deploy

**Configure Backend Service:**
- Click on the service → **Settings** → **General**
- Set **Root Directory**: `backend`
- Set **Start Command**: `alembic upgrade head && uvicorn src.main:socket_app --host 0.0.0.0 --port $PORT`

**Add Environment Variables:**
- Click **Variables** tab
- Click **"+ New Variable"** for each:

```
DATABASE_URL=${{Postgres.DATABASE_URL}}
SECRET_KEY=your-random-secret-key-min-32-chars
ACCESS_TOKEN_EXPIRE_MINUTES=15
REFRESH_TOKEN_EXPIRE_DAYS=30
CORS_ORIGINS=*
```

**Generate SECRET_KEY:**
```bash
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

### Step 4: Generate Backend Domain
1. Go to backend service → **Settings** → **Networking**
2. Click **"Generate Domain"**
3. Copy the URL (e.g., `https://backend-production-xxxx.up.railway.app`)

### Step 5: Deploy Frontend
1. Click **"+ New"** → **"GitHub Repo"**
2. Select **"iamrajp/WebChat"** again
3. Railway will create another service

**Configure Frontend Service:**
- Click on the new service → **Settings** → **General**
- Set **Root Directory**: `frontend`
- Set **Build Command**: `npm install && npm run build`
- Set **Start Command**: `npx serve -s dist -l $PORT`

**Add Environment Variables:**
- Click **Variables** tab
- Add these variables (replace `<BACKEND_URL>` with your backend domain from Step 4):

```
VITE_API_BASE_URL=<BACKEND_URL>/api/v1
VITE_WS_URL=<BACKEND_URL>
```

Example:
```
VITE_API_BASE_URL=https://backend-production-xxxx.up.railway.app/api/v1
VITE_WS_URL=https://backend-production-xxxx.up.railway.app
```

### Step 6: Generate Frontend Domain
1. Go to frontend service → **Settings** → **Networking**
2. Click **"Generate Domain"**
3. Copy the URL (e.g., `https://frontend-production-xxxx.up.railway.app`)

### Step 7: Update CORS Settings
1. Go back to **Backend service** → **Variables**
2. Update `CORS_ORIGINS` with your frontend URL:
```
CORS_ORIGINS=https://frontend-production-xxxx.up.railway.app
```
3. Service will automatically redeploy

### Step 8: Verify Deployment

**Check Backend:**
```bash
curl https://your-backend-domain.railway.app/health
```
Should return: `{"status":"ok"}`

**Check Frontend:**
Open `https://your-frontend-domain.railway.app` in browser

### Step 9: Test the Application
1. Register a new user
2. Open incognito/another browser
3. Register another user
4. Search for first user and start a chat
5. Send messages
6. Try audio/video call

---

## Troubleshooting

### Database Connection Failed
- Check `DATABASE_URL` is set to `${{Postgres.DATABASE_URL}}`
- Verify PostgreSQL service is running

### CORS Errors
- Ensure `CORS_ORIGINS` matches your frontend domain exactly
- Include `https://` protocol

### Build Failed
- Check deployment logs in Railway dashboard
- Verify `requirements.txt` and `package.json` are present

### WebSocket Connection Failed
- Ensure both services use HTTPS (automatic on Railway)
- Check `VITE_WS_URL` points to backend domain

---

## Your Deployment URLs

After deployment, note your URLs here:

- **Backend**: `_______________________________________`
- **Frontend**: `_______________________________________`
- **PostgreSQL**: (internal only, accessed via `DATABASE_URL`)

---

## Railway Project Structure

```
WebChat Project
├── PostgreSQL Database
├── Backend Service (FastAPI)
│   ├── Root: /backend
│   └── Port: 8000 (auto-assigned)
└── Frontend Service (React)
    ├── Root: /frontend
    └── Port: 3000 (auto-assigned)
```

---

## Estimated Costs

- **Starter Plan**: $5/month usage included
- **Developer Plan**: $20/month
- Typical usage: ~$10-20/month for this app

---

Your GitHub repo is ready: https://github.com/iamrajp/WebChat
All Railway configuration files are already in place!
