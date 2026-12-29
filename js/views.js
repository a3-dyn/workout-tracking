import { state } from './state.js';
import {
    formatWeight,
    calcWorkoutVolumeLbs,
    calcWorkoutCardioMin,
    calcStreakDays,
    getCategoryBadge,
    escapeHtml
} from './utils.js';
import { renderChart } from './charts.js';

export function refreshUI() {
    // Summary Stats
    document.getElementById('statTotalWorkouts').textContent = state.workouts.length;
    const totalVolLbs = state.workouts.reduce((sum, w) => sum + calcWorkoutVolumeLbs(w), 0);
    document.getElementById('statTotalVolume').textContent = formatWeight(totalVolLbs).toLocaleString();
    document.getElementById('statStreak').textContent = calcStreakDays(state.workouts);

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const sevenStr = sevenDaysAgo.toISOString().split('T')[0];
    const thisWeekCount = state.workouts.filter(w => (w.date || '') >= sevenStr).length;
    document.getElementById('statThisWeek').textContent = thisWeekCount;

    renderChart();
    renderRecentWorkouts();
    renderHistory();
    renderPRs();
}

export function renderRecentWorkouts() {
    const container = document.getElementById('recentWorkoutsList');
    if (state.workouts.length === 0) {
        container.innerHTML = `<p class="text-xs text-zinc-500 text-center py-4">No workouts logged yet.</p>`;
        return;
    }
    container.innerHTML = state.workouts.slice(0, 3).map(w => {
        const vol = formatWeight(calcWorkoutVolumeLbs(w));
        const cardio = calcWorkoutCardioMin(w);
        return `
            <div onclick="switchTab('history')" class="flex items-center justify-between p-3 rounded-xl bg-surface-900/70 hover:bg-surface-800 border border-white/5 cursor-pointer transition-all">
                <div class="min-w-0 pr-2">
                    <p class="text-sm font-semibold text-white truncate">${escapeHtml(w.title)}</p>
                    <p class="text-[11px] text-zinc-400">${w.date || ''} &bull; ${w.category}</p>
                </div>
                <div class="text-right shrink-0">
                    <span class="text-xs font-bold ${vol > 0 ? 'text-emerald-400' : 'text-blue-400'}">
                        ${vol > 0 ? `${vol.toLocaleString()} ${state.weightUnit}` : `${cardio} min`}
                    </span>
                </div>
            </div>
        `;
    }).join('');
}

export function setHistoryFilter(cat) {
    state.currentHistoryFilter = cat;
    document.querySelectorAll('.cat-pill').forEach(pill => {
        const active = pill.dataset.cat === cat;
        pill.className = active
            ? 'cat-pill active whitespace-nowrap px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-500 text-zinc-950 transition-all'
            : 'cat-pill whitespace-nowrap px-3.5 py-2 rounded-xl text-xs font-semibold bg-surface-800 text-zinc-400 hover:text-white transition-all';
    });
    renderHistory();
}

