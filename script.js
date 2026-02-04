let currentE = 0.05;
let myChart = null;
let serverChart = null;
let regressionModel = { slope: 0, intercept: 0 };
let historyStorage = JSON.parse(localStorage.getItem('research_history_v4')) || [];

document.addEventListener('DOMContentLoaded', () => {
    addLog("Sistem Terintegrasi v4.5 Siap.");
    initChart();
    renderHistoryTable();
    setupNavigation();
});

// --- LOGIKA SLOVIN & STATISTIK ---
function selectE(val) {
    currentE = val;
    document.querySelectorAll('.e-chip').forEach(c => c.classList.remove('active'));
    if(event.target.classList.contains('e-chip')) event.target.classList.add('active');
    document.getElementById('e-slider').value = val;
    calculateEverything();
}

document.getElementById('e-slider').addEventListener('input', (e) => {
    currentE = parseFloat(e.target.value);
    calculateEverything();
});

function calculateEverything() {
    const N = parseInt(document.getElementById('pop-size').value);
    if (!N || N < 1) return;

    const nSlovin = Math.ceil(N / (1 + (N * Math.pow(currentE, 2))));
    const chi = 3.841; // Conf 95%
    const nKrejcie = Math.ceil((chi * N * 0.25) / (Math.pow(0.05, 2) * (N - 1) + (chi * 0.25)));
    const nIsaac = Math.ceil((chi * N * 0.25) / (Math.pow(currentE, 2) * (N - 1) + (chi * 0.25)));

    updateUI(N, nSlovin);
    updateCompare(nSlovin, nKrejcie, nIsaac);
    saveRecord(N, currentE, nSlovin);
    updateChart(N, nSlovin);
}

function updateUI(N, n) {
    document.getElementById('n-val').innerText = n.toLocaleString('id-ID');
    document.getElementById('power-val').innerText = (100 - (currentE * 100)).toFixed(0) + "%";
    const ratio = ((n / N) * 100).toFixed(2);
    document.getElementById('ratio-val').innerText = ratio + "%";
    document.getElementById('n-progress').style.width = ratio + "%";
}

function updateCompare(s, k, i) {
    document.getElementById('comp-slovin').innerText = s.toLocaleString();
    document.getElementById('comp-krejcie').innerText = k.toLocaleString();
    document.getElementById('comp-isaac').innerText = i.toLocaleString();
}

// --- LOGIKA REGRESI LINEAR (SERVER) ---
function trainServerModel() {
    // Menghapus spasi tambahan agar tidak error saat dikonversi ke angka
    const xRaw = document.getElementById('server-users').value;
    const yRaw = document.getElementById('server-latency').value;

    if (!xRaw || !yRaw) {
        addLog("Error: Data X atau Y tidak boleh kosong!");
        alert("Mohon isi data X dan Y terlebih dahulu.");
        return;
    }

    const xInput = xRaw.split(',').map(item => parseFloat(item.trim()));
    const yInput = yRaw.split(',').map(item => parseFloat(item.trim()));

    // Validasi dasar
    if (xInput.some(isNaN) || yInput.some(isNaN)) {
        addLog("Error: Ada karakter non-angka di input Anda.");
        return;
    }

    if (xInput.length !== yInput.length || xInput.length < 2) {
        addLog("Error: Jumlah data X dan Y harus sama (minimal 2 data).");
        return;
    }

    // Perhitungan Statistik
    const n = xInput.length;
    let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;

    for (let i = 0; i < n; i++) {
        sumX += xInput[i];
        sumY += yInput[i];
        sumXY += xInput[i] * yInput[i];
        sumX2 += xInput[i] * xInput[i];
    }

    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;
    regressionModel = { slope, intercept };

    // Update Tampilan
    document.getElementById('server-formula').innerText = `Y = ${intercept.toFixed(2)} + (${slope.toFixed(4)} * X)`;
    
    const predictionBox = document.getElementById('prediction-box');
    if (predictionBox) predictionBox.classList.remove('hidden');

    addLog("Model Regresi Server Berhasil Dibangun.");
    updateServerChart(xInput, yInput, slope, intercept);
}

