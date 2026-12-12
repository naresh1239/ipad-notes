import React from 'react';
import htm from 'htm';

const html = htm.bind(React.createElement);

export default function PasteModal({
  open, mode, title, section, sections, source,
  onTitle, onSection, onSource, onClose, onSubmit
}) {
  const appendPage = mode === 'append-page';
  return html`
    <div className=${`modal-backdrop ${open ? 'open' : ''}`} role="dialog" aria-modal="true" aria-labelledby="pasteHeading">
      <div className="modal">
        <h2 id="pasteHeading">${appendPage ? 'Add New Page from HTML Code' : 'Paste or Import HTML Note'}</h2>
        <div className=${`form-grid ${appendPage ? 'hidden' : ''}`}>
          <label className="field">Note title<input placeholder="e.g. SQL Joins" value=${title} onInput=${event => onTitle(event.target.value)} /></label>
          <label className="field">Section
            <select value=${section} onChange=${event => onSection(event.target.value)}>
              ${sections.map(value => html`<option value=${value}>${value}</option>`)}
            </select>
          </label>
        </div>
        <label className="field">HTML Content<textarea placeholder="Paste HTML note content here..." value=${source} onInput=${event => onSource(event.target.value)}></textarea></label>
        <div className="modal-actions">
          <button className="btn" onClick=${onClose}>Cancel</button>
          <button className="btn primary" onClick=${onSubmit}>${appendPage ? 'Add Page' : 'Import Note'}</button>
        </div>
      </div>
    </div>
  `;
}
