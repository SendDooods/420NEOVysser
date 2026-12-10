// Move / resize the cluster. Click "Edit layout" (top left), then drag the
// cluster to move it and drag the dot at its corner to resize.
(() => {
    const KEY = 'spyker-c8-aileron-layout';
    const MIN_WIDTH = 260;

    const dash = document.getElementById('dash');
    const handle = document.getElementById('resizeHandle');
    const toggle = document.getElementById('layoutToggle');
    const reset = document.getElementById('layoutReset');
    const done = document.getElementById('layoutDone');
    const actions = document.getElementById('editActions');

    const COLOR_KEY = 'spyker-c8-aileron-color';
    const DEFAULT_COLOR = [255, 140, 0];
    const sliders = ['colorR', 'colorG', 'colorB'].map(id => document.getElementById(id));
    let color = DEFAULT_COLOR.slice();

    function applyColor() {
        const max = Math.max(...color);
        const hot = max
            ? color.map(v => { const s = v * 255 / max; return s + (255 - s) * 0.08; })
            : [90, 90, 90];
        const dark = color.map(v => v * 0.55);
        const deep = color.map(v => v * 0.25);
        const rgb = a => a.map(Math.round).join(', ');
        const root = document.documentElement.style;
        root.setProperty('--accent', `rgb(${rgb(color)})`);
        root.setProperty('--accent-hot', `rgb(${rgb(hot)})`);
        root.setProperty('--accent-dark', `rgb(${rgb(dark)})`);
        root.setProperty('--accent-deep', `rgba(${rgb(deep)}, 0.8)`);
        sliders.forEach((s, i) => { if (s) s.value = color[i]; });
    }

    function saveColor() {
        try { localStorage.setItem(COLOR_KEY, JSON.stringify(color)); } catch (e) {}
    }

    try {
        const savedColor = JSON.parse(localStorage.getItem(COLOR_KEY));
        if (Array.isArray(savedColor) && savedColor.length === 3 && savedColor.every(v => v >= 0 && v <= 255)) {
            color = savedColor;
        }
    } catch (e) {}
    applyColor();

    sliders.forEach((s, i) => {
        if (!s) return;
        s.addEventListener('input', () => {
            color[i] = Number(s.value);
            applyColor();
            saveColor();
        });
    });

    let layout = null;
    const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

    function apply() {
        const maxW = Math.max(MIN_WIDTH, innerWidth);
        layout.width = clamp(layout.width, MIN_WIDTH, maxW);
        layout.left = clamp(layout.left, -layout.width + 60, innerWidth - 60);
        layout.top = clamp(layout.top, 0, Math.max(0, innerHeight - 40));
        dash.style.transform = 'none';
        dash.style.bottom = 'auto';
        dash.style.width = layout.width + 'px';
        dash.style.left = layout.left + 'px';
        dash.style.top = layout.top + 'px';
        placeControls();
    }

    function placeControls() {
        const r = dash.getBoundingClientRect();
        dash.classList.toggle('flip-below', r.top < 130 && innerHeight - r.bottom > 130);
    }

    function save() {
        try { localStorage.setItem(KEY, JSON.stringify(layout)); } catch (e) {}
    }

    function load() {
        try {
            const saved = JSON.parse(localStorage.getItem(KEY));
            if (saved && isFinite(saved.left) && isFinite(saved.top) && isFinite(saved.width)) return saved;
        } catch (e) {}
        return null;
    }

    function useDefault() {
        dash.style.cssText = '';
        const r = dash.getBoundingClientRect();
        layout = { left: r.left, top: r.top, width: r.width };
    }

    function init() {
        const saved = load();
        if (saved) { layout = saved; apply(); }
        else { dash.style.cssText = ''; }
    }

    function ensureLayout() {
        if (!layout) useDefault();
    }

    function setEditing(on) {
        if (on) ensureLayout();
        dash.classList.toggle('editing', on);
        toggle.setAttribute('aria-pressed', on);
        actions.hidden = !on;
        if (on) apply(); else { placeControls(); save(); }
    }

    toggle.addEventListener('click', () => setEditing(!dash.classList.contains('editing')));
    done.addEventListener('click', () => setEditing(false));
    reset.addEventListener('click', () => {
        color = DEFAULT_COLOR.slice();
        applyColor();
        try { localStorage.removeItem(COLOR_KEY); } catch (e) {}
        try { localStorage.removeItem(KEY); } catch (e) {}
        layout = null;
        dash.style.cssText = '';
        useDefault();
        apply();
    });

    let drag = null;
    dash.addEventListener('pointerdown', e => {
        if (!dash.classList.contains('editing') || e.target === handle || e.target.closest('button, .color-panel')) return;
        drag = { x: e.clientX, y: e.clientY, left: layout.left, top: layout.top };
        dash.setPointerCapture(e.pointerId);
        e.preventDefault();
    });
    dash.addEventListener('pointermove', e => {
        if (!drag) return;
        layout.left = drag.left + e.clientX - drag.x;
        layout.top = drag.top + e.clientY - drag.y;
        apply();
    });
    const endDrag = () => { if (drag) { drag = null; save(); } };
    dash.addEventListener('pointerup', endDrag);
    dash.addEventListener('pointercancel', endDrag);

    let size = null;
    handle.addEventListener('pointerdown', e => {
        size = { x: e.clientX, width: layout.width };
        handle.setPointerCapture(e.pointerId);
        e.preventDefault();
        e.stopPropagation();
    });
    handle.addEventListener('pointermove', e => {
        if (!size) return;
        layout.width = size.width + (e.clientX - size.x);
        apply();
    });
    const endSize = () => { if (size) { size = null; save(); } };
    handle.addEventListener('pointerup', endSize);
    handle.addEventListener('pointercancel', endSize);

    dash.addEventListener('wheel', e => {
        if (!dash.classList.contains('editing')) return;
        e.preventDefault();
        layout.width *= e.deltaY < 0 ? 1.05 : 0.95;
        apply();
        save();
    }, { passive: false });

    addEventListener('resize', () => { if (layout) apply(); });

    init();
    placeControls();
})();
