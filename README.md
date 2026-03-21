# Simple Cloudflare Chess

A multiplayer chess game with email notifications, built on Cloudflare's edge network. Play chess with friends and get notified by email when it's your turn!

## Features

- ♟️ **Full Chess Game** - Legal move validation, castling, en passant, pawn promotion
- 📧 **Email Notifications** - Get notified when opponents make moves or challenge you
- ⚔️ **Challenge System** - Invite friends, they can accept or reject
- 🎨 **Color Selection** - Choose to play as white, black, or random
- 📱 **Mobile Responsive** - Works great on phones and tablets
- 🖼️ **Professional Pieces** - Beautiful SVG chess pieces from Lichess
- 👥 **Player Names** - See usernames displayed in games (White vs Black)
- 💬 **Move Comments** - Add comments to specific moves in your games

## What You Need Before Starting

This guide assumes you have **no prior Cloudflare experience**. Here's everything you need:

### 1. A Computer with:
- **Node.js 18+** - [Download here](https://nodejs.org/) (LTS version recommended)
- **A terminal** - Terminal on Mac/Linux, PowerShell or Command Prompt on Windows
- **A code editor** - [VS Code](https://code.visualstudio.com/) is free and popular

### 2. Free Accounts (sign up at these links):
- **[Cloudflare Account](https://dash.cloudflare.com/sign-up)** - Free tier works great
- **[Resend Account](https://resend.com)** - Free tier gives 100 emails/day for testing

### 3. Basic Knowledge:
- How to open a terminal and run commands
- How to clone a git repository
- Your email address (for the admin account)

## What is Cloudflare?

**Cloudflare** is a cloud platform that lets you run applications at the edge (close to users worldwide). This project uses:

- **Cloudflare Workers** - Serverless functions that run your backend API
- **Cloudflare Pages** - Hosting for your frontend (HTML, CSS, JavaScript)
- **Cloudflare D1** - A SQLite database that runs at the edge

**Why Cloudflare?**
- Free tier is generous (100,000 requests/day)
- No server management needed
- Automatic HTTPS
- Global CDN for fast loading

## Installation Guide (Step by Step)

### Step 1: Install Wrangler CLI

Wrangler is Cloudflare's command-line tool. Install it globally:

```bash
npm install -g wrangler
```

Verify installation:
```bash
wrangler --version
```

### Step 2: Clone and Setup

```bash
# Clone this repository
git clone <repository-url>
cd Simple-Cloudflare-Chess

# Make the setup script executable
chmod +x setup.sh

# Run the setup wizard
./setup.sh
```

The setup wizard will ask for:
- **Project name**: Something like `my-chess-game` (letters, numbers, hyphens only)
- **Domain**: Your project will be at `your-project-name.pages.dev` (or a custom domain)
- **Admin email**: Your email address - you'll be the admin
- **From email**: Email address for notifications (must match your Resend domain)
- **Resend API key**: From your Resend dashboard (can skip and add later)

### Step 3: Login to Cloudflare

```bash
wrangler login
```

This opens a browser window. Log in to your Cloudflare account and authorize the app.

### Step 4: Create the Database

**What is D1?** D1 is Cloudflare's SQLite database. It stores your users, games, and moves.

```bash
# Create a new D1 database
wrangler d1 create your-project-name-db

# You'll see output like:
# ✅ Successfully created DB 'your-project-name-db'!
# database_id = "abc123..."
```

**Important:** Copy the `database_id` from the output and paste it into your `wrangler.toml` file:

```toml
[[d1_databases]]
binding = "DB"
database_name = "your-project-name-db"
database_id = "YOUR_DATABASE_ID_HERE"  # <-- Replace this
```

Now initialize the database with tables:

```bash
wrangler d1 execute your-project-name-db --file=./schema.sql
```

### Step 5: Deploy the Backend (Worker)

**What is a Worker?** A Worker is your backend API - it handles login, games, moves, everything.

```bash
wrangler deploy
```

This uploads your code to Cloudflare. Note the URL it gives you (like `https://your-project-name.testaismith.workers.dev`).

### Step 6: Deploy the Frontend (Pages)

**What is Pages?** Pages hosts your HTML, CSS, and JavaScript files.

```bash
cd pages
wrangler pages deploy . --project-name=your-project-name --branch=main
```

Your site will be live at: `https://your-project-name.pages.dev`

### Step 7: Configure Email (Resend)

**What is Resend?** Resend sends emails for you. Free tier: 100 emails/day.

1. Go to [resend.com](https://resend.com) and sign up
2. Create a new API key in your dashboard
3. Add your domain (e.g., `yourdomain.com`) and verify it
4. Set the API key as a secret:

```bash
wrangler secret put RESEND_API_KEY
```

Then paste your API key when prompted.

### Step 8: Test Your App

1. Visit `https://your-project-name.pages.dev`
2. Log in with your admin email
3. Create a game and invite a friend!

## Configuration Reference

### Environment Variables

Set in `wrangler.toml`:

| Variable | Example | Description |
|----------|---------|-------------|
| `ADMIN_EMAIL` | `you@example.com` | Your email (you become admin) |
| `FROM_EMAIL` | `alerts@yourdomain.com` | Email sender address |
| `FIRST_ADMIN_EMAIL` | `you@example.com` | Optional: Auto-create admin on first deploy |

### Secrets

Set via `wrangler secret put`:

| Secret | Description |
|--------|-------------|
| `RESEND_API_KEY` | Your Resend API key for sending emails |

## Project Structure

```
Simple-Cloudflare-Chess/
├── wrangler.toml           # Worker configuration
├── src/index.js            # Backend API (Worker)
├── schema.sql              # Database tables
├── setup.sh                # Setup wizard
│
├── pages/
│   ├── index.html          # Main HTML page
│   ├── client.js           # Frontend JavaScript
│   ├── styles.css          # Styling
│   ├── pieces.js           # Chess piece graphics
│   ├── wrangler.toml       # Pages configuration
│   └── functions/
│       └── api/
│           └── [[route]].js # Pages Functions API
│
├── README.md               # This file
├── SPEC.md                 # Technical documentation
└── .gitignore              # Git ignore rules
```

## Common Tasks

### Check Your Deployment Status

```bash
# View your Worker deployments
wrangler deployments list

# View your Pages deployments
wrangler pages deployment list --project-name=your-project-name
```

### Update Your App

```bash
# After making changes, redeploy:
wrangler deploy                    # Worker
cd pages && wrangler pages deploy . --project-name=your-project-name --branch=main  # Pages
```

### View Your Database

```bash
# List all users
wrangler d1 execute your-project-name-db --command "SELECT * FROM users;"

# List all games
wrangler d1 execute your-project-name-db --command "SELECT * FROM games;"
```

### Add a Custom Domain

1. Go to your Cloudflare dashboard
2. Navigate to Pages > your-project > Custom domains
3. Add your domain (e.g., `chess.yourdomain.com`)
4. Update `ALLOWED_ORIGINS` in `pages/functions/api/[[route]].js`

## Troubleshooting

### "Not authenticated" errors

1. Check that cookies are enabled in your browser
2. Clear your browser cache and try again
3. Make sure your domain is in `ALLOWED_ORIGINS`

### Email not sending

1. Check your Resend dashboard for errors
2. Verify `FROM_EMAIL` matches your verified domain in Resend
3. Ensure `RESEND_API_KEY` secret is set: `wrangler secret list`
4. Check the Worker logs: `wrangler tail`

### Database errors

1. Make sure you ran `schema.sql`:
   ```bash
   wrangler d1 execute your-project-name-db --file=./schema.sql
   ```
2. Check your database ID is correct in `wrangler.toml`
3. Verify the D1 binding exists in both `wrangler.toml` files

### "Page not found" errors

1. Make sure you deployed both Worker AND Pages
2. Check the Pages URL (not Workers URL) for the frontend
3. Verify `--branch=main` when deploying Pages

### Can't log in

1. First user must be the `ADMIN_EMAIL` from your config
2. Check Worker logs: `wrangler tail`
3. Make sure `FIRST_ADMIN_EMAIL` is set if using auto-create

### Moves not working / Game not updating

1. Check browser console for JavaScript errors (F12 → Console)
2. Make sure both Worker and Pages are deployed to the same database
3. Verify D1 binding is correct in both `wrangler.toml` files

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                      User's Browser                          │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  Pages (your-project.pages.dev)                      │   │
│  │  - HTML/CSS/JavaScript                                │   │
│  │  - Chess board rendering                             │   │
│  │  - User interactions                                  │   │
│  └─────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                              │
                              │ API calls
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                    Cloudflare Edge                           │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  Worker (your-project.workers.dev)                    │   │
│  │  - Authentication                                     │   │
│  │  - Game logic                                         │   │
│  │  - API endpoints                                      │   │
│  └─────────────────────────────────────────────────────┘   │
│                              │                              │
│                              │ SQL queries                  │
│                              ▼                              │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  D1 Database (SQLite at the edge)                     │   │
│  │  - Users, Games, Moves                                │   │
│  └─────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                              │
                              │ Email sending
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                     Resend API                               │
│              (Move notifications, invites)                  │
└─────────────────────────────────────────────────────────────┘
```

## FAQ

**Q: Is this free?**
A: Yes, on Cloudflare's free tier you get 100,000 requests/day. Resend free tier gives 100 emails/day.

**Q: Do I need a server?**
A: No! Cloudflare Workers and Pages are serverless - no server management needed.

**Q: Can I use a custom domain?**
A: Yes! Add your domain in Cloudflare Pages settings and update `ALLOWED_ORIGINS`.

**Q: How do I add more admins?**
A: Currently only one admin (set in `ADMIN_EMAIL`). You can modify the code to support multiple.

**Q: Where is my data stored?**
A: In Cloudflare D1, a SQLite database that runs at Cloudflare's edge locations worldwide.

**Q: Can I modify the chess pieces?**
A: Yes! Edit `pages/pieces.js` to use different SVG graphics.

## Contributing

Contributions are welcome! Please:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/my-feature`)
3. Make your changes
4. Commit (`git commit -am 'Add my feature'`)
5. Push to the branch (`git push origin feature/my-feature`)
6. Open a Pull Request

## License

MIT License - See LICENSE file for details.

## Credits

- **Chess logic**: [chess.js](https://github.com/jhlywa/chess.js) by Jeff Hlywa
- **Chess pieces**: [Lichess cburnett set](https://github.com/lichess-org/lila)
- **Platform**: [Cloudflare Workers](https://workers.cloudflare.com/)

## How This Was Built

This project was created by **OpenClaw agents** using **Ollama cloud models** (GLM-4). 

The code was written with minimal human input — primarily debugging and visual verification. The AI agents:
- Designed the architecture
- Wrote all the code (frontend, backend, database schema)
- Created the documentation
- Set up the deployment configuration
- Built the responsive UI with professional chess pieces

Human involvement was limited to:
- Testing the application in a browser
- Describing what was seen during debugging (e.g., "pieces showing as letters", "board off-center on mobile")
- Approving changes

This is an example of AI-assisted software development where the AI handles implementation while the human provides direction and verification.

## Need Help?

- Check the [Troubleshooting](#troubleshooting) section
- Review [Cloudflare Workers docs](https://developers.cloudflare.com/workers/)
- Check [D1 documentation](https://developers.cloudflare.com/d1/)
- Open an issue on GitHub