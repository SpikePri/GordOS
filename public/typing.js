// Typing effects: sparks and hue shifts on every keystroke, a typewriter tagline, ink ripples, and the code cells.
(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;
  const ruler = document.createElement('canvas').getContext('2d');
  // Only reds, purples and blues, in an order that glides between them.
  const PALETTE = [350, 330, 300, 275, 255, 235, 220, 245, 270, 310];
  let step = 0, hue = PALETTE[0];

  const bump = () => { step++; hue = PALETTE[step % PALETTE.length]; root.style.setProperty('--h', hue); return step; };

  function caretPoint(input) {
    const cs = getComputedStyle(input);
    ruler.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const width = ruler.measureText(input.value).width;
    const left = parseFloat(cs.paddingLeft) + width - input.scrollLeft;
    return { x: Math.min(left, input.clientWidth - 10), y: input.clientHeight / 2 };
  }

  function sparks(field, x, y, base) {
    for (let i = 0; i < 7; i++) {
      const s = document.createElement('i');
      const angle = Math.random() * Math.PI * 2, dist = 18 + Math.random() * 30;
      s.className = 'spark';
      s.style.cssText = `left:${x}px;top:${y}px;--sh:${PALETTE[(base + i * 2) % PALETTE.length]};--dx:${Math.cos(angle) * dist}px;--dy:${Math.sin(angle) * dist - 14}px`;
      s.addEventListener('animationend', () => s.remove());
      field.append(s);
    }
  }

  document.addEventListener('input', (e) => {
    const input = e.target;
    const h = bump();
    const field = input.closest('.field');
    if (!field || calm) return;
    const { x, y } = caretPoint(input);
    sparks(field, x, y, h);
    field.classList.remove('pulse');
    void field.offsetWidth;
    field.classList.add('pulse');
  });

  // Six cells that mirror the code input.
  const code = document.getElementById('code');
  const cells = [...document.querySelectorAll('.cells i')];
  function drawCells(typed) {
    const value = code.value.replace(/\D/g, '');
    if (value !== code.value) code.value = value;
    const focused = document.activeElement === code;
    cells.forEach((cell, i) => {
      const had = cell.textContent;
      cell.textContent = value[i] || '';
      cell.classList.toggle('on', Boolean(value[i]));
      cell.classList.toggle('cur', focused && i === Math.min(value.length, 5));
      if (value[i]) cell.style.setProperty('--c', PALETTE[(i * 2) % PALETTE.length]);
      if (typed && value[i] && value[i] !== had) {
        cell.classList.remove('pop');
        void cell.offsetWidth;
        cell.classList.add('pop');
      }
    });
  }
  code.addEventListener('input', () => drawCells(true));
  code.addEventListener('focus', () => drawCells(false));
  code.addEventListener('blur', () => drawCells(false));
  new MutationObserver(() => drawCells(false)).observe(code, { attributes: true });
  code.form.addEventListener('reset', () => drawCells(false));
  window.redrawCode = () => drawCells(false);

  // Ink ripple on buttons.
  document.addEventListener('pointerdown', (e) => {
    const btn = e.target.closest('.btn');
    if (!btn || calm) return;
    const box = btn.getBoundingClientRect();
    const ink = document.createElement('i');
    ink.className = 'ink';
    ink.style.left = `${e.clientX - box.left}px`;
    ink.style.top = `${e.clientY - box.top}px`;
    ink.addEventListener('animationend', () => ink.remove());
    btn.append(ink);
  });

  // Typewriter tagline.
  const tag = document.getElementById('loginHint');
  const line = tag.dataset.type;
  if (calm) tag.textContent = line;
  else {
    let n = 0;
    const timer = setInterval(() => {
      tag.textContent = line.slice(0, ++n);
      if (n >= line.length) clearInterval(timer);
    }, 28);
  }
})();
