/* ═══════════════════════════════════════
   THEME TOGGLE
═══════════════════════════════════════ */

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const html        = document.documentElement;
const themeToggle = document.getElementById('themeToggle');
const themeIcon   = document.getElementById('themeIcon');

/* SVG icons — sun shown in dark mode (click → go light)
                moon shown in light mode (click → go dark)
   stroke="currentColor" inline so they always inherit button color */
const SUN_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><line x1="12" y1="2" x2="12" y2="6"/><line x1="12" y1="18" x2="12" y2="22"/><line x1="4.93" y1="4.93" x2="7.76" y2="7.76"/><line x1="16.24" y1="16.24" x2="19.07" y2="19.07"/><line x1="2" y1="12" x2="6" y2="12"/><line x1="18" y1="12" x2="22" y2="12"/><line x1="4.93" y1="19.07" x2="7.76" y2="16.24"/><line x1="16.24" y1="7.76" x2="19.07" y2="4.93"/></svg>';

const MOON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';

function setThemeIcon(theme) {
    themeIcon.innerHTML = theme === 'dark' ? SUN_SVG : MOON_SVG;
}

const savedTheme = localStorage.getItem('theme') || 'dark';
html.setAttribute('data-theme', savedTheme);
setThemeIcon(savedTheme);

function applyTheme(theme) {
    html.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
    setThemeIcon(theme);
    if (window.repaintPack) window.repaintPack();
    syncThemeColor();
}
// Browser toolbar on phones matches the page
function syncThemeColor() {
    document.querySelector('meta[name="theme-color"]').content = getComputedStyle(html).getPropertyValue('--bg').trim();
}
syncThemeColor();

