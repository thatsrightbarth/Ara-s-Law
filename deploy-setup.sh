#!/bin/bash

echo "🚀 Ara's Law - Railway Deployment Setup"
echo "========================================"
echo ""

# Check if git is initialized
if [ ! -d .git ]; then
    echo "📦 Initializing Git repository..."
    git init
    git add .
    git commit -m "Initial commit - Ara's Law MVP"
    echo "✅ Git repository created"
else
    echo "✅ Git repository already exists"
fi

echo ""
echo "📋 Next Steps:"
echo ""
echo "1. Create GitHub repository:"
echo "   https://github.com/new"
echo "   Name: ara-law"
echo "   Private/Public: Your choice"
echo "   Don't initialize with README"
echo ""
echo "2. Link your repository (replace YOUR_USERNAME):"
echo "   git remote add origin https://github.com/YOUR_USERNAME/ara-law.git"
echo "   git branch -M main"
echo "   git push -u origin main"
echo ""
echo "3. Deploy to Railway:"
echo "   https://railway.app"
echo "   → New Project → Deploy from GitHub → Select ara-law"
echo ""
echo "4. Add MongoDB:"
echo "   In Railway project → + New → Database → MongoDB"
echo ""
echo "5. Add Environment Variables in Railway:"
echo "   EMERGENT_LLM_KEY=sk-emergent-7Ea9e361b2cF6Ff2d6"
echo "   STRIPE_API_KEY=sk_test_emergent"
echo "   DB_NAME=ara_law"
echo "   CORS_ORIGINS=*"
echo ""
echo "📖 Full instructions: /app/RAILWAY_DEPLOY.md"
echo ""
echo "🎯 Your app will be live at: https://your-app.up.railway.app"
echo ""
