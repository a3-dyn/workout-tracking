import { state } from './state.js';

export function formatWeight(lbsValue) {
    const num = Number(lbsValue) || 0;
    if (state.weightUnit === 'kg') {
        return Math.round(num * 0.453592);
    }
    return Math.round(num);
}

export function calcWorkoutVolumeLbs(workout) {
    if (!Array.isArray(workout.exercises)) return 0;
    return workout.exercises.reduce((sum, ex) => {
        if (ex.type === 'cardio') return sum;
        return sum + ((Number(ex.sets) || 0) * (Number(ex.reps) || 0) * (Number(ex.weight) || 0));
    }, 0);
}

export function calcWorkoutCardioMin(workout) {
    if (!Array.isArray(workout.exercises)) return 0;
    return workout.exercises.reduce((sum, ex) => {
        if (ex.type !== 'cardio') return sum;
        return sum + (Number(ex.duration) || 0);
    }, 0);
}

export function calcStreakDays(workouts) {
    if (workouts.length === 0) return 0;
    const uniqueDates = [...new Set(workouts.map(w => w.date).filter(Boolean))].sort().reverse();
    let streak = 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let checkDate = new Date(today);
    // Allow streak to stay alive if last workout was yesterday
    if (uniqueDates[0] !== today.toISOString().split('T')[0]) {
        checkDate.setDate(checkDate.getDate() - 1);
    }

    for (const dateStr of uniqueDates) {
        const expected = checkDate.toISOString().split('T')[0];
        if (dateStr === expected) {
            streak++;
            checkDate.setDate(checkDate.getDate() - 1);
        } else if (dateStr < expected) {
            break;
        }
    }
    return streak;
}

export function getCategoryBadge(cat) {
    const styles = {
        Strength: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/20',
        Cardio: 'bg-blue-500/15 text-blue-400 border-blue-500/20',
        HIIT: 'bg-orange-500/15 text-orange-400 border-orange-500/20',
        Mobility: 'bg-purple-500/15 text-purple-400 border-purple-500/20',
        Other: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/20'
    };
    return styles[cat] || styles.Other;
}

export function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    const colors = {
        success: 'border-emerald-500/40 bg-surface-850 text-emerald-400',
        error: 'border-red-500/40 bg-surface-850 text-red-400',
        info: 'border-blue-500/40 bg-surface-850 text-blue-300'
    };
    const icons = {
        success: 'fa-circle-check',
        error: 'fa-circle-exclamation',
        info: 'fa-circle-info'
    };
    const toast = document.createElement('div');
    toast.className = `pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-xl border shadow-xl text-xs font-semibold ${colors[type] || colors.info} animate-[fadeIn_0.2s_ease-out]`;
    toast.innerHTML = `<i class="fa-solid ${icons[type] || icons.info}"></i><span class="text-white">${escapeHtml(message)}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transition = 'opacity 0.3s';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

export function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, m => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[m]));
}
