// ---------------------------------------------------------------------------
// Neo Vysser speedometer
// Public API is unchanged from the template: setEngine, setSpeed, setRPM,
// setFuel, setHealth, setGear, setHeadlights, setLeftIndicator,
// setRightIndicator, setSeatbelts, setSpeedMode, setOdometer.
// ---------------------------------------------------------------------------

const CONFIG = {
    rpmMax: 8,
    rpmRedline: 7,
    lowFuel: 0.15,
    lowHealth: 0.25,
    barWidth: 126,
};

const SPEED_MODES = [
    { unit: 'KMH',   factor: 3.6,      max: 320, major: 40, minor: 20 },
    { unit: 'MPH',   factor: 2.236936, max: 200, major: 20, minor: 10 },
    { unit: 'KNOTS', factor: 1.943844, max: 180, major: 20, minor: 10 },
];

const SWEEP_START = -135;
const SWEEP = 270;
const SVG_NS = 'http://www.w3.org/2000/svg';

let elements = {};
let speedMode = 1;
let indicators = 0;
let lastSpeed = 0;
let requestedGear = 'N';

const dials = {
    rpm:   { cur: 0, target: 0, node: null },
    speed: { cur: 0, target: 0, node: null },
};
let animFrame = null;

// ---------- helpers ----------

const clamp01 = n => Math.min(1, Math.max(0, Number(n) || 0));

const polar = (r, deg) => {
    const a = deg * Math.PI / 180;
    return [r * Math.sin(a), -r * Math.cos(a)];
};

function make(tag, attrs, text) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const key in attrs) node.setAttribute(key, attrs[key]);
    if (text !== undefined) node.textContent = text;
    return node;
}

function buildScale(group, { max, major, minor, redFrom }) {
    group.replaceChildren();
    const steps = Math.round(max / minor);
    for (let i = 0; i <= steps; i++) {
        const v = i * minor;
        const isMajor = Math.abs(v / major - Math.round(v / major)) < 1e-6;
        const red = redFrom != null && v >= redFrom - 1e-6;
        const deg = SWEEP_START + SWEEP * v / max;

        const [x1, y1] = polar(150, deg);
        const [x2, y2] = polar(isMajor ? 130 : 141, deg);
        group.appendChild(make('line', {
            x1, y1, x2, y2,
            class: `tick ${isMajor ? 'major' : 'minor'}${red ? ' red' : ''}`,
        }));

        if (isMajor) {
            const [lx, ly] = polar(105, deg);
            group.appendChild(make('text', {
                x: lx, y: ly, dy: '.35em',
                class: `tick-label${red ? ' red' : ''}`,
            }, v));
        }
    }
}

function buildRedZone(path) {
    const from = SWEEP_START + SWEEP * CONFIG.rpmRedline / CONFIG.rpmMax;
    const [x0, y0] = polar(153, from);
    const [x1, y1] = polar(153, SWEEP_START + SWEEP);
    path.setAttribute('d', `M${x0} ${y0} A153 153 0 0 1 ${x1} ${y1}`);
}

// Engine-turned (guilloche) finish on the dial faces
function buildTurning(group) {
    group.replaceChildren();
    for (let i = 0; i < 120; i++) {
        const [x1, y1] = polar(26, i * 3);
        const [x2, y2] = polar(160, i * 3);
        group.appendChild(make('line', { x1, y1, x2, y2, class: 'turn-line' }));
    }
}

function moveDial(name, fraction) {
    dials[name].target = clamp01(fraction);
    if (!animFrame) animFrame = requestAnimationFrame(stepDials);
}

function stepDials() {
    let moving = false;
    for (const name in dials) {
        const d = dials[name];
        const diff = d.target - d.cur;
        if (Math.abs(diff) < 0.0005) {
            d.cur = d.target;
        } else {
            d.cur += diff * 0.22;
            moving = true;
        }
        d.node.setAttribute('transform', `rotate(${SWEEP_START + SWEEP * d.cur})`);
    }
    animFrame = moving ? requestAnimationFrame(stepDials) : null;
}

// ---------- public API ----------

function setEngine(state) {
    elements.engine.classList.toggle('on', !!state);
    elements.dash.classList.toggle('engine-off', !state);
}

function setSpeed(speed) {
    lastSpeed = Number(speed) || 0;
    renderGear();
    const mode = SPEED_MODES[speedMode] || SPEED_MODES[0];
    const converted = Math.abs(lastSpeed) * mode.factor;
    elements.speed.textContent = Math.round(converted);
    elements.speedUnit.textContent = mode.unit;
    moveDial('speed', converted / mode.max);
}

