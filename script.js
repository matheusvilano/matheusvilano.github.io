// ==== SETUP ====
// Content lives in index.html; this file only adds behavior on top of it.
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
const FOCUSABLE = 'a[href], button:not([disabled]), summary';
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

// One clock for every effect, so the console's `slomo` can bend all of them
let timeScale = 1;
const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms / timeScale));

const state = { sound: false, navMode: false, pads: false };
const audio = { ctx: null, bus: null, analyser: null };

const EMAIL = $('.contact-email').textContent.trim();
const RESUME = $('a[download]').getAttribute('href');

// ==== AUDIO ====
// Provisional interface sounds (Web Audio), off by default and mixed on one bus
function audioContext() {
    if (!audio.ctx) {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const master = ctx.createGain();
        master.gain.value = 0.8;
        // Limiter, so stacked sounds never clip
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -18;
        limiter.knee.value = 6;
        limiter.ratio.value = 12;
        limiter.attack.value = 0.003;
        limiter.release.value = 0.12;
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 1024;
        master.connect(limiter).connect(analyser).connect(ctx.destination);
        Object.assign(audio, { ctx, bus: master, analyser });
    }
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
    return audio.ctx;
}

// Stereo position from the element's horizontal position on screen
function panFor(el) {
    if (!el || !el.getBoundingClientRect) return 0;
    const rect = el.getBoundingClientRect();
    const x = (rect.left + rect.width / 2) / window.innerWidth;
    return Math.max(-0.6, Math.min(0.6, (x * 2 - 1) * 0.6));
}

// Bit-depth reduction curve: the audio half of the OhFi nod
function crushCurve(bits) {
    const n = 1024;
    const curve = new Float32Array(n);
    const steps = Math.pow(2, bits);
    for (let i = 0; i < n; i++) {
        const x = (i / (n - 1)) * 2 - 1;
        curve[i] = Math.round(x * steps) / steps;
    }
    return curve;
}

// Every voice is announced, so the console's profiler can list it
function announceVoice(name, freq, gain, pan) {
    window.dispatchEvent(new CustomEvent('ui-voice', { detail: { name, freq, gain, pan } }));
}

function tone({ name = 'tone', freqs, dur = 0.05, type = 'sine', gain = 0.05, pan = 0, crush = 0, glide = 0 }) {
    if (!state.sound) return;
    const ctx = audioContext();
    const t0 = ctx.currentTime;
    const d = dur / timeScale;
    // slomo also pitches the interface down, like a tape slowing
    const pitch = Math.max(0.25, timeScale);
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    let out = panner;
    if (crush) {
        const shaper = ctx.createWaveShaper();
        shaper.curve = crushCurve(crush);
        shaper.connect(panner);
        out = shaper;
    }
    panner.connect(audio.bus);
    announceVoice(name, freqs[0], gain, pan);
    freqs.forEach((f, i) => {
        const osc = ctx.createOscillator();
        const amp = ctx.createGain();
        osc.type = type;
        const start = t0 + i * d * 0.75;
        osc.frequency.setValueAtTime(f * pitch, start);
        if (glide) osc.frequency.exponentialRampToValueAtTime(f * glide * pitch, start + d);
        amp.gain.setValueAtTime(0.0001, start);
        amp.gain.exponentialRampToValueAtTime(gain, start + 0.006);
        amp.gain.exponentialRampToValueAtTime(0.0001, start + d);
        osc.connect(amp).connect(out);
        osc.start(start);
        osc.stop(start + d + 0.03);
    });
}

function noiseClick(pan = 0, gain = 0.04) {
    if (!state.sound) return;
    const ctx = audioContext();
    const length = Math.floor(ctx.sampleRate * 0.03);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3);
    const source = ctx.createBufferSource();
    const amp = ctx.createGain();
    const panner = ctx.createStereoPanner();
    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 1800;
    source.buffer = buffer;
    amp.gain.value = gain;
    panner.pan.value = pan;
    source.connect(highpass).connect(amp).connect(panner).connect(audio.bus);
    announceVoice('play.click', 1800, gain, pan);
    source.start();
}

// Pentatonic ladder: items in a list climb a scale, like a game menu
const LADDER = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
function ladderIndex(el) {
    const group = el.closest('section, nav, header');
    if (!group) return 0;
    return Math.max(0, $$(FOCUSABLE, group).indexOf(el)) % LADDER.length;
}

let lastHoverSound = 0;
const sfx = {
    move: (el) => tone({ name: 'ui.move', freqs: [880 * Math.pow(2, LADDER[ladderIndex(el)] / 12)], dur: 0.04, type: 'triangle', gain: 0.03, pan: panFor(el) }),
    hover: (el) => {
        const now = performance.now();
        if (now - lastHoverSound < 70) return;
        lastHoverSound = now;
        tone({ name: 'ui.hover', freqs: [1760 * Math.pow(2, LADDER[ladderIndex(el)] / 12)], dur: 0.022, gain: 0.012, pan: panFor(el) });
    },
    select: (el) => tone({ name: 'ui.select', freqs: [660, 990], dur: 0.06, gain: 0.055, pan: panFor(el) }),
    back: (el) => tone({ name: 'ui.back', freqs: [880, 587], dur: 0.06, gain: 0.045, pan: panFor(el) }),
    open: () => tone({ name: 'console.open', freqs: [440, 660, 880], dur: 0.05, type: 'triangle', gain: 0.045 }),
    power: (on) => tone({ name: on ? 'sound.on' : 'sound.off', freqs: on ? [330, 495, 660] : [660, 440], dur: 0.07, gain: 0.05 }),
    theme: (dark) => tone({ name: 'ui.theme', freqs: dark ? [392, 262] : [262, 392], dur: 0.09, gain: 0.04 }),
    copy: (el) => tone({ name: 'ui.copy', freqs: [784, 1175], dur: 0.05, type: 'triangle', gain: 0.04, pan: panFor(el) }),
    play: (el) => {
        noiseClick(panFor(el), 0.05);
        tone({ name: 'play.tone', freqs: [523], dur: 0.08, gain: 0.03, pan: panFor(el) });
    },
    logo: (effect, el) => {
        const pan = panFor(el);
        if (effect === 'crush') tone({ name: 'logo.crush', freqs: [523, 392, 262], dur: 0.06, type: 'square', gain: 0.03, pan, crush: 2 });
        if (effect === 'boot') tone({ name: 'logo.boot', freqs: [1568, 1568, 1568, 1568, 1568, 2093], dur: 0.05, type: 'square', gain: 0.012, pan, crush: 3 });
        if (effect === 'scramble') tone({ name: 'logo.scramble', freqs: [1200, 900, 1500, 1100, 1350], dur: 0.03, type: 'square', gain: 0.018, pan, crush: 3 });
        if (effect === 'respawn') tone({ name: 'logo.respawn', freqs: [262, 392, 523, 784], dur: 0.06, type: 'triangle', gain: 0.04, pan });
    },
    mip: (level, el) => tone({ name: 'image.mip', freqs: [220 * Math.pow(2, level / 3)], dur: 0.03, type: 'square', gain: 0.014, pan: panFor(el), crush: 3 }),
    credits: () => tone({ name: 'credits.roll', freqs: [262, 330, 392, 523, 659, 784], dur: 0.12, type: 'triangle', gain: 0.04 }),
};

