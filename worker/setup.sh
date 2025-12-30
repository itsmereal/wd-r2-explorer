#!/bin/bash

# R2 URL Import Worker Setup Script
# This script deploys the Worker and generates a secure auth token

set -e

echo "╔════════════════════════════════════════════════════════════╗"
echo "║           R2 URL Import Worker Setup                       ║"
echo "╚════════════════════════════════════════════════════════════╝"
echo ""

# Check if wrangler is installed
if ! command -v wrangler &> /dev/null; then
    echo "❌ Wrangler CLI not found. Installing..."
    npm install -g wrangler
fi

# Check if logged in to Cloudflare
echo "📋 Checking Cloudflare authentication..."
if ! wrangler whoami &> /dev/null; then
    echo "🔐 Please log in to Cloudflare:"
    wrangler login
fi

# Install dependencies
echo ""
echo "📦 Installing dependencies..."
npm install

# Generate a secure auth token
AUTH_TOKEN=$(openssl rand -hex 32)

# Update wrangler.toml with the auth token
echo ""
echo "🔑 Generating secure auth token..."

# Use sed to update AUTH_TOKEN in wrangler.toml
if [[ "$OSTYPE" == "darwin"* ]]; then
    # macOS
    sed -i '' "s/^AUTH_TOKEN = .*/AUTH_TOKEN = \"$AUTH_TOKEN\"/" wrangler.toml
else
    # Linux
    sed -i "s/^AUTH_TOKEN = .*/AUTH_TOKEN = \"$AUTH_TOKEN\"/" wrangler.toml
fi

# Deploy the Worker
echo ""
echo "🚀 Deploying Worker to Cloudflare..."
DEPLOY_OUTPUT=$(npm run deploy 2>&1)

# Extract the Worker URL from deploy output
WORKER_URL=$(echo "$DEPLOY_OUTPUT" | grep -oE 'https://[a-zA-Z0-9-]+\.[a-zA-Z0-9-]+\.workers\.dev' | head -1)

if [ -z "$WORKER_URL" ]; then
    # Try alternative pattern
    WORKER_URL=$(echo "$DEPLOY_OUTPUT" | grep -oE 'https://r2-url-import\.[^[:space:]]+' | head -1)
fi

echo ""
echo "╔════════════════════════════════════════════════════════════╗"
echo "║                    ✅ Setup Complete!                      ║"
echo "╚════════════════════════════════════════════════════════════╝"
echo ""
echo "Add these settings to your WD R2 Explorer extension:"
echo ""
echo "┌────────────────────────────────────────────────────────────┐"
echo "│ Worker URL:                                                │"
echo "│ $WORKER_URL"
echo "│                                                            │"
echo "│ Auth Token:                                                │"
echo "│ $AUTH_TOKEN"
echo "└────────────────────────────────────────────────────────────┘"
echo ""
echo "💡 These values are also saved in wrangler.toml"
echo "⚠️  Keep your Auth Token secret - it protects your Worker!"
echo ""
