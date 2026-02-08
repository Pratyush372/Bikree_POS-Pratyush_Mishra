// js/firebase.js
// --- CORRECT CLASSIC CONFIGURATION (No Imports) ---

const firebaseConfig = {
    apiKey: "AIzaSyDlzGsRmoWORse482hvjniUbEcoVTDNWKc",
    authDomain: "inventory-rishi-project.firebaseapp.com",
    projectId: "inventory-rishi-project",
    storageBucket: "inventory-rishi-project.firebasestorage.app",
    messagingSenderId: "492786910218",
    appId: "1:492786910218:web:c679dd2b85b1e8d4dccbf3"
};

// Initialize Firebase
// We check if firebase is available first to prevent errors
try {
    if (typeof firebase !== 'undefined' && !firebase.apps.length) {
        firebase.initializeApp(firebaseConfig);
        console.log("✅ Firebase Connected Successfully");
    }
} catch (error) {
    console.error("❌ Firebase Init Error:", error);
}

// --- GLOBAL HELPERS ---

// Toast Notification Helper
document.addEventListener('DOMContentLoaded', () => {
    if(!document.getElementById('toast-container')) {
        const container = document.createElement('div');
        container.id = 'toast-container';
        document.body.appendChild(container);
    }
});

function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if(!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<span>${message}</span>`;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

// Global Delete Helper
async function deleteDoc(collectionName, id, callback) { 
    if(confirm("Delete this item permanently?")) { 
        try {
            await firebase.firestore().collection(collectionName).doc(id).delete(); 
            if(callback) callback(); 
            if(typeof loadDashboardStats === 'function') loadDashboardStats();
            showToast("Deleted Successfully", "success");
        } catch(e) {
            console.error(e);
            showToast("Delete Failed", "error");
        }
    } 
}