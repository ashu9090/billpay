// ==========================================================================
// BillPay & WorkLog - Core Application Logic
// ==========================================================================

let trackerData = JSON.parse(localStorage.getItem('workTracker')) || [];
let editingIndex = null;
let savedPrice = JSON.parse(localStorage.getItem('savedPrice')) || null;

// Automate Modal State
let automateDaysState = [];
let activePreset = 'sundays-off';

const DEFAULT_PAGE_TITLE = document.title;

function getInvoicePdfTitle() {
    const now = new Date();
    const monthName = now.toLocaleDateString('en-US', { month: 'long' });
    const day = String(now.getDate()).padStart(2, '0');
    return `${monthName} ${day} Invoice Bill`;
}

// --- NAVIGATION ---
function showSection(sectionId) {
    const trackerSec = document.getElementById('tracker-section');
    const pdfSec = document.getElementById('pdf-section');
    const navTrackerBtn = document.getElementById('nav-tracker-btn');
    
    if (sectionId === 'tracker') {
        trackerSec.style.display = 'flex';
        pdfSec.style.display = 'none';
        if (navTrackerBtn) navTrackerBtn.classList.add('active');
        document.title = DEFAULT_PAGE_TITLE;
    } else {
        trackerSec.style.display = 'none';
        pdfSec.style.display = 'block';
        if (navTrackerBtn) navTrackerBtn.classList.remove('active');
        document.title = getInvoicePdfTitle();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// --- HELPER: DATE FORMATTING & METADATA ---
function formatDate(dateString) {
    if (!dateString) return '';
    const dateObj = new Date(dateString + 'T00:00:00');
    const day = String(dateObj.getDate()).padStart(2, '0');
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const year = dateObj.getFullYear();
    return `${day}-${month}-${year}`;
}

function getDayInfo(dateString) {
    if (!dateString) return { dayName: '', type: 'weekday' };
    const dateObj = new Date(dateString + 'T00:00:00');
    const dayOfWeek = dateObj.getDay(); // 0 = Sun, 6 = Sat
    const dayName = dateObj.toLocaleDateString('en-US', { weekday: 'short' });
    
    let type = 'weekday';
    if (dayOfWeek === 0) type = 'sunday';
    else if (dayOfWeek === 6) type = 'saturday';
    
    return { dayName, type };
}

// --- TOAST NOTIFICATIONS (Professional Vector Icons) ---
let toastTimer = null;
function showToast(message, type = 'success') {
    const toast = document.getElementById('toast-notification');
    if (!toast) return;

    const iconSvg = type === 'success'
        ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>'
        : type === 'danger'
        ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>'
        : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>';

    toast.className = `toast-box ${type}`;
    toast.innerHTML = `<span class="toast-icon">${iconSvg}</span> <span>${message}</span>`;
    toast.style.display = 'flex';

    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        toast.style.display = 'none';
    }, 3500);
}

// --- MANUAL TIME ENTRY LOGIC ---
function saveTimeEntry() {
    const dateInput = document.getElementById('track-date');
    const hoursInput = document.getElementById('track-hours');
    const minsInput = document.getElementById('track-mins');

    const date = dateInput.value;
    const hrsInputVal = parseInt(hoursInput.value) || 0;
    const minsInputVal = parseInt(minsInput.value) || 0;

    if (!date) {
        showToast("Please select a date", "danger");
        dateInput.focus();
        return;
    }

    if (hrsInputVal === 0 && minsInputVal === 0) {
        showToast("Please enter working hours or minutes", "danger");
        hoursInput.focus();
        return;
    }

    // Normalize minutes if user entered >= 60 minutes
    const hrs = hrsInputVal + Math.floor(minsInputVal / 60);
    const mins = minsInputVal % 60;

    if (editingIndex !== null) {
        trackerData[editingIndex] = { date, hrs, mins };
        editingIndex = null;
        showToast(`Entry updated successfully (${formatDate(date)})`, "success");
    } else {
        // Check if date already exists
        const existingIdx = trackerData.findIndex(item => item.date === date);
        if (existingIdx !== -1) {
            if (confirm(`An entry for ${formatDate(date)} already exists. Do you want to overwrite it?`)) {
                trackerData[existingIdx] = { date, hrs, mins };
                showToast(`Date ${formatDate(date)} updated`, "success");
            } else {
                return;
            }
        } else {
            trackerData.push({ date, hrs, mins });
            showToast(`New entry saved (${formatDate(date)})`, "success");
        }
    }
    
    // Always keep entries sorted by date
    trackerData.sort((a, b) => a.date.localeCompare(b.date));
    localStorage.setItem('workTracker', JSON.stringify(trackerData));
    
    dateInput.value = '';
    hoursInput.value = '';
    minsInput.value = '';
    
    renderTracker();
}

