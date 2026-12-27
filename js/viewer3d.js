let viewer3d = {
  renderer: null,
  scene: null,
  camera: null,
  meshGroup: null,
  animId: null,
  isDragging: false,
  prevX: 0,
  prevY: 0,
  initialized: false
};

function parseBrickDimensions(name) {
  const lower = String(name || '').toLowerCase();
  const isPlate = lower.includes('plaque') || lower.includes('plate') || lower.includes('tile');
  const isCone = lower.includes('cône') || lower.includes('cone');
  const match = lower.match(/(\d+)\s*[x×]\s*(\d+)/);
  const studsX = match ? Math.min(8, Math.max(1, parseInt(match[1], 10))) : 2;
  const studsZ = match ? Math.min(8, Math.max(1, parseInt(match[2], 10))) : 4;
  const height = isCone ? 1.8 : (isPlate ? 0.35 : 0.96);
  return { studsX, studsZ, height, isCone };
}

function init3DViewer() {
  const container = document.getElementById('viewer3dContainer');
  if (!container || typeof THREE === 'undefined') return;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, container.clientWidth / container.clientHeight, 0.1, 100);
  camera.position.set(4.5, 3.6, 5.5);
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  container.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const keyLight = new THREE.DirectionalLight(0xffffff, 0.95);
  keyLight.position.set(6, 10, 7);
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.45);
  rimLight.position.set(-6, -2, -5);
  scene.add(rimLight);

  const meshGroup = new THREE.Group();
  scene.add(meshGroup);

  const onStart = (x, y) => {
    viewer3d.isDragging = true;
    viewer3d.prevX = x;
    viewer3d.prevY = y;
  };
  const onMove = (x, y) => {
    if (!viewer3d.isDragging) return;
    const dx = x - viewer3d.prevX;
    const dy = y - viewer3d.prevY;
    meshGroup.rotation.y += dx * 0.012;
    meshGroup.rotation.x = Math.max(-1.2, Math.min(1.2, meshGroup.rotation.x + dy * 0.012));
    viewer3d.prevX = x;
    viewer3d.prevY = y;
  };
  const onEnd = () => { viewer3d.isDragging = false; };

  const dom = renderer.domElement;
  dom.addEventListener('mousedown', (e) => onStart(e.clientX, e.clientY));
  window.addEventListener('mousemove', (e) => onMove(e.clientX, e.clientY));
  window.addEventListener('mouseup', onEnd);
  dom.addEventListener('touchstart', (e) => {
    if (e.touches.length === 1) onStart(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: true });
  window.addEventListener('touchmove', (e) => {
    if (e.touches.length === 1) onMove(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: true });
  window.addEventListener('touchend', onEnd);

  window.addEventListener('resize', () => {
    const modal = document.getElementById('modal3D');
    if (!modal || modal.classList.contains('hidden')) return;
    const w = container.clientWidth || 300;
    const h = container.clientHeight || 300;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });

  viewer3d = { ...viewer3d, renderer, scene, camera, meshGroup, initialized: true };
}

function animate3D() {
  const modal = document.getElementById('modal3D');
  if (!modal || modal.classList.contains('hidden')) {
    viewer3d.animId = null;
    return;
  }
  if (!viewer3d.isDragging && viewer3d.meshGroup) {
    viewer3d.meshGroup.rotation.y += 0.008;
  }
  viewer3d.renderer.render(viewer3d.scene, viewer3d.camera);
  viewer3d.animId = requestAnimationFrame(animate3D);
}

window.open3DViewer = function(index) {
  const part = state.parts[index];
  if (!part) return;
  if (typeof THREE === 'undefined') {
    showToast("Three.js n'a pas pu être chargé.", 'error');
    return;
  }

  document.getElementById('viewer3dPartNum').textContent = `#${part.part_num}`;
  document.getElementById('viewer3dColor').textContent = part.color;
  document.getElementById('viewer3dTitle').textContent = part.name;
  openModal('modal3D');

  if (!viewer3d.initialized) init3DViewer();

  const container = document.getElementById('viewer3dContainer');
  const w = container.clientWidth || 400;
  const h = container.clientHeight || 320;
  viewer3d.camera.aspect = w / h;
  viewer3d.camera.updateProjectionMatrix();
  viewer3d.renderer.setSize(w, h);

  while (viewer3d.meshGroup.children.length > 0) {
    const child = viewer3d.meshGroup.children.pop();
    if (child.geometry) child.geometry.dispose();
    if (child.material) child.material.dispose();
  }

  const { studsX, studsZ, height, isCone } = parseBrickDimensions(part.name);
  const hex = getColorHex(part.color);
  const material = new THREE.MeshStandardMaterial({
    color: new THREE.Color(hex),
    roughness: 0.25,
    metalness: 0.08
  });

  const unit = 0.8;
  if (isCone) {
    const coneGeo = new THREE.CylinderGeometry(0.32, unit * 0.95, height, 28);
    viewer3d.meshGroup.add(new THREE.Mesh(coneGeo, material));
    const topStud = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.18, 20), material);
    topStud.position.y = height / 2 + 0.09;
    viewer3d.meshGroup.add(topStud);
  } else {
    const bodyGeo = new THREE.BoxGeometry(studsX * unit - 0.04, height, studsZ * unit - 0.04);
    viewer3d.meshGroup.add(new THREE.Mesh(bodyGeo, material));

    const studGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.18, 20);
    for (let ix = 0; ix < studsX; ix++) {
      for (let iz = 0; iz < studsZ; iz++) {
        const stud = new THREE.Mesh(studGeo, material);
        stud.position.set(
          (ix - (studsX - 1) / 2) * unit,
          height / 2 + 0.09,
          (iz - (studsZ - 1) / 2) * unit
        );
        viewer3d.meshGroup.add(stud);
      }
    }
  }

  viewer3d.meshGroup.rotation.set(0.2, 0.6, 0);
  if (!viewer3d.animId) animate3D();
};