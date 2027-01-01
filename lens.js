// Lens Launcher's bubble lens, drawn over a grid of dots behind the page.
//
// The math is a line-for-line port of Lens Launcher's pure Kotlin lens (github.com/ricknout/lens-launcher,
// core/lens: LensCalculator's polarShift and polarMagnification, and LensLayout's polarLayout), after Sarkar &
// Brown's "Graphical Fisheye Views" (1993). Keep it in step with those files rather than changing it here. The dots
// and their figure-of-eight drift follow the Pro screen's backdrop (settings/pro/LensBackdrop.kt).

const DOT_SIZE = 12; // A dot at rest, in CSS pixels.
const SPACING = 4; // How many dot widths apart the dots sit.
const MAGNIFICATION = 2.5; // Lens Launcher's default bubble magnification.
const MAX_RADIUS = 320; // The bubble's radius on a large screen, in CSS pixels.
const RADIUS_SHARE = 0.6; // On a small screen, the radius as a share of its shorter side.
const SCALE = 2; // Dots near the middle grow this much more, fading to none at the rim.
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
        width,
        height,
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

const HALF_DIAGONAL = 0.7071068; // Half a square's diagonal over its side.
const DEEPEST_SQUEEZE = 2 / 3; // Where, as a share of the radius, the bubble squeezes most.

/** Sarkar & Brown's polar transformation, bounded to [radius]: where the point [x], [y] moves. */
function polarShift(focusX, focusY, x, y, radius, magnification) {
    const vx = x - focusX;
    const vy = y - focusY;
    const r = Math.sqrt(vx * vx + vy * vy);
    if (r === 0 || r >= radius || magnification === 1) return [x, y];
    const t = r / radius;
    const h = magnification * t + (2 - 2 * magnification) * t * t + (magnification - 1) * t * t * t;
    const k = (radius * h) / r;
    return [focusX + vx * k, focusY + vy * k];
}

/** How much [polarShift] enlarges a small square at [distance] from the focus. */
function polarMagnification(distance, radius, magnification) {
    if (distance >= radius) return 1;
    const t = distance / radius;
    const m = magnification;
    const outward = m - 4 * (m - 1) * t + 3 * (m - 1) * t * t;
    if (t === 0) return m;
    const around = m + (2 - 2 * m) * t + (m - 1) * t * t;
    return Math.min(outward, around);
}

// --- LensLayout, the bubble branch (polarLayout), through LensEngine's progress ---

function drawLens(context, grid, touchX, touchY, progress, color) {
    const magnification = 1 + (MAGNIFICATION - 1) * progress;
    const maxScale = MIN_SCALE + (SCALE - MIN_SCALE) * progress;
    const radius = Math.min(MAX_RADIUS, RADIUS_SHARE * Math.min(grid.width, grid.height));
    context.fillStyle = color;
    context.beginPath();
    let index = 0;
    for (let row = 0; row < grid.rows; row++) {
        for (let column = 0; column < grid.columns && index < grid.count; column++, index++) {
            let x = (column + 1) * grid.spacingHorizontal + column * grid.itemSize + grid.itemSize / 2;
            let y = (row + 1) * grid.spacingVertical + row * grid.itemSize + grid.itemSize / 2;
            const width = grid.itemSize;
            let size = width;
            if (magnification > 1) {
                const dx = x - touchX;
                const dy = y - touchY;
                const distance = Math.sqrt(dx * dx + dy * dy);
                const fade = distance < radius ? (1 - distance / radius) ** 2 : 0;
                const scale = MIN_SCALE + (maxScale - MIN_SCALE) * fade;
                const reach = scale * width * HALF_DIAGONAL;
                [x, y] = polarShift(touchX, touchY, x, y, radius, magnification);
                if (distance - reach < radius) {
                    const near = Math.max(distance - reach, 0);
                    const far = distance + reach;
                    const deepest = radius * DEEPEST_SQUEEZE;
                    let least = Math.min(
                        polarMagnification(near, radius, magnification),
                        polarMagnification(far, radius, magnification),
                    );
                    if (deepest >= near && deepest <= far) {
                        least = Math.min(least, polarMagnification(deepest, radius, magnification));
                    }
                    size = width * scale * least;
                }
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
        drawLens(context, grid, x, y, p, color);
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