function renderTracker() {
    const body = document.getElementById('tracker-body');
    const emptyState = document.getElementById('empty-state');
    const entriesBadge = document.getElementById('entries-counter-badge');
    const tableEl = document.getElementById('tracker-table');

    body.innerHTML = '';
    
    // Sort chronologically
    trackerData.sort((a, b) => a.date.localeCompare(b.date));

    if (trackerData.length === 0) {
        if (emptyState) emptyState.style.display = 'block';
        if (tableEl) tableEl.style.display = 'none';
        if (entriesBadge) entriesBadge.innerText = '0 entries';
        
        document.getElementById('total-days').innerHTML = `<strong>Working Days:</strong> 0`;
        document.getElementById('total-hrs').innerHTML = `<strong>0</strong> hrs`;
        document.getElementById('total-mins').innerHTML = `<strong>0</strong> mins`;
        const netEl = document.getElementById('total-net-time');
        if (netEl) netEl.innerHTML = `<strong>Net: 0h 0m</strong>`;

        document.getElementById('final-time-summary').innerText = '00:00';
        const decimalEl = document.getElementById('decimal-time-summary');
        if (decimalEl) decimalEl.innerText = '0.00 Decimal Hours';

        document.getElementById('total-price-display').innerText = '0.00';
        const breakdownEl = document.getElementById('price-calc-breakdown');
        if (breakdownEl) breakdownEl.innerText = '0.00 hrs × ₹0';
        return;
    }

    if (emptyState) emptyState.style.display = 'none';
    if (tableEl) tableEl.style.display = 'table';
    if (entriesBadge) entriesBadge.innerText = `${trackerData.length} entries`;

    let rawH = 0;
    let rawM = 0;
    let totalMinutes = 0;

    trackerData.forEach((item, index) => {
        const h = parseInt(item.hrs) || 0;
        const m = parseInt(item.mins) || 0;
        rawH += h;
        rawM += m;
        totalMinutes += (h * 60) + m;
        
        const dayInfo = getDayInfo(item.date);
        
        body.innerHTML += `
            <tr>
                <td>
                    <div class="date-cell">
                        <span class="day-badge ${dayInfo.type}">${dayInfo.dayName}</span>
                        <span>${formatDate(item.date)}</span>
                    </div>
                </td>
                <td><strong>${h}</strong> hrs</td>
                <td><strong>${m}</strong> mins</td>
                <td class="text-center">
                    <div class="actions-cell">
                        <button class="btn-edit" onclick="editEntry(${index})" title="Edit hours">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                            </svg>
                            <span>Edit</span>
                        </button>
                        <button class="btn-delete" onclick="deleteEntry(${index})" title="Skip / Remove this day">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <polyline points="3 6 5 6 21 6"></polyline>
                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                            </svg>
                            <span>Delete</span>
                        </button>
                    </div>
                </td>
            </tr>`;
    });

    const finalH = Math.floor(totalMinutes / 60);
    const finalM = totalMinutes % 60;
    const totalDecimalHrs = totalMinutes / 60;

    // Column 2 sums hours, Column 3 sums minutes, Column 4 shows Net converted time
    document.getElementById('total-days').innerHTML = `<strong>Working Days:</strong> ${trackerData.length}`;
    document.getElementById('total-hrs').innerHTML = `<strong>${rawH}</strong> hrs`;
    document.getElementById('total-mins').innerHTML = `<strong>${rawM}</strong> mins`;
    const netEl = document.getElementById('total-net-time');
    if (netEl) {
        netEl.innerHTML = `<strong>Net: ${finalH}h ${finalM}m</strong>`;
    }
    
    // Displays e.g. "90:00"
    document.getElementById('final-time-summary').innerText = 
        `${String(finalH).padStart(2, '0')}:${String(finalM).padStart(2, '0')}`;

    // Displays e.g. "90.00 Decimal Hours (90h 00m)"
    const decimalEl = document.getElementById('decimal-time-summary');
    if (decimalEl) {
        decimalEl.innerText = `${totalDecimalHrs.toFixed(2)} Decimal Hours (${finalH}h ${finalM}m)`;
    }
    
    if (savedPrice && document.getElementById('hourly-rate').value === '') {
        document.getElementById('hourly-rate').value = savedPrice.rate;
    }
    
    calculatePrice();
}

