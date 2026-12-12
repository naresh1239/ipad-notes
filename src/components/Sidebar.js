import React from 'react';
import htm from 'htm';

const html = htm.bind(React.createElement);

function formatDate(value) {
  const date = new Date(value || '');
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString();
}

export default function Sidebar({
  notes, sections, activeNoteId, loading, search, sectionFilter, open,
  onSearch, onFilter, onDashboard, onCreate, onPaste, onSelect, onDelete
}) {
  const visibleNotes = notes.filter(note => {
    const matchesSection = sectionFilter === 'ALL' || (note.tag || 'General') === sectionFilter;
    return matchesSection && `${note.title} ${note.tag || ''}`.toLowerCase().includes(search.trim().toLowerCase());
  });

  return html`
    <aside className=${`sidebar ${open ? 'open' : ''}`}>
      <div className="sidebar-head">
        <div className="sidebar-title"><span>My Notes</span><button className="btn small" onClick=${onDashboard}>All notes</button></div>
        <div className="sidebar-actions">
          <button className="btn" onClick=${onCreate}>＋ New Blank Note</button>
          <button className="btn" onClick=${onPaste}>＋ Paste HTML Note</button>
        </div>
        <div style=${{ display: 'flex', gap: '6px', marginBottom: '8px' }}>
          <select className="search" style=${{ padding: '7px 8px' }} value=${sectionFilter} onChange=${event => onFilter(event.target.value)} aria-label="Filter by section">
            <option value="ALL">All Sections</option>
            ${sections.map(section => html`<option value=${section}>${section}</option>`)}
          </select>
        </div>
        <input className="search" type="search" placeholder="Search notes..." value=${search} onInput=${event => onSearch(event.target.value)} />
      </div>
      <div className="notes-list">
        ${loading
          ? html`<p className="hint" style=${{ padding: '10px' }}>Loading notes...</p>`
          : !notes.length
            ? html`<p className="hint" style=${{ padding: '10px' }}>No notes yet. Create a blank note to get started.</p>`
            : !visibleNotes.length
              ? html`<p className="hint" style=${{ padding: '10px' }}>No notes match your filter.</p>`
              : visibleNotes.map(note => {
                const pageCount = Array.isArray(note.pages) && note.pages.length ? note.pages.length : 1;
                return html`
                  <div className="note-item-wrap">
                    <button className=${`note-item ${note.id === activeNoteId ? 'active' : ''}`} onClick=${() => onSelect(note.id)}>
                      <span className="tag">${note.tag || 'General'}</span>
                      <span className="page-count-pill">${pageCount} ${pageCount === 1 ? 'page' : 'pages'}</span>
                      <strong>${note.title}</strong>
                      <small>${formatDate(note.updatedAt)}</small>
                    </button>
                    <button className="note-del-btn" title="Delete note" aria-label="Delete note" onClick=${event => onDelete(event, note.id)}>🗑️</button>
                  </div>
                `;
              })}
      </div>
      <div className="sidebar-footer">Notes open in <b>View Only</b> mode. Use <b>+ Add Page</b> to add extra pages inside any note.</div>
    </aside>
  `;
}
