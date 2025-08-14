/* ========= Estado ========= */
let stompClient = null, subscription = null;
let currentRoom = "general";
let currentName = localStorage.getItem("displayName") || "anon";
let avatarColor = localStorage.getItem("avatarColor") || null;
let token = localStorage.getItem("jwt") || null;

/* ========= DOM común ========= */
const statusDot  = document.getElementById("statusDot");
const statusText = document.getElementById("statusText");
const loginLink  = document.getElementById("loginLink");
const logoutBtn  = document.getElementById("logoutBtn");

/* ========= Router (#/ruta) ========= */
const views = {
    login:   document.getElementById("view-login"),
    chat:    document.getElementById("view-chat"),
    profile: document.getElementById("view-profile"),
    settings:document.getElementById("view-settings"),
};
function showView(name){
    Object.values(views).forEach(v => v.classList.add("hidden"));
    views[name]?.classList.remove("hidden");

    const logged = !!localStorage.getItem("displayName");
    if (loginLink)  loginLink.style.display = logged ? "none" : "";
    if (logoutBtn)  logoutBtn.style.display = logged ? "" : "none";

    if(name === "chat"){
        document.getElementById("meName").textContent = currentName;
        document.getElementById("meRole").textContent = "member";
        paintAvatar(document.getElementById("meAvatar"), currentName, avatarColor);
        connect();      // asegura conexión
        refreshRooms(); // carga canales
    }
}
function route(){
    const logged = !!localStorage.getItem("displayName");
    const hash = location.hash || (logged ? "#/chat" : "#/login");
    const target = hash.replace("#/","") || (logged ? "chat" : "login");
    if(!logged && target !== "login"){ showView("login"); return; }
    showView(target);
}
window.addEventListener("hashchange", route);

/* ========= Util ========= */
function setConnected(v){
    statusText.textContent = v ? "Conectado" : "Desconectado";
    statusDot.style.background = v ? "var(--success)" : "#6b7280";
    byId("connectBtn").disabled = v;
    byId("disconnectBtn").disabled = !v;
    byId("sendBtn").disabled = !v;
    byId("message").disabled = !v;
}
function fmtTime(iso){ const d=new Date(iso); return d.toLocaleTimeString([], {hour:"2-digit", minute:"2-digit"}); }
function hashColor(str){ let h=0; for(let i=0;i<str.length;i++){h=(h<<5)-h+str.charCodeAt(i); h|=0;} const hue=Math.abs(h)%360; return `hsl(${hue} 65% 60%)`; }
function paintAvatar(el, name, colorOverride){
    const letter = (name||"A").substring(0,1).toUpperCase();
    el.textContent = letter;
    el.style.background = colorOverride || hashColor(name||"anon");
}
function byId(id){ return document.getElementById(id); }

function authFetch(url, opts = {}) {
    const headers = Object.assign({'Content-Type':'application/json'}, opts.headers || {});
    if (token) headers['Authorization'] = 'Bearer ' + token;
    return fetch(url, {...opts, headers});
}

/* ========= Mensajes ========= */
const messagesEl = document.getElementById("messages");
function createMessageEl(msg){
    const li=document.createElement("li");
    li.className="message"+(msg.type==="JOIN"?" join":msg.type==="LEAVE"?" leave":"");
    const avatar=document.createElement("div"); avatar.className="avatar"; paintAvatar(avatar, msg.sender);
    const bubble=document.createElement("div"); bubble.className="bubble";
    const meta=document.createElement("div"); meta.className="meta";
    const username=document.createElement("span"); username.className="username"; username.style.color = hashColor((msg.sender||"anon")+"role"); username.textContent = msg.sender || "anon";
    const time=document.createElement("span"); time.className="timestamp"; time.textContent = fmtTime(msg.timestamp);
    const text=document.createElement("div"); text.className="text"; text.innerText = msg.content || "";
    meta.appendChild(username); meta.appendChild(time); bubble.appendChild(meta); bubble.appendChild(text);
    li.appendChild(avatar); li.appendChild(bubble);
    return li;
}
function addMessage(m){ messagesEl.appendChild(createMessageEl(m)); messagesEl.scrollTop = messagesEl.scrollHeight; }
function loadHistory(room){
    // Funciona con o sin token (GET públicos en SecurityConfig). Si exiges token, authFetch cubrirá el header.
    authFetch(`/api/messages?room=${encodeURIComponent(room)}&limit=50`)
        .then(r=> r.ok ? r.json() : Promise.reject(r))
        .then(arr=>{ messagesEl.innerHTML=""; arr.forEach(addMessage); })
        .catch(()=>{ /* ignora */ });
}