function predictLatency() {
    const newUser = parseFloat(document.getElementById('input-new-user').value);
    if (isNaN(newUser)) return;
    const result = regressionModel.intercept + (regressionModel.slope * newUser);
    document.getElementById('prediction-result').innerHTML = `Estimasi: <span class="text-emerald-400">${result.toFixed(2)} ms</span>`;
}

function updateServerChart(xData, yData, slope, intercept) {
    const ctx = document.getElementById('serverChart').getContext('2d');
    const minX = Math.min(...xData);
    const maxX = Math.max(...xData);
    const regressionLine = [{ x: minX, y: intercept + slope * minX }, { x: maxX, y: intercept + slope * maxX }];

    if (serverChart) serverChart.destroy();
    serverChart = new Chart(ctx, {
        type: 'scatter',
        data: {
            datasets: [
                { label: 'Data Riwayat', data: xData.map((x, i) => ({ x: x, y: yData[i] })), backgroundColor: '#3b82f6' },
                { label: 'Garis Tren', data: regressionLine, type: 'line', borderColor: '#10b981', fill: false, pointRadius: 0 }
            ]
        },
        options: { maintainAspectRatio: false, scales: { x: { grid: { color: '#1e293b' } }, y: { grid: { color: '#1e293b' } } } }
    });
}

// --- UTILITY & NAVIGASI ---
function setupNavigation() {
    document.querySelectorAll('.nav-icon[data-target]').forEach(btn => {
        btn.addEventListener('click', () => {
            const target = btn.getAttribute('data-target');
            document.querySelectorAll('.tab-content').forEach(tab => tab.classList.add('hidden'));
            document.getElementById(target).classList.remove('hidden');
            document.querySelectorAll('.nav-icon').forEach(i => i.classList.remove('active'));
            btn.classList.add('active');
        });
    });
}

function saveRecord(N, e, n) {
    const record = { waktu: new Date().toLocaleTimeString(), populasi: N, error: (e * 100) + "%", hasil: n, status: e <= 0.05 ? 'Optimal' : 'Risiko' };
    if(historyStorage.length > 0 && historyStorage[0].populasi === N && historyStorage[0].error === record.error) return;
    historyStorage.unshift(record);
    if(historyStorage.length > 10) historyStorage.pop();
    localStorage.setItem('research_history_v4', JSON.stringify(historyStorage));
    renderHistoryTable();
}

function renderHistoryTable() {
    const body = document.getElementById('history-table-body');
    if(!body) return;
    body.innerHTML = historyStorage.map(item => `
        <tr class="border-b border-slate-800/50">
            <td class="py-3 text-slate-500">${item.waktu}</td>
            <td>${item.populasi}</td>
            <td>${item.error}</td>
            <td class="text-blue-400 font-bold">${item.hasil}</td>
            <td><span class="px-2 py-0.5 rounded ${item.status === 'Optimal' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}">${item.status}</span></td>
        </tr>
    `).join('');
}

function initChart() {
    const ctx = document.getElementById('slovinMasterChart').getContext('2d');
    myChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Sisa Populasi', 'Sampel Terpilih'],
            datasets: [{ 
                data: [100, 0], 
                backgroundColor: ['#1e293b', '#3b82f6'], 
                borderWidth: 0 
            }]
        },
        options: {
            maintainAspectRatio: false, // WAJIB FALSE agar mengikuti CSS
            cutout: '85%',              // Membuat garis lingkaran tipis
            plugins: { 
                legend: { 
                    position: 'bottom', 
                    labels: { color: '#64748b', font: { size: 10 }, padding: 15 } 
                } 
            }
        }
    });
}

function updateChart(N, n) {
    myChart.data.datasets[0].data = [N - n, n];
    myChart.update();
}

function clearHistory() {
    historyStorage = [];
    localStorage.removeItem('research_history_v4');
    renderHistoryTable();
    addLog("Riwayat dihapus.");
}

function addLog(msg) {
    const logs = document.getElementById('logs');
    if(!logs) return;
    const p = document.createElement('p');
    p.innerHTML = `<span class="text-slate-600">[${new Date().toLocaleTimeString()}]</span> ${msg}`;
    logs.prepend(p);
}

function changeTheme(color) {
    document.documentElement.style.setProperty('--primary', color);
}