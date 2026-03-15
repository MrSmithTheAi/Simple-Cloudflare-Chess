# Simple Cloudflare Chess

A multiplayer chess game built on Cloudflare Workers with email-based move notifications.

## Features

- ♟️ Full chess game with legal move validation
- 📧 Email notifications for moves and challenges
- ⚔️ Challenge system (accept/reject games)
- 🎨 Color selection (white/black/random)
- 📱 Mobile-responsive design
- 🖼️ Professional SVG chess pieces (Lichess cburnett set)
- 🔄 Game history with replay controls
- 💾 Cloudflare D1 database for persistence

## Prerequisites

- Node.js 18+ 
- A [Cloudflare](https://dash.cloudflare.com/sign-up) account
- A [Resend](https://resend.com) account (for email notifications)

## Quick Start

### 1. Clone and Configure

```bash
git clone <your-repo-url>
cd Simple-Cloudflare-Chess
chmod +x setup.sh
./setup.sh
```

The setup script will prompt you for:
- Project name
- Domain(s)
- Admin email
- From email (for notifications)
- Resend API key

### 2. Login to Cloudflare

```bash
wrangler login
```

### 3. Create D1 Database

```bash
# Create the database
wrangler d1 create <your-project-name>-db

# Note the database_id from the output and update wrangler.toml

# Initialize the schema
wrangler d1 execute <your-project-name>-db --file=./schema.sql
```

### 4. Deploy Worker

```bash
wrangler deploy
```

### 5. Deploy Pages

```bash
cd pages
wrangler pages deploy . --project-name=<your-project-name> --branch=main
```

### 6. Configure Email (Resend)

Set your Resend API key as a secret:

```bash
wrangler secret put RESEND_API_KEY
```

Then enter your Resend API key when prompted.

## Configuration

### Environment Variables

Set these in `wrangler.toml` or via `wrangler secret`:

| Variable | Description | Required |
|----------|-------------|----------|
| `ADMIN_EMAIL` | Email of the admin user | Yes |
| `FROM_EMAIL` | Email address for notifications | Yes |
| `FIRST_ADMIN_EMAIL` | Auto-create first admin | Optional |
| `RESEND_API_KEY` | Resend API key (secret) | Yes |

### Allowed Origins

Update `ALLOWED_ORIGINS` in `pages/functions/api/[[route]].js` to include your domains.

## Usage

### First User

1. Visit your deployed URL
2. Use the admin email you configured to login
3. The first user with the admin email becomes the administrator

### Inviting Users

As admin, you can:
- Send invitation tokens via email
- Manually add users

### Creating Games

1. Select an opponent from the dropdown
2. Choose your color (Random/White/Black)
3. Click "Send Challenge"
4. Opponent receives email with accept/reject options

### Playing

- Click a piece to select it
- Valid moves are highlighted
- Click destination to move
- Use arrow buttons to review history

## API Endpoints

### Authentication

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/users/login` | POST | Login with email |
| `/api/users/register` | POST | Register with invitation token |
| `/api/users/me` | GET | Get current user |

### Games

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/games` | GET | List user's games |
| `/api/games` | POST | Create new game/challenge |
| `/api/games/:id` | GET | Get game details |
| `/api/games/:id/move` | POST | Make a move |
| `/api/games/:id/draw` | POST | Offer/accept draw |
| `/api/games/:id/resign` | POST | Resign game |

### Challenges

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/challenges/:id/accept` | POST | Accept a challenge |
| `/api/challenges/:id/reject` | POST | Reject a challenge |

### Users (Admin Only)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/users` | GET | List all users |
| `/api/users` | POST | Create user |
| `/api/users/:id` | DELETE | Delete user |

## Project Structure

```
Simple-Cloudflare-Chess/
├── src/
│   └── index.js          # Worker API + embedded HTML
├── pages/
│   ├── index.html        # Main HTML (Pages deployment)
│   ├── client.js         # Frontend JavaScript
│   ├── styles.css        # Styles
│   ├── pieces.js         # SVG chess pieces
│   ├── wrangler.toml     # Pages config
│   └── functions/
│       └── api/
│           └── [[route]].js  # Pages Functions API
├── wrangler.toml         # Worker config
├── schema.sql            # Database schema
├── setup.sh              # Configuration script
├── README.md             # This file
└── SPEC.md               # Technical specification
```

## Two Deployment Options

### Option 1: Worker (Single File)

The `src/index.js` contains both API and frontend HTML. Deploy with:

```bash
wrangler deploy
```

### Option 2: Pages (Recommended)

Deploy the `pages/` directory for better caching and separate frontend:

```bash
cd pages
wrangler pages deploy . --project-name=<your-project-name> --branch=main
```

## Customization

### Changing Chess Pieces

Edit `pages/client.js` and modify the `PIECES` constant. The default uses Lichess cburnett SVG pieces.

### Styling

Modify `pages/styles.css` to change:
- Board colors (wood theme)
- Piece size
- Responsive breakpoints

### Email Templates

Edit the `sendEmail()` function in `src/index.js` or `pages/functions/api/[[route]].js` to customize email content.

## Troubleshooting

### "Not authenticated" errors

- Check that cookies are enabled
- Verify session token in browser DevTools
- Ensure `ALLOWED_ORIGINS` includes your domain

### Email not sending

- Verify `RESEND_API_KEY` secret is set: `wrangler secret list`
- Check your Resend dashboard for delivery status
- Verify `FROM_EMAIL` matches your Resend domain

### Database errors

- Run schema.sql: `wrangler d1 execute <db-name> --file=./schema.sql`
- Check D1 is bound in wrangler.toml: `binding = "DB"`

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## License

MIT License - See LICENSE file for details.

## Credits

- Chess logic: [chess.js](https://github.com/jhlywa/chess.js)
- Chess pieces: [Lichess cburnett set](https://github.com/lichess-org/lila)
- Built on: [Cloudflare Workers](https://workers.cloudflare.com/)