/* ========= Canales ========= */
const channelList   = document.getElementById("channelList");
const currentRoomEl = document.getElementById("currentRoom");
function renderChannels(list){
    channelList.innerHTML="";
    list.forEach(room=>{
        const li=document.createElement("li");
        li.className="channel"+(room===currentRoom?" active":"");
        li.innerHTML=`<span class="hash">#</span><span>${room}</span>`;
        li.addEventListener("click",()=>switchRoom(room));
        channelList.appendChild(li);
    });
}
async function refreshRooms(){
    try{
        const res = await fetch('/api/rooms'); // GET público por comodidad
        const rooms = await res.json();
        const base = Array.from(new Set(["general","random","soporte", ...rooms]));
        renderChannels(base);
    }catch{ renderChannels(["general","random","soporte"]); }
}
function switchRoom(room){
    if(currentRoom === room) return;
    const prev = currentRoom; currentRoom = room;
    currentRoomEl.textContent = room;
    byId("message").placeholder = `Mensaje en #${room}`;
    [...document.querySelectorAll(".channel")].forEach(el=>{
        el.classList.toggle("active", el.textContent.trim().replace("#","")===room);
    });
    if(stompClient){
        subscribeRoom(room);
        loadHistory(room);
        stompClient.send(`/app/chat.send/${prev}`, {}, JSON.stringify({type:"LEAVE", room: prev, sender: currentName, content:`${currentName} salió`, timestamp:new Date().toISOString()}));
        sendJoin(room);
    }
}

/* ========= Crear canal (POST protegido) ========= */
byId("addChannelBtn").addEventListener("click", async ()=>{
    const name = prompt("Nombre del canal (sin espacios):", "nuevo");
    if(!name) return;
    try{
        const res = await authFetch('/api/channels', { method:'POST', body: JSON.stringify({name}) });
        if(!res.ok){
            const text = await res.text();
            alert("No se pudo crear el canal: " + text);
            return;
        }
        await refreshRooms();
        switchRoom(name.toLowerCase());
    }catch(e){
        alert("Error creando canal. ¿Iniciaste sesión? (se necesita JWT)");
    }
});

/* ========= STOMP ========= */
function subscribeRoom(room){
    if(subscription){ subscription.unsubscribe(); subscription=null; }
    subscription = stompClient.subscribe(`/topic/room/${room}`, frame=>{
        if(!frame.body) return;
        try{ addMessage(JSON.parse(frame.body)); }catch(_){}
    });
}
function sendJoin(room){
    if (!stompClient) return;
    stompClient.send(`/app/chat.join/${room}`, {}, JSON.stringify({
        type:"JOIN", room, sender: currentName,
        content:`${currentName} se unió`, timestamp:new Date().toISOString()
    }));
}
function connect(){
    if(stompClient) return;
    // Enviar el JWT en el CONNECT para que WsJwtChannelInterceptor asigne Principal
    const headers = {};
    if (token) headers['Authorization'] = 'Bearer ' + token;

    const socket = new SockJS('/ws-chat-sock');
    stompClient = Stomp.over(socket);
    stompClient.debug = ()=>{};

    stompClient.connect(headers, ()=>{
        setConnected(true);
        subscribeRoom(currentRoom);
        loadHistory(currentRoom);
        sendJoin(currentRoom);
    }, (err)=>{
        console.error("STOMP connect error:", err);
        setConnected(false);
        stompClient = null;
        alert("No se pudo conectar al chat. ¿Iniciaste sesión?");
    });
}
function disconnect(){
    if(!stompClient) return;
    stompClient.send(`/app/chat.send/${currentRoom}`, {}, JSON.stringify({
        type:"LEAVE", room: currentRoom, sender: currentName,
        content:`${currentName} salió`, timestamp:new Date().toISOString()
    }));
    if(subscription){ subscription.unsubscribe(); subscription=null; }
    stompClient.disconnect(()=>{ setConnected(false); stompClient=null; });
}

/* ========= ENVIAR MENSAJE (FALTABA) ========= */
function sendMessage(){
    if (!stompClient) {
        alert("Primero conecta al chat.");
        return;
    }
    const input = byId("message");
    const text = (input.value || "").trim();
    if (!text) return;

    stompClient.send(`/app/chat.send/${currentRoom}`, {}, JSON.stringify({
        type: "CHAT",
        room: currentRoom,
        sender: currentName,                // el backend usará el Principal si hay JWT
        content: text,
        timestamp: new Date().toISOString()
    }));
    input.value = "";
    input.focus();
}

