import { GOOGLE_CONFIG } from './config.js';
import { getDemoWorkouts } from './data.js';
import { state } from './state.js';
import { showToast } from './utils.js';

const DEV_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
const DEV_STORAGE_KEY = 'workouttracker_dev_workouts';

const SCOPES = [
    'openid',
    'email',
    'profile',
    'https://www.googleapis.com/auth/drive.file',
].join(' ');

const WORKOUTS_SHEET = 'Workouts';
const EXERCISES_SHEET = 'Exercises';
const WORKOUTS_HEADERS = ['id', 'title', 'date', 'category', 'notes', 'createdAt', 'updatedAt'];
const EXERCISES_HEADERS = ['workoutId', 'type', 'name', 'sets', 'reps', 'weight', 'duration', 'distance'];

const SHEETS_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';
const DRIVE_BASE = 'https://www.googleapis.com/drive/v3/files';

let tokenClient = null;
let accessToken = null;
let tokenExpiresAt = 0;
let pendingToken = null;
let devMode = false;

// Track previously fetched row counts so trailing rows are cleared after writes
let lastWorkoutRowCount = 0;
let lastExerciseRowCount = 0;

export function isConfigured() {
    return Boolean(
        GOOGLE_CONFIG.clientId &&
        !GOOGLE_CONFIG.clientId.startsWith('YOUR_GOOGLE_CLIENT_ID')
    );
}

export function isDevMode() {
    return devMode;
}

export function shouldAutoEnableDevMode() {
    const params = new URLSearchParams(window.location.search);
    return DEV_HOSTS.has(window.location.hostname) && params.get('dev') === '1';
}

export function isAuthenticated() {
    return devMode || Boolean(accessToken && state.user && state.spreadsheetId);
}

function sortWorkouts(workouts) {
    return workouts.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || 0) - (a.createdAt || 0));
}

function loadDevWorkouts() {
    let workouts = null;
    try {
        const raw = localStorage.getItem(DEV_STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) workouts = parsed;
        }
    } catch {
        workouts = null;
    }

    if (!workouts) {
        workouts = getDemoWorkouts();
        localStorage.setItem(DEV_STORAGE_KEY, JSON.stringify(workouts));
    }

    state.workouts = sortWorkouts(workouts);
    setSyncStatus('dev', 'Local Dev Mode');
}

function saveDevWorkouts(nextWorkouts) {
    localStorage.setItem(DEV_STORAGE_KEY, JSON.stringify(nextWorkouts));
    state.workouts = nextWorkouts;
    setSyncStatus('dev', 'Local Dev Mode');
}

export function enableDevMode() {
    if (!shouldAutoEnableDevMode()) return false;
    devMode = true;
    state.user = {
        name: 'Local Dev',
        email: 'dev@localhost',
        picture: '',
    };
    state.spreadsheetId = null;
    loadDevWorkouts();
    return true;
}

export function getSpreadsheetUrl() {
    return state.spreadsheetId
        ? `https://docs.google.com/spreadsheets/d/${state.spreadsheetId}/edit`
        : null;
}

function setSyncStatus(mode, text) {
    const dot = document.getElementById('syncDot');
    const label = document.getElementById('syncText');
    if (!dot || !label) return;

    const dotClasses = {
        synced: 'w-2 h-2 rounded-full bg-emerald-400',
        syncing: 'w-2 h-2 rounded-full bg-amber-400 animate-pulse',
        error: 'w-2 h-2 rounded-full bg-red-400',
        dev: 'w-2 h-2 rounded-full bg-blue-400',
    };
    dot.className = dotClasses[mode] || dotClasses.syncing;
    label.textContent = text;
}

function getSheetCacheKey(email) {
    return `workouttracker_sheet_id_${email}`;
}

function waitForGoogleIdentity(timeoutMs = 10000) {
    if (window.google?.accounts?.oauth2) return Promise.resolve();
    return new Promise((resolve, reject) => {
        const start = Date.now();
        const interval = setInterval(() => {
            if (window.google?.accounts?.oauth2) {
                clearInterval(interval);
                resolve();
            } else if (Date.now() - start > timeoutMs) {
                clearInterval(interval);
                reject(new Error('Google Sign-In library failed to load. Check your connection and reload.'));
            }
        }, 100);
    });
}

