/* ============================================================
   SAHAY — Canvas Mode (2D / 3D Creative Canvas)
   Voice-driven shape drawing with Hinglish commands.
   Requires Three.js loaded globally as `THREE`.
   ============================================================ */

class CanvasMode {
  constructor(voiceEngine) {
    this.voice = voiceEngine;
    this.drawCanvas = document.getElementById('draw-canvas');
    this.ctx = null;
    this.threeContainer = document.getElementById('three-container');
    this.transcript = document.getElementById('canvas-transcript');
    this.status = document.getElementById('canvas-status');

    this.is3D = false;
    this.shapes2D = [];   // ImageData snapshots for undo
    this.shapes3D = [];   // THREE.Mesh references for undo

    // Three.js scene objects
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.animationId = null;

    // Mouse orbit state
    this._isDragging = false;
    this._prevMouse = { x: 0, y: 0 };
    this._orbitAngles = { theta: 0, phi: Math.PI / 6 }; // azimuth, elevation
    this._orbitRadius = 8;

    // Animated special objects tracking
    this.animatedSolarSystem = null;

    // Bound handlers (so we can remove them later)
    this._onResize = this._handleResize.bind(this);
    this._onMouseDown = this._handleMouseDown.bind(this);
    this._onMouseMove = this._handleMouseMove.bind(this);
    this._onMouseUp = this._handleMouseUp.bind(this);
    this._onWheel = this._handleWheel.bind(this);

    this.isActive = false;
  }

  /* --------------------------------------------------------
     Lifecycle
     -------------------------------------------------------- */

  activate() {
    this.isActive = true;
    this.setupCanvas2D();
    this.setupThreeJS();
    this.setupControls();

    // Resize handling
    window.addEventListener('resize', this._onResize);

    // Initial guidance
    this.transcript.textContent =
      'Bolo kya banana hai — "ek laal circle banao" ya "blue cube draw karo"';
  }

  deactivate() {
    this.isActive = false;

    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer = null;
    }

