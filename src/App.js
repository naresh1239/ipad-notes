import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import htm from 'htm';
import {
  loadVault,
  observeAuth,
  removeNote,
  removeSectionAndMoveNotes,
  saveNote,
  saveSections,
  signInOwner,
  signOutOwner
} from './firebase.js';
import {
  buildStandaloneHtml,
  ensureNotePages,
  parsePastedHtml,
  sanitizeNoteHtml,
  scopeNoteCss,
  serializeStandaloneHtml
} from './noteUtils.js';
import Topbar from './components/Topbar.js';
import Sidebar from './components/Sidebar.js';
import Toolbar from './components/Toolbar.js';
import NoteEditor from './components/NoteEditor.js';
import PasteModal from './components/PasteModal.js';

const html = htm.bind(React.createElement);
const DEFAULT_SECTIONS = ['SQL', 'Java', 'DSA', 'Web Dev', 'General'];

function App() {
  const [user, setUser] = useState(null);
  const [notes, setNotes] = useState([]);
  const [sections, setSections] = useState(DEFAULT_SECTIONS);
  const [loading, setLoading] = useState(true);
  const [activeNoteId, setActiveNoteId] = useState(null);
  const [titleDraft, setTitleDraft] = useState('');
  const [sectionDraft, setSectionDraft] = useState('General');
  const [pageIndex, setPageIndex] = useState(0);
  const [editing, setEditing] = useState(false);
  const [view, setView] = useState('editor');
  const [status, setStatus] = useState({ text: '🔒 Locked', state: '' });
  const [toast, setToast] = useState('');
  const [activeInk, setActiveInk] = useState('#1e293b');
  const [search, setSearch] = useState('');
  const [sectionFilter, setSectionFilter] = useState('ALL');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [modal, setModal] = useState({ open: false, mode: 'new-note', title: '', section: 'General', source: '' });
  const [installPrompt, setInstallPrompt] = useState(null);
  const canvasRef = useRef(null);
  const frameRef = useRef(null);
  const pageRef = useRef(null);
  const editingRef = useRef(editing);
  const backupRef = useRef(null);
  const historyRef = useRef([]);
  const historyIndexRef = useRef(-1);
  const toastTimerRef = useRef(null);
  const activeNote = notes.find(note => note.id === activeNoteId) || notes[0] || null;
  const pages = useMemo(() => ensureNotePages(activeNote), [activeNote]);
  const page = pages[pageIndex] || pages[0] || null;
  pageRef.current = page;
  editingRef.current = editing;

  useEffect(() => {
    setTitleDraft(activeNote?.title || '');
    setSectionDraft(activeNote?.tag || 'General');
  }, [activeNoteId]);

  function showToast(message) {
    setToast(message);
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(''), 2600);
  }

  function setSyncStatus(text, state = '') {
    setStatus({ text, state });
  }

  function reportFirestoreError(action, error) {
    console.error(`Firestore ${action} error:`, error);
    setSyncStatus('⚠️ Access Denied / Error', 'err');
    showToast(`Firestore ${action} failed. Make sure you are signed in with the authorized owner Gmail.`);
  }

  useEffect(() => {
    let active = true;
    const unsubscribe = observeAuth(async signedInUser => {
      if (!active) return;
      setUser(signedInUser);
      if (!signedInUser) {
        setNotes([]);
        setActiveNoteId(null);
        setPageIndex(0);
        setEditing(false);
        setLoading(false);
        setSyncStatus('🔒 Locked');
        return;
      }

      setLoading(true);
      setSyncStatus('Loading Vault...');
      try {
        const vault = await loadVault();
        if (!active) return;
        const nextSections = [...new Set([...vault.sections, ...vault.notes.map(note => note.tag).filter(Boolean), 'General'])];
        setNotes(vault.notes);
        setSections(nextSections);
        setActiveNoteId(current => vault.notes.some(note => note.id === current) ? current : vault.notes[0]?.id || null);
        setPageIndex(0);
        setSyncStatus('☁️ Private Synced', 'ok');
      } catch (error) {
        if (!active) return;
        console.error('Firestore load error:', error);
        setSyncStatus('⚠️ Unauthorized Account', 'err');
        showToast('Access denied: This Gmail account is not authorized in Firestore Rules.');
        setNotes([]);
        setActiveNoteId(null);
      } finally {
        if (active) setLoading(false);
      }
      setEditing(false);
    });

    const beforeInstall = event => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const installed = () => {
      setInstallPrompt(null);
      showToast('iPad Notes Studio installed.');
    };
    window.addEventListener('beforeinstallprompt', beforeInstall);
    window.addEventListener('appinstalled', installed);
    return () => {
      active = false;
      unsubscribe();
      window.removeEventListener('beforeinstallprompt', beforeInstall);
      window.removeEventListener('appinstalled', installed);
      clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const styleElement = document.getElementById('customNoteStyles');
    if (styleElement) styleElement.textContent = page && !page.isFullHtml ? scopeNoteCss(page.customCss || '') : '';
  }, [page]);

  function getCurrentBodyHtml() {
    if (pageRef.current?.isFullHtml) {
      const doc = frameRef.current?.contentDocument;
      return doc?.body?.innerHTML || '';
    }
    return sanitizeNoteHtml(canvasRef.current?.innerHTML || '');
  }

  function getCurrentStandaloneHtml() {
    const doc = frameRef.current?.contentDocument;
    return doc?.body ? serializeStandaloneHtml(doc) : page?.fullHtml || '';
  }

  function saveCurrentPageInto(note) {
    const currentPage = ensureNotePages(note)[pageIndex];
    if (!currentPage) return;
    currentPage.bodyHtml = getCurrentBodyHtml();
    if (currentPage.isFullHtml) currentPage.fullHtml = getCurrentStandaloneHtml();
  }

  function resetHistory() {
    const current = pageRef.current?.isFullHtml
      ? frameRef.current?.contentDocument?.body?.innerHTML || ''
      : sanitizeNoteHtml(canvasRef.current?.innerHTML || '');
    historyRef.current = [current];
    historyIndexRef.current = 0;
  }

  function onCanvasInput() {
    if (!editingRef.current) return;
    const value = getCurrentBodyHtml();
    const history = historyRef.current;
    if (history[historyIndexRef.current] !== value) {
      historyRef.current = history.slice(0, historyIndexRef.current + 1).concat(value);
      historyIndexRef.current = historyRef.current.length - 1;
    }
  }

  function applyHistory(index) {
    if (index < 0 || index >= historyRef.current.length) return;
    historyIndexRef.current = index;
    if (page?.isFullHtml) {
      const body = frameRef.current?.contentDocument?.body;
      if (body) body.innerHTML = historyRef.current[index];
    } else if (canvasRef.current) {
      canvasRef.current.innerHTML = historyRef.current[index];
      canvasRef.current.focus();
    }
  }

  function activeEditBackup() {
    backupRef.current = activeNote ? JSON.parse(JSON.stringify(activeNote)) : null;
  }

  function discardCurrentEdits() {
    if (backupRef.current) {
      const restored = backupRef.current;
      setNotes(current => current.map(note => note.id === restored.id ? restored : note));
      setTitleDraft(restored.title || '');
      setSectionDraft(restored.tag || 'General');
    }
    exitEditMode();
  }

  function enterEditMode() {
    if (!activeNote || !page) return;
    activeEditBackup();
    setEditing(true);
    requestAnimationFrame(() => {
      if (page.isFullHtml) frameRef.current?.contentDocument?.body?.focus();
      else canvasRef.current?.focus();
      resetHistory();
    });
  }

  function exitEditMode() {
    setEditing(false);
    backupRef.current = null;
  }

  function cancelEditMode() {
    if (backupRef.current) {
      const restored = backupRef.current;
      setNotes(current => current.map(note => note.id === restored.id ? restored : note));
      setTitleDraft(restored.title || '');
      setSectionDraft(restored.tag || 'General');
    }
    exitEditMode();
    showToast('Changes discarded.');
  }

  async function persistNote(note, action = 'save note') {
    setSyncStatus('Syncing...');
    try {
      await saveNote(note);
      setSyncStatus('☁️ Private Synced', 'ok');
      return true;
    } catch (error) {
      reportFirestoreError(action, error);
      return false;
    }
  }

  async function saveAndExitEditMode() {
    if (!activeNote || !page) return;
    const updated = JSON.parse(JSON.stringify(activeNote));
    const updatedPage = ensureNotePages(updated)[pageIndex];
    updatedPage.bodyHtml = getCurrentBodyHtml();
    if (updatedPage.isFullHtml) updatedPage.fullHtml = getCurrentStandaloneHtml();
    updated.title = titleDraft.trim() || 'Untitled Note';
    updated.tag = sectionDraft || 'General';
    updated.updatedAt = new Date().toISOString();
    if (!await persistNote(updated)) return;
    setNotes(current => current.map(note => note.id === updated.id ? updated : note));
    exitEditMode();
    showToast('Note & pages saved privately!');
  }

  async function handleSignIn() {
    try {
      await signInOwner();
    } catch (error) {
      console.error('Login error:', error);
      showToast(`Google Sign-In failed: ${error.message || ''}`);
    }
  }

  async function handleSignOut() {
    if (editing && !window.confirm('Unsaved changes will be lost. Sign out anyway?')) return;
    try {
      await signOutOwner();
      showToast('Signed out & locked.');
    } catch (error) {
      console.error('Sign out error:', error);
      showToast(`Sign out failed: ${error.message || ''}`);
    }
  }

  async function handleInstall() {
    if (!installPrompt) {
      showToast('In Chrome, use the install icon in the address bar or ⋮ → Install App.');
      return;
    }
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  }

  function selectNote(id) {
    if (editing && !window.confirm('You are currently editing a note. Discard unsaved changes and switch?')) return;
    if (editing) discardCurrentEdits();
    setActiveNoteId(id);
    setPageIndex(0);
    setEditing(false);
    setView('editor');
    if (window.innerWidth <= 820) setSidebarOpen(false);
  }

  function showDashboard() {
    if (editing && !window.confirm('Discard unsaved changes and open All Notes?')) return;
    if (editing) discardCurrentEdits();
    setView('dashboard');
    if (window.innerWidth <= 820) setSidebarOpen(false);
  }

  function selectPage(index) {
    if (!activeNote || index < 0 || index >= pages.length || index === pageIndex) return;
    if (editing) {
      const updated = JSON.parse(JSON.stringify(activeNote));
      saveCurrentPageInto(updated);
      setNotes(current => current.map(note => note.id === updated.id ? updated : note));
    }
    setPageIndex(index);
    requestAnimationFrame(resetHistory);
  }

  async function addNewPageToNote() {
    if (loading) { showToast('Wait for Firestore to finish loading.'); return; }
    if (!activeNote) return;
    const updated = JSON.parse(JSON.stringify(activeNote));
    const notePages = ensureNotePages(updated);
    if (editing) saveCurrentPageInto(updated);
    notePages.push({
      id: `page-${Date.now()}`,
      paperStyle: page?.paperStyle || 'lined',
      bodyHtml: `<div class="note-block indent">Page ${notePages.length + 1} notes...</div>`,
      customCss: '',
      isFullHtml: false,
      fullHtml: ''
    });
    updated.updatedAt = new Date().toISOString();
    if (!await persistNote(updated)) return;
    setNotes(current => current.map(note => note.id === updated.id ? updated : note));
    setPageIndex(notePages.length - 1);
    backupRef.current = JSON.parse(JSON.stringify(updated));
    if (!editing) {
      setEditing(true);
      requestAnimationFrame(() => {
        canvasRef.current?.focus();
        resetHistory();
      });
    }
    showToast(`Page ${notePages.length} added & synced!`);
  }

  async function deleteCurrentPage() {
    if (loading) { showToast('Wait for Firestore to finish loading.'); return; }
    if (!activeNote || pages.length <= 1) {
      showToast('A note must have at least 1 page.');
      return;
    }
    if (!window.confirm(`Delete Page ${pageIndex + 1} permanently?`)) return;
    const updated = JSON.parse(JSON.stringify(activeNote));
    const notePages = ensureNotePages(updated);
    notePages.splice(pageIndex, 1);
    updated.updatedAt = new Date().toISOString();
    if (!await persistNote(updated)) return;
    setNotes(current => current.map(note => note.id === updated.id ? updated : note));
    setPageIndex(Math.max(0, pageIndex - 1));
    showToast('Page deleted.');
  }

  function createBlankNote() {
    if (loading) { showToast('Wait for Firestore to finish loading.'); return; }
    if (editing && !window.confirm('Discard unsaved changes on current note?')) return;
    const now = Date.now();
    const note = {
      id: `note-${now}`,
      title: 'Untitled Note',
      tag: 'General',
      updatedAt: new Date().toISOString(),
      pages: [{
        id: `page-${now}-1`,
        paperStyle: 'lined',
        bodyHtml: '<div class="note-block title-line">New Note</div><div class="note-block indent">Write your notes here...</div>',
        customCss: '',
        isFullHtml: false,
        fullHtml: ''
      }]
    };
    persistNote(note).then(saved => {
      if (!saved) return;
      setNotes(current => [note, ...current]);
      setSections(current => current.includes('General') ? current : [...current, 'General']);
      setActiveNoteId(note.id);
      setTitleDraft(note.title);
      setSectionDraft(note.tag);
      setPageIndex(0);
      setView('editor');
      setEditing(false);
      requestAnimationFrame(() => {
        setEditing(true);
        backupRef.current = JSON.parse(JSON.stringify(note));
        requestAnimationFrame(resetHistory);
        requestAnimationFrame(() => document.getElementById('activeTitle')?.focus());
      });
    });
  }

  function openPasteModal(mode) {
    if (mode === 'append-page' && !activeNote) mode = 'new-note';
    setModal({
      open: true,
      mode,
      title: '',
      section: sections.includes(activeNote?.tag) ? activeNote.tag : 'General',
      source: ''
    });
  }

  async function importHtml() {
    if (loading) { showToast('Wait for Firestore to finish loading.'); return; }
    const source = modal.source.trim();
    if (!source) { showToast('Paste the HTML note content first.'); return; }
    const imported = parsePastedHtml(source);
    const pageData = {
      id: `page-${Date.now()}`,
      paperStyle: 'lined',
      ...imported
    };

    if (modal.mode === 'append-page' && activeNote) {
      const updated = JSON.parse(JSON.stringify(activeNote));
      const notePages = ensureNotePages(updated);
      if (editing) saveCurrentPageInto(updated);
      notePages.push(pageData);
      updated.updatedAt = new Date().toISOString();
      if (!await persistNote(updated)) return;
      setNotes(current => current.map(note => note.id === updated.id ? updated : note));
      setPageIndex(notePages.length - 1);
      setEditing(false);
      setModal(current => ({ ...current, open: false }));
      showToast(`Page ${notePages.length} added & saved privately!`);
      return;
    }

    const now = Date.now();
    const newNote = {
      id: `note-${now}`,
      title: modal.title.trim() || 'Imported Note',
      tag: modal.section || 'General',
      updatedAt: new Date().toISOString(),
      pages: [pageData]
    };
    if (!await persistNote(newNote)) return;
    setNotes(current => [newNote, ...current]);
    setSections(current => current.includes(newNote.tag) ? current : [...current, newNote.tag]);
    setActiveNoteId(newNote.id);
    setTitleDraft(newNote.title);
    setSectionDraft(newNote.tag);
    setPageIndex(0);
    setEditing(false);
    setView('editor');
    setModal(current => ({ ...current, open: false }));
    showToast('HTML note imported & saved privately.');
  }

  async function addSection() {
    if (loading) { showToast('Wait for Firestore to finish loading.'); return; }
    const name = window.prompt('Enter new section name:');
    if (!name?.trim()) return;
    const clean = name.trim();
    if (!sections.includes(clean)) {
      const next = [...sections, clean];
      try {
        await saveSections(next);
        setSections(next);
      } catch (error) {
        reportFirestoreError('save sections', error);
        return;
      }
    }
    setSectionDraft(clean);
    showToast(`Section "${clean}" added.`);
  }

  async function deleteCurrentSection() {
    if (loading) { showToast('Wait for Firestore to finish loading.'); return; }
    const currentSection = activeNote?.tag || 'General';
    if (currentSection === 'General') {
      showToast('"General" section cannot be deleted.');
      return;
    }
    if (!window.confirm(`Delete section "${currentSection}"? Notes in this section will move to "General".`)) return;
    const affectedNotes = notes.filter(note => note.tag === currentSection).map(note => ({
      ...note,
      tag: 'General',
      updatedAt: new Date().toISOString()
    }));
    const nextSections = sections.filter(section => section !== currentSection);
    try {
      await removeSectionAndMoveNotes(nextSections, affectedNotes);
    } catch (error) {
      reportFirestoreError('delete section', error);
      return;
    }
    setNotes(current => current.map(note => {
      const changed = affectedNotes.find(item => item.id === note.id);
      return changed || note;
    }));
    setSections(nextSections);
    if (sectionDraft === currentSection) setSectionDraft('General');
    setSyncStatus('☁️ Private Synced', 'ok');
    showToast(`Section "${currentSection}" deleted.`);
  }

  async function deleteNote(event, id) {
    event.stopPropagation();
    if (loading) { showToast('Wait for Firestore to finish loading.'); return; }
    const target = notes.find(note => note.id === id);
    if (!target || !window.confirm(`Delete note "${target.title}" permanently?`)) return;
    try {
      await removeNote(id);
    } catch (error) {
      reportFirestoreError('delete note', error);
      return;
    }
    const remaining = notes.filter(note => note.id !== id);
    setNotes(remaining);
    if (activeNoteId === id) {
      setActiveNoteId(remaining[0]?.id || null);
      setPageIndex(0);
      setEditing(false);
    }
    setSyncStatus('☁️ Private Synced', 'ok');
    showToast('Note deleted.');
  }

  function applyInk(color) {
    if (!editing) { showToast('Click "Edit Page" first.'); return; }
    setActiveInk(color);
    const canvas = canvasRef.current;
    if (!canvas || page?.isFullHtml) return;
    const selection = window.getSelection();
    const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
    const hasCanvasSelection = Boolean(
      range && !selection.isCollapsed
      && (canvas.contains(range.commonAncestorContainer) || range.commonAncestorContainer === canvas)
    );
    if (hasCanvasSelection) {
      document.execCommand('styleWithCSS', false, true);
      const applied = document.execCommand('foreColor', false, color);
      if (!applied) {
        const span = document.createElement('span');
        span.style.color = color;
        try { range.surroundContents(span); }
        catch {
          const fragment = range.extractContents();
          span.appendChild(fragment);
          range.insertNode(span);
        }
      }
    } else {
      canvas.focus();
      document.execCommand('styleWithCSS', false, true);
      document.execCommand('foreColor', false, color);
    }
    canvas.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function applyHighlight(className) {
    if (!editing) { showToast('Click "Edit Page" first.'); return; }
    const canvas = canvasRef.current;
    const selection = window.getSelection();
    const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
    if (!canvas || !range || selection.isCollapsed || !canvas.contains(range.commonAncestorContainer)) {
      showToast('Select text on the note first.');
      return;
    }
    const span = document.createElement('span');
    span.className = className;
    try { range.surroundContents(span); }
    catch {
      const fragment = range.extractContents();
      span.appendChild(fragment);
      range.insertNode(span);
    }
    selection.removeAllRanges();
    canvas.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function changePaperStyle(style) {
    if (!activeNote || !page) return;
    const safeStyle = ['lined', 'dotted', 'plain'].includes(style) ? style : 'lined';
    const updated = JSON.parse(JSON.stringify(activeNote));
    ensureNotePages(updated)[pageIndex].paperStyle = safeStyle;
    setNotes(current => current.map(note => note.id === updated.id ? updated : note));
  }

  function formatDate(value) {
    const date = new Date(value || '');
    return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString();
  }

  const paperPage = page || {
    id: 'empty',
    paperStyle: 'lined',
    bodyHtml: loading ? '<div class="note-block">Loading notes...</div>' : '<div class="note-block">No notes yet. Create a blank note to get started.</div>',
    customCss: '',
    isFullHtml: false,
    fullHtml: buildStandaloneHtml({ bodyHtml: '', customCss: '' })
  };

  return html`
    <${React.Fragment}>
      <${Topbar}
        status=${status}
        user=${user}
        onSignIn=${handleSignIn}
        onSignOut=${handleSignOut}
        onInstall=${handleInstall}
        onToggleSidebar=${() => setSidebarOpen(value => !value)}
      />
      ${user
        ? html`
          <div className="workspace">
            <${Sidebar}
              notes=${notes}
              sections=${sections}
              activeNoteId=${activeNoteId}
              loading=${loading}
              search=${search}
              sectionFilter=${sectionFilter}
              open=${sidebarOpen}
              onSearch=${setSearch}
              onFilter=${setSectionFilter}
              onDashboard=${showDashboard}
              onCreate=${createBlankNote}
              onPaste=${() => openPasteModal('new-note')}
              onSelect=${selectNote}
              onDelete=${deleteNote}
            />
            <main className="main">
              <section className=${`main ${view === 'editor' ? '' : 'hidden'}`} aria-label="Note editor">
                <${Toolbar}
                  editing=${editing}
                  page=${paperPage}
                  activeInk=${activeInk}
                  onUndo=${() => applyHistory(historyIndexRef.current - 1)}
                  onRedo=${() => applyHistory(historyIndexRef.current + 1)}
                  onInk=${applyInk}
                  onHighlight=${applyHighlight}
                  onPaperStyle=${changePaperStyle}
                  onEdit=${enterEditMode}
                  onSave=${saveAndExitEditMode}
                  onCancel=${cancelEditMode}
                />
                <${NoteEditor}
                  note=${activeNote}
                  page=${paperPage}
                  pageIndex=${pageIndex}
                  editing=${editing}
                  sections=${sections}
                  title=${titleDraft}
                  section=${sectionDraft}
                  canvasRef=${canvasRef}
                  frameRef=${frameRef}
                  onCanvasInput=${onCanvasInput}
                  onTitle=${setTitleDraft}
                  onSection=${setSectionDraft}
                  onAddSection=${addSection}
                  onDeleteSection=${deleteCurrentSection}
                  onSelectPage=${selectPage}
                  onAddPage=${addNewPageToNote}
                  onPastePage=${() => openPasteModal('append-page')}
                  onDeletePage=${deleteCurrentPage}
                />
              </section>
              <section className=${`dashboard ${view === 'dashboard' ? '' : 'hidden'}`} aria-label="All notes">
                <h2>All iPad Notes</h2>
                <p>${notes.length} private note${notes.length === 1 ? '' : 's'} synced in Firebase Firestore.</p>
                <div className="dashboard-grid">
                  ${notes.length
                    ? notes.map(note => {
                      const count = ensureNotePages(note).length;
                      return html`
                        <div className="dashboard-card" onClick=${() => selectNote(note.id)}>
                          <span className="tag">${note.tag || 'General'}</span>
                          <span className="page-count-pill">${count} ${count === 1 ? 'page' : 'pages'}</span>
                          <h3>${note.title}</h3>
                          <time>${formatDate(note.updatedAt)}</time>
                        </div>
                      `;
                    })
                    : html`<p className="hint">No notes yet. Create a blank note to get started.</p>`}
                </div>
              </section>
            </main>
          </div>
          <${PasteModal}
            ...${modal}
            sections=${sections}
            onTitle=${value => setModal(current => ({ ...current, title: value }))}
            onSection=${value => setModal(current => ({ ...current, section: value }))}
            onSource=${value => setModal(current => ({ ...current, source: value }))}
            onClose=${() => setModal(current => ({ ...current, open: false }))}
            onSubmit=${importHtml}
          />
        `
        : html`
          <div className="lock-screen">
            <div className="lock-card">
              <div style=${{ fontSize: '36px', marginBottom: '10px' }}>🔒</div>
              <h2>Private Notes Vault</h2>
              <p>Yeh notes sirf aapke Google account ke liye locked hain. Notes dekhne aur edit karne ke liye sign in karein.</p>
              <button className="btn primary" style=${{ width: '100%', padding: '10px' }} onClick=${handleSignIn}>🔐 Sign in with Google</button>
            </div>
          </div>
        `}
      <div className=${`toast ${toast ? 'visible' : ''}`} role="status" aria-live="polite">${toast}</div>
    </${React.Fragment}>
  `;
}

createRoot(document.getElementById('root')).render(html`<${App} />`);
