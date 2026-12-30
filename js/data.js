// Quick exercise library suggestions
export const EXERCISE_SUGGESTIONS = [
    "Bench Press", "Back Squat", "Deadlift", "Overhead Press", "Barbell Row",
    "Pull-Ups", "Dumbbell Curl", "Tricep Pushdown", "Leg Press", "Romanian Deadlift",
    "Lat Pulldown", "Incline Dumbbell Press", "Bulgarian Split Squat", "Lateral Raise",
    "Running", "Cycling", "Rowing Machine", "Jump Rope", "Plank"
];

export const TAB_META = {
    dashboard: { title: 'Performance Dashboard', sub: 'Track your consistency, volume, and personal records.' },
    guide: { title: 'Trainer Workouts', sub: 'Explore guided training plans, exercise cues, and muscle targets.' },
    history: { title: 'Workout History', sub: 'Browse, filter, edit, or review your past training sessions.' },
    prs: { title: 'Personal Records & Library', sub: 'Your all-time best lifts automatically calculated from history.' }
};

export function getDemoWorkouts() {
    const today = new Date();
    const fmtDate = (daysAgo) => {
        const d = new Date(today);
        d.setDate(d.getDate() - daysAgo);
        return d.toISOString().split('T')[0];
    };

    return [
        {
            id: 'demo-1',
            title: 'Upper Body Strength',
            date: fmtDate(0),
            category: 'Strength',
            notes: 'Felt super strong on bench press today!',
            createdAt: Date.now(),
            exercises: [
                { type: 'strength', name: 'Bench Press', sets: 4, reps: 8, weight: 185 },
                { type: 'strength', name: 'Barbell Row', sets: 4, reps: 10, weight: 155 },
                { type: 'strength', name: 'Overhead Press', sets: 3, reps: 10, weight: 105 }
            ]
        },
        {
            id: 'demo-2',
            title: 'Morning 5K Tempo Run',
            date: fmtDate(2),
            category: 'Cardio',
            notes: 'Steady pace around the canal.',
            createdAt: Date.now() - 100000,
            exercises: [
                { type: 'cardio', name: 'Running', duration: 26, distance: 5.0 }
            ]
        },
        {
            id: 'demo-3',
            title: 'Lower Body Power',
            date: fmtDate(4),
            category: 'Strength',
            notes: 'Focused on deep squat depth.',
            createdAt: Date.now() - 200000,
            exercises: [
                { type: 'strength', name: 'Back Squat', sets: 5, reps: 5, weight: 245 },
                { type: 'strength', name: 'Romanian Deadlift', sets: 3, reps: 10, weight: 185 }
            ]
        }
    ];
}
