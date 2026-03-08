# 🚀 Deploy Ara's Law to Railway

## Quick Deploy (5 minutes)

### Step 1: Prepare Repository
```bash
# If you don't have Git initialized:
cd /app
git init
git add .
git commit -m "Initial commit - Ara's Law"
```

### Step 2: Push to GitHub
1. Create new repository on GitHub: https://github.com/new
2. Name it: `ara-law`
3. Make it Private (or Public)
4. Don't initialize with README
5. Run these commands:
```bash
git remote add origin https://github.com/YOUR_USERNAME/ara-law.git
git branch -M main
git push -u origin main
```

### Step 3: Deploy to Railway
1. Go to: https://railway.app
2. Sign up with GitHub (free)
3. Click "New Project"
4. Click "Deploy from GitHub repo"
5. Select `ara-law` repository
6. Railway will auto-detect and deploy!

### Step 4: Add MongoDB
1. In your Railway project, click "+ New"
2. Select "Database" → "Add MongoDB"
3. Railway auto-connects it (creates MONGO_URL env variable)

### Step 5: Add Environment Variables
In Railway project settings → Variables, add:
```
EMERGENT_LLM_KEY=sk-emergent-7Ea9e361b2cF6Ff2d6
STRIPE_API_KEY=sk_test_emergent
DB_NAME=ara_law
CORS_ORIGINS=*
JWT_SECRET_KEY=ara-law-secret-key-change-in-production
```

### Step 6: Get Your URL
- Railway provides: `https://your-app.up.railway.app`
- Works on iPhone, Android, Desktop
- Auto-deploys on git push

## That's It!

Your app is live at: `https://your-app.up.railway.app`

Test on iPhone Safari - should scroll and click perfectly!

---

## Alternative: Deploy Without GitHub

If you don't want to use GitHub:

1. Go to Railway.app
2. Click "New Project" → "Empty Project"  
3. Click "Deploy" → Upload the `/app` folder as ZIP
4. Add MongoDB plugin
5. Add environment variables
6. Done!

---

## Troubleshooting

**If build fails:**
- Check Railway logs
- Make sure all files are committed
- Check that build.sh is executable

**If app doesn't load:**
- Check environment variables are set
- Check MongoDB is connected
- View Railway logs for errors

**If buttons don't work on iPhone:**
- This shouldn't happen on Railway (unlike Emergent preview)
- But if it does, check browser console for errors

---

## Free Tier Limits

Railway free tier includes:
- 500 hours/month (enough for 24/7 if you only have one service)
- $5 credit/month
- After that: $0.000231/GB-hour

For a demo/MVP, this is free forever.

---

## Next Steps After Deployment

1. **Test on iPhone** - Open your Railway URL
2. **Share with investor** - Send them the link
3. **Update if needed** - Just `git push` and Railway auto-deploys

Good luck with your Sunday demo! 🚀
