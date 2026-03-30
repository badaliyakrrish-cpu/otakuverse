// FIREBASE & CONFIG
const firebaseConfig = { apiKey: "AIzaSyBQN8Ja_8BpuvpOWhxI1NvXhp88eZ8ZrcA", authDomain: "first-webpage-65087.firebaseapp.com", databaseURL: "https://first-webpage-65087-default-rtdb.firebaseio.com/", projectId: "first-webpage-65087" };
firebase.initializeApp(firebaseConfig);

let page = 1, currentType = "anime", dataStore = [], isLoading = false;

// CURSOR GLOW
window.addEventListener('mousemove', e => {
    const glow = document.getElementById('cursor-glow');
    if(glow) { glow.style.left = e.clientX + 'px'; glow.style.top = e.clientY + 'px'; }
});

// DATA LOADING (Original logic + Genre)
async function loadData(genreId = "") {
    if (isLoading) return;
    isLoading = true;
    let url = (currentType === "anime") ? `https://api.jikan.moe/v4/top/anime?sfw=true&page=${page}&filter=bypopularity` : `https://api.rawg.io/api/games?key=4588e9330a574c69bce49646237a0649&page=${page}&page_size=24&ordering=-added&dates=2015-01-01,2026-12-31`;
    if(genreId && genreId !== "all") url = `https://api.jikan.moe/v4/anime?genres=${genreId}&order_by=score&sort=desc&page=${page}`;

    try {
        const res = await fetch(url);
        const json = await res.json();
        let items = (currentType === "anime") ? json.data : json.results;
        if(currentType === "anime") items = items.filter(i => !i.title.match(/[\u4e00-\u9fa5]/));
        if (items) { dataStore = (page === 1) ? items : [...dataStore, ...items]; renderItems(items); }
    } catch (err) { console.error(err); }
    isLoading = false;
}

function renderItems(items) {
    const content = document.getElementById("content");
    if(page === 1) content.innerHTML = "";

    if (page === 1 && items.length > 0) {
        const top = items[0];
        const title = top.title || top.name;
        const img = top.images?.jpg?.large_image_url || top.background_image;
        
        // --- HERO BANNER WITH FAVORITE BUTTON ---
        content.innerHTML += `
            <div class="hero-banner">
                <img src="${img}" class="hero-img" onclick="openDetails('${title.replace(/'/g, "\\'")}')">
                <div class="hero-info">
                    <h2>${title}</h2>
                    <button class="heart-btn-banner" onclick="likeItem('${title.replace(/'/g, "\\'")}', '${img}')">
                        ❤️ ADD TO VAULT
                    </button>
                </div>
            </div>`;
        items = items.slice(1);
    }

    // --- GRID CARDS WITH FAVORITE ICON ---
    let html = "";
    items.forEach(i => {
        const title = i.title || i.name;
        const img = i.images?.jpg?.large_image_url || i.background_image;
        html += `
            <div class="card">
                <div class="card-like" onclick="likeItem('${title.replace(/'/g, "\\'")}', '${img}')">❤️</div>
                <img src="${img}" onclick="openDetails('${title.replace(/'/g, "\\'")}')">
                <div class="card-title">${title}</div>
            </div>`;
    });
    content.insertAdjacentHTML("beforeend", html);
}

// HELPERS
function toggleSidebar() { document.getElementById("main-sidebar").classList.toggle("open"); }
function setType(t) { currentType = t; page = 1; dataStore = []; document.getElementById("content").innerHTML = ""; loadData(); }
function filterByGenre() { const g = document.getElementById("genre-filter").value; page = 1; loadData(g); }
function openDetails(t) { localStorage.setItem("selected", t); localStorage.setItem("type", currentType); window.location.href = "details.html"; }
function searchData() { const q = document.getElementById("search").value.toLowerCase(); const filtered = dataStore.filter(i => (i.title || i.name).toLowerCase().includes(q)); document.getElementById("content").innerHTML = ""; renderItems(filtered); }

window.addEventListener("scroll", () => { if ((window.innerHeight + window.scrollY) >= document.body.offsetHeight - 800 && !isLoading) { page++; loadData(); } });


