async function loadUsers() {
    const db = firebase.firestore();
    const tbody = document.getElementById('usersTableBody');
    tbody.innerHTML = 'Loading...';
    
    const snap = await db.collection('users').get();
    tbody.innerHTML = '';
    
    snap.forEach(doc => {
        const u = doc.data();
        const statusColor = u.status === 'Active' ? 'text-green-600 bg-green-100' : 'text-red-600 bg-red-100';
        
        tbody.innerHTML += `
            <tr class="border-b">
                <td class="p-3 font-bold">${u.username}</td>
                <td class="p-3 text-xs uppercase text-gray-500">${u.role}</td>
                <td class="p-3"><span class="px-2 py-1 rounded-full text-xs font-bold ${statusColor}">${u.status}</span></td>
                <td class="p-3 flex gap-4">
                    <button onclick="toggleStatus('${doc.id}','${u.status}')" class="text-blue-600 hover:underline text-xs">Toggle Status</button>
                    <button onclick="deleteUser('${doc.id}')" class="text-red-500 hover:text-red-700" title="Delete User">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </td>
            </tr>`;
    });
    
    document.getElementById('dashActiveUsers').innerText = snap.size;
}

async function addUser() {
    const db = firebase.firestore();
    const u = document.getElementById('newUsername').value;
    const p = document.getElementById('newPass').value;
    const r = document.getElementById('newRole').value;
    
    if(!u || !p) return alert("Enter details");

    await db.collection('users').add({
        username: u, 
        name: u, 
        password: p, 
        role: r, 
        status: 'Active'
    });
    
    document.getElementById('newUsername').value = '';
    document.getElementById('newPass').value = '';
    loadUsers();
}

async function toggleStatus(id, curr) {
    const db = firebase.firestore();
    await db.collection('users').doc(id).update({
        status: curr === 'Active' ? 'Inactive' : 'Active'
    });
    loadUsers();
}
async function deleteUser(id) {
    if(confirm("Are you sure you want to delete this user?")) {
        const db = firebase.firestore();
        await db.collection('users').doc(id).delete();
        loadUsers(); // Refresh the table
    }
}