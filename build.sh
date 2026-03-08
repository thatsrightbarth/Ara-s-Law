#!/bin/bash
set -e

echo "🔨 Building Ara's Law for Railway..."

# Install frontend dependencies and build
echo "📦 Building frontend..."
cd /app/frontend
yarn install --frozen-lockfile
yarn build

# Copy built frontend to backend/static
echo "📁 Copying frontend build..."
mkdir -p /app/backend/static
cp -r build/* /app/backend/static/

# Install backend dependencies
echo "🐍 Installing backend dependencies..."
cd /app/backend
pip install -r requirements.txt

echo "✅ Build complete!"
