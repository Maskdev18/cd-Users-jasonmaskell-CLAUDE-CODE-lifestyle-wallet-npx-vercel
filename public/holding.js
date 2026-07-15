// ─── GDPR Cookie consent ──────────────────────────────────────────────────
(function () {
  const KEY = 'lm_cookie_consent';
  try {
    if (localStorage.getItem(KEY)) return;
  } catch (e) {}

  const banner = document.getElementById('cookie-banner');
  if (!banner) return;
  banner.removeAttribute('hidden');

  function dismiss(value) {
    banner.setAttribute('hidden', '');
    try { localStorage.setItem(KEY, value); } catch (e) {}
  }

  document.getElementById('cookie-accept').addEventListener('click', function () { dismiss('accepted'); });
  document.getElementById('cookie-reject').addEventListener('click', function () { dismiss('rejected'); });
})();

// ─── Nav scroll effect ────────────────────────────────────────────────────
const nav = document.getElementById('nav');
if (nav) {
  window.addEventListener('scroll', () => {
    nav.classList.toggle('scrolled', window.scrollY > 40);
  }, { passive: true });
}

// ─── Scroll-triggered fade-up animations ──────────────────────────────────
const observer = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      observer.unobserve(entry.target);
    }
  });
}, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });

document.querySelectorAll('.fade-up').forEach((el) => observer.observe(el));

// ─── Smooth anchor scroll ──────────────────────────────────────────────────
document.querySelectorAll('a[href^="#"]').forEach((link) => {
  link.addEventListener('click', (e) => {
    const target = document.querySelector(link.getAttribute('href'));
    if (target) {
      e.preventDefault();
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
});