/* ========= Composer ========= */
byId("sendBtn").addEventListener("click", sendMessage);
byId("message").addEventListener("keydown", e=>{ if(e.key==="Enter") sendMessage(); });
byId("emojiBtn").addEventListener("click", ()=>{
    const emojis = ["😀","😎","🔥","✨","👍","👏","🚀","❤️","😂","🙌","🥳","🧠","💡"];
    const e = emojis[Math.floor(Math.random()*emojis.length)];
    const input = byId("message");
    input.value += (input.value ? " " : "") + e + " ";
    input.focus();
});
byId("fileBtn").addEventListener("click", ()=> byId("hiddenFile").click());
byId("hiddenFile").addEventListener("change", ()=>{
    const f = byId("hiddenFile").files?.[0]; if(!f) return;
    const input = byId("message");
    input.value += (input.value ? " " : "") + `📎 ${f.name}`;
    byId("hiddenFile").value="";
    input.focus();
});

/* ========= Botones conexión ========= */
byId("connectBtn").addEventListener("click", connect);
byId("disconnectBtn").addEventListener("click", disconnect);

/* ========= Login / Logout (con JWT) ========= */
byId("togglePass").addEventListener("click", ()=>{
    const p = byId("loginPass");
    p.type = p.type === "password" ? "text" : "password";
});

byId("loginBtn").addEventListener("click", async ()=>{
    const u = (byId("loginUser").value||"").trim();
    const p = byId("loginPass").value||"";
    if(!u || !p) return alert("Usuario y contraseña requeridos");

    // 1) intenta login
    let ok = false, tok = null;
    try{
        let r = await fetch('/api/auth/login', {
            method:'POST', headers:{'Content-Type':'application/json'},
            body: JSON.stringify({username:u, password:p})
        });
        if(r.ok){ tok = (await r.json()).token; ok = true; }
        else if(r.status === 401){
            // 2) si credenciales no existen, auto-register
            r = await fetch('/api/auth/register', {
                method:'POST', headers:{'Content-Type':'application/json'},
                body: JSON.stringify({username:u, password:p})
            });
            if(r.ok){ tok = (await r.json()).token; ok = true; }
        }
    }catch(_){}

    if(!ok || !tok){ alert("No se pudo iniciar sesión"); return; }

    token = tok;
    localStorage.setItem("jwt", token);

    currentName = u.slice(0,20);
    localStorage.setItem("displayName", currentName);
    if(!avatarColor){ avatarColor = hashColor(currentName); localStorage.setItem("avatarColor", avatarColor); }

    document.getElementById("meName").textContent = currentName;
    paintAvatar(document.getElementById("meAvatar"), currentName, avatarColor);
    location.hash = "#/chat";
});

logoutBtn.addEventListener("click", ()=>{
    localStorage.removeItem("displayName");
    localStorage.removeItem("jwt");
    token = null;
    // opcional: disconnect();
    location.hash = "#/login";
});

/* ========= Perfil / Ajustes ========= */
byId("saveProfileBtn")?.addEventListener("click", ()=>{
    const newName = (byId("profileName").value||"").trim().slice(0,20) || currentName;
    const newColor = byId("profileColor").value || avatarColor;
    currentName = newName; avatarColor = newColor;
    localStorage.setItem("displayName", currentName);
    localStorage.setItem("avatarColor", avatarColor);
    paintAvatar(byId("pAvatar"), currentName, avatarColor);
    alert("Perfil actualizado");
});
function hydrateProfile(){
    byId("profileName").value = currentName;
    byId("profileColor").value = avatarColor || "#6b7280";
    paintAvatar(byId("pAvatar"), currentName, avatarColor);
}
const themeSelect   = document.getElementById("themeSelect");
const compactToggle = document.getElementById("compactToggle");
themeSelect?.addEventListener("change", ()=>{
    document.documentElement.setAttribute("data-theme", themeSelect.value);
    localStorage.setItem("theme", themeSelect.value);
});
compactToggle?.addEventListener("change", ()=>{
    messagesEl.classList.toggle("compact", compactToggle.checked);
    localStorage.setItem("compact", compactToggle.checked ? "1" : "0");
});
(function hydrateSettings(){
    const t = localStorage.getItem("theme") || "dark";
    document.documentElement.setAttribute("data-theme", t);
    if(themeSelect) themeSelect.value = t;
    const c = localStorage.getItem("compact") === "1";
    if(compactToggle) compactToggle.checked = c;
    messagesEl.classList.toggle("compact", c);
})();

/* ========= Inicial ========= */
function initMe(){
    const logged = !!localStorage.getItem("displayName");
    if(logged){
        currentName = localStorage.getItem("displayName");
        avatarColor = localStorage.getItem("avatarColor") || hashColor(currentName);
    }
    const meAv = document.getElementById("meAvatar");
    if(meAv) paintAvatar(meAv, currentName, avatarColor);
}
initMe();
hydrateProfile();
route();
