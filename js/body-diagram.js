import { MUSCLE_LABELS } from './trainer-data.js';

function muscleAttrs(muscleId, primarySet, secondarySet) {
    const isPrimary = primarySet.has(muscleId);
    const isSecondary = !isPrimary && secondarySet.has(muscleId);
    const label = MUSCLE_LABELS[muscleId] || muscleId;

    if (isPrimary) {
        return `data-muscle="${muscleId}" class="muscle-part muscle-primary"><title>${label} (Primary)</title`;
    }
    if (isSecondary) {
        return `data-muscle="${muscleId}" class="muscle-part muscle-secondary"><title>${label} (Secondary)</title`;
    }
    return `data-muscle="${muscleId}" class="muscle-part"><title>${label}</title`;
}

// Helper that emits a self-contained SVG element with accessible title
function m(tag, attrs, muscleId, primarySet, secondarySet) {
    const label = MUSCLE_LABELS[muscleId] || muscleId;
    let roleClass = 'muscle-part';
    let roleLabel = '';
    if (primarySet.has(muscleId)) {
        roleClass = 'muscle-part muscle-primary';
        roleLabel = ' (Primary)';
    } else if (secondarySet.has(muscleId)) {
        roleClass = 'muscle-part muscle-secondary';
        roleLabel = ' (Secondary)';
    }
    return `<${tag} ${attrs} data-muscle="${muscleId}" class="${roleClass}"><title>${label}${roleLabel}</title></${tag}>`;
}

function buildFrontSvg(primarySet, secondarySet) {
    const parts = [
        // Chest (pecs)
        m('path', 'd="M62 70 C62 63, 74 61, 88 64 L88 86 C76 89, 63 85, 60 79 Z"', 'chest', primarySet, secondarySet),
        m('path', 'd="M118 70 C118 63, 106 61, 92 64 L92 86 C104 89, 117 85, 120 79 Z"', 'chest', primarySet, secondarySet),
        // Shoulders (deltoids)
        m('path', 'd="M59 64 C47 64, 41 73, 42 84 C47 85, 53 84, 58 80 C60 75, 60 69, 59 64 Z"', 'shoulders', primarySet, secondarySet),
        m('path', 'd="M121 64 C133 64, 139 73, 138 84 C133 85, 127 84, 122 80 C120 75, 120 69, 121 64 Z"', 'shoulders', primarySet, secondarySet),
        // Biceps
        m('path', 'd="M42 87 C38 95, 36 108, 37 121 C41 124, 48 123, 51 119 C54 109, 55 96, 54 86 Z"', 'biceps', primarySet, secondarySet),
        m('path', 'd="M138 87 C142 95, 144 108, 143 121 C139 124, 132 123, 129 119 C126 109, 125 96, 126 86 Z"', 'biceps', primarySet, secondarySet),
        // Forearms
        m('path', 'd="M36 125 C31 139, 26 155, 25 168 L34 170 C39 157, 45 141, 49 126 Z"', 'forearms', primarySet, secondarySet),
        m('path', 'd="M144 125 C149 139, 154 155, 155 168 L146 170 C141 157, 135 141, 131 126 Z"', 'forearms', primarySet, secondarySet),
        // Core / Abs (3 segmented rows)
        m('rect', 'x="77" y="91" width="11" height="16" rx="4"', 'core', primarySet, secondarySet),
        m('rect', 'x="92" y="91" width="11" height="16" rx="4"', 'core', primarySet, secondarySet),
        m('rect', 'x="78" y="110" width="10.5" height="16" rx="4"', 'core', primarySet, secondarySet),
        m('rect', 'x="91.5" y="110" width="10.5" height="16" rx="4"', 'core', primarySet, secondarySet),
        m('rect', 'x="79" y="129" width="9.5" height="18" rx="4"', 'core', primarySet, secondarySet),
        m('rect', 'x="91.5" y="129" width="9.5" height="18" rx="4"', 'core', primarySet, secondarySet),
        // Obliques
        m('path', 'd="M61 88 C59 104, 60 123, 64 139 C68 144, 72 145, 74 143 L74 92 C69 91, 64 90, 61 88 Z"', 'obliques', primarySet, secondarySet),
        m('path', 'd="M119 88 C121 104, 120 123, 116 139 C112 144, 108 145, 106 143 L106 92 C111 91, 116 90, 119 88 Z"', 'obliques', primarySet, secondarySet),
        // Quads
        m('path', 'd="M61 162 C55 182, 55 212, 62 232 C68 235, 76 234, 80 229 C85 209, 86 183, 84 166 Z"', 'quads', primarySet, secondarySet),
        m('path', 'd="M119 162 C125 182, 125 212, 118 232 C112 235, 104 234, 100 229 C95 209, 94 183, 96 166 Z"', 'quads', primarySet, secondarySet),
        // Lower legs / calves (subtle front view)
        m('path', 'd="M61 247 C58 263, 58 282, 63 300 L72 300 C76 283, 78 264, 76 247 Z"', 'calves', primarySet, secondarySet),
        m('path', 'd="M119 247 C122 263, 122 282, 117 300 L108 300 C104 283, 102 264, 104 247 Z"', 'calves', primarySet, secondarySet),
    ].join('');

    return `
        <div class="flex flex-col items-center">
            <svg viewBox="0 0 180 326" class="body-svg w-full max-w-[140px] sm:max-w-[155px] h-auto" role="img" aria-label="Front body muscle diagram">
                <defs>
                    <filter id="muscleGlowFront" x="-30%" y="-30%" width="160%" height="160%">
                        <feGaussianBlur stdDeviation="2.5" result="blur"/>
                        <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
                    </filter>
                </defs>
                <!-- Base Silhouette -->
                <g class="body-silhouette">
                    <ellipse cx="90" cy="28" rx="16" ry="20"/>
                    <rect x="81" y="45" width="18" height="16" rx="5"/>
                    <path d="M58 62 C68 55, 112 55, 122 62 C133 64, 140 72, 140 84 L146 122 L158 170 C159 177, 155 186, 150 187 C145 188, 142 182, 143 172 L130 126 L124 90 L121 138 C120 148, 123 158, 124 166 C128 190, 126 218, 119 236 L122 262 L118 304 L123 314 C124 318, 118 320, 108 318 L104 304 L100 264 L98 238 L94 176 C92 172, 88 172, 86 176 L82 238 L80 264 L76 304 L72 318 C62 320, 56 318, 57 314 L62 304 L58 262 L61 236 C54 218, 52 190, 56 166 C57 158, 60 148, 59 138 L56 90 L50 126 L37 172 C38 182, 35 188, 30 187 C25 186, 21 177, 22 170 L34 122 L40 84 C40 72, 47 64, 58 62 Z"/>
                </g>
                ${parts}
            </svg>
            <span class="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mt-1">Front</span>
        </div>
    `;
}

