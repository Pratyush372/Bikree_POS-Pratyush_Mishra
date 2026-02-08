// js/auth.js - GOOGLE-FIRST AUTHENTICATION

let CURRENT_USER = null;
let GOOGLE_USER_CACHE = null; // Stores the verified Google User temporarily

// ==========================================
// 1. VIEW SWITCHER
// ==========================================
function switchView(viewName) {
    ['viewLogin', 'viewSignup'].forEach(id => document.getElementById(id).classList.add('hidden'));
    document.getElementById('loginError').classList.add('hidden');

    if (viewName === 'login') document.getElementById('viewLogin').classList.remove('hidden');
    if (viewName === 'signup') document.getElementById('viewSignup').classList.remove('hidden');
}

// ==========================================
// 2. GOOGLE QUICK LOGIN (The Premium Button)
// ==========================================
async function handleGoogleQuickLogin() {
    const provider = new firebase.auth.GoogleAuthProvider();

    try {
        // 1. Open Google Popup
        const result = await firebase.auth().signInWithPopup(provider);
        const user = result.user;
        const email = user.email;

        // 2. Check if this email exists in our Database
        const db = firebase.firestore();
        const snapshot = await db.collection('users').where('email', '==', email).get();

        if (snapshot.empty) {
            // REJECT: User is new
            await firebase.auth().signOut(); // Kick them out
            showError("Account not found. Please Sign Up first.");
        } else {
            // ACCEPT: User exists
            loginSuccess(snapshot.docs[0].data());
        }

    } catch (error) {
        console.error(error);
        showError("Login Failed: " + error.message);
    }
}

// ==========================================
// 3. AMAZON-STYLE SIGNUP (Verify First)
// ==========================================
async function verifySignupGoogle() {
    const provider = new firebase.auth.GoogleAuthProvider();
    const btn = document.getElementById('btnGoogleVerify');

    try {
        // 1. Open Google Popup
        const result = await firebase.auth().signInWithPopup(provider);
        const user = result.user;
        const email = user.email;

        // 2. Check Duplicate (Is this email already used?)
        const db = firebase.firestore();
        const check = await db.collection('users').where('email', '==', email).get();

        if (!check.empty) {
            await firebase.auth().signOut();
            return showError("Email already registered! Please Login.");
        }

        // 3. SUCCESS: Store user and Unlock Form
        GOOGLE_USER_CACHE = user; // Save for step 2
        
        // Visual Feedback
        btn.innerHTML = `<i class="fa-solid fa-check-circle text-green-400 mr-2"></i> Verified: ${email}`;
        btn.classList.remove('bg-slate-800', 'hover:bg-slate-700');
        btn.classList.add('bg-green-900', 'border-green-500', 'text-green-100');
        btn.disabled = true; // Lock the button

        // Unlock Password Input
        const passField = document.getElementById('regPassword');
        passField.disabled = false;
        passField.classList.remove('input-locked');
        passField.placeholder = "Set your Access Password";
        passField.focus();

        // Enable Create Button
        const createBtn = document.getElementById('btnCreateAccount');
        createBtn.disabled = false;
        createBtn.classList.remove('bg-slate-700', 'text-slate-400', 'cursor-not-allowed');
        createBtn.classList.add('bg-blue-600', 'text-white', 'hover:bg-blue-500');

    } catch (error) {
        showError("Verification Error: " + error.message);
    }
}

async function finalizeSignup() {
    const username = document.getElementById('regUsername').value.trim();
    const password = document.getElementById('regPassword').value.trim();

    if (!username || !password) return showError("Please fill all fields");
    if (!GOOGLE_USER_CACHE) return showError("Please Verify Google First");

    try {
        const db = firebase.firestore();

        // Check Username Duplicate
        const checkUser = await db.collection('users').where('username', '==', username).get();
        if (!checkUser.empty) return showError("Username taken. Choose another.");

        // SAVE NEW ADMIN
        const userData = {
            username: username,
            email: GOOGLE_USER_CACHE.email, // Saved from Google
            name: GOOGLE_USER_CACHE.displayName || username,
            password: password, 
            role: "Administrator",
            status: "Active",
            createdAt: new Date().toISOString()
        };

        await db.collection('users').add(userData);

        alert("Account Created! You can now use Quick Login.");
        
        // Auto Login
        loginSuccess(userData);

    } catch (error) {
        showError("Error: " + error.message);
    }
}

// ==========================================
// 4. STANDARD PASSWORD LOGIN (Upgraded)
// ==========================================
async function handleLoginPass() {
    const userIn = document.getElementById('loginUser').value.trim();
    const passIn = document.getElementById('loginPass').value.trim();

    if (!userIn || !passIn) return showError("Enter Credentials");

    const btn = document.getElementById('btnLoginPass');
    btn.innerText = "Checking...";

    try {
        const db = firebase.firestore();
        
        // 1. First, find the user by USERNAME
        let snapshot = await db.collection('users').where('username', '==', userIn).get();
        
        // 2. If not found, try finding by EMAIL (in case they typed their gmail)
        if (snapshot.empty) {
            snapshot = await db.collection('users').where('email', '==', userIn).get();
        }

        // 3. Check the result
        if (!snapshot.empty) {
            const userData = snapshot.docs[0].data();
            
            // 4. Verify Password (Exact Match)
            if (userData.password === passIn) {
                loginSuccess(userData);
            } else {
                showError("Wrong Password! Try again.");
            }
        } else {
            showError("User not found. Check Username/Email.");
        }
    } catch (e) {
        console.error(e);
        showError("System Error: " + e.message);
    } finally {
        btn.innerText = "SECURE LOGIN";
    }
}

// ==========================================
// 5. HELPERS
// ==========================================
function showError(msg) {
    const err = document.getElementById('loginError');
    err.innerText = msg;
    err.classList.remove('hidden');
    setTimeout(() => err.classList.add('hidden'), 4000);
}

function loginSuccess(userData) {
    CURRENT_USER = userData;
    console.log("Welcome " + userData.username);

    // Force Light Mode on Dashboard
    document.body.classList.remove('dark-mode'); 
    localStorage.setItem('theme', 'light');

    // Switch Screens
    document.getElementById('loginSection').classList.remove('active-section'); 
    document.getElementById('dashboardSection').classList.remove('hidden'); 
    document.getElementById('dashboardSection').classList.add('active-section'); 

    // Update Header
    if(document.getElementById('userNameDisplay')) {
        document.getElementById('userNameDisplay').innerText = userData.name;
    }

    if(typeof loadDashboardStats === 'function') loadDashboardStats();
}