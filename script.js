// ========================================
// DOM ELEMENTS
// ========================================
const navbar = document.getElementById('navbar');
const navToggle = document.getElementById('navToggle');
const navMenu = document.getElementById('navMenu');
const navLinks = document.querySelectorAll('.nav-link');
const particlesContainer = document.getElementById('particles');

// Visitors who ask for less motion get no particles, parallax, counters or reveals
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ========================================
// NAVIGATION SCROLL EFFECT
// ========================================
let lastScroll = 0;

window.addEventListener('scroll', () => {
    const currentScroll = window.pageYOffset;
    
    // Add/remove scrolled class based on scroll position
    if (currentScroll > 50) {
        navbar.classList.add('scrolled');
    } else {
        navbar.classList.remove('scrolled');
    }
    
    lastScroll = currentScroll;
});

// ========================================
// MOBILE NAVIGATION TOGGLE
// ========================================
function setMenuOpen(open) {
    navMenu.classList.toggle('active', open);
    navToggle.classList.toggle('active', open);
    navToggle.setAttribute('aria-expanded', String(open));
}

navToggle.addEventListener('click', () => {
    setMenuOpen(!navMenu.classList.contains('active'));
});

// Close mobile menu when clicking a link
navLinks.forEach(link => {
    link.addEventListener('click', () => setMenuOpen(false));
});

// Anchor links scroll natively: `scroll-behavior: smooth` and
// `scroll-padding-top` in styles.css handle smoothness and the fixed header,
// and the URL hash stays in sync for sharing and the back button.

// Click ripple on the logo
const navLogo = document.querySelector('.nav-logo');
if (navLogo) {
    navLogo.addEventListener('click', () => {
        navLogo.classList.remove('clicked');
        void navLogo.offsetWidth; // Restart the animation
        navLogo.classList.add('clicked');
        setTimeout(() => navLogo.classList.remove('clicked'), 400);
    });
}

// ========================================
// ACTIVE NAV LINK ON SCROLL
// ========================================
const sections = document.querySelectorAll('section[id]');

function highlightNavLink() {
    const scrollY = window.pageYOffset;
    
    sections.forEach(section => {
        const sectionHeight = section.offsetHeight;
        const sectionTop = section.offsetTop - 100;
        const sectionId = section.getAttribute('id');
        const navLink = document.querySelector(`.nav-link[href="#${sectionId}"]`);
        
        if (scrollY > sectionTop && scrollY <= sectionTop + sectionHeight) {
            navLinks.forEach(link => link.classList.remove('active'));
            if (navLink) navLink.classList.add('active');
        }
    });
}

// Run at most once per frame: it reads layout for every section
let navHighlightQueued = false;
window.addEventListener('scroll', () => {
    if (navHighlightQueued) return;
    navHighlightQueued = true;
    requestAnimationFrame(() => {
        navHighlightQueued = false;
        highlightNavLink();
    });
}, { passive: true });

// ========================================
// PARTICLE SYSTEM
// ========================================
class Particle {
    constructor() {
        this.reset();
    }
    
    reset() {
        this.size = Math.random() * 2 + 1;
        this.x = Math.random() * Math.max(0, window.innerWidth - this.size);
        this.y = Math.random() * Math.max(0, window.innerHeight - this.size);
        this.speedX = (Math.random() - 0.5) * 0.5;
        this.speedY = (Math.random() - 0.5) * 0.5;
        this.opacity = Math.random() * 0.5 + 0.2;
        this.color = this.getRandomColor();
    }
    
    getRandomColor() {
        const colors = [
            'var(--color-brand-primary)',
            'var(--color-brand-secondary)',
            'var(--color-brand-accent)',
        ];
        return colors[Math.floor(Math.random() * colors.length)];
    }
    
    update() {
        this.x += this.speedX;
        this.y += this.speedY;
        
        // Wrap around screen (keeping particles fully inside the viewport)
        const maxX = Math.max(0, window.innerWidth - this.size);
        const maxY = Math.max(0, window.innerHeight - this.size);
        if (this.x < 0) this.x = maxX;
        if (this.x > maxX) this.x = 0;
        if (this.y < 0) this.y = maxY;
        if (this.y > maxY) this.y = 0;
    }
    