function ensureTokenClient() {
    if (tokenClient) return tokenClient;
    tokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: GOOGLE_CONFIG.clientId,
        scope: SCOPES,
        callback: (response) => {
            if (response.error) {
                if (pendingToken) {
                    const detail = response.error_description || response.error;
                    pendingToken.reject(new Error(`Google OAuth error: ${detail}`));
                    pendingToken = null;
                }
                return;
            }
            accessToken = response.access_token;
            // Subtract 60s safety margin
            tokenExpiresAt = Date.now() + ((Number(response.expires_in) || 3600) - 60) * 1000;
            if (pendingToken) {
                pendingToken.resolve(accessToken);
                pendingToken = null;
            }
        },
        error_callback: (err) => {
            console.error('GIS error_callback:', err);
            if (pendingToken) {
                let msg = 'Google Sign-In failed.';
                if (err?.type === 'popup_closed') {
                    msg = 'Sign-in popup was closed before completing.';
                } else if (err?.type === 'popup_failed_to_open') {
                    msg = 'Sign-in popup was blocked by your browser. Allow popups for this site and try again.';
                } else if (err?.message || err?.type) {
                    msg = `Google Sign-In error (${err.type || 'unknown'}): ${err.message || 'check browser console for details.'}`;
                }
                pendingToken.reject(new Error(msg));
                pendingToken = null;
            }
        }
    });
    return tokenClient;
}

function requestAccessToken(prompt = '') {
    ensureTokenClient();
    if (pendingToken) {
        return pendingToken.promise;
    }
    let resolveFn;
    let rejectFn;
    const promise = new Promise((resolve, reject) => {
        resolveFn = resolve;
        rejectFn = reject;
    });
    pendingToken = { resolve: resolveFn, reject: rejectFn, promise };
    tokenClient.requestAccessToken({ prompt });
    return promise;
}

async function googleFetch(url, options = {}, retried = false) {
    if (!accessToken || Date.now() >= tokenExpiresAt) {
        await requestAccessToken('');
    }
    const headers = {
        Authorization: `Bearer ${accessToken}`,
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {}),
    };
    const res = await fetch(url, {
        ...options,
        headers,
    });

    if (res.status === 401 && !retried) {
        accessToken = null;
        tokenExpiresAt = 0;
        await requestAccessToken('');
        return googleFetch(url, options, true);
    }

    if (!res.ok) {
        let detail = '';
        try {
            const body = await res.json();
            detail = body?.error?.message || '';
        } catch { /* ignore parse error */ }
        throw new Error(detail || `Google API request failed (${res.status})`);
    }
    return res.json();
}

async function fetchUserProfile() {
    return googleFetch('https://www.googleapis.com/oauth2/v3/userinfo');
}

async function verifySpreadsheet(id) {
    try {
        const meta = await googleFetch(`${DRIVE_BASE}/${encodeURIComponent(id)}?fields=id,trashed`);
        return Boolean(meta?.id && !meta.trashed);
    } catch {
        return false;
    }
}

