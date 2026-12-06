const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function preparePreview(event) {
  if (reducedMotion.matches) return;
  const card = event.target.closest('.has-sailing-preview');
  const preview = card?.querySelector('.sailing-preview');
  if (!preview || preview.hasAttribute('src')) return;

  preview.addEventListener('load', () => preview.classList.add('is-ready'), { once: true });
  preview.src = preview.dataset.src;
}

document.addEventListener('pointerover', preparePreview);
document.addEventListener('focusin', preparePreview);
