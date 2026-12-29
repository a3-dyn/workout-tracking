import { showToast } from './utils.js';

let timerInterval = null;
let timerTotal = 90;
let timerRemaining = 90;
let timerRunning = false;

export function updateTimerUI() {
    const mins = String(Math.floor(timerRemaining / 60)).padStart(2, '0');
    const secs = String(timerRemaining % 60).padStart(2, '0');
    document.getElementById('timerDisplay').textContent = `${mins}:${secs}`;
    const pct = timerTotal > 0 ? (timerRemaining / timerTotal) * 100 : 0;
    document.getElementById('timerProgressBar').style.width = `${Math.max(0, Math.min(100, pct))}%`;
}

export function setTimer(seconds) {
    clearInterval(timerInterval);
    timerRunning = false;
    timerTotal = seconds;
    timerRemaining = seconds;
    document.getElementById('timerStartPauseBtn').innerHTML = '<i class="fa-solid fa-play"></i><span>Start</span>';
    document.getElementById('timerStatusBadge').textContent = 'Ready';
    updateTimerUI();
}

export function addTimerSeconds(seconds) {
    timerRemaining += seconds;
    if (timerRemaining > timerTotal) timerTotal = timerRemaining;
    updateTimerUI();
}

export function resetTimer() {
    setTimer(timerTotal);
}

export async function toggleTimer() {
    const btn = document.getElementById('timerStartPauseBtn');
    const badge = document.getElementById('timerStatusBadge');

    if (timerRunning) {
        clearInterval(timerInterval);
        timerRunning = false;
        btn.innerHTML = '<i class="fa-solid fa-play"></i><span>Resume</span>';
        badge.textContent = 'Paused';
    } else {
        if (timerRemaining <= 0) timerRemaining = timerTotal;
        timerRunning = true;
        btn.innerHTML = '<i class="fa-solid fa-pause"></i><span>Pause</span>';
        badge.textContent = 'Active';
        timerInterval = setInterval(() => {
            timerRemaining--;
            updateTimerUI();
            if (timerRemaining <= 0) {
                clearInterval(timerInterval);
                timerRunning = false;
                btn.innerHTML = '<i class="fa-solid fa-play"></i><span>Start</span>';
                badge.textContent = 'Done!';
                playTimerChime();
                showToast('Rest timer finished! Time for your next set.', 'success');
            }
        }, 1000);
    }
}

async function playTimerChime() {
    try {
        await Tone.start();
        const synth = new Tone.Synth().toDestination();
        synth.triggerAttackRelease("C5", "8n");
        setTimeout(() => synth.triggerAttackRelease("E5", "8n"), 180);
        setTimeout(() => synth.triggerAttackRelease("G5", "4n"), 360);
    } catch (e) { /* Ignore audio context errors */ }
}
