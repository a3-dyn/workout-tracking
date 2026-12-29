import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import { getAuth, signInAnonymously, signInWithCustomToken } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import { getFirestore, doc, addDoc, updateDoc, deleteDoc, onSnapshot, collection } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

import { state } from './state.js';
import { getDemoWorkouts } from './data.js';
import { showToast } from './utils.js';

let db = null;
let auth = null;
let currentUser = null;
const appId = typeof __app_id !== 'undefined' ? __app_id : 'ironpulse-workout-tracker';

function getWorkoutsCollection() {
    return collection(db, 'artifacts', appId, 'users', currentUser.uid, 'workouts');
}

export function isCloudSynced() {
    return Boolean(db && currentUser);
}

export async function initFirebase(onWorkoutsChange) {
    const syncDot = document.getElementById('syncDot');
    const syncText = document.getElementById('syncText');
    try {
        if (typeof __firebase_config === 'undefined' || !__firebase_config) {
            throw new Error("No Firebase config provided");
        }
        const firebaseConfig = JSON.parse(__firebase_config);
        const app = initializeApp(firebaseConfig);
        db = getFirestore(app);
        auth = getAuth(app);

        // Authenticate first (custom token priority, then anonymous fallback)
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
            await signInWithCustomToken(auth, __initial_auth_token);
        } else {
            await signInAnonymously(auth);
        }

        currentUser = auth.currentUser;
        if (!currentUser) return;

        syncDot.className = "w-2 h-2 rounded-full bg-emerald-400";
        syncText.textContent = "Cloud Synced";

        // Subscribe to user's private workouts collection
        onSnapshot(getWorkoutsCollection(), (snapshot) => {
            state.workouts = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
            // Sort newest first by date in JS memory (avoids compound index errors)
            state.workouts.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || 0) - (a.createdAt || 0));
            onWorkoutsChange();
        }, (error) => {
            console.error("Firestore subscription error:", error);
            showToast("Sync error: could not fetch workouts", "error");
        });
    } catch (err) {
        console.warn("Running in local session mode:", err.message);
        syncDot.className = "w-2 h-2 rounded-full bg-blue-400";
        syncText.textContent = "Session Mode";
        // Load initial demo workouts so the app looks alive immediately
        state.workouts = getDemoWorkouts();
        onWorkoutsChange();
    }
}

export async function saveWorkoutDoc(editId, payload) {
    const colRef = getWorkoutsCollection();
    if (editId) {
        await updateDoc(doc(colRef, editId), payload);
    } else {
        await addDoc(colRef, payload);
    }
}

export async function deleteWorkoutDoc(workoutId) {
    await deleteDoc(doc(db, 'artifacts', appId, 'users', currentUser.uid, 'workouts', workoutId));
}