    draw() {
        const particle = document.createElement('div');
        particle.style.position = 'absolute';
        particle.style.left = '0';
        particle.style.top = '0';
        particle.style.transform = `translate3d(${this.x}px, ${this.y}px, 0)`;
        particle.style.width = `${this.size}px`;
        particle.style.height = `${this.size}px`;
        particle.style.borderRadius = '50%';
        particle.style.background = this.color;
        particle.style.opacity = this.opacity;
        particle.style.pointerEvents = 'none';
        particle.style.transition = 'none';
        
        return particle;
    }
}

class ParticleSystem {
    constructor(container) {
        this.container = container;
        this.particles = [];
        this.numParticles = 50;
        this.init();
        this.animate();
    }
    
    init() {
        for (let i = 0; i < this.numParticles; i++) {
            const particle = new Particle();
            particle.element = particle.draw();
            this.particles.push(particle);
            this.container.appendChild(particle.element);
        }
    }

    // Moves particles with transform only, so each frame skips layout.
    // requestAnimationFrame already pauses while the tab is hidden.
    animate() {
        this.particles.forEach(particle => {
            particle.update();
            particle.element.style.transform = `translate3d(${particle.x}px, ${particle.y}px, 0)`;
        });

        requestAnimationFrame(() => this.animate());
    }
}

// Initialize particles when DOM is loaded
if (particlesContainer && !prefersReducedMotion) {
    new ParticleSystem(particlesContainer);
}

// ========================================
// SCROLL ANIMATIONS (INTERSECTION OBSERVER)
// ========================================
const observerOptions = {
    threshold: 0.1,
    rootMargin: '0px 0px -50px 0px'
};

const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.classList.add('visible');
        }
    });
}, observerOptions);

// Observe elements for animation. Only blocks that start below the fold are
// hidden, so content already on screen at load never blinks out and back in.
document.addEventListener('DOMContentLoaded', () => {
    if (prefersReducedMotion) return;

    const animatedElements = document.querySelectorAll(
        '.section-title, .game-card, .testimonial-card, .talk-card, .contact-card, ' +
        '.code-highlight, .album-card, .reel-card, .image-frame, .skill-category, ' +
        '.about-text, .about-cta, .contact-text, .contact-methods'
    );

    animatedElements.forEach(el => {
        if (el.getBoundingClientRect().top < window.innerHeight) return;
        el.classList.add('animated-element');
        observer.observe(el);
    });
});

// ========================================
// NUMBER COUNTER ANIMATION
// ========================================
function animateCounter(element) {
    const target = parseInt(element.getAttribute('data-target'));
    if (prefersReducedMotion) {
        element.textContent = target + '+';
        return;
    }
    const duration = 2000; // 2 seconds
    const step = target / (duration / 16); // 60fps
    let current = 0;
    
    const updateCounter = () => {
        current += step;
        if (current < target) {
            element.textContent = Math.floor(current) + '+';
            requestAnimationFrame(updateCounter);
        } else {
            element.textContent = target + '+';
        }
    };
    
    updateCounter();
}

// Animate counters when they come into view
const counterObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            const statNumber = entry.target.querySelector('.stat-number');
            if (statNumber && !statNumber.classList.contains('animated')) {
                statNumber.classList.add('animated');
                animateCounter(statNumber);
            }
        }
    });
}, { threshold: 0.5 });

document.querySelectorAll('.stat-item').forEach(item => {
    counterObserver.observe(item);
});

// ========================================
// GLITCH EFFECT ON HOVER
// ========================================
const logoText = document.querySelector('.logo-text');
const logoGlitch = document.querySelector('.logo-glitch');

if (logoText && logoGlitch) {
    logoText.addEventListener('mouseenter', () => {
        logoGlitch.style.opacity = '1';
        logoGlitch.style.animation = 'glitch 0.3s infinite';
    });
    
    logoText.addEventListener('mouseleave', () => {
        logoGlitch.style.animation = 'glitch 3s infinite';
    });
}

// ========================================
// PARALLAX EFFECT ON MOUSE MOVE
// ========================================
let mouseX = 0;
let mouseY = 0;
let currentX = 0;
let currentY = 0;
let parallaxRunning = false;
const bgGrid = document.querySelector('.bg-grid');