function setSound(on) {
    if (on) {
        state.sound = true;
        audioContext();
        sfx.power(true);
    } else {
        sfx.power(false);
        state.sound = false;
    }
    $$('.sound-toggle').forEach(button => button.setAttribute('aria-pressed', String(state.sound)));
    profilerRender();
}

// ==== HEADER ====
const siteHeader = $('#site-header');
const menuButton = $('.menu-button');
const menuSheet = $('#menu-sheet');
const liveMessage = $('#live-message');

function updateHeader() {
    siteHeader.classList.toggle('is-stuck', window.scrollY > 8 || !menuSheet.hidden);
}
window.addEventListener('scroll', updateHeader, { passive: true });

// Scrollspy: the section in the middle band of the viewport is current
function setupScrollspy() {
    const links = $$('[data-spy]');
    const setCurrent = (id) => links.forEach(a => (a.dataset.spy === id ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current')));
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => { if (entry.isIntersecting) setCurrent(entry.target.id); });
    }, { rootMargin: '-40% 0px -55% 0px' });
    $$('main section[id], #top').forEach(section => observer.observe(section));
}

function setMenu(open, restoreFocus = true) {
    menuButton.setAttribute('aria-expanded', String(open));
    menuSheet.hidden = !open;
    updateHeader();
    if (open) $('a', menuSheet).focus();
    else if (restoreFocus) menuButton.focus();
}
menuButton.addEventListener('click', () => setMenu(menuSheet.hidden));
menuSheet.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false, false); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menuSheet.hidden) setMenu(false); });
document.addEventListener('click', (e) => {
    if (!menuSheet.hidden && !e.target.closest('#menu-sheet, .menu-button')) setMenu(false, false);
});

function announce(message) {
    liveMessage.textContent = '';
    requestAnimationFrame(() => { liveMessage.textContent = message; });
}

async function copyEmail(button) {
    try {
        await navigator.clipboard.writeText(EMAIL);
    } catch {
        location.href = `mailto:${EMAIL}`;
        return;
    }
    $$('.copy-button').forEach(b => b.classList.remove('is-copied'));
    button.classList.add('is-copied');
    sfx.copy(button);
    announce(`Email address copied: ${EMAIL}`);
    clearTimeout(button.copyTimer);
    button.copyTimer = setTimeout(() => button.classList.remove('is-copied'), 2000);
}

// ==== HERO ====
// A dense, quiet dot field: soft clouds of density, nearby dots darken under the mouse,
// and everything (hover included) fades out toward the bottom so the hero melts into the next section
const heroField = (() => {
    const GAP = 6;
    const DOT = 1.2;
    const RADIUS = 120;
    const hero = $('.hero');
    const canvas = $('.hero-canvas');
    const ctx = canvas.getContext('2d');
    const pointer = { x: 0, y: 0, active: false };
    let base = null;
    let width = 0;
    let height = 0;
    let cols = 0;
    let rows = 0;
    let alpha = null;
    let fade = null;
    let frame = null;

    const ink = () => (document.documentElement.dataset.theme === 'dark' ? '240,240,246' : '24,24,32');
    const hash = (x, y) => {
        const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
        return v - Math.floor(v);
    };
    function noise(x, y) {
        const xi = Math.floor(x);
        const yi = Math.floor(y);
        const xf = x - xi;
        const yf = y - yi;
        const u = xf * xf * (3 - 2 * xf);
        const v = yf * yf * (3 - 2 * yf);
        const a = hash(xi, yi);
        const b = hash(xi + 1, yi);
        const c = hash(xi, yi + 1);
        const d = hash(xi + 1, yi + 1);
        return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    }

    function build() {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        width = hero.clientWidth;
        height = hero.clientHeight;
        if (!width || !height) return;
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        base = document.createElement('canvas');
        base.width = canvas.width;
        base.height = canvas.height;
        const b = base.getContext('2d');
        b.setTransform(dpr, 0, 0, dpr, 0, 0);
        cols = Math.ceil(width / GAP);
        rows = Math.ceil(height / GAP);
        alpha = new Float32Array(cols * rows);
        fade = new Float32Array(cols * rows);
        const color = ink();
        for (let j = 0; j < rows; j++) {
            const y = j * GAP + GAP / 2;
            const fy = Math.max(0, Math.min(1, (height - y) / (height * 0.45)));
            for (let i = 0; i < cols; i++) {
                const x = i * GAP + GAP / 2;
                const fx = Math.max(0, Math.min(1, x / (width * 0.1), (width - x) / (width * 0.1)));
                const n = noise(x / 160, y / 160) * 0.75 + hash(i, j) * 0.25;
                const weight = fy * fy * fx;
                const a = Math.max(0, n - 0.32) * 0.34 * weight;
                alpha[j * cols + i] = a;
                fade[j * cols + i] = weight;
                if (a < 0.01) continue;
                b.fillStyle = `rgba(${color},${a.toFixed(3)})`;
                b.fillRect(x - DOT / 2, y - DOT / 2, DOT, DOT);
            }
        }
        draw();
    }

    function draw() {
        frame = null;
        if (!base) return;
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(base, 0, 0, width, height);
        if (!pointer.active) return;
        const color = ink();
        const i0 = Math.max(0, Math.floor((pointer.x - RADIUS) / GAP));
        const i1 = Math.min(cols - 1, Math.ceil((pointer.x + RADIUS) / GAP));
        const j0 = Math.max(0, Math.floor((pointer.y - RADIUS) / GAP));
        const j1 = Math.min(rows - 1, Math.ceil((pointer.y + RADIUS) / GAP));
        for (let j = j0; j <= j1; j++) {
            for (let i = i0; i <= i1; i++) {
                const x = i * GAP + GAP / 2;
                const y = j * GAP + GAP / 2;
                const distance = Math.hypot(x - pointer.x, y - pointer.y);
                if (distance >= RADIUS) continue;
                const k = 1 - distance / RADIUS;
                const extra = Math.pow(k, 1.5) * 0.4 * (0.5 + Math.min(1, alpha[j * cols + i] * 6)) * fade[j * cols + i];
                if (extra < 0.004) continue;
                ctx.fillStyle = `rgba(${color},${extra.toFixed(3)})`;
                ctx.fillRect(x - DOT / 2, y - DOT / 2, DOT, DOT);
            }
        }
    }

    const schedule = () => { if (!frame) frame = requestAnimationFrame(draw); };
    new ResizeObserver(build).observe(hero);
    hero.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        const rect = hero.getBoundingClientRect();
        pointer.x = e.clientX - rect.left;
        pointer.y = e.clientY - rect.top;
        pointer.active = true;
        schedule();
    });
    hero.addEventListener('pointerleave', () => {
        pointer.active = false;
        schedule();
    });
    return { rebuild: build };
})();