function buildBackSvg(primarySet, secondarySet) {
    const parts = [
        // Upper back / traps
        m('path', 'd="M72 57 L90 55 L108 57 L115 74 L90 96 L65 74 Z"', 'upper_back', primarySet, secondarySet),
        // Rear delts / shoulders
        m('path', 'd="M59 64 C47 64, 41 73, 42 84 C47 86, 54 85, 59 80 C62 74, 61 68, 59 64 Z"', 'shoulders', primarySet, secondarySet),
        m('path', 'd="M121 64 C133 64, 139 73, 138 84 C133 86, 126 85, 121 80 C118 74, 119 68, 121 64 Z"', 'shoulders', primarySet, secondarySet),
        // Lats
        m('path', 'd="M62 80 L86 99 L84 128 C74 126, 65 117, 61 102 C59 93, 60 86, 62 80 Z"', 'lats', primarySet, secondarySet),
        m('path', 'd="M118 80 L94 99 L96 128 C106 126, 115 117, 119 102 C121 93, 120 86, 118 80 Z"', 'lats', primarySet, secondarySet),
        // Lower back
        m('path', 'd="M78 126 L90 120 L102 126 L104 152 L90 156 L76 152 Z"', 'lower_back', primarySet, secondarySet),
        // Triceps
        m('path', 'd="M42 87 C38 95, 36 108, 37 121 C42 124, 48 122, 51 118 C54 108, 55 96, 54 86 Z"', 'triceps', primarySet, secondarySet),
        m('path', 'd="M138 87 C142 95, 144 108, 143 121 C138 124, 132 122, 129 118 C126 108, 125 96, 126 86 Z"', 'triceps', primarySet, secondarySet),
        // Forearms
        m('path', 'd="M36 125 C31 139, 26 155, 25 168 L34 170 C39 157, 45 141, 49 126 Z"', 'forearms', primarySet, secondarySet),
        m('path', 'd="M144 125 C149 139, 154 155, 155 168 L146 170 C141 157, 135 141, 131 126 Z"', 'forearms', primarySet, secondarySet),
        // Glutes
        m('path', 'd="M60 158 C60 148, 76 149, 89 155 L89 182 C75 186, 61 180, 58 169 Z"', 'glutes', primarySet, secondarySet),
        m('path', 'd="M120 158 C120 148, 104 149, 91 155 L91 182 C105 186, 119 180, 122 169 Z"', 'glutes', primarySet, secondarySet),
        // Hamstrings
        m('path', 'd="M60 185 C56 202, 57 220, 62 234 C69 237, 77 235, 81 230 C84 215, 85 198, 84 185 Z"', 'hamstrings', primarySet, secondarySet),
        m('path', 'd="M120 185 C124 202, 123 220, 118 234 C111 237, 103 235, 99 230 C96 215, 95 198, 96 185 Z"', 'hamstrings', primarySet, secondarySet),
        // Calves
        m('path', 'd="M61 244 C56 259, 57 279, 63 297 L72 297 C78 279, 79 260, 75 244 Z"', 'calves', primarySet, secondarySet),
        m('path', 'd="M119 244 C124 259, 123 279, 117 297 L108 297 C102 279, 101 260, 105 244 Z"', 'calves', primarySet, secondarySet),
    ].join('');

    return `
        <div class="flex flex-col items-center">
            <svg viewBox="0 0 180 326" class="body-svg w-full max-w-[140px] sm:max-w-[155px] h-auto" role="img" aria-label="Back body muscle diagram">
                <defs>
                    <filter id="muscleGlowBack" x="-30%" y="-30%" width="160%" height="160%">
                        <feGaussianBlur stdDeviation="2.5" result="blur"/>
                        <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
                    </filter>
                </defs>
                <!-- Base Silhouette -->
                <g class="body-silhouette">
                    <ellipse cx="90" cy="28" rx="16" ry="20"/>
                    <rect x="81" y="45" width="18" height="16" rx="5"/>
                    <path d="M58 62 C68 55, 112 55, 122 62 C133 64, 140 72, 140 84 L146 122 L158 170 C159 177, 155 186, 150 187 C145 188, 142 182, 143 172 L130 126 L124 90 L121 138 C120 148, 123 158, 124 166 C128 190, 126 218, 119 236 L122 262 L118 304 L123 314 C124 318, 118 320, 108 318 L104 304 L100 264 L98 238 L94 176 C92 172, 88 172, 86 176 L82 238 L80 264 L76 304 L72 318 C62 320, 56 318, 57 314 L62 304 L58 262 L61 236 C54 218, 52 190, 56 166 C57 158, 60 148, 59 138 L56 90 L50 126 L37 172 C38 182, 35 188, 30 187 C25 186, 21 177, 22 170 L34 122 L40 84 C40 72, 47 64, 58 62 Z"/>
                </g>
                ${parts}
            </svg>
            <span class="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mt-1">Back</span>
        </div>
    `;
}