function calculatePrice() {
    const rate = parseFloat(document.getElementById('hourly-rate').value) || 0;
    let totalMinutes = 0;

    trackerData.forEach(item => {
        const h = parseInt(item.hrs) || 0;
        const m = parseInt(item.mins) || 0;
        totalMinutes += (h * 60) + m;
    });

    const totalDecimalHrs = totalMinutes / 60;
    const totalPrice = totalDecimalHrs * rate;

    // Formatted with commas and 2 decimals: e.g. "20,700.00"
    const formattedPrice = totalPrice.toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

    document.getElementById('total-price-display').innerText = formattedPrice;

    const breakdownEl = document.getElementById('price-calc-breakdown');
    if (breakdownEl) {
        breakdownEl.innerText = `${totalDecimalHrs.toFixed(2)} hrs × ₹${rate.toFixed(2)}`;
    }
}

function deleteEntry(index) {
    const item = trackerData[index];
    const dateFormatted = formatDate(item.date);
    
    if (confirm(`Do you want to delete/skip the entry for ${dateFormatted}?`)) {
        trackerData.splice(index, 1);
        localStorage.setItem('workTracker', JSON.stringify(trackerData));
        renderTracker();
        showToast(`Removed entry for ${dateFormatted}`, "info");
    }
}

function editEntry(index) {
    const item = trackerData[index];
    document.getElementById('track-date').value = item.date;
    document.getElementById('track-hours').value = item.hrs;
    document.getElementById('track-mins').value = item.mins;
    editingIndex = index;
    
    document.querySelector('.input-card').scrollIntoView({ behavior: 'smooth' });
    showToast(`Editing ${formatDate(item.date)}. Change hours/mins and click Save.`, "info");
}

function savePrice() {
    const rate = parseFloat(document.getElementById('hourly-rate').value) || 0;
    if (rate <= 0) {
        showToast("Please enter a valid rate", "danger");
        return;
    }
    
    let totalMinutes = 0;
    trackerData.forEach(item => {
        const h = parseInt(item.hrs) || 0;
        const m = parseInt(item.mins) || 0;
        totalMinutes += (h * 60) + m;
    });

    const totalDecimalHrs = totalMinutes / 60;
    const totalPrice = totalDecimalHrs * rate;
    
    savedPrice = { rate, totalPrice };
    localStorage.setItem('savedPrice', JSON.stringify(savedPrice));
    showToast(`Hourly Rate (₹${rate}) saved successfully.`, "success");
}

function resetAllData() {
    if (confirm("Warning: Are you sure you want to clear all logged time entries?")) {
        trackerData = [];
        localStorage.removeItem('workTracker');
        localStorage.removeItem('savedPrice');
        savedPrice = null;
        document.getElementById('hourly-rate').value = '';
        renderTracker();
        showToast("All data cleared successfully.", "info");
    }
}

// ==========================================================================
// AUTOMATE MONTH LOGIC
// ==========================================================================

function openAutomateModal() {
    const modal = document.getElementById('automate-modal');
    modal.style.display = 'flex';

    const monthInput = document.getElementById('auto-month');
    
    // If not already set, default to latest entry's month or current month
    if (!monthInput.value) {
        if (trackerData.length > 0) {
            const latestDate = trackerData[trackerData.length - 1].date;
            monthInput.value = latestDate.slice(0, 7);
        } else {
            const today = new Date();
            const yyyy = today.getFullYear();
            const mm = String(today.getMonth() + 1).padStart(2, '0');
            monthInput.value = `${yyyy}-${mm}`;
        }
    }

    initAutomateDaysGrid();
}

function closeAutomateModal() {
    const modal = document.getElementById('automate-modal');
    modal.style.display = 'none';
}

function handleModalBackdropClick(event) {
    if (event.target.id === 'automate-modal') {
        closeAutomateModal();
    }
}

function onAutoMonthChange() {
    initAutomateDaysGrid();
}

