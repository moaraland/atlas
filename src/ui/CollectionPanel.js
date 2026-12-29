import { RARITY } from '../constants.js';
import { JOURNAL_UI_TEXT } from '../data/poeticPhrases.js';
import { toRoman } from '../core/VeilsAndLight.js';
import { exitPointerLockSafe } from '../core/InputManager.js';

const MAX_VISIBLE_ITEMS = 60;
const CLEARED_NOTICE_MS = 3000;

function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function renderListItems(entries) {
  return entries
    .map((item) => {
      const cfg = RARITY[item.rarity] || RARITY.comum;
      return `
        <li>
          <span class="collection-item-name" style="color:${cfg.color}">◆ ${escapeHtml(item.name)}</span>
          <span class="collection-item-rarity">${cfg.label}</span>
        </li>`;
    })
    .join('');
}

export class CollectionPanel {
  constructor(root, bus, state, journal) {
    this.bus = bus;
    this.state = state;
    this.journal = journal;
    this.visible = false;
    this.confirmingClear = false;
    this.clearedNoticeVisible = false;
    this._clearedTimer = null;

    this.el = document.createElement('div');
    this.el.className = 'collection-panel';
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-modal', 'false');
    this.el.setAttribute('aria-label', 'coleção');
    this.el.tabIndex = -1;

    this.el.innerHTML = `
      <div class="collection-header">
        <div class="collection-title-row">
          <h2>${JOURNAL_UI_TEXT.title}</h2>
          <button
            type="button"
            class="collection-close"
            aria-label="fechar coleção"
            title="fechar (C ou Esc)"
          >×</button>
        </div>
        <p class="collection-subtitle">${JOURNAL_UI_TEXT.subtitle}</p>
        <div class="collection-summary">
          <span class="collection-veil">
            ${JOURNAL_UI_TEXT.furthestVeilLabel} · <strong data-furthest-veil>I</strong>
          </span>
          <span class="collection-totals">
            <span class="c-comum" data-total-comum>◆ 0</span>
            <span class="c-raro" data-total-raro>◆ 0</span>
            <span class="c-epica" data-total-epica>◆ 0</span>
          </span>
        </div>
      </div>
      <div class="collection-body" data-collection-body></div>
      <div class="collection-footer" data-collection-footer></div>
      <p class="collection-credit">
        trilha:
        <a href="https://stellardrone.bandcamp.com/album/light-years" target="_blank" rel="noopener noreferrer">“Ultra Deep Field” — Stellardrone</a><br />
        Light Years · CC BY 3.0 / CC BY 4.0<br />
        mapas planetários: NASA / JPL-Caltech / USGS
      </p>
    `;
    root.appendChild(this.el);

    this.closeBtn = this.el.querySelector('.collection-close');
    this.furthestVeilEl = this.el.querySelector('[data-furthest-veil]');
    this.totalComumEl = this.el.querySelector('[data-total-comum]');
    this.totalRaroEl = this.el.querySelector('[data-total-raro]');
    this.totalEpicaEl = this.el.querySelector('[data-total-epica]');
    this.bodyEl = this.el.querySelector('[data-collection-body]');
    this.footerEl = this.el.querySelector('[data-collection-footer]');

    this.closeBtn.addEventListener('click', () => this.close());
    this.el.addEventListener('click', (e) => e.stopPropagation());
    this.el.addEventListener('keydown', (e) => this._onKeyDown(e));

    bus.on('action-collection', () => this.toggle());
    bus.on('ui-panel-opened', (panel) => {
      if (panel !== 'collection' && this.visible) this.close();
    });
    bus.on('canvas-click', () => {
      if (this.visible) this.close();
    });
    bus.on('action-escape', () => {
      if (!this.visible) return;
      if (this.confirmingClear) {
        this._cancelClearConfirm(true);
      } else {
        this.close();
      }
    });
    bus.on('relic-collected', () => {
      if (this.visible) this._renderData();
    });
    bus.on('veil-changed', () => {
      if (this.visible) this._renderData();
    });
  }

  _onKeyDown(e) {
    if (!this.visible || !this.confirmingClear || e.code !== 'Tab') return;
    const cancelBtn = this.footerEl.querySelector('.collection-cancel-btn');
    const confirmBtn = this.footerEl.querySelector('.collection-confirm-btn');
    if (!cancelBtn || !confirmBtn) return;

    e.preventDefault();
    if (document.activeElement === cancelBtn) {
      confirmBtn.focus();
    } else {
      cancelBtn.focus();
    }
  }

  toggle() {
    if (this.visible) {
      this.close();
    } else {
      this.open();
    }
  }

  open() {
    this.visible = true;
    this.confirmingClear = false;
    this.bus.emit('ui-panel-opened', 'collection');
    exitPointerLockSafe();
    this._renderAll();
    this.el.classList.add('visible');
  }

  close() {
    if (!this.visible) return;
    this.visible = false;
    this.confirmingClear = false;
    this.el.classList.remove('visible');
  }

