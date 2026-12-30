import { state } from './state.js';
import { EXERCISE_SUGGESTIONS } from './data.js';
import { formatWeight, showToast, escapeHtml } from './utils.js';
import { isAuthenticated, isDevMode, saveWorkout, deleteWorkout } from './google-sheets.js';
import { refreshUI } from './views.js';

export function openWorkoutModal(editId = null) {
    const modal = document.getElementById('workoutModal');
    const container = document.getElementById('exercisesContainer');
    container.innerHTML = '';

    if (editId) {
        const w = state.workouts.find(item => item.id === editId);
        if (!w) return;
        document.getElementById('modalTitle').textContent = 'Edit Workout';
        document.getElementById('editWorkoutId').value = w.id;
        document.getElementById('workoutTitleInput').value = w.title || '';
        document.getElementById('workoutDateInput').value = w.date || '';
        document.getElementById('workoutCategoryInput').value = w.category || 'Strength';
        document.getElementById('workoutNotesInput').value = w.notes || '';
        (w.exercises || []).forEach(ex => addExerciseRow(ex.type || 'strength', ex));
    } else {
        document.getElementById('modalTitle').textContent = 'Log New Workout';
        document.getElementById('editWorkoutId').value = '';
        document.getElementById('workoutTitleInput').value = '';
        document.getElementById('workoutDateInput').value = new Date().toISOString().split('T')[0];
        document.getElementById('workoutCategoryInput').value = 'Strength';
        document.getElementById('workoutNotesInput').value = '';
        addExerciseRow('strength');
    }

    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

export function openWorkoutModalWithTemplate(template) {
    openWorkoutModal();
    document.getElementById('workoutTitleInput').value = template.title;
    document.getElementById('workoutCategoryInput').value = template.category;
    document.getElementById('workoutNotesInput').value = template.notes;

    const container = document.getElementById('exercisesContainer');
    container.innerHTML = '';
    template.exercises.forEach(exercise => addExerciseRow(exercise.type || 'strength', exercise));
}

export function closeWorkoutModal() {
    const modal = document.getElementById('workoutModal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
}

export function addExerciseRow(type = 'strength', data = {}) {
    const container = document.getElementById('exercisesContainer');
    const row = document.createElement('div');
    row.className = 'exercise-row p-3.5 rounded-xl bg-surface-950 border border-white/10 space-y-3';
    row.dataset.type = type;

    const datalistId = 'exerciseSuggestionsList';
    if (!document.getElementById(datalistId)) {
        const dl = document.createElement('datalist');
        dl.id = datalistId;
        dl.innerHTML = EXERCISE_SUGGESTIONS.map(s => `<option value="${s}">`).join('');
        document.body.appendChild(dl);
    }

    if (type === 'cardio') {
        row.innerHTML = `
            <div class="flex items-center gap-2">
                <span class="px-2 py-1 rounded-md bg-blue-500/15 text-blue-400 text-[10px] font-bold uppercase">Cardio</span>
                <input type="text" list="${datalistId}" required placeholder="Exercise name (e.g., Running, Cycling)" value="${escapeHtml(data.name || '')}"
                    class="ex-name flex-1 bg-surface-900 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-blue-500">
                <button type="button" onclick="this.closest('.exercise-row').remove()" class="text-zinc-500 hover:text-red-400 p-1.5"><i class="fa-solid fa-trash"></i></button>
            </div>
            <div class="grid grid-cols-2 gap-3">
                <div>
                    <label class="block text-[10px] font-semibold text-zinc-500 uppercase mb-1">Duration (min)</label>
                    <input type="number" min="1" required placeholder="30" value="${data.duration || ''}" class="ex-duration w-full bg-surface-900 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-blue-500">
                </div>
                <div>
                    <label class="block text-[10px] font-semibold text-zinc-500 uppercase mb-1">Distance (km)</label>
                    <input type="number" step="0.1" min="0" placeholder="5.0" value="${data.distance || ''}" class="ex-distance w-full bg-surface-900 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-blue-500">
                </div>
            </div>
        `;
    } else {
        const displayWt = data.weight ? formatWeight(data.weight) : '';
        row.innerHTML = `
            <div class="flex items-center gap-2">
                <span class="px-2 py-1 rounded-md bg-emerald-500/15 text-emerald-400 text-[10px] font-bold uppercase">Strength</span>
                <input type="text" list="${datalistId}" required placeholder="Exercise name (e.g., Bench Press)" value="${escapeHtml(data.name || '')}"
                    class="ex-name flex-1 bg-surface-900 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-emerald-500">
                <button type="button" onclick="this.closest('.exercise-row').remove()" class="text-zinc-500 hover:text-red-400 p-1.5"><i class="fa-solid fa-trash"></i></button>
            </div>
            <div class="grid grid-cols-3 gap-2.5">
                <div>
                    <label class="block text-[10px] font-semibold text-zinc-500 uppercase mb-1">Sets</label>
                    <input type="number" min="1" required placeholder="3" value="${data.sets || ''}" class="ex-sets w-full bg-surface-900 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-emerald-500">
                </div>
                <div>
                    <label class="block text-[10px] font-semibold text-zinc-500 uppercase mb-1">Reps</label>
                    <input type="number" min="1" required placeholder="10" value="${data.reps || ''}" class="ex-reps w-full bg-surface-900 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-emerald-500">
                </div>
                <div>
                    <label class="block text-[10px] font-semibold text-zinc-500 uppercase mb-1">Weight (${state.weightUnit})</label>
                    <input type="number" min="0" step="0.5" required placeholder="135" value="${displayWt}" class="ex-weight w-full bg-surface-900 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-emerald-500">
                </div>
            </div>
        `;
    }
    container.appendChild(row);
}

export async function handleSaveWorkout(e) {
    e.preventDefault();
    const editId = document.getElementById('editWorkoutId').value;
    const title = document.getElementById('workoutTitleInput').value.trim();
    const date = document.getElementById('workoutDateInput').value;
    const category = document.getElementById('workoutCategoryInput').value;
    const notes = document.getElementById('workoutNotesInput').value.trim();

    const rows = document.querySelectorAll('#exercisesContainer .exercise-row');
    const exercises = Array.from(rows).map(row => {
        const type = row.dataset.type;
        const name = row.querySelector('.ex-name').value.trim();
        if (type === 'cardio') {
            return {
                type: 'cardio',
                name,
                duration: Number(row.querySelector('.ex-duration').value) || 0,
                distance: Number(row.querySelector('.ex-distance').value) || 0
            };
        }
        const enteredWt = Number(row.querySelector('.ex-weight').value) || 0;
        // Store canonically in lbs for consistent conversion
        const weightLbs = state.weightUnit === 'kg' ? enteredWt / 0.453592 : enteredWt;
        return {
            type: 'strength',
            name,
            sets: Number(row.querySelector('.ex-sets').value) || 0,
            reps: Number(row.querySelector('.ex-reps').value) || 0,
            weight: Math.round(weightLbs * 10) / 10
        };
    });

    if (exercises.length === 0) {
        showToast('Please add at least one exercise.', 'error');
        return;
    }

    const payload = { title, date, category, notes, exercises, updatedAt: Date.now() };
    if (!editId) payload.createdAt = Date.now();

    if (!isAuthenticated()) {
        showToast('Please sign in with Google first.', 'error');
        return;
    }

    const saveBtn = document.getElementById('saveWorkoutBtn');
    const originalBtnHtml = saveBtn.innerHTML;
    saveBtn.disabled = true;
    saveBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i><span>Saving...</span>';

    try {
        await saveWorkout(editId, payload);
        const dest = isDevMode() ? 'local storage (dev)' : 'Google Sheets';
        showToast(editId ? `Workout updated in ${dest}!` : `Workout saved to ${dest}!`, 'success');
        refreshUI();
        closeWorkoutModal();
    } catch (err) {
        console.error(err);
        showToast(`Failed to save workout: ${err.message}`, 'error');
    } finally {
        saveBtn.disabled = false;
        saveBtn.innerHTML = originalBtnHtml;
    }
}

export function promptDeleteWorkout(id) {
    state.workoutIdToDelete = id;
    const modal = document.getElementById('deleteModal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

export function closeDeleteModal() {
    state.workoutIdToDelete = null;
    const modal = document.getElementById('deleteModal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
}

export function setupDeleteConfirmation() {
    const confirmBtn = document.getElementById('confirmDeleteBtn');
    confirmBtn.addEventListener('click', async () => {
        if (!state.workoutIdToDelete) return;
        if (!isAuthenticated()) {
            showToast('Please sign in with Google first.', 'error');
            return;
        }
        const originalText = confirmBtn.textContent;
        confirmBtn.disabled = true;
        confirmBtn.textContent = 'Deleting...';
        try {
            await deleteWorkout(state.workoutIdToDelete);
            refreshUI();
            const dest = isDevMode() ? 'local storage (dev)' : 'Google Sheets';
            showToast(`Workout deleted from ${dest}`, 'info');
            closeDeleteModal();
        } catch (err) {
            console.error(err);
            showToast(`Error deleting workout: ${err.message}`, 'error');
        } finally {
            confirmBtn.disabled = false;
            confirmBtn.textContent = originalText;
        }
    });
}