// The loop only runs while the grid is still easing toward the cursor,
// so an idle mouse costs nothing instead of repainting every frame.
function parallaxEffect() {
    currentX += (mouseX - currentX) * 0.05;
    currentY += (mouseY - currentY) * 0.05;

    // Move the pattern instead of transforming the element: a transform on a
    // fixed, negative-z-index element can extend the scrollable area and makes
    // the grid disappear on iOS Safari.
    bgGrid.style.backgroundPosition = `${currentX * 20}px ${currentY * 20}px`;

    const settled = Math.abs(mouseX - currentX) < 0.001 && Math.abs(mouseY - currentY) < 0.001;
    if (settled) {
        parallaxRunning = false;
        return;
    }
    requestAnimationFrame(parallaxEffect);
}

if (bgGrid && !prefersReducedMotion) {
    document.addEventListener('mousemove', (e) => {
        mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
        mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
        if (!parallaxRunning) {
            parallaxRunning = true;
            requestAnimationFrame(parallaxEffect);
        }
    }, { passive: true });
}

// ========================================
// TYPING EFFECT FOR HERO SUBTITLE
// ========================================
function typingEffect(element, text, speed = 150) {
    let i = 0;
    element.textContent = '';
    
    function type() {
        if (i < text.length) {
            element.textContent += text.charAt(i);
            i++;
            setTimeout(type, speed);
        }
    }
    
    type();
}

// ========================================
// PRELOADER
// ========================================
window.addEventListener('load', () => {
    document.body.classList.add('loaded');
});

// ========================================
// CONSOLE EASTER EGG
// ========================================
console.log('%c🎮 Welcome to Matheus Vilano\'s Portfolio! 🎮', 'color: #6366f1; font-size: 20px; font-weight: bold;');
console.log('%cLooking for code? Check out the Code section or visit my GitHub!', 'color: #06b6d4; font-size: 14px;');

// ========================================
// PERFORMANCE OPTIMIZATION
// ========================================
// Debounce function for resize events
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// Handle resize
window.addEventListener('resize', debounce(() => {
    // Reinitialize any responsive features here
}, 250));

// ========================================
// ACCESSIBILITY ENHANCEMENTS
// ========================================
// Escape closes the mobile menu and returns focus to its toggle
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && navMenu.classList.contains('active')) {
        setMenuOpen(false);
        navToggle.focus();
    }
});

// ========================================
// LAZY LOADING FOR IMAGES
// ========================================
if ('IntersectionObserver' in window) {
    const lazyImages = document.querySelectorAll('img[data-src]');
    
    const imageObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const img = entry.target;
                img.src = img.dataset.src;
                img.classList.add('loaded');
                imageObserver.unobserve(img);
            }
        });
    });
    
    lazyImages.forEach(img => imageObserver.observe(img));
}

// ========================================
// GAME GALLERY INITIALIZER (Reusable)
// ========================================
function initGallery(galleryEl) {
    const slides = galleryEl.querySelectorAll('.gallery-slide');
    const prevBtn = galleryEl.querySelector('.gallery-btn.prev');
    const nextBtn = galleryEl.querySelector('.gallery-btn.next');
    const dotsContainer = galleryEl.querySelector('.gallery-dots');

    if (slides.length === 0) return;

    let currentIndex = 0;

    // Build dots only if there is more than one image
    if (dotsContainer && slides.length > 1) {
        slides.forEach((_, idx) => {
            const dot = document.createElement('button');
            dot.className = 'dot' + (idx === 0 ? ' active' : '');
            dot.setAttribute('aria-label', `Go to image ${idx + 1}`);
            dot.addEventListener('click', () => goToSlide(idx));
            dotsContainer.appendChild(dot);
        });
    }

    const dots = dotsContainer ? dotsContainer.querySelectorAll('.dot') : [];

    function updateGallery() {
        slides.forEach((slide, idx) => {
            slide.classList.toggle('active', idx === currentIndex);
        });
        dots.forEach((dot, idx) => {
            dot.classList.toggle('active', idx === currentIndex);
        });
    }

    function goToSlide(index) {
        currentIndex = index;
        updateGallery();
    }

    function nextSlide() {
        currentIndex = (currentIndex + 1) % slides.length;
        updateGallery();
    }

    function prevSlide() {
        currentIndex = (currentIndex - 1 + slides.length) % slides.length;
        updateGallery();
    }

    if (nextBtn) nextBtn.addEventListener('click', nextSlide);
    if (prevBtn) prevBtn.addEventListener('click', prevSlide);

    // Hide controls if there's only one image
    if (slides.length <= 1) {
        if (prevBtn) prevBtn.style.display = 'none';
        if (nextBtn) nextBtn.style.display = 'none';
        if (dotsContainer) dotsContainer.style.display = 'none';
    }

    updateGallery();
}

