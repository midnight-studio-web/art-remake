import './styles/pages.css';
import { initI18n, t, onLangChange } from './i18n/i18n.js';

// ---------- язык (RU / UA / EN) ----------
initI18n();

// ---------- плавное появление блоков при прокрутке ----------
const items = document.querySelectorAll('.reveal');
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }),
    { threshold: 0.12 }
  );
  items.forEach((n) => io.observe(n));
} else {
  items.forEach((n) => n.classList.add('in'));
}

// ---------- форма «Контакты» ----------
// Куда отправлять письма: впишите адрес формы (Formspree / Web3Forms / Getform …) в файл .env
//   VITE_FORM_ENDPOINT=https://formspree.io/f/xxxxxxx
// Если адрес не задан — откроется почтовая программа с готовым письмом (mailto).
const ENDPOINT = import.meta.env.VITE_FORM_ENDPOINT;
const TO = 'art@artremake.io';

const form = document.getElementById('contactForm');
const status = document.getElementById('formStatus');

function say(key, ok = true) {
  status.dataset.key = key;
  status.textContent = t(`contacts.status.${key}`, { mail: TO });
  status.dataset.ok = ok ? '1' : '0';
}
// при смене языка обновляем уже показанное сообщение
onLangChange(() => { if (status && status.dataset.key) say(status.dataset.key, status.dataset.ok === '1'); });

form?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(form).entries());
  if (data._gotcha) return; // бот
  if (!data.name?.trim() || !data.message?.trim() || !/^\S+@\S+\.\S+$/.test(data.email || '')) {
    say('invalid', false);
    return;
  }
  // тема письма — на выбранном языке сайта
  const topicText = form.topic.selectedOptions[0]?.textContent || '';

  if (!ENDPOINT) {
    const subject = encodeURIComponent(`[ART REMAKE] ${topicText}`);
    const body = encodeURIComponent(`${data.message}\n\n— ${data.name} (${data.email})`);
    window.location.href = `mailto:${TO}?subject=${subject}&body=${body}`;
    say('mailto');
    return;
  }

  const btn = form.querySelector('button[type="submit"]');
  btn.disabled = true;
  say('sending');
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ name: data.name, email: data.email, topic: topicText, message: data.message }),
    });
    if (!res.ok) throw new Error(String(res.status));
    form.reset();
    say('ok');
  } catch (err) {
    say('fail', false);
  } finally {
    btn.disabled = false;
  }
});