// Local time in Vancouver, next to the coordinates
function tickClock() {
    const time = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Vancouver', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
    $('#clock').textContent = `Vancouver ${time}`;
}

// ==== GAMES ====
// Screenshots fade in behind a closed row while the mouse is on it
function setupRowPreviews() {
    $$('summary[data-screenshots]').forEach(summary => {
        const box = $('.row-preview', summary);
        let timer = null;
        let index = 0;
        const fill = () => {
            if (box.childElementCount) return;
            box.innerHTML = [1, 2, 3].map(n => `<img src="${summary.dataset.screenshots}/screenshot-${n}.jpg" alt="" decoding="async">`).join('');
        };
        const show = (i) => $$('img', box).forEach((img, j) => img.classList.toggle('is-visible', j === i));
        summary.addEventListener('pointerenter', (e) => {
            if (e.pointerType !== 'mouse' || !finePointer.matches || summary.parentElement.open) return;
            fill();
            index = 0;
            show(0);
            summary.classList.add('is-previewing');
            clearInterval(timer);
            if (!reduceMotion.matches) timer = setInterval(() => { index = (index + 1) % 3; show(index); }, 1800 / timeScale);
        });
        summary.addEventListener('pointerleave', () => {
            summary.classList.remove('is-previewing');
            clearInterval(timer);
        });
    });
}

// ==== MEDIA ====
// Video facades (trailers, talks, reels) swap to the YouTube player on press
function playFacade(facade) {
    sfx.play(facade);
    const frame = document.createElement('iframe');
    frame.className = 'trailer-frame';
    frame.src = `https://www.youtube.com/embed/${facade.dataset.video}?autoplay=1&rel=0`;
    frame.title = facade.dataset.title;
    frame.allow = 'autoplay; encrypted-media; picture-in-picture';
    frame.allowFullscreen = true;
    facade.replaceWith(frame);
    frame.focus();
}

// Clicks: one delegated listener for the page's buttons and activation sounds
document.addEventListener('click', (e) => {
    if (e.target.closest('.sound-toggle')) { setSound(!state.sound); return; }
    const copy = e.target.closest('[data-copy-email]');
    if (copy) { copyEmail(copy); return; }
    if (e.target.closest('.console-button')) { toggleConsole(true); return; }
    const facade = e.target.closest('.facade');
    if (facade) { playFacade(facade); return; }
    // A link to a game opens its row
    const gameLink = e.target.closest('a[href^="#game-"]');
    const target = gameLink && $(gameLink.getAttribute('href'));
    if (target && target.tagName === 'DETAILS') target.open = true;
    const control = e.target.closest('a, button, summary');
    if (control && !control.closest('.dev-console, .credits-roll')) sfx.select(control);
});

// ==== TESTIMONIALS ====
// Avatars pixelate while their card is hovered or focused
function setupAvatars() {
    $$('.avatar-fx').forEach(avatar => {
        const card = avatar.closest('.testimonial');
        const img = $('img', avatar);
        const canvas = $('canvas', avatar);
        const small = document.createElement('canvas');
        let token = 0;
        const ready = () => (img.complete && img.naturalWidth ? Promise.resolve() : new Promise(resolve => img.addEventListener('load', resolve, { once: true })));
        const draw = (size) => {
            const dpr = window.devicePixelRatio || 1;
            const w = Math.round(avatar.clientWidth * dpr);
            const h = Math.round(avatar.clientHeight * dpr);
            if (!w || !img.naturalWidth) return;
            canvas.width = w;
            canvas.height = h;
            small.width = size;
            small.height = size;
            const side = Math.min(img.naturalWidth, img.naturalHeight);
            small.getContext('2d').drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size);
            const ctx = canvas.getContext('2d');
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(small, 0, 0, w, h);
        };
        const run = async (sequence, ms) => {
            const mine = ++token;
            await ready();
            for (const size of sequence) {
                if (mine !== token) return;
                if (size) {
                    draw(size);
                    avatar.classList.add('is-crushed');
                } else {
                    avatar.classList.remove('is-crushed');
                }
                if (ms) await wait(ms);
            }
        };
        const crush = () => {
            run(reduceMotion.matches ? [8] : [24, 12, 8], 50);
            sfx.mip(1, avatar);
        };
        const restore = () => run(reduceMotion.matches ? [null] : [12, 24, null], 45);
        card.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') crush(); });
        card.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') restore(); });
        card.addEventListener('focusin', crush);
        card.addEventListener('focusout', (e) => { if (!card.contains(e.relatedTarget)) restore(); });
    });
}

// ==== ABOUT ====
// Photo: streams in through a few LODs when it scrolls into view, bitcrushes on hover
const MIPS = [8, 16, 32, 64, 128];
function setupPhoto() {
    const img = $('img.photo');
    if (!img) return;
    const wrap = document.createElement('div');
    wrap.className = `${img.className} photo-fx`;
    img.className = 'photo-img';
    img.replaceWith(wrap);
    wrap.appendChild(img);
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    const hud = document.createElement('span');
    hud.className = 'photo-hud';
    hud.setAttribute('aria-hidden', 'true');
    wrap.append(canvas, hud);
    const small = document.createElement('canvas');
    let level = null;
    let token = 0;
    const draw = (size) => {
        const dpr = window.devicePixelRatio || 1;
        const w = Math.round(wrap.clientWidth * dpr);
        const h = Math.round(wrap.clientHeight * dpr);
        if (!w || !h || !img.naturalWidth) return;
        canvas.width = w;
        canvas.height = h;
        small.width = size;
        small.height = size;
        small.getContext('2d').drawImage(img, 0, 0, size, size);
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(small, 0, 0, w, h);
    };
    const show = (size, index) => {
        if (size) {
            draw(size);
            hud.textContent = `LOD ${MIPS.length - index} · ${size}×${size}`;
            wrap.classList.add('is-crushed');
            sfx.mip(index, wrap);
        } else {
            wrap.classList.remove('is-crushed');
            hud.textContent = `LOD 0 · ${img.naturalWidth}×${img.naturalHeight}`;
        }
        level = size;
    };
    const run = async (sequence, ms) => {
        const mine = ++token;
        for (const [size, index] of sequence) {
            if (mine !== token) return;
            show(size, index);
            await wait(ms);
        }
    };
    const streamIn = () => run([...MIPS.map((size, i) => [size, i]), [null, MIPS.length]], 95);
    const crushDown = () => run([[64, 3], [32, 2], [16, 1]], 70);
    const ready = () => (img.complete && img.naturalWidth ? Promise.resolve() : new Promise(resolve => img.addEventListener('load', resolve, { once: true })));
    if (reduceMotion.matches) return;
    const observer = new IntersectionObserver((entries) => {
        if (entries.some(entry => entry.isIntersecting)) {
            observer.disconnect();
            ready().then(streamIn);
        }
    }, { threshold: 0.4 });
    observer.observe(wrap);
    wrap.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') ready().then(crushDown); });
    wrap.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') ready().then(() => run([[32, 2], [64, 3], [128, 4], [null, MIPS.length]], 70)); });
    wrap.addEventListener('pointerdown', (e) => {
        if (e.pointerType !== 'mouse') ready().then(() => (level ? run([[64, 3], [null, MIPS.length]], 70) : crushDown()));
    });
}