async function findExistingSpreadsheet() {
    const escapedTitle = GOOGLE_CONFIG.spreadsheetTitle.replace(/'/g, "\\'");
    const q = `name = '${escapedTitle}' and mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false`;
    const params = new URLSearchParams({
        q,
        fields: 'files(id,name)',
        orderBy: 'modifiedTime desc',
        pageSize: '1',
    });
    const data = await googleFetch(`${DRIVE_BASE}?${params.toString()}`);
    return data?.files?.[0]?.id || null;
}

async function createSpreadsheet() {
    const body = {
        properties: { title: GOOGLE_CONFIG.spreadsheetTitle },
        sheets: [
            { properties: { title: WORKOUTS_SHEET, gridProperties: { frozenRowCount: 1 } } },
            { properties: { title: EXERCISES_SHEET, gridProperties: { frozenRowCount: 1 } } },
        ],
    };
    const created = await googleFetch(SHEETS_BASE, {
        method: 'POST',
        body: JSON.stringify(body),
    });

    const id = created.spreadsheetId;
    await googleFetch(`${SHEETS_BASE}/${encodeURIComponent(id)}/values:batchUpdate`, {
        method: 'POST',
        body: JSON.stringify({
            valueInputOption: 'RAW',
            data: [
                { range: `${WORKOUTS_SHEET}!A1:G1`, values: [WORKOUTS_HEADERS] },
                { range: `${EXERCISES_SHEET}!A1:H1`, values: [EXERCISES_HEADERS] },
            ],
        }),
    });
    return id;
}

async function ensureTabsAndHeaders(spreadsheetId) {
    const meta = await googleFetch(`${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}?fields=sheets.properties.title`);
    const existing = new Set((meta.sheets || []).map(s => s.properties?.title));
    const requests = [];

    if (!existing.has(WORKOUTS_SHEET)) {
        requests.push({ addSheet: { properties: { title: WORKOUTS_SHEET, gridProperties: { frozenRowCount: 1 } } } });
    }
    if (!existing.has(EXERCISES_SHEET)) {
        requests.push({ addSheet: { properties: { title: EXERCISES_SHEET, gridProperties: { frozenRowCount: 1 } } } });
    }

    if (requests.length > 0) {
        await googleFetch(`${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`, {
            method: 'POST',
            body: JSON.stringify({ requests }),
        });
    }

    // Ensure header rows exist
    await googleFetch(`${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`, {
        method: 'POST',
        body: JSON.stringify({
            valueInputOption: 'RAW',
            data: [
                { range: `${WORKOUTS_SHEET}!A1:G1`, values: [WORKOUTS_HEADERS] },
                { range: `${EXERCISES_SHEET}!A1:H1`, values: [EXERCISES_HEADERS] },
            ],
        }),
    });
}

async function resolveSpreadsheet(email) {
    const cacheKey = getSheetCacheKey(email);
    const cachedId = localStorage.getItem(cacheKey);
    if (cachedId && await verifySpreadsheet(cachedId)) {
        await ensureTabsAndHeaders(cachedId);
        return cachedId;
    }

    const foundId = await findExistingSpreadsheet();
    if (foundId) {
        localStorage.setItem(cacheKey, foundId);
        await ensureTabsAndHeaders(foundId);
        return foundId;
    }

    const newId = await createSpreadsheet();
    localStorage.setItem(cacheKey, newId);
    return newId;
}

export async function signIn() {
    if (!isConfigured()) {
        throw new Error('Google Client ID is not configured yet. Update js/config.js first.');
    }

    // Call requestAccessToken synchronously inside the click gesture when GIS is already loaded
    // so browsers do not block the OAuth popup.
    if (!window.google?.accounts?.oauth2) {
        await waitForGoogleIdentity();
        throw new Error('Google Sign-In finished loading — please click "Sign in with Google" again.');
    }

    await requestAccessToken('select_account');

    const profile = await fetchUserProfile();
    state.user = {
        name: profile.name || profile.email || 'Google User',
        email: profile.email || '',
        picture: typeof profile.picture === 'string' && profile.picture.startsWith('https://') ? profile.picture : '',
    };

    state.spreadsheetId = await resolveSpreadsheet(state.user.email || 'default');
    await loadWorkouts();
    return state.user;
}

export function signOut() {
    const tokenToRevoke = accessToken;
    devMode = false;
    accessToken = null;
    tokenExpiresAt = 0;
    state.user = null;
    state.spreadsheetId = null;
    state.workouts = [];
    lastWorkoutRowCount = 0;
    lastExerciseRowCount = 0;

    if (tokenToRevoke && window.google?.accounts?.oauth2?.revoke) {
        window.google.accounts.oauth2.revoke(tokenToRevoke, () => {});
    }
}

export async function loadWorkouts() {
    if (devMode) {
        loadDevWorkouts();
        return;
    }
    if (!state.spreadsheetId) return;
    setSyncStatus('syncing', 'Syncing with Sheets...');

    try {
        const params = new URLSearchParams({ valueRenderOption: 'UNFORMATTED_VALUE' });
        params.append('ranges', `${WORKOUTS_SHEET}!A2:G`);
        params.append('ranges', `${EXERCISES_SHEET}!A2:H`);

        const data = await googleFetch(
            `${SHEETS_BASE}/${encodeURIComponent(state.spreadsheetId)}/values:batchGet?${params.toString()}`
        );

        const workoutRows = data.valueRanges?.[0]?.values || [];
        const exerciseRows = data.valueRanges?.[1]?.values || [];
        lastWorkoutRowCount = workoutRows.length;
        lastExerciseRowCount = exerciseRows.length;

        const exercisesByWorkout = new Map();
        for (const row of exerciseRows) {
            const workoutId = String(row[0] ?? '');
            if (!workoutId) continue;
            const type = String(row[1] || 'strength');
            const ex = type === 'cardio'
                ? {
                    type: 'cardio',
                    name: String(row[2] ?? ''),
                    duration: Number(row[6]) || 0,
                    distance: Number(row[7]) || 0,
                }
                : {
                    type: 'strength',
                    name: String(row[2] ?? ''),
                    sets: Number(row[3]) || 0,
                    reps: Number(row[4]) || 0,
                    weight: Number(row[5]) || 0,
                };
            if (!exercisesByWorkout.has(workoutId)) {
                exercisesByWorkout.set(workoutId, []);
            }
            exercisesByWorkout.get(workoutId).push(ex);
        }

        const workouts = workoutRows
            .filter(row => row[0] !== undefined && String(row[0]).trim() !== '')
            .map(row => {
                const id = String(row[0]);
                return {
                    id,
                    title: String(row[1] ?? ''),
                    date: String(row[2] ?? ''),
                    category: String(row[3] || 'Strength'),
                    notes: String(row[4] ?? ''),
                    createdAt: Number(row[5]) || 0,
                    updatedAt: Number(row[6]) || 0,
                    exercises: exercisesByWorkout.get(id) || [],
                };
            });

        workouts.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || 0) - (a.createdAt || 0));
        state.workouts = workouts;
        setSyncStatus('synced', 'Google Sheets Synced');
    } catch (err) {
        console.error('Failed to load workouts from Google Sheets:', err);
        setSyncStatus('error', 'Sync error');
        showToast(`Failed to load from Google Sheets: ${err.message}`, 'error');
        throw err;
    }
}

