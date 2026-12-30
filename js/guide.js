import { TRAINER_WORKOUTS } from './trainer-data.js';
import { renderBodyDiagram } from './body-diagram.js';
import { escapeHtml, getCategoryBadge, showToast } from './utils.js';
import { openWorkoutModalWithTemplate } from './modals.js';
import { setTimer, toggleTimer } from './timer.js';

let activeWorkoutIdx = 0;
let activeWorkoutId = null; // null = workout deck, string = guided exercise deck
let activeExerciseIdx = 0;
let completedExercises = new Set(); // keys: `${workoutId}:${exerciseIdx}`
let lastSwipeDirection = null; // 'next' | 'prev' | null

function formatRest(seconds) {
    if (seconds >= 60) {
        const mins = Math.floor(seconds / 60);
        const rem = seconds % 60;
        return rem ? `${mins}m ${rem}s` : `${mins}m`;
    }
    return `${seconds}s`;
}

function getWorkoutMuscles(workout) {
    const primary = new Set();
    const secondary = new Set();
    for (const ex of workout.exercises) {
        for (const m of (ex.primary || [])) primary.add(m);
    }
    for (const ex of workout.exercises) {
        for (const m of (ex.secondary || [])) {
            if (!primary.has(m)) secondary.add(m);
        }
    }
    return { primary: [...primary], secondary: [...secondary] };
}

function getLevelBadge(level) {
    const styles = {
        Beginner: 'bg-sky-500/15 text-sky-300 border-sky-500/25',
        Intermediate: 'bg-amber-500/15 text-amber-300 border-amber-500/25',
        'All Levels': 'bg-purple-500/15 text-purple-300 border-purple-500/25',
    };
    return styles[level] || 'bg-zinc-500/15 text-zinc-300 border-zinc-500/25';
}

function attachSwipeHandler(el, { onNext, onPrev, canNext, canPrev }) {
    if (!el) return;
    let startX = 0;
    let startY = 0;
    let currentX = 0;
    let dragging = false;
    let pointerId = null;
    let horizontalLocked = false;

    const resetCard = () => {
        el.classList.remove('is-dragging');
        el.style.transform = '';
        el.style.opacity = '';
        dragging = false;
        horizontalLocked = false;
        pointerId = null;
    };

    el.addEventListener('pointerdown', (e) => {
        if (e.button && e.button !== 0) return;
        // Ignore drags starting on interactive controls
        if (e.target.closest('button, a, input, select, textarea')) return;
        startX = e.clientX;
        startY = e.clientY;
        currentX = 0;
        dragging = true;
        horizontalLocked = false;
        pointerId = e.pointerId;
    });

    el.addEventListener('pointermove', (e) => {
        if (!dragging || e.pointerId !== pointerId) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;

        if (!horizontalLocked) {
            if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 10) {
                // User is scrolling vertically; bail out
                resetCard();
                return;
            }
            if (Math.abs(dx) > 10) {
                horizontalLocked = true;
                el.classList.add('is-dragging');
                try { el.setPointerCapture(pointerId); } catch { /* ignore */ }
            } else {
                return;
            }
        }

        // Apply slight resistance when swiping past ends
        const atEdge = (dx < 0 && !canNext()) || (dx > 0 && !canPrev());
        currentX = atEdge ? dx * 0.28 : dx;
        const rotate = Math.max(-8, Math.min(8, currentX * 0.025));
        const fade = atEdge ? 1 : Math.max(0.6, 1 - Math.abs(currentX) / 480);
        el.style.transform = `translateX(${currentX}px) rotate(${rotate}deg)`;
        el.style.opacity = String(fade);
    });

    const handleEnd = (e) => {
        if (!dragging || e.pointerId !== pointerId) return;
        const threshold = Math.min(90, el.offsetWidth * 0.22);
        const dx = currentX;

        if (horizontalLocked && dx < -threshold && canNext()) {
            resetCard();
            onNext();
            return;
        }
        if (horizontalLocked && dx > threshold && canPrev()) {
            resetCard();
            onPrev();
            return;
        }
        resetCard();
    };

    el.addEventListener('pointerup', handleEnd);
    el.addEventListener('pointercancel', handleEnd);
}