// Link preview: text links in the bio show where they lead, after hover intent (350ms)
// or on keyboard focus; never on touch, where a tap navigates
const linkPreview = (() => {
    let card = null;
    let timer = null;
    let current = null;
    let token = 0;

    // The preview reads from the section it points to, so content is never duplicated
    function content(key) {
        const target = document.getElementById(key);
        if (!target) return null;
        if (target.matches('details.game')) {
            return {
                kicker: $('.row-kicker', target).textContent,
                title: $('.row-title', target).textContent,
                image: `${$('summary', target).dataset.screenshots}/screenshot-1.jpg`,
            };
        }
        const feature = $('.feature', target);
        if (feature) {
            return {
                kicker: `${feature.dataset.lang} · open source`,
                title: $('.row-title', feature).textContent,
                code: $('#pywwise-snippet').innerHTML,
            };
        }
        return null;
    }

    function ensureCard() {
        if (card) return card;
        card = document.createElement('div');
        card.className = 'link-preview';
        card.setAttribute('aria-hidden', 'true'); // the same facts live in the section the link opens
        document.body.appendChild(card);
        return card;
    }

    function place(link) {
        const rect = link.getBoundingClientRect();
        const cardWidth = 280;
        const cardHeight = card.offsetHeight;
        const gap = 12;
        // Never under the sticky header: open below when there is no room above it
        const above = rect.top - cardHeight - gap > siteHeader.offsetHeight + 8;
        const x = Math.max(8, Math.min(window.innerWidth - cardWidth - 8, rect.left));
        card.style.left = `${x}px`;
        card.style.top = `${above ? rect.top - cardHeight - gap : rect.bottom + gap}px`;
        card.style.setProperty('--preview-origin', `${Math.max(0, rect.left - x)}px ${above ? '100%' : '0%'}`);
    }

    // The image streams in through a few LODs, like the About photo
    async function stream(media, src) {
        const mine = ++token;
        const img = new Image();
        img.src = src;
        try {
            await img.decode();
        } catch {
            return;
        }
        if (mine !== token) return;
        if (reduceMotion.matches) {
            media.replaceChildren(img);
            return;
        }
        const canvas = document.createElement('canvas');
        const small = document.createElement('canvas');
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = Math.round(media.clientWidth * dpr);
        canvas.height = Math.round(media.clientHeight * dpr);
        media.replaceChildren(canvas);
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        for (const size of [8, 16, 32, 64]) {
            if (mine !== token) return;
            small.width = size;
            small.height = Math.round(size * 9 / 16);
            small.getContext('2d').drawImage(img, 0, 0, small.width, small.height);
            ctx.drawImage(small, 0, 0, canvas.width, canvas.height);
            sfx.mip(Math.log2(size) - 2, media);
            await wait(45);
        }
        if (mine === token) media.replaceChildren(img);
    }

    function show(link) {
        const data = content(link.dataset.preview);
        if (!data) return;
        ensureCard();
        current = link;
        card.innerHTML = `<div class="preview-media">${data.code ? `<pre class="code-block"><code>${data.code}</code></pre>` : ''}</div><span class="preview-kicker">${data.kicker}</span><span class="preview-title">${data.title}</span>`;
        place(link);
        card.classList.add('is-visible');
        if (data.image) stream($('.preview-media', card), data.image);
    }

    function hide() {
        clearTimeout(timer);
        token++;
        current = null;
        card?.classList.remove('is-visible');
    }

    document.addEventListener('pointerover', (e) => {
        const link = e.target.closest?.('a[data-preview]');
        if (!link || e.pointerType !== 'mouse' || !finePointer.matches || link === current) return;
        clearTimeout(timer);
        timer = setTimeout(() => show(link), 350);
    });
    document.addEventListener('pointerout', (e) => {
        const link = e.target.closest?.('a[data-preview]');
        if (link && !link.contains(e.relatedTarget)) hide();
    });
    document.addEventListener('focusin', (e) => {
        const link = e.target.closest('a[data-preview]');
        if (link && link.matches(':focus-visible')) show(link);
    });
    document.addEventListener('focusout', (e) => { if (e.target.closest('a[data-preview]')) hide(); });
    document.addEventListener('click', (e) => { if (e.target.closest('a[data-preview]')) hide(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && current) hide(); });
    window.addEventListener('scroll', () => { if (current) hide(); }, { passive: true });
    return { hide };
})();

// ==== NAVIGATION ====
// HUD reticle: corner brackets that follow keyboard and gamepad focus (the mouse uses hover states)
let reticle = null;
let reticleTarget = null;
const RETICLE_PADDING = 5;

function ensureReticle() {
    if (!reticle) {
        reticle = document.createElement('div');
        reticle.className = 'hud-reticle';
        reticle.setAttribute('aria-hidden', 'true');
        reticle.innerHTML = '<i></i><i></i><i></i><i></i>';
        document.body.appendChild(reticle);
    }
    return reticle;
}

// The reticle hugs the element's visual core, not its 44px hit area
function coreRect(el) {
    const core = $(':scope .facade-play, :scope .row-title, :scope .link-row-title', el);
    if (core) return core.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(el);
    const rect = range.getBoundingClientRect();
    return rect.width && rect.height ? rect : el.getBoundingClientRect();
}

function placeReticle() {
    if (!reticle || !reticleTarget) return;
    if (!reticleTarget.isConnected) {
        hideReticle();
        return;
    }
    const a = coreRect(reticleTarget);
    const b = document.body.getBoundingClientRect();
    reticle.style.width = `${a.width + RETICLE_PADDING * 2}px`;
    reticle.style.height = `${a.height + RETICLE_PADDING * 2}px`;
    reticle.style.transform = `translate(${a.left - b.left - RETICLE_PADDING}px, ${a.top - b.top - RETICLE_PADDING}px)`;
}

function showReticle(el) {
    ensureReticle();
    const first = !reticle.classList.contains('is-visible');
    if (first) reticle.style.transition = 'none';
    reticleTarget = el;
    placeReticle();
    if (first) {
        void reticle.offsetWidth;
        reticle.style.transition = '';
    }
    reticle.classList.add('is-visible');
    document.body.classList.add('hud-active');
}

function hideReticle() {
    reticle?.classList.remove('is-visible');
    document.body.classList.remove('hud-active');
    reticleTarget = null;
}

