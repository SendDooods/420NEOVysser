// Preview-only simulated drive. Does nothing unless the page is opened as index.html?demo
// Delete this file (and its <script> tag) in production – it is not needed by the speedometer.
(() => {
    if (!new URLSearchParams(location.search).has('demo')) return;

    const GEAR_TOP = [0, 17, 30, 43, 56, 68, 80];
    const MAX_SPEED = 78;

    function start() {
        document.body.classList.add('demo');

        let v = 0;
        let phase = 'idle';
        let phaseTime = 0;
        let odo = 4821.3;
        let mode = 1;
        let last = performance.now();

        setEngine(true);
        setHeadlights(1);
        setSeatbelts(true);
        setFuel(0.72);
        setHealth(0.93);
        setSpeedMode(mode);

        let lights = 1;
        addEventListener('keydown', e => {
            if (e.key === 'm' || e.key === 'M') { mode = (mode + 1) % 3; setSpeedMode(mode); }
            if (e.key === 'h' || e.key === 'H') { lights = (lights + 1) % 3; setHeadlights(lights); }
        });

        function frame(now) {
            const dt = Math.min((now - last) / 1000, 0.1);
            last = now;
            phaseTime += dt;

            if (phase === 'idle' && phaseTime > 3) { phase = 'accel'; phaseTime = 0; }
            else if (phase === 'accel') {
                v += 16 * (1 - v / 95) * dt;
                if (v >= MAX_SPEED) { phase = 'brake'; phaseTime = 0; }
            } else if (phase === 'brake') {
                v = Math.max(0, v - 28 * dt);
                if (v === 0) { phase = 'idle'; phaseTime = 0; }
            }

            let gear = 1;
            while (gear < 6 && v > GEAR_TOP[gear]) gear++;
            const top = GEAR_TOP[gear];
            const low = gear === 1 ? 0 : GEAR_TOP[gear - 1] * 0.62;
            const rpm = gear === 1
                ? 0.125 + (0.93 - 0.125) * (v / top)
                : 0.45 + 0.48 * Math.min(1, (v - low) / (top - low));

            setSpeed(v);
            setRPM(v < 0.2 && phase !== 'accel' ? 0.125 : rpm);
            setGear(v < 0.2 && phase === 'idle' ? 0 : gear);

            setLeftIndicator(phase === 'idle' && phaseTime < 2);
            setRightIndicator(false);

            odo += v * dt / 1609.34;
            setOdometer(odo);

            requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
})();
