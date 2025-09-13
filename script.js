// ==========================================================
// USER DASHBOARD SCRIPT - FINAL PROFESSIONAL VERSION
// ==========================================================
// Make sure these are YOUR actual Supabase URL and Key
const supabaseUrl = 'https://bxtmfovxzzogvcxvhwen.supabase.co';
const supabaseKey = 'sb_publishable_shl5c09HYTfcCPchTu4kLg_hCnmbURZ'; 
// ==========================================================

const _supabase = supabase.createClient(supabaseUrl, supabaseKey);

const SENSOR_PARAMETERS = {
    pH: { label: 'pH Level', shortLabel: 'pH', unit: 'pH', min: 0, max: 14, safe_min: 6.5, safe_max: 8.5, color: '#3f51b5' },
    Tds: { label: 'TDS', shortLabel: 'TDS', unit: 'ppm', min: 0, max: 1000, safe_min: 150, safe_max: 500, color: '#00bcd4' },
    Turbidity: { label: 'Turbidity', shortLabel: 'Turbidity', unit: 'NTU', min: 0, max: 10, safe_min: 0, safe_max: 4, color: '#9c27b0' },
    Fluoride: { label: 'Fluoride', shortLabel: 'Fluoride', unit: 'mg/L', min: 0, max: 2, safe_min: 0.5, safe_max: 1.0, color: '#ff9800' },
    Nitrate: { label: 'Nitrate', shortLabel: 'Nitrate', unit: 'mg/L', min: 0, max: 50, safe_min: 0, safe_max: 10, color: '#f44336' },
};

let historicalDataGlobal = [];
let combinedChart = null;
// Changed default to only TDS for clearer comparison with your screenshot
let selectedParameters = ['Tds']; 

function getStatus(param, value) {
    const p = SENSOR_PARAMETERS[param];
    if (value >= p.safe_min && value <= p.safe_max) return { text: 'Normal', class: 'safe' };
    return { text: 'Warning', class: 'warning' };
}

function createPlate(id, value) {
    const paramConfig = SENSOR_PARAMETERS[id];
    const plate = document.getElementById(`${id.toLowerCase()}-plate`);
    if (!plate) return;

    const status = getStatus(id, value);
    const progress = ((value - paramConfig.min) / (paramConfig.max - paramConfig.min)) * 100;

    plate.innerHTML = `
        <div class="plate-header">
            <span class="plate-title">${paramConfig.label}</span>
            <span class="plate-status ${status.class}">${status.text}</span>
        </div>
        <div class="plate-value">${value.toFixed(2)}<span>${paramConfig.unit}</span></div>
        <div class="progress-bar">
            <div class="progress-bar-fill ${status.class}" style="width: ${progress}%;"></div>
        </div>
    `;
}

function showChartMessage(message) {
    if (combinedChart) {
        combinedChart.data.datasets = [];
        combinedChart.update();
        const ctx = combinedChart.ctx;
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = "16px 'Segoe UI'";
        ctx.fillStyle = 'grey';
        ctx.fillText(message, ctx.canvas.width / 2, ctx.canvas.height / 2);
        ctx.restore();
    }
}

