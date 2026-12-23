'use strict';
const compareMode = new URLSearchParams(location.search).has('compare');
document.documentElement.dataset.compare = String(compareMode);
const hero = document.querySelector('.hero');
const scene = document.querySelector('.scene');
const fixedHeader = document.querySelector('.fixed-header');
const fixedHeaderInner = document.querySelector('.fixed-header-inner');
function fitScene() {
  const scale = hero.clientWidth / 1504;
  scene.style.setProperty('--scene-scale', scale);
  fixedHeaderInner.style.setProperty('--scene-scale', scale);
}
fitScene();
new ResizeObserver(fitScene).observe(hero);

const menuButton = document.querySelector('.menu-button');
const menu = document.querySelector('.menu');
function closeMenu() {
  menu.hidden = true;
  menuButton.setAttribute('aria-expanded', 'false');
  menuButton.setAttribute('aria-label', 'Открыть меню');
}
menuButton.addEventListener('click', () => {
  const open = menu.hidden;
  menu.hidden = !open;
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
});
document.addEventListener('click', event => {
  if ((!menu.contains(event.target) && !menuButton.contains(event.target)) || event.target.closest('.menu a')) closeMenu();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !menu.hidden) { closeMenu(); menuButton.focus(); }
});

const form = document.querySelector('.search');
const departure = form.elements.departure;
const returning = form.elements.return;
const now = new Date();
const today = [now.getFullYear(), String(now.getMonth()+1).padStart(2,'0'), String(now.getDate()).padStart(2,'0')].join('-');
departure.min = returning.min = today;
form.querySelectorAll('input[type=date]').forEach(input => {
  input.addEventListener('change', () => {
    input.parentElement.classList.toggle('has-value', Boolean(input.value));
    returning.min = departure.value || today;
    returning.setCustomValidity(returning.value && departure.value && returning.value < departure.value ? 'Дата возвращения должна быть не раньше отправления.' : '');
  });
});
form.addEventListener('submit', event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  data.travelClass = 'economy';
  // Точка интеграции с API поиска: document.addEventListener('travel:search', ...).
  document.dispatchEvent(new CustomEvent('travel:search', {detail:data}));
});

// Режим визуальной проверки: ?compare=1 фиксирует кадр на 3.5 с для сравнения.
const video = document.querySelector('video');
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
function updatePlayback() {
  const paused = compareMode || motionPreference.matches;
  video.autoplay = !paused;
  if (paused) { video.pause(); } else { video.play().catch(() => {}); }
}
updatePlayback();
video.addEventListener('loadeddata', updatePlayback, {once:true});
motionPreference.addEventListener('change', updatePlayback);

if (compareMode) {
  video.addEventListener("loadedmetadata", () => { video.currentTime = 3.5; }, {once:true});
}

// Видео постепенно размывается, пока следующий экран закрывает первый.
const intro = document.querySelector('.intro');
const headline = document.querySelector('.headline');
let blurFrame = null;
function updateHeroBlur() {
  fixedHeader.classList.toggle('is-light', intro.getBoundingClientRect().top <= 40 * hero.clientWidth / 1504);
  fixedHeader.classList.toggle('is-scrolled', window.scrollY > 0);
  const distance = Math.max(1, Math.min(hero.offsetHeight, window.innerHeight));
  const progress = Math.max(0, Math.min(1, (window.innerHeight - intro.getBoundingClientRect().top) / distance));
  video.style.filter = `blur(${progress * 12}px)`;
  headline.style.filter = `blur(${progress * 12}px)`;
  form.style.filter = `blur(${progress * 12}px)`;
  blurFrame = null;
}
function scheduleHeroBlur() {
  if (blurFrame === null) blurFrame = requestAnimationFrame(updateHeroBlur);
}
window.addEventListener('scroll', scheduleHeroBlur, { passive: true });
window.addEventListener('resize', scheduleHeroBlur);
updateHeroBlur();

const destinationStack = document.querySelector('.destination-stack');
let previousDestinationScroll = window.scrollY;
function updateDestinationCards() {
  const scrollingUp = window.scrollY < previousDestinationScroll;
  const top = destinationStack.getBoundingClientRect().top;
  if (motionPreference.matches) destinationStack.classList.add('is-open');
  else if (scrollingUp && top > window.innerHeight * 0.65) destinationStack.classList.remove('is-open');
  else if (!scrollingUp && top < window.innerHeight * 0.72) destinationStack.classList.add('is-open');
  previousDestinationScroll = window.scrollY;
}
window.addEventListener('scroll', updateDestinationCards, { passive: true });
window.addEventListener('resize', updateDestinationCards);
motionPreference.addEventListener('change', updateDestinationCards);
updateDestinationCards();

