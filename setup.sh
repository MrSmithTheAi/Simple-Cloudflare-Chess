#!/bin/bash

# Simple Cloudflare Chess - Setup Script
# This script configures the project with your personal information

set -e

echo "=================================================="
echo "   Simple Cloudflare Chess - Setup Wizard"
echo "=================================================="
echo ""

# Check for required tools
command -v wrangler >/dev/null 2>&1 || { echo "ERROR: wrangler CLI not found. Install with: npm install -g wrangler"; exit 1; }
command -v node >/dev/null 2>&1 || { echo "ERROR: Node.js not found. Please install Node.js first."; exit 1; }

echo "This script will configure your chess application."
echo "Press Enter to continue or Ctrl+C to cancel..."
read

# Collect configuration
echo ""
echo "--- Cloudflare Configuration ---"
echo ""

# Project name
echo "What would you like to name your project? (e.g., my-chess-game)"
read -p "Project name: " PROJECT_NAME
PROJECT_NAME=${PROJECT_NAME:-my-chess-game}

# Domain/URL
echo ""
echo "What will be your primary domain? (e.g., my-chess.pages.dev)"
read -p "Domain: " DOMAIN
DOMAIN=${DOMAIN:-$PROJECT_NAME.pages.dev}

# Additional domain (optional)
echo ""
read -p "Additional domain (optional, press Enter to skip): " DOMAIN_EXTRA

# Admin email
echo ""
echo "--- Admin Configuration ---"
echo ""
echo "Enter your admin email address. This will be the only account"
echo "that can manage users and send invitations."
read -p "Admin email: " ADMIN_EMAIL

if [[ ! $ADMIN_EMAIL =~ ^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$ ]]; then
    echo "ERROR: Invalid email format"
    exit 1
fi

# From email (for sending notifications)
echo ""
echo "Enter the 'From' email address for notifications."
echo "This must match your Resend domain configuration."
read -p "From email (e.g., alerts@yourdomain.com): " FROM_EMAIL
FROM_EMAIL=${FROM_EMAIL:-"alerts@$DOMAIN"}

# First admin option
echo ""
echo "Auto-create first admin on deployment? (y/n)"
read -p "Auto-create first admin: " AUTO_ADMIN
if [[ $AUTO_ADMIN =~ ^[Yy]$ ]]; then
    FIRST_ADMIN="FIRST_ADMIN_EMAIL = \"$ADMIN_EMAIL\""
else
    FIRST_ADMIN="# FIRST_ADMIN_EMAIL = \"$ADMIN_EMAIL\""
fi

# Resend API Key
echo ""
echo "--- Resend Email Configuration ---"
echo ""
echo "You need a Resend API key for email functionality."
echo "Get one free at: https://resend.com"
read -p "Resend API key (press Enter to skip and configure later): " RESEND_KEY

# Database ID
echo ""
echo "--- D1 Database Configuration ---"
echo ""
echo "Do you want to create a new D1 database? (y/n)"
read -p "Create new database: " CREATE_DB

if [[ $CREATE_DB =~ ^[Yy]$ ]]; then
    echo ""
    echo "Creating D1 database..."
    DATABASE_OUTPUT=$(wrangler d1 create $PROJECT_NAME-db 2>&1)
    DATABASE_ID=$(echo "$DATABASE_OUTPUT" | grep -oP 'database_id\s*=\s*"\K[^"]+' | head -1)
    if [ -z "$DATABASE_ID" ]; then
        echo "ERROR: Failed to create database. You may need to create it manually."
        echo "Run: wrangler d1 create $PROJECT_NAME-db"
        read -p "Enter database ID manually: " DATABASE_ID
    fi
    echo "Database created with ID: $DATABASE_ID"
else
    read -p "Enter existing database ID (or press Enter to create later): " DATABASE_ID
fi

# Update wrangler.toml
echo ""
echo "--- Updating Configuration Files ---"
echo ""

# Root wrangler.toml
cat > wrangler.toml << EOF
name = "$PROJECT_NAME"
main = "src/index.js"
compatibility_date = "2024-01-01"