function renderWorkoutDeck(container) {
    const workout = TRAINER_WORKOUTS[activeWorkoutIdx];
    const muscles = getWorkoutMuscles(workout);
    const total = TRAINER_WORKOUTS.length;
    const animClass = lastSwipeDirection === 'next'
        ? 'swipe-enter-right'
        : lastSwipeDirection === 'prev'
            ? 'swipe-enter-left'
            : '';

    const completedCount = workout.exercises.filter((_, i) => completedExercises.has(`${workout.id}:${i}`)).length;

    container.innerHTML = `
        <div class="max-w-3xl mx-auto space-y-4">
            <!-- Top Program Selector Pills -->
            <div class="flex items-center gap-2 overflow-x-auto pb-1">
                ${TRAINER_WORKOUTS.map((w, i) => `
                    <button onclick="selectGuideWorkout(${i})"
                        class="whitespace-nowrap px-3.5 py-2 rounded-xl text-xs font-bold transition-all border ${i === activeWorkoutIdx
                            ? 'bg-emerald-500 text-zinc-950 border-emerald-400 shadow-lg shadow-emerald-500/20'
                            : 'bg-surface-850 text-zinc-400 border-white/5 hover:text-white hover:border-white/15'}">
                        ${escapeHtml(w.title)}
                    </button>
                `).join('')}
            </div>

            <!-- Deck Hint + Counter -->
            <div class="flex items-center justify-between text-xs text-zinc-400 px-1">
                <span class="inline-flex items-center gap-1.5">
                    <i class="fa-solid fa-hand-pointer text-emerald-400"></i>
                    Swipe cards left/right or use arrows
                </span>
                <span class="font-bold text-zinc-300 tabular-nums">${activeWorkoutIdx + 1} / ${total}</span>
            </div>

            <!-- Stacked Swipeable Workout Card -->
            <div class="swipe-deck-stage relative">
                ${activeWorkoutIdx < total - 1 ? `<div class="swipe-deck-ghost swipe-deck-ghost-1 rounded-3xl"></div>` : ''}
                ${activeWorkoutIdx < total - 2 ? `<div class="swipe-deck-ghost swipe-deck-ghost-2 rounded-3xl"></div>` : ''}

                <div id="guideSwipeCard" class="swipe-card ${animClass} relative glass-card rounded-3xl p-5 sm:p-6 border border-white/10 shadow-2xl select-none cursor-grab">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
                        <!-- Left: Program Details -->
                        <div class="flex flex-col h-full justify-between space-y-4">
                            <div>
                                <div class="flex flex-wrap items-center gap-2 mb-3">
                                    <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getCategoryBadge(workout.category)}">${escapeHtml(workout.category)}</span>
                                    <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getLevelBadge(workout.level)}">${escapeHtml(workout.level)}</span>
                                    <span class="text-[11px] font-semibold text-zinc-400"><i class="fa-regular fa-clock mr-1"></i>~${workout.duration} min</span>
                                </div>

                                <h3 class="text-2xl font-extrabold text-white tracking-tight">${escapeHtml(workout.title)}</h3>
                                <p class="text-sm font-semibold text-emerald-400 mt-0.5">${escapeHtml(workout.subtitle)}</p>
                                <p class="text-xs text-zinc-300 leading-relaxed mt-3">${escapeHtml(workout.goal)}</p>

                                <!-- Warm-up box -->
                                <div class="mt-4 p-3 rounded-xl bg-surface-900/90 border border-white/5 text-xs">
                                    <p class="text-[10px] font-bold uppercase tracking-wider text-amber-400 mb-1">
                                        <i class="fa-solid fa-fire mr-1"></i>Warm-Up
                                    </p>
                                    <p class="text-zinc-400 leading-relaxed">${escapeHtml(workout.warmup)}</p>
                                </div>

                                <!-- Exercise preview list -->
                                <div class="mt-4 space-y-1.5">
                                    <p class="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                                        ${workout.exercises.length} Exercises ${completedCount > 0 ? `&bull; <span class="text-emerald-400">${completedCount}/${workout.exercises.length} done</span>` : ''}
                                    </p>
                                    ${workout.exercises.map((ex, i) => `
                                        <button type="button" onclick="startGuidedWorkout('${workout.id}', ${i})"
                                            class="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-surface-900/70 hover:bg-surface-800 border border-white/5 text-left transition-colors group">
                                            <span class="flex items-center gap-2 min-w-0">
                                                <span class="w-5 h-5 rounded-md ${completedExercises.has(`${workout.id}:${i}`) ? 'bg-emerald-500 text-zinc-950' : 'bg-surface-800 text-zinc-400'} text-[10px] font-bold flex items-center justify-center shrink-0">
                                                    ${completedExercises.has(`${workout.id}:${i}`) ? '<i class="fa-solid fa-check"></i>' : i + 1}
                                                </span>
                                                <span class="text-xs font-semibold text-zinc-200 group-hover:text-white truncate">${escapeHtml(ex.name)}</span>
                                            </span>
                                            <span class="text-[11px] font-bold text-zinc-400 tabular-nums shrink-0">${ex.sets}&times;${ex.reps}</span>
                                        </button>
                                    `).join('')}
                                </div>
                            </div>

                            <!-- Actions -->
                            <div class="flex flex-col sm:flex-row gap-2.5 pt-2">
                                <button type="button" onclick="startGuidedWorkout('${workout.id}', 0)"
                                    class="btn-glow flex-1 py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold text-sm flex items-center justify-center gap-2 transition-all active:scale-95">
                                    <i class="fa-solid fa-play"></i>
                                    <span>Start Guided Cards</span>
                                </button>
                                <button type="button" onclick="logGuideWorkout('${workout.id}')"
                                    class="py-3 px-4 rounded-xl bg-surface-800 hover:bg-surface-700 border border-white/10 text-zinc-200 font-bold text-sm flex items-center justify-center gap-2 transition-all">
                                    <i class="fa-solid fa-plus"></i>
                                    <span>Log It</span>
                                </button>
                            </div>
                        </div>

                        <!-- Right: Full Workout Body Diagram -->
                        <div>
                            <p class="text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-2 text-center">Muscles Targeted Today</p>
                            ${renderBodyDiagram({ primary: muscles.primary, secondary: muscles.secondary })}
                        </div>
                    </div>
                </div>
            </div>

            <!-- Deck Navigation Controls -->
            <div class="flex items-center justify-between pt-1">
                <button type="button" onclick="prevGuideWorkout()" ${activeWorkoutIdx === 0 ? 'disabled' : ''}
                    class="px-4 py-2.5 rounded-xl bg-surface-850 hover:bg-surface-800 disabled:opacity-35 disabled:cursor-not-allowed border border-white/10 text-xs font-bold text-white flex items-center gap-2 transition-all">
                    <i class="fa-solid fa-chevron-left"></i>Prev
                </button>
                <div class="flex items-center gap-2">
                    ${TRAINER_WORKOUTS.map((_, i) => `
                        <button type="button" onclick="selectGuideWorkout(${i})" aria-label="Go to workout ${i + 1}"
                            class="h-2 rounded-full transition-all ${i === activeWorkoutIdx ? 'w-6 bg-emerald-400' : 'w-2 bg-zinc-700 hover:bg-zinc-500'}"></button>
                    `).join('')}
                </div>
                <button type="button" onclick="nextGuideWorkout()" ${activeWorkoutIdx === total - 1 ? 'disabled' : ''}
                    class="px-4 py-2.5 rounded-xl bg-surface-850 hover:bg-surface-800 disabled:opacity-35 disabled:cursor-not-allowed border border-white/10 text-xs font-bold text-white flex items-center gap-2 transition-all">
                    Next<i class="fa-solid fa-chevron-right"></i>
                </button>
            </div>
        </div>
    `;

    attachSwipeHandler(document.getElementById('guideSwipeCard'), {
        onNext: nextGuideWorkout,
        onPrev: prevGuideWorkout,
        canNext: () => activeWorkoutIdx < TRAINER_WORKOUTS.length - 1,
        canPrev: () => activeWorkoutIdx > 0,
    });
    lastSwipeDirection = null;
}

