import React, { useEffect, useRef } from 'react';
import htm from 'htm';
import { ensureNotePages } from '../noteUtils.js';

const html = htm.bind(React.createElement);

export default function NoteEditor({
  note, page, pageIndex, editing, sections, canvasRef, frameRef,
  title, section,
  onCanvasInput,
  onTitle, onSection, onAddSection, onDeleteSection, onSelectPage,
  onAddPage, onPastePage, onDeletePage
}) {
  const resizeObserverRef = useRef(null);
  const pages = ensureNotePages(note);

  function onFrameLoad(event) {
    const frame = event.currentTarget;
    const doc = frame.contentDocument;
    const body = doc?.body;
    if (!doc?.documentElement || !body) return;
    if (editing) body.setAttribute('contenteditable', 'true');
    else body.removeAttribute('contenteditable');
    body.removeEventListener('input', onCanvasInput);
    body.addEventListener('input', onCanvasInput);
    resizeObserverRef.current?.disconnect();
    const resize = () => {
      frame.style.height = `${Math.max(1080, doc.documentElement.scrollHeight, body.scrollHeight + 80)}px`;
    };
    resizeObserverRef.current = new ResizeObserver(resize);
    resizeObserverRef.current.observe(doc.documentElement);
    resizeObserverRef.current.observe(body);
    resize();
  }

  useEffect(() => () => resizeObserverRef.current?.disconnect(), []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !page || page.isFullHtml) return;
    canvas.innerHTML = window.DOMPurify
      ? window.DOMPurify.sanitize(page.bodyHtml || '', {
        ADD_TAGS: ['s', 'u', 'span', 'div', 'br', 'b', 'i', 'strong', 'em', 'p'],
        ADD_ATTR: ['style', 'class', 'contenteditable']
      })
      : page.bodyHtml || '';
    canvas.classList.toggle('is-editing', editing);
    if (editing) canvas.setAttribute('contenteditable', 'true');
    else canvas.removeAttribute('contenteditable');
  }, [note?.id, page?.id, page?.isFullHtml, editing, canvasRef]);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || !page?.isFullHtml) return;
    frame.srcdoc = page.fullHtml || buildStandaloneHtml(page);
  }, [note?.id, page?.id, page?.isFullHtml, frameRef]);

  useEffect(() => {
    const body = frameRef.current?.contentDocument?.body;
    if (!body || !page?.isFullHtml) return;
    if (editing) body.setAttribute('contenteditable', 'true');
    else body.removeAttribute('contenteditable');
    body.removeEventListener('input', onCanvasInput);
    body.addEventListener('input', onCanvasInput);
    return () => body.removeEventListener('input', onCanvasInput);
  }, [editing, page?.id, page?.isFullHtml, onCanvasInput, frameRef]);

  return html`
    <${React.Fragment}>
      <div className="note-meta">
        <input id="activeTitle" aria-label="Note title" placeholder="Note title" value=${title} disabled=${!editing} onInput=${event => onTitle(event.target.value)} />
        <div className="section-controls">
          <select aria-label="Note section" value=${section} disabled=${!editing} onChange=${event => onSection(event.target.value)}>
            ${sections.map(section => html`<option value=${section}>${section}</option>`)}
          </select>
          ${editing ? html`
            <button className="btn small" onClick=${onAddSection} title="Add new section">＋ Section</button>
            <button className="btn small danger" onClick=${onDeleteSection} title="Delete current section">🗑️ Section</button>
          ` : null}
        </div>
      </div>
      <div className=${`pages-bar ${note ? '' : 'hidden'}`}>
        <div className="pages-tabs">
          ${pages.map((_, index) => html`
            <button className=${`page-tab ${index === pageIndex ? 'active' : ''}`} onClick=${() => onSelectPage(index)}>Page ${index + 1}</button>
          `)}
        </div>
        <div className="pages-actions">
          <select className="tool" aria-label="Jump to page" value=${pageIndex} onChange=${event => onSelectPage(Number(event.target.value))}>
            ${pages.map((_, index) => html`<option value=${index}>Page ${index + 1} of ${pages.length}</option>`)}
          </select>
          <button className="btn small primary" onClick=${onAddPage} title="Add a new page to this note">＋ Add Page</button>
          <button className="btn small" onClick=${onPastePage} title="Add a new page from HTML code">＋ Paste HTML Page</button>
          ${pages.length > 1 ? html`<button className="btn small danger" onClick=${onDeletePage} title="Delete current page">🗑️ Page</button>` : null}
        </div>
      </div>
      <div className="canvas-wrap">
        <article className=${`paper-sheet ${page?.paperStyle || 'lined'} ${page?.isFullHtml ? 'full-html' : ''}`}>
          <div id="noteCanvas" ref=${canvasRef} onInput=${onCanvasInput} className=${`handwriting ${page?.isFullHtml ? 'hidden' : ''}`} spellCheck="false"></div>
          <iframe
            id="fullHtmlFrame"
            ref=${frameRef}
            className=${page?.isFullHtml ? '' : 'hidden'}
            title="Standalone HTML note"
            sandbox="allow-same-origin"
            onLoad=${onFrameLoad}
          ></iframe>
        </article>
      </div>
    </${React.Fragment}>
  `;
}
