// Cloudflare Workers - API + Static Assets
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    // API routes
    if (path.startsWith('/api/')) {
      return handleApi(request, env, url);
    }

    // Serve static HTML for all other routes
    return new Response(INDEX_HTML, {
      headers: { 'Content-Type': 'text/html' }
    });
  }
};

const INDEX_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Simple Cloudflare Chess</title>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/chess.js/0.10.3/chess.min.js"></script>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    :root { --wood-light: #DEB887; --wood-medium: #D2691E; --wood-dark: #8B4513; --wood-border: #5D3A1A; --cream: #FFF8DC; }
    body { font-family: Georgia, serif; background: linear-gradient(135deg, #2c1810 0%, #4a2c17 100%); min-height: 100vh; color: var(--cream); }
    .container { max-width: 100%; margin: 0; padding: 15px; }
    header { display: flex; justify-content: space-between; align-items: center; padding: 8px 15px; background: linear-gradient(180deg, rgba(139,69,19,0.8) 0%, rgba(93,58,26,0.9) 100%); border-radius: 10px; margin-bottom: 30px; border: 2px solid var(--wood-border); }
    h1 { font-size: 1.2rem; }
    .menu-dropdown { position: relative; display: inline-block; }
    .menu-btn { background: none; border: none; color: var(--cream); font-size: 1.5rem; cursor: pointer; padding: 5px 10px; }
    .menu-content { display: none; position: absolute; right: 0; background: var(--wood-dark); border: 2px solid var(--wood-border); border-radius: 8px; min-width: 120px; z-index: 100; box-shadow: 0 4px 12px rgba(0,0,0,0.4); }
    .menu-dropdown.open .menu-content { display: block; }
    .menu-content a { display: block; color: var(--cream); padding: 10px 15px; text-decoration: none; }
    .menu-content a:hover { background: rgba(222,184,135,0.2); } color: var(--wood-light); text-shadow: 2px 2px 4px rgba(0,0,0,0.5); }
    nav a { color: var(--cream); text-decoration: none; margin-left: 20px; padding: 8px 16px; border-radius: 5px; transition: background 0.3s; }
    nav a:hover { background: rgba(222,184,135,0.2); }
    .auth-section, .dashboard-section, .game-section, .admin-section, .invite-section { background: rgba(139,69,19,0.6); padding: 30px; border-radius: 10px; border: 2px solid var(--wood-border); margin-bottom: 20px; }
    .hidden { display: none !important; }
    input, select, textarea { width: 100%; padding: 12px; margin: 10px 0; border: 2px solid var(--wood-border); border-radius: 5px; background: var(--cream); color: #2F2F2F; font-family: inherit; }
    button { padding: 12px 24px; background: linear-gradient(180deg, var(--wood-light) 0%, var(--wood-medium) 100%); border: 2px solid var(--wood-border); border-radius: 5px; color: #2F2F2F; font-weight: bold; cursor: pointer; transition: transform 0.2s, box-shadow 0.2s; }
    button:hover { transform: translateY(-2px); box-shadow: 0 4px 8px rgba(0,0,0,0.3); }
    button.secondary { background: linear-gradient(180deg, #888 0%, #666 100%); color: white; }
    button.danger { background: linear-gradient(180deg, #c44 0%, #922 100%); color: white; }
    .chess-container { display: flex; gap: 30px; flex-wrap: wrap; justify-content: center; }
    .board-wrapper { position: relative; display: flex; justify-content: center; }
    #chessboard { display: grid; grid-template-columns: repeat(8, calc(min(12vw, 90px))); grid-template-rows: repeat(8, calc(min(12vw, 90px))); border: 8px solid var(--wood-dark); border-radius: 4px; box-shadow: 0 10px 30px rgba(0,0,0,0.5); box-sizing: border-box; }
    .square { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; font-size: 40px; cursor: pointer; }
    .square.light { background: linear-gradient(135deg, var(--cream) 0%, #f5e6c8 100%); }
    .square.dark { background: linear-gradient(135deg, var(--wood-medium) 0%, var(--wood-dark) 100%); }
    .square.selected { box-shadow: inset 0 0 0 4px #ffd700; }
    .square.valid-move::after { content: ''; position: absolute; width: 20px; height: 20px; background: rgba(0,128,0,0.5); border-radius: 50%; }
    .square.valid-capture { box-shadow: inset 0 0 0 4px rgba(255,0,0,0.5); }
    .piece { text-shadow: 2px 2px 4px rgba(0,0,0,0.3); user-select: none; width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; }
    .piece.white { color: #FFFEF0; text-shadow: 1px 1px 2px rgba(0,0,0,0.5); }
    .piece.black { color: #2F2F2F; }
    .game-info { flex: 1; min-width: 300px; background: rgba(0,0,0,0.3); padding: 20px; border-radius: 10px; border: 2px solid var(--wood-border); }
    .move-history { max-height: 300px; overflow-y: auto; margin: 20px 0; padding: 10px; background: rgba(255,248,220,0.1); border-radius: 5px; }
    .move-item { padding: 8px 12px; margin: 4px 0; border-radius: 4px; cursor: pointer; display: flex; justify-content: space-between; transition: background 0.2s; }
    .move-item:hover { background: rgba(222,184,135,0.2); }
    .move-item.active { background: rgba(222,184,135,0.4); border-left: 3px solid var(--wood-light); }
    .move-number { color: var(--wood-light); font-weight: bold; }
    .controls { display: flex; gap: 10px; flex-wrap: wrap; margin: 20px 0; }
    .comment-section { margin-top: 20px; padding-top: 20px; border-top: 1px solid var(--wood-border); }
    .comments-list { max-height: 150px; overflow-y: auto; margin: 10px 0; }
    .comment { padding: 8px; margin: 5px 0; background: rgba(255,255,255,0.1); border-radius: 4px; font-size: 0.9rem; }
    .game-status { font-size: 1.2rem; margin: 15px 0; padding: 10px; background: rgba(0,0,0,0.3); border-radius: 5px; text-align: center; }
    .game-list { list-style: none; }
    .game-item { padding: 15px; margin: 10px 0; background: rgba(255,255,255,0.1); border-radius: 5px; display: flex; justify-content: space-between; align-items: center; }
    .game-item a { color: var(--wood-light); text-decoration: none; font-weight: bold; }
    .game-item a:hover { text-decoration: underline; }
    table { width: 100%; border-collapse: collapse; margin-top: 20px; }
    th, td { padding: 12px; text-align: left; border-bottom: 1px solid var(--wood-border); }
    th { background: rgba(0,0,0,0.3); color: var(--wood-light); }
    .error { color: #ff6b6b; padding: 10px; background: rgba(255,0,0,0.2); border-radius: 5px; margin: 10px 0; }
    .success { color: #6bff6b; padding: 10px; background: rgba(0,255,0,0.2); border-radius: 5px; margin: 10px 0; }
    .notification { position: fixed; top: 20px; right: 20px; padding: 15px 25px; background: var(--wood-dark); border: 2px solid var(--wood-light); border-radius: 5px; z-index: 1000; animation: slideIn 0.3s ease; }
    @keyframes slideIn { from { transform: translateX(400px); } to { transform: translateX(0); } }
    .promotion-modal { position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.8); display: flex; align-items: center; justify-content: center; z-index: 100; }
    .promotion-options { display: flex; gap: 20px; background: var(--wood-dark); padding: 30px; border-radius: 10px; border: 3px solid var(--wood-light); }
    .promotion-piece { font-size: 50px; cursor: pointer; padding: 10px; border-radius: 5px; transition: background 0.2s; }
    .promotion-piece:hover { background: rgba(222,184,135,0.3); }
    .turn-indicator { display: flex; align-items: center; gap: 10px; font-size: 1.1rem; margin-bottom: 15px; }
    .turn-dot { width: 12px; height: 12px; border-radius: 50%; }
    .turn-dot.white { background: white; border: 2px solid black; }
    .turn-dot.black { background: black; }
    @media (max-width: 768px) {
      .container { padding: 10px; }
      header { flex-direction: column; gap: 10px; padding: 15px; }
      h1 { font-size: 1.5rem; }
      nav { display: flex; flex-wrap: wrap; justify-content: center; gap: 5px; }
      nav a { margin-left: 0; margin: 5px; padding: 6px 12px; font-size: 0.9rem; }
      .auth-section, .dashboard-section, .game-section, .admin-section, .invite-section { padding: 15px; margin-bottom: 15px; }
      .chess-container { flex-direction: column; align-items: center; gap: 15px; }
      .board-wrapper { width: 100%; display: flex; justify-content: center; }
      #chessboard { grid-template-columns: repeat(8, calc((100vw - 56px) / 8)); grid-template-rows: repeat(8, calc((100vw - 56px) / 8)); max-width: calc(100vw - 16px); box-sizing: border-box; }
      .square { width: calc((100vw - 56px) / 8); height: calc((100vw - 56px) / 8); font-size: calc((100vw - 56px) / 12); }
      .piece { height: calc((100vw - 56px) / 8); width: calc((100vw - 56px) / 8); }
      .piece svg { width: calc((100vw - 72px) / 10); height: calc((100vw - 72px) / 10); }
      .game-info { min-width: auto; width: 100%; padding: 15px; }
      .move-history { max-height: 150px; }
      .controls { flex-direction: row; }
      .controls button { flex: 1; min-width: 0; padding: 10px 8px; font-size: 0.9rem; }
      .promotion-options { padding: 15px; gap: 10px; }
      .promotion-piece svg { width: 40px; height: 40px; }
      input, select, textarea { padding: 10px; }
      button { padding: 10px 16px; }
      .game-item { flex-direction: column; align-items: flex-start; gap: 8px; }
      table { font-size: 0.85rem; }
      th, td { padding: 8px; }
    }
    @media (max-width: 480px) {
      header { padding: 10px; }
      h1 { font-size: 1.2rem; }
      nav a { padding: 5px 10px; font-size: 0.8rem; }
      .auth-section, .dashboard-section, .game-section, .admin-section, .invite-section { padding: 10px; }
      .controls button { padding: 8px 6px; font-size: 0.8rem; }
    }
  </style>
</head>
<body>
  <div class="container">
    <header><h1>♟️ Simple Cloudflare Chess</h1><div class="menu-dropdown" id="menu-dropdown"><button class="menu-btn" onclick="toggleMenu()">☰</button><div class="menu-content" id="menu-content"><a href="#" id="nav-home">Home</a><a href="#" id="nav-dashboard" class="hidden">Dashboard</a><a href="#" id="nav-admin" class="hidden">Admin</a><a href="#" id="nav-logout" class="hidden">Logout</a></div></div></header>
    <div id="auth-section" class="auth-section">
      <h2>Welcome to Simple Cloudflare Chess</h2><p style="margin:15px 0">Play chess with email notifications</p>
      <div id="login-form"><h3>Login</h3><input type="email" id="login-email" placeholder="Your email"><button onclick="login()">Login</button></div>
      <div id="register-form" style="margin-top:30px"><h3>Register with Invitation</h3><input type="text" id="invite-token" placeholder="Invitation Token"><input type="email" id="register-email" placeholder="Your email"><button onclick="register()">Register</button></div>
      <p style="margin-top:20px"><a href="#" onclick="showRequestInvite()" style="color:var(--wood-light)">Request an invitation</a></p>
    </div>
    <div id="invite-section" class="invite-section hidden"><h2>Request Invitation</h2><p>Admin will review your request and send you an invitation.</p><input type="email" id="request-email" placeholder="Your email"><button onclick="requestInvite()">Request Invitation</button><button class="secondary" onclick="showAuth()">Back</button></div>
    <div id="dashboard-section" class="dashboard-section hidden"><h2>Your Games</h2><div style="margin:20px 0"><h3>Create New Game</h3><select id="opponent-select"><option value="">Select opponent</option></select><select id="color-select"><option value="random">Random</option><option value="white">Play White</option><option value="black">Play Black</option></select><button onclick="createGame()">Send Challenge</button></div><h3>Active Games</h3><ul id="active-games" class="game-list"></ul><h3>Completed Games</h3><ul id="completed-games" class="game-list"></ul></div>
    <div id="game-section" class="game-section hidden">
      <div class="chess-container">
        <div class="board-wrapper"><div id="chessboard"></div><div id="promotion-modal" class="promotion-modal hidden"><div class="promotion-options"><div class="promotion-piece white" onclick="promote('q')">♕</div><div class="promotion-piece white" onclick="promote('r')">♖</div><div class="promotion-piece white" onclick="promote('b')">♗</div><div class="promotion-piece white" onclick="promote('n')">♘</div></div></div></div>
        <div class="game-info"><h3 id="game-title">Game</h3><div class="turn-indicator"><span class="turn-dot" id="turn-dot"></span><span id="turn-text">White's turn</span></div><div class="game-status" id="game-status"></div><div class="controls"><button onclick="goToStart()">⏮ Start</button><button onclick="goBack()" class="secondary">◀ Prev</button><button onclick="goForward()" class="secondary">Next ▶</button><button onclick="goToEnd()">⏭ End</button></div><div class="controls"><button onclick="offerDraw()" id="draw-btn">Offer Draw</button><button onclick="resignGame()" class="danger" id="resign-btn">Resign</button></div><h4>Move History</h4><div class="move-history" id="move-history"></div><div class="comment-section" id="comment-section"><h4>Comments</h4><div class="comments-list" id="comments-list"></div><textarea id="comment-input" placeholder="Add a comment..." rows="2"></textarea><button onclick="addComment()" id="add-comment-btn">Add Comment</button></div><div style="margin-top:20px"><button class="secondary" onclick="showDashboard()">← Back to Dashboard</button></div></div>
      </div>
    </div>
    <div id="admin-section" class="admin-section hidden"><h2>Admin Panel</h2><div style="margin:20px 0"><h3>Invite New User</h3><input type="email" id="invite-email" placeholder="User email"><button onclick="sendInvite()">Send Invitation</button></div><div style="margin:20px 0"><h3>Add User Manually</h3><input type="email" id="manual-email" placeholder="User email"><button onclick="addUser()">Add User</button></div><h3>All Users</h3><table id="users-table"><thead><tr><th>ID</th><th>Email</th><th>Created</th><th>Actions</th></tr></thead><tbody></tbody></table></div>
  </div>
  <div id="notification" class="notification hidden"></div>
  <script>
let currentUser=null,currentGame=null,game=new Chess(),selectedSquare=null,validMoves=[],moveHistory=[],currentMoveIndex=-1,pendingPromotion=null;
const API_BASE='';const ADMIN_EMAIL='your-admin@example.com';
const urlParams=new URLSearchParams(window.location.search);const inviteToken=urlParams.get('token');
async function init(){const savedUser=localStorage.getItem('chess_user');if(savedUser){currentUser=JSON.parse(savedUser);showDashboard()}if(inviteToken){document.getElementById('invite-token').value=inviteToken;showAuth()}document.getElementById('nav-home').onclick=e=>{e.preventDefault();showAuth()};document.getElementById('nav-dashboard').onclick=e=>{e.preventDefault();showDashboard()};document.getElementById('nav-logout').onclick=e=>{e.preventDefault();logout()};document.getElementById('nav-admin').onclick=e=>{e.preventDefault();showAdmin()}}
function showNotification(message,isError=false){const notif=document.getElementById('notification');notif.textContent=message;notif.style.background=isError?'#c44':'var(--wood-dark)';notif.classList.remove('hidden');setTimeout(()=>notif.classList.add('hidden'),3000)}
function showAuth(){document.getElementById('auth-section').classList.remove('hidden');document.getElementById('invite-section').classList.add('hidden');document.getElementById('dashboard-section').classList.add('hidden');document.getElementById('game-section').classList.add('hidden');document.getElementById('admin-section').classList.add('hidden');document.getElementById('nav-dashboard').classList.add('hidden');document.getElementById('nav-admin').classList.add('hidden');document.getElementById('nav-logout').classList.add('hidden')}
function showDashboard(){if(!currentUser)return;document.getElementById('auth-section').classList.add('hidden');document.getElementById('invite-section').classList.add('hidden');document.getElementById('dashboard-section').classList.remove('hidden');document.getElementById('game-section').classList.add('hidden');document.getElementById('admin-section').classList.add('hidden');document.getElementById('nav-dashboard').classList.add('hidden');document.getElementById('nav-admin').classList.add('hidden');document.getElementById('nav-logout').classList.remove('hidden');if(currentUser.email===ADMIN_EMAIL){document.getElementById('nav-admin').classList.remove('hidden');document.getElementById('nav-dashboard').classList.remove('hidden')}else{document.getElementById('nav-dashboard').classList.remove('hidden')}loadGames();loadUsers()}
function showAdmin(){if(!currentUser||currentUser.email!==ADMIN_EMAIL)return;document.getElementById('auth-section').classList.add('hidden');document.getElementById('dashboard-section').classList.add('hidden');document.getElementById('game-section').classList.add('hidden');document.getElementById('admin-section').classList.remove('hidden');loadUsers()}
function showGame(gameId){currentGame=gameId;document.getElementById('dashboard-section').classList.add('hidden');document.getElementById('game-section').classList.remove('hidden');loadGame(gameId)}
function toggleMenu(){document.getElementById("menu-dropdown").classList.toggle("open")}
function closeMenu(){document.getElementById("menu-dropdown").classList.remove("open")}
function oldToggleMenu(){
  document.getElementById("menu-dropdown").classList.toggle("open")}
async function login(){const email=document.getElementById('login-email').value;if(!email)return showNotification('Please enter your email',true);try{const res=await fetch(API_BASE+'/api/users/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email})});const data=await res.json();if(res.ok){currentUser=data.user;localStorage.setItem('chess_user',JSON.stringify(currentUser));showNotification('Welcome back!');showDashboard()}else{showNotification(data.error||'Login failed',true)}}catch(e){showNotification('Login failed: '+e.message,true)}}
async function register(){const token=document.getElementById('invite-token').value;const email=document.getElementById('register-email').value;if(!token||!email)return showNotification('Please fill all fields',true);try{const res=await fetch(API_BASE+'/api/users/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,email})});const data=await res.json();if(res.ok){currentUser=data.user;localStorage.setItem('chess_user',JSON.stringify(currentUser));showNotification('Registration successful!');showDashboard()}else{showNotification(data.error||'Registration failed',true)}}catch(e){showNotification('Registration failed: '+e.message,true)}}
function showRequestInvite(){document.getElementById('auth-section').classList.add('hidden');document.getElementById('invite-section').classList.remove('hidden')}
async function requestInvite(){const email=document.getElementById('request-email').value;if(!email)return showNotification('Please enter your email',true);try{const res=await fetch(API_BASE+'/api/invitations/request',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email})});if(res.ok){showNotification('Request sent! Admin will review.');showAuth()}else{const data=await res.json();showNotification(data.error||'Request failed',true)}}catch(e){showNotification('Request failed: '+e.message,true)}}
function logout(){currentUser=null;localStorage.removeItem('chess_user');showAuth();showNotification('Logged out')}
async function loadGames(){try{const res=await fetch(API_BASE+'/api/games');const games=await res.json();const active=games.filter(g=>g.status==='active'||g.status==='pending');const completed=games.filter(g=>g.status==='completed'||g.status==='draw'||g.status==='resigned');document.getElementById('active-games').innerHTML=active.map(g=>'<li class="game-item"><span>Game #'+g.id+' - '+(g.white_email||'?')+' vs '+(g.black_email||'?')+'</span><a href="#" onclick="showGame('+g.id+')">Play</a></li>').join('')||'<p>No active games</p>';document.getElementById('completed-games').innerHTML=completed.map(g=>'<li class="game-item"><span>Game #'+g.id+' - '+(g.winner?g.winner+' wins':'Draw')+'</span><a href="#" onclick="showGame('+g.id+')">Review</a></li>').join('')||'<p>No completed games</p>'}catch(e){console.error('Failed to load games:',e)}}
async function loadUsers(){try{const res=await fetch(API_BASE+'/api/users');const users=await res.json();const select=document.getElementById('opponent-select');select.innerHTML='<option value="">Select opponent</option>'+users.filter(u=>u.id!==currentUser?.id).map(u=>'<option value="'+u.id+'">'+u.email+'</option>').join('');if(currentUser?.email===ADMIN_EMAIL){const tbody=document.querySelector('#users-table tbody');tbody.innerHTML=users.map(u=>'<tr><td>'+u.id+'</td><td>'+u.email+'</td><td>'+new Date(u.created_at).toLocaleDateString()+'</td><td><button class="danger" onclick="deleteUser('+u.id+')">Delete</button></td></tr>').join('')}}catch(e){console.error('Failed to load users:',e)}}
async function createGame(){const opponentId=document.getElementById('opponent-select').value;if(!opponentId)return showNotification('Please select an opponent',true);try{const res=await fetch(API_BASE+'/api/games',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({opponent_id:parseInt(opponentId),color:document.getElementById('color-select').value || 'random'})});const data=await res.json();if(res.ok){showNotification('Game created!');showGame(data.game.id)}else{showNotification(data.error||'Failed to create game',true)}}catch(e){showNotification('Failed: '+e.message,true)}}
async function loadGame(gameId){try{const res=await fetch(API_BASE+'/api/games/'+gameId);const data=await res.json();if(!res.ok){showNotification(data.error||'Failed to load game',true);return}game=new Chess();moveHistory=[];currentMoveIndex=-1;document.getElementById('game-title').textContent='Game #'+gameId;if(data.moves){data.moves.forEach(m=>{game.move({from:m.from_square,to:m.to_square,promotion:m.piece.toLowerCase().endsWith('p')?undefined:m.piece.toLowerCase().charAt(1)});moveHistory.push(m)})}currentMoveIndex=moveHistory.length-1;updateBoard();updateGameStatus(data.game);renderMoveHistory();updateComments();const isPlayer=data.game.white_player_id===currentUser?.id||data.game.black_player_id===currentUser?.id;const isActive=data.game.status==='active';document.getElementById('draw-btn').style.display=(isPlayer&&isActive)?'inline-block':'none';document.getElementById('resign-btn').style.display=(isPlayer&&isActive)?'inline-block':'none';document.getElementById('add-comment-btn').style.display=isPlayer?'inline-block':'none'}catch(e){console.error('Failed to load game:',e);showNotification('Failed to load game',true)}}
function updateBoard(){const board=document.getElementById('chessboard');board.innerHTML='';const pieces={p:'<svg viewBox="0 0 45 45"><path stroke="#000" stroke-linecap="round" stroke-width="1.5" d="M22.5 9a4 4 0 0 0-3.22 6.38 6.48 6.48 0 0 0-.87 10.65c-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47a6.46 6.46 0 0 0-.87-10.65A4.01 4.01 0 0 0 22.5 9z"/></svg>',r:'<svg viewBox="0 0 45 45"><g fill-rule="evenodd" stroke="#000" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"><path stroke-linecap="butt" d="M9 39h27v-3H9zm3.5-7 1.5-2.5h17l1.5 2.5zm-.5 4v-4h21v4z"/><path stroke-linecap="butt" stroke-linejoin="miter" d="M14 29.5v-13h17v13z"/><path stroke-linecap="butt" d="M14 16.5 11 14h23l-3 2.5zM11 14V9h4v2h5V9h5v2h5V9h4v5z"/><path fill="none" stroke="#ececec" stroke-linejoin="miter" stroke-width="1" d="M12 35.5h21m-20-4h19m-18-2h17m-17-13h17M11 14h23"/></g></svg>',n:'<svg viewBox="0 0 45 45"><g fill="none" fill-rule="evenodd" stroke="#000" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"><path fill="#000" d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21"/><path fill="#000" d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.04-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-1-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-2 2.5-3c1 0 1 3 1 3"/><path fill="#ececec" stroke="#ececec" d="M9.5 25.5a.5.5 0 1 1-1 0 .5.5 0 1 1 1 0m5.43-9.75a.5 1.5 30 1 1-.86-.5.5 1.5 30 1 1 .86.5"/><path fill="#ececec" stroke="none" d="m24.55 10.4-.45 1.45.5.15c3.15 1 5.65 2.49 7.9 6.75S35.75 29.06 35.25 39l-.05.5h2.25l.05-.5c.5-10.06-.88-16.85-3.25-21.34s-5.79-6.64-9.19-7.16z"/></g></svg>',b:'<svg viewBox="0 0 45 45"><g fill="none" fill-rule="evenodd" stroke="#000" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"><g fill="#000" stroke-linecap="butt"><path d="M9 36c3.4-1 10.1.4 13.5-2 3.4 2.4 10.1 1 13.5 2 0 0 1.6.5 3 2-.7 1-1.6 1-3 .5-3.4-1-10.1.5-13.5-1-3.4 1.5-10.1 0-13.5 1-1.4.5-2.3.5-3-.5 1.4-2 3-2 3-2z"/><path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/><path d="M25 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z"/></g><path stroke="#ececec" stroke-linejoin="miter" d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5"/></g></svg>',q:'<svg viewBox="0 0 45 45"><g fill-rule="evenodd" stroke="#000" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"><g stroke="none"><circle cx="6" cy="12" r="2.75"/><circle cx="14" cy="9" r="2.75"/><circle cx="22.5" cy="8" r="2.75"/><circle cx="31" cy="9" r="2.75"/><circle cx="39" cy="12" r="2.75"/></g><path stroke-linecap="butt" d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5z"/><path stroke-linecap="butt" d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z"/><path fill="none" stroke-linecap="butt" d="M11 38.5a35 35 1 0 0 23 0"/><path fill="none" stroke="#ececec" d="M11 29a35 35 1 0 1 23 0m-21.5 2.5h20m-21 3a35 35 1 0 0 22 0m-23 3a35 35 1 0 0 24 0"/></g></svg>',k:'<svg viewBox="0 0 45 45"><g fill="none" fill-rule="evenodd" stroke="#000" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"><path stroke-linejoin="miter" d="M22.5 11.6V6"/><path fill="#000" stroke-linecap="butt" stroke-linejoin="miter" d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5"/><path fill="#000" d="M11.5 37a22.3 22.3 0 0 0 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10z"/><path stroke-linejoin="miter" d="M20 8h5"/><path stroke="#ececec" d="M32 29.5s8.5-4 6-9.7C34.1 14 25 18 22.5 24.6v2.1-2.1C20 18 9.9 14 7 19.9c-2.5 5.6 4.8 9 4.8 9"/><path stroke="#ececec" d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0"/></g></svg>',P:'<svg viewBox="0 0 45 45"><path fill="#fff" stroke="#000" stroke-linecap="round" stroke-width="1.5" d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z"/></svg>',R:'<svg viewBox="0 0 45 45"><g fill="#fff" fill-rule="evenodd" stroke="#000" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"><path stroke-linecap="butt" d="M9 39h27v-3H9zm3-3v-4h21v4zm-1-22V9h4v2h5V9h5v2h5V9h4v5"/><path d="m34 14-3 3H14l-3-3"/><path stroke-linecap="butt" stroke-linejoin="miter" d="M31 17v12.5H14V17"/><path d="m31 29.5 1.5 2.5h-20l1.5-2.5"/><path fill="none" stroke-linejoin="miter" d="M11 14h23"/></g></svg>',N:'<svg viewBox="0 0 45 45"><g fill="none" fill-rule="evenodd" stroke="#000" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"><path fill="#fff" d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21"/><path fill="#fff" d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3"/><path fill="#000" d="M9.5 25.5a.5.5 0 1 1-1 0 .5.5 0 1 1 1 0m5.433-9.75a.5 1.5 30 1 1-.866-.5.5 1.5 30 1 1 .866.5"/></g></svg>',B:'<svg viewBox="0 0 45 45"><g fill="none" fill-rule="evenodd" stroke="#000" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"><g fill="#fff" stroke-linecap="butt"><path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.35.49-2.32.47-3-.5 1.35-1.94 3-2 3-2z"/><path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/><path d="M25 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z"/></g><path stroke-linejoin="miter" d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5"/></g></svg>',Q:'<svg viewBox="0 0 45 45"><g fill="#fff" fill-rule="evenodd" stroke="#000" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"><path d="M8 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0m16.5-4.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0M41 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M16 8.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0M33 9a2 2 0 1 1-4 0 2 2 0 1 1 4 0"/><path stroke-linecap="butt" d="M9 26c8.5-1.5 21-1.5 27 0l2-12-7 11V11l-5.5 13.5-3-15-3 15-5.5-14V25L7 14z"/><path stroke-linecap="butt" d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z"/><path fill="none" d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0"/></g></svg>',K:'<svg viewBox="0 0 45 45"><g fill="none" fill-rule="evenodd" stroke="#000" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"><path stroke-linejoin="miter" d="M22.5 11.63V6M20 8h5"/><path fill="#fff" stroke-linecap="butt" stroke-linejoin="miter" d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5"/><path fill="#fff" d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10z"/><path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0"/></g></svg>'};const boardState=game.board();for(let row=0;row<8;row++){for(let col=0;col<8;col++){const square=document.createElement('div');const isDark=(row+col)%2===1;square.className='square '+(isDark?'dark':'light');const rank=8-row;const file=String.fromCharCode(97+col);const squareName=file+rank;square.dataset.square=squareName;const piece=boardState[row][col];if(piece){const pieceChar=pieces[piece.color==='w'?piece.type.toUpperCase():piece.type];square.innerHTML='<span class="piece '+(piece.color==='w'?'white':'black')+'">'+pieceChar+'</span>'}if(selectedSquare===squareName){square.classList.add('selected')}const move=validMoves.find(m=>m.to===squareName);if(move){if(piece){square.classList.add('valid-capture')}else{square.classList.add('valid-move')}}square.onclick=()=>onSquareClick(squareName);board.appendChild(square)}}updateTurnIndicator()}
function onSquareClick(square){if(!selectedSquare){const piece=game.get(square);if(piece){selectedSquare=square;validMoves=game.moves({square,verbose:true});updateBoard()}}else{const move=validMoves.find(m=>m.to===square);if(move){if(move.flags.includes('p')){pendingPromotion={from:selectedSquare,to:square};document.getElementById('promotion-modal').classList.remove('hidden')}else{makeMove(selectedSquare,square)}}else{const piece=game.get(square);if(piece){selectedSquare=square;validMoves=game.moves({square,verbose:true})}else{selectedSquare=null;validMoves=[]}updateBoard()}}}
function promote(piece){if(pendingPromotion){makeMove(pendingPromotion.from,pendingPromotion.to,piece);document.getElementById('promotion-modal').classList.add('hidden');pendingPromotion=null}}
async function makeMove(from,to,promotion='q'){try{const move=game.move({from,to,promotion});const res=await fetch(API_BASE+'/api/games/'+currentGame+'/move',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({from_square:from,to_square:to,piece:move.piece+(promotion?promotion:''),captured_piece:move.captured})});const data=await res.json();if(res.ok){selectedSquare=null;validMoves=[];moveHistory.push(data.move);currentMoveIndex=moveHistory.length-1;updateBoard();renderMoveHistory();if(data.game_over){updateGameStatus(data.game);showNotification(data.message||'Game over!')}}else{game.undo();showNotification(data.error||'Invalid move',true);updateBoard()}}catch(e){game.undo();showNotification('Move failed: '+e.message,true);updateBoard()}}
function updateTurnIndicator(){const dot=document.getElementById('turn-dot');const text=document.getElementById('turn-text');if(game.turn()==='w'){dot.className='turn-dot white';text.textContent="White's turn"}else{dot.className='turn-dot black';text.textContent="Black's turn"}}
function updateGameStatus(gameData){const status=document.getElementById('game-status');let text='';if(gameData.status==='completed'){text='🏆 '+gameData.winner+' wins!'}else if(gameData.status==='draw'){text='🤝 Draw!'}else if(gameData.status==='resigned'){text='🏳️ '+gameData.winner+' wins by resignation!'}else if(game.in_checkmate()){text='♔ Checkmate! '+(game.turn()==='w'?'Black':'White')+' wins!'}else if(game.in_check()){text='⚠️ Check!'}else if(game.in_stalemate()){text='🤝 Stalemate - Draw!'}else if(game.in_draw()){text='🤝 Draw!'}status.textContent=text}
function renderMoveHistory(){const container=document.getElementById('move-history');let html='<table style="width:100%">';for(let i=0;i<moveHistory.length;i+=2){const moveNum=Math.floor(i/2)+1;const whiteMove=moveHistory[i]?moveHistory[i].from_square+'-'+moveHistory[i].to_square:'';const blackMove=moveHistory[i+1]?moveHistory[i+1].from_square+'-'+moveHistory[i+1].to_square:'';html+='<tr><td class="move-number">'+moveNum+'.</td><td class="move-item '+(i===currentMoveIndex||(i+1===currentMoveIndex&&currentMoveIndex>=0)?'active':'')+'" onclick="goToMove('+i+')">'+whiteMove+'</td><td class="move-item '+(i+1===currentMoveIndex?'active':'')+'" onclick="goToMove('+(i+1)+')">'+blackMove+'</td></tr>'}html+='</table>';container.innerHTML=html}
async function goToMove(index){if(index===currentMoveIndex)return;currentMoveIndex=index;renderMoveHistory();updateComments()}
function goToStart(){currentMoveIndex=-1;game.reset();moveHistory.forEach(m=>game.move({from:m.from_square,to:m.to_square}));updateBoard();renderMoveHistory();updateComments()}
function goBack(){if(currentMoveIndex>=0){game.undo();currentMoveIndex--;updateBoard();renderMoveHistory();updateComments()}}
function goForward(){if(currentMoveIndex<moveHistory.length-1){currentMoveIndex++;const m=moveHistory[currentMoveIndex];game.move({from:m.from_square,to:m.to_square});updateBoard();renderMoveHistory();updateComments()}}
function goToEnd(){currentMoveIndex=moveHistory.length-1;game.reset();moveHistory.forEach(m=>game.move({from:m.from_square,to:m.to_square}));updateBoard();renderMoveHistory();updateComments()}
async function updateComments(){if(currentMoveIndex<0||!moveHistory[currentMoveIndex]){document.getElementById('comments-list').innerHTML='';return}const move=moveHistory[currentMoveIndex];try{const res=await fetch(API_BASE+'/api/moves/'+move.id+'/comments');const comments=await res.json();document.getElementById('comments-list').innerHTML=comments.map(c=>'<div class="comment">'+c.content+'</div>').join('')}catch(e){console.error('Failed to load comments:',e)}}
async function addComment(){const content=document.getElementById('comment-input').value;if(!content||currentMoveIndex<0)return;const move=moveHistory[currentMoveIndex];try{const res=await fetch(API_BASE+'/api/moves/'+move.id+'/comments',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({content})});if(res.ok){document.getElementById('comment-input').value='';updateComments()}}catch(e){showNotification('Failed to add comment',true)}}
async function offerDraw(){if(!confirm('Offer a draw to your opponent?'))return;try{const res=await fetch(API_BASE+'/api/games/'+currentGame+'/draw',{method:'POST'});const data=await res.json();if(res.ok){showNotification('Draw offered!');loadGame(currentGame)}else{showNotification(data.error||'Failed',true)}}catch(e){showNotification('Failed: '+e.message,true)}}
async function resignGame(){if(!confirm('Are you sure you want to resign?'))return;try{const res=await fetch(API_BASE+'/api/games/'+currentGame+'/resign',{method:'POST'});if(res.ok){showNotification('You resigned');loadGame(currentGame)}else{const data=await res.json();showNotification(data.error||'Failed',true)}}catch(e){showNotification('Failed: '+e.message,true)}}
async function sendInvite(){const email=document.getElementById('invite-email').value;if(!email)return showNotification('Please enter an email',true);try{const res=await fetch(API_BASE+'/api/invitations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email})});const data=await res.json();if(res.ok){showNotification('Invitation sent!');document.getElementById('invite-email').value=''}else{showNotification(data.error||'Failed',true)}}catch(e){showNotification('Failed: '+e.message,true)}}
async function addUser(){const email=document.getElementById('manual-email').value;if(!email)return showNotification('Please enter an email',true);try{const res=await fetch(API_BASE+'/api/users',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email})});const data=await res.json();if(res.ok){showNotification('User added!');document.getElementById('manual-email').value='';loadUsers()}else{showNotification(data.error||'Failed',true)}}catch(e){showNotification('Failed: '+e.message,true)}}
async function deleteUser(userId){if(!confirm('Are you sure you want to delete this user?'))return;try{const res=await fetch(API_BASE+'/api/users/'+userId,{method:'DELETE'});if(res.ok){showNotification('User deleted');loadUsers()}else{const data=await res.json();showNotification(data.error||'Failed',true)}}catch(e){showNotification('Failed: '+e.message,true)}}
init();
  </script>
</body>
</html>`;

// API Handler
async function handleApi(request, env, url) {
  const path = url.pathname;
  const method = request.method;

  const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', ...headers }
  });

  const getSession = async () => {
    const cookie = request.headers.get('Cookie') || '';
    const match = cookie.match(/session=([^;]+)/);
    if (match) { try { return JSON.parse(decodeURIComponent(match[1])); } catch {} }
    return null;
  };

  if (method === 'OPTIONS') {
    return new Response(null, { headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' } });
  }

  try {
    // POST /api/users/register
    if (path === '/api/users/register' && method === 'POST') {
      const { token, email } = await request.json();
      if (!token || !email) return json({ error: 'Token and email required' }, 400);
      const invite = await env.DB.prepare('SELECT * FROM invitations WHERE token = ? AND used_at IS NULL').bind(token).first();
      if (!invite) return json({ error: 'Invalid or used invitation token' }, 400);
      const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
      if (existing) return json({ error: 'Email already registered' }, 400);
      const result = await env.DB.prepare('INSERT INTO users (email) VALUES (?)').bind(email).run();
      await env.DB.prepare('UPDATE invitations SET used_at = CURRENT_TIMESTAMP WHERE id = ?').bind(invite.id).run();
      const user = { id: result.lastInsertRowid, email };
      return json({ user }, 200, { 'Set-Cookie': `session=${encodeURIComponent(JSON.stringify(user))}; Path=/; HttpOnly` });
    }

    // POST /api/users/login
    if (path === '/api/users/login' && method === 'POST') {
      const { email } = await request.json();
      if (!email) return json({ error: 'Email required' }, 400);
      const user = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(email).first();
      if (!user) return json({ error: 'User not found' }, 404);
      return json({ user }, 200, { 'Set-Cookie': `session=${encodeURIComponent(JSON.stringify(user))}; Path=/; HttpOnly` });
    }

    // GET /api/users
    if (path === '/api/users' && method === 'GET') {
      const session = await getSession();
      if (!session) return json({ error: 'Not authenticated' }, 401);
      if (session.email === env.ADMIN_EMAIL) {
        // Admin sees all user details
        const users = await env.DB.prepare('SELECT id, email, created_at FROM users ORDER BY created_at DESC').all();
        return json(users.results);
      } else {
        // Regular users see opponent list (exclude themselves)
        const users = await env.DB.prepare('SELECT id, email FROM users WHERE id != ? ORDER BY email').bind(session.id).all();
        return json(users.results);
      }
    }

    // POST /api/users (admin)
    if (path === '/api/users' && method === 'POST') {
      const session = await getSession();
      if (!session || session.email !== env.ADMIN_EMAIL) return json({ error: 'Admin only' }, 403);
      const { email } = await request.json();
      const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
      if (existing) return json({ error: 'Email already exists' }, 400);
      const result = await env.DB.prepare('INSERT INTO users (email) VALUES (?)').bind(email).run();
      return json({ id: result.lastInsertRowid, email });
    }

    // DELETE /api/users/:id
    if (path.match(/^\/api\/users\/\d+$/) && method === 'DELETE') {
      const session = await getSession();
      if (!session || session.email !== env.ADMIN_EMAIL) return json({ error: 'Admin only' }, 403);
      const userId = path.split('/').pop();
      await env.DB.prepare('DELETE FROM users WHERE id = ?').bind(userId).run();
      return json({ success: true });
    }

    // GET /api/games
    if (path === '/api/games' && method === 'GET') {
      const session = await getSession();
      if (!session) return json({ error: 'Not authenticated' }, 401);
      const games = await env.DB.prepare(`SELECT g.*, w.email as white_email, b.email as black_email FROM games g LEFT JOIN users w ON g.white_player_id = w.id LEFT JOIN users b ON g.black_player_id = b.id WHERE g.white_player_id = ? OR g.black_player_id = ? ORDER BY g.updated_at DESC`).bind(session.id, session.id).all();
      return json(games.results);
    }

    // POST /api/games (create challenge)
    if (path === '/api/games' && method === 'POST') {
      const session = await getSession();
      if (!session) return json({ error: 'Not authenticated' }, 401);
      const { opponent_id, color } = await request.json();
      let white_id = Number(session.id), black_id = Number(opponent_id);
      if (color === 'black') { white_id = Number(opponent_id); black_id = Number(session.id); }
      // Create game with pending status (waiting for opponent to accept)
      const result = await env.DB.prepare('INSERT INTO games (white_player_id, black_player_id, status) VALUES (?, ?, ?)').bind(Number(white_id), Number(black_id), 'pending').run();
      const game = await env.DB.prepare('SELECT * FROM games WHERE id = ?').bind(Number(result.lastInsertRowid)).first();
      // Get opponent email and send notification
      const opponent = await env.DB.prepare('SELECT email FROM users WHERE id = ?').bind(Number(opponent_id)).first();
      const challenger = await env.DB.prepare('SELECT email FROM users WHERE id = ?').bind(Number(session.id)).first();
      if (opponent && challenger) {
        const gameUrl = url.origin + '/game/' + game.id;
        const acceptUrl = url.origin + '/api/challenges/' + game.id + '/accept';
        const rejectUrl = url.origin + '/api/challenges/' + game.id + '/reject';
        const yourColor = color === 'black' ? 'white' : color === 'white' ? 'black' : 'random';
        await sendEmail(env, opponent.email, 'Chess Challenge from ' + challenger.email, 
          challenger.email + ' has challenged you to a game of chess!\n\n' +
          'You will play as ' + yourColor + '.\n\n' +
          'Click to accept: ' + acceptUrl + '\n' +
          'Click to reject: ' + rejectUrl + '\n\n' +
          'Or view the game: ' + gameUrl);
      }
      return json({ game: { ...game, white_email: challenger?.email, black_email: opponent?.email }, message: 'Challenge sent! Waiting for opponent to accept.' });
    }

    // POST /api/challenges/:id/accept
    if (path.match(/^\/api\/challenges\/\d+\/accept$/) && method === 'POST') {
      const session = await getSession();
      if (!session) return json({ error: 'Not authenticated' }, 401);
      const gameId = Number(path.split('/')[2]);
      const game = await env.DB.prepare('SELECT g.*, w.email as white_email, b.email as black_email FROM games g LEFT JOIN users w ON g.white_player_id = w.id LEFT JOIN users b ON g.black_player_id = b.id WHERE g.id = ?').bind(gameId).first();
      if (!game) return json({ error: 'Game not found' }, 404);
      if (game.status !== 'pending') return json({ error: 'Game is not pending' }, 400);
      // Verify the user is the opponent (not the challenger)
      if (Number(session.id) !== Number(game.white_player_id) && Number(session.id) !== Number(game.black_player_id)) {
        return json({ error: 'You are not a player in this game' }, 403);
      }
      // Update game status to active
      await env.DB.prepare('UPDATE games SET status = ? WHERE id = ?').bind('active', gameId).run();
      // Notify the challenger
      const challengerId = Number(session.id) === Number(game.white_player_id) ? game.black_player_id : game.white_player_id;
      const challenger = await env.DB.prepare('SELECT email FROM users WHERE id = ?').bind(challengerId).first();
      if (challenger) {
        const gameUrl = url.origin + '/game/' + gameId;
        await sendEmail(env, challenger.email, 'Challenge Accepted!', 'Your chess challenge has been accepted!\n\nClick to play: ' + gameUrl);
      }
      return json({ success: true, message: 'Challenge accepted! Game is now active.' });
    }

    // POST /api/challenges/:id/reject
    if (path.match(/^\/api\/challenges\/\d+\/reject$/) && method === 'POST') {
      const session = await getSession();
      if (!session) return json({ error: 'Not authenticated' }, 401);
      const gameId = Number(path.split('/')[2]);
      const game = await env.DB.prepare('SELECT g.*, w.email as white_email, b.email as black_email FROM games g LEFT JOIN users w ON g.white_player_id = w.id LEFT JOIN users b ON g.black_player_id = b.id WHERE g.id = ?').bind(gameId).first();
      if (!game) return json({ error: 'Game not found' }, 404);
      if (game.status !== 'pending') return json({ error: 'Game is not pending' }, 400);
      // Verify the user is the opponent (not the challenger)
      if (Number(session.id) !== Number(game.white_player_id) && Number(session.id) !== Number(game.black_player_id)) {
        return json({ error: 'You are not a player in this game' }, 403);
      }
      // Delete the game
      await env.DB.prepare('DELETE FROM games WHERE id = ?').bind(gameId).run();
      // Notify the challenger
      const challengerId = Number(session.id) === Number(game.white_player_id) ? game.black_player_id : game.white_player_id;
      const challenger = await env.DB.prepare('SELECT email FROM users WHERE id = ?').bind(challengerId).first();
      if (challenger) {
        await sendEmail(env, challenger.email, 'Challenge Rejected', 'Your chess challenge has been rejected.');
      }
      return json({ success: true, message: 'Challenge rejected.' });
    }

    // GET /api/games/:id
    if (path.match(/^\/api\/games\/\d+$/) && method === 'GET') {
      const session = await getSession();
      if (!session) return json({ error: 'Not authenticated' }, 401);
      const gameId = Number(path.split('/').pop());
      const game = await env.DB.prepare(`SELECT g.*, w.email as white_email, b.email as black_email FROM games g LEFT JOIN users w ON g.white_player_id = w.id LEFT JOIN users b ON g.black_player_id = b.id WHERE g.id = ?`).bind(Number(gameId)).first();
      if (!game) return json({ error: 'Game not found' }, 404);
      const moves = await env.DB.prepare('SELECT * FROM moves WHERE game_id = ? ORDER BY move_number').bind(Number(gameId)).all();
      return json({ game, moves: moves.results });
    }

    // POST /api/games/:id/move
    if (path.match(/^\/api\/games\/\d+\/move$/) && method === 'POST') {
      const session = await getSession();
      if (!session) return json({ error: 'Not authenticated' }, 401);
      const gameId = Number(path.split('/')[2]);
      const game = await env.DB.prepare('SELECT * FROM games WHERE id = ?').bind(Number(gameId)).first();
      if (!game || game.status !== 'active') return json({ error: 'Game not found or not active' }, 400);
      const isWhite = session.id === game.white_player_id;
      const turn = (game.move_count || 0) % 2 === 0;
      const isTurn = (isWhite && turn) || (!isWhite && !turn);
      if (!isTurn) return json({ error: 'Not your turn' }, 400);
      const { from_square, to_square, piece, captured_piece } = await request.json();
      const moveCount = await env.DB.prepare('SELECT COUNT(*) as count FROM moves WHERE game_id = ?').bind(Number(gameId)).first();
      const moveNumber = (moveCount?.count || 0) + 1;
      const result = await env.DB.prepare('INSERT INTO moves (game_id, move_number, from_square, to_square, piece, captured_piece) VALUES (?, ?, ?, ?, ?, ?)').bind(gameId, moveNumber, from_square, to_square, piece, captured_piece).run();
      const move = await env.DB.prepare('SELECT * FROM moves WHERE id = ?').bind(Number(result.lastInsertRowid)).first();
      await env.DB.prepare('UPDATE games SET updated_at = CURRENT_TIMESTAMP, move_count = ? WHERE id = ?').bind(moveNumber, gameId).run();
      const opponentId = isWhite ? game.black_player_id : game.white_player_id;
      const opponent = await env.DB.prepare('SELECT email FROM users WHERE id = ?').bind(opponentId).first();
      if (opponent) { const gameUrl = url.origin + '/game/' + gameId; await sendEmail(env, opponent.email, 'New move in Game #' + gameId, 'Your opponent has made a move in Game #' + gameId + '.\n\nClick to play: ' + gameUrl); }
      return json({ move, game_over: false, message: '' });
    }

    // POST /api/games/:id/draw
    if (path.match(/^\/api\/games\/\d+\/draw$/) && method === 'POST') {
      const session = await getSession();
      if (!session) return json({ error: 'Not authenticated' }, 401);
      const gameId = Number(path.split('/')[2]);
      await env.DB.prepare('UPDATE games SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').bind('draw', gameId).run();
      return json({ success: true });
    }

    // POST /api/games/:id/resign
    if (path.match(/^\/api\/games\/\d+\/resign$/) && method === 'POST') {
      const session = await getSession();
      if (!session) return json({ error: 'Not authenticated' }, 401);
      const gameId = Number(path.split('/')[2]);
      const game = await env.DB.prepare('SELECT * FROM games WHERE id = ?').bind(Number(gameId)).first();
      const winner = session.id === game.white_player_id ? 'black' : 'white';
      await env.DB.prepare('UPDATE games SET status = ?, winner = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').bind('resigned', winner, gameId).run();
      return json({ success: true });
    }

    // GET /api/moves/:moveId/comments
    if (path.match(/^\/api\/moves\/\d+\/comments$/) && method === 'GET') {
      const moveId = path.split('/')[2];
      const comments = await env.DB.prepare('SELECT * FROM comments WHERE move_id = ? ORDER BY created_at').bind(moveId).all();
      return json(comments.results);
    }

    // POST /api/moves/:moveId/comments
    if (path.match(/^\/api\/moves\/\d+\/comments$/) && method === 'POST') {
      const session = await getSession();
      if (!session) return json({ error: 'Not authenticated' }, 401);
      const moveId = path.split('/')[2];
      const { content } = await request.json();
      const result = await env.DB.prepare('INSERT INTO comments (move_id, content) VALUES (?, ?)').bind(moveId, content).run();
      const comment = await env.DB.prepare('SELECT * FROM comments WHERE id = ?').bind(Number(result.lastInsertRowid)).first();
      return json(comment);
    }

    // POST /api/invitations (admin)
    if (path === '/api/invitations' && method === 'POST') {
      const session = await getSession();
      if (!session || session.email !== env.ADMIN_EMAIL) return json({ error: 'Admin only' }, 403);
      const { email } = await request.json();
      const token = crypto.randomUUID();
      await env.DB.prepare('INSERT INTO invitations (email, token) VALUES (?, ?)').bind(email, token).run();
      const inviteUrl = url.origin + '/?token=' + token;
      await sendEmail(env, email, 'You are invited to play chess', 'You have been invited to play chess!\n\nClick to register: ' + inviteUrl);
      await sendEmail(env, env.ADMIN_EMAIL, 'New user invitation sent', 'Invitation sent to ' + email + '.\n\nToken: ' + token);
      return json({ success: true, token });
    }

    // POST /api/invitations/request
    if (path === '/api/invitations/request' && method === 'POST') {
      const { email } = await request.json();
      await sendEmail(env, env.ADMIN_EMAIL, 'New invitation request', 'User ' + email + ' is requesting an invitation.');
      return json({ success: true });
    }

    return json({ error: 'Not found' }, 404);
  } catch (error) {
    console.error('API Error:', error);
    return json({ error: error.message }, 500);
  }
}

async function sendEmail(env, to, subject, text) {
  try {
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + env.RESEND_API_KEY },
      body: JSON.stringify({ from: env.FROM_EMAIL || 'WebChess <alerts@your-domain.com>', to, subject, text })
    });
  } catch (e) { console.error('Email failed:', e); }
}
