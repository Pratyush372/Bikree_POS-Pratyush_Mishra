// js/items.js - HARDWARE EDITION (Supports Units & Decimals)

if(document.getElementById('itemsTableBody')) {
    loadItems();
}

async function saveItem() {
    const db = firebase.firestore();
    
    // GET DATA
    const barcode = document.getElementById('itmBarcode').value.trim();
    const name = document.getElementById('itmName').value.trim();
    const unit = document.getElementById('itmUnit').value; // <--- NEW UNIT
    const price = Number(document.getElementById('itmPrice').value);
    const qty = Number(document.getElementById('itmQty').value);
    
    // Min/Max Limits
    const minQty = Number(document.getElementById('itmMin').value) || 0;
    const maxQty = Number(document.getElementById('itmMax').value) || 0;

    if(!barcode || !name) { 
        showToast("Please fill all details", "error"); 
        return; 
    }

    const btn = document.querySelector('button[onclick="saveItem()"]');
    const oldText = btn.innerText;
    btn.innerText = "Saving...";
    btn.disabled = true;

    try {
        const check = await db.collection('items').where('barcode', '==', barcode).get();
        
        // Data Object
        const itemData = {
            barcode, name, unit, price, qty, minQty, maxQty, 
            entryDate: new Date().toISOString()
        };

        if(!check.empty) {
            // Update existing
            await db.collection('items').doc(check.docs[0].id).update({ name, unit, price, qty, minQty, maxQty });
            showToast("Item Updated", "success");
        } else {
            // Create new
            await db.collection('items').add(itemData);
            showToast("New Item Added", "success");
        }
        
        // CLEAR FORM
        document.getElementById('itmBarcode').value=''; 
        document.getElementById('itmName').value=''; 
        document.getElementById('itmPrice').value=''; 
        document.getElementById('itmQty').value=''; 
        
        // REFRESH
        await loadItems(); 
        
    } catch(error) {
        console.error(error);
        showToast("Error saving item", "error");
    } finally {
        btn.innerText = oldText;
        btn.disabled = false;
    }
}

async function updateStock(docId, change, currentQty) {
    const db = firebase.firestore();
    // Allow decimals in calculation, but prevent negative
    const newQty = parseFloat((currentQty + change).toFixed(3)); // Fix precision errors
    
    if(newQty < 0) return showToast("Cannot go below 0", "warning");

    try {
        await db.collection('items').doc(docId).update({
            qty: firebase.firestore.FieldValue.increment(change)
        });
        loadItems(); 
    } catch(e) {
        console.error(e);
    }
}

async function loadItems() {
    const db = firebase.firestore();
    const tbody = document.getElementById('itemsTableBody');
    if(!tbody) return;

    tbody.innerHTML = '<tr><td colspan="5" class="p-4 text-center text-gray-400">Loading inventory...</td></tr>';
    
    try {
        const snap = await db.collection('items').get();
        
        tbody.innerHTML = '';
        
        if(snap.empty) {
            tbody.innerHTML = '<tr><td colspan="5" class="p-4 text-center text-gray-400">No items found.</td></tr>';
            return;
        }

        snap.forEach(doc => {
            const i = doc.data();
            const unitLabel = i.unit ? i.unit.toUpperCase() : 'PCS'; // Default to PCS
            
            // Low Stock Color
            let badgeClass = "bg-green-100 text-green-800 border-green-200";
            if(i.qty < (i.minQty || 5)) badgeClass = "bg-red-100 text-red-800 border-red-200 animate-pulse"; 

            tbody.innerHTML += `
                <tr class="hover:bg-slate-50 transition border-b border-gray-100 group">
                    <td class="p-3 font-mono text-xs font-bold text-blue-600 align-middle">${i.barcode}</td>
                    <td class="p-3 font-medium text-gray-700 align-middle">
                        ${i.name}
                        <span class="ml-2 text-[10px] text-gray-400 border px-1 rounded bg-gray-50">${unitLabel}</span>
                    </td>
                    <td class="p-3 text-gray-600 align-middle">₹${i.price} / ${unitLabel}</td>
                    
                    <td class="p-3 align-middle">
                        <div class="flex items-center gap-2">
                            <button onclick="updateStock('${doc.id}', -1, ${i.qty})" class="w-6 h-6 bg-slate-100 hover:bg-red-100 text-slate-500 rounded text-xs"><i class="fa-solid fa-minus"></i></button>
                            
                            <span class="${badgeClass} border px-2 py-1 rounded-md text-xs font-bold min-w-[3rem] text-center">
                                ${i.qty}
                            </span>

                            <button onclick="updateStock('${doc.id}', 1, ${i.qty})" class="w-6 h-6 bg-slate-100 hover:bg-blue-100 text-slate-500 rounded text-xs"><i class="fa-solid fa-plus"></i></button>
                        </div>
                    </td>

                    <td class="p-3 align-middle">
                        <button class="text-gray-300 hover:text-red-500 transition px-2" onclick="deleteDoc('items','${doc.id}', loadItems)">
                            <i class="fa-solid fa-trash"></i>
                        </button>
                    </td>
                </tr>`;
        });
    } catch (e) {
        console.error("Error loading items:", e);
    }
    
    if (typeof loadDashboardStats === 'function') loadDashboardStats();
}
window.loadItems = loadItems;