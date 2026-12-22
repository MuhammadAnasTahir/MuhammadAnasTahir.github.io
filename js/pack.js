/* ═══════════════════════════════════════
   HERO BACKDROP: Online Bin Packing, solved live
   Items of random (Weibull) size arrive one at a time and must be placed
   before the next one is seen. Each goes to the fullest bin it still fits
   in, the classic Best Fit rule that the LLM4AD paper is measured against.
   When nothing fits, the fullest bin is shipped out and a fresh one opens.
   Arrivals settle after a few seconds so the page is calm to read, and pick
   up again while the pointer moves over the hero. Clicking sends in an item.
═══════════════════════════════════════ */

(() => {
    const canvas = document.getElementById('heroPack');
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext('2d');
    const still = matchMedia('(prefers-reduced-motion: reduce)');

    const GAP = 6;           // px between items and between bins
    const DROP = 620;        // ms for an item to fall into place
    const SHIP = 700;        // ms for a full bin to leave
    const GLOW = 1500;       // ms before a new item settles to its own tint
    const EVERY = 2200;      // ms between arrivals
    const AWAKE = 5000;      // ms of arrivals after load or the last movement

    let W = 0, H = 0, colW = 0, bins = [], colors = null;
    let raf = 0, timer = 0, onScreen = true, awakeUntil = 0;

    const now = () => performance.now();
    const clamp = t => Math.max(0, Math.min(1, t));
    const easeOut = t => 1 - Math.pow(1 - t, 4);
    const easeIn = t => t * t * t;

    // Weibull(shape 3), scaled so a bin holds roughly three to five items
    const itemSize = () => Math.max(0.1, Math.min(0.5, 0.27 * Math.pow(-Math.log(1 - Math.random()), 1 / 3)));
    const used = bin => bin.items.reduce((s, it) => s + it.size, 0);

    function readColors() {
        const css = getComputedStyle(document.documentElement);
        const get = n => css.getPropertyValue(n).trim();
        const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
        colors = {
            tints: ['--pack-1', '--pack-2', '--pack-3', '--pack-4'].map(n => rgb(get(n))),
            fresh: rgb(get('--pack-new')),
            bin: get('--pack-bin')
        };
    }

    function place(size, at) {
        let best = null, room = Infinity;
        for (const bin of bins) {
            const left = 1 - used(bin) - size;
            if (left >= 0 && left < room) { best = bin; room = left; }
        }
        if (!best) {
            best = bins.reduce((a, b) => (used(b) > used(a) ? b : a));
            best.leaving = best.items;
            best.leftAt = at;
            best.items = [];
            at += SHIP * 0.55;   // the item waits for the bin to clear
        }
        best.items.push({ size, at, tint: Math.min(3, Math.floor((size - 0.1) / 0.09)) });
    }

    function build() {
        const n = Math.max(5, Math.round(W / 84));
        colW = (W - GAP * (n - 1)) / n;
        bins = Array.from({ length: n }, () => ({ items: [], leaving: null, leftAt: 0 }));
        // Open on a busy floor: fill about two thirds of the space
        const t0 = still.matches ? -1e6 : now() + 150;
        let i = 0;
        while (bins.reduce((s, b) => s + used(b), 0) < n * 0.68) {
            const size = itemSize();
            if (!bins.some(b => used(b) + size <= 1)) break;
            place(size, t0 + i++ * 42);
        }
        // Best Fit fills in order, so shuffle which bin stands where
        for (let k = bins.length - 1; k > 0; k--) {
            const j = Math.floor(Math.random() * (k + 1));
            [bins[k], bins[j]] = [bins[j], bins[k]];
        }
    }

    function block(x, y, w, h, rgb, alpha = 1) {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, y, w, h, 4); else ctx.rect(x, y, w, h);
        ctx.fill();
        ctx.globalAlpha = 1;
    }

    function draw() {
        raf = 0;
        const t = now();
        let moving = false;
        ctx.clearRect(0, 0, W, H);

        bins.forEach((bin, i) => {
            const x = i * (colW + GAP);
            ctx.fillStyle = colors.bin;
            ctx.fillRect(x, 0, colW, H);

            if (bin.leaving) {
                const p = clamp((t - bin.leftAt) / SHIP);
                let y = H + easeIn(p) * H;
                for (const it of bin.leaving) {
                    const h = it.size * H;
                    y -= h;
                    block(x, y, colW, h - GAP, colors.tints[it.tint]);
                }
                if (p >= 1) bin.leaving = null; else moving = true;
            }

            let floor = H;
            for (const it of bin.items) {
                const h = it.size * H;
                floor -= h;
                const p = clamp((t - it.at) / DROP);
                const age = clamp((t - it.at - DROP) / GLOW);
                if (age < 1) moving = true;
                if (p === 0) continue;
                const y = -h + (floor + h) * easeOut(p);
                const c = colors.tints[it.tint].map((v, k) => v + (colors.fresh[k] - v) * (1 - age));
                block(x, y, colW, h - GAP, c);
            }
        });
        if (moving) request();
    }
    const request = () => { if (!raf && onScreen && !document.hidden) raf = requestAnimationFrame(draw); };

    function arrive() {
        place(itemSize(), now());
        request();
    }
    function stop() { clearInterval(timer); timer = 0; }
    function wake() {
        awakeUntil = now() + AWAKE;
        if (timer || !onScreen || document.hidden || still.matches) return;
        timer = setInterval(() => { if (now() > awakeUntil) stop(); else arrive(); }, EVERY);
    }

    function resize() {
        const r = canvas.getBoundingClientRect();
        if (!r.width || (Math.round(r.width) === W && Math.round(r.height) === H)) return;
        const rebuild = Math.round(r.width) !== W;
        const dpr = Math.min(2, devicePixelRatio || 1);
        W = Math.round(r.width); H = Math.round(r.height);
        canvas.width = W * dpr; canvas.height = H * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (rebuild) build();
        draw();
    }

    readColors();
    new ResizeObserver(resize).observe(canvas);
    new IntersectionObserver(([e]) => {
        onScreen = e.isIntersecting;
        if (onScreen) { wake(); request(); } else stop();
    }).observe(canvas);
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else request(); });
    still.addEventListener('change', stop);
    document.getElementById('hero').addEventListener('pointermove', wake, { passive: true });
    canvas.addEventListener('pointerdown', () => { if (!still.matches) { arrive(); wake(); } });

    // main.js calls this when the theme flips, so colours change in step
    window.repaintPack = () => { readColors(); cancelAnimationFrame(raf); draw(); };
})();