document.addEventListener('focusin', (e) => {
    const el = e.target;
    if (el.closest('.dev-console, .credits-roll')) return;
    if (!(state.navMode || el.matches(':focus-visible'))) return;
    sfx.move(el);
    // Inline links already answer focus with their underline (and the preview)
    if (el.matches('.text-link, .testimonial-link') || !el.matches(FOCUSABLE)) {
        hideReticle();
        return;
    }
    showReticle(el);
});
document.addEventListener('focusout', () => {
    requestAnimationFrame(() => {
        const active = document.activeElement;
        if (!active || active === document.body) hideReticle();
    });
});
document.addEventListener('pointerdown', () => {
    state.navMode = false;
    hideReticle();
});

// Mouse hover keeps its sound, not the reticle
let hoverTarget = null;
document.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse' || !finePointer.matches) return;
    const el = e.target.closest(FOCUSABLE);
    if (!el || el === hoverTarget || el.closest('.dev-console')) return;
    hoverTarget = el;
    sfx.hover(el);
});
document.addEventListener('pointerout', (e) => {
    if (hoverTarget && !hoverTarget.contains(e.relatedTarget)) hoverTarget = null;
});
window.addEventListener('scroll', () => { if (reticleTarget) requestAnimationFrame(placeReticle); }, { passive: true });
window.addEventListener('resize', () => requestAnimationFrame(placeReticle));
document.addEventListener('toggle', () => requestAnimationFrame(placeReticle), true);

// Arrow keys walk the focusable items like a game menu
function focusables() {
    return $$(FOCUSABLE).filter(el =>
        !el.closest('.dev-console, .credits-roll, #menu-sheet[hidden]') && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden'
    );
}

function moveFocus(direction) {
    const items = focusables();
    if (!items.length) return;
    const i = items.indexOf(document.activeElement);
    const next = i < 0 ? items[direction > 0 ? 0 : items.length - 1] : items[Math.max(0, Math.min(items.length - 1, i + direction))];
    if (next === document.activeElement) return;
    state.navMode = true;
    next.focus({ preventScroll: true });
    next.scrollIntoView({ block: 'center', behavior: reduceMotion.matches ? 'auto' : 'smooth' });
}

function jumpSection(direction) {
    const sections = $$('.hero, main section');
    const active = document.activeElement;
    let index = sections.findIndex(section => section.contains(active));
    if (index < 0) index = sections.findIndex(section => section.getBoundingClientRect().bottom > 120);
    const target = sections[Math.max(0, Math.min(sections.length - 1, index + direction))];
    const first = $$(FOCUSABLE, target).find(el => el.getClientRects().length > 0);
    state.navMode = true;
    if (first) first.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'start', behavior: reduceMotion.matches ? 'auto' : 'smooth' });
}

// Back: close the console, or the expanded row that holds focus
function goBack() {
    if (consoleOpen()) {
        toggleConsole(false);
        return;
    }
    const details = document.activeElement?.closest('details[open]');
    if (details) {
        details.open = false;
        state.navMode = true;
        const summary = $('summary', details);
        summary.focus();
        sfx.back(summary);
    }
}

// The console key: Backquote on US layouts, and the dead ~ key on ABNT2
function isConsoleKey(e) {
    if (e.code === 'Backquote' || e.key === '`' || e.key === '~') return true;
    return e.key === 'Dead' && (e.code === 'Quote' || e.code === 'Backquote');
}

document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const inConsole = !!e.target.closest?.('.dev-console');
    if (isConsoleKey(e)) {
        if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && !inConsole) return;
        e.preventDefault();
        toggleConsole();
        return;
    }
    if (inConsole || creditsOpen()) return;
    if (e.key === 'Tab') state.navMode = true;
    const el = document.activeElement;
    const onItem = el && el !== document.body && el.matches(FOCUSABLE);
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && onItem) {
        e.preventDefault();
        moveFocus(e.key === 'ArrowDown' ? 1 : -1);
    } else if (e.key === 'Escape' && onItem) {
        goBack();
    }
});

// Gamepad: polled only while one is connected
let padFrame = null;
const padEdge = {};
const padRepeat = { direction: 0, next: 0 };
const pressed = (gamepad, i) => !!(gamepad.buttons[i] && gamepad.buttons[i].pressed);

function onPadEdge(gamepad, i, key, fn) {
    const isPressed = pressed(gamepad, i);
    if (isPressed && !padEdge[key]) fn();
    padEdge[key] = isPressed;
}

function padLoop() {
    const gamepad = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(Boolean);
    if (!gamepad) {
        padFrame = null;
        return;
    }
    const now = performance.now();
    const y = gamepad.axes[1] || 0;
    const direction = (pressed(gamepad, 12) || y < -0.5) ? -1 : (pressed(gamepad, 13) || y > 0.5) ? 1 : 0;
    if (direction === 0) {
        padRepeat.direction = 0;
    } else if (direction !== padRepeat.direction) {
        padRepeat.direction = direction;
        padRepeat.next = now + 320;
        moveFocus(direction);
    } else if (now >= padRepeat.next) {
        padRepeat.next = now + 110;
        moveFocus(direction);
    }
    onPadEdge(gamepad, 0, 'a', () => {
        const el = document.activeElement;
        if (el && el !== document.body) {
            state.navMode = true;
            el.click();
        }
    });
    onPadEdge(gamepad, 1, 'b', () => (creditsOpen() ? closeCredits() : goBack()));
    onPadEdge(gamepad, 4, 'lb', () => jumpSection(-1));
    onPadEdge(gamepad, 5, 'rb', () => jumpSection(1));
    onPadEdge(gamepad, 9, 'start', () => toggleConsole());
    padFrame = requestAnimationFrame(padLoop);
}

function showPadPrompts(on) {
    let prompts = $('.pad-prompts');
    if (!on) {
        prompts?.remove();
        return;
    }
    if (!prompts) {
        prompts = document.createElement('div');
        prompts.className = 'pad-prompts';
        prompts.setAttribute('role', 'note');
        prompts.setAttribute('aria-label', 'Controller controls');
        prompts.innerHTML = '<span><b class="pad-a">A</b>Select</span><span><b class="pad-b">B</b>Back</span><span><b>LB</b><b>RB</b>Section</span><span><b>☰</b>Console</span>';
        document.body.appendChild(prompts);
    }
}

window.addEventListener('gamepadconnected', () => {
    state.pads = true;
    showPadPrompts(true);
    if (!padFrame) padFrame = requestAnimationFrame(padLoop);
});
window.addEventListener('gamepaddisconnected', () => {
    if (![...(navigator.getGamepads ? navigator.getGamepads() : [])].some(Boolean)) {
        state.pads = false;
        showPadPrompts(false);
    }
});

// ==== WORDMARK ====
// A different effect on every hover, in a cycle: crush, boot, scramble, respawn
const wordmark = $('.wordmark');
const LOGO_EFFECTS = ['crush', 'boot', 'scramble', 'respawn'];
let logoEffectIndex = 0;

