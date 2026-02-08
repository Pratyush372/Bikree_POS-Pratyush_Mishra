// js/billing.js - PRO VERSION (With Dispatch & Safety Lock)

let cart = [];
let isProcessing = false; // PREVENTS DOUBLE CLICKING


let currentBillCustomer = null; 

function togglePaymentMode() {
    const mode = document.getElementById('billPaymentType').value;
    document.getElementById('divCommitDate').classList.toggle('hidden', mode === 'full');
    document.getElementById('divPaidAmount').classList.toggle('hidden', mode !== 'partial');
    checkCreditLimit();
}

async function fetchCustomerForBill() {
    const idInput = document.getElementById('billCustId');
    const id = idInput.value.trim();
    if (!id) return;

    document.getElementById('billCustName').value = "Searching...";
    
    const customer = await getCustomerById(id);
    
    if (customer) {
        const txns = await getCustomerTransactions(id);
        const health = calculateCreditHealth(customer, txns);
        currentBillCustomer = { ...customer, creditLimit: health.limit };

        document.getElementById('billCustName').value = customer.name;
        document.getElementById('billCustMobile').value = customer.mobile;
        idInput.classList.add('bg-green-100');
        setTimeout(() => idInput.classList.remove('bg-green-100'), 1000);
        checkCreditLimit();
    } else {
        document.getElementById('billCustName').value = "";
        document.getElementById('billCustMobile').value = "";
        alert("Customer ID not found!");
        idInput.value = ""; 
        currentBillCustomer = null;
    }
}

