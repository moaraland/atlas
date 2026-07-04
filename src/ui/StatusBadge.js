export class StatusBadge {
  constructor(root, bus) {
    this.el = document.createElement('div');
    this.el.className = 'status-badge';
    this.el.textContent = '● desorientado';
    root.appendChild(this.el);

    bus.on('disoriented-start', () => this.el.classList.add('visible'));
    bus.on('disoriented-end', () => this.el.classList.remove('visible'));
  }
}
