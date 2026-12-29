import { state } from './state.js';
import { TAB_META } from './data.js';
import { showToast } from './utils.js';
import { initFirebase } from './firebase.js';
import { setChartMetric } from './charts.js';
import {
    refreshUI,
    renderHistory,
    setHistoryFilter,
    toggleWorkoutDetails,
    renderPRs
} from './views.js';
import {
    openWorkoutModal,
    closeWorkoutModal,
    addExerciseRow,
    handleSaveWorkout,
    promptDeleteWorkout,
    closeDeleteModal,
    setupDeleteConfirmation
} from './modals.js';
import {
    updateTimerUI,
    setTimer,
    addTimerSeconds,
    resetTimer,
    toggleTimer
} from './timer.js';

function switchTab(tabName) {
    document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
    document.getElementById(`tab-${tabName}`).classList.add('active');

    document.querySelectorAll('.nav-btn').forEach(btn => {
        const active = btn.dataset.tab === tabName;
        btn.className = active
            ? 'nav-btn active px-4 py-2 rounded-lg text-sm font-semibold transition-all text-white bg-surface-700 shadow-sm'
            : 'nav-btn px-4 py-2 rounded-lg text-sm font-semibold transition-all text-zinc-400 hover:text-white';
    });

    document.querySelectorAll('.mobile-nav-btn').forEach(btn => {
        const active = btn.dataset.tab === tabName;
        btn.className = active
            ? 'mobile-nav-btn active flex flex-col items-center gap-1 px-4 py-1.5 rounded-xl text-emerald-400'
            : 'mobile-nav-btn flex flex-col items-center gap-1 px-4 py-1.5 rounded-xl text-zinc-400';
    });

    document.getElementById('pageTitle').textContent = TAB_META[tabName].title;
    document.getElementById('pageSubtitle').textContent = TAB_META[tabName].sub;
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function toggleWeightUnit() {
    state.weightUnit = state.weightUnit === 'lbs' ? 'kg' : 'lbs';
    document.getElementById('unitLabelLbs').className = state.weightUnit === 'lbs' ? 'text-emerald-400' : 'text-zinc-500';
    document.getElementById('unitLabelKg').className = state.weightUnit === 'kg' ? 'text-emerald-400' : 'text-zinc-500';
    document.querySelectorAll('.unit-text').forEach(el => el.textContent = state.weightUnit);
    refreshUI();
    showToast(`Display unit switched to ${state.weightUnit.toUpperCase()}`, 'info');
}

function setupTabs() {
    document.querySelectorAll('[data-tab]').forEach(btn => {
        btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });
}

// Expose handlers used by inline HTML attributes
Object.assign(window, {
    switchTab,
    toggleWeightUnit,
    setChartMetric,
    setHistoryFilter,
    renderHistory,
    toggleWorkoutDetails,
    renderPRs,
    openWorkoutModal,
    closeWorkoutModal,
    addExerciseRow,
    handleSaveWorkout,
    promptDeleteWorkout,
    closeDeleteModal,
    setTimer,
    addTimerSeconds,
    resetTimer,
    toggleTimer
});

// Boot App
window.addEventListener('DOMContentLoaded', () => {
    setupTabs();
    setupDeleteConfirmation();
    updateTimerUI();
    initFirebase(refreshUI);
});
