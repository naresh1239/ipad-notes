import React from 'react';
import htm from 'htm';

const html = htm.bind(React.createElement);

export default function Topbar({ status, user, onSignIn, onSignOut, onInstall, onToggleSidebar }) {
  return html`
    <header className="topbar">
      <div className="brand">
        <button className="btn sidebar-toggle" style=${{ display: 'none' }} onClick=${onToggleSidebar} aria-label="Open notes">☰</button>
        <div className="brand-icon" aria-hidden="true">🔒</div>
        <div><h1>iPad Notes Studio</h1><p>Private Encrypted Cloud Notebook</p></div>
      </div>
      <div className="top-actions">
        <span className=${`sync-badge ${status.state || ''}`}>${status.text}</span>
        <button className="btn" onClick=${onInstall} title="Install as a desktop app">Install App</button>
        ${user
          ? html`<button className="btn" title=${`Signed in as ${user.email || ''}`} onClick=${onSignOut}>Sign Out</button>`
          : html`<button className="btn primary" onClick=${onSignIn}>🔐 Owner Login</button>`}
      </div>
    </header>
  `;
}