function checkCreditLimit() {
    if (!currentBillCustomer) return;
    const total = Number(document.getElementById('billGrandTotal').innerText);
    const mode = document.getElementById('billPaymentType').value;
    let addedDebt = 0;

    if (mode === 'udhar') addedDebt = total;
    if (mode === 'partial') addedDebt = total - Number(document.getElementById('billPaidNow').value);

    const currentDebt = currentBillCustomer.balance < 0 ? Math.abs(currentBillCustomer.balance) : 0;
    const isOver = (currentDebt + addedDebt) > currentBillCustomer.creditLimit;

    const warn = document.getElementById('creditLimitWarning');
    if (isOver) {
        warn.classList.remove('hidden');
        warn.classList.add('flex');
        warn.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> Limit: ₹${currentBillCustomer.creditLimit} | New Debt: ₹${currentDebt + addedDebt}`;
    } else {
        warn.classList.add('hidden');
        warn.classList.remove('flex');
    }
}

// Hook into render
const oldRender = renderBillTable;
renderBillTable = function() { oldRender(); checkCreditLimit(); };
async function findItemByBarcode() {
    const db = firebase.firestore();
    const code = document.getElementById('billBarcode').value;
    
    if(!code) return;

    const snap = await db.collection('items').where('barcode', '==', code).get();
    
    if(!snap.empty) {
        const i = snap.docs[0].data();
        document.getElementById('billItemName').value = i.name;
        document.getElementById('billItemPrice').value = i.price;
        document.getElementById('billItemQty').focus();
    } else { 
        showToast("Item Not Found", "error");
        document.getElementById('billBarcode').value = '';
    }
}

function addToBill() {
    const code = document.getElementById('billBarcode').value;
    const name = document.getElementById('billItemName').value;
    if(!name) return;
    
    const price = Number(document.getElementById('billItemPrice').value);
    const qty = Number(document.getElementById('billItemQty').value);
    const total = price * qty;
    
    // Add to cart
    cart.push({barcode: code, name, price, qty, total});
    renderBillTable();
    
    // Reset Inputs
    document.getElementById('billBarcode').value = ''; 
    document.getElementById('billItemName').value = '';
    document.getElementById('billItemPrice').value = '';
    document.getElementById('billItemQty').value = '1';
    document.getElementById('billBarcode').focus();
}

function renderBillTable() {
    const tbody = document.getElementById('billTableBody');
    tbody.innerHTML = ''; 
    let sub = 0;
    
    cart.forEach((c, idx) => {
        sub += c.total;
        tbody.innerHTML += `
            <tr class="border-b text-sm">
                <td class="p-3">${c.name}</td>
                <td class="p-3">₹${c.price}</td>
                <td class="p-3 text-center">${c.qty}</td>
                <td class="p-3 font-bold">₹${c.total}</td>
                <td class="p-3 text-red-500 cursor-pointer" onclick="removeFromCart(${idx})"><i class="fa-solid fa-xmark"></i></td>
            </tr>`;
    });
    // --- FORMAL GST CALCULATION ---
    const isGst = document.getElementById('gstToggle').checked;
    const detailsBox = document.getElementById('gstDetails');
    
    if (isGst) {
        // Show breakdown box
        if(detailsBox) {
            detailsBox.classList.remove('hidden');
            detailsBox.classList.add('flex');
        }

        const gstAmt = sub * 0.18;
        const halfTax = gstAmt / 2;
        const finalTotal = Math.round(sub + gstAmt);

        // Fill the specific rows
        if(document.getElementById('dispSub')) document.getElementById('dispSub').innerText = sub;
        if(document.getElementById('dispCGST')) document.getElementById('dispCGST').innerText = halfTax.toFixed(2);
        if(document.getElementById('dispSGST')) document.getElementById('dispSGST').innerText = halfTax.toFixed(2);
        
        document.getElementById('billGrandTotal').innerText = finalTotal;
    } else {
        // Hide breakdown box
        if(detailsBox) {
            detailsBox.classList.add('hidden');
            detailsBox.classList.remove('flex');
        }
        document.getElementById('billGrandTotal').innerText = sub;
    }
}

function removeFromCart(idx) {
    cart.splice(idx, 1);
    renderBillTable();
}

// PASTE THIS IN PLACE OF 'finalizeBill'
// js/billing.js

async function processTransaction(shouldPrint) {
    if(cart.length === 0) return showToast("Cart is empty!", "warning");
    if(isProcessing) return; 

    // VALIDATION
    const mode = document.getElementById('billPaymentType').value;
    const commitDate = document.getElementById('billCommitDate').value;
    const paidNow = Number(document.getElementById('billPaidNow').value);
    const total = Number(document.getElementById('billGrandTotal').innerText);

    if ((mode === 'udhar' || mode === 'partial') && !commitDate) {
        return showToast("⚠️ Please select a Commitment Date", "error");
    }

    isProcessing = true; 
    showToast(shouldPrint ? "Printing..." : "Dispatching...", "info");

    const db = firebase.firestore();
    const cust = document.getElementById('billCustName').value || "Walk-in";
    const custId = document.getElementById('billCustId').value.trim();

    try {
        // STOCK CHECK
        for (const item of cart) {
             const snap = await db.collection('items').where('barcode', '==', item.barcode).get();
             if (snap.empty) throw new Error(`Item "${item.name}" not found.`);
             if (snap.docs[0].data().qty < Number(item.qty)) throw new Error(`STOCK ERROR: "${item.name}" low stock.`);
        }

        // DEDUCT STOCK
        for (const item of cart) {
            const snap = await db.collection('items').where('barcode', '==', item.barcode).get();
            if(!snap.empty) await snap.docs[0].ref.update({ qty: firebase.firestore.FieldValue.increment(-Number(item.qty)) });
        }

        // SAVE GLOBAL BILL
        await db.collection('bills').add({
            cust: cust, items: cart, total: total, 
            date: new Date().toISOString(), timestamp: Date.now(),
            type: shouldPrint ? 'Print' : 'Dispatch'
        });

        // SAVE CUSTOMER LEDGER
        if (custId) {
            if (mode === 'full') {
                await addCustomerTransaction(custId, total, 'bill', cart, null);
                await addCustomerTransaction(custId, total, 'payment', "Paid Instantly", null);
            } else if (mode === 'udhar') {
                await addCustomerTransaction(custId, total, 'bill', cart, commitDate);
            } else if (mode === 'partial') {
                await addCustomerTransaction(custId, total, 'bill', cart, commitDate);
                if(paidNow > 0) await addCustomerTransaction(custId, paidNow, 'payment', "Partial Payment", null);
            }
        }

        showToast("Success!", "success");
        if(shouldPrint) printReceipt(cust, total);

        // CLEANUP
        cart = []; renderBillTable();
        document.getElementById('billCustId').value = '';
        document.getElementById('billCustName').value = '';
        document.getElementById('billCustMobile').value = '';
        document.getElementById('billPaymentType').value = 'full';
        togglePaymentMode();

        if(window.loadItems) window.loadItems(); 
        if(typeof loadDashboardStats === 'function') loadDashboardStats();

    } catch(e) {
        alert(e.message); 
    } finally {
        isProcessing = false; 
    }
}

// REPLACE THE EXISTING printReceipt FUNCTION WITH THIS:

function printReceipt(custName, billTotal) {
    // 1. Basic Info
    const invoiceId = "INV-" + Math.floor(100000 + Math.random() * 900000);
    const now = new Date();
    document.getElementById('prtBillId').innerText = invoiceId;
    document.getElementById('prtDate').innerText = now.toLocaleString();
    
    // 2. Customer Info
    document.getElementById('prtCustName').innerText = custName || "Walk-in Customer";
    const mobileVal = document.getElementById('billCustMobile').value;
    document.getElementById('prtCustMobile').innerText = mobileVal ? "+91 " + mobileVal : "";

    // 3. Render Items
    const tbody = document.getElementById('prtBody');
    tbody.innerHTML = cart.map(c => `
        <tr class="border-b border-slate-50">
            <td class="py-2 pl-4 font-bold text-slate-700">${c.name}</td>
            <td class="py-2 text-center text-slate-500">${c.qty}</td>
            <td class="py-2 text-right text-slate-500">₹${c.price}</td>
            <td class="py-2 pr-4 text-right font-bold text-slate-900">₹${c.total}</td>
        </tr>
    `).join('');

    // --- 4. THE SMART LEDGER MATH ---
    
    // A. Get Old Balance (From the variable we saved earlier)
    // Note: currentBillCustomer.balance includes DEBT as Negative.
    // We want to show "Old Pending" as a Positive number for the receipt math.
    let oldBalance = 0;
    if (currentBillCustomer && currentBillCustomer.balance < 0) {
        oldBalance = Math.abs(currentBillCustomer.balance);
    }
    // If they had an Advance (Positive balance), we treat it as 0 debt or subtract it.
    // For simplicity in a hardware store: Old Debt is what matters.

    // B. Calculate "Paid Now"
    const mode = document.getElementById('billPaymentType').value;
    let paidNow = 0;

    if (mode === 'full') paidNow = billTotal;
    else if (mode === 'partial') paidNow = Number(document.getElementById('billPaidNow').value);
    else paidNow = 0; // Udhar

    // C. Calculate Final Outstanding
    const netOutstanding = oldBalance + billTotal - paidNow;

    // 5. Fill The Ledger Box
    document.getElementById('prtTotal').innerText = billTotal;
    document.getElementById('prtOldBal').innerText = oldBalance;
    document.getElementById('prtPaid').innerText = paidNow;
    document.getElementById('prtFinalDue').innerText = netOutstanding;

    // 6. Set Badge (Visual Status)
    const badge = document.getElementById('prtBadge');
    if (mode === 'full') {
        badge.innerText = "PAID";
        badge.className = "inline-block px-3 py-1 rounded border-2 font-black uppercase text-xs mb-2 border-green-600 text-green-600 bg-green-50";
    } else if (mode === 'udhar') {
        badge.innerText = "UNPAID / CREDIT";
        badge.className = "inline-block px-3 py-1 rounded border-2 font-black uppercase text-xs mb-2 border-red-600 text-red-600 bg-red-50";
    } else {
        badge.innerText = "PARTIAL";
        badge.className = "inline-block px-3 py-1 rounded border-2 font-black uppercase text-xs mb-2 border-yellow-600 text-yellow-600 bg-yellow-50";
    }

    // 7. Print
    window.print();
}
// ==========================================
// SAFE SCANNER LOGIC (Paste at bottom)
// ==========================================
let activeScanField = ""; 

function startMobileScan(fieldId) {
    activeScanField = fieldId;
    // Show a simple toast or alert
    if(typeof showToast === 'function') showToast("📱 Open Scanner on Phone", "info");
    else alert("📱 Open Scanner on Phone");
}

// We use 'scannerDB' to avoid conflict with 'db' or 'custDB'
const scannerDB = firebase.firestore(); 

scannerDB.collection('system').doc('scanner').onSnapshot((doc) => {
    if (doc.exists && activeScanField) {
        const data = doc.data();
        const now = Date.now();
        const scanTime = data.timestamp ? data.timestamp.toMillis() : 0;

        // Only accept scans from the last 5 seconds
        if (now - scanTime < 5000) {
            const field = document.getElementById(activeScanField);
            if(field) {
                field.value = data.code;
                
                // Trigger the correct function based on what we scanned
                if (activeScanField === 'billCustId') fetchCustomerForBill();
                if (activeScanField === 'billBarcode') findItemByBarcode();
                
                // Visual Success Flash
                field.style.backgroundColor = "#dcfce7"; 
                setTimeout(() => field.style.backgroundColor = "", 1000);
            }
            activeScanField = ""; // Reset
        }
    }
});