function renderExerciseDeck(container, workout) {
    const total = workout.exercises.length;
    const ex = workout.exercises[activeExerciseIdx];
    const doneKey = `${workout.id}:${activeExerciseIdx}`;
    const isDone = completedExercises.has(doneKey);
    const doneCount = workout.exercises.filter((_, i) => completedExercises.has(`${workout.id}:${i}`)).length;
    const progressPct = Math.round(((activeExerciseIdx + 1) / total) * 100);
    const animClass = lastSwipeDirection === 'next'
        ? 'swipe-enter-right'
        : lastSwipeDirection === 'prev'
            ? 'swipe-enter-left'
            : '';

    const isLast = activeExerciseIdx === total - 1;
    const isHold = String(ex.tempo || '').toUpperCase().includes('HOLD');

    container.innerHTML = `
        <div class="max-w-3xl mx-auto space-y-4">
            <!-- Top Guided Bar -->
            <div class="flex flex-wrap items-center justify-between gap-2">
                <button type="button" onclick="exitGuidedWorkout()"
                    class="px-3.5 py-2 rounded-xl bg-surface-850 hover:bg-surface-800 border border-white/10 text-xs font-bold text-zinc-200 flex items-center gap-2 transition-colors">
                    <i class="fa-solid fa-arrow-left"></i>All Programs
                </button>
                <div class="text-center">
                    <p class="text-xs font-extrabold text-white">${escapeHtml(workout.title)}</p>
                    <p class="text-[10px] text-zinc-400">Exercise ${activeExerciseIdx + 1} of ${total} &bull; ${doneCount}/${total} done</p>
                </div>
                <button type="button" onclick="logGuideWorkout('${workout.id}')"
                    class="px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-xs font-bold text-emerald-400 flex items-center gap-1.5 transition-colors">
                    <i class="fa-solid fa-check-double"></i><span>Log Workout</span>
                </button>
            </div>

            <!-- Progress Bar -->
            <div class="w-full h-1.5 bg-surface-900 rounded-full overflow-hidden">
                <div class="h-1.5 bg-emerald-500 rounded-full transition-all duration-300" style="width: ${progressPct}%"></div>
            </div>

            <!-- Swipeable Exercise Card -->
            <div class="swipe-deck-stage relative">
                ${activeExerciseIdx < total - 1 ? `<div class="swipe-deck-ghost swipe-deck-ghost-1 rounded-3xl"></div>` : ''}
                ${activeExerciseIdx < total - 2 ? `<div class="swipe-deck-ghost swipe-deck-ghost-2 rounded-3xl"></div>` : ''}

                <div id="guideSwipeCard" class="swipe-card ${animClass} relative glass-card rounded-3xl p-5 sm:p-6 border ${isDone ? 'border-emerald-500/40' : 'border-white/10'} shadow-2xl select-none cursor-grab">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
                        <!-- Left: Highlighted Body Diagram -->
                        <div>
                            <div class="flex items-center justify-between mb-2">
                                <span class="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Target Muscles</span>
                                ${isDone ? `<span class="text-[10px] font-bold uppercase tracking-wider text-emerald-400"><i class="fa-solid fa-circle-check mr-1"></i>Completed</span>` : ''}
                            </div>
                            ${renderBodyDiagram({ primary: ex.primary || [], secondary: ex.secondary || [] })}
                        </div>

                        <!-- Right: Exercise Prescription & Trainer Cues -->
                        <div class="space-y-4">
                            <div>
                                <div class="flex items-center justify-between gap-2">
                                    <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                                        Step ${activeExerciseIdx + 1} / ${total}
                                    </span>
                                    <span class="text-[11px] text-zinc-500 font-medium">
                                        <i class="fa-solid fa-left-right mr-1"></i>Swipe card
                                    </span>
                                </div>
                                <h3 class="text-2xl font-extrabold text-white tracking-tight mt-2">${escapeHtml(ex.name)}</h3>
                            </div>

                            <!-- Stats Pills: Sets, Reps, Rest, Tempo -->
                            <div class="grid grid-cols-3 gap-2">
                                <div class="rounded-xl bg-surface-900 border border-white/5 p-2.5 text-center">
                                    <div class="text-[10px] font-bold uppercase text-zinc-500">Sets</div>
                                    <div class="text-lg font-extrabold text-white tabular-nums">${ex.sets}</div>
                                </div>
                                <div class="rounded-xl bg-surface-900 border border-white/5 p-2.5 text-center">
                                    <div class="text-[10px] font-bold uppercase text-zinc-500">${isHold ? 'Seconds' : 'Reps'}</div>
                                    <div class="text-lg font-extrabold text-emerald-400 tabular-nums">${ex.reps}${isHold ? 's' : ''}</div>
                                </div>
                                <div class="rounded-xl bg-surface-900 border border-white/5 p-2.5 text-center">
                                    <div class="text-[10px] font-bold uppercase text-zinc-500">Rest</div>
                                    <div class="text-lg font-extrabold text-white tabular-nums">${formatRest(ex.restSeconds)}</div>
                                </div>
                            </div>

                            <div class="flex items-center gap-2 text-[11px] text-zinc-400 bg-surface-900/70 px-3 py-1.5 rounded-lg border border-white/5">
                                <i class="fa-solid fa-metronome text-emerald-400"></i>
                                <span>Tempo: <strong class="text-zinc-200">${escapeHtml(ex.tempo || 'Controlled')}</strong></span>
                            </div>

                            <!-- Form Cues -->
                            <div>
                                <p class="text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-2">
                                    <i class="fa-solid fa-clipboard-check text-emerald-400 mr-1.5"></i>Personal Trainer Cues
                                </p>
                                <ol class="space-y-2">
                                    ${(ex.cues || []).map((cue, idx) => `
                                        <li class="flex items-start gap-2.5 text-xs text-zinc-200 leading-relaxed">
                                            <span class="w-4 h-4 rounded-full bg-surface-800 border border-white/10 text-[10px] font-bold text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">${idx + 1}</span>
                                            <span>${escapeHtml(cue)}</span>
                                        </li>
                                    `).join('')}
                                </ol>
                            </div>

                            <!-- Pro Tip -->
                            ${ex.tip ? `
                                <div class="rounded-xl bg-amber-500/10 border border-amber-500/20 p-3 text-xs text-amber-200/90 leading-relaxed">
                                    <span class="font-bold text-amber-400"><i class="fa-solid fa-lightbulb mr-1"></i>Coach Tip:</span>
                                    ${escapeHtml(ex.tip)}
                                </div>
                            ` : ''}

                            <!-- Card Actions -->
                            <div class="flex flex-wrap items-center gap-2 pt-1">
                                <button type="button" onclick="toggleExerciseComplete('${workout.id}', ${activeExerciseIdx})"
                                    class="flex-1 py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all ${isDone
                                        ? 'bg-emerald-500 text-zinc-950 hover:bg-emerald-400'
                                        : 'bg-surface-800 hover:bg-surface-700 text-white border border-white/10'}">
                                    <i class="fa-solid fa-check"></i>
                                    <span>${isDone ? 'Completed' : 'Mark Done'}</span>
                                </button>
                                <button type="button" onclick="startRestFromGuide(${ex.restSeconds})"
                                    class="py-2.5 px-3 rounded-xl bg-surface-800 hover:bg-surface-700 border border-white/10 text-xs font-bold text-emerald-400 flex items-center gap-1.5 transition-all">
                                    <i class="fa-solid fa-stopwatch"></i>
                                    <span>Rest ${formatRest(ex.restSeconds)}</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Exercise Navigation Controls -->
            <div class="flex items-center justify-between pt-1">
                <button type="button" onclick="prevGuideExercise()" ${activeExerciseIdx === 0 ? 'disabled' : ''}
                    class="px-4 py-2.5 rounded-xl bg-surface-850 hover:bg-surface-800 disabled:opacity-35 disabled:cursor-not-allowed border border-white/10 text-xs font-bold text-white flex items-center gap-2 transition-all">
                    <i class="fa-solid fa-chevron-left"></i>Prev
                </button>
                <div class="flex items-center gap-1.5">
                    ${workout.exercises.map((_, i) => {
                        const done = completedExercises.has(`${workout.id}:${i}`);
                        const current = i === activeExerciseIdx;
                        const color = current
                            ? 'w-6 bg-emerald-400'
                            : done
                                ? 'w-2 bg-emerald-600'
                                : 'w-2 bg-zinc-700 hover:bg-zinc-500';
                        return `<button type="button" onclick="selectGuideExercise(${i})" aria-label="Go to exercise ${i + 1}" class="h-2 rounded-full transition-all ${color}"></button>`;
                    }).join('')}
                </div>
                ${isLast
                    ? `<button type="button" onclick="logGuideWorkout('${workout.id}')"
                        class="btn-glow px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-extrabold flex items-center gap-2 transition-all">
                        Finish & Log<i class="fa-solid fa-check"></i>
                    </button>`
                    : `<button type="button" onclick="nextGuideExercise()"
                        class="px-4 py-2.5 rounded-xl bg-surface-850 hover:bg-surface-800 border border-white/10 text-xs font-bold text-white flex items-center gap-2 transition-all">
                        Next<i class="fa-solid fa-chevron-right"></i>
                    </button>`}
            </div>
        </div>
    `;

    attachSwipeHandler(document.getElementById('guideSwipeCard'), {
        onNext: nextGuideExercise,
        onPrev: prevGuideExercise,
        canNext: () => activeExerciseIdx < workout.exercises.length - 1,
        canPrev: () => activeExerciseIdx > 0,
    });
    lastSwipeDirection = null;
}