// 1. DUAL-FAVORITES LISTENER
function loadFavorites(user) {
    firebase.database().ref(`users/${user.uid}/favorites`).on('value', snapshot => {
        const animeList = document.getElementById("fav-anime-list");
        const gameList = document.getElementById("fav-game-list");
        if(!animeList || !gameList) return;

        animeList.innerHTML = ""; gameList.innerHTML = "";

        snapshot.forEach(child => {
            const data = child.val();
            const cardHTML = `
                <div class="vault-card">
                    <img src="${data.img}" onclick="openDetails('${data.title.replace(/'/g, "\\'")}')">
                    <span onclick="openDetails('${data.title.replace(/'/g, "\\'")}')">${data.title}</span>
                    <button onclick="likeItem('${data.title.replace(/'/g, "\\'")}', '${data.img}')" style="background:none;border:none;color:red;cursor:pointer;">🗑️</button>
                </div>`;
            
            if (data.type === "anime") animeList.innerHTML += cardHTML;
            else gameList.innerHTML += cardHTML;
        });
    });
}

// 2. USERNAME SETTING SYSTEM
async function changeUsername() {
    const user = firebase.auth().currentUser;
    const newName = prompt("Enter your new Multiverse Alias:");
    if (newName && newName.length > 2) {
        await firebase.database().ref(`users/${user.uid}/profile`).update({ username: newName });
        document.getElementById("sidebar-username").innerText = newName.toUpperCase();
    }
}

// 3. PROFILE INITIALIZATION
firebase.auth().onAuthStateChanged(user => {
    if (user) {
        // Load custom username if exists, else use email
        firebase.database().ref(`users/${user.uid}/profile/username`).once('value', snap => {
            const display = snap.exists() ? snap.val() : user.email.split('@')[0];
            document.getElementById("sidebar-username").innerText = display.toUpperCase();
        });
        loadFavorites(user);
    } else {
        window.location.href = "login.html";
    }
});

