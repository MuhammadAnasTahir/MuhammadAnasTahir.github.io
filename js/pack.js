/* ═══════════════════════════════════════
   HERO BACKDROP: Online Bin Packing, solved live
   Items of random (Weibull) size arrive one at a time and must be placed
   before the next one is seen. Each goes to the fullest bin it still fits
   in, the classic Best Fit rule that the LLM4AD paper is measured against.
   When nothing fits, the fullest bin is shipped out and a fresh one opens.
   Left alone it idles: now and then a block brightens and dims again, or a
   new one drifts in. The hero gets busier while the pointer moves over it,
   and clicking sends in an item. Off for visitors who ask for less motion.
═══════════════════════════════════════ */

function createPack(canvas, { tokens, bin, live, pace = 1, frame = 0, glow: peak = 1, beside = 0, after = 0 }) {
    const ctx = canvas.getContext('2d');
    const still = matchMedia('(prefers-reduced-motion: reduce)');

    const GAP = 6;           // px between items and between bins
    const DROP = 620 * pace;   // ms for an item to fall into place
    const SHIP = 700 * pace;   // ms for a full bin to leave
    const GLOW = 1500 * pace;  // ms before a new item settles to its own tint
    const EVERY = 2200;      // ms between arrivals
    const AWAKE = 5000;      // ms of quicker arrivals after load or the last movement
    const SHIMMER = 3600;    // ms for a block to brighten and dim again

    let W = 0, H = 0, colW = 0, bins = [], colors = null;
    let raf = 0, timer = 0, idle = 0, beat = 0, lastDraw = 0, onScreen = live, awakeUntil = 0;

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
            tints: [1, 2, 3, 4].map(n => rgb(get(`--${tokens}-${n}`))),
            fresh: rgb(get(`--${tokens}-new`)),
            bin: bin ? get(bin) : null
        };
    }

    // The bins allowed to move. With `beside` set (the content column's width)
    // that is only the ones in the margins, never those behind the cards.
    // With `after` it is those past that share of the width, clear of the text.
    function lively() {
        if (after && W > 860) return bins.filter((_, i) => i * (colW + GAP) >= W * after);
        if (!beside) return bins;
        const edge = (W - beside) / 2;
        const out = bins.filter((_, i) => {
            const mid = i * (colW + GAP) + colW / 2;
            return mid < edge || mid > W - edge;
        });
        return out.length ? out : [bins[0], bins[bins.length - 1]];
    }

    function place(size, at, glow = true, among = bins) {
        let best = null, room = Infinity;
        for (const bin of among) {
            const left = 1 - used(bin) - size;
            if (left >= 0 && left < room) { best = bin; room = left; }
        }
        if (!best) {
            best = among.reduce((a, b) => (used(b) > used(a) ? b : a));
            best.leaving = best.items;
            best.leftAt = at;
            best.items = [];
            at += SHIP * 0.55;   // the item waits for the bin to clear
        }
        best.items.push({ size, at, glow, tint: Math.min(3, Math.floor((size - 0.1) / 0.09)) });
    }

    function build() {
        const n = Math.max(5, Math.round(W / 84));
        colW = (W - GAP * (n - 1)) / n;
        bins = Array.from({ length: n }, () => ({ items: [], leaving: null, leftAt: 0 }));
        // Open on a busy floor: keep packing until every bin is in use
        const t0 = still.matches || !live ? -1e6 : now() + 150;
        let i = 0;
        while (bins.some(b => !b.items.length)) place(itemSize(), t0 + i++ * 26, false);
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
        if (t - lastDraw < frame) { request(); return; }
        lastDraw = t;
        let moving = false;
        ctx.clearRect(0, 0, W, H);

        bins.forEach((bin, i) => {
            const x = i * (colW + GAP);
            if (colors.bin) { ctx.fillStyle = colors.bin; ctx.fillRect(x, 0, colW, H); }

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
                const age = it.glow ? clamp((t - it.at - DROP) / GLOW) : p;
                if (age < 1) moving = true;
                if (p === 0) continue;
                const y = -h + (floor + h) * easeOut(p);
                let lit = it.glow ? (1 - age) * peak : 0;
                if (it.shimmer) {
                    const q = (t - it.shimmer) / SHIMMER;
                    if (q >= 1) it.shimmer = 0;
                    else { lit = Math.max(lit, 0.42 * Math.sin(Math.PI * q) ** 2); moving = true; }
                }
                const c = colors.tints[it.tint].map((v, k) => v + (colors.fresh[k] - v) * lit);
                block(x, y, colW, h - GAP, c);
            }
        });
        if (moving) request();
    }
    const request = () => { if (!raf && onScreen && !document.hidden) raf = requestAnimationFrame(draw); };

    function arrive() {
        place(itemSize(), now(), true, lively());
        request();
    }
    function shimmer() {
        const calm = lively().flatMap(b => b.items).filter(it => !it.shimmer && now() - it.at > DROP + GLOW);
        if (calm.length) calm[Math.floor(Math.random() * calm.length)].shimmer = now();
        request();
    }
    // One small thing every second or so, at uneven gaps so it never pulses.
    // Fewer blocks in play means longer gaps, so narrow margins stay calm.
    function breathe() {
        clearTimeout(idle);
        if (!onScreen || document.hidden || still.matches) return;
        idle = setTimeout(() => {
            if (++beat % 4 === 0 && !timer) arrive(); else shimmer();
            breathe();
        }, (700 + Math.random() * 900) * Math.max(1, 24 / lively().flatMap(b => b.items).length));
    }
    function stop() { clearInterval(timer); clearTimeout(idle); timer = 0; }
    function wake() {
        awakeUntil = now() + AWAKE;
        if (timer || !onScreen || document.hidden || still.matches) return;
        timer = setInterval(() => { if (now() > awakeUntil) { clearInterval(timer); timer = 0; } else arrive(); }, EVERY);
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
        lastDraw = 0;
        draw();
    }

    readColors();
    new ResizeObserver(resize).observe(canvas);
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else { request(); breathe(); } });
    still.addEventListener('change', () => { stop(); breathe(); });

    return {
        arrive, wake,
        see(visible) { onScreen = visible; if (visible) { if (live) wake(); request(); breathe(); } else stop(); },
        repaint() { readColors(); cancelAnimationFrame(raf); lastDraw = 0; draw(); }
    };
}

