import React from 'react';
import htm from 'htm';

const html = htm.bind(React.createElement);
const inks = [
  { color: '#1e293b', label: 'Black ink' },
  { color: '#1d4ed8', label: 'Blue ink' },
  { color: '#dc2626', label: 'Red ink' },
  { color: '#15803d', label: 'Green ink' }
];
const highlights = [
  { color: '#fef08a', className: 'highlight-yellow', label: 'Yellow highlighter' },
  { color: '#bae6fd', className: 'highlight-blue', label: 'Blue highlighter' },
  { color: '#fbcfe8', className: 'highlight-pink', label: 'Pink highlighter' },
  { color: '#bbf7d0', className: 'highlight-green', label: 'Green highlighter' }
];

export default function Toolbar({
  editing, page, activeInk, onUndo, onRedo, onInk, onHighlight, onPaperStyle,
  onEdit, onSave, onCancel
}) {
  return html`
    <div className="toolbar" aria-label="Apple Pencil toolbar">
      <div id="editOnlyTools" className=${`toolbar-group ${!editing || page?.isFullHtml ? 'hidden' : ''}`} style=${{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <div className="toolbar-group">
          <button className="tool" onClick=${onUndo} title="Undo">↶ Undo</button>
          <button className="tool" onClick=${onRedo} title="Redo">↷ Redo</button>
        </div>
        <div className="toolbar-group"><span className="tool-label">Ink</span>
          ${inks.map(ink => html`
            <button
              className=${`swatch ${activeInk === ink.color ? 'active' : ''}`}
              style=${{ background: ink.color }}
              onMouseDown=${event => event.preventDefault()}
              onClick=${() => onInk(ink.color)}
              title=${ink.label}
              aria-label=${ink.label}
              aria-pressed=${activeInk === ink.color}
            ></button>
          `)}
        </div>
        <div className="toolbar-group"><span className="tool-label">Highlight</span>
          ${highlights.map(highlight => html`
            <button className="swatch" style=${{ background: highlight.color }} onMouseDown=${event => event.preventDefault()} onClick=${() => onHighlight(highlight.className)} title=${highlight.label} aria-label=${highlight.label}></button>
          `)}
        </div>
        <div className="toolbar-group">
          <select className="tool" value=${page?.paperStyle || 'lined'} onChange=${event => onPaperStyle(event.target.value)} aria-label="Paper style">
            <option value="lined">Lined</option><option value="dotted">Dotted</option><option value="plain">Plain</option>
          </select>
        </div>
      </div>
      <button className="tool" onClick=${() => window.print()}>Print / PDF</button>
      <div className="toolbar-right">
        <span className=${`mode-pill ${editing ? 'edit' : 'view'}`}>${editing ? '✏️ Editing' : '👁 View Only'}</span>
        ${editing
          ? html`<button className="btn small success" onClick=${onSave}>💾 Save</button><button className="btn small" onClick=${onCancel}>Cancel</button>`
          : html`<button className="btn small primary" onClick=${onEdit}>✏️ Edit Page</button>`}
      </div>
    </div>
  `;
}
