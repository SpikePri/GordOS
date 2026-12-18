(() => {
  const canvas = document.getElementById('sky');
  const ctx = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rand = (a, b) => a + Math.random() * (b - a);
  const ANGLE = Math.PI * 0.78; // down and to the left
  const dx = Math.cos(ANGLE), dy = Math.sin(ANGLE);
  let w, h, stars = [], embers = [], meteors = [], wait = 0.6, last = performance.now();

  function resize() {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    canvas.width = w * ratio; canvas.height = h * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    stars = Array.from({ length: Math.round((w * h) / 7000) }, () => ({
      x: rand(0, w), y: rand(0, h), r: rand(0.3, 1.2), a: rand(0.2, 0.8), p: rand(0, 6.3), s: rand(0.4, 1.4),
    }));
    embers = Array.from({ length: Math.round(w / 45) }, () => ({
      x: rand(0, w), y: rand(0, h), r: rand(1.5, 4.5), a: rand(0.08, 0.28), v: rand(6, 20), p: rand(0, 6.3),
      hue: [350, 280, 225][Math.floor(rand(0, 3))],
    }));
    if (still) draw(0, 0);
  }

  function spawn() {
    const depth = rand(0.35, 1); // far = slower, thinner, fainter
    meteors.push({
      x: rand(w * 0.2, w * 1.35), y: rand(-h * 0.15, h * 0.35),
      speed: 280 + 520 * depth, length: 70 + 190 * depth, width: 0.6 + 1.5 * depth,
      alpha: 0.35 + 0.65 * depth, hue: [350, 280, 225][Math.floor(rand(0, 3))], age: 0, life: rand(1, 1.9),
    });
  }

  function draw(t, dt) {
    ctx.clearRect(0, 0, w, h);
    const mouse = window.__mouse || { x: 0, y: 0 };
    for (const s of stars) {
      ctx.globalAlpha = s.a * (0.75 + 0.25 * Math.sin(t * s.s + s.p));
      ctx.fillStyle = '#dfe6ff';
      ctx.beginPath(); ctx.arc(s.x - mouse.x * s.r * 26, s.y + mouse.y * s.r * 26, s.r, 0, 6.3); ctx.fill();
    }
    // Embers: big, soft, slow points of light drifting upward in front of the stars
    ctx.globalCompositeOperation = 'lighter';
    for (const e of embers) {
      e.y -= e.v * dt; e.x += Math.sin(t * 0.4 + e.p) * 8 * dt;
      if (e.y < -10) { e.y = h + 10; e.x = rand(0, w); }
      const px = e.x - mouse.x * e.r * 14, py = e.y + mouse.y * e.r * 14;
      const g = ctx.createRadialGradient(px, py, 0, px, py, e.r * 3);
      g.addColorStop(0, `hsla(${e.hue},100%,70%,${e.a})`);
      g.addColorStop(1, `hsla(${e.hue},100%,60%,0)`);
      ctx.globalAlpha = 1; ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(px, py, e.r * 3, 0, 6.3); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.lineCap = 'round';
    for (const m of meteors) {
      m.age += dt; m.x += dx * m.speed * dt; m.y += dy * m.speed * dt;
      const fade = Math.max(0, Math.sin(Math.PI * Math.min(m.age / m.life, 1)));
      const tx = m.x - dx * m.length, ty = m.y - dy * m.length;
      const g = ctx.createLinearGradient(m.x, m.y, tx, ty);
      g.addColorStop(0, '#fff');
      g.addColorStop(0.2, `hsla(${m.hue},100%,68%,.8)`);
      g.addColorStop(1, `hsla(${m.hue},100%,55%,0)`);
      ctx.globalAlpha = fade * m.alpha;
      ctx.strokeStyle = g; ctx.lineWidth = m.width;
      ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(tx, ty); ctx.stroke();
    }
    meteors = meteors.filter((m) => m.age < m.life);
    ctx.globalAlpha = 1;
  }

  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if ((wait -= dt) <= 0) { spawn(); wait = rand(0.5, 1.8); }
    draw(now / 1000, dt);
    requestAnimationFrame(frame);
  }

  addEventListener('resize', resize);
  resize();
  if (!still) requestAnimationFrame(frame);
})();
