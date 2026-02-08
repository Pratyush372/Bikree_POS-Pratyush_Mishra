// js/reports.js - FINAL VERSION WITH DELETE & RESTORE

// 1. BILLING HISTORY FUNCTION
async function loadBillingHistory() {
    const db = firebase.firestore();
    const tbody = document.getElementById('historyTableBody');
    if(!tbody) return;

    tbody.innerHTML = '<tr><td colspan="6" class="p-6 text-center text-gray-500"><i class="fa-solid fa-circle-notch fa-spin mr-2"></i> Loading history...</td></tr>';

    try {
        // Get last 20 bills
        const snap = await db.collection('bills').orderBy('timestamp', 'desc').limit(20).get();
        
        tbody.innerHTML = '';

        if(snap.empty) {
            tbody.innerHTML = '<tr><td colspan="6" class="p-6 text-center text-gray-400">No transactions found.</td></tr>';
            return;
        }

      snap.forEach(doc => {
            const b = doc.data();
            
            // --- SAFETY CHECK: Skip if bad data ---
            if(!b.date || !b.timestamp) return; 
            // -------------------------------------

            const dateStr = new Date(b.date).toLocaleString(); 
            // Check if items exist, otherwise 0
            const itemCount = (b.items && Array.isArray(b.items)) ? b.items.length : 0;
            const badgeColor = b.type === 'Print' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700';

            tbody.innerHTML += `
                <tr class="border-b hover:bg-slate-50 transition">
                    <td class="p-3 text-gray-500 text-xs font-mono">${dateStr}</td>
                    <td class="p-3 font-bold text-gray-700">${b.cust || 'Unknown'}</td>
                    <td class="p-3 text-gray-500 text-xs">${itemCount} items</td>
                    <td class="p-3 font-bold text-blue-600">₹${b.total || 0}</td>
                    <td class="p-3 text-center">
                        <span class="${badgeColor} px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider">${b.type || 'DISPATCH'}</span>
                    </td>
                    <td class="p-3 text-center">
                        <button onclick="deleteBillTransaction('${doc.id}')" class="text-gray-400 hover:text-red-600 transition p-2">
                            <i class="fa-solid fa-trash"></i>
                        </button>
                    </td>
                </tr>`;
        });

    } catch(e) {
        console.error(e);
        tbody.innerHTML = '<tr><td colspan="6" class="p-4 text-center text-red-500">Error loading history.</td></tr>';
    }
}

// 2. SMART DELETE FUNCTION (Restores Stock)
async function deleteBillTransaction(billId) {
    if(!confirm("⚠️ Are you sure? \n\nThis will DELETE the bill and RESTORE the items to stock.")) return;

    const db = firebase.firestore();
    showToast("Restoring Stock & Deleting...", "info");

    try {
        // Step A: Get the bill data first
        const billDoc = await db.collection('bills').doc(billId).get();
        if(!billDoc.exists) return showToast("Bill not found", "error");
        
        const billData = billDoc.data();

        // Step B: Loop through items and restore stock
        if(billData.items && Array.isArray(billData.items)) {
            for(const item of billData.items) {
                const qtyToRestore = Number(item.qty);
                
                // Find item by barcode and update
                const itemSnap = await db.collection('items').where('barcode', '==', item.barcode).get();
                if(!itemSnap.empty) {
                    const itemRef = itemSnap.docs[0].ref;
                    await itemRef.update({
                        qty: firebase.firestore.FieldValue.increment(qtyToRestore)
                    });
                }
            }
        }

        // Step C: Delete the bill record
        await db.collection('bills').doc(billId).delete();

        // Step D: Refresh
        showToast("Bill Deleted & Stock Restored", "success");
        loadBillingHistory();
        
        // Also update stock report if visible
        if(typeof genStockReport === 'function') genStockReport();

    } catch(e) {
        console.error(e);
        showToast("Error deleting bill", "error");
    }
}

// 3. STOCK REPORT
async function genStockReport() {
    const db = firebase.firestore();
    const resDiv = document.getElementById('stockRepResult');
    resDiv.innerHTML = '<span class="text-gray-400">Checking stock...</span>';
    
    const snap = await db.collection('items').where('qty','<',10).get();
    
    let h = '<ul class="space-y-2">';
    snap.forEach(doc => {
        h += `<li class="flex justify-between items-center text-red-700 bg-red-50 p-2 rounded border border-red-100">
                <span class="text-sm">${doc.data().name}</span>
                <span class="font-bold text-xs bg-red-200 px-2 py-1 rounded">${doc.data().qty} left</span>
              </li>`;
    });
    
    if(snap.empty) h = '<div class="text-center p-4 bg-green-50 text-green-700 rounded border border-green-200"><i class="fa-solid fa-check-circle mb-1"></i><br>Stock levels are good!</div>';
    resDiv.innerHTML = h + '</ul>';
}

// 4. SALES REPORT
// js/reports.js - ADVANCED ANALYTICS EDITION

// ... (Keep loadBillingHistory and genStockReport as they are) ...