function initAutomateDaysGrid() {
    const monthVal = document.getElementById('auto-month').value;
    if (!monthVal) return;

    const parts = monthVal.split('-');
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10);

    // Number of days in selected month
    const totalDaysInMonth = new Date(year, month, 0).getDate();

    automateDaysState = [];

    for (let dayNum = 1; dayNum <= totalDaysInMonth; dayNum++) {
        const dayStr = String(dayNum).padStart(2, '0');
        const monthStr = String(month).padStart(2, '0');
        const dateStr = `${year}-${monthStr}-${dayStr}`;
        const dateObj = new Date(year, month - 1, dayNum);
        const dayOfWeek = dateObj.getDay(); // 0 = Sun, 6 = Sat
        const dayName = dateObj.toLocaleDateString('en-US', { weekday: 'short' });

        // Apply current preset filter
        let isSkipped = false;
        if (activePreset === 'sundays-off' && dayOfWeek === 0) {
            isSkipped = true;
        } else if (activePreset === 'weekends-off' && (dayOfWeek === 0 || dayOfWeek === 6)) {
            isSkipped = true;
        } else if (activePreset === 'clear-all') {
            isSkipped = true;
        }

        automateDaysState.push({
            dayNum,
            dateStr,
            dayOfWeek,
            dayName,
            isSkipped
        });
    }

    renderDaysGrid();
    updateAutoSummary();
}

function renderDaysGrid() {
    const container = document.getElementById('days-grid-container');
    if (!container) return;

    container.innerHTML = '';

    automateDaysState.forEach((day, index) => {
        const card = document.createElement('div');
        card.className = `day-card ${day.isSkipped ? 'is-skipped' : ''}`;
        card.title = day.isSkipped ? `Click to include ${day.dateStr}` : `Click to skip ${day.dateStr} (Off Day)`;
        card.onclick = () => toggleDaySkip(index);

        card.innerHTML = `
            <span class="day-name">${day.dayName}</span>
            <span class="day-num">${String(day.dayNum).padStart(2, '0')}</span>
            <span class="day-status">${day.isSkipped ? 'OFF' : 'WORK'}</span>
        `;

        container.appendChild(card);
    });
}

function toggleDaySkip(index) {
    if (!automateDaysState[index]) return;
    
    // Toggle skipped state
    automateDaysState[index].isSkipped = !automateDaysState[index].isSkipped;
    
    // Custom change means preset is now custom
    document.querySelectorAll('.preset-btn').forEach(btn => btn.classList.remove('active'));

    renderDaysGrid();
    updateAutoSummary();
}

function applyPreset(preset) {
    activePreset = preset;

    // Update preset button active class
    const buttons = {
        'sundays-off': 'preset-sun',
        'weekends-off': 'preset-sat-sun',
        'all-days': 'preset-all',
        'clear-all': 'preset-clear'
    };

    document.querySelectorAll('.preset-btn').forEach(btn => btn.classList.remove('active'));
    const targetBtn = document.getElementById(buttons[preset]);
    if (targetBtn) targetBtn.classList.add('active');

    // Update days in state
    automateDaysState.forEach(day => {
        if (preset === 'sundays-off') {
            day.isSkipped = (day.dayOfWeek === 0);
        } else if (preset === 'weekends-off') {
            day.isSkipped = (day.dayOfWeek === 0 || day.dayOfWeek === 6);
        } else if (preset === 'all-days') {
            day.isSkipped = false;
        } else if (preset === 'clear-all') {
            day.isSkipped = true;
        }
    });

    renderDaysGrid();
    updateAutoSummary();
}

function updateAutoSummary() {
    const dailyHrs = parseInt(document.getElementById('auto-daily-hours').value) || 0;
    const dailyMins = parseInt(document.getElementById('auto-daily-mins').value) || 0;

    const totalDays = automateDaysState.length;
    const workingDays = automateDaysState.filter(d => !d.isSkipped).length;
    const skippedDays = totalDays - workingDays;

    const totalMinutes = workingDays * (dailyHrs * 60 + dailyMins);
    const estH = Math.floor(totalMinutes / 60);
    const estM = totalMinutes % 60;

    document.getElementById('auto-stat-total').innerText = totalDays;
    document.getElementById('auto-stat-work').innerText = workingDays;
    document.getElementById('auto-stat-skipped').innerText = skippedDays;
    const estDecimal = (totalMinutes / 60).toFixed(2);
    document.getElementById('auto-stat-hours').innerText = `${estH}h ${estM}m (${estDecimal}h)`;
}