async function runFilterSteps(el, steps, ms) {
    for (const step of steps) {
        if (step && typeof step === 'object') {
            el.style.filter = step.filter ? `url(#${step.filter})` : '';
            el.style.opacity = step.opacity ?? '';
        } else {
            el.style.filter = step ? `url(#${step})` : '';
        }
        await wait(ms);
    }
    el.style.filter = '';
    el.style.opacity = '';
}

const LOGO_RUNNERS = {
    // Bitcrush: the name drops resolution and climbs back
    crush: (el) => runFilterSteps(el, ['crush-4', 'crush-3', 'crush-2', null], 60),
    // Terminal boot: the name blanks, then a block cursor types it back, blinks twice and leaves
    boot: async (el) => {
        const letters = $$('.wordmark-letter', el);
        const cursor = document.createElement('span');
        cursor.className = 'wordmark-cursor';
        cursor.setAttribute('aria-hidden', 'true');
        letters.forEach(letter => { letter.style.visibility = 'hidden'; });
        el.appendChild(cursor);
        const moveTo = (i) => { cursor.style.left = `${letters[i] ? letters[i].offsetLeft : el.offsetWidth}px`; };
        moveTo(0);
        await wait(90);
        for (let i = 0; i < letters.length; i++) {
            letters[i].style.visibility = '';
            moveTo(i + 1);
            await wait(letters[i].textContent === ' ' ? 20 : 34);
        }
        for (let blink = 0; blink < 2; blink++) {
            cursor.style.opacity = '0';
            await wait(110);
            cursor.style.opacity = '';
            await wait(110);
        }
        cursor.remove();
    },
    // Scramble: letters cycle through glyphs and resolve left to right
    scramble: async (el) => {
        const letters = $$('.wordmark-letter', el);
        const original = letters.map(letter => letter.textContent);
        const glyphs = '01#%&<>/\\[]=+*';
        for (let frame = 0; frame < 12; frame++) {
            letters.forEach((letter, i) => {
                if (original[i] === ' ') return;
                letter.textContent = frame >= 3 + i * 0.6 ? original[i] : glyphs[Math.floor(Math.random() * glyphs.length)];
            });
            await wait(40);
        }
        letters.forEach((letter, i) => { letter.textContent = original[i]; });
    },
    // Respawn: flickers in like a character returning to the level
    respawn: (el) => runFilterSteps(el, [
        { filter: null, opacity: '0' },
        { filter: 'crush-4', opacity: '1' },
        { filter: null, opacity: '0.2' },
        { filter: 'crush-3', opacity: '1' },
        { filter: 'crush-2', opacity: '1' },
        null,
    ], 50),
};

async function playLogoEffect() {
    if (reduceMotion.matches || wordmark.dataset.busy) return;
    wordmark.dataset.busy = '1';
    const effect = LOGO_EFFECTS[logoEffectIndex++ % LOGO_EFFECTS.length];
    sfx.logo(effect, wordmark);
    try {
        await LOGO_RUNNERS[effect]($('.wordmark-letters', wordmark));
    } finally {
        delete wordmark.dataset.busy;
    }
}

wordmark.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') playLogoEffect(); });
wordmark.addEventListener('focus', playLogoEffect);
wordmark.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') playLogoEffect(); });

// Easter egg: five quick clicks on the name turn on developer mode
let logoClicks = [];
wordmark.addEventListener('click', (e) => {
    const now = performance.now();
    logoClicks = logoClicks.filter(t => now - t < 2500);
    logoClicks.push(now);
    if (logoClicks.length >= 5) {
        logoClicks = [];
        e.preventDefault();
        toggleConsole(true);
        print('Developer mode enabled. You are now a developer.');
    }
});

// ==== CONSOLE ====
// Developer console (` key, the footer button, five clicks on the name, or gamepad Start)
let devConsole = null;
let consoleReturnFocus = null;
const consoleHistory = [];
let historyIndex = 0;
const consoleOpen = () => !!devConsole?.classList.contains('is-open');
const escapeHtml = (text) => String(text).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);

// Data for the console and the credits, read from the page
const pageData = {
    games: () => $$('.credits li').map(li => ({ role: $('.credit-role', li).textContent, title: $('.credit-game', li).textContent, year: $('.credit-year', li).textContent })),
    talks: () => $$('details.talk').map(talk => ({ year: $('.row-number', talk).textContent, title: $('.row-title', talk).textContent, event: $('.row-line', talk).textContent, url: $('.button-outline', talk).href })),
    code: () => [
        { name: $('.feature .row-title').textContent.split(':')[0], lang: $('.feature').dataset.lang, desc: $('.feature .row-line').textContent, url: $('.feature a[href*="github"]').href },
        ...$$('#code .link-row').map(row => ({ name: $('.link-row-title', row).textContent.split(':')[0], lang: $('.link-row-meta', row).textContent, desc: $('.link-row-line', row).textContent, url: row.href })),
    ],
    albums: () => $$('.album').map(album => ({ title: $('.album-title', album).textContent, artist: $('.album-meta', album).textContent.split('·')[0].trim() })),
    people: () => $$('.testimonial-name').map(el => el.textContent),
};

function print(html, className = '') {
    if (!devConsole) return;
    const output = $('.console-output', devConsole);
    const line = document.createElement('div');
    if (className) line.className = className;
    line.innerHTML = html;
    output.appendChild(line);
    output.scrollTop = output.scrollHeight;
}

function buildConsole() {
    const el = document.createElement('div');
    el.className = 'dev-console';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Developer console');
    el.innerHTML = `
        <div class="console-output" aria-live="polite"></div>
        <form><span aria-hidden="true">&gt;</span><input type="text" aria-label="Console command" autocomplete="off" spellcheck="false" autocapitalize="off"></form>
        <p class="console-hint">help · Tab completes · ↑ history · Esc closes</p>`;
    const input = $('input', el);
    $('form', el).addEventListener('submit', (e) => {
        e.preventDefault();
        const raw = input.value.trim();
        input.value = '';
        if (!raw) return;
        consoleHistory.push(raw);
        historyIndex = consoleHistory.length;
        print(`&gt; ${escapeHtml(raw)}`, 'console-command');
        runCommand(raw);
    });
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            e.preventDefault();
            toggleConsole(false);
        } else if (e.key === 'ArrowUp' && consoleHistory.length) {
            e.preventDefault();
            historyIndex = Math.max(0, historyIndex - 1);
            input.value = consoleHistory[historyIndex];
        } else if (e.key === 'ArrowDown' && consoleHistory.length) {
            e.preventDefault();
            historyIndex = Math.min(consoleHistory.length, historyIndex + 1);
            input.value = consoleHistory[historyIndex] || '';
        } else if (e.key === 'Tab') {
            e.preventDefault();
            const typed = input.value.toLowerCase();
            const all = [...Object.keys(COMMANDS), 'show bounds', 'credits roll', 'slomo 0.25', 'slomo 1', 'theme system'];
            const hits = all.filter(command => command.startsWith(typed));
            if (hits.length === 1) input.value = hits[0] + (hits[0].includes(' ') ? '' : ' ');
            else if (hits.length > 1) print(hits.join('   '));
        }
    });
    return el;
}

