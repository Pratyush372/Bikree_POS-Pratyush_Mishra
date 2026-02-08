// js/orders.js - Smart Replenishment System (With Safe Mode)

let currentOrderTab = 'low'; // 'low' or 'transit'

async function loadSmartOrders() {
    const view = document.getElementById('view-orders');
    if(view.classList.contains('hidden')) return;

    // 1. Setup the Layout (With Slide Tabs)
    view.innerHTML = `
        <div class="flex flex-col h-full">
            <div class="flex justify-between items-center mb-6">
                <div>
                    <h2 class="text-3xl font-black text-slate-800">Smart Replenishment</h2>
                    <p class="text-slate-500 font-medium">Manage Low Stock & Pending Orders</p>
                </div>
                
                <div class="bg-gray-200 p-1 rounded-lg flex font-bold text-sm">
                    <button onclick="switchOrderTab('low')" id="tabLow" class="px-6 py-2 rounded-md shadow-sm bg-white text-slate-800 transition-all">
                        <i class="fa-solid fa-triangle-exclamation mr-2 text-red-500"></i> Low Stock
                    </button>
                    <button onclick="switchOrderTab('transit')" id="tabTransit" class="px-6 py-2 rounded-md text-gray-500 hover:bg-gray-300 transition-all">
                        <i class="fa-solid fa-truck-fast mr-2 text-blue-500"></i> In Transit
                    </button>
                </div>

                <div class="flex gap-3">
                    <button onclick="loadSmartOrders()" class="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-bold shadow-lg transition">
                        <i class="fa-solid fa-arrows-rotate mr-2"></i> Refresh
                    </button>
                </div>
            </div>

            <div class="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex-1 flex flex-col">
                <div class="overflow-y-auto flex-1">
                    <table class="w-full text-left border-collapse">
                        <thead class="bg-slate-50 sticky top-0 z-10 shadow-sm text-xs font-bold text-slate-500 uppercase tracking-wider">
                            <tr id="orderTableHead">
                                </tr>
                        </thead>
                        <tbody id="orderTableBody" class="text-sm font-medium divide-y divide-slate-100">
                            <tr><td colspan="6" class="p-10 text-center text-gray-400 animate-pulse">Loading...</td></tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    `;
    
    // Load the correct tab
    if(currentOrderTab === 'low') loadLowStockTab();
    else loadTransitTab();
}

// --- TAB 1: LOW STOCK LOGIC ---
async function loadLowStockTab() {
    const db = firebase.firestore();
    const thead = document.getElementById('orderTableHead');
    const tbody = document.getElementById('orderTableBody');
    
    thead.innerHTML = `
        <th class="p-4 border-b">Status</th>
        <th class="p-4 border-b">Item</th>
        <th class="p-4 border-b text-center">Stock</th>
        <th class="p-4 border-b text-center">Order Qty</th>
        <th class="p-4 border-b text-right">Action</th>
    `;

    tbody.innerHTML = '<tr><td colspan="5" class="p-10 text-center text-gray-400">Scanning Inventory...</td></tr>';

    try {
        // Get all items
        const snap = await db.collection('items').get();
        // Get already ordered items (to prevent duplicates)
        const pendingSnap = await db.collection('pending_orders').get();
        const pendingBarcodes = pendingSnap.docs.map(doc => doc.data().barcode);

        tbody.innerHTML = '';
        let hasData = false;

        snap.forEach(doc => {
            const i = doc.data();
            
            // LOGIC: Low Stock AND Not already ordered
            if (i.minQty > 0 && i.qty <= i.minQty && !pendingBarcodes.includes(i.barcode)) {
                hasData = true;
                
                // Calculate Order Qty
                let target = i.maxQty > 0 ? i.maxQty : i.minQty * 2;
                let orderQty = target - i.qty;
                if(orderQty <= 0) return;

                tbody.innerHTML += `
                    <tr class="hover:bg-red-50 transition group">
                        <td class="p-4"><span class="bg-red-100 text-red-700 px-2 py-1 rounded text-[10px] font-bold border border-red-200">LOW</span></td>
                        <td class="p-4 font-bold text-slate-700">${i.name} <div class="text-[10px] text-gray-400">${i.barcode}</div></td>
                        <td class="p-4 text-center text-red-600 font-bold">${i.qty}</td>
                        <td class="p-4 text-center">
                            <span class="text-xl font-black text-blue-600">${orderQty}</span>
                            <span class="text-[10px] text-gray-400 block">Target: ${target}</span>
                        </td>
                        <td class="p-4 text-right">
                            <button onclick="markAsOrdered('${doc.id}', '${i.barcode}', '${i.name}', ${orderQty})" class="bg-slate-800 hover:bg-black text-white px-3 py-1 rounded text-xs font-bold shadow transition">
                                <i class="fa-solid fa-cart-plus mr-1"></i> Mark Ordered
                            </button>
                        </td>
                    </tr>
                `;
            }
        });

        if(!hasData) tbody.innerHTML = `<tr><td colspan="5" class="p-20 text-center text-gray-400">✅ All stock levels healthy!</td></tr>`;

    } catch(e) { console.error(e); }
}