export function renderGuide() {
    const container = document.getElementById('guideContainer');
    if (!container) return;

    if (activeWorkoutId) {
        const workout = TRAINER_WORKOUTS.find(w => w.id === activeWorkoutId);
        if (workout) {
            renderExerciseDeck(container, workout);
            return;
        }
        activeWorkoutId = null;
    }
    renderWorkoutDeck(container);
}

export function selectGuideWorkout(index) {
    if (index < 0 || index >= TRAINER_WORKOUTS.length || index === activeWorkoutIdx) return;
    lastSwipeDirection = index > activeWorkoutIdx ? 'next' : 'prev';
    activeWorkoutIdx = index;
    renderGuide();
}

export function nextGuideWorkout() {
    if (activeWorkoutIdx < TRAINER_WORKOUTS.length - 1) {
        lastSwipeDirection = 'next';
        activeWorkoutIdx++;
        renderGuide();
    }
}

export function prevGuideWorkout() {
    if (activeWorkoutIdx > 0) {
        lastSwipeDirection = 'prev';
        activeWorkoutIdx--;
        renderGuide();
    }
}

export function startGuidedWorkout(workoutId, exerciseIndex = 0) {
    const idx = TRAINER_WORKOUTS.findIndex(w => w.id === workoutId);
    if (idx === -1) return;
    activeWorkoutIdx = idx;
    activeWorkoutId = workoutId;
    activeExerciseIdx = exerciseIndex;
    lastSwipeDirection = 'next';
    renderGuide();
}

