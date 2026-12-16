/* Hero scene: orders flow from store / gateway / courier into the vault. ~1 in 9 leaks out (red). */
(function () {
  var host = document.getElementById('stage');
  if (!host || !window.THREE) { if (host) host.classList.add('nogl'); return; }
  var T = THREE, reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var renderer;
  try { renderer = new T.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { host.classList.add('nogl'); return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  host.insertBefore(renderer.domElement, host.firstChild);
  renderer.domElement.setAttribute('aria-hidden', 'true');
  var scene = new T.Scene(), camera = new T.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 1.4, 13);
  scene.add(new T.AmbientLight(0xb8c4e8, 0.7));
  var key = new T.PointLight(0xffd27a, 2.2, 40); key.position.set(2, 4, 6); scene.add(key);
  var rim = new T.PointLight(0xff6b5e, 1.2, 30); rim.position.set(6, -4, 2); scene.add(rim);

  // vault
  var vault = new T.Group(); vault.scale.setScalar(1.3); scene.add(vault);
  var box = new T.BoxGeometry(2.6, 2.6, 2.6);
  vault.add(new T.LineSegments(new T.EdgesGeometry(box), new T.LineBasicMaterial({ color: 0xffd27a })));
  vault.add(new T.Mesh(box, new T.MeshStandardMaterial({ color: 0x1a2a55, transparent: true, opacity: 0.28, roughness: 0.2, metalness: 0.6 })));
  var core = new T.Mesh(new T.IcosahedronGeometry(0.7, 1), new T.MeshStandardMaterial({ color: 0xf6b93b, emissive: 0xd18a10, emissiveIntensity: 1.6, roughness: 0.3, flatShading: true }));
  vault.add(core);
  var ring = new T.Mesh(new T.TorusGeometry(2.1, 0.02, 8, 96), new T.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.5 }));
  ring.rotation.x = Math.PI / 2.3; vault.add(ring);

  // sources
  var SRC = [new T.Vector3(-7, 2.6, -1), new T.Vector3(-7.4, 0, 0.5), new T.Vector3(-7, -2.6, -0.5)];
  SRC.forEach(function (p) {
    var d = new T.Mesh(new T.CylinderGeometry(0.55, 0.55, 0.12, 28), new T.MeshStandardMaterial({ color: 0x2a3d78, emissive: 0x14214a, roughness: 0.4 }));
    d.position.copy(p); d.rotation.z = Math.PI / 2; scene.add(d);
  });

  // orders
  var N = 210, mesh = new T.InstancedMesh(new T.BoxGeometry(0.2, 0.2, 0.2), new T.MeshStandardMaterial({ roughness: 0.35, metalness: 0.2, emissive: 0x0b1430 }), N);
  scene.add(mesh);
  var items = [], c = new T.Color(), tgt = new T.Vector3(0, 0, 0), dummy = new T.Object3D(), P = new T.Vector3(), Q = new T.Vector3();
  for (var i = 0; i < N; i++) {
    var leak = i % 9 === 0;
    items.push({ s: i % 3, off: Math.random(), speed: 0.07 + Math.random() * 0.05, leak: leak, jy: (Math.random() - 0.5) * 0.8, jz: (Math.random() - 0.5) * 1.2, spin: Math.random() * 3 });
    mesh.setColorAt(i, c.set(leak ? 0xff6b5e : 0x3ddc97));
  }
  mesh.instanceColor.needsUpdate = true;
  function bez(a, b, t, out) { // quadratic curve from a to b bulging upward
    var k = 1 - t; out.set(k * k * a.x + 2 * k * t * (a.x * 0.4 + b.x * 0.6) + t * t * b.x, k * k * a.y + 2 * k * t * (a.y * 0.5 + 1.2) + t * t * b.y, k * k * a.z + t * t * b.z + 2 * k * t * 0.5);
    return out;
  }
  function frame(time) {
    for (var i = 0; i < N; i++) {
      var it = items[i], t = (time * it.speed + it.off) % 1, s = 1, sp = it.s;
      bez(SRC[sp], tgt, Math.min(t, it.leak ? 0.58 : 1), P);
      P.y += it.jy * (1 - t); P.z += it.jz * (1 - t);
      if (it.leak && t > 0.58) { var u = (t - 0.58) / 0.42; P.x += u * 3.2; P.y -= u * u * 7; P.z += u * 2.5; s = 1 - u * 0.7; }
      else if (!it.leak && t > 0.86) s = Math.max(0.01, (1 - t) / 0.14);
      dummy.position.copy(P); dummy.scale.setScalar(it.leak ? s * 1.6 : s); dummy.rotation.set(time * it.spin, time * it.spin * 0.7, 0); dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    vault.rotation.y = time * 0.25; vault.rotation.x = Math.sin(time * 0.3) * 0.12; core.rotation.y = -time * 0.8; ring.rotation.z = time * 0.4;
  }
  function LX() { return host.clientWidth < 760 ? -1.2 : 2.8; }
  var mx = 0, my = 0;
  addEventListener('pointermove', function (e) { mx = (e.clientX / innerWidth - 0.5); my = (e.clientY / innerHeight - 0.5); }, { passive: true });
  function size() {
    var w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < 520 ? 52 : 38; camera.updateProjectionMatrix();
    camera.position.z = w < 520 ? 12.5 : 15.5;
  }
  size(); addEventListener('resize', size);
  var clock = new T.Clock(), visible = true, raf;
  function loop() {
    raf = requestAnimationFrame(loop); if (!visible) return;
    frame(clock.getElapsedTime());
    camera.position.x += (mx * 1.6 - camera.position.x) * 0.04; camera.position.y += (1.4 - my * 1.2 - camera.position.y) * 0.04; camera.lookAt(LX(), 0, 0);
    renderer.render(scene, camera);
  }
  if (reduce) { frame(7.3); camera.lookAt(LX(), 0, 0); renderer.render(scene, camera); addEventListener('resize', function () { renderer.render(scene, camera); }); host.classList.add('still'); }
  else { if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; }).observe(host); loop(); }
  host.classList.add('ready');
})();