// The new theme opens out from the button that was pressed
themeToggle.addEventListener('click', () => {
    const next = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    if (!document.startViewTransition || reduceMotion.matches) { applyTheme(next); return; }

    const r = themeToggle.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(() => applyTheme(next)).ready.then(() => {
        html.animate(
            { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${reach}px at ${x}px ${y}px)`] },
            { duration: 650, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', pseudoElement: '::view-transition-new(root)' }
        );
    }).catch(() => {});   // skipped (e.g. double click): the theme is applied either way
});


/* ═══════════════════════════════════════
   MOBILE HAMBURGER
═══════════════════════════════════════ */

const hamburger  = document.getElementById('hamburger');
const navLinksEl = document.getElementById('navLinks');

hamburger.addEventListener('click', () => {
    setMenu(!navLinksEl.classList.contains('open'));
});
function setMenu(open) {
    navLinksEl.classList.toggle('open', open);
    hamburger.classList.toggle('open', open);
    hamburger.setAttribute('aria-expanded', String(open));
}
document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && navLinksEl.classList.contains('open')) { setMenu(false); hamburger.focus(); }
});


/* ═══════════════════════════════════════
   SECTIONS: one scrolling page, and a menu that keeps up with it
═══════════════════════════════════════ */

const navLinkEls   = document.querySelectorAll('.nav-link[data-page]');
const pageSections = document.querySelectorAll('.page-section');
const navBrandEl   = document.querySelector('.nav-brand');

// Marker under the nav that slides to whichever section is on screen
const navMarker = document.createElement('li');
navMarker.className = 'nav-marker';
navMarker.setAttribute('role', 'presentation');
navLinksEl.appendChild(navMarker);
function moveMarker() {
    const link = navLinksEl.querySelector('.nav-link.active');
    if (!link) return;
    const pad = parseFloat(getComputedStyle(link).paddingLeft);
    navMarker.style.setProperty('--mx', link.parentElement.offsetLeft + pad + 'px');
    navMarker.style.setProperty('--mw', (link.getBoundingClientRect().width - pad * 2) / 100);
}
const markerSizes = new ResizeObserver(moveMarker);
markerSizes.observe(navLinksEl);
navLinkEls.forEach(l => markerSizes.observe(l));   // labels resize when the web font lands

let currentPage = 'home';
function setActive(pageId) {
    if (pageId === currentPage) return;
    currentPage = pageId;
    pageSections.forEach(p => p.classList.toggle('active', p.id === 'page-' + pageId));
    navLinkEls.forEach(l => {
        const on = l.dataset.page === pageId;
        l.classList.toggle('active', on);
        if (on) l.setAttribute('aria-current', 'true'); else l.removeAttribute('aria-current');
    });
    moveMarker();
    // The hero already shows the full name, so the menu only does elsewhere
    navBrandEl.classList.toggle('nav-brand--hidden', pageId === 'home');
    // A few blocks drop into the wall as one section gives way to the next
    if (window.stirWall) window.stirWall();
}
navBrandEl.classList.add('nav-brand--hidden');

// The section crossing a line just above the middle of the screen is the
// current one. While a menu jump is under way the target keeps the marker.
let jumping = 0;
function readSection() {
    if (jumping) return;
    let now = pageSections[0];
    pageSections.forEach(p => { if (p.getBoundingClientRect().top <= innerHeight * 0.45) now = p; });
    setActive(now.id.replace('page-', ''));
}
const sectionLine = new IntersectionObserver(readSection, { rootMargin: '-45% 0px -55% 0px' });
pageSections.forEach(p => sectionLine.observe(p));

function endJump() { clearTimeout(jumping); jumping = 0; readSection(); }
window.addEventListener('scrollend', () => { if (jumping) endJump(); });

// Layout position: unlike getBoundingClientRect it ignores reveal animations
function pageTop(el) {
    let top = 0;
    for (; el; el = el.offsetParent) top += el.offsetTop;
    return top;
}
function jumpTo(top) {
    clearTimeout(jumping);
    top = Math.max(0, Math.min(top, html.scrollHeight - innerHeight));
    if (reduceMotion.matches) { window.scrollTo({ top, behavior: 'instant' }); jumping = 0; return; }
    jumping = setTimeout(endJump, 1500);   // for browsers without scrollend
    // Far away: skip the middle and glide in over the last screen
    const gap = top - scrollY;
    if (Math.abs(gap) > innerHeight * 2) window.scrollTo({ top: top - Math.sign(gap) * innerHeight * 0.8, behavior: 'instant' });
    window.scrollTo({ top, behavior: 'smooth' });
}
function switchPage(pageId) {
    const target = document.getElementById('page-' + pageId);
    if (!target) return;
    setMenu(false);
    setActive(pageId);
    jumpTo(pageId === 'home' ? 0 : pageTop(target) - document.getElementById('navbar').offsetHeight);
}

// Wire up every [data-page] element
document.querySelectorAll('[data-page]').forEach(el => {
    el.addEventListener('click', e => {
        e.preventDefault();
        switchPage(el.getAttribute('data-page'));
    });
});


/* ═══════════════════════════════════════
   SEE MORE EXPERIENCES
═══════════════════════════════════════ */

const expMoreBtn  = document.getElementById('expMoreBtn');
const expProGrid  = document.getElementById('expProGrid');

if (expMoreBtn && expProGrid) {
    const expExtraCount = expProGrid.querySelectorAll('.exp-card--extra').length;
    const expMoreLabel  = expMoreBtn.querySelector('span');

    const setExpLabel = open => {
        expMoreLabel.textContent = open ? 'Show less' : `Show more (${expExtraCount} more)`;
    };
    setExpLabel(false);

    expMoreBtn.addEventListener('click', () => {
        const open = expProGrid.classList.toggle('exp-grid--expanded');
        expMoreBtn.classList.toggle('open', open);
        setExpLabel(open);
    });
}


/* ═══════════════════════════════════════
   EXP CARD EXPAND / COLLAPSE
═══════════════════════════════════════ */

const CHEV_SVG = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';

document.querySelectorAll('.exp-card').forEach(card => {
    const body = card.querySelector('.exp-body');
    if (!body) return;
    const ul = body.querySelector('ul');
    if (!ul) return;
    const items = [...ul.querySelectorAll(':scope > li')];
    // data-collapse-all: hide every bullet while collapsed (e.g. a research
    // card whose paper citation is the always-visible summary).
    const collapseAll = card.hasAttribute('data-collapse-all');
    const keep = collapseAll ? 0 : 1;
    if (items.length <= keep) return;

    const tagsBlock = card.querySelector('.exp-tags-block');
    const pillsRow  = tagsBlock ? tagsBlock.querySelector('.exp-tags') : null;

    // Collapsed state: the first bullet(s) + a one-line clipped preview of the skills.
    // Expanded state: all bullets together, then the full skills block at
    // the very bottom. The preview is a clone (skills stay visible while
    // collapsed); the original tags-block moves into the reveal wrapper
    // after the extra bullets so it lands at the bottom once expanded.
    let preview = null;
    if (pillsRow) {
        preview = pillsRow.cloneNode(true);
        preview.classList.remove('exp-tags');
        preview.classList.add('exp-tags-preview');
        body.insertAdjacentElement('afterend', preview);
    }

    const wrap = document.createElement('div');
    wrap.className = 'exp-more-content';
    const inner = document.createElement('div');
    inner.className = 'exp-more-content__inner';
    wrap.appendChild(inner);

    // Collapse-all cards move the whole list (so the bullets keep their
    // <ul> styling); others move everything past the visible ones.
    if (collapseAll) inner.appendChild(ul);
    else items.slice(keep).forEach(li => inner.appendChild(li));
    if (tagsBlock) inner.appendChild(tagsBlock);

    // Index the revealed lines so CSS can bring them in one after another
    (collapseAll ? items : [...inner.children]).forEach((el, i) => el.style.setProperty('--i', i + 1));

    (preview || body).insertAdjacentElement('afterend', wrap);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'exp-expand-btn';
    btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = `<span>Show more</span>${CHEV_SVG}`;

    let open = false;
    btn.addEventListener('click', () => {
        open = !open;
        wrap.classList.toggle('open', open);
        btn.classList.toggle('open', open);
        btn.setAttribute('aria-expanded', String(open));
        btn.querySelector('span').textContent = open ? 'Show less' : 'Show more';
        if (preview) preview.classList.toggle('exp-tags-preview--hidden', open);
    });

    wrap.insertAdjacentElement('afterend', btn);
});


/* ═══════════════════════════════════════
   HERO STAT COUNTERS: the real numbers are in the HTML; this only counts
   up to them.
═══════════════════════════════════════ */

let statFrame = 0;
function countHeroStats() {
    const stats = [...document.querySelectorAll('.hero-stat-number')];
    const show = p => stats.forEach(el => {
        el.textContent = Math.round(el.dataset.count * p) + (el.dataset.suffix || '');
    });
    cancelAnimationFrame(statFrame);
    if (reduceMotion.matches || document.hidden) { show(1); return; }

    const start = performance.now() + 450;
    const tick = t => {
        const p = Math.max(0, Math.min(1, (t - start) / 1100));
        show(1 - Math.pow(1 - p, 3));
        if (p < 1) statFrame = requestAnimationFrame(tick);
    };
    statFrame = requestAnimationFrame(tick);
}
countHeroStats();


/* ═══════════════════════════════════════
   NEWS IMAGE LIGHTBOX
═══════════════════════════════════════ */

const lightbox      = document.getElementById('lightbox');
const lightboxImg    = document.getElementById('lightboxImg');
const lightboxClose  = document.getElementById('lightboxClose');

let lightboxOpener = null;
function openLightbox(src, alt) {
    lightboxOpener = document.activeElement;
    lightboxImg.src = src;
    lightboxImg.alt = alt;
    lightbox.classList.add('open');
    document.body.style.overflow = 'hidden';
    lightboxClose.focus({ preventScroll: true });
}
function closeLightbox() {
    lightbox.classList.remove('open');
    document.body.style.overflow = '';
    if (lightboxOpener) lightboxOpener.focus({ preventScroll: true });
}

document.querySelectorAll('.news-image img').forEach(img => {
    img.addEventListener('click', () => openLightbox(img.src, img.alt));
    img.tabIndex = 0;
    img.setAttribute('role', 'button');
    img.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLightbox(img.src, img.alt); }
    });
});
// News titles that point at a project: go to that card, open its "Show more"
// and briefly highlight it.
document.querySelectorAll('.news-link[data-project]').forEach(link => {
    link.addEventListener('click', e => {
        e.preventDefault();
        const card = document.getElementById(link.dataset.project);
        if (!card) return;
        const btn = card.querySelector('.exp-expand-btn');
        if (btn && btn.getAttribute('aria-expanded') === 'false') btn.click();
        setActive('projects');
        jumpTo(pageTop(card) - document.getElementById('navbar').offsetHeight - 24);
        card.classList.remove('exp-card--flash');
        void card.offsetWidth;
        card.classList.add('exp-card--flash');
    });
});

// Project "proof" links (e.g. Chhaon's trophy) open their image in the
// same lightbox; the href stays as a plain-link fallback without JS.
document.querySelectorAll('.exp-project-link[data-lightbox]').forEach(link => {
    link.addEventListener('click', e => {
        e.preventDefault();
        openLightbox(link.getAttribute('href'), link.getAttribute('aria-label'));
    });
});
lightboxClose.addEventListener('click', closeLightbox);
lightbox.addEventListener('click', e => {
    if (e.target === lightbox) closeLightbox();
});
document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && lightbox.classList.contains('open')) closeLightbox();
});


/* ═══════════════════════════════════════
   CONTACT FORM (More → Connect)
   Submits straight to Web3Forms — no backend of this site's own.
═══════════════════════════════════════ */

const contactForm   = document.getElementById('contactForm');
const contactStatus = document.getElementById('contactStatus');

if (contactForm && contactStatus) {
    const submitBtn   = contactForm.querySelector('.contact-submit');
    const submitLabel = contactForm.querySelector('.contact-submit-label');

    contactForm.addEventListener('submit', async e => {
        e.preventDefault();
        submitBtn.disabled = true;
        submitLabel.textContent = 'Sending...';
        contactStatus.textContent = '';
        contactStatus.className = 'contact-status';

        try {
            const res = await fetch(contactForm.action, {
                method: 'POST',
                headers: { Accept: 'application/json' },
                body: new FormData(contactForm)
            });
            const result = await res.json();

            if (result.success) {
                contactStatus.textContent = "Message sent — thanks! I'll get back to you soon.";
                contactStatus.classList.add('contact-status--success');
                contactForm.reset();
            } else {
                throw new Error(result.message || 'Submission failed');
            }
        } catch (err) {
            contactStatus.textContent = 'Something went wrong — please email me directly instead.';
            contactStatus.classList.add('contact-status--error');
        } finally {
            submitBtn.disabled = false;
            submitLabel.textContent = 'Send message';
        }
    });
}


/* ═══════════════════════════════════════
   EQUALIZE PAIRED CARD HEIGHTS
   Runs after layout so collapsed pairs match the taller card.
   min-height lets the clicked card grow freely on expand.
═══════════════════════════════════════ */

function equalizeCardHeights() {
    // Always establish the baseline from each card's COLLAPSED height. If a
    // card was left expanded (e.g. user expanded it, switched tabs, and
    // came back) it would otherwise get measured at its tall expanded
    // height, and that height would get baked in as min-height for the
    // whole pair — leaving a large empty gap under the shorter, actually-
    // collapsed neighbor once things settle back down.
    document.querySelectorAll('.exp-more-content.open').forEach(w => w.classList.remove('open'));
    document.querySelectorAll('.exp-expand-btn.open').forEach(btn => {
        btn.classList.remove('open');
        btn.setAttribute('aria-expanded', 'false');
        const span = btn.querySelector('span');
        if (span) span.textContent = 'Show more';
    });
    document.querySelectorAll('.exp-tags-preview--hidden').forEach(p => p.classList.remove('exp-tags-preview--hidden'));

    // Two synchronous passes: reading offsetHeight forces layout on demand,
    // so no requestAnimationFrame is needed (and rAF is unreliable here —
    // it silently never fires while a tab isn't the true foreground tab).
    document.querySelectorAll('.exp-grid').forEach(grid => {
        const cards = [...grid.querySelectorAll(':scope > .exp-card')];
        for (let i = 0; i + 1 < cards.length; i += 2) {
            [cards[i], cards[i + 1]].forEach(c => {
                c.style.minHeight = '';
                const head = c.querySelector('.tile-head');
                if (head) head.style.minHeight = '';
            });
        }
    });
    document.querySelectorAll('.exp-grid').forEach(grid => {
        // Pairing cards[i]/cards[i+1] to the same height only makes sense
        // when the grid is actually rendering them side by side. At the
        // single-column mobile breakpoint they're stacked instead, so
        // forcing a shared min-height just leaves an empty gap under
        // whichever card has less content.
        const columnCount = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
        if (columnCount < 2) return;

        const cards = [...grid.querySelectorAll(':scope > .exp-card')];
        for (let i = 0; i + 1 < cards.length; i += 2) {
            const heads = [cards[i], cards[i + 1]].map(c => c.querySelector('.tile-head')).filter(Boolean);
            const headH = Math.max(0, ...heads.map(x => x.offsetHeight));
            heads.forEach(x => { x.style.minHeight = headH + 'px'; });
            const h = Math.max(cards[i].offsetHeight, cards[i + 1].offsetHeight);
            cards[i].style.minHeight = h + 'px';
            cards[i + 1].style.minHeight = h + 'px';
        }
    });
}

// Run early for the common case (fonts already cached), then re-run once
// web fonts actually finish loading/swapping and once every image inside a
// card has loaded — either can reflow bullet text after the first pass.
equalizeCardHeights();
if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(equalizeCardHeights);
}
window.addEventListener('load', equalizeCardHeights);

// Column count and text wrapping both change with the window's width
let lastWidth = innerWidth;
window.addEventListener('resize', () => {
    if (innerWidth === lastWidth) return;   // mobile address bar, not a real resize
    lastWidth = innerWidth;
    equalizeCardHeights();
});

