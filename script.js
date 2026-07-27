let trackerData = JSON.parse(localStorage.getItem('workTracker')) || [];
let editingIndex = null;
let savedPrice = JSON.parse(localStorage.getItem('savedPrice')) || null;
let generatorData = [];
let currentPDFSource = 'tracker';

function showSection(sectionId) {
    document.getElementById('tracker-section').style.display = sectionId === 'tracker' ? 'block' : 'none';
    document.getElementById('generator-section').style.display = sectionId === 'generator' ? 'block' : 'none';
    document.getElementById('pdf-section').style.display = sectionId === 'pdf' ? 'block' : 'none';
    
    const navBar = document.querySelector('.nav-bar');
    if (navBar) {
        navBar.style.display = sectionId === 'pdf' ? 'none' : 'flex';
    }
}

// --- HELPER: DATE FORMATTER ---
function formatDate(dateString) {
    if (!dateString) return '';
    const dateObj = new Date(dateString + 'T00:00:00');
    const day = String(dateObj.getDate()).padStart(2, '0');
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const year = dateObj.getFullYear();
    return `${day}-${month}-${year}`;
}

// --- TRACKER LOGIC ---
function saveTimeEntry() {
    const date = document.getElementById('track-date').value;
    const hrs = parseInt(document.getElementById('track-hours').value) || 0;
    const mins = parseInt(document.getElementById('track-mins').value) || 0;

    if(!date) return alert("Please select a date");

    if (editingIndex !== null) {
        trackerData[editingIndex] = { date, hrs, mins };
        editingIndex = null;
    } else {
        trackerData.push({ date, hrs, mins });
    }
    
    localStorage.setItem('workTracker', JSON.stringify(trackerData));
    
    document.getElementById('track-date').value = '';
    document.getElementById('track-hours').value = '';
    document.getElementById('track-mins').value = '';
    
    renderTracker();
}

function renderTracker() {
    const body = document.getElementById('tracker-body');
    body.innerHTML = '';
    let rawH = 0;
    let rawM = 0;

    trackerData.forEach((item, index) => {
        rawH += item.hrs;
        rawM += item.mins;
        
        body.innerHTML += `
            <tr>
                <td>${formatDate(item.date)}</td>
                <td>${item.hrs}</td>
                <td>${item.mins}</td>
                <td>
                    <button class="btn-edit" onclick="editEntry(${index})">Edit</button>
                    <button class="btn-delete" onclick="deleteEntry(${index})">Delete</button>
                </td>
            </tr>`;
    });

    let finalH = rawH + Math.floor(rawM / 60);
    let finalM = rawM % 60;

    document.getElementById('total-days').innerText = `Working Days: ${trackerData.length}`;
    document.getElementById('total-hrs').innerText = `Total Hours: ${rawH}`;
    document.getElementById('total-mins').innerText = `Total Minutes: ${rawM}`;
    
    document.getElementById('final-time-summary').innerText = 
        `${String(finalH).padStart(2, '0')}:${String(finalM).padStart(2, '0')}`;
    
    if (savedPrice) {
        document.getElementById('hourly-rate').value = savedPrice.rate;
    }
    
    calculatePrice();
}

function calculatePrice() {
    const rate = parseFloat(document.getElementById('hourly-rate').value) || 0;
    let totalH = 0;
    let totalM = 0;

    trackerData.forEach(item => {
        totalH += item.hrs;
        totalM += item.mins;
    });

    const totalDecimalHrs = totalH + (totalM / 60);
    const totalPrice = totalDecimalHrs * rate;
    document.getElementById('total-price-display').innerText = totalPrice.toFixed(2);
}

function deleteEntry(index) {
    if(confirm("Delete this entry?")) {
        trackerData.splice(index, 1);
        localStorage.setItem('workTracker', JSON.stringify(trackerData));
        renderTracker();
    }
}

function editEntry(index) {
    const item = trackerData[index];
    document.getElementById('track-date').value = item.date;
    document.getElementById('track-hours').value = item.hrs;
    document.getElementById('track-mins').value = item.mins;
    editingIndex = index;
    document.querySelector('.input-card').scrollIntoView({ behavior: 'smooth' });
}

function savePrice() {
    const rate = parseFloat(document.getElementById('hourly-rate').value) || 0;
    if (rate <= 0) return alert("Enter valid rate");
    
    let totalH = 0, totalM = 0;
    trackerData.forEach(item => { totalH += item.hrs; totalM += item.mins; });
    const totalPrice = (totalH + (totalM/60)) * rate;
    
    savedPrice = { rate, totalPrice };
    localStorage.setItem('savedPrice', JSON.stringify(savedPrice));
    alert("Price Saved!");
}

function resetAllData() {
    if(confirm("Clear all data?")) {
        trackerData = [];
        localStorage.removeItem('workTracker');
        localStorage.removeItem('savedPrice');
        savedPrice = null;
        renderTracker();
    }
}