function toggleConsole(force) {
    const open = force ?? !consoleOpen();
    if (open) {
        if (consoleOpen()) {
            $('input', devConsole).focus({ preventScroll: true });
            return;
        }
        if (!devConsole) {
            devConsole = buildConsole();
            document.body.appendChild(devConsole);
            print('Matheus Vilano · portfolio console. Type <span class="console-command">help</span> for commands.');
        }
        consoleReturnFocus = document.activeElement;
        hideReticle();
        linkPreview.hide();
        void devConsole.offsetWidth;
        devConsole.classList.add('is-open');
        $('input', devConsole).focus({ preventScroll: true });
        sfx.open();
    } else if (devConsole) {
        devConsole.classList.remove('is-open');
        if (consoleReturnFocus && consoleReturnFocus.isConnected && consoleReturnFocus !== document.body) consoleReturnFocus.focus({ preventScroll: true });
        else document.activeElement?.blur();
        sfx.back();
    }
}

function scrollToSection(id) {
    const section = id && document.getElementById(id);
    if (!section) return false;
    section.scrollIntoView({ block: 'start', behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    return true;
}

// Swap the theme with transitions off for a frame, so nothing fades piece by piece
function applyTheme(theme) {
    const root = document.documentElement;
    root.classList.add('is-theme-switching');
    root.dataset.theme = theme;
    heroField.rebuild();
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('is-theme-switching')));
}

function setTheme(theme) {
    if (theme === 'system') {
        try { localStorage.removeItem('theme'); } catch {}
        theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } else {
        try { localStorage.setItem('theme', theme); } catch {}
    }
    applyTheme(theme);
    sfx.theme(theme === 'dark');
}

// slomo: Unreal's time dilation, applied to CSS transitions, WAAPI, timers and sounds
let slomoBadge = null;
const nativeAnimate = Element.prototype.animate;
Element.prototype.animate = function (...args) {
    const animation = nativeAnimate.apply(this, args);
    animation.playbackRate = timeScale;
    return animation;
};
const bendTime = (e) => e.target.getAnimations?.().forEach(animation => { animation.playbackRate = timeScale; });
document.addEventListener('transitionrun', bendTime, true);
document.addEventListener('animationstart', bendTime, true);

function setSlomo(rate) {
    timeScale = rate;
    document.getAnimations().forEach(animation => { animation.playbackRate = rate; });
    if (rate === 1) {
        slomoBadge?.remove();
        slomoBadge = null;
        return;
    }
    if (!slomoBadge) {
        slomoBadge = document.createElement('div');
        slomoBadge.className = 'slomo-badge';
        slomoBadge.setAttribute('aria-hidden', 'true');
        document.body.appendChild(slomoBadge);
    }
    slomoBadge.textContent = `slomo ${rate}×`;
}

// profiler: a Wwise-style view of the interface sound mix
let profiler = null;
let profilerFrame = null;
const profilerVoices = [];
window.addEventListener('ui-voice', (e) => {
    profilerVoices.unshift(e.detail);
    profilerVoices.length = Math.min(profilerVoices.length, 8);
    profilerRender();
});

function profilerRender() {
    if (!profiler) return;
    const body = $('tbody', profiler);
    if (!state.sound) {
        body.innerHTML = '<tr class="profiler-empty"><td colspan="4">Sound is off. Type <b>sound on</b> or use the header toggle, then move around the page.</td></tr>';
        return;
    }
    if (!profilerVoices.length) {
        body.innerHTML = '<tr class="profiler-empty"><td colspan="4">Waiting for voices… hover, tab or click something.</td></tr>';
        return;
    }
    body.innerHTML = profilerVoices.map(voice => {
        const pan = voice.pan === 0 ? 'C' : (voice.pan < 0 ? 'L' : 'R') + Math.round(Math.abs(voice.pan) * 100);
        return `<tr><td>${voice.name}</td><td>${Math.round(voice.freq)} Hz</td><td>${(20 * Math.log10(voice.gain)).toFixed(1)} dB</td><td>${pan}</td></tr>`;
    }).join('');
}

function profilerLoop() {
    if (!profiler) {
        profilerFrame = null;
        return;
    }
    let peak = 0;
    if (audio.analyser) {
        const buffer = new Float32Array(audio.analyser.fftSize);
        audio.analyser.getFloatTimeDomainData(buffer);
        for (let i = 0; i < buffer.length; i++) peak = Math.max(peak, Math.abs(buffer[i]));
    }
    const db = peak > 0 ? 20 * Math.log10(peak) : -Infinity;
    $('.profiler-bar i', profiler).style.transform = `scaleX(${Math.max(0, Math.min(1, (db + 60) / 60))})`;
    $('.profiler-peak', profiler).textContent = Number.isFinite(db) ? `${db.toFixed(1)} dBFS` : '-inf dBFS';
    profilerFrame = requestAnimationFrame(profilerLoop);
}

function toggleProfiler(force) {
    const open = force ?? !profiler;
    if (!open) {
        profiler?.remove();
        profiler = null;
        return false;
    }
    if (profiler) return true;
    profiler = document.createElement('section');
    profiler.className = 'profiler';
    profiler.setAttribute('aria-label', 'Sound profiler');
    profiler.innerHTML = `
        <div class="profiler-header"><span>Profiler · UI bus</span><button type="button" aria-label="Close profiler">✕</button></div>
        <div class="profiler-meter"><div class="profiler-bar"><i></i></div><span class="profiler-peak">-inf dBFS</span></div>
        <table><thead><tr><th>Voice</th><th>Freq</th><th>Vol</th><th>Pan</th></tr></thead><tbody></tbody></table>`;
    $('.profiler-header button', profiler).addEventListener('click', () => toggleProfiler(false));
    document.body.appendChild(profiler);
    profilerRender();
    if (!profilerFrame) profilerFrame = requestAnimationFrame(profilerLoop);
    return true;
}

// credits roll: the end credits, built from the page
let creditsRoll = null;
let creditsReturnFocus = null;
const creditsOpen = () => !!creditsRoll;

