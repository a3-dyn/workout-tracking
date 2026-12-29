import { state } from './state.js';
import { formatWeight, calcWorkoutVolumeLbs, calcWorkoutCardioMin } from './utils.js';

let progressChartInstance = null;

export function setChartMetric(metric) {
    state.currentChartMetric = metric;
    document.getElementById('chartBtnVolume').className = metric === 'volume'
        ? 'px-3 py-1 rounded-md text-xs font-semibold bg-surface-700 text-white transition-all'
        : 'px-3 py-1 rounded-md text-xs font-semibold text-zinc-400 hover:text-white transition-all';
    document.getElementById('chartBtnDuration').className = metric === 'duration'
        ? 'px-3 py-1 rounded-md text-xs font-semibold bg-surface-700 text-white transition-all'
        : 'px-3 py-1 rounded-md text-xs font-semibold text-zinc-400 hover:text-white transition-all';
    renderChart();
}

export function renderChart() {
    const ctx = document.getElementById('progressChart').getContext('2d');
    const emptyState = document.getElementById('chartEmptyState');

    const chronoWorkouts = [...state.workouts].reverse().slice(-12);
    if (chronoWorkouts.length === 0) {
        emptyState.classList.remove('hidden');
        if (progressChartInstance) progressChartInstance.destroy();
        return;
    }
    emptyState.classList.add('hidden');

    const labels = chronoWorkouts.map(w => {
        const d = new Date(w.date + 'T00:00:00');
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    });
    const dataPoints = chronoWorkouts.map(w =>
        state.currentChartMetric === 'volume'
            ? formatWeight(calcWorkoutVolumeLbs(w))
            : calcWorkoutCardioMin(w)
    );

    if (progressChartInstance) progressChartInstance.destroy();

    const isVol = state.currentChartMetric === 'volume';
    const accent = isVol ? '#10b981' : '#3b82f6';
    const gradient = ctx.createLinearGradient(0, 0, 0, 260);
    gradient.addColorStop(0, isVol ? 'rgba(16, 185, 129, 0.35)' : 'rgba(59, 130, 246, 0.35)');
    gradient.addColorStop(1, 'rgba(16, 185, 129, 0.0)');

    progressChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels,
            datasets: [{
                label: isVol ? `Volume (${state.weightUnit})` : 'Cardio (min)',
                data: dataPoints,
                borderColor: accent,
                backgroundColor: gradient,
                borderWidth: 2.5,
                pointBackgroundColor: '#09090b',
                pointBorderColor: accent,
                pointBorderWidth: 2.5,
                pointRadius: 4,
                pointHoverRadius: 6,
                fill: true,
                tension: 0.35
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: '#18181c',
                    titleColor: '#f4f4f5',
                    bodyColor: accent,
                    borderColor: 'rgba(255,255,255,0.1)',
                    borderWidth: 1,
                    padding: 10,
                    cornerRadius: 10
                }
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: { color: '#71717a', font: { size: 11 } }
                },
                y: {
                    beginAtZero: true,
                    grid: { color: 'rgba(255,255,255,0.04)' },
                    ticks: { color: '#71717a', font: { size: 11 } }
                }
            }
        }
    });
}