// --- GENERATOR LOGIC ---
function generateWorkLog() {
    const amount = parseFloat(document.getElementById('gen-amount').value);
    const rate = parseFloat(document.getElementById('gen-rate').value);
    const days = parseInt(document.getElementById('gen-days').value, 10);
    let minH = parseFloat(document.getElementById('gen-min-hours').value);
    let maxH = parseFloat(document.getElementById('gen-max-hours').value);
    if (Number.isNaN(minH) || minH <= 0) minH = 3;
    if (Number.isNaN(maxH) || maxH <= 0) maxH = 4;
    if (minH >= maxH) return alert("Maximum hours must be greater than minimum hours");

    if (!amount || !rate || !days || days < 1) return alert("Fill all fields correctly");

    const totalHrsNeeded = amount / rate;
    const minTotal = days * minH;
    const maxTotal = days * maxH;

    if (totalHrsNeeded < minTotal - 1e-6 || totalHrsNeeded > maxTotal + 1e-6) {
        alert(`Amount not possible. Total hours needed: ${totalHrsNeeded.toFixed(2)}h. Allowed: ${minTotal.toFixed(2)}h to ${maxTotal.toFixed(2)}h`);
        return;
    }

    // Distribute total hours across days: start at minH each, add random chunks until exact match
    const dayHours = new Array(days).fill(minH);
    let remaining = totalHrsNeeded - minTotal;
    const cap = maxH - minH;
    let guard = 0;
    while (remaining > 1e-5 && guard < days * 8000) {
        guard++;
        const i = Math.floor(Math.random() * days);
        const room = maxH - dayHours[i];
        if (room <= 1e-9) continue;
        const step = Math.min(room, remaining, 0.2 + Math.random() * 0.45);
        dayHours[i] += step;
        remaining -= step;
    }
    for (let i = 0; i < days && remaining > 1e-5; i++) {
        const room = maxH - dayHours[i];
        const add = Math.min(room, remaining);
        dayHours[i] += add;
        remaining -= add;
    }

    generatorData = [];
    for (let i = 0; i < days; i++) {
        let daily = Math.min(maxH, Math.max(minH, dayHours[i]));
        let h = Math.floor(daily);
        let m = Math.round((daily - h) * 60);
        if (m >= 60) {
            h += Math.floor(m / 60);
            m = m % 60;
        }
        generatorData.push({ day: i + 1, h, m });
    }

    // Exact match: adjust last day by fractional-hour diff
    let sumHrs = generatorData.reduce((acc, d) => acc + d.h + d.m / 60, 0);
    let diff = totalHrsNeeded - sumHrs;
    if (Math.abs(diff) > 1e-6) {
        const last = generatorData[days - 1];
        let lastTotal = last.h + last.m / 60 + diff;
        lastTotal = Math.min(maxH, Math.max(minH, lastTotal));
        last.h = Math.floor(lastTotal);
        last.m = Math.round((lastTotal - last.h) * 60);
        if (last.m >= 60) {
            last.h += Math.floor(last.m / 60);
            last.m = last.m % 60;
        }
    }

    const el = document.getElementById('total-hours-needed');
    if (el) el.textContent = `Total Hours Needed: ${totalHrsNeeded.toFixed(2)}`;

    renderGeneratorTable(amount, rate);
}

function renderGeneratorTable(targetAmount, rate) {
    const body = document.getElementById('gen-body');
    body.innerHTML = '';
    let rawH = 0;
    let rawM = 0;

    generatorData.forEach(item => {
        rawH += item.h;
        rawM += item.m;
        body.innerHTML += `<tr><td>Day ${item.day}</td><td>${item.h}h ${item.m}m</td><td>${item.m}</td></tr>`;
    });

    const totalH = rawH + Math.floor(rawM / 60);
    const totalM = rawM % 60;

    const footer = document.querySelector('#gen-table tfoot');
    footer.innerHTML = `<tr class="footer-row">
        <td><strong>Days: ${generatorData.length}</strong></td>
        <td><strong>Total: ${totalH}h ${totalM}m</strong></td>
        <td><strong>Bill: ₹${Number(targetAmount).toFixed(2)}</strong></td>
    </tr>`;

    document.getElementById('generated-results').style.display = 'block';
}

// --- PDF: invoice date fields (picker → text after select) ---
function applyInvoiceDateUI(id) {
    const input = document.getElementById(id);
    const display = document.getElementById(id + '-display');
    const editBtn = document.getElementById(id + '-edit');
    if (!input || !display || !editBtn) return;

    if (!input.value) {
        input.style.display = 'block';
        display.style.display = 'none';
        editBtn.style.display = 'none';
        display.textContent = '';
        return;
    }
    display.textContent = formatDate(input.value);
    input.style.display = 'none';
    display.style.display = 'inline-block';
    editBtn.style.display = 'inline-block';
}