[[d1_databases]]
binding = "DB"
database_name = "$PROJECT_NAME-db"
database_id = "${DATABASE_ID:-YOUR_DATABASE_ID_HERE}"

# SECURITY: RESEND_API_KEY should be set as a secret via: wrangler secret put RESEND_API_KEY
# Never commit API keys to version control!

[vars]
FROM_EMAIL = "$FROM_EMAIL"
ADMIN_EMAIL = "$ADMIN_EMAIL"
$FIRST_ADMIN
EOF

# Pages wrangler.toml
cat > pages/wrangler.toml << EOF
name = "$PROJECT_NAME"
compatibility_date = "2024-01-01"

[[d1_databases]]
binding = "DB"
database_name = "$PROJECT_NAME-db"
database_id = "${DATABASE_ID:-YOUR_DATABASE_ID_HERE}"

[vars]
ADMIN_EMAIL = "$ADMIN_EMAIL"
EOF

# Update ALLOWED_ORIGINS in Pages API
sed -i "s|const ALLOWED_ORIGINS = \[.*\]|const ALLOWED_ORIGINS = ['https://$PROJECT_NAME.pages.dev'${DOMAIN_EXTRA:+, 'https://$DOMAIN_EXTRA'}];|" pages/functions/api/\[\[route\]\].js

# Update src/index.js ADMIN_EMAIL
sed -i "s|const ADMIN_EMAIL='[^']*'|const ADMIN_EMAIL='$ADMIN_EMAIL'|" src/index.js

# Update FROM_EMAIL default
sed -i "s|alerts@mr-smith-ai.com|$FROM_EMAIL|g" src/index.js
sed -i "s|alerts@mr-smith-ai.com|$FROM_EMAIL|g" pages/functions/api/\[\[route\]\].js

# Update SPEC.md
sed -i "s|testaismith@gmail.com|$ADMIN_EMAIL|g" SPEC.md
sed -i "s|alerts@mr-smith-ai.com|$FROM_EMAIL|g" SPEC.md
sed -i "s|ai-email-chess.pages.dev|$DOMAIN|g" SPEC.md

# Create .env.example
cat > .env.example << EOF
# Copy this file to .env and fill in your values
# NEVER commit .env to version control!

# Cloudflare D1 Database ID
DATABASE_ID=your_database_id_here

# Admin email (only this user can manage users)
ADMIN_EMAIL=$ADMIN_EMAIL

# From email for notifications (must match your Resend domain)
FROM_EMAIL=$FROM_EMAIL

# Resend API Key (set via: wrangler secret put RESEND_API_KEY)
# RESEND_API_KEY=re_xxxxx
EOF

echo ""
echo "--- Configuration Complete! ---"
echo ""
echo "Configuration files updated:"
echo "  - wrangler.toml (Worker config)"
echo "  - pages/wrangler.toml (Pages config)"
echo "  - pages/functions/api/[[route]].js (ALLOWED_ORIGINS)"
echo "  - src/index.js (ADMIN_EMAIL)"
echo "  - SPEC.md (documentation)"
echo "  - .env.example (template)"
echo ""

if [ -n "$RESEND_KEY" ]; then
    echo "Setting Resend API key as a secret..."
    echo "$RESEND_KEY" | wrangler secret put RESEND_API_KEY 2>/dev/null || echo "Note: Set the secret manually with: wrangler secret put RESEND_API_KEY"
fi

echo ""
echo "--- Next Steps ---"
echo ""
echo "1. Login to Cloudflare (if not already):"
echo "   wrangler login"
echo ""
echo "2. Create the D1 database tables:"
echo "   wrangler d1 execute $PROJECT_NAME-db --file=./schema.sql"
echo ""
echo "3. Deploy the Worker:"
echo "   wrangler deploy"
echo ""
echo "4. Deploy the Pages:"
echo "   cd pages && wrangler pages deploy . --project-name=$PROJECT_NAME --branch=main"
echo ""
echo "5. Set the RESEND_API_KEY secret (for email):"
echo "   wrangler secret put RESEND_API_KEY"
echo ""
echo "See README.md for detailed deployment instructions."
echo ""
echo "Setup complete! 🎉"