# AI-Email-Chess Specification

## Project Overview
- **Name**: AI-Email-Chess
- **Type**: Full-stack web application
- **Core Functionality**: Chess game with email notifications, user registration via invites
- **Target Users**: Chess players who want email-based game notifications
- **Tech Stack**: Cloudflare Pages, D1, Resend

## Database Schema (D1)

### Tables

```sql
-- users table
CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  is_admin INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- games table
CREATE TABLE games (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  white_player_id INTEGER REFERENCES users(id),
  black_player_id INTEGER REFERENCES users(id),
  status TEXT DEFAULT 'pending', -- pending, active, completed, draw, resigned
  winner TEXT, -- white, black, null
  move_count INTEGER DEFAULT 0,
  draw_offered_by INTEGER,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- moves table
CREATE TABLE moves (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  game_id INTEGER REFERENCES games(id),
  move_number INTEGER NOT NULL,
  from_square TEXT NOT NULL,
  to_square TEXT NOT NULL,
  piece TEXT NOT NULL,
  captured_piece TEXT,
  comment TEXT,
  timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- comments table
CREATE TABLE comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  move_id INTEGER REFERENCES moves(id),
  content TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- invitations table (for admin invites)
CREATE TABLE invitations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  token TEXT UNIQUE NOT NULL,
  is_admin INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  used_at DATETIME
);

-- sessions table (for user authentication)
CREATE TABLE sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id),
  token TEXT UNIQUE NOT NULL,
  expires_at DATETIME NOT NULL
);

-- invitation_requests table (for public invitation requests)
CREATE TABLE invitation_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL,
  status TEXT DEFAULT 'pending',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

## API Endpoints

### Users
- `POST /api/users/register` - Register with invitation token
- `POST /api/users/login` - Login (returns session)
- `GET /api/users/me` - Get current user
- `GET /api/users` - List all users (admin only)
- `PUT /api/users/:id` - Update user (admin only)
- `DELETE /api/users/:id` - Delete user (admin only)

### Games
- `POST /api/games` - Create new game
- `GET /api/games` - List user's games
- `GET /api/games/:id` - Get game state
- `POST /api/games/:id/move` - Make a move
- `POST /api/games/:id/draw` - Offer/accept draw
- `POST /api/games/:id/resign` - Resign game

### Comments
- `POST /api/moves/:moveId/comments` - Add comment to move

### Invitations
- `POST /api/invitations` - Create invitation (admin only)
- `GET /api/invitations/:token` - Verify invitation

## UI Pages

1. **Home** (`/`) - Landing page with login/register
2. **Dashboard** (`/dashboard`) - List of games, create new game
3. **Game** (`/game/:id`) - Chess board, move history, comments
4. **Admin** (`/admin`) - User management (admin only)

## Chess Logic
- Full legal move enforcement using chess.js library
- Piece movement rules
- Check/checkmate detection
- Castling, en passant, pawn promotion
- Draw detection (stalemate, insufficient material)

## Email Notifications
- Send via Resend when opponent makes move
- Include game link in email
- From: WebChess <alerts@mr-smith-ai.com>

## UI Design
- Wood-grain themed chessboard (browns, creams)
- Move history panel on right side
- Comment area per move
- Navigation: Previous/Next buttons
- Draw/Resign buttons
- Clean, warm aesthetic

## Acceptance Criteria
1. Users can register only via invitation
2. Admin can invite users via email
3. Two players can play chess with all legal moves
4. Move notifications sent via email
5. Game can be reviewed with navigation
6. Draw/resign functionality works
7. Admin panel accessible only to testaismith@gmail.com
8. Deployed and working on Cloudflare Pages
