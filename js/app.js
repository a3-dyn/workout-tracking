import { state } from './state.js';
import { TAB_META } from './data.js';
import { showToast } from './utils.js';
import {
    isConfigured,
    isAuthenticated,
    isDevMode,
    shouldAutoEnableDevMode,
    enableDevMode,
    getSpreadsheetUrl,
    signIn,
    signOut,
    loadWorkouts
} from './google-sheets.js';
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
import {
    initGuide,
    selectGuideWorkout,
    nextGuideWorkout,
    prevGuideWorkout,
    startGuidedWorkout,
    exitGuidedWorkout,
    selectGuideExercise,
    nextGuideExercise,
    prevGuideExercise,
    toggleExerciseComplete,
    startRestFromGuide,
    logGuideWorkout
} from './guide.js';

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

function updateAuthUI() {
    const authGate = document.getElementById('authGate');
    const appShell = document.getElementById('appShell');
    const configWarning = document.getElementById('authConfigWarning');
    const signInBtn = document.getElementById('googleSignInBtn');

    if (!isConfigured()) {
        configWarning.classList.remove('hidden');
        signInBtn.disabled = true;
        signInBtn.classList.add('opacity-50', 'cursor-not-allowed');
    } else {
        configWarning.classList.add('hidden');
        signInBtn.disabled = false;
        signInBtn.classList.remove('opacity-50', 'cursor-not-allowed');
    }

    if (isAuthenticated()) {
        authGate.classList.add('hidden');
        authGate.classList.remove('flex');
        appShell.classList.remove('hidden');
        appShell.classList.add('flex');

        const userName = document.getElementById('userName');
        const userAvatar = document.getElementById('userAvatar');
        userName.textContent = state.user.name || state.user.email;
        if (state.user.picture) {
            userAvatar.src = state.user.picture;
            userAvatar.classList.remove('hidden');
        } else {
            userAvatar.classList.add('hidden');
        }

        const sheetLink = document.getElementById('openSheetLink');
        const url = getSpreadsheetUrl();
        if (url) {
            sheetLink.href = url;
            sheetLink.classList.remove('hidden');
            sheetLink.classList.add('inline-flex');
        } else {
            sheetLink.classList.add('hidden');
            sheetLink.classList.remove('inline-flex');
        }
    } else {
        appShell.classList.add('hidden');
        appShell.classList.remove('flex');
        authGate.classList.remove('hidden');
        authGate.classList.add('flex');
    }
}

async function signInWithGoogle() {
    const btn = document.getElementById('googleSignInBtn');
    const errEl = document.getElementById('authError');
    const originalHtml = btn.innerHTML;

    errEl.classList.add('hidden');
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i><span>Signing in...</span>';

    try {
        await signIn();
        updateAuthUI();
        refreshUI();
        showToast('Signed in & synced with Google Sheets!', 'success');
    } catch (err) {
        console.error('Google Sign-In failed:', err);
        errEl.textContent = err.message || 'Sign-in failed. Please try again.';
        errEl.classList.remove('hidden');
    } finally {
        btn.disabled = !isConfigured();
        btn.innerHTML = originalHtml;
    }
}

function signOutGoogle() {
    closeWorkoutModal();
    closeDeleteModal();
    signOut();
    updateAuthUI();
    showToast('Signed out', 'info');
}

async function syncFromSheets() {
    if (!isAuthenticated()) return;
    const icon = document.querySelector('#syncBtn i');
    icon?.classList.add('fa-spin');
    try {
        await loadWorkouts();
        refreshUI();
        showToast(isDevMode() ? 'Reloaded local dev data' : 'Synced with Google Sheets', 'success');
    } catch {
        // Error toast already shown by loadWorkouts
    } finally {
        icon?.classList.remove('fa-spin');
    }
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
    selectGuideWorkout,
    nextGuideWorkout,
    prevGuideWorkout,
    startGuidedWorkout,
    exitGuidedWorkout,
    selectGuideExercise,
    nextGuideExercise,
    prevGuideExercise,
    toggleExerciseComplete,
    startRestFromGuide,
    logGuideWorkout,
    setTimer,
    addTimerSeconds,
    resetTimer,
    toggleTimer,
    signInWithGoogle,
    signOutGoogle,
    syncFromSheets
});

// Boot App
window.addEventListener('DOMContentLoaded', () => {
    setupTabs();
    setupDeleteConfirmation();
    updateTimerUI();
    initGuide();
    if (shouldAutoEnableDevMode() && enableDevMode()) {
        updateAuthUI();
        refreshUI();
        showToast('Local Dev Mode active (stored in localStorage)', 'info');
        return;
    }
    updateAuthUI();
});