function fitDestinationStack() {
  destinationStack.style.setProperty('--cards-scale', Math.min(1, Math.max(0, (window.innerWidth - 48) / 1325)));
}
window.addEventListener('resize', fitDestinationStack);
fitDestinationStack();

const destinationCards = Array.from(destinationStack.querySelectorAll('.destination-card'));
let activeDestination = 2;
function positionDestinationCards() {
  destinationCards.forEach((card, index) => {
    const slot = ((index - activeDestination + 7) % 5) - 2;
    card.dataset.slot = String(slot);
  });
}
function changeDestination(direction) {
  if (!document.querySelector('.destinations').classList.contains('catalog-ready')) return;
  activeDestination = (activeDestination + direction + destinationCards.length) % destinationCards.length;
  positionDestinationCards();
}
document.querySelector('.catalog-prev').addEventListener('click', () => changeDestination(-1));
document.querySelector('.catalog-next').addEventListener('click', () => changeDestination(1));
let destinationTouchStart = null;
destinationStack.addEventListener('touchstart', event => { destinationTouchStart = event.changedTouches[0].clientX; }, { passive: true });
destinationStack.addEventListener('touchend', event => {
  if (destinationTouchStart === null) return;
  const delta = event.changedTouches[0].clientX - destinationTouchStart;
  if (Math.abs(delta) > 40) changeDestination(delta < 0 ? 1 : -1);
  destinationTouchStart = null;
}, { passive: true });
positionDestinationCards();

const destinationsSection = document.querySelector('.destinations');
let catalogReadyTimer = null;
function syncCatalogAvailability() {
  const rect = destinationsSection.getBoundingClientRect();
  const available = destinationStack.classList.contains('is-open') && rect.top < window.innerHeight && rect.bottom > 0;
  if (!available) {
    clearTimeout(catalogReadyTimer);
    catalogReadyTimer = null;
    destinationsSection.classList.remove('catalog-ready');
  } else if (!destinationsSection.classList.contains('catalog-ready') && catalogReadyTimer === null) {
    catalogReadyTimer = setTimeout(() => {
      catalogReadyTimer = null;
      if (destinationStack.classList.contains('is-open')) destinationsSection.classList.add('catalog-ready');
    }, motionPreference.matches ? 0 : 750);
  }
}
window.addEventListener('scroll', syncCatalogAvailability, { passive: true });
window.addEventListener('resize', syncCatalogAvailability);
syncCatalogAvailability();

// Каталог переключается по постоянному интервалу после раскрытия.
setInterval(() => {
  if (motionPreference.matches || !destinationsSection.classList.contains('catalog-ready')) return;
  changeDestination(1);
}, 5000);

// Каждая строка поднимается в своё положение вслед за прокруткой.
const revealLines = document.querySelectorAll('.reveal-line');
revealLines.forEach(line => {
  const inner = document.createElement('span');
  inner.className = 'reveal-line-inner';
  while (line.firstChild) inner.appendChild(line.firstChild);
  line.appendChild(inner);
});
let revealFrame = null;
function updateRevealLines() {
  revealLines.forEach(line => {
    const inner = line.firstElementChild;
    if (motionPreference.matches) {
      inner.style.transform = '';
      inner.style.filter = '';
      line.style.maskImage = '';
      line.style.webkitMaskImage = '';
      return;
    }
    const top = line.getBoundingClientRect().top;
    const revealDistance = line.closest('.trip-planning') ? .18 : .3;
    const progress = Math.max(0, Math.min(1, (window.innerHeight * .95 - top) / (window.innerHeight * revealDistance)));
    inner.style.transform = `translateY(${(1 - progress) * 100}%)`;
    const edgeOpacity = Math.max(0, (progress - 0.85) / 0.15);
    const mask = `linear-gradient(to bottom, #000 calc(100% - 24px), rgba(0, 0, 0, ${edgeOpacity}) 100%)`;
    line.style.maskImage = mask;
    line.style.webkitMaskImage = mask;
  });
  revealFrame = null;
}
function scheduleRevealLines() {
  if (revealFrame === null) revealFrame = requestAnimationFrame(updateRevealLines);
}
window.addEventListener('scroll', scheduleRevealLines, { passive: true });
window.addEventListener('resize', scheduleRevealLines);
motionPreference.addEventListener('change', updateRevealLines);
updateRevealLines();

