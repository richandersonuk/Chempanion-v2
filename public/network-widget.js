(function () {
  if (typeof window === 'undefined' || typeof customElements === 'undefined') return;
  if (customElements.get('chempanion-network')) return;

  const currentScriptSrc =
    document.currentScript && document.currentScript.src ? document.currentScript.src : '';

  const DEFAULT_MANIFEST = {
    version: 1,
    hubTitle: 'CHEMpanion Network',
    hubSubtitle: 'Connected Chemistry Suite',
    sites: [
      {
        id: 'chempanion',
        symbol: 'Ch',
        atomicNumber: '01',
        name: 'CHEMpanion',
        subtitle: 'A-Level Suite',
        description: 'Interactive WJEC AS & A2 problem generators, mechanisms, Data Booklet & calculator.',
        url: 'https://chempanion.uk',
        hosts: ['chempanion.uk', 'www.chempanion.uk'],
        color: '#326fa0',
        glow: '#60a5fa',
        bondOrder: 2,
      },
      {
        id: 'gcse-chempanion',
        symbol: 'Gc',
        atomicNumber: '02',
        name: 'CHEMpanion GCSE',
        subtitle: 'GCSE Suite',
        description: 'Structured GCSE Chemistry practice applets, equations & exam revision.',
        url: 'https://gcse.chempanion.uk',
        hosts: ['gcse.chempanion.uk'],
        color: '#0d9488',
        glow: '#2dd4bf',
        bondOrder: 1,
      },
      {
        id: 'the-alchemix',
        symbol: 'Al',
        atomicNumber: '03',
        name: 'The Alchemix',
        subtitle: 'Chemistry Hub',
        description: 'Chemistry resources, visualisations, articles & classroom tools.',
        url: 'https://the.alchemix.uk',
        hosts: ['the.alchemix.uk', 'alchemix.uk', 'www.alchemix.uk'],
        color: '#7c3aed',
        glow: '#a78bfa',
        bondOrder: 2,
      },
      {
        id: 'games-alchemix',
        symbol: 'Gm',
        atomicNumber: '04',
        name: 'Alchemix Games',
        subtitle: 'Chemistry Arcade',
        description: 'Interactive chemistry games including Mechanism Maestro & Electron Configs.',
        url: 'https://games.alchemix.uk',
        hosts: ['games.alchemix.uk'],
        color: '#d97706',
        glow: '#fbbf24',
        bondOrder: 1,
      },
      {
        id: 'gridcraft',
        symbol: 'Gr',
        atomicNumber: '05',
        name: 'GridCraft',
        subtitle: 'Grid Challenges',
        description: 'Interactive chemistry grid puzzles, deduction boards & revision challenges.',
        url: 'https://gridcraft.chempanion.uk',
        hosts: ['gridcraft.chempanion.uk'],
        color: '#059669',
        glow: '#34d399',
        bondOrder: 2,
      },
         {
      "id": "timers",
      "symbol": "Tm",
      "atomicNumber": "06",
      "name": "Timers",
      "subtitle": "Classroom timers",
      "description": "Science-themed classroom timers for the whiteboard.",
      "url": "https://timers.chempanion.uk",
      "hosts": ["timers.chempanion.uk"],
      "color": "#fc0390",
      "glow": "#fa52b1",
      "bondOrder": 1
    }, {
      "id": "magnisci",
      "symbol": "Ms",
      "atomicNumber": "07",
      "name": "MagniSci",
      "subtitle": "Science Scale and Magnitude Puzzles",
      "description": "Various scale of scientific quantities comparison game modes.",
      "url": "https://magnisci.chempanion.uk",
      "hosts": ["magnisci.chempanion.uk"],
      "color": "rgba(34, 211, 238, 0.45);",
      "glow": "rgba(34, 211, 238, 0.65);",
      "bondOrder": 1
    },
    ],
  };

  function resolveDefaultManifestUrl() {
    if (currentScriptSrc) {
      try {
        return new URL('network.json', currentScriptSrc).toString();
      } catch (e) {
        return '/network.json';
      }
    }
    return '/network.json';
  }

  function sanitizeHex(val, fallback) {
    return typeof val === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(val.trim()) ? val.trim() : fallback;
  }

  function sanitizeUrl(raw) {
    try {
      const parsed = new URL(raw, window.location.href);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.toString();
      }
    } catch (e) {
      return '#';
    }
    return '#';
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  class ChempanionNetwork extends HTMLElement {
    static get observedAttributes() {
      return ['position', 'current', 'manifest-url', 'target', 'label'];
    }

    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      this._isOpen = false;
      this._manifest = DEFAULT_MANIFEST;
      this._hoveredSiteId = null;
      this._prevFocusEl = null;
      this._lastOriginEl = null;
      this._lastOriginRect = null;
      this._closeTimer = null;
      this._drag = null;
      this._suppressClick = false;

      this._onOpenEvent = (e) => this.open(e && e.detail ? e.detail : null);
      this._onCloseEvent = () => this.close();
      this._onToggleEvent = (e) => {
        if (this._isOpen) {
          this.close();
        } else {
          this.open(e && e.detail ? e.detail : null);
        }
      };
      this._onKeyDown = (e) => {
        if (this._isOpen && e.key === 'Escape') {
          e.preventDefault();
          this.close();
        }
      };
      this._onResize = () => {
        this._applyDockPosition();
        if (this._isOpen) {
          this._layoutMolecule(false);
        }
      };
    }

    connectedCallback() {
      this._render();
      this._loadManifest();
      window.addEventListener('chempanion-network:open', this._onOpenEvent);
      window.addEventListener('chempanion-network:close', this._onCloseEvent);
      window.addEventListener('chempanion-network:toggle', this._onToggleEvent);
      window.addEventListener('keydown', this._onKeyDown);
      window.addEventListener('resize', this._onResize);
    }

    disconnectedCallback() {
      if (this._closeTimer) {
        clearTimeout(this._closeTimer);
        this._closeTimer = null;
      }
      window.removeEventListener('chempanion-network:open', this._onOpenEvent);
      window.removeEventListener('chempanion-network:close', this._onCloseEvent);
      window.removeEventListener('chempanion-network:toggle', this._onToggleEvent);
      window.removeEventListener('keydown', this._onKeyDown);
      window.removeEventListener('resize', this._onResize);
    }

    attributeChangedCallback(name, oldVal, newVal) {
      if (oldVal === newVal) return;
      if (name === 'manifest-url') {
        this._loadManifest();
      }
      if (this.shadowRoot && this.shadowRoot.innerHTML) {
        this._syncTriggerVisibility();
        if (name === 'label') {
          const labelText = this._triggerLabel;
          const triggerEl = this.shadowRoot.getElementById('cn-trigger');
          const labelEl = this.shadowRoot.getElementById('cn-trigger-label');
          if (triggerEl) {
            triggerEl.setAttribute('aria-label', labelText || 'CHEMpanion Network');
          }
          if (labelEl) {
            labelEl.textContent = labelText;
          }
        }
        if (this._isOpen) {
          this._renderMoleculeContents(true);
        }
      }
    }

    get _positionMode() {
      return this.getAttribute('position') || 'bottom-right';
    }

    get _linkTarget() {
      return this.getAttribute('target') || '_blank';
    }

    get _triggerLabel() {
      return this.getAttribute('label') || (this._manifest && this._manifest.hubTitle) || 'CHEMpanion Network';
    }

    get _currentHost() {
      const explicit = (this.getAttribute('current') || '').trim().toLowerCase();
      if (explicit) return explicit;
      return (window.location.hostname || '').toLowerCase();
    }

    _isCurrentSite(site) {
      const host = this._currentHost;
      if (!host) return false;
      if (Array.isArray(site.hosts)) {
        return site.hosts.some((h) => String(h).toLowerCase() === host);
      }
      try {
        return new URL(site.url).hostname.toLowerCase() === host;
      } catch (e) {
        return false;
      }
    }

    async _loadManifest() {
      const url = this.getAttribute('manifest-url') || resolveDefaultManifestUrl();
      try {
        const res = await fetch(url, { mode: 'cors', cache: 'default' });
        if (!res.ok) return;
        const data = await res.json();
        if (data && Array.isArray(data.sites) && data.sites.length > 0) {
          this._manifest = data;
          const titleEl = this.shadowRoot.getElementById('cn-title');
          const subEl = this.shadowRoot.getElementById('cn-subtitle');
          const labelEl = this.shadowRoot.getElementById('cn-trigger-label');
          const miniHolder = this.shadowRoot.getElementById('cn-mini-holder');
          if (titleEl) titleEl.textContent = data.hubTitle || 'CHEMpanion Network';
          if (subEl) subEl.textContent = data.hubSubtitle || 'Connected Chemistry Suite';
          if (labelEl) labelEl.textContent = this.getAttribute('label') || data.hubTitle || 'CHEMpanion Network';
          if (miniHolder) miniHolder.innerHTML = this._buildMiniMoleculeSvg();
          if (this._isOpen) {
            this._renderMoleculeContents(true);
          }
        }
      } catch (e) {
        // Fallback inline manifest remains active cleanly
      }
    }

    _buildMiniMoleculeSvg() {
      const sites =
        Array.isArray(this._manifest && this._manifest.sites) && this._manifest.sites.length > 0
          ? this._manifest.sites
          : DEFAULT_MANIFEST.sites;
      const n = sites.length;
      const cx = 32;
      const cy = 32;
      const rBond = 17.5;

      const gradients = sites
        .map((site, idx) => {
          const color = sanitizeHex(site.color, '#326fa0');
          const glow = sanitizeHex(site.glow, '#60a5fa');
          return `
            <radialGradient id="cn-mini-grad-${idx}" cx="32%" cy="28%" r="70%">
              <stop offset="0%" stop-color="#ffffff" />
              <stop offset="28%" stop-color="${glow}" />
              <stop offset="72%" stop-color="${color}" />
              <stop offset="100%" stop-color="#0f172a" />
            </radialGradient>
          `;
        })
        .join('');

      const branches = sites
        .map((site, idx) => {
          const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / n;
          const ux = Math.cos(angle);
          const uy = Math.sin(angle);
          const ax = cx + rBond * ux;
          const ay = cy + rBond * uy;
          const glow = sanitizeHex(site.glow, '#60a5fa');
          const isDouble = site.bondOrder === 2;
          const nx = -uy * 1.45;
          const ny = ux * 1.45;

          const bondLines = isDouble
            ? `<line x1="${(cx + nx).toFixed(1)}" y1="${(cy + ny).toFixed(1)}" x2="${(ax + nx).toFixed(1)}" y2="${(ay + ny).toFixed(1)}" class="cn-mini-bond" stroke-width="1.3" />
               <line x1="${(cx - nx).toFixed(1)}" y1="${(cy - ny).toFixed(1)}" x2="${(ax - nx).toFixed(1)}" y2="${(ay - ny).toFixed(1)}" class="cn-mini-bond" stroke-width="1.3" />`
            : `<line x1="${cx}" y1="${cy}" x2="${ax.toFixed(1)}" y2="${ay.toFixed(1)}" class="cn-mini-bond" stroke-width="1.75" />`;

          const spark = `<circle cx="${(cx + ux * 6.5).toFixed(1)}" cy="${(cy + uy * 6.5).toFixed(1)}" r="1.3" fill="${glow}" class="cn-mini-spark" style="--sx:${(ux * 9.5).toFixed(1)}px;--sy:${(uy * 9.5).toFixed(1)}px;--s-delay:${(idx * 0.5).toFixed(2)}s;" />`;
          const atom = `<circle cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="5.1" fill="url(#cn-mini-grad-${idx})" stroke="rgba(255,255,255,0.55)" stroke-width="0.75" />`;

          return `
            <g class="cn-mini-branch" style="--ux:${ux.toFixed(3)};--uy:${uy.toFixed(3)};--b-delay:${(idx * 0.42).toFixed(2)}s;">
              ${bondLines}
              ${spark}
              ${atom}
            </g>
          `;
        })
        .join('');

      return `
        <svg class="cn-mini-svg" viewBox="0 0 64 64" aria-hidden="true">
          <defs>
            <radialGradient id="cn-mini-core-grad" cx="32%" cy="28%" r="70%">
              <stop offset="0%" stop-color="#e0f2fe" />
              <stop offset="32%" stop-color="#60a5fa" />
              <stop offset="70%" stop-color="#2563eb" />
              <stop offset="100%" stop-color="#0f172a" />
            </radialGradient>
            ${gradients}
          </defs>
          <g class="cn-mini-rotor">
            <circle cx="${cx}" cy="${cy}" r="${rBond}" class="cn-mini-orbit-ring" />
            ${branches}
            <g class="cn-mini-core-group">
              <ellipse cx="${cx}" cy="${cy}" rx="10.4" ry="4.3" transform="rotate(-28 ${cx} ${cy})" class="cn-mini-core-ring" />
              <circle cx="${cx}" cy="${cy}" r="6.8" fill="url(#cn-mini-core-grad)" stroke="rgba(224,242,254,0.75)" stroke-width="0.9" />
            </g>
          </g>
        </svg>
      `;
    }

    _captureOrigin(originInput) {
      let el = null;
      let rect = null;

      if (originInput instanceof Element) {
        el = originInput;
      } else if (originInput && originInput.sourceEl instanceof Element) {
        el = originInput.sourceEl;
      } else if (
        originInput &&
        originInput.sourceRect &&
        typeof originInput.sourceRect.width === 'number' &&
        originInput.sourceRect.width > 0
      ) {
        rect = originInput.sourceRect;
      } else {
        el = this.shadowRoot.getElementById('cn-trigger');
      }

      if (el) {
        const measured = el.getBoundingClientRect();
        if (measured && measured.width > 0 && measured.height > 0) {
          this._lastOriginEl = el;
          this._lastOriginRect = {
            left: measured.left,
            top: measured.top,
            width: measured.width,
            height: measured.height,
          };
          return;
        }
      }

      if (rect && rect.width > 0 && rect.height > 0) {
        this._lastOriginEl = null;
        this._lastOriginRect = {
          left: rect.left,
          top: rect.top,
          width: rect.width,
          height: rect.height,
        };
        return;
      }

      this._lastOriginEl = null;
      this._lastOriginRect = null;
    }

    _getCollapseRect() {
      if (this._lastOriginEl && this._lastOriginEl.isConnected) {
        const measured = this._lastOriginEl.getBoundingClientRect();
        if (measured && measured.width > 0 && measured.height > 0) {
          return {
            left: measured.left,
            top: measured.top,
            width: measured.width,
            height: measured.height,
          };
        }
      }
      if (this._lastOriginRect && this._lastOriginRect.width > 0) {
        return this._lastOriginRect;
      }
      const trigger = this.shadowRoot.getElementById('cn-trigger');
      if (trigger) {
        const measured = trigger.getBoundingClientRect();
        if (measured && measured.width > 0 && measured.height > 0) {
          return {
            left: measured.left,
            top: measured.top,
            width: measured.width,
            height: measured.height,
          };
        }
      }
      return null;
    }

    _applyStageOriginVars(rect) {
      const stage = this.shadowRoot.getElementById('cn-stage');
      const stageWrap = this.shadowRoot.getElementById('cn-stage-wrap');
      if (!stage || !stageWrap) return;

      const wrapRect = stageWrap.getBoundingClientRect();
      const stageSize = parseFloat(stage.style.width) || 460;

      let dx = 0;
      let dy = 24;
      let scale = 0.18;

      if (rect && rect.width > 0 && wrapRect && wrapRect.width > 0) {
        dx = rect.left + rect.width / 2 - (wrapRect.left + wrapRect.width / 2);
        dy = rect.top + rect.height / 2 - (wrapRect.top + wrapRect.height / 2);
        scale = Math.max(0.09, Math.min(0.24, Math.min(rect.width, rect.height) / stageSize));
      }

      stage.style.setProperty('--origin-x', `${dx.toFixed(1)}px`);
      stage.style.setProperty('--origin-y', `${dy.toFixed(1)}px`);
      stage.style.setProperty('--origin-scale', scale.toFixed(3));
    }

    _restoreFocus() {
      if (this._prevFocusEl && typeof this._prevFocusEl.focus === 'function') {
        try {
          this._prevFocusEl.focus({ preventScroll: true });
        } catch (e) {
          // Ignore unfocusable element
        }
      }
    }

    _showBackdropPopover(backdrop) {
      if (backdrop && typeof backdrop.showPopover === 'function') {
        try {
          if (!backdrop.matches(':popover-open')) backdrop.showPopover();
        } catch (e) {
          // Fallback to fixed positioning
        }
      }
    }

    _hideBackdropPopover(backdrop) {
      if (backdrop && typeof backdrop.hidePopover === 'function') {
        try {
          if (backdrop.matches(':popover-open')) backdrop.hidePopover();
        } catch (e) {
          // Ignore if already hidden
        }
      }
    }

    open(originInput) {
      const backdrop = this.shadowRoot.getElementById('cn-backdrop');
      if (this._closeTimer) {
        clearTimeout(this._closeTimer);
        this._closeTimer = null;
        if (backdrop) backdrop.classList.remove('is-closing');
      }
      if (this._isOpen) return;

      this._captureOrigin(originInput);
      this._isOpen = true;
      this._prevFocusEl = document.activeElement;

      const trigger = this.shadowRoot.getElementById('cn-trigger');
      const stage = this.shadowRoot.getElementById('cn-stage');
      if (trigger) {
        trigger.setAttribute('aria-expanded', 'true');
        trigger.classList.add('is-launched');
      }
      if (backdrop) {
        backdrop.classList.remove('is-closing', 'has-grown');
        backdrop.classList.add('is-open');
        backdrop.setAttribute('aria-hidden', 'false');
        this._showBackdropPopover(backdrop);
      }

      this._layoutMolecule(true);
      this._updateReadout(null);

      if (stage) {
        stage.classList.add('no-anim');
        this._applyStageOriginVars(this._lastOriginRect);
        void stage.offsetWidth;
        stage.classList.remove('no-anim');
      }

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (this._isOpen && backdrop) {
            backdrop.classList.add('has-grown');
          }
        });
      });

      const closeBtn = this.shadowRoot.getElementById('cn-close');
      if (closeBtn) {
        setTimeout(() => closeBtn.focus({ preventScroll: true }), 60);
      }
    }

    close() {
      if (!this._isOpen) return;
      this._isOpen = false;
      this._hoveredSiteId = null;

      const backdrop = this.shadowRoot.getElementById('cn-backdrop');
      const trigger = this.shadowRoot.getElementById('cn-trigger');
      const collapseRect = this._getCollapseRect();
      this._applyStageOriginVars(collapseRect);

      const prefersReduced =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (trigger) trigger.setAttribute('aria-expanded', 'false');

      if (prefersReduced) {
        if (backdrop) {
          backdrop.classList.remove('is-open', 'has-grown', 'is-closing');
          backdrop.setAttribute('aria-hidden', 'true');
          this._hideBackdropPopover(backdrop);
        }
        if (trigger) trigger.classList.remove('is-launched');
        this._restoreFocus();
        return;
      }

      if (backdrop) {
        backdrop.classList.remove('has-grown');
        backdrop.classList.add('is-closing');
      }

      setTimeout(() => {
        if (!this._isOpen && trigger) {
          trigger.classList.remove('is-launched');
        }
      }, 170);

      if (this._closeTimer) clearTimeout(this._closeTimer);
      this._closeTimer = setTimeout(() => {
        if (backdrop && !this._isOpen) {
          backdrop.classList.remove('is-open', 'is-closing');
          backdrop.setAttribute('aria-hidden', 'true');
          this._hideBackdropPopover(backdrop);
        }
        this._closeTimer = null;
        this._restoreFocus();
      }, 350);
    }

    toggle(originInput) {
      if (this._isOpen) {
        this.close();
      } else {
        this.open(originInput);
      }
    }

    _syncTriggerVisibility() {
      const dock = this.shadowRoot.getElementById('cn-dock');
      const trigger = this.shadowRoot.getElementById('cn-trigger');
      if (!dock) return;
      const mode = this._positionMode;
      dock.className = `cn-dock cn-dock--${mode}`;
      if (trigger) {
        trigger.classList.toggle('is-icon-only', this.getAttribute('label') === '');
      }
      this._applyDockPosition();
    }

    /* ---------- Draggable floating dock ---------- */

    get _isFloatingMode() {
      const mode = this._positionMode;
      return mode === 'bottom-right' || mode === 'bottom-left';
    }

    get _storageKey() {
      return 'chempanion-network:dock-pos';
    }

    // Saved position is stored as fractions (0-1) of the free space, so it survives resizes.
    _readSavedPosition() {
      try {
        const raw = window.localStorage.getItem(this._storageKey);
        if (!raw) return null;
        const pos = JSON.parse(raw);
        if (pos && Number.isFinite(pos.fx) && Number.isFinite(pos.fy)) {
          return { fx: Math.min(1, Math.max(0, pos.fx)), fy: Math.min(1, Math.max(0, pos.fy)) };
        }
      } catch (e) {
        // Storage unavailable or corrupt: fall back to the default corner
      }
      return null;
    }

    _savePosition(placed) {
      try {
        if (!placed) {
          window.localStorage.removeItem(this._storageKey);
          return;
        }
        const b = placed.bounds;
        const spanX = b.maxX - b.minX;
        const spanY = b.maxY - b.minY;
        const pos = {
          fx: spanX > 0 ? (placed.x - b.minX) / spanX : 0,
          fy: spanY > 0 ? (placed.y - b.minY) / spanY : 0,
        };
        window.localStorage.setItem(this._storageKey, JSON.stringify(pos));
      } catch (e) {
        // Ignore storage failures (private browsing etc.)
      }
    }

    _viewportSize() {
      const de = document.documentElement;
      return {
        vw: (de && de.clientWidth) || window.innerWidth || 1024,
        vh: (de && de.clientHeight) || window.innerHeight || 768,
      };
    }

    // Range the dock's top-left corner may occupy while staying fully on screen.
    _dockBounds(dock) {
      const rect = dock.getBoundingClientRect();
      const { vw, vh } = this._viewportSize();
      const m = vw <= 520 ? 12 : 18;
      return {
        minX: m,
        minY: m,
        maxX: Math.max(m, vw - rect.width - m),
        maxY: Math.max(m, vh - rect.height - m),
        width: rect.width,
      };
    }

    _placeDock(dock, x, y) {
      const b = this._dockBounds(dock);
      const cx = Math.min(b.maxX, Math.max(b.minX, x));
      const cy = Math.min(b.maxY, Math.max(b.minY, y));
      dock.style.left = `${Math.round(cx)}px`;
      dock.style.top = `${Math.round(cy)}px`;
      dock.style.right = 'auto';
      dock.style.bottom = 'auto';
      // Show the hover label on whichever side has more room.
      const onLeftHalf = cx + b.width / 2 < this._viewportSize().vw / 2;
      dock.classList.toggle('cn-dock--pill-right', onLeftHalf);
      dock.classList.toggle('cn-dock--pill-left', !onLeftHalf);
      return { x: cx, y: cy, bounds: b };
    }

    _applyDockPosition() {
      const dock = this.shadowRoot && this.shadowRoot.getElementById('cn-dock');
      if (!dock || (this._drag && this._drag.moved)) return;
      const saved = this._isFloatingMode ? this._readSavedPosition() : null;
      if (!saved) {
        dock.style.left = '';
        dock.style.top = '';
        dock.style.right = '';
        dock.style.bottom = '';
        dock.classList.remove('cn-dock--pill-right', 'cn-dock--pill-left');
        return;
      }
      const b = this._dockBounds(dock);
      this._placeDock(dock, b.minX + saved.fx * (b.maxX - b.minX), b.minY + saved.fy * (b.maxY - b.minY));
    }

    _bindDrag(trigger) {
      const DRAG_THRESHOLD = 6;

      const onMove = (e) => {
        const d = this._drag;
        if (!d || e.pointerId !== d.pointerId) return;
        const dx = e.clientX - d.startX;
        const dy = e.clientY - d.startY;
        if (!d.moved) {
          if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
          d.moved = true;
          d.dock.classList.add('is-dragging');
          try {
            trigger.setPointerCapture(d.pointerId);
          } catch (err) {
            // Pointer capture unsupported: window listeners still track the drag
          }
        }
        e.preventDefault();
        d.last = this._placeDock(d.dock, d.originX + dx, d.originY + dy);
      };

      const onEnd = (e) => {
        const d = this._drag;
        if (!d || e.pointerId !== d.pointerId) return;
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onEnd);
        window.removeEventListener('pointercancel', onEnd);
        this._drag = null;
        if (!d.moved) return;
        d.dock.classList.remove('is-dragging');
        // The click that follows the end of a drag must not open the menu.
        this._suppressClick = true;
        setTimeout(() => {
          this._suppressClick = false;
        }, 0);
        if (d.last) this._savePosition(d.last);
      };

      trigger.addEventListener('pointerdown', (e) => {
        if (!this._isFloatingMode || this._isOpen) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        const dock = this.shadowRoot.getElementById('cn-dock');
        if (!dock) return;
        const rect = dock.getBoundingClientRect();
        this._drag = {
          pointerId: e.pointerId,
          dock,
          startX: e.clientX,
          startY: e.clientY,
          originX: rect.left,
          originY: rect.top,
          moved: false,
          last: null,
        };
        window.addEventListener('pointermove', onMove, { passive: false });
        window.addEventListener('pointerup', onEnd);
        window.addEventListener('pointercancel', onEnd);
      });

      // Keyboard: arrow keys nudge the button (Shift for bigger steps), Home resets to the corner.
      trigger.addEventListener('keydown', (e) => {
        if (!this._isFloatingMode || this._isOpen) return;
        if (e.key === 'Home') {
          e.preventDefault();
          this._savePosition(null);
          this._applyDockPosition();
          return;
        }
        const step = e.shiftKey ? 40 : 10;
        const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
        const mv = moves[e.key];
        if (!mv) return;
        e.preventDefault();
        const dock = this.shadowRoot.getElementById('cn-dock');
        if (!dock) return;
        const rect = dock.getBoundingClientRect();
        this._savePosition(this._placeDock(dock, rect.left + mv[0], rect.top + mv[1]));
      });
    }

    _computeStageGeometry(count) {
      const vw = window.innerWidth || 1024;
      const vh = window.innerHeight || 768;
      const isMobile = vw < 600;
      if (isMobile) {
        const stageSize = Math.max(296, Math.min(vw - 12, vh - 220, 370));
        const bondRadius = Math.max(96, Math.min(126, Math.round(stageSize * 0.345)));
        return { stageSize, bondRadius, atomSize: 58, coreSize: 78, isMobile: true };
      }
      const maxStage = Math.min(vw - 32, vh - 210, 560);
      const stageSize = Math.max(400, maxStage);
      const baseRadius = count > 6 ? Math.round(stageSize * 0.36) : Math.round(stageSize * 0.34);
      const bondRadius = Math.max(145, Math.min(198, baseRadius));
      return { stageSize, bondRadius, atomSize: 78, coreSize: 102, isMobile: false };
    }

    _renderMoleculeContents(animate) {
      const stage = this.shadowRoot.getElementById('cn-stage');
      const readout = this.shadowRoot.getElementById('cn-readout');
      if (!stage) return;

      const backdrop = this.shadowRoot.getElementById('cn-backdrop');
      if (backdrop) backdrop.classList.remove('has-grown');

      this._layoutMolecule(true);

      if (readout) {
        this._updateReadout(null);
      }

      if (animate && backdrop) {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (this._isOpen) backdrop.classList.add('has-grown');
          });
        });
      } else if (backdrop) {
        backdrop.classList.add('has-grown');
      }
    }

    _layoutMolecule(rebuildDom) {
      const stage = this.shadowRoot.getElementById('cn-stage');
      if (!stage) return;
      const sites = Array.isArray(this._manifest.sites) ? this._manifest.sites : DEFAULT_MANIFEST.sites;
      const n = sites.length;
      const geom = this._computeStageGeometry(n);
      const { stageSize, bondRadius, atomSize, coreSize, isMobile } = geom;
      const cx = stageSize / 2;
      const cy = stageSize / 2;

      stage.style.width = `${stageSize}px`;
      stage.style.height = `${stageSize}px`;
      stage.style.setProperty('--atom-size', `${atomSize}px`);
      stage.style.setProperty('--core-size', `${coreSize}px`);

      if (!rebuildDom) {
        // Re-layout cleanly on viewport resize
      }

      const nodes = sites.map((site, idx) => {
        const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / n;
        const x = cx + bondRadius * Math.cos(angle);
        const y = cy + bondRadius * Math.sin(angle);
        const nx = -Math.sin(angle) * 3.8;
        const ny = Math.cos(angle) * 3.8;
        return {
          site,
          idx,
          x,
          y,
          nx,
          ny,
          tx: x - cx,
          ty: y - cy,
          isCurrent: this._isCurrentSite(site),
          color: sanitizeHex(site.color, '#326fa0'),
          glow: sanitizeHex(site.glow, '#60a5fa'),
          safeUrl: sanitizeUrl(site.url),
        };
      });

      const bondsSvg = nodes
        .map((node) => {
          const bondOrder = node.site.bondOrder === 2 ? 2 : 1;
          const bondDelay = node.idx * 45;
          const len = Math.ceil(bondRadius) + 4;
          const lines =
            bondOrder === 2
              ? `<line x1="${(cx + node.nx).toFixed(1)}" y1="${(cy + node.ny).toFixed(1)}" x2="${(node.x + node.nx).toFixed(1)}" y2="${(node.y + node.ny).toFixed(1)}" class="cn-bond-line" data-site-id="${escapeHtml(node.site.id)}" style="--len:${len};--delay:${bondDelay}ms;--bond-glow:${node.glow};" />
                 <line x1="${(cx - node.nx).toFixed(1)}" y1="${(cy - node.ny).toFixed(1)}" x2="${(node.x - node.nx).toFixed(1)}" y2="${(node.y - node.ny).toFixed(1)}" class="cn-bond-line" data-site-id="${escapeHtml(node.site.id)}" style="--len:${len};--delay:${bondDelay + 30}ms;--bond-glow:${node.glow};" />`
              : `<line x1="${cx.toFixed(1)}" y1="${cy.toFixed(1)}" x2="${node.x.toFixed(1)}" y2="${node.y.toFixed(1)}" class="cn-bond-line" data-site-id="${escapeHtml(node.site.id)}" style="--len:${len};--delay:${bondDelay}ms;--bond-glow:${node.glow};" />`;
          const pulseDot = `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4" class="cn-bond-pulse" data-site-id="${escapeHtml(node.site.id)}" style="--tx:${node.tx.toFixed(1)}px;--ty:${node.ty.toFixed(1)}px;fill:${node.glow};" />`;
          return lines + pulseDot;
        })
        .join('');

      const targetAttr = this._linkTarget === '_blank' ? ' target="_blank" rel="noopener noreferrer"' : '';

      const atomHtml = nodes
        .map((node) => {
          const popDelay = 95 + node.idx * 55;
          const currentBadge = node.isCurrent
            ? `<span class="cn-current-pill">Current</span>`
            : '';
          return `
            <a
              href="${node.isCurrent ? '#current-site' : escapeHtml(node.safeUrl)}"
              ${node.isCurrent ? '' : targetAttr}
              class="cn-atom-wrap ${node.isCurrent ? 'is-current' : ''}"
              data-site-id="${escapeHtml(node.site.id)}"
              style="left:${node.x.toFixed(1)}px;top:${node.y.toFixed(1)}px;--tx:${node.tx.toFixed(1)}px;--ty:${node.ty.toFixed(1)}px;--atom-color:${node.color};--atom-glow:${node.glow};--pop-delay:${popDelay}ms;"
              aria-label="${escapeHtml(node.site.name)} — ${escapeHtml(node.site.subtitle)}"
            >
              <span class="cn-atom-sphere">
                <span class="cn-atom-num">${escapeHtml(node.site.atomicNumber || '')}</span>
                <span class="cn-atom-sym">${escapeHtml(node.site.symbol || 'Ch')}</span>
              </span>
              <span class="cn-atom-caption ${isMobile ? 'is-compact' : ''}">
                <span class="cn-atom-name">${escapeHtml(node.site.name)}</span>
                ${currentBadge}
              </span>
            </a>
          `;
        })
        .join('');

      stage.innerHTML = `
        <svg class="cn-bonds-svg" viewBox="0 0 ${stageSize} ${stageSize}" aria-hidden="true">
          ${bondsSvg}
        </svg>
        <div class="cn-core" style="left:${cx.toFixed(1)}px;top:${cy.toFixed(1)}px;">
          <svg class="cn-core-rings" viewBox="0 0 120 120" aria-hidden="true">
            <ellipse cx="60" cy="60" rx="52" ry="20" transform="rotate(-28 60 60)" class="cn-ring-cw" />
            <ellipse cx="60" cy="60" rx="52" ry="20" transform="rotate(28 60 60)" class="cn-ring-ccw" />
          </svg>
          <span class="cn-core-orb">
            <span class="cn-core-title">CHEM</span>
            <span class="cn-core-sub">Network</span>
          </span>
        </div>
        ${atomHtml}
      `;

      const atomEls = stage.querySelectorAll('.cn-atom-wrap');
      atomEls.forEach((el) => {
        const siteId = el.getAttribute('data-site-id');
        const site = nodes.find((nd) => nd.site.id === siteId)?.site || null;
        el.addEventListener('mouseenter', () => this._setHoveredSite(site));
        el.addEventListener('focus', () => this._setHoveredSite(site));
        el.addEventListener('mouseleave', () => this._setHoveredSite(null));
        el.addEventListener('blur', () => this._setHoveredSite(null));
        el.addEventListener('click', (e) => {
          if (site && this._isCurrentSite(site)) {
            e.preventDefault();
            this.close();
          }
        });
      });
    }

    _setHoveredSite(site) {
      const stage = this.shadowRoot.getElementById('cn-stage');
      if (!stage) return;
      const targetId = site ? site.id : null;
      this._hoveredSiteId = targetId;

      stage.querySelectorAll('.cn-bond-line, .cn-bond-pulse').forEach((el) => {
        const match = targetId && el.getAttribute('data-site-id') === targetId;
        el.classList.toggle('is-active', Boolean(match));
      });
      stage.querySelectorAll('.cn-atom-wrap').forEach((el) => {
        const match = targetId && el.getAttribute('data-site-id') === targetId;
        el.classList.toggle('is-active', Boolean(match));
      });
      this._updateReadout(site);
    }

    _updateReadout(site) {
      const readout = this.shadowRoot.getElementById('cn-readout');
      if (!readout) return;
      if (!site) {
        readout.innerHTML = `
          <div class="cn-readout-empty">
            <span>Select any atom in the molecule to launch a site across the <strong>CHEMpanion &amp; Alchemix</strong> network.</span>
          </div>
        `;
        return;
      }
      const isCurrent = this._isCurrentSite(site);
      let domain = '';
      try {
        domain = new URL(site.url).hostname;
      } catch (e) {
        domain = site.url;
      }
      readout.innerHTML = `
        <div class="cn-readout-card">
          <div class="cn-readout-left">
            <div class="cn-readout-head">
              <span class="cn-readout-dot" style="background:${sanitizeHex(site.glow, '#60a5fa')};"></span>
              <span class="cn-readout-name">${escapeHtml(site.name)}</span>
              <span class="cn-readout-domain">${escapeHtml(domain)}</span>
            </div>
            <p class="cn-readout-desc">${escapeHtml(site.description)}</p>
          </div>
          <span class="cn-readout-cta ${isCurrent ? 'is-here' : ''}">
            ${isCurrent ? 'Active Site' : 'Launch &rarr;'}
          </span>
        </div>
      `;
    }

    _render() {
      const mode = this._positionMode;
      const title = escapeHtml((this._manifest && this._manifest.hubTitle) || 'CHEMpanion Network');
      const subtitle = escapeHtml((this._manifest && this._manifest.hubSubtitle) || 'Connected Chemistry Suite');
      const label = escapeHtml(this._triggerLabel);

      this.shadowRoot.innerHTML = `
        <style>
          :host {
            display: contents;
            font-family: 'Inter', system-ui, -apple-system, sans-serif;
          }
          *, *::before, *::after {
            box-sizing: border-box;
          }

          /* Never print the widget (dock, modal or backdrop): it would overlay printed worksheets and puzzles. */
          @media print {
            :host {
              display: none !important;
            }
          }

          /* Trigger Dock */
          .cn-dock {
            position: fixed;
            z-index: var(--cn-dock-z, 2147483640);
            isolation: isolate;
          }
          .cn-dock--bottom-right {
            right: 18px;
            bottom: 18px;
          }
          .cn-dock--bottom-left {
            left: 18px;
            bottom: 18px;
          }
          .cn-dock--bottom-right .cn-trigger,
          .cn-dock--bottom-left .cn-trigger {
            touch-action: none;
            -webkit-user-select: none;
            user-select: none;
            -webkit-touch-callout: none;
          }
          .cn-dock.is-dragging .cn-trigger {
            cursor: grabbing;
            transform: scale(1.06);
            transition: box-shadow 220ms ease, border-color 220ms ease;
          }
          .cn-dock.is-dragging .cn-trigger-pill {
            opacity: 0 !important;
          }
          .cn-dock--inline {
            position: static;
            display: inline-block;
          }
          .cn-dock--modal-only {
            display: none;
          }

          .cn-trigger {
            position: relative;
            width: 62px;
            height: 62px;
            padding: 0;
            border-radius: 9999px;
            border: 1.5px solid rgba(125, 211, 252, 0.42);
            background: radial-gradient(circle at 32% 28%, rgba(35, 84, 120, 0.96) 0%, rgba(15, 23, 42, 0.97) 68%, rgba(8, 13, 26, 0.99) 100%);
            color: #ffffff;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            box-shadow:
              0 14px 32px -6px rgba(15, 23, 42, 0.58),
              0 0 22px -4px rgba(56, 189, 248, 0.38),
              0 0 0 1px rgba(255, 255, 255, 0.1) inset;
            cursor: pointer;
            transition:
              transform 240ms cubic-bezier(0.34, 1.56, 0.64, 1),
              box-shadow 220ms ease,
              border-color 220ms ease,
              opacity 180ms ease;
            font-family: inherit;
            outline: none;
          }
          .cn-trigger::before {
            content: '';
            position: absolute;
            inset: -5px;
            border-radius: 9999px;
            border: 1px solid rgba(125, 211, 252, 0.34);
            opacity: 0.45;
            pointer-events: none;
            animation: cn-aura-pulse 3.4s ease-in-out infinite;
          }
          .cn-trigger:hover,
          .cn-trigger:focus-visible {
            transform: translateY(-2px) scale(1.08);
            border-color: rgba(186, 230, 253, 0.88);
            box-shadow:
              0 18px 36px -6px rgba(15, 23, 42, 0.66),
              0 0 30px rgba(96, 165, 250, 0.55),
              0 0 0 1px rgba(255, 255, 255, 0.22) inset;
          }
          .cn-trigger:active {
            transform: scale(0.95);
          }
          .cn-trigger.is-launched {
            transform: scale(1.28);
            opacity: 0;
            pointer-events: none;
          }

          .cn-mini-holder {
            width: 50px;
            height: 50px;
            display: flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
            pointer-events: none;
            transition: transform 280ms cubic-bezier(0.34, 1.56, 0.64, 1);
          }
          .cn-trigger:hover .cn-mini-holder,
          .cn-trigger:focus-visible .cn-mini-holder {
            transform: scale(1.08);
          }
          .cn-mini-svg {
            width: 100%;
            height: 100%;
            display: block;
            overflow: visible;
          }
          .cn-mini-rotor {
            transform-origin: 32px 32px;
            animation: cn-spin 30s linear infinite;
          }
          .cn-mini-orbit-ring {
            fill: none;
            stroke: rgba(148, 163, 184, 0.2);
            stroke-width: 0.75;
            stroke-dasharray: 2.2 2.4;
          }
          .cn-mini-bond {
            stroke: rgba(186, 230, 253, 0.62);
            stroke-linecap: round;
            transition: stroke 200ms ease;
          }
          .cn-trigger:hover .cn-mini-bond,
          .cn-trigger:focus-visible .cn-mini-bond {
            stroke: rgba(224, 242, 254, 0.92);
          }
          .cn-mini-branch {
            animation: cn-mini-vibrate 2.8s ease-in-out infinite;
            animation-delay: var(--b-delay, 0s);
            transition: transform 260ms cubic-bezier(0.34, 1.56, 0.64, 1);
          }
          .cn-trigger:hover .cn-mini-branch,
          .cn-trigger:focus-visible .cn-mini-branch {
            animation-play-state: paused;
            transform: translate(calc(var(--ux, 0) * 3.1px), calc(var(--uy, 0) * 3.1px));
          }
          .cn-mini-spark {
            opacity: 0.2;
            animation: cn-mini-spark-flow 2.2s ease-in-out infinite;
            animation-delay: var(--s-delay, 0s);
          }
          .cn-mini-core-ring {
            fill: none;
            stroke: rgba(186, 230, 253, 0.62);
            stroke-width: 0.9;
            transform-origin: 32px 32px;
            animation: cn-spin-rev 9s linear infinite;
          }

          .cn-trigger-pill {
            position: absolute;
            top: 50%;
            right: calc(100% + 12px);
            transform: translateY(-50%) translateX(8px);
            padding: 6px 12px;
            border-radius: 9999px;
            background: rgba(15, 23, 42, 0.92);
            border: 1px solid rgba(148, 163, 184, 0.35);
            color: #f8fafc;
            font-size: 11px;
            font-weight: 800;
            letter-spacing: 0.01em;
            white-space: nowrap;
            box-shadow: 0 10px 24px -6px rgba(15, 23, 42, 0.5);
            opacity: 0;
            pointer-events: none;
            transition: opacity 180ms ease, transform 200ms cubic-bezier(0.22, 1, 0.36, 1);
          }
          .cn-dock--bottom-left .cn-trigger-pill,
          .cn-dock--pill-right .cn-trigger-pill {
            right: auto;
            left: calc(100% + 12px);
            transform: translateY(-50%) translateX(-8px);
          }
          .cn-dock--pill-left .cn-trigger-pill {
            left: auto;
            right: calc(100% + 12px);
            transform: translateY(-50%) translateX(8px);
          }
          .cn-trigger:hover .cn-trigger-pill,
          .cn-trigger:focus-visible .cn-trigger-pill {
            opacity: 1;
            transform: translateY(-50%) translateX(0);
          }

          /* Inline trigger layout */
          .cn-dock--inline .cn-trigger {
            width: auto;
            height: 42px;
            padding: 0 14px 0 6px;
            gap: 8px;
          }
          .cn-dock--inline .cn-trigger::before {
            display: none;
          }
          .cn-dock--inline .cn-mini-holder {
            width: 32px;
            height: 32px;
          }
          .cn-dock--inline .cn-trigger-pill {
            position: static;
            transform: none;
            padding: 0;
            background: transparent;
            border: none;
            box-shadow: none;
            opacity: 1;
            font-size: 12px;
          }
          .cn-dock--inline .cn-trigger.is-icon-only {
            width: 44px;
            padding: 0;
          }
          .cn-dock--inline .cn-trigger.is-icon-only .cn-trigger-pill {
            display: none;
          }

          @media (max-width: 520px) {
            .cn-dock--bottom-right { right: 12px; bottom: 12px; }
            .cn-dock--bottom-left { left: 12px; bottom: 12px; }
            .cn-dock--bottom-right .cn-trigger,
            .cn-dock--bottom-left .cn-trigger {
              width: 54px;
              height: 54px;
            }
            .cn-dock--bottom-right .cn-mini-holder,
            .cn-dock--bottom-left .cn-mini-holder {
              width: 44px;
              height: 44px;
            }
            .cn-dock--bottom-right .cn-trigger-pill,
            .cn-dock--bottom-left .cn-trigger-pill {
              display: none;
            }
          }

          /* Modal Overlay */
          .cn-backdrop {
            position: fixed;
            inset: 0;
            margin: 0;
            border: none;
            width: 100%;
            height: 100%;
            max-width: none;
            max-height: none;
            z-index: var(--cn-backdrop-z, 2147483647);
            isolation: isolate;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: space-between;
            padding: 14px;
            background: radial-gradient(circle at 50% 45%, rgba(30, 58, 95, 0.88), rgba(15, 23, 42, 0.94));
            backdrop-filter: blur(12px);
            -webkit-backdrop-filter: blur(12px);
            opacity: 0;
            visibility: hidden;
            pointer-events: none;
            transition: opacity 280ms ease;
          }
          .cn-backdrop::backdrop {
            background: transparent;
          }
          .cn-backdrop.is-open {
            opacity: 1;
            visibility: visible;
            pointer-events: auto;
          }
          .cn-backdrop.is-closing {
            opacity: 0;
            visibility: visible;
            pointer-events: none;
            transition: opacity 320ms ease;
          }

          .cn-topbar {
            width: 100%;
            max-width: 780px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            z-index: 2;
            opacity: 0;
            transform: translateY(-10px);
            transition: opacity 240ms ease 140ms, transform 280ms cubic-bezier(0.22, 1, 0.36, 1) 140ms;
          }
          .cn-backdrop.has-grown .cn-topbar {
            opacity: 1;
            transform: translateY(0);
          }
          .cn-backdrop.is-closing .cn-topbar {
            opacity: 0;
            transform: translateY(-8px);
            transition: opacity 140ms ease 0ms, transform 140ms ease 0ms;
          }
          .cn-heading {
            display: flex;
            align-items: center;
            gap: 10px;
            background: rgba(255, 255, 255, 0.08);
            border: 1px solid rgba(255, 255, 255, 0.14);
            padding: 8px 14px;
            border-radius: 9999px;
            color: #f8fafc;
            min-width: 0;
          }
          .cn-heading-title {
            font-size: 13px;
            font-weight: 800;
            white-space: nowrap;
          }
          .cn-heading-sep {
            color: rgba(255, 255, 255, 0.35);
          }
          .cn-heading-sub {
            font-size: 12px;
            font-weight: 600;
            color: #93c5fd;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }
          @media (max-width: 520px) {
            .cn-heading-sep, .cn-heading-sub {
              display: none;
            }
          }

          .cn-close {
            width: 44px;
            height: 44px;
            border-radius: 9999px;
            border: 1px solid rgba(255, 255, 255, 0.18);
            background: rgba(255, 255, 255, 0.1);
            color: #ffffff;
            font-size: 22px;
            font-weight: 700;
            line-height: 1;
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            transition: background 150ms ease, transform 150ms ease;
            flex-shrink: 0;
          }
          .cn-close:hover {
            background: rgba(255, 255, 255, 0.22);
            transform: scale(1.06);
          }

          /* Stage */
          .cn-stage-wrap {
            flex: 1;
            display: flex;
            align-items: center;
            justify-content: center;
            width: 100%;
            min-height: 0;
          }
          .cn-stage {
            position: relative;
            flex-shrink: 0;
            transform-origin: center center;
            transform: translate3d(var(--origin-x, 0px), var(--origin-y, 24px), 0) scale(var(--origin-scale, 0.16)) rotate(-26deg);
            opacity: 0.4;
            will-change: transform, opacity;
            transition:
              transform 520ms cubic-bezier(0.19, 1, 0.22, 1),
              opacity 220ms ease;
          }
          .cn-stage.no-anim {
            transition: none !important;
          }
          .cn-backdrop.has-grown .cn-stage {
            transform: translate3d(0, 0, 0) scale(1) rotate(0deg);
            opacity: 1;
          }
          .cn-backdrop.is-closing .cn-stage {
            transform: translate3d(var(--origin-x, 0px), var(--origin-y, 24px), 0) scale(var(--origin-scale, 0.16)) rotate(-18deg);
            opacity: 0;
            transition:
              transform 330ms cubic-bezier(0.4, 0, 0.2, 1),
              opacity 260ms ease 50ms;
          }
          .cn-bonds-svg {
            position: absolute;
            inset: 0;
            width: 100%;
            height: 100%;
            overflow: visible;
            pointer-events: none;
          }
          .cn-bond-line {
            stroke: rgba(148, 163, 184, 0.55);
            stroke-width: 2.6;
            stroke-linecap: round;
            stroke-dasharray: var(--len);
            stroke-dashoffset: var(--len);
            transition:
              stroke-dashoffset 360ms cubic-bezier(0.22, 1, 0.36, 1) var(--delay, 0ms),
              stroke 180ms ease,
              stroke-width 180ms ease,
              filter 180ms ease;
          }
          .cn-backdrop.has-grown .cn-bond-line {
            stroke-dashoffset: 0;
          }
          .cn-backdrop.is-closing .cn-bond-line {
            transition: stroke-dashoffset 220ms ease 0ms;
          }
          .cn-bond-line.is-active {
            stroke: var(--bond-glow, #60a5fa);
            stroke-width: 3.4;
            filter: drop-shadow(0 0 6px var(--bond-glow, #60a5fa));
          }

          .cn-bond-pulse {
            opacity: 0;
            transform: translate(0, 0);
            filter: drop-shadow(0 0 6px currentColor);
          }
          .cn-bond-pulse.is-active {
            opacity: 1;
            animation: cn-electron-travel 850ms ease-in-out infinite alternate;
          }

          /* Central Nucleus Core */
          .cn-core {
            position: absolute;
            width: var(--core-size, 96px);
            height: var(--core-size, 96px);
            transform: translate(-50%, -50%) scale(0.78);
            opacity: 0.7;
            display: flex;
            align-items: center;
            justify-content: center;
            transition: transform 360ms cubic-bezier(0.34, 1.56, 0.64, 1), opacity 220ms ease;
            z-index: 2;
          }
          .cn-backdrop.has-grown .cn-core {
            transform: translate(-50%, -50%) scale(1);
            opacity: 1;
          }
          .cn-core-rings {
            position: absolute;
            inset: -14%;
            width: 128%;
            height: 128%;
            pointer-events: none;
          }
          .cn-ring-cw {
            fill: none;
            stroke: rgba(128, 181, 198, 0.45);
            stroke-width: 1.5;
            stroke-dasharray: 6 4;
            transform-origin: 60px 60px;
            animation: cn-spin 16s linear infinite;
          }
          .cn-ring-ccw {
            fill: none;
            stroke: rgba(96, 165, 250, 0.35);
            stroke-width: 1.4;
            transform-origin: 60px 60px;
            animation: cn-spin-rev 22s linear infinite;
          }
          .cn-core-orb {
            width: 100%;
            height: 100%;
            border-radius: 9999px;
            background: radial-gradient(circle at 32% 28%, #dbeafe 0%, #6da5c0 24%, #2d6388 64%, #0f172a 100%);
            border: 2px solid rgba(191, 219, 254, 0.45);
            box-shadow: 0 0 36px rgba(50, 111, 160, 0.65), 0 12px 24px rgba(0, 0, 0, 0.45);
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            color: #ffffff;
            text-align: center;
            user-select: none;
          }
          .cn-core-title {
            font-size: 16px;
            font-weight: 900;
            letter-spacing: -0.02em;
            line-height: 1.05;
          }
          .cn-core-sub {
            font-size: 10px;
            font-weight: 700;
            color: #e0f2fe;
            opacity: 0.9;
          }

          /* Satellite Atoms */
          .cn-atom-wrap {
            position: absolute;
            width: var(--atom-size, 76px);
            transform: translate(calc(-50% - var(--tx, 0px) * 0.76), calc(-50% - var(--ty, 0px) * 0.76)) scale(0.36);
            opacity: 0.2;
            display: flex;
            flex-direction: column;
            align-items: center;
            text-decoration: none;
            color: #ffffff;
            cursor: pointer;
            z-index: 3;
            transition:
              transform 440ms cubic-bezier(0.22, 1.25, 0.36, 1) var(--pop-delay, 0ms),
              opacity 240ms ease var(--pop-delay, 0ms);
            outline: none;
          }
          .cn-backdrop.has-grown .cn-atom-wrap {
            transform: translate(-50%, -50%) scale(1);
            opacity: 1;
          }
          .cn-backdrop.has-grown .cn-atom-wrap.is-active,
          .cn-backdrop.has-grown .cn-atom-wrap:hover,
          .cn-backdrop.has-grown .cn-atom-wrap:focus-visible {
            z-index: 6;
            transform: translate(-50%, -50%) scale(1.1);
            transition-delay: 0ms;
          }
          .cn-backdrop.is-closing .cn-atom-wrap {
            transition: transform 260ms cubic-bezier(0.4, 0, 0.2, 1) 0ms, opacity 220ms ease 0ms;
          }

          .cn-atom-sphere {
            position: relative;
            width: var(--atom-size, 76px);
            height: var(--atom-size, 76px);
            border-radius: 9999px;
            background: radial-gradient(circle at 32% 28%, rgba(255, 255, 255, 0.92) 0%, var(--atom-glow) 22%, var(--atom-color) 64%, #0f172a 100%);
            border: 2px solid rgba(255, 255, 255, 0.42);
            box-shadow: 0 10px 24px rgba(0, 0, 0, 0.45), 0 0 20px -2px var(--atom-color);
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            transition: box-shadow 180ms ease, border-color 180ms ease;
          }
          .cn-atom-wrap.is-active .cn-atom-sphere,
          .cn-atom-wrap:hover .cn-atom-sphere,
          .cn-atom-wrap:focus-visible .cn-atom-sphere {
            border-color: #ffffff;
            box-shadow: 0 14px 30px rgba(0, 0, 0, 0.55), 0 0 32px 2px var(--atom-glow);
          }
          .cn-atom-wrap.is-current .cn-atom-sphere {
            box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.9), 0 10px 24px rgba(0, 0, 0, 0.45);
          }

          .cn-atom-num {
            position: absolute;
            top: 9px;
            right: 12px;
            font-size: 9px;
            font-weight: 800;
            color: rgba(255, 255, 255, 0.85);
            font-family: ui-monospace, monospace;
          }
          .cn-atom-sym {
            font-size: 23px;
            font-weight: 900;
            line-height: 1;
            text-shadow: 0 2px 6px rgba(15, 23, 42, 0.55);
          }

          .cn-atom-caption {
            margin-top: 6px;
            padding: 3px 9px;
            border-radius: 9999px;
            background: rgba(15, 23, 42, 0.82);
            border: 1px solid rgba(255, 255, 255, 0.16);
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35);
            display: inline-flex;
            align-items: center;
            gap: 5px;
            white-space: nowrap;
            pointer-events: none;
          }
          .cn-atom-caption.is-compact {
            padding: 2px 7px;
          }
          .cn-atom-name {
            font-size: 11px;
            font-weight: 800;
            color: #f8fafc;
          }
          .cn-atom-caption.is-compact .cn-atom-name {
            font-size: 10px;
          }
          .cn-current-pill {
            font-size: 9px;
            font-weight: 800;
            padding: 1px 5px;
            border-radius: 9999px;
            background: rgba(16, 185, 129, 0.22);
            color: #6ee7b7;
            border: 1px solid rgba(16, 185, 129, 0.45);
          }

          @media (max-width: 599px) {
            .cn-core-title { font-size: 13px; }
            .cn-core-sub { font-size: 9px; }
            .cn-atom-sym { font-size: 18px; }
            .cn-atom-num { top: 6px; right: 9px; font-size: 8px; }
          }

          /* Bottom Info Readout */
          .cn-readout {
            width: 100%;
            max-width: 620px;
            height: 82px;
            flex-shrink: 0;
            z-index: 2;
            opacity: 0;
            transform: translateY(10px);
            transition: opacity 240ms ease 180ms, transform 280ms cubic-bezier(0.22, 1, 0.36, 1) 180ms;
          }
          .cn-backdrop.has-grown .cn-readout {
            opacity: 1;
            transform: translateY(0);
          }
          .cn-backdrop.is-closing .cn-readout {
            opacity: 0;
            transform: translateY(8px);
            transition: opacity 140ms ease 0ms, transform 140ms ease 0ms;
          }
          .cn-readout-empty {
            width: 100%;
            height: 100%;
            display: flex;
            align-items: center;
            justify-content: center;
            background: rgba(15, 23, 42, 0.65);
            border: 1px solid rgba(255, 255, 255, 0.12);
            border-radius: 16px;
            padding: 12px 18px;
            text-align: center;
            font-size: 12px;
            font-weight: 600;
            line-height: 1.4;
            color: #cbd5e1;
          }
          .cn-readout-card {
            width: 100%;
            height: 100%;
            background: rgba(15, 23, 42, 0.85);
            border: 1px solid rgba(255, 255, 255, 0.18);
            border-radius: 16px;
            padding: 12px 16px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
          }
          .cn-readout-left {
            min-width: 0;
          }
          .cn-readout-head {
            display: flex;
            align-items: center;
            gap: 8px;
            flex-wrap: wrap;
          }
          .cn-readout-dot {
            width: 9px;
            height: 9px;
            border-radius: 9999px;
            flex-shrink: 0;
          }
          .cn-readout-name {
            font-size: 14px;
            font-weight: 900;
            color: #ffffff;
          }
          .cn-readout-domain {
            font-size: 11px;
            font-weight: 700;
            font-family: ui-monospace, monospace;
            color: #93c5fd;
          }
          .cn-readout-desc {
            margin: 4px 0 0;
            font-size: 12px;
            color: #cbd5e1;
            line-height: 1.35;
            display: -webkit-box;
            -webkit-line-clamp: 2;
            -webkit-box-orient: vertical;
            overflow: hidden;
          }
          @media (max-width: 520px) {
            .cn-readout {
              height: 88px;
            }
          }
          .cn-readout-cta {
            padding: 7px 12px;
            border-radius: 10px;
            background: rgba(50, 111, 160, 0.45);
            border: 1px solid rgba(147, 197, 253, 0.4);
            color: #ffffff;
            font-size: 11px;
            font-weight: 800;
            white-space: nowrap;
            flex-shrink: 0;
          }
          .cn-readout-cta.is-here {
            background: rgba(16, 185, 129, 0.25);
            border-color: rgba(16, 185, 129, 0.5);
            color: #6ee7b7;
          }

          @keyframes cn-spin {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
          @keyframes cn-spin-rev {
            from { transform: rotate(360deg); }
            to { transform: rotate(0deg); }
          }
          @keyframes cn-aura-pulse {
            0%, 100% { transform: scale(1); opacity: 0.42; }
            50% { transform: scale(1.1); opacity: 0.14; }
          }
          @keyframes cn-mini-vibrate {
            0%, 100% { transform: translate(0px, 0px); }
            50% { transform: translate(calc(var(--ux, 0) * 1.7px), calc(var(--uy, 0) * 1.7px)); }
          }
          @keyframes cn-mini-spark-flow {
            0% { opacity: 0; transform: translate(0px, 0px) scale(0.75); }
            35% { opacity: 0.95; }
            85% { opacity: 0.9; transform: translate(var(--sx, 0px), var(--sy, 0px)) scale(1.05); }
            100% { opacity: 0; transform: translate(var(--sx, 0px), var(--sy, 0px)) scale(0.7); }
          }
          @keyframes cn-electron-travel {
            from { transform: translate(0, 0); }
            to { transform: translate(var(--tx, 0px), var(--ty, 0px)); }
          }

          @media (prefers-reduced-motion: reduce) {
            .cn-trigger::before,
            .cn-mini-rotor,
            .cn-mini-branch,
            .cn-mini-spark,
            .cn-mini-core-ring,
            .cn-ring-cw,
            .cn-ring-ccw,
            .cn-bond-pulse.is-active {
              animation: none !important;
            }
            .cn-trigger,
            .cn-mini-holder,
            .cn-mini-branch,
            .cn-trigger-pill,
            .cn-stage,
            .cn-bond-line,
            .cn-atom-wrap,
            .cn-core,
            .cn-topbar,
            .cn-readout,
            .cn-backdrop {
              transition-duration: 0.01ms !important;
              transition-delay: 0ms !important;
            }
          }
        </style>

        <div id="cn-dock" class="cn-dock cn-dock--${escapeHtml(mode)}">
          <button
            id="cn-trigger"
            type="button"
            class="cn-trigger ${this.getAttribute('label') === '' ? 'is-icon-only' : ''}"
            aria-expanded="false"
            aria-haspopup="dialog"
            aria-label="${label}"
          >
            <span id="cn-mini-holder" class="cn-mini-holder">
              ${this._buildMiniMoleculeSvg()}
            </span>
            <span id="cn-trigger-label" class="cn-trigger-pill">${label}</span>
          </button>
        </div>

        <div
          id="cn-backdrop"
          class="cn-backdrop"
          popover="manual"
          role="dialog"
          aria-modal="true"
          aria-hidden="true"
          aria-labelledby="cn-title"
        >
          <div class="cn-topbar">
            <div class="cn-heading">
              <span aria-hidden="true">⚛️</span>
              <span id="cn-title" class="cn-heading-title">${title}</span>
              <span class="cn-heading-sep">&bull;</span>
              <span id="cn-subtitle" class="cn-heading-sub">${subtitle}</span>
            </div>
            <button id="cn-close" type="button" class="cn-close" aria-label="Close network menu">
              &times;
            </button>
          </div>

          <div id="cn-stage-wrap" class="cn-stage-wrap">
            <div id="cn-stage" class="cn-stage"></div>
          </div>

          <div id="cn-readout" class="cn-readout"></div>
        </div>
      `;

      const trigger = this.shadowRoot.getElementById('cn-trigger');
      const closeBtn = this.shadowRoot.getElementById('cn-close');
      const backdrop = this.shadowRoot.getElementById('cn-backdrop');

      if (trigger) {
        trigger.addEventListener('click', (e) => {
          if (this._suppressClick) {
            e.preventDefault();
            e.stopPropagation();
            this._suppressClick = false;
            return;
          }
          this.open(trigger);
        });
        this._bindDrag(trigger);
      }
      this._applyDockPosition();
      if (closeBtn) closeBtn.addEventListener('click', () => this.close());
      if (backdrop) {
        backdrop.addEventListener('click', (e) => {
          if (e.target === backdrop || e.target.id === 'cn-stage-wrap' || e.target.id === 'cn-stage') {
            this.close();
          }
        });
      }
    }
  }

  customElements.define('chempanion-network', ChempanionNetwork);
})();
