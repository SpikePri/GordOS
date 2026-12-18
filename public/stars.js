(() => {
  const canvas = document.getElementById('sky');
  const ctx = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rand = (a, b) => a + Math.random() * (b - a);
  const ANGLE = Math.PI * 0.78; // down and to the left
  const dx = Math.cos(ANGLE), dy = Math.sin(ANGLE);
  let w, h, stars = [], meteors = [], wait = 0.6, last = performance.now();

  function resize() {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    canvas.width = w * ratio; canvas.height = h * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    stars = Array.from({ length: Math.round((w * h) / 7000) }, () => ({
      x: rand(0, w), y: rand(0, h), r: rand(0.3, 1.2), a: rand(0.2, 0.8), p: rand(0, 6.3), s: rand(0.4, 1.4),
    }));
    if (still) draw(0, 0);
  }

  function spawn() {
    const depth = rand(0.35, 1); // far = slower, thinner, fainter
    meteors.push({
      x: rand(w * 0.2, w * 1.35), y: rand(-h * 0.15, h * 0.35),
      speed: 280 + 520 * depth, length: 70 + 190 * depth, width: 0.6 + 1.5 * depth,
      alpha: 0.35 + 0.65 * depth, hue: Math.floor(rand(0, 360)), age: 0, life: rand(1, 1.9),
    });
  }

  function draw(t, dt) {
    ctx.clearRect(0, 0, w, h);
    for (const s of stars) {
      ctx.globalAlpha = s.a * (0.75 + 0.25 * Math.sin(t * s.s + s.p));
      ctx.fillStyle = '#dfe6ff';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.3); ctx.fill();
    }
    ctx.lineCap = 'round';
    for (const m of meteors) {
      m.age += dt; m.x += dx * m.speed * dt; m.y += dy * m.speed * dt;
      const fade = Math.max(0, Math.sin(Math.PI * Math.min(m.age / m.life, 1)));
      const tx = m.x - dx * m.length, ty = m.y - dy * m.length;
      const g = ctx.createLinearGradient(m.x, m.y, tx, ty);
      g.addColorStop(0, '#fff');
      g.addColorStop(0.2, `hsla(${m.hue},100%,68%,.8)`);
      g.addColorStop(1, `hsla(${(m.hue + 60) % 360},100%,60%,0)`);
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