function setRPM(rpm) {
    const fraction = clamp01(rpm);
    moveDial('rpm', fraction);
    elements.dash.classList.toggle('redline', fraction * CONFIG.rpmMax >= CONFIG.rpmRedline);
}

function setFuel(fuel) {
    const f = clamp01(fuel);
    elements.fuel.setAttribute('width', CONFIG.barWidth * f);
    elements.fuel.classList.toggle('low', f < CONFIG.lowFuel);
}

function setHealth(health) {
    const h = clamp01(health);
    elements.health.setAttribute('width', CONFIG.barWidth * h);
    elements.health.classList.toggle('low', h < CONFIG.lowHealth);
}

// Negative speed means the car is rolling backwards, so the display shows R
// whatever gear the host last sent. It goes back to that gear once speed is >= 0.
const REVERSE_SPEED = -0.3;

function gearLabel(gear) {
    const raw = String(gear ?? '').trim().toUpperCase();
    if (raw === '-1' || raw === 'R' || raw === 'REV' || raw === 'REVERSE') return 'R';
    if (raw === '0' || raw === '' || raw === 'N' || raw === 'NEUTRAL') return 'N';
    return raw;
}

function renderGear() {
    if (!elements.gear) return;
    elements.gear.textContent = lastSpeed < REVERSE_SPEED ? 'R' : gearLabel(requestedGear);
}

function setGear(gear) {
    requestedGear = gear;
    renderGear();
}

function setHeadlights(state) {
    const mode = Number(state) || 0;
    const active = mode === 1 || mode === 2;
    elements.headlights.classList.toggle('on', mode === 1);
    elements.headlights.classList.toggle('high', mode === 2);
    elements.dash.classList.toggle('headlights-on', active);
}

function renderIndicators() {
    elements.indicatorLeft.classList.toggle('on', !!(indicators & 0b01));
    elements.indicatorRight.classList.toggle('on', !!(indicators & 0b10));
}

function setLeftIndicator(state) {
    indicators = (indicators & 0b10) | (state ? 0b01 : 0b00);
    renderIndicators();
}

function setRightIndicator(state) {
    indicators = (indicators & 0b01) | (state ? 0b10 : 0b00);
    renderIndicators();
}

function setSeatbelts(state) {
    elements.seatbelts.classList.toggle('on', !!state);
}

function setSpeedMode(mode) {
    speedMode = SPEED_MODES[mode] ? mode : 0;
    const m = SPEED_MODES[speedMode];
    buildScale(elements.speedTicks, { max: m.max, major: m.major, minor: m.minor });
    setSpeed(lastSpeed);
}

function setOdometer(distance) {
    elements.odometer.textContent = (Number(distance) || 0).toFixed(1) + ' MI';
    // Keep the black box snug around the text as the number grows
    try {
        const b = elements.odometer.getBBox();
        const box = elements.odometerBox;
        box.setAttribute('x', b.x - 8);
        box.setAttribute('y', b.y - 3);
        box.setAttribute('width', b.width + 16);
        box.setAttribute('height', b.height + 6);
    } catch (e) {}
}

// ---------- startup ----------

function init() {
    const $ = id => document.getElementById(id);
    elements = {
        dash: $('dash'),
        engine: $('engine'),
        speed: $('speed'),
        speedUnit: $('speedUnit'),
        fuel: $('fuel'),
        health: $('health'),
        gear: $('gear'),
        headlights: $('headlights'),
        indicators: $('indicators'),
        indicatorLeft: $('indicatorLeft'),
        indicatorRight: $('indicatorRight'),
        seatbelts: $('seatbelts'),
        odometer: $('odometer'),
        odometerBox: $('odometerBox'),
        tachTicks: $('tachTicks'),
        speedTicks: $('speedTicks'),
    };
    dials.rpm.node = $('rpmNeedle');
    dials.speed.node = $('speedNeedle');

    buildScale(elements.tachTicks, {
        max: CONFIG.rpmMax, major: 1, minor: 0.5, redFrom: CONFIG.rpmRedline,
    });
    buildRedZone($('tachRed'));
    buildTurning($('tachTurn'));
    buildTurning($('speedTurn'));

    setSpeedMode(speedMode);
    setEngine(false);
    setRPM(0);
    setFuel(1);
    setHealth(1);
    setGear(0);
    setHeadlights(0);
    setSeatbelts(false);
    setOdometer(0);
    stepDials();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