function serializeWorkouts(workouts) {
    const workoutRows = [WORKOUTS_HEADERS];
    const exerciseRows = [EXERCISES_HEADERS];

    for (const w of workouts) {
        workoutRows.push([
            w.id,
            w.title || '',
            w.date || '',
            w.category || 'Strength',
            w.notes || '',
            Number(w.createdAt) || 0,
            Number(w.updatedAt) || 0,
        ]);

        for (const ex of (w.exercises || [])) {
            if (ex.type === 'cardio') {
                exerciseRows.push([
                    w.id,
                    'cardio',
                    ex.name || '',
                    '',
                    '',
                    '',
                    Number(ex.duration) || 0,
                    Number(ex.distance) || 0,
                ]);
            } else {
                exerciseRows.push([
                    w.id,
                    'strength',
                    ex.name || '',
                    Number(ex.sets) || 0,
                    Number(ex.reps) || 0,
                    Number(ex.weight) || 0,
                    '',
                    '',
                ]);
            }
        }
    }

    return { workoutRows, exerciseRows };
}

async function persistAllWorkouts(nextWorkouts) {
    setSyncStatus('syncing', 'Saving to Sheets...');
    const { workoutRows, exerciseRows } = serializeWorkouts(nextWorkouts);

    const newWorkoutDataCount = workoutRows.length - 1;
    const newExerciseDataCount = exerciseRows.length - 1;

    // Write new data starting at A1 first so a failed request never clears existing rows
    await googleFetch(`${SHEETS_BASE}/${encodeURIComponent(state.spreadsheetId)}/values:batchUpdate`, {
        method: 'POST',
        body: JSON.stringify({
            valueInputOption: 'RAW',
            data: [
                { range: `${WORKOUTS_SHEET}!A1:G${workoutRows.length}`, values: workoutRows },
                { range: `${EXERCISES_SHEET}!A1:H${exerciseRows.length}`, values: exerciseRows },
            ],
        }),
    });

    // Clear any leftover trailing rows from the previous larger snapshot
    const rangesToClear = [];
    if (lastWorkoutRowCount > newWorkoutDataCount) {
        rangesToClear.push(`${WORKOUTS_SHEET}!A${workoutRows.length + 1}:G${lastWorkoutRowCount + 1}`);
    }
    if (lastExerciseRowCount > newExerciseDataCount) {
        rangesToClear.push(`${EXERCISES_SHEET}!A${exerciseRows.length + 1}:H${lastExerciseRowCount + 1}`);
    }

    if (rangesToClear.length > 0) {
        await googleFetch(`${SHEETS_BASE}/${encodeURIComponent(state.spreadsheetId)}/values:batchClear`, {
            method: 'POST',
            body: JSON.stringify({ ranges: rangesToClear }),
        });
    }

    lastWorkoutRowCount = newWorkoutDataCount;
    lastExerciseRowCount = newExerciseDataCount;
    state.workouts = nextWorkouts;
    setSyncStatus('synced', 'Google Sheets Synced');
}

function generateWorkoutId() {
    if (window.crypto?.randomUUID) {
        return `w-${window.crypto.randomUUID()}`;
    }
    return `w-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function saveWorkout(editId, payload) {
    let nextWorkouts;
    if (editId) {
        nextWorkouts = state.workouts.map(w => (w.id === editId ? { ...w, ...payload, id: editId } : w));
    } else {
        nextWorkouts = [{ id: generateWorkoutId(), ...payload }, ...state.workouts];
    }
    sortWorkouts(nextWorkouts);

    if (devMode) {
        saveDevWorkouts(nextWorkouts);
        return;
    }

    try {
        await persistAllWorkouts(nextWorkouts);
    } catch (err) {
        setSyncStatus('error', 'Save failed');
        throw err;
    }
}

export async function deleteWorkout(workoutId) {
    const nextWorkouts = state.workouts.filter(w => w.id !== workoutId);
    if (devMode) {
        saveDevWorkouts(nextWorkouts);
        return;
    }
    try {
        await persistAllWorkouts(nextWorkouts);
    } catch (err) {
        setSyncStatus('error', 'Delete failed');
        throw err;
    }
}