export function exitGuidedWorkout() {
    activeWorkoutId = null;
    lastSwipeDirection = 'prev';
    renderGuide();
}

export function selectGuideExercise(index) {
    const workout = TRAINER_WORKOUTS.find(w => w.id === activeWorkoutId);
    if (!workout || index < 0 || index >= workout.exercises.length || index === activeExerciseIdx) return;
    lastSwipeDirection = index > activeExerciseIdx ? 'next' : 'prev';
    activeExerciseIdx = index;
    renderGuide();
}

export function nextGuideExercise() {
    const workout = TRAINER_WORKOUTS.find(w => w.id === activeWorkoutId);
    if (!workout || activeExerciseIdx >= workout.exercises.length - 1) return;
    lastSwipeDirection = 'next';
    activeExerciseIdx++;
    renderGuide();
}

export function prevGuideExercise() {
    if (activeExerciseIdx <= 0) return;
    lastSwipeDirection = 'prev';
    activeExerciseIdx--;
    renderGuide();
}

export function toggleExerciseComplete(workoutId, exerciseIndex) {
    const key = `${workoutId}:${exerciseIndex}`;
    if (completedExercises.has(key)) {
        completedExercises.delete(key);
    } else {
        completedExercises.add(key);
    }
    renderGuide();
}