  _renderAll() {
    this._renderData();
  }

  _renderData() {
    const snap = this.journal
      ? this.journal.getSnapshot()
      : {
          furthestVeil: this.state.veil,
          counts: { ...this.state.counts },
          sessionDiscoveries: this.state.collectedLog,
          priorDiscoveries: [],
          persistent: false,
        };

    const displayVeil = Math.max(snap.furthestVeil, this.state.veil);
    this.furthestVeilEl.textContent = toRoman(displayVeil);
    this.totalComumEl.textContent = `◆ ${snap.counts.comum}`;
    this.totalRaroEl.textContent = `◆ ${snap.counts.raro}`;
    this.totalEpicaEl.textContent = `◆ ${snap.counts.epica}`;

    const sessionList = [...snap.sessionDiscoveries].reverse().slice(0, MAX_VISIBLE_ITEMS);
    const remaining = Math.max(0, MAX_VISIBLE_ITEMS - sessionList.length);
    const priorList = [...snap.priorDiscoveries].reverse().slice(0, remaining);

    if (sessionList.length === 0 && priorList.length === 0) {
      this.bodyEl.innerHTML = `<p class="collection-empty">${JOURNAL_UI_TEXT.empty}</p>`;
    } else if (sessionList.length > 0 && priorList.length > 0) {
      this.bodyEl.innerHTML = `
        <div class="collection-group-label">${JOURNAL_UI_TEXT.groupCurrent}</div>
        <ul>${renderListItems(sessionList)}</ul>
        <div class="collection-group-label">${JOURNAL_UI_TEXT.groupPrior}</div>
        <ul>${renderListItems(priorList)}</ul>
      `;
    } else {
      const onlyList = sessionList.length > 0 ? sessionList : priorList;
      this.bodyEl.innerHTML = `<ul>${renderListItems(onlyList)}</ul>`;
    }

    if (!this.confirmingClear) {
      this._renderFooter();
    }
  }

  _renderFooter() {
    if (this.confirmingClear) {
      this.footerEl.setAttribute('data-trap-tab', 'true');
      this.footerEl.innerHTML = `
        <span class="collection-confirm-text">${JOURNAL_UI_TEXT.confirmQuestion}</span>
        <span class="collection-confirm-actions">
          <button type="button" class="collection-btn collection-cancel-btn">${JOURNAL_UI_TEXT.confirmCancel}</button>
          <button type="button" class="collection-btn collection-confirm-btn">${JOURNAL_UI_TEXT.confirmAccept}</button>
        </span>
      `;
      const cancelBtn = this.footerEl.querySelector('.collection-cancel-btn');
      const confirmBtn = this.footerEl.querySelector('.collection-confirm-btn');
      cancelBtn.addEventListener('click', () => this._cancelClearConfirm(true));
      confirmBtn.addEventListener('click', () => this._confirmClear());
      cancelBtn.focus();
      return;
    }

    this.footerEl.removeAttribute('data-trap-tab');
    const isPersistent = this.journal ? this.journal.isPersistent() : false;
    const canClear = this.journal ? this.journal.hasClearableMemory(this.state.veil) : false;

    let statusHtml = '<span class="collection-status"></span>';
    if (this.clearedNoticeVisible) {
      statusHtml = `<span class="collection-status is-cleared">${JOURNAL_UI_TEXT.clearedNotice}</span>`;
    } else if (!isPersistent) {
      statusHtml = `<span class="collection-status">${JOURNAL_UI_TEXT.fallbackNotice}</span>`;
    }

    const disabledAttrs = canClear
      ? ''
      : `disabled aria-disabled="true" title="${JOURNAL_UI_TEXT.clearDisabledReason}"`;

    this.footerEl.innerHTML = `
      ${statusHtml}
      <button type="button" class="collection-btn collection-clear-btn" ${disabledAttrs}>
        ${JOURNAL_UI_TEXT.clearButton}
      </button>
    `;

    const clearBtn = this.footerEl.querySelector('.collection-clear-btn');
    clearBtn.addEventListener('click', () => {
      if (clearBtn.disabled) return;
      this.confirmingClear = true;
      this._renderFooter();
    });
  }

  _cancelClearConfirm(restoreFocus = false) {
    this.confirmingClear = false;
    this._renderFooter();
    if (restoreFocus) {
      const clearBtn = this.footerEl.querySelector('.collection-clear-btn');
      if (clearBtn && !clearBtn.disabled) {
        clearBtn.focus();
      } else {
        this.closeBtn.focus();
      }
    }
  }

  _confirmClear() {
    if (this.journal) {
      this.journal.clear(this.state.veil);
    }
    this.confirmingClear = false;
    this.clearedNoticeVisible = true;
    clearTimeout(this._clearedTimer);
    this._clearedTimer = setTimeout(() => {
      this.clearedNoticeVisible = false;
      if (this.visible && !this.confirmingClear) {
        this._renderFooter();
      }
    }, CLEARED_NOTICE_MS);

    this._renderAll();
    this.closeBtn.focus();
  }
}
