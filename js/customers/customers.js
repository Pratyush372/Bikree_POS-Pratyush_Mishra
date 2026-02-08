// js/customers/customers.js - COMPLETE UPDATED VERSION

// Helper: Generate random 5-digit number
function generateRandomId() {
    return Math.floor(10000 + Math.random() * 90000).toString();
}

// --- ADD CUSTOMER MODAL ---
function openAddCustomerModal() {
    const modal = document.getElementById('addCustomerModal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    document.getElementById('newCustId').value = generateRandomId();
    setTimeout(() => document.getElementById('newCustName').focus(), 100);
}

function closeAddCustomerModal() {
    document.getElementById('addCustomerModal').classList.add('hidden');
    document.getElementById('addCustomerModal').classList.remove('flex');
    document.getElementById('newCustName').value = '';
    document.getElementById('newCustMobile').value = '';
}

async function handleSaveCustomer() {
    const id = document.getElementById('newCustId').value;
    const name = document.getElementById('newCustName').value;
    const mobile = document.getElementById('newCustMobile').value;
    
    // NEW FIELDS
    const village = document.getElementById('newCustVillage').value;
    const landmark = document.getElementById('newCustLandmark').value;
    const profession = document.getElementById('newCustProf').value;

    if (!id || !name || !mobile) {
        return alert("Please fill ID, Name and Mobile!");
    }

    const btn = document.getElementById('saveCustBtn');
    btn.innerText = "Saving...";
    btn.disabled = true;

    try {
        // Prepare the enhanced data object
        const newCustomerData = {
            id: id,
            name: name,
            mobile: mobile,
            village: village || "",      // Optional
            landmark: landmark || "",    // Optional
            profession: profession || "", // Optional
            balance: 0,
            createdAt: new Date().toISOString()
        };

        // Save to Database (Using the existing addCustomer function)
        // We assume addCustomer accepts the ID and the Data Object
        await db.collection('customers').doc(id).set(newCustomerData);

        alert("Customer Added Successfully!");
        closeAddCustomerModal();
        loadCustomerList(); // Refresh the list
        
        // Clear Form
        document.getElementById('newCustId').value = "";
        document.getElementById('newCustName').value = "";
        document.getElementById('newCustMobile').value = "";
        document.getElementById('newCustVillage').value = "";
        document.getElementById('newCustLandmark').value = "";
        document.getElementById('newCustProf').value = "";

    } catch (error) {
        console.error(error);
        alert("Error saving customer: " + error.message);
    } finally {
        btn.innerText = "SAVE CUSTOMER DETAILS";
        btn.disabled = false;
    }
}

async function handleDeleteCustomer(id) {
    if(confirm("Are you sure? This cannot be undone.")) {
        const result = await deleteCustomerFromDB(id);
        if(result.success) {
            showToast("Customer Deleted", "success");
            loadCustomerList();
        } else {
            showToast("Error: " + result.error, "error");
        }
    }
}

// --- SCORE LOGIC MODAL ---
function openScoreLogicModal() {
    const modal = document.getElementById('scoreLogicModal');
    if(modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    }
}

function closeScoreLogicModal() {
    const modal = document.getElementById('scoreLogicModal');
    if(modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
}



