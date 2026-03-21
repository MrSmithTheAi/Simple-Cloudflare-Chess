// API catch-all handler for Simple Cloudflare Chess
// Handles all /api/* routes

const ALLOWED_ORIGINS = ['https://your-project.pages.dev', 'https://your-domain.com'];

function generateSessionToken() {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
}

async function hashPassword(password, salt) {
  const encoder = new TextEncoder();
  const passwordBuffer = encoder.encode(password);
  const saltBytes = new Uint8Array(salt.match(/.{1,2}/g).map(byte => parseInt(byte, 16)));
  const passwordKey = await crypto.subtle.importKey('raw', passwordBuffer, { name: 'PBKDF2' }, false, ['deriveBits']);
  const derivedBits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: saltBytes, iterations: 100000, hash: 'SHA-256' }, passwordKey, 256);
  return Array.from(new Uint8Array(derivedBits)).map(b => b.toString(16).padStart(2, '0')).join('');
}

function generateSalt() {
  const array = new Uint8Array(16);
  crypto.getRandomValues(array);
  return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
}

function getCorsHeaders(request) {
  const origin = request.headers.get('Origin') || '';
  if (ALLOWED_ORIGINS.includes(origin)) {
    return { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Credentials': 'true' };
  }
  return {};
}

async function withForeignKeys(env, fn) {
  try { await env.DB.prepare('PRAGMA foreign_keys = ON').run(); } catch (e) {}
  return fn();
}

async function createSession(env, userId) {
  const token = generateSessionToken();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  await withForeignKeys(env, () => env.DB.prepare('INSERT INTO sessions (user_id, token, expires_at) VALUES (?, ?, ?)').bind(userId, token, expiresAt).run());
  return token;
}

function setSessionCookie(token) {
  return { 'Set-Cookie': `session=${encodeURIComponent(JSON.stringify({token}))}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${7 * 24 * 60 * 60}; Secure` };
}

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...headers } });
}

async function getSession(request, env) {
  const cookie = request.headers.get('Cookie') || '';
  const match = cookie.match(/session=([^;]+)/);
  if (match) {
    try {
      const sessionData = JSON.parse(decodeURIComponent(match[1]));
      if (sessionData.token && typeof sessionData.token === 'string' && /^[a-f0-9]+$/.test(sessionData.token)) {
        const stored = await withForeignKeys(env, () => env.DB.prepare('SELECT * FROM sessions WHERE token = ?').bind(sessionData.token).first());
        if (stored) {
          const expiresAt = typeof stored.expires_at === 'number' ? stored.expires_at : new Date(stored.expires_at).getTime();
          if (expiresAt > Date.now()) {
            return await withForeignKeys(env, () => env.DB.prepare('SELECT id, email, is_admin FROM users WHERE id = ?').bind(stored.user_id).first());
          }
        }
      }
    } catch (e) { console.error('Session error:', e); }
  }
  return null;
}

