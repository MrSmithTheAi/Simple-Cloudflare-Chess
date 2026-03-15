# Simple Cloudflare Chess Specification

## Project Overview
- **Name**: Simple Cloudflare Chess
- **Type**: Full-stack web application
- **Core Functionality**: Chess game with email notifications, user registration via invites
- **Target Users**: Chess players who want email-based game notifications
- **Tech Stack**: Cloudflare Workers/Pages, D1 Database, Resend

## Database Schema (D1)

See `schema.sql` for the complete database schema.

### Key Tables

- **users**: User accounts with email-based authentication
- **games**: Chess games with status tracking (pending/active/completed)
- **moves**: Move history with algebraic notation
- **invitations**: Invitation tokens for user registration
- **sessions**: Login session management

## API Endpoints

### Authentication
- `POST /api/users/register` - Register with invitation token
- `POST /api/users/login` - Login with email (magic link style)
- `GET /api/users/me` - Get current user info

### Games
- `POST /api/games` - Create new game (challenge)
- `GET /api/games` - List user's games
- `GET /api/games/:id` - Get game state and moves
- `POST /api/games/:id/move` - Make a move
- `POST /api/games/:id/draw` - Offer/accept draw
- `POST /api/games/:id/resign` - Resign game

### Challenges
- `POST /api/challenges/:id/accept` - Accept a challenge
- `POST /api/challenges/:id/reject` - Reject a challenge

### Users (Admin Only)
- `GET /api/users` - List all users
- `POST /api/users` - Create user manually
- `DELETE /api/users/:id` - Delete user

### Invitations
- `POST /api/invitations` - Create invitation (admin)
- `POST /api/invitations/request` - Request invitation (public)

## UI Pages

1. **Home/Landing** (`/`) - Login and registration
2. **Dashboard** (`/`) - Game list, create new game, pending challenges
3. **Game** (`/?game=:id`) - Chess board with move history
4. **Admin** (`/`) - User management panel (admin only)

## Chess Features

- Full legal move enforcement using chess.js
- Piece selection highlighting
- Valid move indicators
- Move history with navigation (start, prev, next, end)
- Pawn promotion modal
- Draw offers and resignation
- Game status (check, checkmate, stalemate)
- Color selection (white/black/random)

## Email Notifications (Resend)

Emails sent for:
- Game invitations/challenges
- Challenge accepted/rejected
- Move notifications

Configure in wrangler.toml:
- `FROM_EMAIL` - Sender email (must match Resend domain)
- `RESEND_API_KEY` - Set via `wrangler secret put RESEND_API_KEY`

## UI Design

- Wood-grain themed chessboard
- Professional SVG chess pieces (Lichess cburnett set)
- Responsive design (mobile-friendly)
- Warm brown/cream color palette
- Move history panel
- Challenge management with accept/reject

## Configuration

### Required Environment Variables

| Variable | Description |
|----------|-------------|
| `ADMIN_EMAIL` | Email of the admin user |
| `FROM_EMAIL` | Email sender address |
| `FIRST_ADMIN_EMAIL` | (Optional) Auto-create first admin |

### Required Secrets

| Secret | Description |
|--------|-------------|
| `RESEND_API_KEY` | Resend API key for emails |

## Deployment

See README.md for detailed deployment instructions.

### Quick Commands

```bash
# Create database
wrangler d1 create my-chess-db

# Run schema
wrangler d1 execute my-chess-db --file=./schema.sql

# Deploy Worker
wrangler deploy

# Deploy Pages
cd pages && wrangler pages deploy . --project-name=my-chess --branch=main

# Set email secret
wrangler secret put RESEND_API_KEY
```