// --- PROFILE & PAYMENT SECTION ---

let currentCustomerId = null; 

// 1. Open Profile (FIXED: Now fetches fresh balance!)
// 1. Open Profile (FINAL VERSION: Shows Profession + Village + Landmark)
async function openCustomerProfile(id, name, oldBalance, mobile) {
    currentCustomerId = id;

    // Switch Views
    document.getElementById('custSectionList').classList.add('hidden');
    document.getElementById('custSectionProfile').classList.remove('hidden');
    document.getElementById('custSectionProfile').classList.add('flex');

    // Initial UI Set (Loading State)
    document.getElementById('profileName').innerText = name;
    document.getElementById('profileId').innerHTML = `ID: #${id} <span class="text-gray-300">...</span>`; 
    document.getElementById('profileTxnList').innerHTML = '<div class="text-center mt-10 text-gray-400"><i class="fa-solid fa-circle-notch fa-spin text-2xl"></i><p>Loading...</p></div>';

    // *** FETCH FRESH DATA ***
    const freshData = await getCustomerById(id);
    const balance = freshData ? freshData.balance : oldBalance;

    // --- NEW: DISPLAY ALL BIO TAGS ---
    const idEl = document.getElementById('profileId');
    let bioHtml = `ID: #${id}`; 

    if (freshData) {
        // 1. Profession Badge (Blue) - e.g. MISTRI
        if (freshData.profession) {
            bioHtml += `<span class="ml-2 bg-blue-50 text-blue-700 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border border-blue-100">
                <i class="fa-solid fa-briefcase mr-1"></i>${freshData.profession}
            </span>`;
        }
        
        // 2. Village Badge (Gray) - e.g. RAMPUR
        if (freshData.village) {
            bioHtml += `<span class="ml-2 bg-slate-100 text-slate-600 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border border-slate-200">
                <i class="fa-solid fa-location-dot mr-1"></i>${freshData.village}
            </span>`;
        }
        
        // 3. Landmark Badge (Purple) - e.g. NEAR TEMPLE
        if (freshData.landmark) {
             bioHtml += `<span class="ml-2 bg-purple-50 text-purple-700 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border border-purple-100">
                <i class="fa-solid fa-map-pin mr-1"></i>${freshData.landmark}
            </span>`;
        }
    }
    idEl.innerHTML = bioHtml; // Inject all badges

    // Update Balance Display
    const balEl = document.getElementById('profileBalance');
    if (balance > 0) {
        balEl.innerText = "+ ₹" + balance; // Advance
        balEl.className = "text-2xl font-bold text-green-600"; 
    } else if (balance < 0) {
        balEl.innerText = "₹" + Math.abs(balance); // Debt
        balEl.className = "text-2xl font-bold text-red-600"; 
    } else {
        balEl.innerText = "₹0";
        balEl.className = "text-2xl font-bold text-gray-800"; 
    }

    // Load Transactions
    const txns = await getCustomerTransactions(id);
    renderTransactionList(txns);
}

function renderTransactionList(txns) {
    const listContainer = document.getElementById('profileTxnList');
    
    if(txns.length === 0) {
        listContainer.innerHTML = '<div class="text-center mt-10 text-gray-400 opacity-50"><i class="fa-solid fa-receipt text-4xl mb-2"></i><p>No transactions yet</p></div>';
        return;
    }

    let html = '';
    txns.forEach(t => {
        const isBill = t.type === 'bill';
        // Red for Bill, Green for Payment
        const color = isBill ? 'text-red-600' : 'text-green-600';
        const border = isBill ? 'border-red-500' : 'border-green-500';
        const bg = isBill ? 'bg-red-50' : 'bg-green-50';
        const icon = isBill ? 'fa-file-invoice' : 'fa-hand-holding-dollar';
        const sign = isBill ? '-' : '+';
        const desc = isBill ? `Bill - ${t.details.length} Items` : `Payment Received`;
        const note = t.details && !isBill ? `<span class="text-xs text-gray-400">(${t.details})</span>` : '';
        
        // --- SMART STATUS LOGIC (Priority: Paid > Partial > Due) ---
        let statusBadge = "";
        
        if (t.status === 'Paid') {
            // GREEN BADGE
            const clearDate = t.clearedDate ? new Date(t.clearedDate).toLocaleDateString() : 'Cleared';
            statusBadge = `<span class="ml-2 text-green-700 bg-green-100 px-2 py-0.5 rounded border border-green-200 text-[10px] uppercase font-bold"><i class="fa-solid fa-check mr-1"></i>Paid on ${clearDate}</span>`;
        } 
        else if (t.status === 'Partial') {
            // YELLOW BADGE
            const pending = t.pending ? `Bal: ₹${t.pending}` : 'Partial';
            statusBadge = `<span class="ml-2 text-yellow-700 bg-yellow-100 px-2 py-0.5 rounded border border-yellow-200 text-[10px] uppercase font-bold"><i class="fa-solid fa-circle-half-stroke mr-1"></i>${pending}</span>`;
        }
        else if (t.dueDate) {
            // ORANGE/RED BADGE (If not paid yet)
            const d = new Date(t.dueDate).toLocaleDateString();
            const isLate = new Date() > new Date(t.dueDate);
            const color = isLate ? "text-red-600 bg-red-50 border-red-100" : "text-orange-600 bg-orange-50 border-orange-100";
            statusBadge = `<span class="ml-2 ${color} px-2 py-0.5 rounded border text-[10px] uppercase font-bold"><i class="fa-regular fa-clock mr-1"></i>Due: ${d}</span>`;
        }

        html += `
            <div class="bg-white p-4 rounded-lg shadow-sm border-l-4 ${border} flex justify-between items-center hover:bg-slate-50 transition">
                <div class="flex items-center gap-3">
                    <div class="w-10 h-10 rounded-full ${bg} flex items-center justify-center ${color}">
                        <i class="fa-solid ${icon}"></i>
                    </div>
                    <div>
                        <p class="font-bold text-gray-800 text-sm">${desc} ${note}</p>
                        <p class="text-[10px] text-gray-400 font-bold uppercase tracking-wider flex items-center mt-1">
                            ${new Date(t.timestamp).toLocaleDateString()} ${statusBadge}
                        </p>
                    </div>
                </div> <div class="text-right">
                    <h3 class="text-lg font-bold ${color}">${sign} ₹${t.amount}</h3>
                </div>
            </div>
        `;
    });
    listContainer.innerHTML = html;
}

function closeCustomerProfile() {
    currentCustomerId = null;
    document.getElementById('custSectionProfile').classList.add('hidden');
    document.getElementById('custSectionProfile').classList.remove('flex');
    document.getElementById('custSectionList').classList.remove('hidden');
    loadCustomerList(); // Refresh main list when going back
}