function editDate(id) {
    const input = document.getElementById(id);
    const display = document.getElementById(id + '-display');
    const editBtn = document.getElementById(id + '-edit');
    if (!input) return;
    input.style.display = 'block';
    if (display) display.style.display = 'none';
    if (editBtn) editBtn.style.display = 'none';
    input.focus();
    if (typeof input.showPicker === 'function') {
        try { input.showPicker(); } catch (e) { /* ignore */ }
    }
}

function setupInvoiceDateFields() {
    ['inv-date', 'inv-due'].forEach((id) => {
        const old = document.getElementById(id);
        if (!old || !old.parentNode) return;
        const fresh = old.cloneNode(true);
        old.parentNode.replaceChild(fresh, old);
        const input = document.getElementById(id);
        const onPick = () => applyInvoiceDateUI(id);
        input.addEventListener('change', onPick);
        input.addEventListener('input', onPick);
    });

    const today = new Date().toISOString().split('T')[0];
    const invDate = document.getElementById('inv-date');
    const invDue = document.getElementById('inv-due');
    if (invDate && !invDate.value) invDate.value = today;
    if (invDue && !invDue.value) invDue.value = today;
    applyInvoiceDateUI('inv-date');
    applyInvoiceDateUI('inv-due');
}

function prepareInvoiceDatesForPrint() {
    ['inv-date', 'inv-due'].forEach((id) => {
        const input = document.getElementById(id);
        const display = document.getElementById(id + '-display');
        const editBtn = document.getElementById(id + '-edit');
        if (!input || !display) return;
        display.textContent = input.value ? formatDate(input.value) : '—';
        input.style.display = 'none';
        display.style.display = 'inline-block';
        if (editBtn) editBtn.style.display = 'none';
    });
}

function restoreInvoiceDatesAfterPrint() {
    applyInvoiceDateUI('inv-date');
    applyInvoiceDateUI('inv-due');
}

// --- PDF LOGIC (UPDATED) ---
function goToPDF(source) {
    currentPDFSource = source;
    showSection('pdf');
    renderPDFContent();
    setupInvoiceDateFields();
}

function renderPDFContent() {
    const content = document.getElementById('pdf-content-area');
    const data = currentPDFSource === 'tracker' ? trackerData : generatorData;
    const rate = currentPDFSource === 'tracker'
        ? (parseFloat(document.getElementById('hourly-rate').value) || 0)
        : (parseFloat(document.getElementById('gen-rate').value) || 0);
    const generatorTargetAmount =
        currentPDFSource === 'generator'
            ? parseFloat(document.getElementById('gen-amount').value) || 0
            : 0;

    let html = `<table class="pdf-table">
                <thead>
                    <tr>
                        <th>Date/Day</th>
                        <th>Hours</th>
                        <th>Minutes</th>
                    </tr>
                </thead>
                <tbody>`;
    
    let tH = 0, tM = 0;
    data.forEach(item => {
        let h = item.hrs !== undefined ? item.hrs : item.h;
        let m = item.mins !== undefined ? item.mins : item.m;
        let label = item.date ? formatDate(item.date) : `Day ${item.day}`;
        tH += h; 
        tM += m;
        html += `<tr><td>${label}</td><td>${h}</td><td>${m}</td></tr>`;
    });

    let finalTotalH = tH + Math.floor(tM / 60);
    let finalTotalM = tM % 60;
    const computedAmt = (finalTotalH + finalTotalM / 60) * rate;
    const grandTotal =
        currentPDFSource === 'generator' && generatorTargetAmount > 0
            ? generatorTargetAmount
            : computedAmt;

    html += `</tbody>
             <tfoot>
                <tr style="background: #f9f9f9; font-weight: bold;">
                    <td>Total</td>
                    <td>${tH} Hrs</td>
                    <td>${tM} Mins</td>
                </tr>
             </tfoot>
             </table>`;
             
    html += `
        <div class="pdf-summary" style="margin-top: 25px; text-align: right; border-top: 1px solid #eee; padding-top: 10px;">
            <p style="margin: 5px 0;">Total Hours: <strong>${finalTotalH}h ${finalTotalM}m</strong></p>
            <p style="margin: 5px 0;">Price Per Hour: <strong>₹${rate.toFixed(2)}</strong></p>
            <p style="font-size: 1.3rem; color: #000; margin-top: 10px;"><strong>Grand Total: ₹${grandTotal.toFixed(2)}</strong></p>
        </div>`;
    
    content.innerHTML = html;
}

function downloadPDF() {
    prepareInvoiceDatesForPrint();
    const afterPrint = () => {
        restoreInvoiceDatesAfterPrint();
        window.removeEventListener('afterprint', afterPrint);
        clearTimeout(fallbackTimer);
    };
    window.addEventListener('afterprint', afterPrint);
    const fallbackTimer = setTimeout(() => {
        restoreInvoiceDatesAfterPrint();
        window.removeEventListener('afterprint', afterPrint);
    }, 2000);
    window.print();
}

function goBackFromPDF() { showSection(currentPDFSource); }

renderTracker();