// Бегунки реагируют на приближение и нажатие на свою орбиту.
const orbitSection = document.querySelector('.intro');
const orbitSvg = document.querySelector('.intro-orbits');
const orbitRunners = Array.from(orbitSvg.querySelectorAll('.orbit-streak'));
const orbitStarts = [205, -15, 180, -5, 200, 0, 25, 20];
let orbitPointer = null;
let orbitPointerFrame = null;
function runnerAnimation(runner) {
  return runner.getAnimations().find(animation => animation.animationName && animation.animationName.startsWith('orbit-'));
}
function runnerHead(runner, index) {
  const animation = runnerAnimation(runner);
  if (!animation) return null;
  const progress = animation.effect.getComputedTiming().progress;
  if (progress === null) return null;
  const reverse = runner.classList.contains('orbit-streak--outer-yellow') || runner.classList.contains('orbit-streak--extra-yellow');
  const radius = Number(runner.getAttribute('r'));
  const headOffset = reverse ? 0 : (100 / radius * 180 / Math.PI);
  const angle = (orbitStarts[index] + (reverse ? -360 : 360) * progress + headOffset) * Math.PI / 180;
  const point = orbitSvg.createSVGPoint();
  point.x = Number(runner.getAttribute('cx')) + radius * Math.cos(angle);
  point.y = Number(runner.getAttribute('cy')) + radius * Math.sin(angle);
  return point.matrixTransform(orbitSvg.getScreenCTM());
}
function updateOrbitPointer() {
  orbitRunners.forEach((runner, index) => {
    const animation = runnerAnimation(runner);
    if (!animation) return;
    const head = orbitPointer && runnerHead(runner, index);
    const near = head && Math.hypot(head.x - orbitPointer.x, head.y - orbitPointer.y) < 110;
    if (animation.playbackRate !== (near ? 1.8 : 1)) animation.updatePlaybackRate(near ? 1.8 : 1);
    runner.classList.toggle('orbit-streak--near', Boolean(near));
  });
  orbitPointerFrame = orbitPointer ? requestAnimationFrame(updateOrbitPointer) : null;
}
orbitSection.addEventListener('pointermove', event => {
  if (event.pointerType === 'touch' || motionPreference.matches) return;
  orbitPointer = { x: event.clientX, y: event.clientY };
  if (orbitPointerFrame === null) updateOrbitPointer();
});
orbitSection.addEventListener('pointerleave', () => {
  orbitPointer = null;
  if (orbitPointerFrame !== null) cancelAnimationFrame(orbitPointerFrame);
  orbitPointerFrame = null;
  updateOrbitPointer();
});
orbitSection.addEventListener('click', event => {
  if (event.target.closest('a, button') || motionPreference.matches) return;
  const matrix = orbitSvg.getScreenCTM();
  if (!matrix) return;
  const point = orbitSvg.createSVGPoint();
  point.x = event.clientX; point.y = event.clientY;
  const local = point.matrixTransform(matrix.inverse());
  const radius = Math.hypot(local.x - 719.5, local.y - 463.5);
  const candidates = orbitRunners.map((runner, index) => ({ runner, index, distance: Math.abs(Number(runner.getAttribute('r')) - radius), head: runnerHead(runner, index) }));
  const nearestRingDistance = Math.min(...candidates.map(candidate => candidate.distance));
  if (nearestRingDistance > 35) return;
  const candidate = candidates.filter(item => item.distance <= nearestRingDistance + 1 && item.head).sort((a, b) => Math.hypot(a.head.x - event.clientX, a.head.y - event.clientY) - Math.hypot(b.head.x - event.clientX, b.head.y - event.clientY))[0];
  if (!candidate) return;
  const animation = runnerAnimation(candidate.runner);
  const reverse = candidate.runner.classList.contains('orbit-streak--outer-yellow') || candidate.runner.classList.contains('orbit-streak--extra-yellow');
  const angle = Math.atan2(local.y - 463.5, local.x - 719.5) * 180 / Math.PI;
  const offset = reverse ? 0 : 100 / Number(candidate.runner.getAttribute('r')) * 180 / Math.PI;
  const degrees = reverse ? orbitStarts[candidate.index] - angle : angle - orbitStarts[candidate.index] - offset;
  const progress = ((degrees % 360) + 360) % 360 / 360;
  animation.currentTime = progress * animation.effect.getTiming().duration;
});

