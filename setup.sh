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

# Update files with user's configuration
echo ""
echo "--- Updating Configuration Files ---"
echo ""

# Function to update a file
update_file() {
    local file="$1"
    local placeholder="$2"
    local value="$3"
    sed -i "s|$placeholder|$value|g" "$file"
}

# Update all configuration files
update_file "wrangler.toml" "your-project-name" "$PROJECT_NAME"
update_file "wrangler.toml" "YOUR_DATABASE_ID_HERE" "${DATABASE_ID:-YOUR_DATABASE_ID_HERE}"
update_file "wrangler.toml" "alerts@your-domain.com" "$FROM_EMAIL"
update_file "wrangler.toml" "your-admin@example.com" "$ADMIN_EMAIL"

update_file "pages/wrangler.toml" "your-project-name" "$PROJECT_NAME"
update_file "pages/wrangler.toml" "YOUR_DATABASE_ID_HERE" "${DATABASE_ID:-YOUR_DATABASE_ID_HERE}"
update_file "pages/wrangler.toml" "your-admin@example.com" "$ADMIN_EMAIL"

update_file "pages/functions/api/[[route]].js" "your-project.pages.dev" "$PROJECT_NAME.pages.dev"
update_file "pages/functions/api/[[route]].js" "your-domain.com" "${DOMAIN_EXTRA:-$DOMAIN}"
update_file "pages/functions/api/[[route]].js" "alerts@your-domain.com" "$FROM_EMAIL"

update_file "src/index.js" "your-admin@example.com" "$ADMIN_EMAIL"
update_file "src/index.js" "alerts@your-domain.com" "$FROM_EMAIL"

update_file "SPEC.md" "your-admin@example.com" "$ADMIN_EMAIL"
update_file "SPEC.md" "alerts@your-domain.com" "$FROM_EMAIL"
update_file "SPEC.md" "your-project.pages.dev" "$DOMAIN"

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