function executeAutomateGeneration() {
    const monthVal = document.getElementById('auto-month').value;
    const dailyHrs = parseInt(document.getElementById('auto-daily-hours').value) || 0;
    const dailyMins = parseInt(document.getElementById('auto-daily-mins').value) || 0;

    if (!monthVal) {
        showToast("Please select a month", "danger");
        return;
    }

    if (dailyHrs === 0 && dailyMins === 0) {
        showToast("Please enter daily hours or minutes", "danger");
        document.getElementById('auto-daily-hours').focus();
        return;
    }

    const workingDays = automateDaysState.filter(d => !d.isSkipped);
    if (workingDays.length === 0) {
        showToast("No working days selected. Please select at least 1 day.", "danger");
        return;
    }

    // Determine generation mode: replace-month or append
    const mode = document.querySelector('input[name="auto-mode"]:checked').value;

    if (mode === 'replace-month') {
        // Remove existing entries that belong to this month
        trackerData = trackerData.filter(item => !item.date.startsWith(monthVal));
    }

    // Create entries for working days
    workingDays.forEach(day => {
        // If append mode, check if date already exists and overwrite it
        const existIdx = trackerData.findIndex(item => item.date === day.dateStr);
        if (existIdx !== -1) {
            trackerData[existIdx] = { date: day.dateStr, hrs: dailyHrs, mins: dailyMins };
        } else {
            trackerData.push({ date: day.dateStr, hrs: dailyHrs, mins: dailyMins });
        }
    });

    // Sort chronologically
    trackerData.sort((a, b) => a.date.localeCompare(b.date));
    localStorage.setItem('workTracker', JSON.stringify(trackerData));

    closeAutomateModal();
    renderTracker();

    showToast(`Successfully auto-generated ${workingDays.length} working days.`, "success");
}

// ==========================================================================
// PDF INVOICE LOGIC (Preserving exact Ashish Sharma / ISITWA Invoice)
// ==========================================================================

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

function goToPDF() {
    showSection('pdf');
    renderPDFContent();
    setupInvoiceDateFields();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderPDFContent() {
    const content = document.getElementById('pdf-content-area');
    const rate = parseFloat(document.getElementById('hourly-rate').value) || 0;

    let html = `<table class="pdf-table">
                <thead>
                    <tr>
                        <th>Date</th>
                        <th>Hours</th>
                        <th>Minutes</th>
                    </tr>
                </thead>
                <tbody>`;
    
    let rawH = 0;
    let rawM = 0;
    let totalMinutes = 0;

    trackerData.forEach(item => {
        const h = parseInt(item.hrs) || 0;
        const m = parseInt(item.mins) || 0;
        rawH += h; 
        rawM += m;
        totalMinutes += (h * 60) + m;
        const label = formatDate(item.date);
        html += `<tr><td>${label}</td><td>${h}</td><td>${m}</td></tr>`;
    });

    const finalTotalH = Math.floor(totalMinutes / 60);
    const finalTotalM = totalMinutes % 60;
    const totalDecimalHrs = totalMinutes / 60;
    const grandTotal = totalDecimalHrs * rate;
    const formattedGrandTotal = grandTotal.toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

    html += `</tbody>
             <tfoot>
                <tr style="background: #f8fafc; font-weight: bold;">
                    <td>Total (${trackerData.length} Working Days)</td>
                    <td>${rawH} Hrs</td>
                    <td>${rawM} Mins</td>
                </tr>
             </tfoot>
             </table>`;
             
    html += `
        <div class="pdf-summary" style="margin-top: 25px; text-align: right; border-top: 2px solid #0f172a; padding-top: 14px;">
            <p style="margin: 5px 0;">Total Time: <strong>${finalTotalH}h ${finalTotalM}m</strong> (${totalDecimalHrs.toFixed(2)} billable hours)</p>
            <p style="margin: 5px 0;">Price Per Hour: <strong>₹${rate.toFixed(2)}</strong></p>
            <p style="font-size: 1.35rem; color: #0f172a; margin-top: 10px;"><strong>Grand Total: ₹${formattedGrandTotal}</strong></p>
        </div>`;
    
    content.innerHTML = html;
}

function downloadPDF() {
    document.title = getInvoicePdfTitle();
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

window.addEventListener('beforeprint', () => {
    const pdfSec = document.getElementById('pdf-section');
    if (pdfSec && pdfSec.style.display !== 'none') {
        document.title = getInvoicePdfTitle();
        prepareInvoiceDatesForPrint();
    }
});

window.addEventListener('afterprint', () => {
    const pdfSec = document.getElementById('pdf-section');
    if (pdfSec && pdfSec.style.display !== 'none') {
        restoreInvoiceDatesAfterPrint();
    }
});

function goBackFromPDF() { 
    showSection('tracker'); 
}

// Initial Render on Page Load
renderTracker();