    // Remove global listeners
    window.removeEventListener('resize', this._onResize);
    this._removeOrbitListeners();
  }

  /* --------------------------------------------------------
     2D Canvas Setup
     -------------------------------------------------------- */

  setupCanvas2D() {
    const workspace = document.getElementById('canvas-workspace');
    this.drawCanvas.width = workspace.clientWidth;
    this.drawCanvas.height = workspace.clientHeight;
    this.ctx = this.drawCanvas.getContext('2d');
  }

  /* --------------------------------------------------------
     Three.js Setup
     -------------------------------------------------------- */

  setupThreeJS() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0a1a);

    const w = this.threeContainer.clientWidth || 800;
    const h = this.threeContainer.clientHeight || 600;

    // Camera
    this.camera = new THREE.PerspectiveCamera(75, w / h, 0.1, 1000);
    this._updateCameraFromOrbit();

    // Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.threeContainer.innerHTML = '';
    this.threeContainer.appendChild(this.renderer.domElement);

    // Lights
    const ambient = new THREE.AmbientLight(0xffffff, 0.6);
    this.scene.add(ambient);

    const directional = new THREE.DirectionalLight(0xffffff, 0.8);
    directional.position.set(5, 10, 7);
    this.scene.add(directional);

    // Subtle point light for extra glow
    const point = new THREE.PointLight(0x4a9eff, 0.5, 50);
    point.position.set(0, 5, 0);
    this.scene.add(point);

    // Grid — theme blue
    const grid = new THREE.GridHelper(20, 20, 0x4a9eff, 0x1a1a2e);
    this.scene.add(grid);

    // Mouse orbit controls
    this._attachOrbitListeners();

    // Render loop
    this.animate3D();
  }

  animate3D() {
    if (!this.isActive) return;
    this.animationId = requestAnimationFrame(() => this.animate3D());

    // Gentle auto-rotation on every user shape
    this.shapes3D.forEach((mesh) => {
      mesh.rotation.y += 0.005;
    });

    // Orbit planetary simulation if active
    if (this.animatedSolarSystem) {
      this.animatedSolarSystem.forEach(p => {
        p.angle += p.speed;
        p.mesh.position.x = Math.cos(p.angle) * p.distance;
        p.mesh.position.z = Math.sin(p.angle) * p.distance;
        p.mesh.rotation.y += 0.01;
      });
    }

    this.renderer.render(this.scene, this.camera);
  }

  /* --------------------------------------------------------
     Mouse Orbit Controls (simple drag-to-rotate)
     -------------------------------------------------------- */

  _attachOrbitListeners() {
    const el = this.renderer.domElement;
    el.addEventListener('mousedown', this._onMouseDown);
    el.addEventListener('mousemove', this._onMouseMove);
    el.addEventListener('mouseup', this._onMouseUp);
    el.addEventListener('mouseleave', this._onMouseUp);
    el.addEventListener('wheel', this._onWheel, { passive: false });

    // Touch support
    el.addEventListener('touchstart', this._onMouseDown, { passive: false });
    el.addEventListener('touchmove', this._onMouseMove, { passive: false });
    el.addEventListener('touchend', this._onMouseUp);
  }

  _removeOrbitListeners() {
    if (!this.renderer) return;
    const el = this.renderer.domElement;
    el.removeEventListener('mousedown', this._onMouseDown);
    el.removeEventListener('mousemove', this._onMouseMove);
    el.removeEventListener('mouseup', this._onMouseUp);
    el.removeEventListener('mouseleave', this._onMouseUp);
    el.removeEventListener('wheel', this._onWheel);
    el.removeEventListener('touchstart', this._onMouseDown);
    el.removeEventListener('touchmove', this._onMouseMove);
    el.removeEventListener('touchend', this._onMouseUp);
  }

  _clientXY(e) {
    if (e.touches && e.touches.length) {
      return { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
    return { x: e.clientX, y: e.clientY };
  }

  _handleMouseDown(e) {
    e.preventDefault();
    this._isDragging = true;
    const pt = this._clientXY(e);
    this._prevMouse = { x: pt.x, y: pt.y };
  }

  _handleMouseMove(e) {
    if (!this._isDragging) return;
    e.preventDefault();
    const pt = this._clientXY(e);
    const dx = pt.x - this._prevMouse.x;
    const dy = pt.y - this._prevMouse.y;
    this._prevMouse = { x: pt.x, y: pt.y };

    // Adjust orbit angles
    this._orbitAngles.theta -= dx * 0.005;
    this._orbitAngles.phi = Math.max(
      0.1,
      Math.min(Math.PI / 2 - 0.05, this._orbitAngles.phi + dy * 0.005)
    );

    this._updateCameraFromOrbit();
  }

  _handleMouseUp() {
    this._isDragging = false;
  }

  _handleWheel(e) {
    e.preventDefault();
    this._orbitRadius = Math.max(3, Math.min(30, this._orbitRadius + e.deltaY * 0.01));
    this._updateCameraFromOrbit();
  }

  _updateCameraFromOrbit() {
    const { theta, phi } = this._orbitAngles;
    const r = this._orbitRadius;
    this.camera.position.set(
      r * Math.sin(theta) * Math.cos(phi),
      r * Math.sin(phi),
      r * Math.cos(theta) * Math.cos(phi)
    );
    this.camera.lookAt(0, 0, 0);
  }

  /* --------------------------------------------------------
     Control Buttons
     -------------------------------------------------------- */

  setupControls() {
    document.getElementById('btn-2d').addEventListener('click', () => this.switchTo2D());
    document.getElementById('btn-3d').addEventListener('click', () => this.switchTo3D());
    document.getElementById('btn-clear').addEventListener('click', () => this.clearAll());
    document.getElementById('btn-undo').addEventListener('click', () => this.undo());
  }

  switchTo2D() {
    this.is3D = false;
    document.getElementById('btn-2d').classList.add('active');
    document.getElementById('btn-3d').classList.remove('active');
    this.drawCanvas.style.display = 'block';
    this.threeContainer.style.display = 'none';
    this.status.textContent = '2D Mode — Shapes draw karo';
  }

  switchTo3D() {
    this.is3D = true;
    document.getElementById('btn-3d').classList.add('active');
    document.getElementById('btn-2d').classList.remove('active');
    this.drawCanvas.style.display = 'none';
    this.threeContainer.style.display = 'block';
    this.status.textContent = '3D Mode — Objects banao';

    // Sync renderer size
    const w = this.threeContainer.clientWidth;
    const h = this.threeContainer.clientHeight;
    if (this.renderer) {
      this.renderer.setSize(w, h);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
  }

  /* --------------------------------------------------------
     Resize Handler
     -------------------------------------------------------- */

  _handleResize() {
    // 2D canvas
    const workspace = document.getElementById('canvas-workspace');
    if (workspace) {
      const oldData = this.ctx
        ? this.ctx.getImageData(0, 0, this.drawCanvas.width, this.drawCanvas.height)
        : null;

      this.drawCanvas.width = workspace.clientWidth;
      this.drawCanvas.height = workspace.clientHeight;
      this.ctx = this.drawCanvas.getContext('2d');

      // Restore previous drawing after resize
      if (oldData) {
        this.ctx.putImageData(oldData, 0, 0);
      }
    }

    // Three.js
    if (this.renderer && this.threeContainer) {
      const w = this.threeContainer.clientWidth;
      const h = this.threeContainer.clientHeight;
      this.renderer.setSize(w, h);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
  }

  /* --------------------------------------------------------
     Voice Input Handler
     -------------------------------------------------------- */

  async handleVoiceInput(transcript) {
    this.transcript.textContent = '"' + transcript + '"';
    const lower = transcript.toLowerCase();

    const apiKey = localStorage.getItem('gemini_api_key');
    if (apiKey) {
      if (this.status) this.status.textContent = 'SAHAY drawing logic parse kar raha hai... ⚡';
      try {
        const systemPrompt = `You are a JSON parser for a voice drawing canvas. Parse the user's drawing command and return ONLY a valid JSON object. Do not include markdown codeblocks (no \`\`\`json), backticks, or extra text.

JSON Schema:
- For simple shapes: {"type": "shape", "shape": "circle|square|rectangle|triangle|star|line|diamond|hexagon|heart", "color": "#hex_color", "size": "big|medium|small"}
- For complex scenes: {"type": "special", "name": "solar_system|car|house|tree|snowman"}
- For canvas operations: {"type": "op", "action": "clear|undo|3d|2d"}
- If you don't understand: {"type": "unknown"}

Mapping reference:
- "gola", "circle", "round" -> shape: "circle"
- "chakor", "square", "box", "dabba", "cube" -> shape: "cube" (in 3D) or "square" (in 2D)
- "red", "laal" -> color: "#FF4444"
- "green", "hara" -> color: "#00FF88"
- "blue", "neela" -> color: "#4A9EFF"
- "yellow", "peela" -> color: "#FFD700"
- "pink", "gulabi" -> color: "#FF6B9D"
- "solar system", "planets", "grah" -> special name: "solar_system"
- "car", "gaadi" -> special name: "car"
- "house", "home", "ghar" -> special name: "house"
- "tree", "ped" -> special name: "tree"
- "snowman" -> special name: "snowman"`;

        const history = [{ role: 'user', parts: [{ text: transcript }] }];
        const responseText = await window.appInstance.callGeminiChat(history, systemPrompt);

        // Parse JSON safely
        let result;
        try {
          const cleanJSON = responseText.replace(/```json/gi, '').replace(/```/g, '').trim();
          result = JSON.parse(cleanJSON);
        } catch (e) {
          console.warn("Gemini didn't return valid JSON, falling back to local parsing.", responseText);
          this.handleVoiceInputLocalFallback(transcript);
          return;
        }

        if (result.type === 'shape') {
          const sizeMap = { big: 2, medium: 1, small: 0.5 };
          const sizeVal = sizeMap[result.size] || 1;
          const cmd = {
            shape: result.shape,
            color: result.color || '#4A9EFF',
            size: sizeVal
          };
          if (this.is3D) {
            this.draw3D(cmd);
          } else {
            this.draw2D(cmd);
          }
          this.voice.speak(cmd.shape + ' ban gaya ' + (result.color ? 'custom' : 'theme') + ' color mein! 🎨');
          if (this.status) this.status.textContent = 'Bolo kya banana hai... 🎨';
        } else if (result.type === 'special') {
          if (this.is3D) {
            this.drawSpecial3D(result.name);
          } else {
            this.drawSpecial2D(result.name);
          }
          const nameMap = { solar_system: 'Solar System', car: 'Car model', house: 'House model', tree: 'Tree model', snowman: 'Snowman' };
          this.voice.speak((nameMap[result.name] || result.name) + ' ban gaya! 🎨');
          if (this.status) this.status.textContent = 'Bolo kya banana hai... 🎨';
        } else if (result.type === 'op') {
          if (result.action === 'clear') {
            this.clearAll();
            this.voice.speak('Canvas saaf ho gaya!');
          } else if (result.action === 'undo') {
            this.undo();
            this.voice.speak('Undo ho gaya!');
          } else if (result.action === '3d') {
            this.switchTo3D();
            this.voice.speak('3D mode on hai!');
          } else if (result.action === '2d') {
            this.switchTo2D();
            this.voice.speak('2D mode mein aa gaye!');
          }
          if (this.status) this.status.textContent = 'Bolo kya banana hai... 🎨';
        } else {
          this.handleVoiceInputLocalFallback(transcript);
        }
      } catch (err) {
        console.error('Gemini Canvas Parse Error:', err);
        this.handleVoiceInputLocalFallback(transcript);
      }
    } else {
      this.handleVoiceInputLocalFallback(transcript);
    }
  }

  handleVoiceInputLocalFallback(transcript) {
    const lower = transcript.toLowerCase();

    // --- Special complex shape checks ---
    let specialType = null;
    if (lower.includes('solar') || lower.includes('system') || lower.includes('grah') || lower.includes('planet') || lower.includes('सौर मंडल') || lower.includes('सोलर सिस्टम')) {
      specialType = 'solar_system';
    } else if (lower.includes('car') || lower.includes('gaadi') || lower.includes('gadi') || lower.includes('vehcle') || lower.includes('कार') || lower.includes('गाड़ी')) {
      specialType = 'car';
    } else if (lower.includes('house') || lower.includes('home') || lower.includes('ghar') || lower.includes('घर') || lower.includes('मकान')) {
      specialType = 'house';
    } else if (lower.includes('tree') || lower.includes('ped') || lower.includes('peeed') || lower.includes('पेड़') || lower.includes('पौधा')) {
      specialType = 'tree';
    } else if (lower.includes('snowman') || lower.includes('snow man')) {
      specialType = 'snowman';
    }

    if (specialType) {
      if (lower.includes('3d') || lower.includes('three d') || lower.includes('3 d') || this.is3D) {
        if (!this.is3D) {
          this.switchTo3D();
        }
        this.drawSpecial3D(specialType);
        const nameMap = { solar_system: 'Solar System', car: 'Car model', house: 'House model', tree: 'Tree model', snowman: 'Snowman' };
        this.voice.speak(nameMap[specialType] + ' ban gaya 3D mein! 🎨');
      } else {
        this.drawSpecial2D(specialType);
        const nameMap = { solar_system: 'Solar System diagram', car: 'Car drawing', house: 'House drawing', tree: 'Tree drawing', snowman: 'Snowman drawing' };
        this.voice.speak(nameMap[specialType] + ' ban gaya 2D canvas par! 🎨');
      }
      return;
    }

    const command = this.parseCommand(lower);

    if (command) {
      if (this.is3D) {
        this.draw3D(command);
      } else {
        this.draw2D(command);
      }
      this.voice.speak(command.shape + ' ban gaya ' + command.color + ' color mein! 🎨');
    } else if (lower.includes('clear') || lower.includes('saaf') || lower.includes('mita')) {
      this.clearAll();
      this.voice.speak('Canvas saaf ho gaya!');
    } else if (lower.includes('undo') || lower.includes('hatao') || lower.includes('wapas')) {
      this.undo();
      this.voice.speak('Undo ho gaya bhai!');
    } else if (lower.includes('3d') || lower.includes('three d')) {
      this.switchTo3D();
      this.voice.speak('3D mode on hai ab!');
    } else if (lower.includes('2d') || lower.includes('two d')) {
      this.switchTo2D();
      this.voice.speak('2D mode mein aa gaye!');
    } else {
      this.voice.speak(
        'Samajh nahi aaya yaar. Aise bol — ek red circle banao, ya blue cube draw karo'
      );
    }
  }

  /* --------------------------------------------------------
     Command Parser (Hindi + English)
     -------------------------------------------------------- */

  parseCommand(text) {
    // --- Shape detection ---
    const shapeMap = {
      circle: 'circle',    gola: 'circle',    round: 'circle',
      square: 'square',    chakor: 'square',   chaukor: 'square',
      rectangle: 'rectangle', aayat: 'rectangle',
      triangle: 'triangle', tikon: 'triangle', tikona: 'triangle',
      star: 'star',        tara: 'star',       sitara: 'star',
      line: 'line',        lakeer: 'line',     rekha: 'line',
      cube: 'cube',        dabba: 'cube',      box: 'cube',
      sphere: 'sphere',    ball: 'sphere',     gend: 'sphere',
      cylinder: 'cylinder', bela: 'cylinder',  pipe: 'cylinder',
      cone: 'cone',        shankhu: 'cone',
      torus: 'torus',      donut: 'torus',     ring: 'torus',
      pyramid: 'pyramid',  peeramid: 'pyramid',
      diamond: 'diamond',  heera: 'diamond',
      hexagon: 'hexagon',  heart: 'heart',     dil: 'heart'
    };

    // --- Color detection ---
    const colorMap = {
      red: '#FF4444',       laal: '#FF4444',
      blue: '#4A9EFF',      neela: '#4A9EFF',
      green: '#00FF88',     hara: '#00FF88',
      yellow: '#FFD700',    peela: '#FFD700',
      pink: '#FF6B9D',      gulabi: '#FF6B9D',
      purple: '#A855F7',    baigani: '#A855F7',
      orange: '#FF8C00',    narangi: '#FF8C00',
      white: '#FFFFFF',     safed: '#FFFFFF',
      cyan: '#00D4FF',
      gold: '#FFD700',      sona: '#FFD700',
      magenta: '#FF00FF',
      teal: '#00CED1',
      lime: '#32CD32',
      violet: '#8A2BE2'
    };

    // --- Size detection ---
    const sizeMap = {
      big: 2,    bada: 2,    badi: 2,    large: 2,    bade: 2,
      small: 0.5, chhota: 0.5, chhoti: 0.5, tiny: 0.5,
      medium: 1, normal: 1
    };

    let shape = null;
    let color = '#4A9EFF'; // default theme blue
    let size = 1;

    for (const [keyword, shapeName] of Object.entries(shapeMap)) {
      if (text.includes(keyword)) {
        shape = shapeName;
        break;
      }
    }

    for (const [keyword, colorVal] of Object.entries(colorMap)) {
      if (text.includes(keyword)) {
        color = colorVal;
        break;
      }
    }

    for (const [keyword, sizeVal] of Object.entries(sizeMap)) {
      if (text.includes(keyword)) {
        size = sizeVal;
        break;
      }
    }

    if (!shape) return null;
    return { shape, color, size };
  }

  /* --------------------------------------------------------
     2D Drawing
     -------------------------------------------------------- */

  draw2D(command) {
    const { shape, color, size } = command;
    const canvas = this.drawCanvas;
    const ctx = this.ctx;

    // Random position (padded from edges)
    const pad = 120;
    const x = Math.random() * (canvas.width - pad * 2) + pad;
    const y = Math.random() * (canvas.height - pad * 2) + pad;
    const baseSize = 50 * size;

    // Save snapshot BEFORE drawing (for undo)
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    this.shapes2D.push(imageData);

    // Style — neon glow
    ctx.save();
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.shadowColor = color;
    ctx.shadowBlur = 25;

    switch (shape) {
      case 'circle':
        ctx.beginPath();
        ctx.arc(x, y, baseSize, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;

      case 'square':
        ctx.fillRect(x - baseSize, y - baseSize, baseSize * 2, baseSize * 2);
        ctx.strokeRect(x - baseSize, y - baseSize, baseSize * 2, baseSize * 2);
        break;

      case 'rectangle':
        ctx.fillRect(x - baseSize * 1.5, y - baseSize, baseSize * 3, baseSize * 2);
        ctx.strokeRect(x - baseSize * 1.5, y - baseSize, baseSize * 3, baseSize * 2);
        break;

      case 'triangle':
        ctx.beginPath();
        ctx.moveTo(x, y - baseSize);
        ctx.lineTo(x - baseSize, y + baseSize);
        ctx.lineTo(x + baseSize, y + baseSize);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;

      case 'star':
        this._drawStar(ctx, x, y, 5, baseSize, baseSize / 2);
        ctx.fill();
        ctx.stroke();
        break;

      case 'line':
        ctx.beginPath();
        ctx.moveTo(x - baseSize * 1.5, y);
        ctx.lineTo(x + baseSize * 1.5, y);
        ctx.lineWidth = 4;
        ctx.stroke();
        break;

      case 'diamond':
        ctx.beginPath();
        ctx.moveTo(x, y - baseSize);
        ctx.lineTo(x + baseSize * 0.7, y);
        ctx.lineTo(x, y + baseSize);
        ctx.lineTo(x - baseSize * 0.7, y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;

      case 'hexagon':
        this._drawPolygon(ctx, x, y, baseSize, 6);
        ctx.fill();
        ctx.stroke();
        break;

      case 'heart':
        this._drawHeart(ctx, x, y, baseSize);
        ctx.fill();
        ctx.stroke();
        break;

      default:
        // Fallback for 3D-only shapes drawn in 2D — render as circle
        ctx.beginPath();
        ctx.arc(x, y, baseSize, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
    }

    // Reset shadow before label
    ctx.shadowBlur = 0;

    // Label
    ctx.fillStyle = '#ffffff';
    ctx.font = '14px Poppins, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(shape, x, y + baseSize + 25);

    ctx.restore();
  }

  /* 2D helper — star path */
  _drawStar(ctx, cx, cy, spikes, outerR, innerR) {
    let rot = -Math.PI / 2;
    const step = Math.PI / spikes;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    for (let i = 0; i < spikes; i++) {
      ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
      rot += step;
      ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
      rot += step;
    }
    ctx.closePath();
  }

  /* 2D helper — regular polygon */
  _drawPolygon(ctx, cx, cy, r, sides) {
    ctx.beginPath();
    for (let i = 0; i <= sides; i++) {
      const angle = (i * 2 * Math.PI) / sides - Math.PI / 2;
      const px = cx + r * Math.cos(angle);
      const py = cy + r * Math.sin(angle);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  /* 2D helper — heart path */
  _drawHeart(ctx, cx, cy, size) {
    ctx.beginPath();
    const topY = cy - size * 0.4;
    ctx.moveTo(cx, cy + size);
    ctx.bezierCurveTo(cx - size * 1.5, cy - size * 0.2, cx - size * 0.8, topY - size, cx, topY);
    ctx.bezierCurveTo(cx + size * 0.8, topY - size, cx + size * 1.5, cy - size * 0.2, cx, cy + size);
    ctx.closePath();
  }

  /* --------------------------------------------------------
     3D Drawing
     -------------------------------------------------------- */

  draw3D(command) {
    const { shape, color, size } = command;
    const threeColor = new THREE.Color(color);

    // Primary material — emissive glow + phong shading
    const material = new THREE.MeshPhongMaterial({
      color: threeColor,
      emissive: threeColor,
      emissiveIntensity: 0.3,
      shininess: 100,
      transparent: true,
      opacity: 0.85
    });

    // Wireframe overlay for futuristic look
    const wireMaterial = new THREE.MeshBasicMaterial({
      color: threeColor,
      wireframe: true,
      transparent: true,
      opacity: 0.3
    });

    let geometry;

    switch (shape) {
      case 'cube':
      case 'square':
        geometry = new THREE.BoxGeometry(size * 1.5, size * 1.5, size * 1.5);
        break;

      case 'sphere':
      case 'circle':
        geometry = new THREE.SphereGeometry(size, 32, 32);
        break;

      case 'cylinder':
        geometry = new THREE.CylinderGeometry(size * 0.7, size * 0.7, size * 2, 32);
        break;

      case 'cone':
        geometry = new THREE.ConeGeometry(size, size * 2, 32);
        break;

      case 'torus':
        geometry = new THREE.TorusGeometry(size, size * 0.4, 16, 100);
        break;

      case 'pyramid':
      case 'triangle':
        geometry = new THREE.ConeGeometry(size, size * 2, 4);
        break;

      case 'diamond':
        geometry = new THREE.OctahedronGeometry(size);
        break;

      case 'star':
        geometry = new THREE.DodecahedronGeometry(size);
        break;

      case 'hexagon':
        geometry = new THREE.CylinderGeometry(size, size, size * 0.4, 6);
        break;

      case 'heart':
        // Approximate as a sphere in 3D
        geometry = new THREE.SphereGeometry(size, 32, 32);
        break;

      case 'rectangle':
        geometry = new THREE.BoxGeometry(size * 2.5, size * 1.5, size * 0.8);
        break;

      case 'line':
        // Thin elongated box
        geometry = new THREE.BoxGeometry(size * 4, size * 0.15, size * 0.15);
        break;

      default:
        geometry = new THREE.BoxGeometry(size * 1.5, size * 1.5, size * 1.5);
    }

    // Solid mesh
    const mesh = new THREE.Mesh(geometry, material);

    // Random position
    mesh.position.x = (Math.random() - 0.5) * 6;
    mesh.position.y = Math.random() * 3 + 1;
    mesh.position.z = (Math.random() - 0.5) * 6;

    // Wireframe child
    const wireframe = new THREE.Mesh(geometry.clone(), wireMaterial);
    mesh.add(wireframe);

    this.scene.add(mesh);
    this.shapes3D.push(mesh);

    // Pop-in animation
    mesh.scale.set(0, 0, 0);
    this._animatePopIn(mesh);
  }

  _animatePopIn(mesh) {
    let t = 0;
    const step = () => {
      t += 0.04;
      if (t >= 1) {
        mesh.scale.set(1, 1, 1);
        return;
      }
      // Elastic ease-out
      const elastic =
        1 - Math.pow(1 - t, 3) * Math.cos(t * Math.PI * 2.5);
      mesh.scale.set(elastic, elastic, elastic);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* --------------------------------------------------------
     Clear / Undo
     -------------------------------------------------------- */

  clearAll() {
    if (this.is3D) {
      this.shapes3D.forEach((mesh) => {
        this.scene.remove(mesh);
        mesh.traverse(child => {
          if (child.geometry) child.geometry.dispose();
          if (child.material) {
            if (Array.isArray(child.material)) {
              child.material.forEach(m => m.dispose());
            } else {
              child.material.dispose();
            }
          }
        });
      });
      this.shapes3D = [];
      this.animatedSolarSystem = null;
    } else {
      this.ctx.clearRect(0, 0, this.drawCanvas.width, this.drawCanvas.height);
      this.shapes2D = [];
    }
    this.transcript.textContent = 'Canvas saaf! Naya kuch banao...';
  }

  undo() {
    if (this.is3D) {
      if (this.shapes3D.length > 0) {
        const last = this.shapes3D.pop();
        if (last.name === 'solar_system') {
          this.animatedSolarSystem = null;
        }
        this.scene.remove(last);
        last.traverse(child => {
          if (child.geometry) child.geometry.dispose();
          if (child.material) {
            if (Array.isArray(child.material)) {
              child.material.forEach(m => m.dispose());
            } else {
              child.material.dispose();
            }
          }
        });
      }
    } else {
      if (this.shapes2D.length > 0) {
        const lastState = this.shapes2D.pop();
        this.ctx.putImageData(lastState, 0, 0);
      } else {
        this.ctx.clearRect(0, 0, this.drawCanvas.width, this.drawCanvas.height);
      }
    }
    this.transcript.textContent = 'Undo ho gaya!';
  }

  /* --------------------------------------------------------
     Special Complex Designs (Solar System, House, Car, etc.)
     -------------------------------------------------------- */

  drawSpecial3D(type) {
    const group = new THREE.Group();
    group.name = type;

    if (type === 'solar_system') {
      // 1. Sun
      const sunGeo = new THREE.SphereGeometry(1.2, 32, 32);
      const sunMat = new THREE.MeshPhongMaterial({
        color: 0xffd700,
        emissive: 0xffaa00,
        emissiveIntensity: 0.8,
        shininess: 100
      });
      const sun = new THREE.Mesh(sunGeo, sunMat);
      sun.position.set(0, 1.5, 0);
      group.add(sun);

      const sunWire = new THREE.Mesh(sunGeo.clone(), new THREE.MeshBasicMaterial({ color: 0xffd700, wireframe: true, transparent: true, opacity: 0.12 }));
      sun.add(sunWire);

      // 2. Planets
      const planetData = [
        { radius: 0.22, distance: 2.2, color: 0x888888, speed: 0.04 },
        { radius: 0.38, distance: 3.2, color: 0xe3bb76, speed: 0.03 },
        { radius: 0.42, distance: 4.5, color: 0x4a9eff, speed: 0.02 },
        { radius: 0.34, distance: 5.8, color: 0xff4444, speed: 0.015 },
        { radius: 0.65, distance: 7.2, color: 0xffa500, speed: 0.008 }
      ];

      const planets = [];
      planetData.forEach(data => {
        // Orbit ring line
        const orbitPoints = [];
        for (let i = 0; i <= 64; i++) {
          const theta = (i / 64) * Math.PI * 2;
          orbitPoints.push(new THREE.Vector3(Math.cos(theta) * data.distance, 1.5, Math.sin(theta) * data.distance));
        }
        const orbitGeo = new THREE.BufferGeometry().setFromPoints(orbitPoints);
        const orbitMat = new THREE.LineBasicMaterial({ color: 0x4a9eff, transparent: true, opacity: 0.25 });
        const orbitLine = new THREE.Line(orbitGeo, orbitMat);
        group.add(orbitLine);

        // Planet mesh
        const planetGeo = new THREE.SphereGeometry(data.radius, 24, 24);
        const planetMat = new THREE.MeshPhongMaterial({
          color: data.color,
          emissive: data.color,
          emissiveIntensity: 0.2,
          shininess: 40
        });
        const planet = new THREE.Mesh(planetGeo, planetMat);
        planet.position.set(data.distance, 1.5, 0);
        group.add(planet);

        const planetWire = new THREE.Mesh(planetGeo.clone(), new THREE.MeshBasicMaterial({ color: data.color, wireframe: true, transparent: true, opacity: 0.15 }));
        planet.add(planetWire);

        planets.push({
          mesh: planet,
          distance: data.distance,
          speed: data.speed,
          angle: Math.random() * Math.PI * 2
        });
      });

      this.scene.add(group);
      this.shapes3D.push(group);
      this.animatedSolarSystem = planets;

    } else if (type === 'car') {
      // Body
      const bodyGeo = new THREE.BoxGeometry(3, 0.7, 1.6);
      const bodyMat = new THREE.MeshPhongMaterial({ color: 0xff4444, emissive: 0xff4444, emissiveIntensity: 0.18 });
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.position.set(0, 0.8, 0);
      group.add(body);

      const bodyWire = new THREE.Mesh(bodyGeo.clone(), new THREE.MeshBasicMaterial({ color: 0xff4444, wireframe: true, transparent: true, opacity: 0.2 }));
      body.add(bodyWire);

      // Cabin
      const cabinGeo = new THREE.BoxGeometry(1.6, 0.65, 1.35);
      const cabinMat = new THREE.MeshPhongMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.1, transparent: true, opacity: 0.75 });
      const cabin = new THREE.Mesh(cabinGeo, cabinMat);
      cabin.position.set(-0.2, 1.45, 0);
      group.add(cabin);

      const cabinWire = new THREE.Mesh(cabinGeo.clone(), new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.15 }));
      cabin.add(cabinWire);

      // Wheels
      const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.35, 16);
      const wheelMat = new THREE.MeshPhongMaterial({ color: 0x111111, shininess: 15 });
      const wheelPositions = [
        { x: -0.9, y: 0.45, z: 0.9 },
        { x: 0.9, y: 0.45, z: 0.9 },
        { x: -0.9, y: 0.45, z: -0.9 },
        { x: 0.9, y: 0.45, z: -0.9 }
      ];

      wheelPositions.forEach(pos => {
        const wheel = new THREE.Mesh(wheelGeo, wheelMat);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(pos.x, pos.y, pos.z);
        group.add(wheel);
      });

      this.scene.add(group);
      this.shapes3D.push(group);

    } else if (type === 'house') {
      // Wall base
      const wallGeo = new THREE.BoxGeometry(2.2, 1.8, 2.2);
      const wallMat = new THREE.MeshPhongMaterial({ color: 0xdddddd, emissive: 0xcccccc, emissiveIntensity: 0.1 });
      const walls = new THREE.Mesh(wallGeo, wallMat);
      walls.position.set(0, 0.9, 0);
      group.add(walls);

      const wallWire = new THREE.Mesh(wallGeo.clone(), new THREE.MeshBasicMaterial({ color: 0xdddddd, wireframe: true, transparent: true, opacity: 0.15 }));
      walls.add(wallWire);

      // Roof (cone)
      const roofGeo = new THREE.ConeGeometry(2, 1.3, 4);
      const roofMat = new THREE.MeshPhongMaterial({ color: 0xff4444, emissive: 0x991111, emissiveIntensity: 0.25 });
      const roof = new THREE.Mesh(roofGeo, roofMat);
      roof.rotation.y = Math.PI / 4;
      roof.position.set(0, 2.45, 0);
      group.add(roof);

      const roofWire = new THREE.Mesh(roofGeo.clone(), new THREE.MeshBasicMaterial({ color: 0xff4444, wireframe: true, transparent: true, opacity: 0.2 }));
      roof.add(roofWire);

      // Door
      const doorGeo = new THREE.BoxGeometry(0.55, 1.1, 0.08);
      const doorMat = new THREE.MeshPhongMaterial({ color: 0x8b4513, shininess: 5 });
      const door = new THREE.Mesh(doorGeo, doorMat);
      door.position.set(0, 0.55, 1.11);
      group.add(door);

      this.scene.add(group);
      this.shapes3D.push(group);

    } else if (type === 'tree') {
      // Trunk
      const trunkGeo = new THREE.CylinderGeometry(0.2, 0.32, 1.8, 12);
      const trunkMat = new THREE.MeshPhongMaterial({ color: 0x8b4513, emissive: 0x4a260c, emissiveIntensity: 0.15 });
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.set(0, 0.9, 0);
      group.add(trunk);

      // Foliage layers
      const foliageMat = new THREE.MeshPhongMaterial({ color: 0x00FF88, emissive: 0x009944, emissiveIntensity: 0.22 });
      const layers = [
        { r: 0.9, y: 2.1 },
        { r: 0.72, y: 2.8 },
        { r: 0.52, y: 3.4 }
      ];

      layers.forEach(l => {
        const leafGeo = new THREE.SphereGeometry(l.r, 16, 16);
        const leaf = new THREE.Mesh(leafGeo, foliageMat);
        leaf.position.set(0, l.y, 0);
        group.add(leaf);

        const leafWire = new THREE.Mesh(leafGeo.clone(), new THREE.MeshBasicMaterial({ color: 0x00FF88, wireframe: true, transparent: true, opacity: 0.15 }));
        leaf.add(leafWire);
      });

      this.scene.add(group);
      this.shapes3D.push(group);

    } else if (type === 'snowman') {
      const snowMat = new THREE.MeshPhongMaterial({ color: 0xffffff, emissive: 0xd9e5ff, emissiveIntensity: 0.18, shininess: 30 });

      // Base, mid, top spheres
      const spheres = [
        { r: 1.05, y: 1 },
        { r: 0.72, y: 2.3 },
        { r: 0.5, y: 3.2 }
      ];

      spheres.forEach(s => {
        const snowGeo = new THREE.SphereGeometry(s.r, 24, 24);
        const snow = new THREE.Mesh(snowGeo, snowMat);
        snow.position.set(0, s.y, 0);
        group.add(snow);

        const snowWire = new THREE.Mesh(snowGeo.clone(), new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.1 }));
        snow.add(snowWire);
      });

      // Carrot nose
      const noseGeo = new THREE.ConeGeometry(0.09, 0.45, 8);
      const noseMat = new THREE.MeshPhongMaterial({ color: 0xff8c00, emissive: 0x995000, emissiveIntensity: 0.1 });
      const nose = new THREE.Mesh(noseGeo, noseMat);
      nose.rotation.x = Math.PI / 2;
      nose.position.set(0, 3.2, 0.65);
      group.add(nose);

      this.scene.add(group);
      this.shapes3D.push(group);
    }

    // Centered elevation positioning
    group.position.y = 0.5;

    // Pop-in Animation
    group.scale.set(0, 0, 0);
    this._animatePopIn(group);
  }

  drawSpecial2D(type) {
    const canvas = this.drawCanvas;
    const ctx = this.ctx;

    const x = canvas.width / 2;
    const y = canvas.height / 2;

    // Save snapshot
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    this.shapes2D.push(imageData);

    ctx.save();

    if (type === 'solar_system') {
      // Sun
      ctx.fillStyle = '#FFD700';
      ctx.shadowColor = '#FFD700';
      ctx.shadowBlur = 40;
      ctx.beginPath();
      ctx.arc(x, y, 45, 0, Math.PI * 2);
      ctx.fill();

      // Planets
      const orbits = [
        { r: 90, color: '#999999', pRadius: 6 },
        { r: 130, color: '#e3bb76', pRadius: 9 },
        { r: 175, color: '#4A9EFF', pRadius: 11 },
        { r: 215, color: '#FF4444', pRadius: 8 },
        { r: 265, color: '#FFA500', pRadius: 17 }
      ];

      ctx.shadowBlur = 0;
      orbits.forEach(o => {
        ctx.strokeStyle = 'rgba(74, 158, 255, 0.16)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.arc(x, y, o.r, 0, Math.PI * 2);
        ctx.stroke();

        const angle = Math.random() * Math.PI * 2;
        const px = x + Math.cos(angle) * o.r;
        const py = y + Math.sin(angle) * o.r;

        ctx.fillStyle = o.color;
        ctx.shadowColor = o.color;
        ctx.shadowBlur = 15;
        ctx.beginPath();
        ctx.arc(px, py, o.pRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      });

    } else if (type === 'car') {
      ctx.fillStyle = '#FF4444';
      ctx.shadowColor = '#FF4444';
      ctx.shadowBlur = 22;

      // Base body
      ctx.fillRect(x - 90, y, 180, 42);

      // Cabin
      ctx.fillStyle = '#FFFFFF';
      ctx.shadowBlur = 0;
      ctx.fillRect(x - 50, y - 36, 90, 36);

      // Wheels
      ctx.fillStyle = '#111111';
      ctx.strokeStyle = '#4A9EFF';
      ctx.lineWidth = 3;

      ctx.beginPath();
      ctx.arc(x - 45, y + 42, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(x + 45, y + 42, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

    } else if (type === 'house') {
      // Wall Base
      ctx.fillStyle = '#eeeeee';
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 15;
      ctx.fillRect(x - 55, y + 10, 110, 90);

      // Roof
      ctx.fillStyle = '#FF4444';
      ctx.shadowColor = '#FF4444';
      ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.moveTo(x - 70, y + 10);
      ctx.lineTo(x, y - 45);
      ctx.lineTo(x + 70, y + 10);
      ctx.closePath();
      ctx.fill();

      // Door
      ctx.fillStyle = '#8b4513';
      ctx.shadowBlur = 0;
      ctx.fillRect(x - 16, y + 45, 32, 55);

    } else if (type === 'tree') {
      // Trunk
      ctx.fillStyle = '#8b4513';
      ctx.fillRect(x - 10, y + 20, 20, 80);

      // Foliage Layers
      ctx.fillStyle = '#00FF88';
      ctx.shadowColor = '#00FF88';
      ctx.shadowBlur = 20;

      for (let i = 0; i < 3; i++) {
        const ty = y - i * 32;
        const w = 80 - i * 18;
        ctx.beginPath();
        ctx.moveTo(x, ty - 50);
        ctx.lineTo(x - w, ty + 20);
        ctx.lineTo(x + w, ty + 20);
        ctx.closePath();
        ctx.fill();
      }

    } else if (type === 'snowman') {
      ctx.fillStyle = '#FFFFFF';
      ctx.shadowColor = '#FFFFFF';
      ctx.shadowBlur = 18;

      ctx.beginPath();
      ctx.arc(x, y + 48, 42, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(x, y - 8, 30, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(x, y - 54, 20, 0, Math.PI * 2);
      ctx.fill();

      // Carrot Nose
      ctx.fillStyle = '#FF8C00';
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.moveTo(x, y - 58);
      ctx.lineTo(x + 22, y - 54);
      ctx.lineTo(x, y - 50);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }
}