const tripPlanning = document.querySelector('.trip-planning');
const tripIcons = tripPlanning.querySelectorAll('.trip-icon');
function updateTripIcons() {
  const top = tripPlanning.querySelector('.trip-planning-content').getBoundingClientRect().top;
  const progress = motionPreference.matches ? 1 : Math.max(0, Math.min(1, (window.innerHeight * .95 - top) / (window.innerHeight * .4)));
  tripIcons.forEach(icon => {
    const base = icon.classList.contains('trip-icon--red') ? -35 : 0;
    icon.style.transform = `translateY(${base + (1 - progress) * 220}px)`;
    icon.style.opacity = String(progress);
  });
}
window.addEventListener('scroll', updateTripIcons, { passive: true });
window.addEventListener('resize', updateTripIcons);
motionPreference.addEventListener('change', updateTripIcons);
updateTripIcons();

document.querySelectorAll('.video-review').forEach(card => {
  const clip = card.querySelector('video');
  function activate() { card.classList.add('is-active'); clip.play().catch(() => {}); }
  function deactivate() { card.classList.remove('is-active'); clip.pause(); }
  card.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch') activate(); });
  card.addEventListener('pointerleave', event => { if (event.pointerType !== 'touch' && !card.contains(document.activeElement)) deactivate(); });
  card.addEventListener('focusin', activate);
  card.addEventListener('focusout', event => { if (!card.contains(event.relatedTarget) && !card.matches(':hover')) deactivate(); });
  card.addEventListener('click', event => { if (event.pointerType === 'touch' && !event.target.closest('a')) card.classList.contains('is-active') ? deactivate() : activate(); });
});

const travelStats = document.querySelector('.travel-stats');
if (!motionPreference.matches && 'IntersectionObserver' in window) {
  let statsFrame = null;
  const values = travelStats.querySelectorAll('.stat-value');
  const statsObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) {
        if (entry.boundingClientRect.top > 0) {
          if (statsFrame !== null) cancelAnimationFrame(statsFrame);
          statsFrame = null;
          travelStats.dataset.animated = 'false';
        }
        return;
      }
      if (travelStats.dataset.animated === 'true') return;
      travelStats.dataset.animated = 'true';
      const start = performance.now();
      function animateStats(now) {
        const progress = Math.min(1, (now - start) / 650);
        const eased = 1 - Math.pow(1 - progress, 3);
        values.forEach(element => {
          const target = Number(element.dataset.target);
          const number = 1 + (target - 1) * eased;
          element.textContent = (target % 1 ? number.toFixed(1).replace('.', ',') : Math.round(number).toLocaleString('ru-RU')) + element.dataset.suffix;
        });
        statsFrame = progress < 1 ? requestAnimationFrame(animateStats) : null;
      }
      statsFrame = requestAnimationFrame(animateStats);
    });
  }, { threshold: .35 });
  statsObserver.observe(travelStats);
}

const travelerReviews = document.querySelector('.traveler-reviews');
if (motionPreference.matches || !('IntersectionObserver' in window)) travelerReviews.classList.add('stars-visible');
else {
  const starObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) travelerReviews.classList.add('stars-visible');
      else if (entry.boundingClientRect.top > 0) travelerReviews.classList.remove('stars-visible');
    });
  }, { threshold: .5, rootMargin: '0px 0px -15% 0px' });
  starObserver.observe(travelerReviews.querySelector('.traveler-reviews-heading'));
}

document.querySelectorAll('.faq-item').forEach(item => {
  const summary = item.querySelector('summary');
  let animation = null;
  summary.addEventListener('click', event => {
    event.preventDefault();
    const closing = item.open;
    if (animation) animation.cancel();
    const startHeight = item.offsetHeight;
    if (!closing) item.open = true;
    const endHeight = closing ? startHeight - item.querySelector('p').offsetHeight - 9 : item.offsetHeight;
    if (motionPreference.matches) { item.open = !closing; return; }
    animation = item.animate([{ height: `${startHeight}px` }, { height: `${endHeight}px` }], { duration: 300, easing: 'ease-in-out' });
    animation.onfinish = () => { if (closing) item.open = false; animation = null; };
    animation.oncancel = () => { animation = null; };
  });
});
function updateMobileHeroStickyOffset() {
  hero.style.setProperty('--hero-stick-top', `${Math.min(0, window.innerHeight - hero.offsetHeight)}px`);
}
window.addEventListener('resize', updateMobileHeroStickyOffset);
new ResizeObserver(updateMobileHeroStickyOffset).observe(hero);
updateMobileHeroStickyOffset();
