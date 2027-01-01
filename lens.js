// Lens Launcher's full-screen fisheye lens, drawn over a grid of dots behind the page.
//
// The math is a line-for-line port of Lens Launcher's pure Kotlin lens (github.com/ricknout/lens-launcher,
// core/lens: LensCalculator and LensLayout), after Sarkar & Brown's "Graphical Fisheye Views" (1993). Keep it in
// step with those files rather than changing it here. The look follows the Pro screen's backdrop
// (settings/pro/LensBackdrop.kt): faint dots, magnified as well as spread, drifting on a figure of eight.

const DOT_SIZE = 12; // A dot at rest, in CSS pixels.
const SPACING = 4; // How many dot widths apart the dots sit.
const DISTORTION = 2.5; // Lens Launcher's default distortion.
const SCALE = 3; // The backdrop's scale, so the lens reads from across the page.
const MIN_SCALE = 1;
const PERIOD_MS = 40_000; // One loop of the idle path.
const STILL_PHASE = 0.2; // Where the lens rests when motion is reduced.
const IDLE_MS = 3_000; // How long after the pointer stops before the lens drifts again.

// Lens Launcher's springs: each first reaches its target after its duration (lens/LensMotion.kt).
const stiffness = (durationMs, damping) => {
    const seconds = durationMs / 1000;
    const omega = (Math.PI - Math.acos(damping)) / (seconds * Math.sqrt(1 - damping * damping));
    return omega * omega;
};
const GROWTH = { damping: 0.5, stiffness: stiffness(600, 0.5) }; // Medium bouncy, as home's lens grows.
const FOLLOW = { damping: 0.75, stiffness: stiffness(350, 0.75) }; // Low bouncy, as the settings preview.

// --- LensCalculator ---

function optimalSquareSize(width, height, count) {
    const px = Math.ceil(Math.sqrt((count * width) / height));
    const sx = Math.floor((px * height) / width) * px < count ? height / Math.ceil((px * height) / width) : width / px;
    const py = Math.ceil(Math.sqrt((count * height) / width));
    const sy = Math.floor((py * width) / height) * py < count ? width / Math.ceil((width * py) / height) : height / py;
    return Math.max(sx, sy);
}

function calculateGrid(width, height, count, itemSize) {
    let columns = count;
    let rows = count;
    if (count > 1) {
        columns = Math.ceil(width / optimalSquareSize(width, height, count));
        rows = Math.ceil(count / columns);
    }
    return {
        count,
        columns,
        rows,
        itemSize,
        spacingHorizontal: (width - columns * itemSize) / (columns + 1),
        spacingVertical: (height - rows * itemSize) / (rows + 1),
    };
}

function fullGridCount(width, height, target) {
    if (width <= 0 || height <= 0 || target <= 1) return target;
    const isFull = (count) => {
        const grid = calculateGrid(width, height, count, 0);
        return grid.columns * grid.rows === count;
    };
    for (let offset = 0; offset <= Math.floor(target / 2); offset++) {
        if (isFull(target - offset)) return target - offset;
        if (isFull(target + offset)) return target + offset;
    }
    return target;
}

function shiftPoint(lens, item, boundary, multiplier, distortion) {
    if (lens < 0) return item;
    const a = Math.abs(lens - item);
    const b = Math.max(lens, boundary - lens);
    const x = a / b;
    const d = multiplier * distortion;
    const y = ((1 + d) * x) / (1 + d * x);
    return lens >= item ? lens - b * y : lens + b * y;
}

function scalePoint(lens, item, size, boundary, multiplier, distortion, scale) {
    if (lens < 0) return size;
    const d = MIN_SCALE + (scale - MIN_SCALE) * multiplier;
    const edge = lens >= item ? item - d * (size / 2) : item + d * (size / 2);
    return shiftPoint(lens, edge, boundary, multiplier, distortion);
}

function distortionForProgress(progress, distortion) {
    if (progress <= 0 || distortion <= 0) return 0;
    const full = Math.sqrt(1 + distortion);
    const shift = Math.min((progress * (full - 1)) / (full + 1), 0.99);
    const root = (1 + shift) / (1 - shift);
    return root * root - 1;
}

// --- LensLayout, the full-screen branch, through LensEngine's progress ---