function openCredits() {
    if (creditsRoll) return;
    if (consoleOpen()) toggleConsole(false);
    creditsReturnFocus = document.activeElement;
    const section = (title, items) => `<section><h2>${title}</h2>${items}</section>`;
    const item = (role, title) => `<div class="credits-item"><span class="credits-role">${escapeHtml(role)}</span><span class="credits-title">${escapeHtml(title)}</span></div>`;
    creditsRoll = document.createElement('div');
    creditsRoll.className = 'credits-roll';
    creditsRoll.setAttribute('role', 'dialog');
    creditsRoll.setAttribute('aria-label', 'Credits');
    creditsRoll.innerHTML = `
        <button type="button" class="credits-skip">Skip</button>
        <div class="credits-reel">
            <section><p class="credits-name">Matheus Vilano</p><p class="credits-role">Technical Design · Software Engineering</p></section>
            ${section('Shipped', pageData.games().map(g => item(g.role, g.title)).join(''))}
            ${section('Talks', pageData.talks().map(t => item(`${t.event} · ${t.year}`, t.title)).join(''))}
            ${section('Open source', pageData.code().map(c => item(c.lang, c.name)).join(''))}
            ${section('Music', pageData.albums().map(a => item(a.artist, a.title)).join(''))}
            ${section('Special thanks', pageData.people().map(name => `<span class="credits-title">${escapeHtml(name)}</span>`).join(''))}
            <p class="credits-end">Thank you for playing.</p>
        </div>`;
    document.body.appendChild(creditsRoll);
    // The reel scrolls under the button; any click on the roll skips
    creditsRoll.addEventListener('click', closeCredits);
    $('.credits-skip', creditsRoll).focus();
    sfx.credits();
    if (reduceMotion.matches) {
        creditsRoll.classList.add('is-static');
        return;
    }
    const reel = $('.credits-reel', creditsRoll);
    const distance = window.innerHeight + reel.offsetHeight;
    const animation = reel.animate(
        [{ transform: `translateY(${window.innerHeight}px)` }, { transform: `translateY(${-reel.offsetHeight}px)` }],
        { duration: distance / 70 * 1000, easing: 'linear', fill: 'forwards' }
    );
    animation.onfinish = closeCredits;
}

function closeCredits() {
    if (!creditsRoll) return;
    creditsRoll.remove();
    creditsRoll = null;
    if (creditsReturnFocus && creditsReturnFocus.isConnected) creditsReturnFocus.focus({ preventScroll: true });
}

// The Konami code rolls the credits; any key skips them
const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
let konamiStep = 0;
document.addEventListener('keydown', (e) => {
    if (creditsRoll) {
        if (!['Tab', 'Shift'].includes(e.key)) {
            e.preventDefault();
            closeCredits();
        }
        return;
    }
    if (e.target.closest?.('.dev-console') || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    konamiStep = key === KONAMI[konamiStep] ? konamiStep + 1 : (key === KONAMI[0] ? 1 : 0);
    if (konamiStep === KONAMI.length) {
        konamiStep = 0;
        openCredits();
    }
}, true);

const COMMANDS = {
    help: () => print([
        'credits [roll]   games shipped, or roll the end credits',
        'reel [1-3]       play a demo reel',
        'talks · code     list talks / open source with links',
        'resume · email   download the résumé / copy the email',
        'goto &lt;section&gt;   games, code, talks, reels, words, about, music, contact',
        'theme light|dark|system · sound on|off',
        '',
        'slomo &lt;0.1-1&gt;    time dilation for every animation and sound (Unreal)',
        'profiler         live view of the interface sound mix (Wwise)',
        'show bounds      debug draw: element boxes and hit areas',
        'mix · clear · exit',
    ].join('\n')),
    credits: (arg) => {
        if (arg === 'roll') {
            openCredits();
            return;
        }
        print(pageData.games().map(g => `${g.title.padEnd(28)} ${g.role.padEnd(40)} ${g.year}`).join('\n'));
    },
    talks: () => print(pageData.talks().map(t => `${t.year}  <a href="${t.url}" target="_blank" rel="noopener">${escapeHtml(t.title)}</a> · ${escapeHtml(t.event)}`).join('\n')),
    code: () => print(pageData.code().map(c => `${c.name.padEnd(12)} <a href="${c.url}" target="_blank" rel="noopener">${escapeHtml(c.desc)}</a>`).join('\n')),
    reel: (n) => {
        const facades = $$('#reels .facade');
        const index = Math.max(1, Math.min(facades.length, parseInt(n, 10) || 1)) - 1;
        toggleConsole(false);
        scrollToSection('reels');
        if (facades[index]) setTimeout(() => facades[index].click(), reduceMotion.matches ? 0 : 450);
    },
    resume: () => {
        const link = document.createElement('a');
        link.href = RESUME;
        link.download = '';
        link.click();
        print('Downloading résumé…');
    },
    email: () => {
        navigator.clipboard?.writeText(EMAIL).then(() => print(`Copied ${EMAIL}`), () => { location.href = `mailto:${EMAIL}`; });
    },
    goto: (id) => {
        if (scrollToSection(id)) toggleConsole(false);
        else print(`No section "${escapeHtml(id || '')}". Try: games, code, talks, reels, words, about, music, contact`);
    },
    theme: (value) => {
        if (!['light', 'dark', 'system'].includes(value)) {
            print('Usage: theme light|dark|system');
            return;
        }
        setTheme(value);
        print(`Theme: ${value}`);
    },
    sound: (value) => {
        if (value !== 'on' && value !== 'off') {
            print('Usage: sound on|off');
            return;
        }
        setSound(value === 'on');
        print(`Sound: ${value}`);
    },
    slomo: (value) => {
        const rate = value === undefined ? (timeScale === 1 ? 0.25 : 1) : parseFloat(value);
        if (!(rate >= 0.1 && rate <= 1)) {
            print('Usage: slomo 0.1-1 (slomo 1 restores real time)');
            return;
        }
        setSlomo(rate);
        print(rate === 1 ? 'Time dilation off.' : `Time dilation ${rate}×. Hover the name, open a game, play a sound. <span class="console-command">slomo 1</span> restores.`);
    },
    profiler: () => print(toggleProfiler() ? 'Profiler open (bottom right). Voices appear as you navigate.' : 'Profiler closed.'),
    show: (what) => {
        if (what !== 'bounds') {
            print('Usage: show bounds');
            return;
        }
        const on = document.documentElement.classList.toggle('show-bounds');
        print(on ? 'Bounds on. Green: element boxes. Amber: interactive hit areas.' : 'Bounds off.');
    },
    mix: () => print([
        'UI bus  ->  master (-1.9 dB)  ->  limiter (threshold -18 dB, ratio 12:1)  ->  analyser',
        'move    triangle, pentatonic ladder by item, panned by screen position',
        'hover   sine, -38 dB, rate-limited to one every 70 ms',
        'logo    four cues, three of them bit-crushed',
        `state   ${state.sound ? 'on' : 'off'} · slomo ${timeScale}×`,
    ].join('\n')),
    clear: () => { $('.console-output', devConsole).innerHTML = ''; },
    exit: () => toggleConsole(false),
};

function runCommand(raw) {
    const [command, ...args] = raw.toLowerCase().split(/\s+/);
    const run = COMMANDS[command] || (() => print(`Unknown command "${escapeHtml(command)}". Type help.`));
    run(...args);
}

// ==== INIT ====
// Follow the system theme until the console sets one
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
    let saved = null;
    try { saved = localStorage.getItem('theme'); } catch {}
    if (saved) return;
    applyTheme(e.matches ? 'dark' : 'light');
});

updateHeader();
setupScrollspy();
setupRowPreviews();
setupAvatars();
setupPhoto();
tickClock();
setInterval(tickClock, 30000);