export function startRestFromGuide(seconds) {
    setTimer(seconds);
    toggleTimer();
    showToast(`Rest timer started (${formatRest(seconds)}) — view on Dashboard`, 'info');
}

export function logGuideWorkout(workoutId) {
    const workout = TRAINER_WORKOUTS.find(w => w.id === workoutId);
    if (!workout) return;
    openWorkoutModalWithTemplate({
        title: `${workout.title} (${workout.subtitle})`,
        category: workout.category,
        notes: `Guided ${workout.level} session — enter your weights used today.`,
        exercises: workout.exercises.map(ex => ({
            type: 'strength',
            name: ex.name,
            sets: ex.sets,
            reps: ex.reps,
            weight: '',
        })),
    });
}

export function initGuide() {
    renderGuide();

    // Keyboard arrow support when the Guide tab is active and no input/modal is open
    document.addEventListener('keydown', (e) => {
        const tab = document.getElementById('tab-guide');
        if (!tab?.classList.contains('active')) return;
        const modal = document.getElementById('workoutModal');
        if (modal && !modal.classList.contains('hidden')) return;
        const tag = document.activeElement?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

        if (e.key === 'ArrowRight') {
            if (activeWorkoutId) nextGuideExercise();
            else nextGuideWorkout();
        } else if (e.key === 'ArrowLeft') {
            if (activeWorkoutId) prevGuideExercise();
            else prevGuideWorkout();
        } else if (e.key === 'Escape' && activeWorkoutId) {
            exitGuidedWorkout();
        }
    });
}