async function initDatabase(env) {
  try { await env.DB.prepare('PRAGMA foreign_keys = ON').run(); } catch (e) {}
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, salt TEXT NOT NULL, is_admin INTEGER DEFAULT 0, created_at DATETIME DEFAULT CURRENT_TIMESTAMP)`).run();
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS sessions (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, token TEXT UNIQUE NOT NULL, expires_at DATETIME NOT NULL, FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE)`).run();
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS games (id INTEGER PRIMARY KEY AUTOINCREMENT, white_player_id INTEGER NOT NULL, black_player_id INTEGER NOT NULL, status TEXT DEFAULT 'active', winner TEXT, draw_offered_by INTEGER, move_count INTEGER DEFAULT 0, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (white_player_id) REFERENCES users(id) ON DELETE CASCADE, FOREIGN KEY (black_player_id) REFERENCES users(id) ON DELETE CASCADE)`).run();
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS moves (id INTEGER PRIMARY KEY AUTOINCREMENT, game_id INTEGER NOT NULL, move_number INTEGER NOT NULL, from_square TEXT NOT NULL, to_square TEXT NOT NULL, piece TEXT NOT NULL, captured_piece TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE)`).run();
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS comments (id INTEGER PRIMARY KEY AUTOINCREMENT, move_id INTEGER NOT NULL, user_id INTEGER NOT NULL, content TEXT NOT NULL, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (move_id) REFERENCES moves(id) ON DELETE CASCADE, FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE)`).run();
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS invitations (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL, token TEXT UNIQUE NOT NULL, is_admin INTEGER DEFAULT 0, expires_at DATETIME, used_at DATETIME, created_at DATETIME DEFAULT CURRENT_TIMESTAMP)`).run();
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS invitation_requests (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL, status TEXT DEFAULT 'pending', created_at DATETIME DEFAULT CURRENT_TIMESTAMP)`).run();

  const firstAdminEmail = env.FIRST_ADMIN_EMAIL;
  if (firstAdminEmail) {
    const existingAdmin = await env.DB.prepare('SELECT id FROM users WHERE is_admin = 1').first();
    if (!existingAdmin) {
      const existingUser = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(firstAdminEmail.toLowerCase().trim()).first();
      if (existingUser) {
        await env.DB.prepare('UPDATE users SET is_admin = 1 WHERE id = ?').bind(existingUser.id).run();
      } else {
        const adminPassword = crypto.randomUUID();
        const salt = generateSalt();
        const passwordHash = await hashPassword(adminPassword, salt);
        await env.DB.prepare('INSERT INTO users (email, password_hash, salt, is_admin) VALUES (?, ?, ?, 1)').bind(firstAdminEmail.toLowerCase().trim(), passwordHash, salt).run();
      }
    }
  }
}

async function sendEmail(env, to, subject, text) {
  if (!env.RESEND_API_KEY) {
    console.log('Email (no key):', { to, subject });
    return { success: false };
  }
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + env.RESEND_API_KEY },
      body: JSON.stringify({ from: env.FROM_EMAIL || 'WebChess <alerts@your-domain.com>', to, subject, text })
    });
    return response.ok ? { success: true } : { success: false, error: await response.text() };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method;
  const corsHeaders = getCorsHeaders(request);

  // Initialize database
  try { await initDatabase(env); } catch (e) { console.log('DB init:', e.message); }

  // CORS preflight
  if (method === 'OPTIONS') {
    return new Response(null, { headers: { 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', ...corsHeaders } });
  }

  // Route matching helper
  const match = (pattern) => {
    const regex = new RegExp('^' + pattern.replace(/:\d+/g, '(\\d+)').replace(/:[a-z_]+/g, '([^/]+)') + '$');
    const m = path.match(regex);
    return m ? m.slice(1).map(v => isNaN(v) ? v : parseInt(v)) : null;
  };

  try {
    // Registration
    if (path === '/api/users/register' && method === 'POST') {
      const body = await request.json();
      const { token, email, password } = body;
      if (!token || !email || !password) return json({ error: 'Token, email, and password required' }, 400, corsHeaders);
      if (password.length < 6) return json({ error: 'Password must be at least 6 characters' }, 400, corsHeaders);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'Invalid email format' }, 400, corsHeaders);

      const sanitizedEmail = email.trim().toLowerCase();
      const invite = await withForeignKeys(env, () => env.DB.prepare('SELECT * FROM invitations WHERE token = ? AND used_at IS NULL').bind(token).first());
      if (!invite) return json({ error: 'Invalid or used invitation token' }, 400, corsHeaders);
      if (invite.expires_at && new Date(invite.expires_at) < new Date()) return json({ error: 'Invitation token has expired' }, 400, corsHeaders);

      const existing = await withForeignKeys(env, () => env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(sanitizedEmail).first());
      if (existing) return json({ error: 'Email already registered' }, 400, corsHeaders);

      const salt = generateSalt();
      const passwordHash = await hashPassword(password, salt);
      const isAdmin = invite.is_admin === 1 ? 1 : 0;

      const result = await withForeignKeys(env, () => env.DB.prepare('INSERT INTO users (email, password_hash, salt, is_admin) VALUES (?, ?, ?, ?)').bind(sanitizedEmail, passwordHash, salt, isAdmin).run());
      await withForeignKeys(env, () => env.DB.prepare('UPDATE invitations SET used_at = datetime("now") WHERE id = ?').bind(invite.id).run());

      const sessionToken = await createSession(env, result.meta.last_row_id);
      return json({ user: { id: result.meta.last_row_id, email: sanitizedEmail, is_admin: isAdmin } }, 200, { ...corsHeaders, ...setSessionCookie(sessionToken) });
    }

    // Login
    if (path === '/api/users/login' && method === 'POST') {
      const body = await request.json();
      const { email, password } = body;
      if (!email || !password) return json({ error: 'Email and password required' }, 400, corsHeaders);

      const sanitizedEmail = email.trim().toLowerCase();
      const user = await withForeignKeys(env, () => env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(sanitizedEmail).first());
      if (!user) return json({ error: 'Invalid credentials' }, 401, corsHeaders);

      const passwordHash = await hashPassword(password, user.salt || '');
      if (user.password_hash !== passwordHash) return json({ error: 'Invalid credentials' }, 401, corsHeaders);

      const sessionToken = await createSession(env, user.id);
      return json({ user: { id: user.id, email: user.email, is_admin: user.is_admin } }, 200, { ...corsHeaders, ...setSessionCookie(sessionToken) });
    }

    // Logout
    if (path === '/api/users/logout' && method === 'POST') {
      const cookie = request.headers.get('Cookie') || '';
      const match = cookie.match(/session=([^;]+)/);
      if (match) {
        try {
          const sessionData = JSON.parse(decodeURIComponent(match[1]));
          if (sessionData.token) await withForeignKeys(env, () => env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(sessionData.token).run());
        } catch (e) {}
      }
      return json({ success: true }, 200, { ...corsHeaders, 'Set-Cookie': 'session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0' });
    }

    // Password reset request
    if (path === '/api/users/reset-password' && method === 'POST') {
      const body = await request.json();
      const { email } = body;
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'Valid email required' }, 400, corsHeaders);
      
      const sanitizedEmail = email.trim().toLowerCase();
      const user = await withForeignKeys(env, () => env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(sanitizedEmail).first());
      if (!user) {
        // Don't reveal if user exists
        return json({ success: true, message: 'If the email exists, a reset link has been sent' }, 200, corsHeaders);
      }
      
      const token = crypto.randomUUID();
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      
      // Create password_reset_tokens table if not exists
      await env.DB.prepare(`CREATE TABLE IF NOT EXISTS password_reset_tokens (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, token TEXT UNIQUE NOT NULL, expires_at DATETIME NOT NULL, used_at DATETIME, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE)`).run();
      
      await withForeignKeys(env, () => env.DB.prepare('INSERT INTO password_reset_tokens (user_id, token, expires_at) VALUES (?, ?, ?)').bind(user.id, token, expiresAt).run());
      
      const resetUrl = url.origin + '/?reset=' + token;
      await sendEmail(env, sanitizedEmail, 'Password Reset Request', `You requested a password reset. Click here to reset: ${resetUrl}\n\nThis link expires in 24 hours.`);
      
      return json({ success: true, message: 'If the email exists, a reset link has been sent' }, 200, corsHeaders);
    }

    // Get current user
    if (path === '/api/users/me' && method === 'GET') {
      const session = await getSession(request, env);
      if (!session) return json({ error: 'Not authenticated' }, 401, corsHeaders);
      return json({ user: session }, 200, corsHeaders);
    }

    // List users (admin gets full list, regular users get opponent list)
    if (path === '/api/users' && method === 'GET') {
      const session = await getSession(request, env);
      if (!session) return json({ error: 'Not authenticated' }, 401, corsHeaders);
      if (session.is_admin) {
        // Admin sees all user details
        const users = await withForeignKeys(env, () => env.DB.prepare('SELECT id, email, created_at, is_admin FROM users ORDER BY created_at DESC').all());
        return json(users.results, 200, corsHeaders);
      } else {
        // Regular users see opponent list (exclude themselves, basic info only)
        const users = await withForeignKeys(env, () => env.DB.prepare('SELECT id, email FROM users WHERE id != ? ORDER BY email').bind(session.id).all());
        return json(users.results, 200, corsHeaders);
      }
    }

    // Create user (admin only)
    if (path === '/api/users' && method === 'POST') {
      const session = await getSession(request, env);
      if (!session || !session.is_admin) return json({ error: 'Admin only' }, 403, corsHeaders);
      const body = await request.json();
      const { email, password } = body;
      if (!email || !password) return json({ error: 'Email and password required' }, 400, corsHeaders);
      if (password.length < 6) return json({ error: 'Password must be at least 6 characters' }, 400, corsHeaders);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'Invalid email format' }, 400, corsHeaders);

      const sanitizedEmail = email.trim().toLowerCase();
      const existing = await withForeignKeys(env, () => env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(sanitizedEmail).first());
      if (existing) return json({ error: 'Email already exists' }, 400, corsHeaders);

      const salt = generateSalt();
      const passwordHash = await hashPassword(password, salt);
      const result = await withForeignKeys(env, () => env.DB.prepare('INSERT INTO users (email, password_hash, salt, is_admin) VALUES (?, ?, ?, 0)').bind(sanitizedEmail, passwordHash, salt).run());
      return json({ id: result.meta.last_row_id, email: sanitizedEmail }, 200, corsHeaders);
    }

    // Delete user (admin only)
    const deleteUserMatch = match('/api/users/:id');
    if (deleteUserMatch && method === 'DELETE') {
      const session = await getSession(request, env);
      if (!session || !session.is_admin) return json({ error: 'Admin only' }, 403, corsHeaders);
      const userId = deleteUserMatch[0];
      if (userId === session.id) return json({ error: 'Cannot delete yourself' }, 400, corsHeaders);

      const targetUser = await withForeignKeys(env, () => env.DB.prepare('SELECT is_admin FROM users WHERE id = ?').bind(userId).first());
      if (!targetUser) return json({ error: 'User not found' }, 404, corsHeaders);
      if (targetUser.is_admin === 1) return json({ error: 'Cannot delete admin users' }, 400, corsHeaders);

      await withForeignKeys(env, () => env.DB.prepare('DELETE FROM comments WHERE move_id IN (SELECT id FROM moves WHERE game_id IN (SELECT id FROM games WHERE white_player_id = ? OR black_player_id = ?))').bind(userId, userId).run());
      await withForeignKeys(env, () => env.DB.prepare('DELETE FROM moves WHERE game_id IN (SELECT id FROM games WHERE white_player_id = ? OR black_player_id = ?)').bind(userId, userId).run());
      await withForeignKeys(env, () => env.DB.prepare('DELETE FROM games WHERE white_player_id = ? OR black_player_id = ?').bind(userId, userId).run());
      await withForeignKeys(env, () => env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(userId).run());
      await withForeignKeys(env, () => env.DB.prepare('DELETE FROM users WHERE id = ?').bind(userId).run());
      return json({ success: true }, 200, corsHeaders);
    }

    // List games
    if (path === '/api/games' && method === 'GET') {
      const session = await getSession(request, env);
      if (!session) return json({ error: 'Not authenticated' }, 401, corsHeaders);
      const games = await withForeignKeys(env, () => env.DB.prepare('SELECT g.*, w.username as white_username, b.username as black_username FROM games g LEFT JOIN users w ON g.white_player_id = w.id LEFT JOIN users b ON g.black_player_id = b.id WHERE g.white_player_id = ? OR g.black_player_id = ? ORDER BY g.updated_at DESC').bind(session.id, session.id).all());
      return json(games.results, 200, corsHeaders);
    }

    // Create game (challenge)
    if (path === '/api/games' && method === 'POST') {
      const session = await getSession(request, env);
      if (!session) return json({ error: 'Not authenticated' }, 401, corsHeaders);
      const body = await request.json();
      const opponent_id = parseInt(body?.opponent_id);
      const color = body?.color || 'random';
      if (isNaN(opponent_id) || opponent_id <= 0) return json({ error: 'Valid opponent_id required' }, 400, corsHeaders);

      const opponent = await withForeignKeys(env, () => env.DB.prepare('SELECT id, email FROM users WHERE id = ?').bind(opponent_id).first());
      if (!opponent) return json({ error: 'Opponent not found' }, 404, corsHeaders);
      if (opponent.id === session.id) return json({ error: 'Cannot play against yourself' }, 400, corsHeaders);

      // Determine colors based on preference
      let white_id, black_id;
      if (color === 'white') {
        white_id = session.id;
        black_id = opponent_id;
      } else if (color === 'black') {
        white_id = opponent_id;
        black_id = session.id;
      } else {
        // Random
        white_id = Math.random() > 0.5 ? session.id : opponent_id;
        black_id = white_id === session.id ? opponent_id : session.id;
      }

      // Create game with pending status (waiting for opponent to accept)
      const result = await withForeignKeys(env, () => env.DB.prepare('INSERT INTO games (white_player_id, black_player_id, status, move_count) VALUES (?, ?, ?, ?)').bind(white_id, black_id, 'pending', 0).run());
      const game = await withForeignKeys(env, () => env.DB.prepare('SELECT * FROM games WHERE id = ?').bind(result.meta.last_row_id).first());
      const whiteUser = await withForeignKeys(env, () => env.DB.prepare('SELECT email FROM users WHERE id = ?').bind(white_id).first());
      const blackUser = await withForeignKeys(env, () => env.DB.prepare('SELECT email FROM users WHERE id = ?').bind(black_id).first());

      // Send challenge email to opponent
      const opponentEmail = session.id === white_id ? blackUser?.email : whiteUser?.email;
      const challengerEmail = session.id === white_id ? whiteUser?.email : blackUser?.email;
      const opponentColor = session.id === white_id ? 'black' : 'white';
      const gameUrl = `${url.origin}/?game=${result.meta.last_row_id}`;
      if (opponentEmail) {
        await sendEmail(env, opponentEmail, 'Chess Challenge from ' + challengerEmail,
          challengerEmail + ' has challenged you to a game of chess!\n\n' +
          'You will play as ' + opponentColor + '.\n\n' +
          'View the game: ' + gameUrl + '\n\n' +
          'Log in to accept or reject the challenge.');
      }

      return json({ game: { ...game, white_username: whiteUser?.username, black_username: blackUser?.username }, message: 'Challenge sent! Waiting for opponent to accept.' }, 200, corsHeaders);
    }

    // Accept challenge
    const acceptChallengeMatch = match('/api/challenges/:id/accept');
    if (acceptChallengeMatch && method === 'POST') {
      const session = await getSession(request, env);
      if (!session) return json({ error: 'Not authenticated' }, 401, corsHeaders);
      const gameId = parseInt(acceptChallengeMatch[0]);
      const game = await withForeignKeys(env, () => env.DB.prepare('SELECT g.*, w.username as white_username, b.username as black_username FROM games g LEFT JOIN users w ON g.white_player_id = w.id LEFT JOIN users b ON g.black_player_id = b.id WHERE g.id = ?').bind(gameId).first());
      if (!game) return json({ error: 'Game not found' }, 404, corsHeaders);
      if (game.status !== 'pending') return json({ error: 'Game is not pending' }, 400, corsHeaders);
      if (session.id !== game.white_player_id && session.id !== game.black_player_id) {
        return json({ error: 'You are not a player in this game' }, 403, corsHeaders);
      }
      await withForeignKeys(env, () => env.DB.prepare('UPDATE games SET status = ? WHERE id = ?').bind('active', gameId).run());
      // Notify challenger
      const challengerId = session.id === game.white_player_id ? game.black_player_id : game.white_player_id;
      const challenger = await withForeignKeys(env, () => env.DB.prepare('SELECT email FROM users WHERE id = ?').bind(challengerId).first());
      if (challenger) {
        const gameUrl = `${url.origin}/?game=${gameId}`;
        await sendEmail(env, challenger.email, 'Challenge Accepted!', 'Your chess challenge has been accepted!\n\nClick to play: ' + gameUrl);
      }
      return json({ success: true, message: 'Challenge accepted! Game is now active.' }, 200, corsHeaders);
    }

    // Reject challenge
    const rejectChallengeMatch = match('/api/challenges/:id/reject');
    if (rejectChallengeMatch && method === 'POST') {
      const session = await getSession(request, env);
      if (!session) return json({ error: 'Not authenticated' }, 401, corsHeaders);
      const gameId = parseInt(rejectChallengeMatch[0]);
      const game = await withForeignKeys(env, () => env.DB.prepare('SELECT g.*, w.username as white_username, b.username as black_username FROM games g LEFT JOIN users w ON g.white_player_id = w.id LEFT JOIN users b ON g.black_player_id = b.id WHERE g.id = ?').bind(gameId).first());
      if (!game) return json({ error: 'Game not found' }, 404, corsHeaders);
      if (game.status !== 'pending') return json({ error: 'Game is not pending' }, 400, corsHeaders);
      if (session.id !== game.white_player_id && session.id !== game.black_player_id) {
        return json({ error: 'You are not a player in this game' }, 403, corsHeaders);
      }
      await withForeignKeys(env, () => env.DB.prepare('DELETE FROM games WHERE id = ?').bind(gameId).run());
      // Notify challenger
      const challengerId = session.id === game.white_player_id ? game.black_player_id : game.white_player_id;
      const challenger = await withForeignKeys(env, () => env.DB.prepare('SELECT email FROM users WHERE id = ?').bind(challengerId).first());
      if (challenger) {
        await sendEmail(env, challenger.email, 'Challenge Rejected', 'Your chess challenge has been rejected.');
      }
      return json({ success: true, message: 'Challenge rejected.' }, 200, corsHeaders);
    }

    // Get game
    const getGameMatch = match('/api/games/:id');
    if (getGameMatch && method === 'GET') {
      const session = await getSession(request, env);
      if (!session) return json({ error: 'Not authenticated' }, 401, corsHeaders);
      const gameId = getGameMatch[0];

      const game = await withForeignKeys(env, () => env.DB.prepare('SELECT g.*, w.username as white_username, b.username as black_username FROM games g LEFT JOIN users w ON g.white_player_id = w.id LEFT JOIN users b ON g.black_player_id = b.id WHERE g.id = ?').bind(gameId).first());
      if (!game) return json({ error: 'Game not found' }, 404, corsHeaders);

      const moves = await withForeignKeys(env, () => env.DB.prepare('SELECT * FROM moves WHERE game_id = ? ORDER BY move_number').bind(gameId).all());
      return json({ game, moves: moves.results }, 200, corsHeaders);
    }

    // Make move
    const moveMatch = match('/api/games/:id/move');
    if (moveMatch && method === 'POST') {
      const session = await getSession(request, env);
      if (!session) return json({ error: 'Not authenticated' }, 401, corsHeaders);
      const gameId = moveMatch[0];

      const game = await withForeignKeys(env, () => env.DB.prepare('SELECT * FROM games WHERE id = ?').bind(gameId).first());
      if (!game) return json({ error: 'Game not found' }, 404, corsHeaders);
      if (game.status !== 'active') return json({ error: 'Game is not active' }, 400, corsHeaders);

      if (session.id !== game.white_player_id && session.id !== game.black_player_id) return json({ error: 'You are not in this game' }, 403, corsHeaders);

      const isWhite = session.id === game.white_player_id;
      const isWhiteTurn = (game.move_count || 0) % 2 === 0;
      const isMyTurn = (isWhite && isWhiteTurn) || (!isWhite && !isWhiteTurn);
      if (!isMyTurn) return json({ error: 'Not your turn' }, 400, corsHeaders);

      const body = await request.json();
      const { from_square, to_square, piece, captured_piece } = body;
      if (!/^[a-h][1-8]$/.test(from_square) || !/^[a-h][1-8]$/.test(to_square)) return json({ error: 'Invalid square coordinates' }, 400, corsHeaders);

      const move_number = (game.move_count || 0) + 1;
      const result = await withForeignKeys(env, () => env.DB.prepare('INSERT INTO moves (game_id, move_number, from_square, to_square, piece, captured_piece) VALUES (?, ?, ?, ?, ?, ?)').bind(gameId, move_number, from_square, to_square, piece, captured_piece || null).run());
      await withForeignKeys(env, () => env.DB.prepare('UPDATE games SET move_count = ?, updated_at = datetime("now"), draw_offered_by = NULL WHERE id = ?').bind(move_number, gameId).run());

      const move = await withForeignKeys(env, () => env.DB.prepare('SELECT * FROM moves WHERE id = ?').bind(result.meta.last_row_id).first());
      const updatedGame = await withForeignKeys(env, () => env.DB.prepare('SELECT g.*, w.username as white_username, b.username as black_username FROM games g LEFT JOIN users w ON g.white_player_id = w.id LEFT JOIN users b ON g.black_player_id = b.id WHERE g.id = ?').bind(gameId).first());

      // Notify opponent
      const opponentId = isWhite ? game.black_player_id : game.white_player_id;
      const opponentUser = await withForeignKeys(env, () => env.DB.prepare('SELECT email FROM users WHERE id = ?').bind(opponentId).first());
      if (opponentUser?.email) {
        await sendEmail(env, opponentUser.email, 'Your turn in Chess!', `Your opponent moved: ${from_square}-${to_square}. Play at: ${url.origin}/?game=${gameId}`);
      }

      return json({ move, game: updatedGame }, 200, corsHeaders);
    }

    // Offer/accept/decline draw & resign
    const drawMatch = match('/api/games/:id/draw');
    if (drawMatch && method === 'POST') {
      const session = await getSession(request, env);
      if (!session) return json({ error: 'Not authenticated' }, 401, corsHeaders);
      const gameId = drawMatch[0];

      const game = await withForeignKeys(env, () => env.DB.prepare('SELECT * FROM games WHERE id = ?').bind(gameId).first());
      if (!game) return json({ error: 'Game not found' }, 404, corsHeaders);
      if (game.status !== 'active') return json({ error: 'Game is not active' }, 400, corsHeaders);
      if (session.id !== game.white_player_id && session.id !== game.black_player_id) return json({ error: 'You are not in this game' }, 403, corsHeaders);

      await withForeignKeys(env, () => env.DB.prepare('UPDATE games SET draw_offered_by = ? WHERE id = ?').bind(session.id, gameId).run());
      return json({ success: true }, 200, corsHeaders);
    }

    const drawAcceptMatch = match('/api/games/:id/draw/accept');
    if (drawAcceptMatch && method === 'POST') {
      const session = await getSession(request, env);
      if (!session) return json({ error: 'Not authenticated' }, 401, corsHeaders);
      const gameId = drawAcceptMatch[0];

      const game = await withForeignKeys(env, () => env.DB.prepare('SELECT * FROM games WHERE id = ?').bind(gameId).first());
      if (!game) return json({ error: 'Game not found' }, 404, corsHeaders);
      if (!game.draw_offered_by || game.draw_offered_by === session.id) return json({ error: 'No valid draw offer' }, 400, corsHeaders);

      await withForeignKeys(env, () => env.DB.prepare('UPDATE games SET status = ?, draw_offered_by = NULL, updated_at = datetime("now") WHERE id = ?').bind('draw', gameId).run());
      return json({ success: true }, 200, corsHeaders);
    }

    const drawDeclineMatch = match('/api/games/:id/draw/decline');
    if (drawDeclineMatch && method === 'POST') {
      const session = await getSession(request, env);
      if (!session) return json({ error: 'Not authenticated' }, 401, corsHeaders);
      const gameId = drawDeclineMatch[0];

      await withForeignKeys(env, () => env.DB.prepare('UPDATE games SET draw_offered_by = NULL WHERE id = ?').bind(gameId).run());
      return json({ success: true }, 200, corsHeaders);
    }

    const resignMatch = match('/api/games/:id/resign');
    if (resignMatch && method === 'POST') {
      const session = await getSession(request, env);
      if (!session) return json({ error: 'Not authenticated' }, 401, corsHeaders);
      const gameId = resignMatch[0];

      const game = await withForeignKeys(env, () => env.DB.prepare('SELECT * FROM games WHERE id = ?').bind(gameId).first());
      if (!game) return json({ error: 'Game not found' }, 404, corsHeaders);
      if (game.status !== 'active') return json({ error: 'Game is not active' }, 400, corsHeaders);
      if (session.id !== game.white_player_id && session.id !== game.black_player_id) return json({ error: 'You are not in this game' }, 403, corsHeaders);

      const winner = session.id === game.white_player_id ? 'black' : 'white';
      await withForeignKeys(env, () => env.DB.prepare('UPDATE games SET status = ?, winner = ?, updated_at = datetime("now") WHERE id = ?').bind('resigned', winner, gameId).run());
      return json({ success: true, winner }, 200, corsHeaders);
    }

    // Comments
    const commentsMatch = match('/api/moves/:id/comments');
    if (commentsMatch && method === 'GET') {
      const session = await getSession(request, env);
      if (!session) return json({ error: 'Not authenticated' }, 401, corsHeaders);
      const moveId = commentsMatch[0];
      const comments = await withForeignKeys(env, () => env.DB.prepare('SELECT c.*, u.username FROM comments c LEFT JOIN users u ON c.user_id = u.id WHERE c.move_id = ? ORDER BY c.created_at').bind(moveId).all());
      return json(comments.results, 200, corsHeaders);
    }

    if (commentsMatch && method === 'POST') {
      const session = await getSession(request, env);
      if (!session) return json({ error: 'Not authenticated' }, 401, corsHeaders);
      const moveId = commentsMatch[0];
      const body = await request.json();
      const { content } = body;
      if (!content) return json({ error: 'Content required' }, 400, corsHeaders);

      const result = await withForeignKeys(env, () => env.DB.prepare('INSERT INTO comments (move_id, user_id, content) VALUES (?, ?, ?)').bind(moveId, session.id, content).run());
      return json({ id: result.meta.last_row_id, content }, 200, corsHeaders);
    }

    // Invitations
    if (path === '/api/invitations' && method === 'POST') {
      const session = await getSession(request, env);
      if (!session || !session.is_admin) return json({ error: 'Admin only' }, 403, corsHeaders);
      const body = await request.json();
      const { email } = body;
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'Valid email required' }, 400, corsHeaders);

      const sanitizedEmail = email.trim().toLowerCase();
      const token = crypto.randomUUID();
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

      await withForeignKeys(env, () => env.DB.prepare('INSERT INTO invitations (email, token, is_admin, expires_at) VALUES (?, ?, ?, ?)').bind(sanitizedEmail, token, 0, expiresAt).run());

      const inviteUrl = url.origin + '/?token=' + token;
      await sendEmail(env, sanitizedEmail, 'Your Chess Invitation', 'You have been invited to play chess! Register at: ' + inviteUrl + '\n\nThis invitation expires in 7 days.');

      return json({ success: true, token }, 200, corsHeaders);
    }

    if (path === '/api/invitations/request' && method === 'POST') {
      const body = await request.json();
      const { email } = body;
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'Valid email required' }, 400, corsHeaders);

      const sanitizedEmail = email.trim().toLowerCase();
      await withForeignKeys(env, () => env.DB.prepare('INSERT INTO invitation_requests (email, status) VALUES (?, ?)').bind(sanitizedEmail, 'pending').run());
      return json({ success: true }, 200, corsHeaders);
    }

    if (path === '/api/invitations/requests' && method === 'GET') {
      const session = await getSession(request, env);
      if (!session || !session.is_admin) return json({ error: 'Admin only' }, 403, corsHeaders);
      const requests = await withForeignKeys(env, () => env.DB.prepare('SELECT * FROM invitation_requests ORDER BY created_at DESC').all());
      return json(requests.results, 200, corsHeaders);
    }

    const approveMatch = match('/api/invitations/requests/:id/approve');
    if (approveMatch && method === 'POST') {
      const session = await getSession(request, env);
      if (!session || !session.is_admin) return json({ error: 'Admin only' }, 403, corsHeaders);
      const requestId = approveMatch[0];

      const request = await withForeignKeys(env, () => env.DB.prepare('SELECT * FROM invitation_requests WHERE id = ?').bind(requestId).first());
      if (!request) return json({ error: 'Request not found' }, 404, corsHeaders);

      const token = crypto.randomUUID();
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      await withForeignKeys(env, () => env.DB.prepare('INSERT INTO invitations (email, token, is_admin, expires_at) VALUES (?, ?, ?, ?)').bind(request.email, token, 0, expiresAt).run());
      await withForeignKeys(env, () => env.DB.prepare('UPDATE invitation_requests SET status = ? WHERE id = ?').bind('approved', requestId).run());

      const inviteUrl = url.origin + '/?token=' + token;
      await sendEmail(env, request.email, 'Your Chess Invitation Approved', 'Your invitation request has been approved! Register at: ' + inviteUrl);

      return json({ success: true, token }, 200, corsHeaders);
    }

    const rejectMatch = match('/api/invitations/requests/:id/reject');
    if (rejectMatch && method === 'POST') {
      const session = await getSession(request, env);
      if (!session || !session.is_admin) return json({ error: 'Admin only' }, 403, corsHeaders);
      const requestId = rejectMatch[0];

      await withForeignKeys(env, () => env.DB.prepare('UPDATE invitation_requests SET status = ? WHERE id = ?').bind('rejected', requestId).run());
      return json({ success: true }, 200, corsHeaders);
    }

    return json({ error: 'Not found' }, 404, corsHeaders);
  } catch (error) {
    console.error('API Error:', error);
    return json({ error: error.message }, 500, corsHeaders);
  }
}