// ========================================
// PUBLISHED MUSIC: CUSTOM ALBUM PLAYERS
// YouTube IFrame API (full playback, playlists),
// video hidden behind a compact custom UI with
// the complete tracklist.
// ========================================
const ALBUMS = {
    sidequest: {
        playlist: 'OLAK5uy_npveUwyNfL2tvz4ApiDCdBRwpi8iHRItk',
        tracks: ['Melanchoholic', 'Lonyvibes', 'Reminiscence', 'Introspection']
    },
    solstice: {
        playlist: 'OLAK5uy_k-HnrfiT4kF6necKf_2nE0WbgHdwQcq5I',
        tracks: ['Nimbus', 'Horizon', 'Equinox', 'Zenith']
    },
    voicemail: {
        playlist: 'OLAK5uy_lMERzHt8WBHWRCCdkUJh-pDY73mWUNMsg',
        tracks: ['Reverie', 'Dawn', 'Echo', 'Assent']
    },
    primavera: {
        playlist: 'OLAK5uy_nBAz2JvTyf9wpmFD_zSmwC-Ff3fLvJxM4',
        tracks: ['Falling', 'Innerspring', 'Karma', 'Vazio', 'Girassol', 'Violeta']
    }
};

const albumPlayers = [];
let albumPollId = null;

