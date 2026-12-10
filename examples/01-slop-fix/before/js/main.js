// Fernhill Coffee - main.js

// Navbar background on scroll
const navbar = document.getElementById('navbar');
window.addEventListener('scroll', () => {
  if (window.scrollY > 50) {
    navbar.classList.add('scrolled');
  } else {
    navbar.classList.remove('scrolled');
  }
});

// Fade-up animation on scroll
const observer = new IntersectionObserver((entries) => {
  entries.forEach((entry, i) => {
    if (entry.isIntersecting) {
      setTimeout(() => {
        entry.target.classList.add('visible');
      }, i * 100);
    }
  });
}, { threshold: 0.1 });

document.querySelectorAll('.fade-up').forEach((el) => observer.observe(el));

// Newsletter form
const form = document.getElementById('newsletter');
if (form) {
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    alert('Thanks for subscribing! ☕✨');
    form.reset();
  });
}