// 4. UPDATED LIKE FUNCTION (To save the 'type')
async function likeItem(title, img) {
    const user = firebase.auth().currentUser;
    if (!user) return alert("Sign in to save favorites!");

    const cleanTitle = title.replace(/[.#$[\]]/g, "");
    const favRef = firebase.database().ref(`users/${user.uid}/favorites/${cleanTitle}`);
    
    const snapshot = await favRef.once('value');
    if (snapshot.exists()) {
        await favRef.remove();
    } else {
        // CRITICAL: We now save the currentType so the sidebar knows where to put it
        await favRef.set({ title, img, type: currentType });
    }
}
// 1. DUAL-FAVORITES LISTENER
function loadFavorites(user) {
    firebase.database().ref(`users/${user.uid}/favorites`).on('value', snapshot => {
        const animeList = document.getElementById("fav-anime-list");
        const gameList = document.getElementById("fav-game-list");
        if(!animeList || !gameList) return;

        animeList.innerHTML = ""; 
        gameList.innerHTML = "";

        snapshot.forEach(child => {
            const data = child.val();
            const itemHTML = `
                <div class="fav-mini-card" onclick="openDetails('${data.title.replace(/'/g, "\\'")}')">
                    <img src="${data.img}">
                    <span>${data.title}</span>
                </div>`;
            
            // Separate based on type saved during the 'like' process
            if (data.type === "anime") animeList.innerHTML += itemHTML;
            else gameList.innerHTML += itemHTML;
        });

        if (animeList.innerHTML === "") animeList.innerHTML = "<p style='font-size:10px;color:#444;'>No Anime Saved</p>";
        if (gameList.innerHTML === "") gameList.innerHTML = "<p style='font-size:10px;color:#444;'>No Games Saved</p>";
    });
}

// 2. USERNAME SETTING SYSTEM
async function changeUsername() {
    const user = firebase.auth().currentUser;
    const newName = prompt("Enter your new Multiverse Alias:");
    if (newName && newName.length > 2) {
        await firebase.database().ref(`users/${user.uid}/profile`).update({ username: newName });
        document.getElementById("sidebar-username").innerText = newName.toUpperCase();
    }
}

// 3. PROFILE INITIALIZATION
firebase.auth().onAuthStateChanged(user => {
    if (user) {
        // Load custom username if exists, else use email
        firebase.database().ref(`users/${user.uid}/profile/username`).once('value', snap => {
            const display = snap.exists() ? snap.val() : user.email.split('@')[0];
            document.getElementById("sidebar-username").innerText = display.toUpperCase();
        });
        loadFavorites(user);
    } else {
        window.location.href = "login.html";
    }
});

// 4. UPDATED LIKE FUNCTION (To save the 'type')
async function likeItem(title, img) {
    const user = firebase.auth().currentUser;
    if (!user) return alert("Sign in to save favorites!");

    const cleanTitle = title.replace(/[.#$[\]]/g, "");
    const favRef = firebase.database().ref(`users/${user.uid}/favorites/${cleanTitle}`);
    
    const snapshot = await favRef.once('value');
    if (snapshot.exists()) {
        await favRef.remove();
    } else {
        // CRITICAL: We now save the currentType so the sidebar knows where to put it
        await favRef.set({ title, img, type: currentType });
    }
}
// 1. NOTIFICATION SYSTEM
function showToast(message) {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerText = message;
    container.appendChild(toast);
    
    // Auto remove after 3 seconds
    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 500);
    }, 3000);
}

// 2. UPDATED LIKE SYSTEM WITH POPUP
async function likeItem(title, img) {
    const user = firebase.auth().currentUser;
    if (!user) return showToast("⚠️ PLEASE LOGIN FIRST");

    const cleanTitle = title.replace(/[.#$[\]]/g, "");
    const favRef = firebase.database().ref(`users/${user.uid}/favorites/${cleanTitle}`);
    
    const snapshot = await favRef.once('value');
    if (snapshot.exists()) {
        await favRef.remove();
        showToast(`❌ REMOVED: ${title.toUpperCase()}`);
    } else {
        await favRef.set({ title, img, type: currentType });
        showToast(`❤️ ADDED TO ${currentType.toUpperCase()} VAULT`);
    }
}

// 3. UPDATED RENDER (Added Like Button to Banner)
function renderItems(items) {
    const content = document.getElementById("content");
    if(page === 1) content.innerHTML = "";

    if (page === 1 && items.length > 0) {
        const top = items[0];
        const title = top.title || top.name;
        const img = top.images?.jpg?.large_image_url || top.background_image;
        content.innerHTML += `
            <div class="hero-banner">
                <img src="${img}" class="hero-img" onclick="openDetails('${title.replace(/'/g, "\\'")}')">
                <div class="hero-info">
                    <h2>${title}</h2>
                    <button class="heart-btn-banner" onclick="likeItem('${title.replace(/'/g, "\\'")}', '${img}')">❤️ FAVORITE</button>
                </div>
            </div>`;
        items = items.slice(1);
    }
    // Rest of card rendering...
    items.forEach(i => {
        const title = i.title || i.name;
        const img = i.images?.jpg?.large_image_url || i.background_image;
        content.innerHTML += `
            <div class="card">
                <img src="${img}" onclick="openDetails('${title.replace(/'/g, "\\'")}')">
                <div class="card-title">${title}</div>
                <div class="card-like" onclick="likeItem('${title.replace(/'/g, "\\'")}', '${img}')">❤️</div>
            </div>`;
    });
}
function toggleSidebar(side) {
    if(side === 'left') document.getElementById("main-sidebar").classList.toggle("open");
    if(side === 'right') document.getElementById("vault-sidebar").classList.toggle("open");
}

// 1. IMAGE UPLOAD & PERSISTENCE
function handleImageUpload(input) {
    if (input.files && input.files[0]) {
        const reader = new FileReader();
        reader.onload = function(e) {
            const imageData = e.target.result;
            // Update the UI
            document.getElementById('user-avatar').src = imageData;
            // Save to LocalStorage so it stays after refresh
            localStorage.setItem('user_pfp', imageData);
            showToast("✅ PROFILE IMAGE UPDATED");
        };
        reader.readAsDataURL(input.files[0]);
    }
}

// 2. LOAD SAVED PROFILE ON START
window.addEventListener('DOMContentLoaded', () => {
    const savedPfp = localStorage.getItem('user_pfp');
    if (savedPfp) {
        document.getElementById('user-avatar').src = savedPfp;
    }
});

// 3. USERNAME PROMPT
function changeUsername() {
    const newName = prompt("Enter your new Multiverse Alias:");
    if (newName && newName.length > 2) {
        document.getElementById("sidebar-username").innerText = newName.toUpperCase();
        showToast(`ALIAS UPDATED TO: ${newName.toUpperCase()}`);
    }
}

// GENRE FILTER SYSTEM
function filterByGenre() {
    const g = document.getElementById("genre-filter").value;
    page = 1;
    document.getElementById("content").innerHTML = "";
    // Reset dataStore for a clean genre search
    dataStore = [];
    loadData(g);
}

async function loadData(genreId = "all") {
    if (isLoading) return;
    isLoading = true;
    
    let url = "";
    if (currentType === "anime") {
        url = (genreId === "all") 
            ? `https://api.jikan.moe/v4/top/anime?sfw=true&page=${page}&filter=bypopularity` 
            : `https://api.jikan.moe/v4/anime?genres=${genreId}&order_by=score&sort=desc&page=${page}`;
    } else {
        url = `https://api.rawg.io/api/games?key=4588e9330a574c69bce49646237a0649&page=${page}&page_size=24&ordering=-added`;
    }

    try {
        const res = await fetch(url);
        const json = await res.json();
        let items = (currentType === "anime") ? json.data : json.results;
        
        if (items) {
            dataStore = (page === 1) ? items : [...dataStore, ...items];
            renderItems(items);
        }
    } catch (err) { console.error("Verse Connection Error:", err); }
    isLoading = false;
}
// 1. NEON NOTIFICATION SYSTEM
function showToast(message, isError = false) {
    const container = document.getElementById('toast-container');
    if(!container) return;
    
    const toast = document.createElement('div');
    toast.className = 'toast';
    if(isError) toast.style.borderColor = "var(--neon-pink)";
    toast.innerText = message;
    container.appendChild(toast);
    
    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 500);
    }, 3000);
}

