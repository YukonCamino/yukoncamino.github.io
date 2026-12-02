// ── Tab navigation ──
const navBtns = document.querySelectorAll('.nav-btn');
const tabs = document.querySelectorAll('.tab');

function switchTab(tabName) {
  navBtns.forEach(b => b.classList.remove('active'));
  tabs.forEach(t => t.classList.remove('active'));
  const btn = document.querySelector(`.nav-btn[data-tab="${tabName}"]`);
  const tab = document.getElementById(tabName);
  if (btn && tab) {
    btn.classList.add('active');
    tab.classList.add('active');
    window.dispatchEvent(new Event('resize'));
  } else {
    // fallback to featured
    document.querySelector('.nav-btn[data-tab="featured"]').classList.add('active');
    document.getElementById('featured').classList.add('active');
  }
}

navBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    const tabName = btn.dataset.tab;
    switchTab(tabName);
    history.pushState(null, '', '#' + tabName);
  });
});

// Load correct tab on page load from hash
const initialTab = location.hash.replace('#', '') || 'featured';
switchTab(initialTab);

// ── Carousels ──
function initCarousel(el, i) {
  const track  = el.querySelector('.car-track');
  const slides = el.querySelectorAll('.car-slide');
  const prev   = el.querySelector('.car-prev');
  const next   = el.querySelector('.car-next');
  const visible = 3;
  const max = Math.max(0, slides.length - visible);
  // Alternate rows drift in opposite directions: 1st, 3rd… right-to-left; 2nd, 4th… left-to-right
  // (those start at their last photo so there's room to move).
  const leftToRight = i % 2 === 1;
  let index = leftToRight ? max : 0;

  function slideWidth() {
    return slides[0].offsetWidth;
  }

  // instant: reposition without the slide animation (resizes, tab becoming visible)
  function go(n, instant) {
    index = Math.max(0, Math.min(n, max));
    if (instant) track.style.transition = 'none';
    track.style.transform = `translateX(${-index * slideWidth()}px)`;
    if (instant) { void track.offsetWidth; track.style.transition = ''; }
  }

  function step() {
    if (leftToRight) go(index > 0 ? index - 1 : max);
    else go(index < max ? index + 1 : 0);
  }

  prev.addEventListener('click', () => { go(index - 1); resetTimer(); });
  next.addEventListener('click', () => { go(index + 1); resetTimer(); });

  window.addEventListener('resize', () => go(index, true));
  go(index, true);

  // auto-scroll every 3 seconds, pause on hover
  let timer = setInterval(step, 3000);
  function resetTimer() {
    clearInterval(timer);
    timer = setInterval(step, 3000);
  }
  el.addEventListener('mouseenter', () => clearInterval(timer));
  el.addEventListener('mouseleave', () => { timer = setInterval(step, 3000); });

  slides.forEach(slide => {
    slide.querySelector('img').addEventListener('click', e => openLightbox(e.target));
  });
}

document.querySelectorAll('.carousel').forEach(initCarousel);

// ── Lightbox ──
const lightbox = document.getElementById('lightbox');
const lbImg    = document.getElementById('lb-img');
const lbClose  = document.getElementById('lb-close');
const lbPrev   = document.getElementById('lb-prev');
const lbNext   = document.getElementById('lb-next');

// Collect all photo images in order for lightbox navigation
let allPhotos = [];
let lbIndex = 0;

function buildPhotoList() {
  allPhotos = Array.from(document.querySelectorAll('#photo .car-slide img'));
}

function openLightbox(img) {
  buildPhotoList();
  lbIndex = allPhotos.indexOf(img);
  lbImg.src = allPhotos[lbIndex].src || allPhotos[lbIndex].dataset.src;
  lightbox.classList.remove('hidden');
}

function closeLightbox() {
  lightbox.classList.add('hidden');
  lbImg.src = '';
}

function shiftLightbox(dir) {
  lbIndex = (lbIndex + dir + allPhotos.length) % allPhotos.length;
  lbImg.src = allPhotos[lbIndex].src || allPhotos[lbIndex].dataset.src;
}

lbClose.addEventListener('click', closeLightbox);
lbPrev.addEventListener('click',  () => shiftLightbox(-1));
lbNext.addEventListener('click',  () => shiftLightbox(1));
lightbox.addEventListener('click', e => { if (e.target === lightbox) closeLightbox(); });

document.addEventListener('keydown', e => {
  if (lightbox.classList.contains('hidden')) return;
  if (e.key === 'Escape')      closeLightbox();
  if (e.key === 'ArrowLeft')   shiftLightbox(-1);
  if (e.key === 'ArrowRight')  shiftLightbox(1);
});

// ── Images: fetch only when their tab is shown and they near the viewport ──
// (loading="lazy" can't help here: images inside display:none tabs have no
//  layout box, so the browser loads them all regardless.)
const lazyImgs = document.querySelectorAll('img[data-src]');
if (lazyImgs.length) {
  const io = new IntersectionObserver((entries, obs) => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const img = e.target;
      img.src = img.dataset.src;
      obs.unobserve(img);
    });
  }, { rootMargin: '400px 0px' });
  lazyImgs.forEach(i => io.observe(i));
}

// ── Featured videos: load and play only what's on screen ──
const lazyVideos = document.querySelectorAll('video[data-src]');
if (lazyVideos.length) {
  const vo = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      const v = e.target;
      if (e.isIntersecting) {
        if (!v.src) v.src = v.dataset.src;
        v.play().catch(() => {});
      } else {
        v.pause();
      }
    });
  }, { rootMargin: '300px 0px' });
  lazyVideos.forEach(v => vo.observe(v));
}

// ── GIF thumbnails → Vimeo on click ──
document.querySelectorAll('.gif-thumb').forEach(thumb => {
  thumb.addEventListener('click', () => {
    const id = thumb.dataset.vimeo;
    const video = thumb.querySelector('video');
    if (video) video.pause();
    const iframe = document.createElement('iframe');
    iframe.src = `https://player.vimeo.com/video/${id}?autoplay=1`;
    iframe.allowFullscreen = true;
    iframe.allow = 'autoplay';
    iframe.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:none;';
    thumb.replaceWith(iframe);
  });
});

// ── Load more (batched so mobile Safari doesn't run out of memory) ──
function initLoadMore(btnId, gridId, batch) {
  const btn = document.getElementById(btnId);
  const grid = document.getElementById(gridId);
  if (!btn || !grid) return;
  const items = Array.from(grid.children);
  items.forEach(el => el.classList.add('hidden'));
  let loaded = 0;
  btn.addEventListener('click', function () {
    grid.classList.remove('hidden');
    items.slice(loaded, loaded + batch).forEach(el => {
      el.classList.remove('hidden');
      el.querySelectorAll('iframe[data-src]').forEach(iframe => {
        iframe.src = iframe.dataset.src;
        iframe.removeAttribute('data-src');
      });
    });
    loaded += batch;
    if (loaded >= items.length) {
      this.parentElement.remove();
    } else {
      this.textContent = 'LOAD MORE';
      grid.after(this.parentElement);
    }
  });
}

initLoadMore('load-more-promos', 'promos-more', 10);
initLoadMore('load-more-commercials', 'commercials-more', 10);