export function renderBodyDiagram({ primary = [], secondary = [], showPills = true } = {}) {
    const primarySet = new Set(primary);
    const secondaryList = secondary.filter(id => !primarySet.has(id));
    const secondarySet = new Set(secondaryList);

    const pillsHtml = showPills ? `
        <div class="flex flex-wrap items-center justify-center gap-1.5 mt-3">
            ${primary.map(id => `
                <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    <span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>${MUSCLE_LABELS[id] || id}
                </span>
            `).join('')}
            ${secondaryList.map(id => `
                <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/25">
                    <span class="w-1.5 h-1.5 rounded-full bg-amber-400"></span>${MUSCLE_LABELS[id] || id}
                </span>
            `).join('')}
        </div>
    ` : '';

    return `
        <div class="rounded-2xl bg-surface-950/70 border border-white/5 p-3 sm:p-4">
            <div class="flex items-center justify-center gap-4 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 mb-2">
                <span class="inline-flex items-center gap-1.5"><span class="w-2 h-2 rounded-full bg-emerald-400"></span>Primary</span>
                <span class="inline-flex items-center gap-1.5"><span class="w-2 h-2 rounded-full bg-amber-400"></span>Secondary</span>
            </div>
            <div class="grid grid-cols-2 gap-2 sm:gap-4 items-start justify-items-center">
                ${buildFrontSvg(primarySet, secondarySet)}
                ${buildBackSvg(primarySet, secondarySet)}
            </div>
            ${pillsHtml}
        </div>
    `;
}
