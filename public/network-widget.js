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
        bondOrder: 1,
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

      this._onOpenEvent = () => this.open();
      this._onCloseEvent = () => this.close();
      this._onToggleEvent = () => this.toggle();
      this._onKeyDown = (e) => {
        if (this._isOpen && e.key === 'Escape') {
          e.preventDefault();
          this.close();
        }
      };
      this._onResize = () => {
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
          if (titleEl) titleEl.textContent = data.hubTitle || 'CHEMpanion Network';
          if (subEl) subEl.textContent = data.hubSubtitle || 'Connected Chemistry Suite';
          if (labelEl) labelEl.textContent = this.getAttribute('label') || data.hubTitle || 'CHEMpanion Network';
          if (this._isOpen) {
            this._renderMoleculeContents(true);
          }
        }
      } catch (e) {
        // Fallback inline manifest remains active cleanly
      }
    }

    open() {
      if (this._isOpen) return;
      this._isOpen = true;
      this._prevFocusEl = document.activeElement;
      const backdrop = this.shadowRoot.getElementById('cn-backdrop');
      const trigger = this.shadowRoot.getElementById('cn-trigger');
      if (trigger) trigger.setAttribute('aria-expanded', 'true');
      if (backdrop) {
        backdrop.classList.add('is-open');
        backdrop.setAttribute('aria-hidden', 'false');
      }
      this._renderMoleculeContents(true);
      const closeBtn = this.shadowRoot.getElementById('cn-close');
      if (closeBtn) {
        setTimeout(() => closeBtn.focus({ preventScroll: true }), 40);
      }
    }

    close() {
      if (!this._isOpen) return;
      this._isOpen = false;
      this._hoveredSiteId = null;
      const backdrop = this.shadowRoot.getElementById('cn-backdrop');
      const trigger = this.shadowRoot.getElementById('cn-trigger');
      if (trigger) trigger.setAttribute('aria-expanded', 'false');
      if (backdrop) {
        backdrop.classList.remove('is-open', 'has-grown');
        backdrop.setAttribute('aria-hidden', 'true');
      }
      if (this._prevFocusEl && typeof this._prevFocusEl.focus === 'function') {
        try {
          this._prevFocusEl.focus({ preventScroll: true });
        } catch (e) {
          // Ignore unfocusable element
        }
      }
    }

    toggle() {
      if (this._isOpen) {
        this.close();
      } else {
        this.open();
      }
    }

    _syncTriggerVisibility() {
      const dock = this.shadowRoot.getElementById('cn-dock');
      if (!dock) return;
      const mode = this._positionMode;
      dock.className = `cn-dock cn-dock--${mode}`;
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

      const sites = Array.isArray(this._manifest.sites) ? this._manifest.sites : DEFAULT_MANIFEST.sites;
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
              style="left:${node.x.toFixed(1)}px;top:${node.y.toFixed(1)}px;--atom-color:${node.color};--atom-glow:${node.glow};--pop-delay:${popDelay}ms;"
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
            Select any atom in the molecule to launch a site across the <strong>CHEMpanion &amp; Alchemix</strong> network.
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

          /* Trigger Dock */
          .cn-dock {
            position: fixed;
            z-index: 45;
          }
          .cn-dock--bottom-right {
            right: 16px;
            bottom: 16px;
          }
          .cn-dock--bottom-left {
            left: 16px;
            bottom: 16px;
          }
          .cn-dock--inline {
            position: static;
            display: inline-block;
          }
          .cn-dock--modal-only {
            display: none;
          }

          .cn-trigger {
            display: inline-flex;
            align-items: center;
            gap: 10px;
            height: 48px;
            padding: 0 16px 0 8px;
            border-radius: 9999px;
            border: 1px solid rgba(148, 163, 184, 0.35);
            background: linear-gradient(135deg, rgba(15, 23, 42, 0.94), rgba(35, 84, 120, 0.94));
            color: #ffffff;
            box-shadow: 0 12px 28px -6px rgba(15, 23, 42, 0.45), 0 0 0 1px rgba(255,255,255,0.08) inset;
            cursor: pointer;
            transition: transform 180ms ease, box-shadow 180ms ease, border-color 180ms ease;
            font-family: inherit;
          }
          .cn-trigger:hover {
            transform: translateY(-2px);
            border-color: rgba(128, 181, 198, 0.75);
            box-shadow: 0 16px 34px -6px rgba(35, 84, 120, 0.65), 0 0 18px rgba(96, 165, 250, 0.35);
          }
          .cn-trigger:active {
            transform: scale(0.97);
          }
          .cn-trigger-node {
            position: relative;
            width: 34px;
            height: 34px;
            display: flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
          }
          .cn-trigger-orbit {
            position: absolute;
            inset: 0;
            width: 34px;
            height: 34px;
            animation: cn-spin 12s linear infinite;
          }
          .cn-trigger:hover .cn-trigger-orbit {
            animation-duration: 5s;
          }
          .cn-trigger-core {
            width: 14px;
            height: 14px;
            border-radius: 9999px;
            background: radial-gradient(circle at 32% 30%, #ffffff 0%, #80b5c6 35%, #326fa0 80%);
            box-shadow: 0 0 10px rgba(96, 165, 250, 0.9);
          }
          .cn-trigger-text {
            font-size: 12px;
            font-weight: 800;
            letter-spacing: 0.01em;
            white-space: nowrap;
          }

          @media (max-width: 479px) {
            .cn-dock--bottom-right { right: 12px; bottom: 12px; }
            .cn-dock--bottom-left { left: 12px; bottom: 12px; }
            .cn-trigger {
              height: 44px;
              padding: 0 12px 0 6px;
              gap: 7px;
            }
            .cn-trigger-text {
              font-size: 11px;
            }
          }

          /* Modal Overlay */
          .cn-backdrop {
            position: fixed;
            inset: 0;
            z-index: 99999;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: space-between;
            padding: 14px;
            background: radial-gradient(circle at 50% 45%, rgba(30, 58, 95, 0.88), rgba(15, 23, 42, 0.94));
            backdrop-filter: blur(12px);
            -webkit-backdrop-filter: blur(12px);
            opacity: 0;
            pointer-events: none;
            transition: opacity 220ms ease;
          }
          .cn-backdrop.is-open {
            opacity: 1;
            pointer-events: auto;
          }

          .cn-topbar {
            width: 100%;
            max-width: 780px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            z-index: 2;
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
              stroke-dashoffset 320ms cubic-bezier(0.22, 1, 0.36, 1) var(--delay, 0ms),
              stroke 180ms ease,
              stroke-width 180ms ease,
              filter 180ms ease;
          }
          .cn-backdrop.has-grown .cn-bond-line {
            stroke-dashoffset: 0;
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
            transform: translate(-50%, -50%) scale(0.75);
            opacity: 0;
            display: flex;
            align-items: center;
            justify-content: center;
            transition: transform 280ms cubic-bezier(0.34, 1.56, 0.64, 1), opacity 200ms ease;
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
            transform: translate(-50%, -50%) scale(0);
            opacity: 0;
            display: flex;
            flex-direction: column;
            align-items: center;
            text-decoration: none;
            color: #ffffff;
            cursor: pointer;
            z-index: 3;
            transition:
              transform 360ms cubic-bezier(0.34, 1.56, 0.64, 1) var(--pop-delay, 0ms),
              opacity 220ms ease var(--pop-delay, 0ms);
            outline: none;
          }
          .cn-backdrop.has-grown .cn-atom-wrap {
            transform: translate(-50%, -50%) scale(1);
            opacity: 1;
          }
          .cn-atom-wrap.is-active,
          .cn-atom-wrap:hover,
          .cn-atom-wrap:focus-visible {
            z-index: 6;
            transform: translate(-50%, -50%) scale(1.1);
            transition-delay: 0ms;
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
            z-index: 2;
          }
          .cn-readout-empty {
            background: rgba(15, 23, 42, 0.65);
            border: 1px solid rgba(255, 255, 255, 0.12);
            border-radius: 16px;
            padding: 12px 16px;
            text-align: center;
            font-size: 12px;
            font-weight: 600;
            color: #cbd5e1;
          }
          .cn-readout-card {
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
            line-height: 1.4;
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
          @keyframes cn-electron-travel {
            from { transform: translate(0, 0); }
            to { transform: translate(var(--tx, 0px), var(--ty, 0px)); }
          }

          @media (prefers-reduced-motion: reduce) {
            .cn-trigger-orbit,
            .cn-ring-cw,
            .cn-ring-ccw,
            .cn-bond-pulse.is-active {
              animation: none !important;
            }
            .cn-bond-line,
            .cn-atom-wrap,
            .cn-core,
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
            class="cn-trigger"
            aria-expanded="false"
            aria-haspopup="dialog"
            aria-label="${label}"
          >
            <span class="cn-trigger-node">
              <svg class="cn-trigger-orbit" viewBox="0 0 36 36" aria-hidden="true">
                <ellipse cx="18" cy="18" rx="15" ry="6.5" transform="rotate(-30 18 18)" fill="none" stroke="rgba(128,181,198,0.75)" stroke-width="1.3" stroke-dasharray="4 3" />
                <ellipse cx="18" cy="18" rx="15" ry="6.5" transform="rotate(30 18 18)" fill="none" stroke="rgba(96,165,250,0.6)" stroke-width="1.2" />
              </svg>
              <span class="cn-trigger-core"></span>
            </span>
            <span id="cn-trigger-label" class="cn-trigger-text">${label}</span>
          </button>
        </div>

        <div
          id="cn-backdrop"
          class="cn-backdrop"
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

      if (trigger) trigger.addEventListener('click', () => this.open());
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