export function renderHistory() {
    const query = (document.getElementById('historySearch').value || '').toLowerCase();
    const container = document.getElementById('historyList');

    const filtered = state.workouts.filter(w => {
        const matchCat = state.currentHistoryFilter === 'All' || w.category === state.currentHistoryFilter;
        const matchText = !query ||
            (w.title || '').toLowerCase().includes(query) ||
            (w.notes || '').toLowerCase().includes(query) ||
            (w.exercises || []).some(ex => (ex.name || '').toLowerCase().includes(query));
        return matchCat && matchText;
    });

    if (filtered.length === 0) {
        container.innerHTML = `
            <div class="glass-card rounded-2xl p-10 text-center">
                <i class="fa-solid fa-dumbbell text-4xl text-zinc-700 mb-3"></i>
                <h4 class="text-base font-bold text-white">No workouts found</h4>
                <p class="text-xs text-zinc-400 mt-1 mb-4">Try adjusting your filters or log a new session.</p>
                <button onclick="openWorkoutModal()" class="px-4 py-2 rounded-xl bg-emerald-500 text-zinc-950 font-bold text-xs">+ Log Workout</button>
            </div>
        `;
        return;
    }

    container.innerHTML = filtered.map(w => {
        const vol = formatWeight(calcWorkoutVolumeLbs(w));
        const cardio = calcWorkoutCardioMin(w);
        const exCount = (w.exercises || []).length;
        const exercisesHtml = (w.exercises || []).map(ex => {
            if (ex.type === 'cardio') {
                return `
                    <div class="flex items-center justify-between py-2 border-b border-white/5 last:border-0 text-sm">
                        <span class="text-zinc-200 font-medium"><i class="fa-solid fa-person-running text-blue-400 mr-2 text-xs"></i>${escapeHtml(ex.name)}</span>
                        <span class="text-blue-400 font-semibold text-xs">${ex.duration || 0} min ${ex.distance ? `&bull; ${ex.distance} km` : ''}</span>
                    </div>
                `;
            }
            return `
                <div class="flex items-center justify-between py-2 border-b border-white/5 last:border-0 text-sm">
                    <span class="text-zinc-200 font-medium"><i class="fa-solid fa-dumbbell text-emerald-400 mr-2 text-xs"></i>${escapeHtml(ex.name)}</span>
                    <span class="text-zinc-300 font-semibold text-xs tabular-nums">${ex.sets} &times; ${ex.reps} @ <span class="text-emerald-400">${formatWeight(ex.weight)} ${state.weightUnit}</span></span>
                </div>
            `;
        }).join('');

        return `
            <div class="glass-card rounded-2xl overflow-hidden transition-all border border-white/5 hover:border-white/15">
                <div class="p-4 sm:p-5 flex items-center justify-between gap-4 cursor-pointer" onclick="toggleWorkoutDetails('${w.id}')">
                    <div class="min-w-0">
                        <div class="flex flex-wrap items-center gap-2 mb-1">
                            <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getCategoryBadge(w.category)}">${w.category}</span>
                            <span class="text-xs text-zinc-400 font-medium"><i class="fa-regular fa-calendar mr-1"></i>${w.date}</span>
                        </div>
                        <h4 class="text-base font-bold text-white truncate">${escapeHtml(w.title)}</h4>
                        <p class="text-xs text-zinc-400 mt-0.5">${exCount} exercise${exCount !== 1 ? 's' : ''}</p>
                    </div>
                    <div class="flex items-center gap-4 shrink-0">
                        <div class="text-right hidden sm:block">
                            <div class="text-sm font-extrabold text-white">${vol > 0 ? `${vol.toLocaleString()} ${state.weightUnit}` : `${cardio} min`}</div>
                            <div class="text-[10px] text-zinc-500 uppercase font-semibold">${vol > 0 ? 'Total Volume' : 'Duration'}</div>
                        </div>
                        <i id="chevron-${w.id}" class="fa-solid fa-chevron-down text-zinc-500 transition-transform duration-200"></i>
                    </div>
                </div>

                <!-- Expandable Details -->
                <div id="details-${w.id}" class="hidden px-4 sm:px-5 pb-5 pt-2 border-t border-white/5 bg-surface-950/50">
                    <div class="mb-3">${exercisesHtml}</div>
                    ${w.notes ? `<p class="text-xs text-zinc-400 italic bg-surface-900 p-3 rounded-xl border border-white/5 mb-4">"${escapeHtml(w.notes)}"</p>` : ''}
                    <div class="flex items-center justify-end gap-2">
                        <button onclick="openWorkoutModal('${w.id}')" class="px-3.5 py-1.5 rounded-lg bg-surface-800 hover:bg-surface-700 text-xs font-semibold text-zinc-200 transition-colors">
                            <i class="fa-solid fa-pen mr-1.5"></i>Edit
                        </button>
                        <button onclick="promptDeleteWorkout('${w.id}')" class="px-3.5 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-xs font-semibold text-red-400 transition-colors">
                            <i class="fa-solid fa-trash mr-1.5"></i>Delete
                        </button>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

export function toggleWorkoutDetails(id) {
    const el = document.getElementById(`details-${id}`);
    const chev = document.getElementById(`chevron-${id}`);
    const isHidden = el.classList.contains('hidden');
    el.classList.toggle('hidden');
    chev.style.transform = isHidden ? 'rotate(180deg)' : 'rotate(0deg)';
}

export function renderPRs() {
    const query = (document.getElementById('prSearch').value || '').toLowerCase();
    const container = document.getElementById('prGrid');

    const prMap = {};
    state.workouts.forEach(w => {
        (w.exercises || []).forEach(ex => {
            const key = (ex.name || '').trim().toLowerCase();
            if (!key) return;
            if (!prMap[key]) {
                prMap[key] = {
                    name: ex.name.trim(),
                    type: ex.type || 'strength',
                    maxWeight: 0,
                    bestDate: w.date,
                    totalSets: 0,
                    maxDuration: 0,
                    sessions: 0
                };
            }
            prMap[key].sessions++;
            if (ex.type === 'cardio') {
                const dur = Number(ex.duration) || 0;
                if (dur > prMap[key].maxDuration) {
                    prMap[key].maxDuration = dur;
                    prMap[key].bestDate = w.date;
                }
            } else {
                const wt = Number(ex.weight) || 0;
                prMap[key].totalSets += (Number(ex.sets) || 0);
                if (wt >= prMap[key].maxWeight) {
                    prMap[key].maxWeight = wt;
                    prMap[key].bestDate = w.date;
                }
            }
        });
    });

    const list = Object.values(prMap)
        .filter(item => !query || item.name.toLowerCase().includes(query))
        .sort((a, b) => b.maxWeight - a.maxWeight || b.maxDuration - a.maxDuration);

    if (list.length === 0) {
        container.innerHTML = `<div class="col-span-full glass-card rounded-2xl p-10 text-center text-zinc-400 text-sm">Log workouts with exercises to automatically track your Personal Records!</div>`;
        return;
    }

    container.innerHTML = list.map(pr => `
        <div class="glass-card rounded-2xl p-5 flex flex-col justify-between border border-white/5 hover:border-amber-500/30 transition-all">
            <div class="flex items-start justify-between gap-2 mb-3">
                <div>
                    <h4 class="text-base font-bold text-white">${escapeHtml(pr.name)}</h4>
                    <p class="text-[11px] text-zinc-500">${pr.sessions} session${pr.sessions !== 1 ? 's' : ''} logged</p>
                </div>
                <div class="w-9 h-9 rounded-xl ${pr.type === 'cardio' ? 'bg-blue-500/15 text-blue-400' : 'bg-amber-500/15 text-amber-400'} flex items-center justify-center shrink-0">
                    <i class="fa-solid ${pr.type === 'cardio' ? 'fa-stopwatch' : 'fa-trophy'}"></i>
                </div>
            </div>
            <div class="pt-3 border-t border-white/5 flex items-end justify-between">
                <div>
                    <span class="text-[10px] font-bold uppercase tracking-wider text-zinc-500">${pr.type === 'cardio' ? 'Longest Session' : 'Heaviest Weight'}</span>
                    <div class="text-2xl font-extrabold text-white mt-0.5">
                        ${pr.type === 'cardio'
                            ? `${pr.maxDuration} <span class="text-xs font-bold text-blue-400">min</span>`
                            : `${formatWeight(pr.maxWeight)} <span class="text-xs font-bold text-emerald-400">${state.weightUnit}</span>`}
                    </div>
                </div>
                <span class="text-[11px] text-zinc-500">${pr.bestDate || ''}</span>
            </div>
        </div>
    `).join('');
}
