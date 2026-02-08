/**
 * Adds a transaction (Bill or Payment) to a specific customer
 * @param {string} custId 
 * @param {number} amount 
 * @param {string} type ('bill' or 'payment')
 * @param {any} details (Cart items for bill, or Note for payment)
 */
async function addCustomerTransaction(custId, amount, type, details, dueDate = null) {
    const batch = db.batch();
    const custRef = db.collection('customers').doc(custId);
    const txnRef = custRef.collection('transactions').doc(); 

    const change = type === 'bill' ? -Math.abs(amount) : Math.abs(amount);

    const data = {
        amount: Number(amount),
        type: type, 
        date: new Date().toISOString(),
        timestamp: Date.now(),
        details: details
    };

    if (dueDate) {
        data.dueDate = dueDate;
        data.status = "Unpaid";
    }

    batch.set(txnRef, data);

    batch.update(custRef, {
        balance: firebase.firestore.FieldValue.increment(change),
        lastTransaction: new Date().toISOString()
    });

    await batch.commit();

    // --- TRIGGER FIFO ENGINE ---
    // If we just received a payment, go clear old bills
    if (type === 'payment') {
        await resolveBillsFifo(custId, Number(amount));
    }
}

/**
 * Get all transactions for a customer
 */
async function getCustomerTransactions(custId) {
    const snap = await db.collection('customers').doc(custId)
        .collection('transactions')
        .orderBy('timestamp', 'desc')
        .get();

    return snap.docs.map(doc => doc.data());
}

// --- THE FIFO ENGINE (Auto-Clears Oldest Bills) ---
// --- THE ROBUST FIFO ENGINE ---
async function resolveBillsFifo(custId, paymentAmount) {
    const db = firebase.firestore();
    console.log("Starting FIFO for Payment: ₹" + paymentAmount);

    try {
        // 1. SAFE QUERY: Get ALL transactions (No complex filters to avoid index errors)
        const snapshot = await db.collection('customers').doc(custId).collection('transactions').get();

        if (snapshot.empty) return;

        // 2. MANUAL FILTER & SORT (In Memory)
        // We only want Bills that are NOT 'Paid'. We sort by Date/Time manually.
        let bills = [];
        snapshot.forEach(doc => {
            const data = doc.data();
            // Check if it's a Bill AND not paid
            if (data.type === 'bill' && data.status !== 'Paid') {
                bills.push({ id: doc.id, ref: doc.ref, ...data });
            }
        });

        // Sort Oldest First (Handle missing timestamps by falling back to 0)
        bills.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));

        // 3. DISTRIBUTE MONEY
        let moneyLeft = Number(paymentAmount);
        const batch = db.batch();
        let updatesCount = 0;

        for (const bill of bills) {
            if (moneyLeft <= 0.5) break; // Stop if money runs out (allow tiny fraction error)

            const originalAmount = Math.abs(Number(bill.amount)) || 0;
            const paidSoFar = Number(bill.paidSoFar) || 0;
            const pending = originalAmount - paidSoFar;

            if (pending <= 0) {
                // Already paid but wrong status? Fix it.
                batch.update(bill.ref, { status: 'Paid', pending: 0 });
                continue;
            }

            if (moneyLeft >= pending) {
                // FULLY CLEAR THIS BILL
                batch.update(bill.ref, {
                    status: 'Paid',
                    pending: 0,
                    paidSoFar: originalAmount,
                    clearedDate: new Date().toISOString()
                });
                moneyLeft -= pending;
            } else {
                // PARTIAL PAYMENT
                batch.update(bill.ref, {
                    status: 'Partial',
                    pending: pending - moneyLeft,
                    paidSoFar: paidSoFar + moneyLeft
                });
                moneyLeft = 0;
            }
            updatesCount++;
        }

        // 4. COMMIT & NOTIFY
        if (updatesCount > 0) {
            await batch.commit();
            // Optional: Alert for debugging (You can remove this line later)
            // alert(`FIFO Success! Cleared/Updated ${updatesCount} bills.`);
        }

    } catch (e) {
        console.error("FIFO Error:", e);
        alert("FIFO Logic Failed: " + e.message);
    }
}