// 2. VAULT TEXT-ONLY LISTS
function loadFavorites(user) {
    firebase.database().ref(`users/${user.uid}/favorites`).on('value', snapshot => {
        const animeList = document.getElementById("fav-anime-list");
        const gameList = document.getElementById("fav-game-list");
        if(!animeList || !gameList) return;

        animeList.innerHTML = ""; gameList.innerHTML = "";

        snapshot.forEach(child => {
            const data = child.val();
            const textHTML = `
                <div class="vault-item">
                    <span onclick="openDetails('${data.title.replace(/'/g, "\\'")}')">${data.title}</span>
                    <button class="del-btn" onclick="likeItem('${data.title.replace(/'/g, "\\'")}', '${data.img}')">🗑️</button>
                </div>`;
            
            if (data.type === "anime") animeList.innerHTML += textHTML;
            else gameList.innerHTML += textHTML;
        });
    });
}

// 3. LIKE LOGIC WITH TOASTS
async function likeItem(title, img) {
    const user = firebase.auth().currentUser;
    if (!user) return showToast("⚠️ SYSTEM ERROR: SIGN IN REQUIRED", true);

    const cleanTitle = title.replace(/[.#$[\]]/g, "");
    const favRef = firebase.database().ref(`users/${user.uid}/favorites/${cleanTitle}`);
    
    const snapshot = await favRef.once('value');
    if (snapshot.exists()) {
        await favRef.remove();
        showToast(`❌ ARCHIVE DELETED: ${title.toUpperCase()}`, true);
    } else {
        await favRef.set({ title, img, type: currentType });
        showToast(`❤️ ARCHIVED TO ${currentType.toUpperCase()} VAULT`);
    }
}
// MASTER LOGOUT FUNCTION
function logout() {
    firebase.auth().signOut().then(() => {
        // Clear local storage if you saved any profile data there
        localStorage.removeItem('user_pfp');
        // Redirect to login page
        window.location.href = "login.html";
    }).catch((error) => {
        console.error("Logout Error:", error);
        showToast("⚠️ DISCONNECT FAILED", true);
    });
}
loadData();