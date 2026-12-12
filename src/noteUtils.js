export function sanitizeNoteHtml(html) {
  if (!window.DOMPurify) return html || '';
  return window.DOMPurify.sanitize(html || '', {
    ADD_TAGS: ['s', 'u', 'span', 'div', 'br', 'b', 'i', 'strong', 'em', 'p'],
    ADD_ATTR: ['style', 'class', 'contenteditable']
  });
}

export function ensureNotePages(note) {
  if (!note) return [];
  if (Array.isArray(note.pages) && note.pages.length > 0) return note.pages;
  note.pages = [{
    id: `page-${Date.now()}-1`,
    paperStyle: note.paperStyle || 'lined',
    bodyHtml: note.htmlContent ?? note.bodyHtml ?? '',
    customCss: note.customCss || '',
    isFullHtml: Boolean(note.isFullHtml),
    fullHtml: note.fullHtml || ''
  }];
  return note.pages;
}

export function serializeNoteForCloud(note) {
  const pages = ensureNotePages(note);
  const firstPage = pages[0] || {};
  return {
    id: note.id,
    title: note.title,
    tag: note.tag || 'General',
    updatedAt: note.updatedAt || new Date().toISOString(),
    paperStyle: firstPage.paperStyle || note.paperStyle || 'lined',
    bodyHtml: firstPage.bodyHtml || '',
    htmlContent: firstPage.bodyHtml || '',
    customCss: firstPage.customCss || '',
    isFullHtml: Boolean(firstPage.isFullHtml),
    fullHtml: firstPage.fullHtml || '',
    pages: pages.map(page => ({
      id: page.id || `page-${Date.now()}`,
      paperStyle: page.paperStyle || 'lined',
      bodyHtml: page.bodyHtml || '',
      customCss: page.customCss || '',
      isFullHtml: Boolean(page.isFullHtml),
      fullHtml: page.fullHtml || ''
    }))
  };
}

export function serializeStandaloneHtml(doc) {
  const clone = doc.cloneNode(true);
  clone.body.removeAttribute('contenteditable');
  return `<!DOCTYPE html>\n${clone.documentElement.outerHTML}`;
}

export function extractNoteCss(doc) {
  const fontImports = [...doc.querySelectorAll('head link[rel~="stylesheet"][href], body link[rel~="stylesheet"][href]')]
    .filter(link => {
      try { return new URL(link.href, location.href).hostname === 'fonts.googleapis.com'; }
      catch { return false; }
    })
    .map(link => `@import url(${JSON.stringify(link.href)});`);
  const styleRules = [...doc.querySelectorAll('head style, body style')]
    .map(style => style.textContent || '');
  return [...fontImports, ...styleRules].filter(Boolean).join('\n');
}

function findCssBoundary(css, start) {
  let quote = '';
  let parentheses = 0;
  let brackets = 0;
  for (let i = start; i < css.length; i++) {
    const char = css[i];
    if (quote) {
      if (char === '\\') i++;
      else if (char === quote) quote = '';
      continue;
    }
    if (char === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2);
      if (end === -1) return -1;
      i = end + 1;
    } else if (char === '"' || char === "'") quote = char;
    else if (char === '(') parentheses++;
    else if (char === ')') parentheses = Math.max(0, parentheses - 1);
    else if (char === '[') brackets++;
    else if (char === ']') brackets = Math.max(0, brackets - 1);
    else if (!parentheses && !brackets && (char === ';' || char === '{')) return i;
  }
  return -1;
}

function findCssBlockEnd(css, start) {
  let depth = 1;
  let quote = '';
  for (let i = start; i < css.length; i++) {
    const char = css[i];
    if (quote) {
      if (char === '\\') i++;
      else if (char === quote) quote = '';
      continue;
    }
    if (char === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2);
      if (end === -1) return -1;
      i = end + 1;
    } else if (char === '"' || char === "'") quote = char;
    else if (char === '{') depth++;
    else if (char === '}' && --depth === 0) return i;
  }
  return -1;
}

function splitCssSelectors(value) {
  const selectors = [];
  let start = 0;
  let quote = '';
  let parentheses = 0;
  let brackets = 0;
  for (let i = 0; i < value.length; i++) {
    const char = value[i];
    if (quote) {
      if (char === '\\') i++;
      else if (char === quote) quote = '';
    } else if (char === '"' || char === "'") quote = char;
    else if (char === '(') parentheses++;
    else if (char === ')') parentheses--;
    else if (char === '[') brackets++;
    else if (char === ']') brackets--;
    else if (char === ',' && !parentheses && !brackets) {
      selectors.push(value.slice(start, i).trim());
      start = i + 1;
    }
  }
  selectors.push(value.slice(start).trim());
  return selectors;
}

export function scopeNoteCss(css) {
  const scope = '#noteCanvas';
  const scopeSelector = selector => {
    let scoped = selector.replace(/(^|[\s>+~])(?:html|body|:root)(?=$|[\s>+~.#:[\]])/gi, `$1${scope}`);
    scoped = scoped.replace(/#noteCanvas(?:\s+#noteCanvas)+/g, scope);
    return scoped.startsWith(scope) ? scoped : `${scope} ${scoped}`;
  };
  const transform = rules => {
    let output = '';
    let cursor = 0;
    while (cursor < rules.length) {
      const boundary = findCssBoundary(rules, cursor);
      if (boundary < 0) {
        output += rules.slice(cursor);
        break;
      }
      const prelude = rules.slice(cursor, boundary);
      if (rules[boundary] === ';') {
        output += `${prelude};`;
        cursor = boundary + 1;
        continue;
      }
      const end = findCssBlockEnd(rules, boundary + 1);
      if (end < 0) {
        output += rules.slice(cursor);
        break;
      }
      const body = rules.slice(boundary + 1, end);
      if (/^\s*@(?:media|supports|container|layer|document)\b/i.test(prelude)) {
        output += `${prelude}{${transform(body)}}`;
      } else if (/^\s*@/.test(prelude)) {
        output += `${prelude}{${body}}`;
      } else {
        output += `${splitCssSelectors(prelude).map(scopeSelector).join(', ')}{${body}}`;
      }
      cursor = end + 1;
    }
    return output;
  };
  return transform(css);
}

export function buildStandaloneHtml(page) {
  const doc = new DOMParser().parseFromString('<!DOCTYPE html><html><head></head><body></body></html>', 'text/html');
  const style = doc.createElement('style');
  style.textContent = page.customCss || '';
  doc.head.appendChild(style);
  doc.body.innerHTML = page.bodyHtml ?? '';
  return serializeStandaloneHtml(doc);
}

export function parsePastedHtml(source) {
  const doc = new DOMParser().parseFromString(source, 'text/html');
  const isFullHtml = /<!doctype\s+html/i.test(source)
    && /<html\b/i.test(source)
    && /<head\b/i.test(source)
    && /<body\b/i.test(source);
  const content = doc.querySelector('[data-note-content],#note-content,.handwriting-canvas,.handwriting-area,#noteEditor,#noteCanvas');
  const rawBody = isFullHtml
    ? doc.body.innerHTML
    : (content ? content.innerHTML : doc.body.innerHTML).replace(/\s*contenteditable="[^"]*"/gi, '');
  return {
    bodyHtml: isFullHtml ? rawBody : sanitizeNoteHtml(rawBody),
    customCss: extractNoteCss(doc),
    isFullHtml,
    fullHtml: isFullHtml ? serializeStandaloneHtml(doc) : ''
  };
}
