// Cinematic background: a drifting red / purple / blue nebula with light beams, drawn by a small WebGL shader.
(() => {
  const canvas = document.getElementById('scene');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mouse = (window.__mouse = { x: 0, y: 0 });
  let tx = 0, ty = 0;
  addEventListener('pointermove', (e) => { tx = e.clientX / innerWidth - 0.5; ty = 0.5 - e.clientY / innerHeight; }, { passive: true });

  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return; // the CSS gradient behind it stays as the fallback
  document.body.classList.add('gl');

  const vertex = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }';
  const fragment = `
    precision mediump float;
    uniform vec2 uRes; uniform float uTime; uniform vec2 uMouse;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p){
      vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
    }
    float fbm(vec2 p){
      float v = 0., a = .5;
      for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= .5; }
      return v;
    }
    void main(){
      vec2 p = (gl_FragCoord.xy - .5 * uRes) / uRes.y;
      p += uMouse * .05;
      float t = uTime * .035;
      vec2 q = vec2(fbm(p * 1.5 + t), fbm(p * 1.5 + vec2(5.2, 1.3) - t));
      vec2 r = vec2(fbm(p * 1.5 + 3. * q + vec2(1.7, 9.2) + t * 1.4), fbm(p * 1.5 + 3. * q + vec2(8.3, 2.8) - t));
      float f = fbm(p * 1.5 + 3. * r);

      vec3 red = vec3(1.0, .10, .19), purple = vec3(.30, .025, .065), blue = vec3(.12, .018, .03);
      vec3 col = mix(blue, purple, smoothstep(.2, .75, q.x));
      col = mix(col, red, smoothstep(.4, .95, r.y) * .95);
      float dens = smoothstep(.28, .98, f);
      vec3 c = col * dens * dens * 1.45 + col * .05;

      // Light beams falling from the upper left, bent by the same fog
      vec2 d = p - vec2(-.45, .8) - uMouse * .06;
      float ang = atan(d.y, d.x);
      float beams = pow(max(0., sin(ang * 13. + uTime * .12 + f * 3.)), 7.) * exp(-length(d) * 1.25);
      c += mix(purple, red, .35) * beams * .3;
      // A cold blue rim light rising from the bottom right
      c += blue * pow(smoothstep(1., -.2, length(p - vec2(.8, -.6))), 2.) * .22;

      c += vec3(.012, .006, .035);
      c *= smoothstep(1.35, .2, length(p * vec2(.85, 1.)));
      c += (hash(gl_FragCoord.xy + fract(uTime)) - .5) / 128.;
      gl_FragColor = vec4(c, 1.);
    }`;

  function shader(type, source) {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  }
  const program = gl.createProgram();
  const vs = shader(gl.VERTEX_SHADER, vertex), fs = shader(gl.FRAGMENT_SHADER, fragment);
  if (!vs || !fs) { document.body.classList.remove('gl'); return; }
  gl.attachShader(program, vs); gl.attachShader(program, fs); gl.linkProgram(program); gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const uRes = gl.getUniformLocation(program, 'uRes'), uTime = gl.getUniformLocation(program, 'uTime'), uMouse = gl.getUniformLocation(program, 'uMouse');

  // Half resolution keeps it smooth on school Chromebooks; the blur hides the difference.
  function resize() {
    const scale = 0.5;
    canvas.width = Math.max(2, Math.round(innerWidth * scale));
    canvas.height = Math.max(2, Math.round(innerHeight * scale));
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  addEventListener('resize', resize);
  resize();

  let last = 0;
  function frame(now) {
    // Slow down while reading the document so the page stays cool and quiet.
    const interval = document.body.dataset.view === 'doc' ? 120 : 33;
    if (now - last >= interval) {
      last = now;
      mouse.x += (tx - mouse.x) * 0.06; mouse.y += (ty - mouse.y) * 0.06;
      document.documentElement.style.setProperty('--mx', mouse.x.toFixed(3));
      document.documentElement.style.setProperty('--my', mouse.y.toFixed(3));
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, now / 1000);
      gl.uniform2f(uMouse, mouse.x, mouse.y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (!still && !document.hidden) requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !still) requestAnimationFrame(frame); });
  requestAnimationFrame(frame);
})();