function initAlbumPlayers() {
    const containers = document.querySelectorAll('.album-player');
    if (containers.length === 0) return;

    function fmtTime(s) {
        if (!isFinite(s)) return '0:00';
        const m = Math.floor(s / 60);
        const sec = Math.floor(s % 60);
        return `${m}:${String(sec).padStart(2, '0')}`;
    }

    function pauseAll(except) {
        albumPlayers.forEach(d => {
            if (d !== except && d.player && d.player.getPlayerState &&
                d.player.getPlayerState() === YT.PlayerState.PLAYING) {
                d.player.pauseVideo();
            }
        });
    }

    // The seek bar is a native range input (0-1000); --progress paints its fill
    function setProgress(d, fraction) {
        d.progress.value = Math.round(fraction * 1000);
        d.progress.style.setProperty('--progress', `${fraction * 100}%`);
    }

    function startPolling() {
        if (albumPollId !== null) return;
        albumPollId = setInterval(() => {
            let anyPlaying = false;
            albumPlayers.forEach(d => {
                if (!d.ready) return;
                const state = d.player.getPlayerState();
                const playing = state === YT.PlayerState.PLAYING;
                if (playing) anyPlaying = true;
                const current = d.player.getCurrentTime() || 0;
                const duration = d.player.getDuration() || 0;
                // Don't fight the visitor while they are dragging or keying the seek bar
                if (!d.seeking) setProgress(d, duration > 0 ? current / duration : 0);
                d.progress.setAttribute('aria-valuetext', `${fmtTime(current)} of ${fmtTime(duration)}`);
                d.time.textContent = `${fmtTime(current)} / ${fmtTime(duration)}`;
            });
            if (!anyPlaying && albumPollId !== null) {
                clearInterval(albumPollId);
                albumPollId = null;
            }
        }, 400);
    }

    // Load the official IFrame Player API once
    function buildPlayers() {
        albumPlayers.forEach(d => {
            new YT.Player(d.mount, {
                videoId: d.firstVideoId,
                playerVars: {
                    listType: 'playlist',
                    list: d.playlist,
                    rel: 0,
                    playsinline: 1
                },
                events: {
                    onReady: (e) => {
                        d.ready = true;
                        d.player = e.target;
                    },
                    onStateChange: (e) => {
                        const state = e.data;
                        const playing = state === YT.PlayerState.PLAYING;
                        d.el.classList.toggle('playing', playing);
                        d.playBtn.innerHTML = playing ? '&#10074;&#10074;' : '&#9654;';
                        d.playBtn.setAttribute('aria-label', playing ? 'Pause' : 'Play');
                        // Tracklist highlighting + index badge
                        const index = d.player.getPlaylistIndex ? d.player.getPlaylistIndex() : -1;
                        d.items.forEach((li, i) => {
                            const current = i === index;
                            li.classList.toggle('active', current);
                            const button = li.querySelector('button');
                            if (current) button.setAttribute('aria-current', 'true');
                            else button.removeAttribute('aria-current');
                        });
                        if (playing) startPolling();
                    }
                }
            });
        });
    }

    containers.forEach(el => {
        const key = el.dataset.album;
        const data = ALBUMS[key];
        if (!data) return;

        // Hidden player mount (YouTube replaces this div with an iframe)
        const mountWrap = document.createElement('div');
        mountWrap.className = 'album-player-mount';
        const mount = document.createElement('div');
        mountWrap.appendChild(mount);
        el.appendChild(mountWrap);

        // Tracklist items (YouTube videoId needed for the first load only)
        const tracklist = el.querySelector('.album-tracklist');
        const items = data.tracks.map((name, i) => {
            const li = document.createElement('li');
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'album-track';
            button.textContent = name;
            button.addEventListener('click', () => {
                if (!d.ready) return;
                pauseAll(d);
                d.player.playVideoAt(i);
            });
            li.appendChild(button);
            tracklist.appendChild(li);
            return li;
        });

        const d = {
            el,
            mount,
            playlist: data.playlist,
            // First videoId kicks off the playlist; the playlist param takes over after
            firstVideoId: el.querySelector('.album-art').src.match(/vi\/([^/]+)\//)[1],
            playBtn: el.querySelector('.album-play'),
            prevBtn: el.querySelector('.album-prev'),
            nextBtn: el.querySelector('.album-next'),
            progress: el.querySelector('.album-progress'),
            time: el.querySelector('.album-time'),
            items,
            ready: false,
            seeking: false,
            player: null
        };
        albumPlayers.push(d);

        d.playBtn.addEventListener('click', () => {
            if (!d.ready) return;
            const state = d.player.getPlayerState();
            if (state === YT.PlayerState.PLAYING) {
                d.player.pauseVideo();
            } else {
                pauseAll(d);
                d.player.playVideo();
            }
        });

        d.prevBtn.addEventListener('click', () => d.ready && d.player.previousVideo());
        d.nextBtn.addEventListener('click', () => d.ready && d.player.nextVideo());

        // Seek bar: pointer drag and arrow keys both go through the native range input
        d.progress.addEventListener('input', () => {
            d.seeking = true;
            const fraction = d.progress.value / 1000;
            d.progress.style.setProperty('--progress', `${fraction * 100}%`);
            if (d.ready) {
                const duration = d.player.getDuration() || 0;
                d.time.textContent = `${fmtTime(duration * fraction)} / ${fmtTime(duration)}`;
            }
        });
        d.progress.addEventListener('change', () => {
            d.seeking = false;
            if (!d.ready) return;
            d.player.seekTo(d.player.getDuration() * (d.progress.value / 1000), true);
        });
    });

    // Load the YouTube API and its four hidden players only when the music
    // section is about to be seen or touched, not on every page load.
    let playersRequested = false;
    function loadPlayers() {
        if (playersRequested) return;
        playersRequested = true;
        if (window.YT && window.YT.Player) {
            buildPlayers();
        } else {
            window.onYouTubeIframeAPIReady = buildPlayers;
            const tag = document.createElement('script');
            tag.src = 'https://www.youtube.com/player_api';
            document.head.appendChild(tag);
        }
    }

    const musicSection = containers[0].closest('section') || document.body;
    const nearViewport = new IntersectionObserver((entries) => {
        if (entries.some(entry => entry.isIntersecting)) {
            nearViewport.disconnect();
            loadPlayers();
        }
    }, { rootMargin: '600px 0px' });
    nearViewport.observe(musicSection);
    musicSection.addEventListener('pointerdown', loadPlayers, { once: true });
    musicSection.addEventListener('focusin', loadPlayers, { once: true });
}

// ========================================
// TRAILER FACADES
// A thumbnail button stands in for each YouTube trailer; the real player is
// created on press. Restoring the facade later (see the games dialog) stops
// playback and costs nothing to move around the DOM.
// ========================================
function activateVideoFacade(facade) {
    const frame = document.createElement('iframe');
    frame.src = `https://www.youtube.com/embed/${facade.dataset.videoId}?enablejsapi=1&autoplay=1&rel=0`;
    frame.title = facade.dataset.title;
    frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
    frame.allowFullscreen = true;
    frame.videoFacade = facade;
    facade.replaceWith(frame);
    frame.focus();
}

function restoreVideoFacades(root) {
    root.querySelectorAll('iframe').forEach(frame => {
        if (frame.videoFacade) frame.replaceWith(frame.videoFacade);
    });
}

document.addEventListener('click', (e) => {
    const facade = e.target.closest('.video-facade');
    if (facade) activateVideoFacade(facade);
});

// Pause YouTube embeds inside an element (they load with enablejsapi=1),
// so a video never keeps playing after its slide or dialog is hidden
function pauseEmbeddedVideos(root) {
    root.querySelectorAll('iframe[src*="youtube.com/embed"]').forEach(frame => {
        frame.contentWindow?.postMessage(
            JSON.stringify({ event: 'command', func: 'pauseVideo', args: '' }),
            'https://www.youtube.com'
        );
    });
}

// Pause music when the music carousel changes slides
function pauseAllAlbumPlayers() {
    albumPlayers.forEach(d => {
        if (d.ready && d.player.getPlayerState && d.player.getPlayerState() === YT.PlayerState.PLAYING) {
            d.player.pauseVideo();
        }
    });
}

// ========================================
// FEATURED GAMES: MOBILE DETAILS DIALOG
// ========================================
function initGameDetails(carousel, syncSlideHeights) {
    const dialog = document.getElementById('game-details-dialog');
    if (!dialog || typeof dialog.showModal !== 'function') return;

    const title = dialog.querySelector('#game-details-title');
    const body = dialog.querySelector('.game-details-body');
    const mobile = window.matchMedia('(max-width: 768px)');
    let restoreDetails;

    carousel.querySelectorAll('.game-details-trigger').forEach(button => {
        const info = button.closest('.game-info');
        const content = info.parentElement;
        const achievements = info.querySelector('.achievements-list');
        const media = content.querySelector('.game-media');

        button.addEventListener('click', () => {
            if (!mobile.matches || dialog.open || restoreDetails) return;
            title.textContent = info.querySelector('h3').textContent;
            // Move the existing gallery so its controls and selection carry over.
            body.append(achievements, media);
            restoreDetails = () => {
                info.append(achievements);
                content.append(media);
                if (mobile.matches) button.focus({ preventScroll: true });
                else syncSlideHeights();
            };
            dialog.showModal();
            body.scrollTop = 0;
        });
        button.hidden = false;
    });

    dialog.addEventListener('close', () => {
        // Swap any started trailer back to its thumbnail: this stops playback
        // and means the next open shows the thumbnail instantly, with no reload
        restoreVideoFacades(body);
        restoreDetails?.();
        restoreDetails = null;
    });

    mobile.addEventListener('change', () => {
        if (!mobile.matches && dialog.open) dialog.close();
    });
}

// ========================================
// CAROUSEL INITIALIZER (Reusable)
// ========================================
function initCarousel(containerSelector) {
    const containers = document.querySelectorAll(containerSelector);
    
    containers.forEach(carouselContainer => {
        const track = carouselContainer.querySelector('.carousel-track');
        let slides = Array.from(carouselContainer.querySelectorAll('.carousel-slide'));
        const prevBtn = carouselContainer.querySelector('.carousel-btn.prev');
        const nextBtn = carouselContainer.querySelector('.carousel-btn.next');
        const dotsContainer = carouselContainer.querySelector('.carousel-dots');

        if (slides.length === 0 || !prevBtn || !nextBtn || !dotsContainer) return;

        const isResponsiveGroup = carouselContainer.classList.contains('responsive-group');
        const isTestimonials = carouselContainer.classList.contains('testimonials-carousel');
        const isGames = carouselContainer.classList.contains('games-carousel');
        const cardSelector = isTestimonials ? '.testimonial-card' : '.talk-card';
        const wrapperClass = isTestimonials ? 'testimonials-slide-content' : 'talks-slide-content';

        let currentIndex = 0;

        // On mobile, show one grouped card per slide; on desktop, keep the pairings.
        function groupSlides() {
            if (!isResponsiveGroup || !track) {
                slides = Array.from(carouselContainer.querySelectorAll('.carousel-slide'));
                return;
            }

            const cards = Array.from(track.querySelectorAll(cardSelector));
            if (cards.length === 0) {
                slides = Array.from(track.querySelectorAll('.carousel-slide'));
                return;
            }

            const groupSize = window.matchMedia('(max-width: 768px)').matches ? 1 : 2;
            const expectedGroups = Math.ceil(cards.length / groupSize);
            const groupedCorrectly = slides.length === expectedGroups && slides.every((slide, index) => {
                const expectedCards = Math.min(groupSize, cards.length - index * groupSize);
                return slide.querySelectorAll(cardSelector).length === expectedCards;
            });

            if (!groupedCorrectly) {
                const fragment = document.createDocumentFragment();
                for (let i = 0; i < cards.length; i += groupSize) {
                    const slide = document.createElement('div');
                    slide.className = 'carousel-slide';
                    const content = document.createElement('div');
                    content.className = wrapperClass;
                    const end = Math.min(i + groupSize, cards.length);
                    for (let j = i; j < end; j++) {
                        content.appendChild(cards[j]);
                    }
                    slide.appendChild(content);
                    fragment.appendChild(slide);
                }
                track.innerHTML = '';
                track.appendChild(fragment);
                currentIndex = 0;
            }

            slides = Array.from(track.querySelectorAll('.carousel-slide'));
        }

        // Find the tallest slide and set all slides to that height
        function syncSlideHeights() {
            // Reset all slides to auto height first
            slides.forEach(slide => {
                slide.style.height = 'auto';
            });

            // Mobile game slides share a grid row instead of measured heights.
            if (isGames && window.matchMedia('(max-width: 768px)').matches) return;
            
            // Find the maximum height
            let maxHeight = 0;
            slides.forEach(slide => {
                const height = slide.offsetHeight;
                if (height > maxHeight) {
                    maxHeight = height;
                }
            });
            
            // Set all slides to the max height
            slides.forEach(slide => {
                slide.style.height = `${maxHeight}px`;
            });
        }

        // Create dot indicators for the current slide count
        function buildDots() {
            dotsContainer.innerHTML = '';
            slides.forEach((_, idx) => {
                const dot = document.createElement('button');
                dot.className = 'carousel-dot' + (idx === currentIndex ? ' active' : '');
                dot.setAttribute('aria-label', `Go to slide ${idx + 1}`);
                dot.addEventListener('click', () => goToSlide(idx));
                dotsContainer.appendChild(dot);
            });
        }

        function updateCarousel() {
            slides.forEach((slide, idx) => {
                const active = idx === currentIndex;
                slide.classList.toggle('active', active);
                if (!active) pauseEmbeddedVideos(slide);
            });
            dotsContainer.querySelectorAll('.carousel-dot').forEach((dot, idx) => {
                const active = idx === currentIndex;
                dot.classList.toggle('active', active);
                if (active) dot.setAttribute('aria-current', 'true');
                else dot.removeAttribute('aria-current');
            });
            // Stop music playback when switching album pages
            if (carouselContainer.classList.contains('music-carousel')) {
                pauseAllAlbumPlayers();
            }
        }

        function goToSlide(index) {
            currentIndex = index;
            updateCarousel();
        }

        function nextSlide() {
            currentIndex = (currentIndex + 1) % slides.length;
            updateCarousel();
        }

        function prevSlide() {
            currentIndex = (currentIndex - 1 + slides.length) % slides.length;
            updateCarousel();
        }

        // Event listeners
        nextBtn.addEventListener('click', nextSlide);
        prevBtn.addEventListener('click', prevSlide);

        // Touch swipe navigation (horizontal only, so vertical scrolling still works)
        if (track) {
            let touchStartX = 0;
            let touchStartY = 0;
            let touchDeltaX = 0;
            let isSwiping = false;

            track.addEventListener('touchstart', (e) => {
                if (e.touches.length !== 1) return;
                touchStartX = e.touches[0].clientX;
                touchStartY = e.touches[0].clientY;
                touchDeltaX = 0;
                isSwiping = false;
            }, { passive: true });

            track.addEventListener('touchmove', (e) => {
                if (e.touches.length !== 1) return;
                const deltaX = e.touches[0].clientX - touchStartX;
                const deltaY = e.touches[0].clientY - touchStartY;

                if (!isSwiping) {
                    if (Math.abs(deltaY) > 10 && Math.abs(deltaY) > Math.abs(deltaX)) {
                        return;
                    }
                    if (Math.abs(deltaX) > 10) {
                        isSwiping = true;
                    }
                }

                if (isSwiping) {
                    touchDeltaX = deltaX;
                    e.preventDefault();
                }
            }, { passive: false });

            track.addEventListener('touchend', () => {
                if (isSwiping && Math.abs(touchDeltaX) > 40) {
                    if (touchDeltaX < 0) {
                        nextSlide();
                    } else {
                        prevSlide();
                    }
                }
                isSwiping = false;
                touchDeltaX = 0;
            });
        }

        if (track) {
            const swipeHint = document.createElement('div');
            swipeHint.className = 'carousel-swipe-hint';
            swipeHint.textContent = isGames ? 'Swipe or tap a dot to browse games' : 'Swipe to browse';
            carouselContainer.prepend(swipeHint);
        }

        if (isGames) initGameDetails(carouselContainer, syncSlideHeights);

        // Group cards responsively, then initialize carousel, dots, and heights
        groupSlides();
        buildDots();
        updateCarousel();
        syncSlideHeights();

        // Recalculate heights on window resize
        window.addEventListener('resize', syncSlideHeights);

        // Regroup testimonials/talks when crossing the mobile breakpoint
        if (isResponsiveGroup) {
            const mobileQuery = window.matchMedia('(max-width: 768px)');
            const handleGroupChange = () => {
                groupSlides();
                currentIndex = 0;
                buildDots();
                updateCarousel();
                syncSlideHeights();
            };
            if (mobileQuery.addEventListener) {
                mobileQuery.addEventListener('change', handleGroupChange);
            } else if (mobileQuery.addListener) {
                mobileQuery.addListener(handleGroupChange);
            }
        }
    });
}

// ========================================
// HERO STATS: CURSOR-PROXIMITY BORDER GLOW
// The closer the cursor is to a card, the more its border glows.
// ========================================
function initStatProximityGlow() {
    const stats = document.querySelectorAll('.stat-item');
    const hero = document.querySelector('.hero');
    if (stats.length === 0 || !hero) return;

    let rafId = null;
    let mouseX = 0;
    let mouseY = 0;

    function updateGlows() {
        rafId = null;
        stats.forEach(card => {
            const rect = card.getBoundingClientRect();
            const centerX = rect.left + rect.width / 2;
            const centerY = rect.top + rect.height / 2;
            const distance = Math.hypot(mouseX - centerX, mouseY - centerY);
            const influenceRadius = Math.max(rect.width, rect.height) * 1.25;
            const intensity = Math.max(0, 1 - distance / influenceRadius);
            card.style.setProperty('--stat-glow', intensity.toFixed(3));
        });
    }

    hero.addEventListener('mousemove', (e) => {
        mouseX = e.clientX;
        mouseY = e.clientY;
        if (rafId === null) {
            rafId = requestAnimationFrame(updateGlows);
        }
    });

    hero.addEventListener('mouseleave', () => {
        stats.forEach(card => card.style.setProperty('--stat-glow', '0'));
    });
}

// Initialize all carousels and galleries
document.addEventListener('DOMContentLoaded', () => {
    initStatProximityGlow();
    initAlbumPlayers();
    initCarousel('.skills-carousel');
    initCarousel('.testimonials-carousel');
    initCarousel('.games-carousel');
    initCarousel('.talks-carousel');
    initCarousel('.reels-carousel');
    initCarousel('.music-carousel');
    
    // Initialize game galleries
    document.querySelectorAll('[data-gallery]').forEach(initGallery);
});