// --- TAB 2: IN TRANSIT LOGIC ---
async function loadTransitTab() {
    const db = firebase.firestore();
    const thead = document.getElementById('orderTableHead');
    const tbody = document.getElementById('orderTableBody');

    thead.innerHTML = `
        <th class="p-4 border-b">Date</th>
        <th class="p-4 border-b">Item</th>
        <th class="p-4 border-b text-center">Exp. Qty</th>
        <th class="p-4 border-b text-right">Action</th>
    `;

    tbody.innerHTML = '<tr><td colspan="4" class="p-10 text-center text-gray-400">Loading pending orders...</td></tr>';

    try {
        const snap = await db.collection('pending_orders').orderBy('date', 'desc').get();
        tbody.innerHTML = '';

        if(snap.empty) {
            tbody.innerHTML = `<tr><td colspan="4" class="p-20 text-center text-gray-400">🚚 No orders in transit.</td></tr>`;
            return;
        }

        snap.forEach(doc => {
            const o = doc.data();
            const date = new Date(o.date).toLocaleDateString();

            tbody.innerHTML += `
                <tr class="hover:bg-blue-50 transition">
                    <td class="p-4 text-gray-500 text-xs font-bold">${date}</td>
                    <td class="p-4 font-bold text-slate-700">${o.name} <div class="text-[10px] text-gray-400">${o.barcode}</div></td>
                    <td class="p-4 text-center font-bold text-blue-600 text-lg">${o.qty}</td>
                    <td class="p-4 text-right">
                        <button onclick="markAsArrived('${doc.id}', '${o.itemDocId}', ${o.qty}, '${o.name}')" class="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-xs font-bold shadow-lg transition transform hover:scale-105">
                            <i class="fa-solid fa-check mr-1"></i> Arrived
                        </button>
                    </td>
                </tr>
            `;
        });
    } catch(e) { console.error(e); }
}

// --- ACTIONS ---

// 1. Move from Low Stock -> Pending Orders
async function markAsOrdered(itemDocId, barcode, name, qty) {
    if(!confirm(`Mark ${qty} units of ${name} as Ordered?`)) return;
    
    const db = firebase.firestore();
    try {
        await db.collection('pending_orders').add({
            itemDocId, barcode, name, qty,
            date: new Date().toISOString()
        });
        showToast("Moved to In-Transit Tab", "success");
        loadLowStockTab(); // Refresh list
    } catch(e) {
        alert("Error: " + e.message);
    }
}

// 2. SAFE MODE: Arrived -> Update Inventory
async function markAsArrived(orderId, itemDocId, expQty, name) {
    // SAFE MODE PROMPT
    const input = prompt(`Receive Stock for ${name}:\n\nExpected: ${expQty}\n\nEnter actual Quantity Received:`, expQty);
    
    if(input === null) return; // Cancelled
    const actualQty = Number(input);
    
    if(isNaN(actualQty) || actualQty < 0) {
        alert("Invalid Quantity!");
        return;
    }

    const db = firebase.firestore();
    try {
        // A. Update the Item Stock
        const itemRef = db.collection('items').doc(itemDocId);
        const itemDoc = await itemRef.get();
        
        if(itemDoc.exists) {
            const newStock = (itemDoc.data().qty || 0) + actualQty;
            await itemRef.update({ qty: newStock });
        }

        // B. Remove from Pending Orders
        await db.collection('pending_orders').doc(orderId).delete();

        showToast(`Stock Updated! (+${actualQty})`, "success");
        loadTransitTab(); // Refresh list

    } catch(e) {
        console.error(e);
        alert("Error updating stock: " + e.message);
    }
}

// --- UTILS ---
function switchOrderTab(tab) {
    currentOrderTab = tab;
    
    // Update Button Styles
    const btnLow = document.getElementById('tabLow');
    const btnTrans = document.getElementById('tabTransit');

    if(tab === 'low') {
        btnLow.className = "px-6 py-2 rounded-md shadow-sm bg-white text-slate-800 transition-all";
        btnTrans.className = "px-6 py-2 rounded-md text-gray-500 hover:bg-gray-300 transition-all";
        loadLowStockTab();
    } else {
        btnLow.className = "px-6 py-2 rounded-md text-gray-500 hover:bg-gray-300 transition-all";
        btnTrans.className = "px-6 py-2 rounded-md shadow-sm bg-white text-slate-800 transition-all";
        loadTransitTab();
    }
}