function drawLens(context, grid, width, height, touchX, touchY, progress, color) {
    const distortion = distortionForProgress(progress, DISTORTION);
    const scale = MIN_SCALE + (SCALE - MIN_SCALE) * progress;
    const shown = progress > 0;
    context.fillStyle = color;
    context.beginPath();
    let index = 0;
    for (let row = 0; row < grid.rows; row++) {
        for (let column = 0; column < grid.columns && index < grid.count; column++, index++) {
            let x = (column + 1) * grid.spacingHorizontal + column * grid.itemSize + grid.itemSize / 2;
            let y = (row + 1) * grid.spacingVertical + row * grid.itemSize + grid.itemSize / 2;
            let size = grid.itemSize;
            if (shown) {
                const shiftedX = shiftPoint(touchX, x, width, 1, distortion);
                const shiftedY = shiftPoint(touchY, y, height, 1, distortion);
                const scaledX = scalePoint(touchX, x, size, width, 1, distortion, scale);
                const scaledY = scalePoint(touchY, y, size, height, 1, distortion, scale);
                size = 2 * Math.min(Math.abs(scaledX - shiftedX), Math.abs(scaledY - shiftedY));
                x = shiftedX;
                y = shiftedY;
            }
            context.moveTo(x + size / 2, y);
            context.arc(x, y, size / 2, 0, Math.PI * 2);
        }
    }
    context.fill();
}

// --- The backdrop ---

/** A spring toward [target], stepped by [dt] seconds. */
function step(spring, value, velocity, target, dt) {
    const force = -spring.stiffness * (value - target) - 2 * spring.damping * Math.sqrt(spring.stiffness) * velocity;
    velocity += force * dt;
    return [value + velocity * dt, velocity];
}

/** The idle path: a slow figure of eight around the middle, as on the Pro screen. */
function pathPoint(phase, width, height) {
    const angle = 2 * Math.PI * phase;
    return [
        width * (0.5 + 0.3 * Math.sin(angle)),
        height * (0.5 + 0.25 * Math.sin(2 * angle + Math.PI / 3) * Math.cos(angle / 2)),
    ];
}

export function startLens(canvas) {
    const context = canvas.getContext("2d");
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0;
    let height = 0;
    let grid = null;
    let color = "";
    let pointer = null; // The last pointer position, while it's recent.
    let pointerAt = 0;
    let lens = null; // [x, y, vx, vy]
    let progress = 0;
    let progressVelocity = 0;
    let last = 0;
    let frame = 0;

    const readColor = () => {
        color = getComputedStyle(canvas).getPropertyValue("--lens-dots").trim();
    };

    const resize = () => {
        const ratio = window.devicePixelRatio || 1;
        width = canvas.clientWidth;
        height = canvas.clientHeight;
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
        const cell = DOT_SIZE * SPACING;
        grid = calculateGrid(width, height, fullGridCount(width, height, Math.round((width / cell) * (height / cell))), DOT_SIZE);
        readColor();
    };

    const draw = (x, y, p) => {
        context.clearRect(0, 0, width, height);
        drawLens(context, grid, width, height, x, y, p, color);
    };

    const still = () => {
        const [x, y] = pathPoint(STILL_PHASE, width, height);
        draw(x, y, 1);
    };

    const tick = (now) => {
        frame = 0;
        const dt = Math.min((now - (last || now)) / 1000, 1 / 30);
        last = now;
        const idle = !pointer || now - pointerAt > IDLE_MS;
        const [tx, ty] = idle ? pathPoint((now % PERIOD_MS) / PERIOD_MS, width, height) : pointer;
        if (!lens) lens = [tx, ty, 0, 0];
        [lens[0], lens[2]] = step(FOLLOW, lens[0], lens[2], tx, dt);
        [lens[1], lens[3]] = step(FOLLOW, lens[1], lens[3], ty, dt);
        [progress, progressVelocity] = step(GROWTH, progress, progressVelocity, 1, dt);
        draw(lens[0], lens[1], Math.max(progress, 0));
        schedule();
    };

    const schedule = () => {
        if (!frame && !reduce.matches && !document.hidden) frame = requestAnimationFrame(tick);
    };

    const onPointer = (event) => {
        pointer = [event.clientX, event.clientY];
        pointerAt = performance.now();
    };

    resize();
    addEventListener("resize", () => {
        resize();
        if (reduce.matches) still();
    });
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
        readColor();
        if (reduce.matches) still();
    });
    addEventListener("pointermove", onPointer, { passive: true });
    addEventListener("pointerdown", onPointer, { passive: true });
    document.documentElement.addEventListener("pointerleave", () => (pointer = null));
    document.addEventListener("visibilitychange", () => {
        last = 0;
        schedule();
    });
    reduce.addEventListener("change", () => (reduce.matches ? still() : schedule()));
    if (reduce.matches) still();
    else schedule();
}