(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const root = document.documentElement;
    const heroEl = document.getElementById('hero');
    const heroCanvas = document.getElementById('heroPack');

    const hero = createPack(heroCanvas, { tokens: 'pack', bin: '--pack-bin', live: true, after: 0.5 });
    const wall = createPack(document.getElementById('sitePack'), { tokens: 'wall', live: false, pace: 2.2, frame: 30, glow: 0.45, beside: 1200 });

    new IntersectionObserver(([e]) => hero.see(e.isIntersecting)).observe(heroCanvas);
    // The hero has its own blocks, so the wall waits until it is mostly gone
    // (a hidden tab reports ratio 0, so other tabs always show it).
    new IntersectionObserver(([e]) => {
        const on = e.intersectionRatio < 0.3;
        root.classList.toggle('wall-on', on);
        wall.see(on);
    }, { threshold: [0, 0.3] }).observe(heroEl);
    heroEl.addEventListener('pointermove', hero.wake, { passive: true });
    heroCanvas.addEventListener('pointerdown', () => { if (!still.matches) { hero.arrive(); hero.wake(); } });

    // Called by main.js: recolour with the theme, and drop a few blocks into
    // the wall when the tab changes
    window.repaintPack = () => { hero.repaint(); wall.repaint(); };
    window.stirWall = () => {
        if (still.matches) return;
        for (let i = 0; i < 4; i++) setTimeout(wall.arrive, 120 + i * 260);
    };
})();