// 3. SALES REPORT (Executive Summary Style)
async function genSalesReport() {
    const db = firebase.firestore();
    const d1 = document.getElementById('repFromDate').value; 
    const d2 = document.getElementById('repToDate').value; 
    const resDiv = document.getElementById('salesRepResult');
    
    if(!d1 || !d2) return showToast("Select both dates first", "warning");
    
    resDiv.innerHTML = '<div class="p-4 text-center text-gray-500"><i class="fa-solid fa-circle-notch fa-spin mr-2"></i> Analyzing Data...</div>';
    
    try {
        const snap = await db.collection('bills').get();
        
        // --- 1. STATISTICS VARIABLES ---
        let totalSales = 0;
        let totalBills = 0;
        let totalItemsSold = 0;
        let dispatchCount = 0;
        let printCount = 0;
        let itemTracker = {}; // To count popularity: { "Pencil": 12, "Eraser": 5 }

        // --- 2. CALCULATE DATA ---
       // --- 2. CALCULATE DATA (Safe Version) ---
        snap.forEach(doc => {
            const b = doc.data();
            
            // --- SAFETY CHECK: Stop crash if date is missing ---
            if(!b.date) return; 
            
            try {
                const billDate = b.date.split('T')[0]; 
                
                // Filter by Date
                if(billDate >= d1 && billDate <= d2) {
                    totalSales += (Number(b.total) || 0);
                    totalBills++;
                    
                    // Count Types
                    if(b.type === 'Dispatch') dispatchCount++;
                    else printCount++;

                    // Count Items & Popularity
                    if(b.items && Array.isArray(b.items)) {
                        b.items.forEach(item => {
                            const q = Number(item.qty || 0);
                            totalItemsSold += q;
                            
                            // Track for "Top Selling"
                            const iName = item.name || "Unknown";
                            if(itemTracker[iName]) {
                                itemTracker[iName] += q;
                            } else {
                                itemTracker[iName] = q;
                            }
                        });
                    }
                }
            } catch(err) {
                console.log("Skipping bad record:", doc.id);
            }
        });

        if(totalBills === 0) {
            resDiv.innerHTML = '<div class="p-4 text-center text-gray-400 bg-gray-50 rounded">No sales found in this date range.</div>';
            return;
        }

        // --- 3. SORT TOP ITEMS ---
        // Convert tracker object to array and sort by quantity (highest first)
        const sortedItems = Object.entries(itemTracker)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3); // Get Top 3

        // --- 4. RENDER UI (The "Ideal Structure") ---
        let html = `
            <div class="space-y-4 animate-fade-in">
                
                <div class="bg-slate-800 text-white p-4 rounded-lg shadow-md">
                    <div class="text-xs text-slate-400 uppercase font-bold tracking-wider mb-1">Total Revenue</div>
                    <div class="text-3xl font-mono font-bold text-green-400">₹${totalSales.toLocaleString()}</div>
                    <div class="text-xs text-slate-400 mt-2">${d1} to ${d2}</div>
                </div>

                <div class="grid grid-cols-2 gap-3">
                    <div class="bg-gray-50 p-3 rounded border border-gray-100">
                        <div class="text-[10px] text-gray-500 uppercase font-bold">Total Bills</div>
                        <div class="text-xl font-bold text-gray-700">${totalBills}</div>
                    </div>
                    <div class="bg-gray-50 p-3 rounded border border-gray-100">
                        <div class="text-[10px] text-gray-500 uppercase font-bold">Items Sold</div>
                        <div class="text-xl font-bold text-blue-600">${totalItemsSold}</div>
                    </div>
                    <div class="bg-gray-50 p-3 rounded border border-gray-100">
                        <div class="text-[10px] text-gray-500 uppercase font-bold">Dispatched</div>
                        <div class="text-xl font-bold text-orange-500">${dispatchCount}</div>
                    </div>
                    <div class="bg-gray-50 p-3 rounded border border-gray-100">
                        <div class="text-[10px] text-gray-500 uppercase font-bold">Printed</div>
                        <div class="text-xl font-bold text-green-600">${printCount}</div>
                    </div>
                </div>

                <div class="border-t border-dashed border-gray-200 pt-3">
                    <h4 class="text-xs font-bold text-gray-500 uppercase mb-2">🔥 Top Selling Items</h4>
                    <ul class="space-y-1">`;
        
        sortedItems.forEach(([name, qty], index) => {
            let medal = '⚫';
            if(index === 0) medal = '🥇';
            if(index === 1) medal = '🥈';
            if(index === 2) medal = '🥉';

            html += `
                <li class="flex justify-between items-center text-sm p-2 bg-white border border-gray-100 rounded shadow-sm">
                    <span class="font-medium text-gray-700">${medal} ${name}</span>
                    <span class="font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded text-xs">${qty} units</span>
                </li>`;
        });

        html += `   </ul>
                </div>
            </div>`;
        
        resDiv.innerHTML = html;

    } catch(e) {
        console.error(e);
        resDiv.innerHTML = '<div class="text-red-500">Error generating report.</div>';
    }
}

// Global Exports
window.loadBillingHistory = loadBillingHistory;
window.deleteBillTransaction = deleteBillTransaction;