function updateCombinedChart() {
    if (selectedParameters.length === 0) {
        showChartMessage('Please select at least one parameter.');
        document.getElementById('graph-title').textContent = `Water Quality Trends`;
        return;
    }

    const datasets = selectedParameters.map(param => {
        const sensorInfo = SENSOR_PARAMETERS[param];
        return {
            label: `${sensorInfo.shortLabel} (${sensorInfo.unit})`,
            data: historicalDataGlobal.map(d => ({ x: new Date(d.created_at), y: d[param] })),
            borderColor: sensorInfo.color,
            backgroundColor: 'transparent', // NO FILL COLOR
            fill: false, // ENSURE NO FILL
            tension: 0.4, // CURVED LINE
            pointRadius: 0, // NO POINTS ON THE LINE
            pointHoverRadius: 5, // POINTS APPEAR ON HOVER
            borderWidth: 2,
        };
    });
    
    // Update graph title with selected parameters for clarity
    const selectedLabels = selectedParameters.map(p => SENSOR_PARAMETERS[p].shortLabel).join(',');
    document.getElementById('graph-title').textContent = `Water Quality Trends (${selectedLabels})`;
    
    const ctx = document.getElementById('combinedQualityChart').getContext('2d');
    if (combinedChart) {
        combinedChart.data.datasets = datasets;
        // Adjust scales if needed for the new dataset range (e.g., if switching from pH to TDS)
        // This is a basic approach, more advanced dynamic scaling could be implemented
        if (datasets.length > 0 && datasets[0].data.length > 0) {
            const minVal = Math.min(...datasets[0].data.map(d => d.y));
            const maxVal = Math.max(...datasets[0].data.map(d => d.y));
            combinedChart.options.scales.y.min = minVal - (maxVal - minVal) * 0.1; // 10% padding
            combinedChart.options.scales.y.max = maxVal + (maxVal - minVal) * 0.1; // 10% padding
        } else {
             combinedChart.options.scales.y.min = undefined; // Let Chart.js auto-scale
             combinedChart.options.scales.y.max = undefined;
        }

        combinedChart.update();
    } else {
        combinedChart = new Chart(ctx, {
            type: 'line',
            data: { datasets },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { intersect: false, mode: 'index', },
                scales: {
                    x: { 
                        type: 'time', 
                        time: { 
                            unit: 'minute', // Changed to minute for finer detail in x-axis labels
                            displayFormats: {
                                minute: 'hh:mm a',
                                hour: 'hh:mm a',
                                day: 'M/d/yyyy' // Fallback for longer ranges
                            }
                        }, 
                        title: { display: true, text: 'Time' }, 
                        grid: { display: false },
                        ticks: {
                            maxRotation: 45,
                            minRotation: 45,
                            autoSkip: true,
                            maxTicksLimit: 10 // Limit the number of ticks to avoid clutter
                        }
                    },
                    y: { 
                        title: { display: true, text: 'Parameter Value' }, 
                        grid: { color: '#e0e0e0', borderDash: [2, 4], },
                        beginAtZero: false // Important for displaying the small range in your screenshot accurately
                    }
                },
                plugins: {
                    legend: { position: 'bottom', labels: { usePointStyle: true, pointStyle: 'rectRounded', } },
                    tooltip: {
                        enabled: true,
                        backgroundColor: 'rgba(0, 0, 0, 0.8)',
                        callbacks: {
                            label: function(context) {
                                const label = context.dataset.label || '';
                                const value = context.parsed.y;
                                return `${label}: ${value.toFixed(2)}`;
                            },
                            title: function(context) {
                                // Format time in tooltip title
                                return new Date(context[0].parsed.x).toLocaleString('en-US', {
                                    month: 'numeric',
                                    day: 'numeric',
                                    year: 'numeric',
                                    hour: 'numeric',
                                    minute: 'numeric',
                                    hour12: true
                                });
                            }
                        }
                    }
                }
            }
        });
    }
}

function setupCustomSelect() {
    const wrapper = document.querySelector('.custom-select-wrapper');
    const triggerTextElement = wrapper.querySelector('.custom-select-trigger span:first-child');
    const optionsContainer = wrapper.querySelector('.custom-options');

    function updateTriggerText() {
        if (selectedParameters.length === 0) {
            triggerTextElement.textContent = 'Select Parameters';
        } else if (selectedParameters.length === 1) {
             triggerTextElement.textContent = SENSOR_PARAMETERS[selectedParameters[0]].shortLabel;
        } else {
            triggerTextElement.textContent = `${selectedParameters.length} Parameters Selected`;
        }
    }

    optionsContainer.innerHTML = '';
    Object.keys(SENSOR_PARAMETERS).forEach(key => {
        const option = document.createElement('div');
        option.className = 'custom-option';
        if (selectedParameters.includes(key)) option.classList.add('selected');
        option.dataset.value = key;
        option.textContent = SENSOR_PARAMETERS[key].shortLabel;
        
        option.addEventListener('click', (e) => {
            e.stopPropagation();
            const value = option.dataset.value;
            if (selectedParameters.includes(value)) {
                selectedParameters = selectedParameters.filter(p => p !== value);
                option.classList.remove('selected');
            } else {
                selectedParameters.push(value);
                option.classList.add('selected');
            }
            updateTriggerText();
            updateCombinedChart();
        });
        optionsContainer.appendChild(option);
    });

    wrapper.querySelector('.custom-select-trigger').addEventListener('click', () => wrapper.classList.toggle('open'));
    window.addEventListener('click', (e) => { if (!wrapper.contains(e.target)) wrapper.classList.remove('open'); });
    updateTriggerText();
}

async function loadDashboard() {
    const loadingMessage = document.getElementById('loading-message');
    const dashboardContent = document.getElementById('dashboard-content');
    
    const { data, error, count } = await _supabase.from('processed_dashboard_data').select('*', { count: 'exact' }).order('created_at', { ascending: true });

    if (error || !data || data.length === 0) {
        loadingMessage.innerHTML = `<h1>No data found.</h1>`;
        // Make sure the chart is initialized as empty even if no data
        dashboardContent.style.visibility = 'visible';
        setupCustomSelect();
        updateCombinedChart(); // Call to show "Please select..." or empty graph
        document.getElementById('total-records').textContent = `Total records: 0`;
        document.getElementById('last-updated').textContent = `Offline`;
        return;
    }

    historicalDataGlobal = data;
    const latestData = data[data.length - 1];
    
    loadingMessage.style.display = 'none';
    dashboardContent.style.visibility = 'visible';
    
    document.getElementById('last-updated').textContent = `Online (Last: ${new Date(latestData.created_at).toLocaleTimeString()})`;
    document.getElementById('total-records').textContent = `Total records: ${count}`;
    
    Object.keys(SENSOR_PARAMETERS).forEach(key => {
        createPlate(key, latestData[key]);
    });
    
    setupCustomSelect();
    updateCombinedChart();
}

document.addEventListener('DOMContentLoaded', loadDashboard);