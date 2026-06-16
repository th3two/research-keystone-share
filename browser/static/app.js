/* ============================================
   Research Browser — Application Logic
   ============================================ */

(() => {
  'use strict';

  // ── State ──
  let rootHandle = null;         // FileSystemDirectoryHandle for research/
  let domains = [];              // [{ name, prefix, description, status, dirHandle, files: Map, isDerived, parentPrefix, artifactType }]
  let keystoneHandle = null;     // Handle for research-keystone/
  let activeDomain = null;       // Current domain object
  let activeFile = null;         // Current file path string
  let idIndex = new Map();       // ID → { domain, file, heading, title }
  let workstreamOutputs = new Map(); // workstreamId → Set of T-/Q- IDs that reference it
  let searchCache = new Map();   // "domain/file" → content string
  let graphView = false;
  let lastParsedFrontmatter = null;
  let activeFilePath = null;      // track which file is currently rendered
  let activeFileText = null;      // track raw text for re-parsing
  let cy = null;                  // Cytoscape instance
  // (expandedNodes removed — flat graph has no compound nodes)

  // ── DOM refs ──
  const $ = (s) => document.querySelector(s);
  const openBtn = $('#open-dir-btn');
  const domainWrap = $('#domain-selector-wrap');
  const domainSelect = $('#domain-selector');
  const searchWrap = $('#search-wrap');
  const searchInput = $('#search-input');
  const searchResults = $('#search-results');
  const fileTree = $('#file-tree');
  const content = $('#content');
  const breadcrumbs = $('#breadcrumbs');
  const viewToggle = $('#view-toggle');
  const btnDocView = $('#btn-doc-view');
  const btnGraphView = $('#btn-graph-view');
  const graphContainer = $('#graph-container');
  const graphCy = $('#graph-cy');
  const qjOverlay = $('#quick-jump-overlay');
  const qjInput = $('#quick-jump-input');
  const qjResults = $('#quick-jump-results');

  // ── Mermaid setup ──
  if (typeof mermaid !== 'undefined') {
    mermaid.initialize({ startOnLoad: false, theme: 'dark' });
  }

  const renderer = new marked.Renderer();
  const origCode = renderer.code.bind(renderer);
  renderer.code = function({ text, lang }) {
    if (lang === 'mermaid') {
      return `<div class="mermaid-diagram">${text}</div>`;
    }
    return origCode({ text, lang });
  };
  marked.setOptions({ renderer });

  // ── File ordering ──
  const FILE_ORDER = [
    'THESIS.md', 'OPEN-QUESTIONS.md', 'DECISIONS.md', 'IMPLICATIONS.md',
    'HISTORY.md', 'REFERENCES.md',
    'deep-dives/', 'session-notes/', 'specs/', 'adversarial/',
    'presentation/', 'marketing/', 'style/', 'CLAUDE.md'
  ];

  // ── File classification ──
  // Returns { kind, ext, textual } for a path.
  // kind ∈ 'md' | 'html' | 'pdf' | 'docx' | 'json' | 'workstream' | 'review' | 'other'
  function classifyFile(path) {
    const dot = path.lastIndexOf('.');
    const ext = dot >= 0 ? path.slice(dot + 1).toLowerCase() : '';
    if (ext === 'md') return { kind: 'md', ext, textual: true };
    if (ext === 'html' || ext === 'htm') return { kind: 'html', ext, textual: false };
    if (ext === 'pdf') return { kind: 'pdf', ext, textual: false };
    if (ext === 'docx' || ext === 'doc') return { kind: 'docx', ext, textual: false };
    if (ext === 'json') {
      if (path.startsWith('adversarial/workstreams/')) return { kind: 'workstream', ext, textual: true };
      if (path.startsWith('adversarial/reviews/')) return { kind: 'review', ext, textual: true };
      return { kind: 'json', ext, textual: true };
    }
    return { kind: 'other', ext, textual: false };
  }

  // Decide whether scanDirectory should keep this file.
  function shouldIndexFile(path, kind) {
    if (kind === 'md') return true;
    if (kind === 'workstream' || kind === 'review') return true;
    if (kind === 'html' || kind === 'pdf' || kind === 'docx') return true;
    return false;
  }

  const DERIVED_FILE_ORDER = {
    'sysdesign': [
      'COVERAGE.md', 'BRIEF.md', 'CAPABILITIES.md', 'ARCHITECTURE.md', 'STACK.md',
      'CROSS-CUTTING.md', 'SPEC.md', 'PRD.md',
      'DECISIONS.md', 'OPEN-QUESTIONS.md', 'HISTORY.md',
      'deep-dives/', 'session-notes/', 'change-sets/', 'presentation/', 'CLAUDE.md'
    ],
    'runbook': [
      'COVERAGE.md', 'SCOPE.md', 'PROCEDURES.md', 'ESCALATION.md',
      'CHECKLISTS.md',
      'DECISIONS.md', 'OPEN-QUESTIONS.md', 'HISTORY.md',
      'deep-dives/', 'session-notes/', 'change-sets/', 'CLAUDE.md'
    ]
  };

  function fileOrderKey(name, isDir) {
    const key = isDir ? name + '/' : name;
    if (activeDomain && activeDomain.isDerived) {
      const order = DERIVED_FILE_ORDER[activeDomain.artifactType] || FILE_ORDER;
      const idx = order.indexOf(key);
      return idx >= 0 ? idx : 100;
    }
    const idx = FILE_ORDER.indexOf(key);
    return idx >= 0 ? idx : 100;
  }

  // ── Directory persistence (IndexedDB) ──
  async function saveHandle(handle) {
    try {
      const db = await openIDB();
      const tx = db.transaction('handles', 'readwrite');
      tx.objectStore('handles').put(handle, 'root');
      await tx.complete;
    } catch (_) { /* IndexedDB not available */ }
  }

  async function loadHandle() {
    try {
      const db = await openIDB();
      const tx = db.transaction('handles', 'readonly');
      return await new Promise((resolve, reject) => {
        const req = tx.objectStore('handles').get('root');
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
    } catch (_) { return null; }
  }

  function openIDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('research-browser', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('handles');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  let pendingHash = null;

  // ── Initialization ──
  openBtn.addEventListener('click', pickDirectory);

  async function pickDirectory() {
    try {
      rootHandle = await window.showDirectoryPicker({ mode: 'read' });
      await saveHandle(rootHandle);
      await loadResearch();
    } catch (e) {
      if (e.name !== 'AbortError') console.error(e);
    }
  }

  // Try restoring saved handle on load
  (async () => {
    if (location.hash) pendingHash = location.hash;
    const saved = await loadHandle();
    if (saved) {
      try {
        const perm = await saved.queryPermission({ mode: 'read' });
        if (perm === 'granted') {
          rootHandle = saved;
          await loadResearch();
          return;
        }
      } catch (_) { /* Handle expired */ }
      // Need user gesture to request permission
      openBtn.textContent = 'Reconnect Directory';
      const originalHandler = pickDirectory;
      openBtn.removeEventListener('click', originalHandler);
      openBtn.addEventListener('click', async function reconnect() {
        const p = await saved.requestPermission({ mode: 'read' });
        if (p === 'granted') {
          rootHandle = saved;
          await loadResearch();
        } else {
          await pickDirectory();
        }
      }, { once: true });
    }
  })();

  async function loadResearch() {
    domains = [];
    keystoneHandle = null;
    idIndex.clear();
    workstreamOutputs.clear();
    searchCache.clear();

    // First pass: find keystone
    const allDirs = new Map(); // name → handle
    for await (const [name, handle] of rootHandle.entries()) {
      if (handle.kind !== 'directory') continue;
      if (name === 'research-keystone') {
        keystoneHandle = handle;
      }
      allDirs.set(name, handle);
    }

    // Parse DOMAIN-REGISTRY.md to build registry map
    let registryMap = new Map(); // repoName → { prefix, description, status, parent, type }
    if (keystoneHandle) {
      try {
        const regFile = await keystoneHandle.getFileHandle('DOMAIN-REGISTRY.md');
        const regContent = await readFileHandle(regFile);
        registryMap = parseRegistry(regContent);
      } catch (_) { /* No registry */ }
    }

    // Second pass: discover domains (research + derived)
    for (const [name, handle] of allDirs) {
      if (name.startsWith('research-domain-')) {
        const domainName = name.replace('research-domain-', '');
        const reg = registryMap.get(name);
        domains.push({
          name: domainName,
          dirName: name,
          prefix: reg ? reg.prefix : '',
          description: reg ? reg.description : '',
          status: reg ? reg.status : '',
          isDerived: false,
          parentPrefix: null,
          artifactType: null,
          dirHandle: handle,
          files: new Map(),
          fileMeta: new Map()
        });
      } else {
        // Check if this directory is a derived domain in the registry
        const reg = registryMap.get(name);
        if (reg && reg.parent !== '—' && reg.parent !== '') {
          domains.push({
            name: name,
            dirName: name,
            prefix: reg.prefix,
            description: reg.description,
            status: reg.status,
            isDerived: true,
            parentPrefix: reg.parentPrefix,
            artifactType: reg.type,
            dirHandle: handle,
            files: new Map(),
            fileMeta: new Map()
          });
        }
      }
    }

    // Validate: must have keystone and at least one domain
    if (!keystoneHandle || domains.length === 0) {
      content.innerHTML = '<div id="welcome"><h2>Invalid directory</h2><p>Select the folder that contains <code>research-keystone/</code> and your <code>research-domain-*/</code> repos.</p></div>';
      rootHandle = null;
      return;
    }

    // Sort: research domains alphabetically, derived after their parent
    sortDomainsHierarchically();

    // Scan all domain files
    for (const domain of domains) {
      await scanDirectory(domain.dirHandle, '', domain.files, domain.fileMeta);
      await loadRecencyManifest(domain);
    }

    // Build UI
    showDomainSelector();
    searchWrap.classList.remove('hidden');

    // Select first domain or handle hash
    if (pendingHash) {
      navigatingFromHash = true;
      handleHash(pendingHash);
      pendingHash = null;
    } else if (domains.length > 0) {
      selectDomain(domains[0].name);
    }
  }

  function parseRegistry(text) {
    const map = new Map(); // repoName → { prefix, description, status, parent, parentPrefix, type }
    const lines = text.split('\n');
    for (const line of lines) {
      const m = line.match(/^\|\s*(\w+)\s*\|\s*(\S+)\s*\|\s*(.+?)\s*\|\s*(.+?)\s*\|\s*(.+?)\s*\|\s*(.+?)\s*\|\s*[\d-]+\s*\|/);
      if (!m) continue;
      const [, prefix, repo, desc, parent, type, status] = m;
      if (prefix === 'Prefix') continue; // skip header row
      // Resolve parent prefix: find the parent repo's prefix in the registry
      let parentPrefix = null;
      if (parent.trim() !== '—' && parent.trim() !== '') {
        // Look up parent in already-parsed entries
        const parentEntry = map.get(parent.trim());
        if (parentEntry) parentPrefix = parentEntry.prefix;
      }
      map.set(repo, { prefix, description: desc.trim(), status: status.trim(), parent: parent.trim(), parentPrefix, type: type.trim() });
    }
    // Second pass to resolve parent prefixes that were defined after their children
    for (const [, entry] of map) {
      if (entry.parent !== '—' && entry.parent !== '' && !entry.parentPrefix) {
        const parentEntry = map.get(entry.parent);
        if (parentEntry) entry.parentPrefix = parentEntry.prefix;
      }
    }
    // Third pass: resolve by prefix (registry may use prefix instead of repo name as parent)
    const prefixToEntry = new Map();
    for (const [, entry] of map) {
      if (entry.prefix) prefixToEntry.set(entry.prefix, entry);
    }
    for (const [, entry] of map) {
      if (entry.parent !== '—' && entry.parent !== '' && !entry.parentPrefix) {
        const parentByPrefix = prefixToEntry.get(entry.parent.trim());
        if (parentByPrefix) entry.parentPrefix = parentByPrefix.prefix;
      }
    }
    return map;
  }

  function sortDomainsHierarchically() {
    // Research domains alphabetically, derived domains after their parent
    const research = domains.filter(d => !d.isDerived).sort((a, b) => a.name.localeCompare(b.name));
    const derived = domains.filter(d => d.isDerived);
    const sorted = [];
    for (const r of research) {
      sorted.push(r);
      // Find derived domains whose parentPrefix matches this research domain's prefix
      const children = derived.filter(d => d.parentPrefix === r.prefix).sort((a, b) => a.name.localeCompare(b.name));
      sorted.push(...children);
    }
    // Append any orphaned derived domains
    const placed = new Set(sorted.map(d => d.name));
    for (const d of derived) {
      if (!placed.has(d.name)) sorted.push(d);
    }
    domains = sorted;
  }

  // ── Dev Mode Hook ──
  // When loaded from dev.html, allows injecting domains via HTTP fetch
  if (window.__DEV_MODE__) {
    window.__devLoadResearch = async function(devDomains, registryText) {
      domains = devDomains || [];
      idIndex.clear();
      workstreamOutputs.clear();
      searchCache.clear();
      // Ensure each domain has fileMeta (dev shim doesn't populate it)
      for (const domain of domains) {
        if (!domain.fileMeta) {
          domain.fileMeta = new Map();
          for (const [path] of domain.files) {
            if (path.endsWith('/')) continue;
            const cls = classifyFile(path);
            domain.fileMeta.set(path, { kind: cls.kind, ext: cls.ext, textual: cls.textual, mtime: 0 });
          }
        }
      }
      if (registryText) {
        const registryMap = parseRegistry(registryText);
        // Enrich domains with registry metadata
        for (const domain of domains) {
          const reg = registryMap.get(domain.dirName);
          if (reg) {
            domain.prefix = domain.prefix || reg.prefix;
            domain.description = domain.description || reg.description;
            domain.status = domain.status || reg.status;
            if (reg.parent !== '—' && reg.parent !== '') {
              domain.isDerived = true;
              domain.parentPrefix = reg.parentPrefix;
              domain.artifactType = reg.type;
            }
          }
        }
      }
      sortDomainsHierarchically();
      showDomainSelector();
      searchWrap.classList.remove('hidden');
      if (domains.length > 0) selectDomain(domains[0].name);
    };
  }

  async function scanDirectory(dirHandle, path, filesMap, metaMap) {
    for await (const [name, handle] of dirHandle.entries()) {
      if (name.startsWith('.')) continue;
      const fullPath = path ? `${path}/${name}` : name;
      if (handle.kind === 'file') {
        const cls = classifyFile(fullPath);
        if (!shouldIndexFile(fullPath, cls.kind)) continue;
        filesMap.set(fullPath, handle);
        if (metaMap) {
          let mtime = 0;
          try {
            const file = await handle.getFile();
            mtime = file.lastModified || 0;
          } catch (_) { /* permission or transient I/O — fall back to 0 */ }
          metaMap.set(fullPath, { kind: cls.kind, ext: cls.ext, textual: cls.textual, mtime });
        }
      } else {
        filesMap.set(fullPath + '/', handle);
        await scanDirectory(handle, fullPath, filesMap, metaMap);
      }
    }
  }

  async function readFileHandle(fileHandle) {
    const file = await fileHandle.getFile();
    return await file.text();
  }

  // Try to load <domain>/.keystone-recency.json and <domain>/.git/HEAD mtime.
  // Both are stored on the domain for use by the Recently Updated panel.
  // Silently no-ops if either is missing (older / non-git domains).
  async function loadRecencyManifest(domain) {
    if (!domain.dirHandle) return;
    // Read manifest
    try {
      const manifestHandle = await domain.dirHandle.getFileHandle('.keystone-recency.json');
      const file = await manifestHandle.getFile();
      const text = await file.text();
      const data = JSON.parse(text);
      const filesMap = new Map();
      if (data && data.files) {
        for (const [path, entry] of Object.entries(data.files)) {
          const committedAtMs = entry && entry.committed_at ? Date.parse(entry.committed_at) : 0;
          if (!committedAtMs) continue;
          filesMap.set(path, {
            sha: entry.sha,
            committedAtMs,
            authorEmail: entry.author_email || '',
            authorName: entry.author_name || '',
            message: entry.message || ''
          });
        }
      }
      domain.recency = {
        generatedAtMs: data && data.generated_at ? Date.parse(data.generated_at) : 0,
        localUserEmail: (data && data.local_user_email) || '',
        files: filesMap,
        manifestMtime: file.lastModified || 0
      };
    } catch (_) {
      domain.recency = null;
    }
    // Read .git/HEAD mtime — drives the staleness banner
    try {
      const gitDir = await domain.dirHandle.getDirectoryHandle('.git');
      const headHandle = await gitDir.getFileHandle('HEAD');
      const headFile = await headHandle.getFile();
      domain.gitHeadMtime = headFile.lastModified || 0;
    } catch (_) {
      domain.gitHeadMtime = 0;
    }
  }

  // ── Domain Selector ──

  const ARTIFACT_TYPE_LABELS = {
    'sysdesign': 'System Design',
    'system-design': 'System Design',
    'runbook': 'Runbook',
    'prd': 'PRD',
  };

  function getDomainLabel(domain) {
    if (domain.isDerived) {
      const typeLabel = ARTIFACT_TYPE_LABELS[domain.artifactType] || domain.artifactType || 'derived';
      return `${domain.prefix} · ${typeLabel}`;
    }
    const displayName = domain.name.charAt(0).toUpperCase() + domain.name.slice(1);
    return `${domain.prefix || domain.name.toUpperCase()} : ${displayName}`;
  }

  function showDomainSelector() {
    domainWrap.classList.remove('hidden');
    domainSelect.innerHTML = '';

    // Remove previous trigger and dropdown
    const oldTrigger = domainWrap.querySelector('.domain-trigger');
    if (oldTrigger) oldTrigger.remove();
    const oldDropdown = domainWrap.querySelector('#domain-dropdown');
    if (oldDropdown) oldDropdown.remove();

    // Build domain grouping
    const research = domains.filter(d => !d.isDerived).sort((a, b) => a.name.localeCompare(b.name));
    const derived = domains.filter(d => d.isDerived);
    const childrenOf = new Map();
    for (const d of derived) {
      if (!childrenOf.has(d.parentPrefix)) childrenOf.set(d.parentPrefix, []);
      childrenOf.get(d.parentPrefix).push(d);
    }
    const researchPrefixes = new Set(research.map(r => r.prefix));

    // Create trigger button
    const trigger = document.createElement('div');
    trigger.className = 'domain-trigger';
    const triggerLabel = document.createElement('span');
    triggerLabel.className = 'domain-trigger-label';
    triggerLabel.textContent = activeDomain ? getDomainLabel(activeDomain) : 'Select domain';
    const chevron = document.createElement('span');
    chevron.className = 'chevron';
    chevron.textContent = '▾';
    trigger.appendChild(triggerLabel);
    trigger.appendChild(chevron);
    domainWrap.appendChild(trigger);

    // Create dropdown panel
    const dropdown = document.createElement('div');
    dropdown.id = 'domain-dropdown';

    function addItem(domain, isChild) {
      const el = document.createElement('div');
      el.className = 'domain-dd-item' + (isChild ? ' domain-dd-child' : '');
      if (activeDomain && activeDomain.name === domain.name) el.classList.add('active');
      el.dataset.domain = domain.name;

      const label = document.createElement('span');
      label.textContent = getDomainLabel(domain);
      el.appendChild(label);

      if (isChild) {
        const indent = document.createElement('span');
        indent.className = 'domain-dd-indent';
        indent.textContent = '↳';
        el.insertBefore(indent, label);
      }

      const check = document.createElement('span');
      check.className = 'domain-dd-check';
      check.textContent = '✓';
      el.appendChild(check);

      el.addEventListener('click', (e) => {
        e.stopPropagation();
        selectDomain(domain.name);
      });
      dropdown.appendChild(el);

      // Keep hidden select in sync for breadcrumb compat
      const opt = document.createElement('option');
      opt.value = domain.name;
      opt.textContent = domain.name;
      domainSelect.appendChild(opt);
    }

    for (const r of research) {
      addItem(r, false);
      const children = childrenOf.get(r.prefix) || [];
      for (const c of children) addItem(c, true);
    }

    // Orphan derived domains
    for (const d of derived) {
      if (!researchPrefixes.has(d.parentPrefix)) addItem(d, true);
    }

    domainWrap.appendChild(dropdown);

    // Toggle dropdown on trigger click
    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      dropdown.classList.toggle('open');
    });

    // Close on outside click
    document.addEventListener('click', (e) => {
      if (!domainWrap.contains(e.target)) {
        dropdown.classList.remove('open');
      }
    });

    domainSelect.addEventListener('change', () => {
      selectDomain(domainSelect.value);
    });
  }

  async function selectDomain(name) {
    // Stamp visit time on the OUTGOING domain so "NEW since visit" works the next time we come back
    if (activeDomain && activeDomain.name !== name) {
      setLastVisitedAt(activeDomain.name, Date.now());
    }
    domainSelect.value = name;
    activeFile = null;
    activeDomain = domains.find(d => d.name === name);
    if (!activeDomain) return;

    // Update trigger label
    const triggerLabel = domainWrap.querySelector('.domain-trigger-label');
    if (triggerLabel) triggerLabel.textContent = getDomainLabel(activeDomain);

    // Update active state + checkmarks in dropdown
    domainWrap.querySelectorAll('.domain-dd-item').forEach(el => {
      el.classList.toggle('active', el.dataset.domain === name);
    });

    // Close dropdown
    const dropdown = domainWrap.querySelector('#domain-dropdown');
    if (dropdown) dropdown.classList.remove('open');

    renderFileTree();
    buildIdIndex();
    buildSearchCache();

    // Show dashboard
    await renderDashboard();
    breadcrumbs.innerHTML = '';

    viewToggle.classList.remove('hidden');
    if (!navigatingFromHash) {
      history.pushState(null, '', window.location.pathname);
    }
  }

  // ── Dashboard ──
  async function renderDashboard() {
    const prefix = activeDomain.prefix || activeDomain.name.toUpperCase();
    const displayName = activeDomain.name.charAt(0).toUpperCase() + activeDomain.name.slice(1);

    // ── Session banner (Zone 1) ──
    let sessionHtml = '';
    const sessionFiles = [];
    for (const [path] of activeDomain.files) {
      if (path.startsWith('session-notes/') && path.endsWith('.md')) {
        sessionFiles.push(path);
      }
    }
    if (sessionFiles.length > 0) {
      sessionFiles.sort((a, b) => {
        const da = extractDate(a) || '';
        const db = extractDate(b) || '';
        return db.localeCompare(da);
      });
      const latestPath = sessionFiles[0];
      const handle = activeDomain.files.get(latestPath);
      if (handle && typeof handle.getFile === 'function') {
        const text = await readFileHandle(handle);
        let focus = '', nextRec = '';
        const focusM = text.match(/^## Focus[^\n]*\n+([\s\S]*?)(?=\n## |\n---|$)/m);
        if (focusM) focus = focusM[1].trim().split('\n')[0];
        const nextM = text.match(/^## Next Session Recommendation[^\n]*\n+([\s\S]*?)(?=\n## |\n---|$)/m);
        if (nextM) nextRec = nextM[1].trim().split('\n')[0];

        let body = '';
        if (focus) body += `<div class="dash-session-field"><span class="dash-session-label">Focus</span><span>${escHtml(focus)}</span></div>`;
        if (nextRec) body += `<div class="dash-session-field"><span class="dash-session-label">Next</span><span>${escHtml(nextRec)}</span></div>`;
        if (!body) body = `<span class="text-dim">Session note available</span>`;

        const dateStr = extractDate(latestPath) || '';
        sessionHtml = `<div class="dash-session" data-file="${escHtml(latestPath)}"><div class="dash-card-header"><span class="dash-card-title">Last Session</span><span class="dash-card-count">${escHtml(dateStr)}</span></div><div class="dash-card-body">${body}</div></div>`;
      }
    }

    // ── Thesis Points (left column) ──
    let thesisHtml = '';
    const thesisHandle = activeDomain.files.get('THESIS.md');
    if (thesisHandle && typeof thesisHandle.getFile === 'function') {
      const text = await readFileHandle(thesisHandle);
      const points = [];
      const sections = text.split(/^## /m).slice(1);
      for (const sec of sections) {
        const headLine = sec.split('\n')[0];
        const idMatch = headLine.match(/([TDQHI]-[A-Z]{2,6}-\d+)[:\s]+(.*)/);
        if (!idMatch) continue;
        const id = idMatch[1];
        const title = idMatch[2].trim();
        let status = 'active', categories = [];
        const metaMatch = sec.match(/`([^`]+)`/);
        if (metaMatch) {
          const meta = metaMatch[1];
          const statusM = meta.match(/^(active|superseded|open|resolved)/i);
          if (statusM) status = statusM[1].toLowerCase();
          const catM = meta.match(/category:\s*([^\s·]+)/i);
          if (catM) categories = catM[1].split(',').map(c => c.trim()).filter(Boolean);
        }
        // Extract snippet: first prose paragraph after heading and metadata
        let snippet = '';
        const secLines = sec.split('\n').slice(1);
        for (const line of secLines) {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith('`') || trimmed.startsWith('- **') || trimmed.startsWith('|') || trimmed.startsWith('**')) continue;
          snippet = trimmed;
          break;
        }
        if (snippet.length > 300) snippet = snippet.slice(0, 297) + '\u2026';
        const meta = metaMatch ? metaMatch[1] : '';
        points.push({ id, title, status, categories, snippet, meta });
      }

      // Group points by category
      const categoryMap = new Map();
      for (const p of points) {
        const cats = p.categories.length > 0 ? p.categories : ['uncategorized'];
        for (const cat of cats) {
          if (!categoryMap.has(cat)) categoryMap.set(cat, []);
          categoryMap.get(cat).push(p);
        }
      }
      const sortedCats = [...categoryMap.keys()].sort((a, b) => {
        if (a === 'uncategorized') return 1;
        if (b === 'uncategorized') return -1;
        return a.localeCompare(b);
      });

      const titleCase = s => s.charAt(0).toUpperCase() + s.slice(1);
      let cardsHtml = '';
      for (const cat of sortedCats) {
        const catPoints = categoryMap.get(cat);
        const items = catPoints.map(p => {
          const dotClass = p.status === 'active' ? 'dot-green' : p.status === 'superseded' ? 'dot-gray' : 'dot-amber';
          const otherCats = p.categories.filter(c => c !== cat);
          const catTags = otherCats.map(c => `<span class="dash-category">${escHtml(c)}</span>`).join('');
          return `<div class="dash-item" data-id="${escHtml(p.id)}" data-snippet="${escHtml(p.snippet)}" data-meta="${escHtml(p.meta)}"><span class="dash-status-dot ${dotClass}"></span><span class="dash-item-title">${escHtml(p.id)}: ${escHtml(p.title)}</span>${catTags}</div>`;
        }).join('');
        cardsHtml += `<div class="dash-card"><div class="dash-card-header"><span class="dash-card-title">${escHtml(titleCase(cat))}</span><span class="dash-card-count">${catPoints.length}</span></div><div class="dash-card-body">${items}</div></div>`;
      }

      thesisHtml = cardsHtml || `<div class="dash-card"><div class="dash-card-body"><span class="text-dim">No thesis points yet</span></div></div>`;
    }

    // ── Open Questions (right sidebar) ──
    let questionsHtml = '';
    const oqHandle = activeDomain.files.get('OPEN-QUESTIONS.md');
    if (oqHandle && typeof oqHandle.getFile === 'function') {
      const text = await readFileHandle(oqHandle);
      const questions = [];
      const sections = text.split(/^## /m).slice(1);
      for (const sec of sections) {
        const headLine = sec.split('\n')[0];
        const idMatch = headLine.match(/([TDQHI]-[A-Z]{2,6}-\d+)[:\s]+(.*)/);
        if (!idMatch) continue;
        const id = idMatch[1];
        const title = idMatch[2].trim();
        let priority = 'medium', status = 'open';
        const metaMatch = sec.match(/`([^`]+)`/);
        if (metaMatch) {
          const meta = metaMatch[1];
          const prioM = meta.match(/(critical|high|medium|low)/i);
          if (prioM) priority = prioM[1].toLowerCase();
          const statusM = meta.match(/^(open|resolved)/i);
          if (statusM) status = statusM[1].toLowerCase();
        }
        // Extract snippet
        let snippet = '';
        const secLines = sec.split('\n').slice(1);
        for (const line of secLines) {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith('`') || trimmed.startsWith('- **') || trimmed.startsWith('|') || trimmed.startsWith('**')) continue;
          snippet = trimmed;
          break;
        }
        if (snippet.length > 300) snippet = snippet.slice(0, 297) + '\u2026';
        const meta = metaMatch ? metaMatch[1] : '';
        if (status !== 'resolved') questions.push({ id, title, priority, snippet, meta });
      }

      const prioOrder = { critical: 0, high: 1, medium: 2, low: 3 };
      questions.sort((a, b) => (prioOrder[a.priority] ?? 2) - (prioOrder[b.priority] ?? 2));

      let items = '';
      let lastPrio = '';
      for (const q of questions) {
        if (q.priority !== lastPrio) {
          lastPrio = q.priority;
          items += `<div class="dash-priority-label dash-priority-${q.priority}">${q.priority}</div>`;
        }
        items += `<div class="dash-item" data-id="${escHtml(q.id)}" data-snippet="${escHtml(q.snippet)}" data-meta="${escHtml(q.meta)}"><span class="dash-status-dot dot-amber"></span><span class="dash-item-title">${escHtml(q.id)}: ${escHtml(q.title)}</span></div>`;
      }

      questionsHtml = `<div class="dash-card"><div class="dash-card-header"><span class="dash-card-title">Open Questions</span><span class="dash-card-count">${questions.length}</span></div><div class="dash-card-body">${items || '<span class="text-dim">No open questions</span>'}</div></div>`;
    }

    // ── Artifacts (presentations + marketing + style; html/pdf/docx) ──
    let presHtml = '';
    const artifactFiles = [];
    for (const [path, handle] of activeDomain.files) {
      if (path.endsWith('/') || typeof handle.getFile !== 'function') continue;
      const meta = activeDomain.fileMeta && activeDomain.fileMeta.get(path);
      const kind = meta ? meta.kind : classifyFile(path).kind;
      if (kind !== 'html' && kind !== 'pdf' && kind !== 'docx') continue;
      // Pick the folder grouping
      let group;
      if (path.startsWith('presentation/')) group = 'Presentations';
      else if (path.startsWith('marketing/')) group = 'Marketing';
      else if (!path.includes('/')) group = 'Style & Top-Level';
      else if (path.startsWith('deep-dives/')) group = 'Deep Dives';
      else group = 'Other';
      artifactFiles.push({ path, handle, kind, group });
    }
    if (artifactFiles.length > 0) {
      // Stable group order
      const GROUP_ORDER = ['Presentations', 'Marketing', 'Style & Top-Level', 'Deep Dives', 'Other'];
      const byGroup = new Map();
      for (const a of artifactFiles) {
        if (!byGroup.has(a.group)) byGroup.set(a.group, []);
        byGroup.get(a.group).push(a);
      }
      let items = '';
      for (const g of GROUP_ORDER) {
        const list = byGroup.get(g);
        if (!list || list.length === 0) continue;
        list.sort((a, b) => a.path.localeCompare(b.path));
        items += `<div class="dash-artifact-group">${escHtml(g)}</div>`;
        items += list.map(p => {
          const name = p.path.split('/').pop().replace(/\.(html?|pdf|docx?)$/i, '');
          const glyph = KIND_GLYPHS[p.kind] || KIND_GLYPHS.other;
          const hint = p.kind === 'pdf' ? 'PDF · open inline'
            : p.kind === 'docx' ? 'DOCX · open in app'
            : 'HTML · open in new tab';
          return `<div class="dash-pres-card" data-artifact-path="${escHtml(p.path)}"><div class="dash-pres-icon ftype-${p.kind}">${glyph}</div><div class="dash-pres-info"><div class="dash-pres-name">${escHtml(name)}</div><div class="dash-pres-hint">${hint}</div></div></div>`;
        }).join('');
      }
      presHtml = `<div class="dash-card"><div class="dash-card-header"><span class="dash-card-title">Artifacts</span><span class="dash-card-count">${artifactFiles.length}</span></div><div class="dash-card-body">${items}</div></div>`;
    }

    // ── Recently Updated (top of sidebar) ──
    let recentHtml = '';
    {
      const lastVisit = getLastVisitedAt(activeDomain.name);
      const recency = activeDomain.recency;

      // Render a single row (works for both git-backed and mtime-only entries)
      const renderRow = (r) => {
        const filename = r.path.split('/').pop();
        const folder = r.path.includes('/') ? r.path.slice(0, r.path.lastIndexOf('/')) : '';
        const rel = formatRelativeTime(r.timeMs);
        const glyph = KIND_GLYPHS[r.kind] || KIND_GLYPHS.other;
        const newBadge = r.isNew ? '<span class="dash-recent-new" title="Updated since your last visit">NEW</span>' : '';
        const folderHtml = folder ? `<span class="dash-recent-folder">${escHtml(folder)}/</span>` : '';
        const byline = r.authorName
          ? `<span class="dash-recent-author">${escHtml(r.authorName)}</span><span class="dash-recent-sep">·</span><span class="dash-recent-time">${escHtml(rel)}</span>`
          : `<span class="dash-recent-time">${escHtml(rel)}</span>`;
        const messageHtml = r.message
          ? `<span class="dash-recent-message" title="${escHtml(r.message)}">${escHtml(r.message.length > 70 ? r.message.slice(0, 67) + '…' : r.message)}</span>`
          : '';
        return `<div class="dash-recent-row" data-recent-path="${escHtml(r.path)}"><span class="dash-recent-icon ftype-${r.kind}">${glyph}</span><span class="dash-recent-body"><span class="dash-recent-name">${escHtml(filename)}${newBadge}</span><span class="dash-recent-meta">${folderHtml}${byline}</span>${messageHtml}</span></div>`;
      };

      if (recency && recency.files.size > 0) {
        // Git-backed: split into "From collaborators" and "Recent changes"
        const me = recency.localUserEmail;
        const collab = [];
        const recent = [];
        for (const [path, entry] of recency.files) {
          // Only surface files that actually exist in the scanned tree (excludes deleted/extensionless)
          if (!activeDomain.files.has(path)) continue;
          const meta = activeDomain.fileMeta.get(path);
          const kind = meta ? meta.kind : classifyFile(path).kind;
          const isYou = me && entry.authorEmail === me;
          const isNew = lastVisit && entry.committedAtMs > lastVisit;
          const row = {
            path,
            kind,
            timeMs: entry.committedAtMs,
            authorName: entry.authorName,
            message: entry.message,
            isNew
          };
          if (!isYou && isNew) collab.push(row);
          else recent.push(row);
        }
        collab.sort((a, b) => b.timeMs - a.timeMs);
        recent.sort((a, b) => b.timeMs - a.timeMs);

        // Staleness check
        let staleHtml = '';
        if (activeDomain.gitHeadMtime && recency.generatedAtMs && activeDomain.gitHeadMtime > recency.generatedAtMs + 2_000) {
          staleHtml = `<div class="dash-recent-stale">Recency data is older than your last commit/pull. Run <code>/ks-refresh-recency</code> to update.</div>`;
        }

        let body = '';
        if (collab.length > 0) {
          body += `<div class="dash-recent-group dash-recent-group-collab">From collaborators · ${collab.length}</div>`;
          body += collab.slice(0, 15).map(renderRow).join('');
        }
        if (recent.length > 0) {
          body += `<div class="dash-recent-group">Recent changes · ${Math.min(recent.length, 15)}</div>`;
          body += recent.slice(0, 15).map(renderRow).join('');
        }
        if (body) {
          const totalCount = collab.length + Math.min(recent.length, 15);
          recentHtml = `<div class="dash-card"><div class="dash-card-header"><span class="dash-card-title">Recently Updated</span><span class="dash-card-count">${totalCount}</span></div><div class="dash-card-body dash-recent-body-wrap">${staleHtml}${body}</div></div>`;
        }
      } else if (activeDomain.fileMeta && activeDomain.fileMeta.size > 0) {
        // Fallback: mtime-only (no manifest yet)
        const recents = [];
        for (const [path, meta] of activeDomain.fileMeta) {
          if (!meta || !meta.mtime) continue;
          recents.push({
            path,
            kind: meta.kind,
            timeMs: meta.mtime,
            authorName: '',
            message: '',
            isNew: lastVisit && meta.mtime > lastVisit
          });
        }
        recents.sort((a, b) => b.timeMs - a.timeMs);
        const top = recents.slice(0, 15);
        if (top.length > 0) {
          const hint = `<div class="dash-recent-hint">Showing local file times. Run <code>/ks-refresh-recency</code> to see who changed what.</div>`;
          const items = top.map(renderRow).join('');
          recentHtml = `<div class="dash-card"><div class="dash-card-header"><span class="dash-card-title">Recently Updated</span><span class="dash-card-count">${top.length}</span></div><div class="dash-card-body dash-recent-body-wrap">${hint}${items}</div></div>`;
        }
      }
    }

    // ── Adversarial Workstreams (right sidebar) ──
    let adversarialHtml = '';
    const wsMap = detectWorkstreams();
    if (wsMap.size > 0) {
      const wsPrefix = activeDomain.prefix || activeDomain.name.toUpperCase().slice(0, 3);
      const wsItems = [];
      for (const [wsId, wsEntry] of wsMap) {
        if (wsEntry.manifestPath) {
          const handle = activeDomain.files.get(wsEntry.manifestPath);
          if (handle && typeof handle.getFile === 'function') {
            try {
              const text = await readFileHandle(handle);
              const manifest = JSON.parse(text);
              const dotClass = manifest.status === 'complete' ? 'dot-green' : manifest.status === 'in-progress' ? 'dot-amber' : 'dot-gray';
              const title = manifest.question ? (manifest.question.length > 50 ? manifest.question.slice(0, 47) + '\u2026' : manifest.question) : wsId;
              wsItems.push({ wsId, dotClass, title, status: manifest.status });
            } catch (_) {}
          }
        }
      }
      if (wsItems.length > 0) {
        const items = wsItems.map(w =>
          `<div class="dash-item" data-ws-id="${escHtml(w.wsId)}"><span class="dash-status-dot ${w.dotClass}"></span><span class="dash-item-title">${escHtml(wsPrefix)}-${escHtml(w.wsId)}: ${escHtml(w.title)}</span></div>`
        ).join('');
        const complete = wsItems.filter(w => w.status === 'complete').length;
        adversarialHtml = `<div class="dash-card"><div class="dash-card-header"><span class="dash-card-title">Adversarial Workstreams</span><span class="dash-card-count">${complete}/${wsItems.length}</span></div><div class="dash-card-body">${items}</div></div>`;
      }
    }

    // ── Coverage Panel (for derived domains, replaces thesis column) ──
    let coverageHtml = '';
    if (activeDomain.isDerived) {
      const covHandle = activeDomain.files.get('COVERAGE.md');
      if (covHandle && typeof covHandle.getFile === 'function') {
        const covText = await readFileHandle(covHandle);
        const coverage = parseCoverage(covText);

        // Parent link
        const parentDomain = domains.find(d => d.prefix === activeDomain.parentPrefix && !d.isDerived);
        const parentLabel = parentDomain ? `${parentDomain.prefix} : ${parentDomain.name.charAt(0).toUpperCase() + parentDomain.name.slice(1)}` : activeDomain.parentPrefix;
        const parentLinkHtml = `<div class="dash-parent-link" data-parent="${escHtml(parentDomain ? parentDomain.name : '')}">&#8592; ${escHtml(parentLabel)}</div>`;
        const badgeHtml = `<span class="dash-artifact-badge">${escHtml(activeDomain.artifactType || 'derived')}</span>`;

        // Section progress rows
        let sectionsHtml = '';
        for (const sec of coverage.sections) {
          const dotClass = sec.status === 'full' ? 'coverage-dot-full'
            : sec.status === 'partial' ? 'coverage-dot-partial'
            : sec.status === 'stale' ? 'coverage-dot-stale'
            : 'coverage-dot-gap';
          const groundingLinks = (sec.groundedIn || []).map(id =>
            `<span class="id-link" data-id="${escHtml(id)}">${escHtml(id)}</span>`
          ).join(' ');
          const gapNote = sec.gaps ? `<span class="text-dim"> — ${escHtml(sec.gaps)}</span>` : '';
          sectionsHtml += `<div class="dash-coverage-section"><span class="dash-status-dot ${dotClass}"></span><span class="dash-item-title dash-coverage-file" data-file="${escHtml(sec.file)}">${escHtml(sec.file)}</span><span class="dash-coverage-grounding">${groundingLinks}</span>${gapNote}</div>`;
        }

        // Parse DECISIONS.md for derived domain decisions card
        let decisionsCardHtml = '';
        const decHandle = activeDomain.files.get('DECISIONS.md');
        if (decHandle && typeof decHandle.getFile === 'function') {
          const decText = await readFileHandle(decHandle);
          const decSections = decText.split(/^## /m).slice(1);
          const decItems = [];
          for (const sec of decSections) {
            const headLine = sec.split('\n')[0];
            const idMatch = headLine.match(/([TDQHI]-[A-Z]{2,6}-\d+)[:\s]+(.*)/);
            if (!idMatch) continue;
            decItems.push({ id: idMatch[1], title: idMatch[2].trim() });
          }
          if (decItems.length > 0) {
            const items = decItems.map(d =>
              `<div class="dash-item" data-id="${escHtml(d.id)}"><span class="dash-status-dot dot-green"></span><span class="dash-item-title">${escHtml(d.id)}: ${escHtml(d.title)}</span></div>`
            ).join('');
            decisionsCardHtml = `<div class="dash-card"><div class="dash-card-header"><span class="dash-card-title">Decisions</span><span class="dash-card-count">${decItems.length}</span></div><div class="dash-card-body">${items}</div></div>`;
          }
        }

        coverageHtml = `<div class="dash-thesis-col">${parentLinkHtml} ${badgeHtml}<div class="dash-card"><div class="dash-card-header"><span class="dash-card-title">Section Progress</span><span class="dash-card-count">${coverage.sections.length}</span></div><div class="dash-card-body">${sectionsHtml || '<span class="text-dim">No sections tracked</span>'}</div></div>${decisionsCardHtml}</div>`;
      }
    }

    // ── Assemble layout ──
    const descHtml = activeDomain.description ? `<p class="dashboard-desc">${escHtml(activeDomain.description)}</p>` : '';
    const sidebarContent = recentHtml + questionsHtml + adversarialHtml + presHtml;
    let leftCol;
    if (activeDomain.isDerived && coverageHtml) {
      leftCol = coverageHtml;
    } else {
      leftCol = thesisHtml ? `<div class="dash-thesis-col">${thesisHtml}</div>` : '';
    }
    const bodyHtml = leftCol || sidebarContent
      ? `<div class="dash-body">${leftCol}${sidebarContent ? `<div class="dash-sidebar">${sidebarContent}</div>` : ''}</div>`
      : '';

    content.innerHTML = `<div class="dashboard"><h2 class="dashboard-title">${escHtml(prefix)} : ${escHtml(displayName)}</h2>${descHtml}${sessionHtml}${bodyHtml}</div>`;

    // Bind click handlers
    content.querySelectorAll('.dash-item[data-id]').forEach(el => {
      el.addEventListener('click', () => {
        hidePopover();
        navigateToId(el.dataset.id);
      });
    });

    // Bind hover preview handlers
    content.querySelectorAll('.dash-item[data-id]').forEach(el => {
      el.addEventListener('mouseenter', () => {
        clearTimeout(popoverTimeout);
        popoverTimeout = setTimeout(() => showPopover(el), 300);
      });
      el.addEventListener('mouseleave', (e) => {
        if (e.relatedTarget && popover.contains(e.relatedTarget)) return;
        clearTimeout(popoverTimeout);
        hidePopover();
      });
    });
    content.querySelectorAll('.dash-item[data-ws-id]').forEach(el => {
      el.addEventListener('click', () => {
        renderDebateTheatre(el.dataset.wsId);
        activeFile = `adversarial/workstreams/${el.dataset.wsId}/manifest.json`;
        updateHash();
      });
    });
    content.querySelectorAll('.dash-session[data-file]').forEach(el => {
      el.addEventListener('click', () => openFile(el.dataset.file));
    });
    content.querySelectorAll('.dash-pres-card[data-artifact-path]').forEach(el => {
      el.addEventListener('click', () => openFile(el.dataset.artifactPath));
    });
    content.querySelectorAll('.dash-recent-row[data-recent-path]').forEach(el => {
      el.addEventListener('click', () => openFile(el.dataset.recentPath));
    });
    // Coverage click handlers (derived domains)
    content.querySelectorAll('.dash-parent-link[data-parent]').forEach(el => {
      el.addEventListener('click', () => {
        const parentName = el.dataset.parent;
        if (parentName) selectDomain(parentName);
      });
    });
    content.querySelectorAll('.dash-coverage-file[data-file]').forEach(el => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        openFile(el.dataset.file);
      });
    });
    content.querySelectorAll('.dash-coverage-section .id-link[data-id]').forEach(el => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        navigateToId(el.dataset.id);
      });
    });
  }

  // ── Coverage Parser (for derived domains) ──
  function parseCoverage(text) {
    const result = { parent: '', parentPrefix: '', artifactType: '', lastAnalysis: '', sections: [] };
    // Parse YAML frontmatter
    const fmMatch = text.match(/^---\n([\s\S]*?)\n---/);
    if (fmMatch) {
      try {
        const fm = jsyaml.load(fmMatch[1]);
        result.parent = fm.parent || '';
        result.parentPrefix = fm.parent_prefix || '';
        result.artifactType = fm.artifact_type || '';
        result.lastAnalysis = fm.last_analysis || '';
      } catch (_) {}
    }
    // Parse markdown table rows for section status
    const lines = text.split('\n');
    let inTable = false;
    for (const line of lines) {
      if (line.match(/^\|\s*Section\s*\|/i)) { inTable = true; continue; }
      if (inTable && line.match(/^\|[\s-]+\|/)) continue; // separator row
      if (inTable && line.startsWith('|')) {
        const cols = line.split('|').map(c => c.trim()).filter(Boolean);
        if (cols.length >= 2) {
          const statusRaw = (cols[1] || '').toLowerCase().replace(/[^a-z]/g, '');
          const status = statusRaw.includes('full') ? 'full'
            : statusRaw.includes('partial') ? 'partial'
            : statusRaw.includes('stale') ? 'stale'
            : 'gap';
          const groundedIn = (cols[2] || '').match(/[TDQHI]-[A-Z]{2,6}-\d+/g) || [];
          result.sections.push({
            file: cols[0],
            status,
            groundedIn,
            gaps: cols[3] || '',
            notes: cols[4] || ''
          });
        }
      } else if (inTable) {
        inTable = false;
      }
    }
    return result;
  }

  // ── File Tree ──
  function renderFileTree() {
    fileTree.innerHTML = '';

    // HOME link
    const homeEl = document.createElement('div');
    homeEl.className = 'tree-item tree-home';
    homeEl.innerHTML = `<span class="icon">&#8962;</span><span class="name">HOME</span>`;
    homeEl.addEventListener('click', async () => {
      activeFile = null;
      await renderDashboard();
      breadcrumbs.innerHTML = '';
    });
    fileTree.appendChild(homeEl);

    const files = activeDomain.files;

    // Build a recursive tree: { children: Map<name, node>, files: [] }
    const root = { children: new Map(), files: [] };

    for (const [path] of files) {
      if (path.endsWith('/')) continue; // skip directory markers
      const parts = path.split('/');
      if (parts.length === 1) {
        root.files.push(path);
      } else {
        let node = root;
        for (let i = 0; i < parts.length - 1; i++) {
          if (!node.children.has(parts[i])) {
            node.children.set(parts[i], { children: new Map(), files: [] });
          }
          node = node.children.get(parts[i]);
        }
        node.files.push(path);
      }
    }

    // Also register empty folders from directory markers
    for (const [path] of files) {
      if (!path.endsWith('/')) continue;
      const folderName = path.slice(0, -1);
      const parts = folderName.split('/');
      let node = root;
      for (const part of parts) {
        if (!node.children.has(part)) {
          node.children.set(part, { children: new Map(), files: [] });
        }
        node = node.children.get(part);
      }
    }

    // Sort top-level files by FILE_ORDER
    root.files.sort((a, b) => fileOrderKey(a, false) - fileOrderKey(b, false));

    // Sort top-level folders by FILE_ORDER
    const sortedFolders = [...root.children.entries()].sort(
      (a, b) => fileOrderKey(a[0], true) - fileOrderKey(b[0], true)
    );

    // Render top files
    for (const f of root.files) {
      const label = f.endsWith('.md') ? f.slice(0, -3) : f;
      fileTree.appendChild(createFileItem(f, label));
    }

    // Render folders recursively
    for (const [name, node] of sortedFolders) {
      fileTree.appendChild(renderTreeNode(name, node, 0, ''));
    }
  }

  function countAllFiles(node) {
    let count = node.files.length;
    for (const [, child] of node.children) {
      count += countAllFiles(child);
    }
    return count;
  }

  function renderTreeNode(name, node, depth, parentPath) {
    const totalFiles = countAllFiles(node);
    const currentPath = parentPath ? `${parentPath}/${name}` : name;

    // Special case: adversarial/workstreams — render workstream entries
    if (currentPath === 'adversarial/workstreams' || currentPath === 'adversarial') {
      return renderAdversarialTreeNode(name, node, depth, currentPath);
    }

    // Special case: adversarial/reviews — render review entries
    if (currentPath === 'adversarial/reviews') {
      return renderReviewsTreeNode(name, node, depth, currentPath);
    }

    // Sort files: by date (newest first), then alphabetically
    node.files.sort((a, b) => {
      const da = extractDate(a);
      const db = extractDate(b);
      if (da && db) return db.localeCompare(da);
      if (da) return -1;
      if (db) return 1;
      return a.localeCompare(b);
    });

    const folderEl = document.createElement('div');
    folderEl.className = 'tree-folder';

    const header = document.createElement('div');
    header.className = 'tree-item';
    header.style.paddingLeft = `${16 + depth * 16}px`;
    header.innerHTML = `<span class="icon">&#9654;</span><span class="name">${escHtml(name.toUpperCase())}</span><span class="badge">${totalFiles}</span>`;

    const childrenEl = document.createElement('div');
    childrenEl.className = 'tree-children-nested';
    childrenEl.style.display = 'none';

    // Render sub-folders first
    const sortedChildren = [...node.children.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    for (const [childName, childNode] of sortedChildren) {
      childrenEl.appendChild(renderTreeNode(childName, childNode, depth + 1, currentPath));
    }

    // Render files
    const keepExtension = currentPath === 'deep-dives' || currentPath === 'session-notes';
    for (const filePath of node.files) {
      const basename = filePath.split('/').pop();
      const label = (!keepExtension && basename.endsWith('.md')) ? basename.slice(0, -3) : basename;
      const item = createFileItem(filePath, label);
      item.style.paddingLeft = `${32 + depth * 16}px`;
      childrenEl.appendChild(item);
    }

    let expanded = false;
    header.addEventListener('click', () => {
      expanded = !expanded;
      childrenEl.style.display = expanded ? 'block' : 'none';
      header.querySelector('.icon').innerHTML = expanded ? '&#9660;' : '&#9654;';
    });

    folderEl.appendChild(header);
    folderEl.appendChild(childrenEl);
    return folderEl;
  }

  function renderAdversarialTreeNode(name, node, depth, currentPath) {
    const folderEl = document.createElement('div');
    folderEl.className = 'tree-folder';

    // Count workstreams and reviews
    const wsNode = currentPath === 'adversarial' ? node.children.get('workstreams') : node;
    const rvNode = currentPath === 'adversarial' ? node.children.get('reviews') : null;
    const wsIds = wsNode ? [...wsNode.children.keys()].sort() : [];
    const rvIds = rvNode ? [...rvNode.children.keys()].sort() : [];
    const totalItems = wsIds.length + rvIds.length;

    const header = document.createElement('div');
    header.className = 'tree-item';
    header.style.paddingLeft = `${16 + depth * 16}px`;
    header.innerHTML = `<span class="icon">&#9654;</span><span class="name">${escHtml(name.toUpperCase())}</span><span class="badge">${totalItems}</span>`;

    const childrenEl = document.createElement('div');
    childrenEl.className = 'tree-children-nested';
    childrenEl.style.display = 'none';

    // Render reviews sub-folder if reviews exist
    if (rvIds.length > 0 && rvNode) {
      childrenEl.appendChild(renderReviewsTreeNode('reviews', rvNode, depth + 1, 'adversarial/reviews'));
    }

    // For each workstream, create a single entry that reads the manifest
    for (const wsId of wsIds) {
      const wsItem = document.createElement('div');
      wsItem.className = 'tree-item ws-tree-item';
      wsItem.style.paddingLeft = `${32 + depth * 16}px`;
      wsItem.dataset.wsId = wsId;

      const prefix = activeDomain.prefix || activeDomain.name.toUpperCase().slice(0, 3);
      wsItem.innerHTML = `<span class="ws-status-dot dash-status-dot dot-gray"></span><span class="name">${escHtml(prefix)}-${escHtml(wsId)}</span>`;

      // Load manifest async to get title and status
      const manifestPath = `adversarial/workstreams/${wsId}/manifest.json`;
      const manifestHandle = activeDomain.files.get(manifestPath);
      if (manifestHandle && typeof manifestHandle.getFile === 'function') {
        readFileHandle(manifestHandle).then(text => {
          try {
            const manifest = JSON.parse(text);
            const dotClass = manifest.status === 'complete' ? 'dot-green' : manifest.status === 'in-progress' ? 'dot-amber' : 'dot-gray';
            const dot = wsItem.querySelector('.ws-status-dot');
            dot.className = `ws-status-dot dash-status-dot ${dotClass}`;
            const title = manifest.question ? manifest.question.slice(0, 45) : '';
            const nameSpan = wsItem.querySelector('.name');
            nameSpan.textContent = `${prefix}-${wsId}` + (title ? ` · ${title}${manifest.question.length > 45 ? '\u2026' : ''}` : '');
          } catch (_) {}
        });
      }

      wsItem.addEventListener('click', () => {
        renderDebateTheatre(wsId);
        activeFile = `adversarial/workstreams/${wsId}/manifest.json`;
        updateHash();
        // Highlight
        fileTree.querySelectorAll('.tree-item').forEach(el => el.classList.remove('active'));
        wsItem.classList.add('active');
      });

      childrenEl.appendChild(wsItem);
    }

    let expanded = false;
    header.addEventListener('click', () => {
      expanded = !expanded;
      childrenEl.style.display = expanded ? 'block' : 'none';
      header.querySelector('.icon').innerHTML = expanded ? '&#9660;' : '&#9654;';
    });

    folderEl.appendChild(header);
    folderEl.appendChild(childrenEl);
    return folderEl;
  }

  function renderReviewsTreeNode(name, node, depth, currentPath) {
    const folderEl = document.createElement('div');
    folderEl.className = 'tree-folder';

    const rvIds = [...node.children.keys()].sort();

    const header = document.createElement('div');
    header.className = 'tree-item';
    header.style.paddingLeft = `${16 + depth * 16}px`;
    header.innerHTML = `<span class="icon">&#9654;</span><span class="name">REVIEWS</span><span class="badge">${rvIds.length}</span>`;

    const childrenEl = document.createElement('div');
    childrenEl.className = 'tree-children-nested';
    childrenEl.style.display = 'none';

    for (const rvId of rvIds) {
      const rvItem = document.createElement('div');
      rvItem.className = 'tree-item rv-tree-item';
      rvItem.style.paddingLeft = `${32 + depth * 16}px`;
      rvItem.dataset.rvId = rvId;

      rvItem.innerHTML = `<span class="ws-status-dot dash-status-dot dot-gray"></span><span class="name">Review #${escHtml(rvId)}</span>`;

      // Load manifest async to get status
      const manifestPath = `adversarial/reviews/${rvId}/manifest.json`;
      const manifestHandle = activeDomain.files.get(manifestPath);
      if (manifestHandle && typeof manifestHandle.getFile === 'function') {
        readFileHandle(manifestHandle).then(text => {
          try {
            const manifest = JSON.parse(text);
            const dotClass = manifest.status === 'complete' ? 'dot-green'
              : (manifest.status === 'running' || manifest.status === 'resolving') ? 'dot-amber'
              : manifest.status === 'auditing' ? 'dot-purple'
              : 'dot-gray';
            const dot = rvItem.querySelector('.ws-status-dot');
            dot.className = `ws-status-dot dash-status-dot ${dotClass}`;
            const issueCount = (manifest.issues || []).length;
            const nameSpan = rvItem.querySelector('.name');
            nameSpan.textContent = `Review #${rvId}` + (issueCount ? ` · ${issueCount} issues` : '');
          } catch (_) {}
        });
      }

      rvItem.addEventListener('click', () => {
        renderReviewTheatre(rvId);
        activeFile = `adversarial/reviews/${rvId}/manifest.json`;
        updateHash();
        fileTree.querySelectorAll('.tree-item').forEach(el => el.classList.remove('active'));
        rvItem.classList.add('active');
      });

      childrenEl.appendChild(rvItem);
    }

    let expanded = false;
    header.addEventListener('click', () => {
      expanded = !expanded;
      childrenEl.style.display = expanded ? 'block' : 'none';
      header.querySelector('.icon').innerHTML = expanded ? '&#9660;' : '&#9654;';
    });

    folderEl.appendChild(header);
    folderEl.appendChild(childrenEl);
    return folderEl;
  }

  // Map file kind → glyph for the tree icon (CSS class adds the type colour)
  const KIND_GLYPHS = {
    md:    '&#128196;', // 📄
    html:  '&#127760;', // 🌐
    pdf:   '&#128209;', // 📑
    docx:  '&#128221;', // 📝
    json:  '&#9881;',   // ⚙
    workstream: '&#128172;', // 💬
    review: '&#128270;',     // 🔍
    other: '&#128196;'
  };

  function createFileItem(path, label) {
    const el = document.createElement('div');
    el.className = 'tree-item';
    el.dataset.path = path;
    const meta = (activeDomain && activeDomain.fileMeta && activeDomain.fileMeta.get(path)) || classifyFile(path);
    const kind = meta.kind;
    const glyph = KIND_GLYPHS[kind] || KIND_GLYPHS.other;
    el.innerHTML = `<span class="icon ftype-${kind}">${glyph}</span><span class="name">${escHtml(label)}</span>`;
    el.addEventListener('click', () => openFile(path));
    return el;
  }

  function extractDate(filename) {
    const m = filename.match(/(\d{4}-\d{2}-\d{2})/);
    return m ? m[1] : null;
  }

  // ── Adversarial Workstream Helpers ──

  function detectWorkstreams() {
    const wsMap = new Map(); // id → { manifestPath, files: [] }
    for (const [path] of activeDomain.files) {
      const m = path.match(/^adversarial\/workstreams\/(\d+)\//);
      if (!m) continue;
      const id = m[1];
      if (!wsMap.has(id)) wsMap.set(id, { id, manifestPath: null, files: [] });
      const entry = wsMap.get(id);
      entry.files.push(path);
      if (path.endsWith('/manifest.json')) entry.manifestPath = path;
    }
    return wsMap;
  }

  function synthesizeVerdictFromPassMeta(passMeta) {
    if (!passMeta) return null;
    const lean = passMeta.arbiter_lean;
    const decision = lean === 'STOP'
      ? 'CONCLUDE'
      : passMeta.user_decision === 'abandon'
        ? 'ESCALATE'
        : lean
          ? 'REFINE'
          : null;
    if (!decision) return null;
    return {
      decision,
      confidence: '',
      reasoning: '',
      refinement_questions: [],
      needs_human_input: []
    };
  }

  async function loadWorkstreamData(workstreamId) {
    const prefix = `adversarial/workstreams/${workstreamId}/`;
    const getFile = async (name) => {
      const handle = activeDomain.files.get(prefix + name);
      if (!handle || typeof handle.getFile !== 'function') return null;
      try { return await readFileHandle(handle); } catch (_) { return null; }
    };

    const manifestRaw = await getFile('manifest.json');
    if (!manifestRaw) return null;
    let manifest;
    try { manifest = JSON.parse(manifestRaw); } catch (_) { return null; }

    const isNew = manifest.target_id !== undefined;

    const passFile = (n, role) => {
      if (!isNew) {
        const oldName = {
          research: 'research',
          analysis: 'analysis',
          review:   'review',
          counter:  'counter',
          arbiter:  'arbiter'
        }[role];
        return `pass-${n}-${oldName}.md`;
      }
      const newName = {
        research: 'researcher',
        analysis: 'analyst',
        review:   'reviewer',
        counter:  'counter-thinker',
        arbiter:  'arbiter'
      }[role];
      return n === 1 ? `${newName}.md` : `passes/pass-${n}/${newName}.md`;
    };

    const passes = [];
    const passCount = isNew
      ? (Array.isArray(manifest.passes) && manifest.passes.length > 0
          ? manifest.passes.length
          : (manifest.current_pass || 1))
      : (manifest.current_pass || 10);

    for (let n = 1; n <= passCount; n++) {
      const pass = {
        num: n,
        research: await getFile(passFile(n, 'research')),
        analysis: await getFile(passFile(n, 'analysis')),
        review:   await getFile(passFile(n, 'review')),
        counter:  await getFile(passFile(n, 'counter')),
        arbiter:  await getFile(passFile(n, 'arbiter')),
        verdict: null,
        briefing: null,
        refinementPrompt: null,
        arbiterLean: null,
        userDecision: null,
        agentsRun: []
      };

      if (!isNew) {
        // Defence in depth: some old workstreams use the longer counter-arguments.md name
        if (!pass.counter) {
          pass.counter = await getFile(`pass-${n}-counter-arguments.md`);
        }
        pass.briefing = await getFile(`pass-${n}-research-briefing.md`);
        const verdictRaw = await getFile(`pass-${n}-verdict.json`);
        if (!verdictRaw && n > 1) break;
        if (verdictRaw) {
          try { pass.verdict = JSON.parse(verdictRaw); } catch (_) {}
        }
      } else {
        const meta = Array.isArray(manifest.passes) ? manifest.passes[n - 1] : null;
        if (meta) {
          pass.arbiterLean = meta.arbiter_lean || null;
          pass.userDecision = meta.user_decision || null;
          pass.agentsRun = Array.isArray(meta.agents_run) ? meta.agents_run : [];
          pass.verdict = synthesizeVerdictFromPassMeta(meta);
        }
        if (n > 1) {
          pass.refinementPrompt = await getFile(`passes/pass-${n}/refinement-prompt.md`);
        }
        // Stop iterating once we have a pass with no role outputs and no manifest entry
        if (!meta && !pass.research && !pass.analysis && !pass.arbiter) {
          break;
        }
      }

      passes.push(pass);
    }

    const synthesisRaw = isNew
      ? (await getFile('synthesizer.md')) || (await getFile('synthesis.md'))
      : (await getFile('synthesis.md')) || (await getFile('synthesizer.md'));

    return {
      id: workstreamId,
      question: isNew ? (manifest.initial_question || manifest.question || '') : (manifest.question || ''),
      thesis: manifest.thesis || null,
      status: manifest.status,
      manifest,
      format: isNew ? 'new' : 'old',
      passes,
      synthesis: synthesisRaw,
      synthesisStructured: isNew ? parsePathForward(synthesisRaw) : null,
      piFeedback: await getFile('pi-feedback.md')
    };
  }

  function extractDebatePoints(mdText, sectionFilter) {
    // sectionFilter: 'for' = only Argument For sections, 'against' = only counter-arguments/Argument Against
    // null/undefined = all argument sections
    if (!mdText) return [];
    const tokens = marked.lexer(mdText);
    const points = [];
    let currentHeading = null;
    let currentBody = '';
    let currentTags = [];
    let inArgumentSection = false;
    let currentSectionType = null; // 'for' or 'against'

    const flushPoint = () => {
      if (currentHeading) {
        points.push({ heading: currentHeading, body: currentBody.trim(), tags: currentTags });
      }
      currentHeading = null;
      currentBody = '';
      currentTags = [];
    };

    const extractTags = (raw) => {
      const tagMatches = raw.match(/\[(EMPIRICAL|INFERENTIAL|SPECULATIVE|HIGH|MEDIUM|LOW|Gap)\]/gi);
      if (tagMatches) {
        for (const t of tagMatches) {
          const tag = t.slice(1, -1).toUpperCase();
          if (['EMPIRICAL', 'INFERENTIAL', 'SPECULATIVE', 'GAP'].includes(tag)) {
            currentTags.push({ type: 'evidence', label: tag.charAt(0) + tag.slice(1).toLowerCase() });
          } else {
            currentTags.push({ type: 'confidence', label: tag });
          }
        }
      }
      return raw.replace(/\[(EMPIRICAL|INFERENTIAL|SPECULATIVE|HIGH|MEDIUM|LOW|Gap)\]/gi, '').trim();
    };

    for (const token of tokens) {
      if (token.type === 'heading' && token.depth === 2) {
        const isFor = /argument for|analytical assessment|chains? of reasoning/i.test(token.text);
        const isAgainst = /argument against|counter-argument|counter-arguments and alternative|opposing view/i.test(token.text);
        if (isFor || isAgainst) {
          flushPoint();
          currentSectionType = isFor ? 'for' : 'against';
          inArgumentSection = !sectionFilter || sectionFilter === currentSectionType;
          continue;
        } else if (currentSectionType) {
          flushPoint();
          inArgumentSection = false;
          currentSectionType = null;
        }
      }

      // ### headings are always valid points
      if (token.type === 'heading' && token.depth === 3) {
        flushPoint();
        currentHeading = token.text;
      }
      // **Bold chain** lines as points (analysis format: **Chain N: title**)
      else if (token.type === 'paragraph' && inArgumentSection) {
        const raw = token.raw || token.text || '';
        const boldMatch = raw.match(/^\*\*(.+?)\*\*/);
        if (boldMatch && !/^Strength:|^Failure Mode|^Implication/i.test(boldMatch[1])) {
          flushPoint();
          currentHeading = boldMatch[1].replace(/^Chain \d+:\s*/, '');
          const rest = extractTags(raw.replace(/^\*\*(.+?)\*\*\s*/, ''));
          if (rest) currentBody = rest;
        } else if (currentHeading) {
          const cleanText = extractTags(raw);
          if (cleanText && !currentBody) currentBody = cleanText;
        }
      }
      // Regular paragraph body under a heading
      else if (currentHeading && (token.type === 'paragraph' || token.type === 'text')) {
        const raw = token.raw || token.text || '';
        const cleanText = extractTags(raw);
        if (cleanText && !currentBody) currentBody = cleanText;
      }
    }
    flushPoint();
    return points;
  }

  function extractReviewSummary(reviewMd) {
    if (!reviewMd) return null;
    // New format: "## Critical Review" or "## Review" (Reviewer role in new adversarial engine)
    const criticalMatch = reviewMd.match(/##\s+(?:Critical\s+Review|Review)\b[^\n]*\n+([\s\S]*?)(?=\n## |\n---|\n$)/);
    if (criticalMatch) {
      const lines = criticalMatch[1].trim().split('\n').filter(l => l.trim() && !l.startsWith('---'));
      return lines.slice(0, 3).join(' ').slice(0, 400);
    }
    // Old format: "## 1. Reasoning Quality" or similar
    const qualityMatch = reviewMd.match(/## 1\. Reasoning Quality\n+([\s\S]*?)(?=\n## |\n---|\n$)/);
    if (qualityMatch) {
      const lines = qualityMatch[1].trim().split('\n').filter(l => l.trim());
      return lines.slice(0, 3).join(' ').slice(0, 400);
    }
    // Fallback: first paragraph
    const firstPara = reviewMd.match(/\n\n([^#\n][^\n]+)/);
    return firstPara ? firstPara[1].slice(0, 400) : null;
  }

  function extractOutputIds(synthesisText) {
    const ids = new Set();
    const regex = /\b([TQ])-([A-Z]{2,6})-(\d+)\b/g;
    let match;
    while ((match = regex.exec(synthesisText)) !== null) {
      ids.add(match[0]);
    }
    return [...ids].sort();
  }

  function parsePathForward(md) {
    if (!md) return null;
    const tokens = marked.lexer(md);

    // Locate the ## Path Forward heading and the slice of tokens that follow it
    // until the next H2 or end-of-doc.
    let inPathForward = false;
    let pfStart = -1;
    let pfEnd = tokens.length;
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      if (t.type === 'heading' && t.depth === 2) {
        if (/^path forward\b/i.test(t.text)) {
          inPathForward = true;
          pfStart = i + 1;
        } else if (inPathForward) {
          pfEnd = i;
          break;
        }
      }
    }
    if (pfStart < 0) return null;
    const slice = tokens.slice(pfStart, pfEnd);

    const result = {
      thesisCandidates: [],
      questionCandidates: [],
      resolveOriginal: '',
      deepDive: ''
    };

    // Walk slice. Track current H3 bucket, and within Thesis/Question buckets
    // track open #### Candidate blocks (id, title, accumulated raw markdown).
    let currentH3 = null; // 'thesis' | 'questions' | 'resolve' | 'deepdive' | null
    let currentCandidate = null;
    let stringBuffer = []; // for resolve/deepdive sections

    const flushCandidate = () => {
      if (currentCandidate) {
        currentCandidate.body = currentCandidate.bodyParts.join('').trim();
        delete currentCandidate.bodyParts;
        if (currentH3 === 'thesis') result.thesisCandidates.push(currentCandidate);
        else if (currentH3 === 'questions') result.questionCandidates.push(currentCandidate);
        currentCandidate = null;
      }
    };
    const flushSimpleSection = () => {
      const joined = stringBuffer.join(' ').replace(/\s+/g, ' ').trim();
      if (joined) {
        if (currentH3 === 'resolve') result.resolveOriginal = joined;
        else if (currentH3 === 'deepdive') result.deepDive = joined;
      }
      stringBuffer = [];
    };

    for (const t of slice) {
      if (t.type === 'heading' && t.depth === 3) {
        flushCandidate();
        flushSimpleSection();
        const h = t.text.toLowerCase();
        if (/thesis candidates?/.test(h)) currentH3 = 'thesis';
        else if (/new questions?/.test(h)) currentH3 = 'questions';
        else if (/resolve (the )?original/.test(h)) currentH3 = 'resolve';
        else if (/deep[- ]dive/.test(h)) currentH3 = 'deepdive';
        else currentH3 = null;
        continue;
      }

      if (t.type === 'heading' && t.depth === 4 && (currentH3 === 'thesis' || currentH3 === 'questions')) {
        flushCandidate();
        // #### Candidate T-DOM-N: Title   OR   #### Candidate Q-DOM-N: Title
        const m = t.text.match(/Candidate\s+([TQ]-[A-Z]{2,8}-\d+)\s*[:\-–]\s*(.+)$/i);
        if (m) {
          currentCandidate = { id: m[1].toUpperCase(), title: m[2].trim(), bodyParts: [] };
        } else {
          // Heading without recognised candidate id pattern — still capture as a card
          currentCandidate = { id: '', title: t.text.replace(/^Candidate\s+/i, '').trim(), bodyParts: [] };
        }
        continue;
      }

      if (currentCandidate) {
        // Accumulate raw markdown from non-heading tokens, plus subordinate headings (### already handled, #### already handled, but ##### could appear)
        if (t.raw) currentCandidate.bodyParts.push(t.raw);
        continue;
      }

      if (currentH3 === 'resolve' || currentH3 === 'deepdive') {
        if (t.type === 'paragraph' || t.type === 'text') {
          stringBuffer.push(t.text || t.raw || '');
        } else if (t.type === 'code') {
          stringBuffer.push(t.text || '');
        } else if (t.type === 'list') {
          // Use the first item's text
          const first = t.items && t.items[0];
          if (first) stringBuffer.push(first.text || '');
        }
      }
    }
    flushCandidate();
    flushSimpleSection();

    if (
      result.thesisCandidates.length === 0 &&
      result.questionCandidates.length === 0 &&
      !result.resolveOriginal &&
      !result.deepDive
    ) {
      return null;
    }
    return result;
  }

  function extractEvidenceItems(researchMd) {
    if (!researchMd) return [];
    const items = [];
    const tokens = marked.lexer(researchMd);
    for (const token of tokens) {
      if (token.type === 'heading' && token.depth === 3) {
        items.push(token.text);
      }
    }
    return items.slice(0, 6);
  }

  async function renderDebateTheatre(workstreamId) {
    const ws = await loadWorkstreamData(workstreamId);
    if (!ws) {
      content.innerHTML = '<div class="md-content"><p>Could not load workstream data.</p></div>';
      return;
    }

    const prefix = activeDomain.prefix || activeDomain.name.toUpperCase();
    let html = '<div class="theatre">';

    // Header — question box with sub-headings.
    // Old format includes an initial thesis; new format does not.
    html += `<div class="theatre-question">
      <h4 class="theatre-sub-heading">Initial Question</h4>
      <p>${escHtml(ws.question)}</p>
      ${ws.thesis ? `<h4 class="theatre-sub-heading">Initial Thesis</h4><p>${escHtml(ws.thesis)}</p>` : ''}
    </div>`;

    // Synthesis — moved above the spine
    if (ws.status === 'complete' && ws.synthesis) {
      const synthText = ws.synthesis.replace(/^---[\s\S]*?---\n*/, '');
      const outputIds = extractOutputIds(synthText);
      const reverseIds = workstreamOutputs.get(workstreamId);
      if (reverseIds) reverseIds.forEach(id => outputIds.push(id));
      const uniqueOutputIds = [...new Set(outputIds)];
      const outputPills = uniqueOutputIds.map(id => {
        const cls = id.startsWith('T-') ? 'thesis-ref' : 'question-ref';
        return `<span class="output-ref ${cls}" data-id="${escHtml(id)}">${escHtml(id)}</span>`;
      }).join('');
      html += `<div class="theatre-synthesis">
        <h3>Synthesis</h3>
        ${outputPills ? `<div class="synthesis-outputs"><span class="synthesis-outputs-label">Generated</span>${outputPills}</div>` : ''}
        <div class="synthesis-body">${marked.parse(synthText)}</div>
      </div>`;
    } else {
      const statusLabel = ws.status === 'awaiting_feedback'
        ? 'Awaiting human feedback before continuing.'
        : ws.status === 'running'
        ? 'Adversarial process is currently running.'
        : 'Adversarial process has not completed yet.';
      html += `<div class="theatre-synthesis-pending">
        <h3>Synthesis</h3>
        <p>${escHtml(statusLabel)}</p>
      </div>`;
    }

    // Path Forward — new format only; surfaces synthesizer.md Path Forward subsections
    if (ws.synthesisStructured) {
      const pf = ws.synthesisStructured;
      const candCard = (c, cls, refCls) => `
        <div class="pf-card ${cls}">
          <div class="pf-card-header">
            ${c.id ? `<span class="output-ref ${refCls}" data-id="${escHtml(c.id)}">${escHtml(c.id)}</span>` : ''}
            <span class="pf-card-title">${escHtml(c.title)}</span>
          </div>
          ${c.body ? `<div class="pf-card-body">${marked.parse(c.body)}</div>` : ''}
        </div>`;
      const thesisGroup = pf.thesisCandidates.length > 0
        ? `<div class="pf-group"><h4>Thesis candidates</h4>${pf.thesisCandidates.map(c => candCard(c, 'pf-thesis', 'thesis-ref')).join('')}</div>`
        : '';
      const questionGroup = pf.questionCandidates.length > 0
        ? `<div class="pf-group"><h4>New questions raised</h4>${pf.questionCandidates.map(c => candCard(c, 'pf-question', 'question-ref')).join('')}</div>`
        : '';
      const resolveLine = pf.resolveOriginal
        ? `<div class="pf-resolve"><span class="pf-label">Resolves original:</span> ${marked.parseInline(pf.resolveOriginal)}</div>`
        : '';
      const deepLine = pf.deepDive
        ? `<div class="pf-deepdive"><span class="pf-label">Deep dive:</span> ${marked.parseInline(pf.deepDive)}</div>`
        : '';
      html += `<div class="theatre-path-forward">
        <h3>Path Forward</h3>
        ${resolveLine}
        ${thesisGroup}
        ${questionGroup}
        ${deepLine}
      </div>`;
    }

    // Spine wrapper
    html += '<div class="theatre-spine">';

    // Rounds
    for (const pass of ws.passes) {
      const forPoints = extractDebatePoints(pass.analysis, 'for');
      const againstPoints = extractDebatePoints(pass.counter);
      const reviewSummary = extractReviewSummary(pass.review);
      const evidenceItems = extractEvidenceItems(pass.research);
      const isLast = pass.num === ws.passes.length;
      const roundLabel = isLast && ws.status === 'complete' ? `Pass ${pass.num} — Final` : `Pass ${pass.num}`;

      // Extract verdict before opening round div
      const decision = pass.verdict ? (pass.verdict.decision || '').toUpperCase() : '';
      const confidence = pass.verdict ? (pass.verdict.confidence || '').toUpperCase() : '';
      const verdictKey = decision === 'CONCLUDE' ? 'conclude' : decision === 'ESCALATE' ? 'escalate' : 'refine';
      const verdictClass = `verdict-${verdictKey}`;
      const confClass = confidence === 'HIGH' ? 'confidence-high' : confidence === 'LOW' ? 'confidence-low' : 'confidence-medium';
      const reasoning = pass.verdict ? (pass.verdict.reasoning || (pass.arbiter ? pass.arbiter.split('\n').find(l => l.trim() && !l.startsWith('#') && !l.startsWith('---')) : '') || '') : '';

      const leanBadge = pass.arbiterLean
        ? `<span class="lean-badge lean-${pass.arbiterLean.toLowerCase()}">${escHtml(pass.arbiterLean)}</span>`
        : '';
      const udBadge = pass.userDecision
        ? `<span class="user-decision-badge ud-${pass.userDecision.replace(/_/g, '-')}">${escHtml(pass.userDecision.replace(/_/g, ' '))}</span>`
        : '';

      html += `<div class="round round-${verdictKey} collapsed">
        <div class="spine-dot ${verdictKey}"></div>
        <div class="round-header">
          <div class="round-label">${escHtml(roundLabel)}</div>
          ${pass.verdict ? `<span class="verdict-badge ${verdictClass}">${escHtml(decision)}</span>
          ${confidence ? `<span class="confidence-badge ${confClass}">${escHtml(confidence)}</span>` : ''}` : ''}
          ${leanBadge}
          ${udBadge}
          <span class="round-chevron">&#9654;</span>
        </div>
        <div class="round-body">`;

      // Refinement prompt — new format, pass N > 1 only
      if (pass.refinementPrompt) {
        html += `<details class="refinement-prompt">
          <summary>Refinement prompt for this pass</summary>
          <div class="md-content">${marked.parse(pass.refinementPrompt)}</div>
        </details>`;
      }

      // Research stage
      if (evidenceItems.length > 0) {
        html += `<div class="stage">
          <div class="stage-label research">Research</div>
          <div class="stage-content">
            <ul>${evidenceItems.map(e => `<li>${escHtml(e)}</li>`).join('')}</ul>
          </div>
        </div>`;
      }

      // Analysis stage
      html += `<div class="stage">
        <div class="stage-label analysis">Analysis</div>
        <div class="debate-row">
          <div class="debate-side for-side">
            <div class="debate-side-header">
              <div class="debate-side-label">${pass.num > 1 ? 'For (Revised)' : 'For'}</div>
            </div>
            ${renderDebatePointsHtml(forPoints)}
          </div>

          <div class="debate-vs">VS</div>

          <div class="debate-side against-side">
            <div class="debate-side-header">
              <div class="debate-side-label">${pass.num > 1 ? 'Against (New)' : 'Against'}</div>
            </div>
            ${renderDebatePointsHtml(againstPoints)}
          </div>
        </div>
      </div>`;

      // Quality Review stage
      if (reviewSummary) {
        html += `<div class="stage">
          <div class="stage-label review">Quality Review</div>
          <div class="stage-content">${escHtml(reviewSummary)}</div>
        </div>`;
      }

      // Arbiter stage
      if (pass.verdict) {
        html += `<div class="stage">
          <div class="stage-label arbiter">Arbiter</div>
          <div class="arbiter-row">
            <span class="verdict-badge ${verdictClass}">${escHtml(decision)}</span>
            ${confidence ? `<span class="confidence-badge ${confClass}">${escHtml(confidence)}</span>` : ''}
            ${leanBadge}
            ${udBadge}
            ${reasoning ? `<span class="arbiter-reasoning">${escHtml(reasoning.slice(0, 500))}</span>` : ''}
          </div>`;

        // Refinement questions for REFINE verdicts
        if (decision === 'REFINE' && pass.verdict.refinement_questions && pass.verdict.refinement_questions.length > 0) {
          html += `<div class="refinement-questions">
            <h5>Refinement Questions</h5>
            <ol>${pass.verdict.refinement_questions.map(q => `<li>${escHtml(q)}</li>`).join('')}</ol>
          </div>`;
        }

        html += `</div>`; // close arbiter .stage
      }

      // Human Input stage (whenever arbiter included needs_human_input)
      if (pass.verdict && pass.verdict.needs_human_input && pass.verdict.needs_human_input.length > 0) {
        const humanItems = pass.verdict.needs_human_input;
        html += `<div class="stage human-input">
          <div class="stage-label human-input">Human Input</div>
          <div class="stage-content">
            <ul>${humanItems.map(item => `<li>${escHtml(typeof item === 'string' ? item : JSON.stringify(item))}</li>`).join('')}</ul>
          </div>
        </div>`;
      }

      html += `</div></div>`; // close .round-body and .round
    }

    html += '</div>'; // close .theatre-spine
    html += '</div>'; // close .theatre

    content.innerHTML = html;
    postProcessIds(content);

    // Bind output-ref pills to navigateToId
    content.querySelectorAll('.output-ref[data-id]').forEach(el => {
      const id = el.dataset.id;
      el.title = getIdTitle(id);
      el.addEventListener('click', () => navigateToId(id));
    });

    // Bind collapsible round headers
    content.querySelectorAll('.round-header').forEach(header => {
      header.addEventListener('click', () => {
        header.closest('.round').classList.toggle('collapsed');
      });
    });

    // Update breadcrumbs
    const wsTitle = ws.question.length > 50 ? ws.question.slice(0, 47) + '\u2026' : ws.question;
    const domainLabel = activeDomain.prefix || activeDomain.name;
    breadcrumbs.innerHTML = `<span class="crumb-link" onclick="document.querySelector('#domain-selector').dispatchEvent(new Event('change'))">${escHtml(domainLabel)}</span><span class="sep">/</span><span class="crumb-link">adversarial</span><span class="sep">/</span><span>${escHtml(prefix)}-${escHtml(workstreamId)} · ${escHtml(wsTitle)}</span>`;

    if (graphView) toggleView(false);
  }

  function renderDebatePointsHtml(points) {
    if (points.length === 0) return '<div class="debate-point" style="color:var(--text-muted)">No structured arguments extracted</div>';
    // Show first 4 points max for readability
    return points.slice(0, 4).map(p => {
      // Deduplicate: show unique evidence types only
      const evidenceTypes = new Set();
      for (const t of p.tags) {
        if (t.type === 'evidence') evidenceTypes.add(t.label.toLowerCase());
      }
      const tags = [...evidenceTypes].map(label => {
        const cls = label === 'empirical' ? 'tag-empirical'
          : label === 'inferential' ? 'tag-inferential'
          : 'tag-speculative';
        return `<span class="tag ${cls}">${escHtml(label.charAt(0).toUpperCase() + label.slice(1))}</span>`;
      });
      // Show highest confidence only
      const confOrder = { HIGH: 3, MEDIUM: 2, LOW: 1 };
      let bestConf = null;
      for (const t of p.tags) {
        if (t.type === 'confidence' && (!bestConf || (confOrder[t.label] || 0) > (confOrder[bestConf] || 0))) {
          bestConf = t.label;
        }
      }
      const confTags = bestConf ? [`<span class="tag ${bestConf === 'HIGH' ? 'tag-empirical' : bestConf === 'LOW' ? 'tag-speculative' : 'tag-inferential'}">${escHtml(bestConf)}</span>`] : [];
      const allTags = [...tags, ...confTags];
      return `<div class="debate-point">
        <strong>${escHtml(p.heading)}</strong>
        ${p.body ? escHtml(p.body.slice(0, 300)) : ''}
        ${allTags.length > 0 ? `<div class="evidence-tags">${allTags.join('')}</div>` : ''}
      </div>`;
    }).join('');
  }

  // ── Review Theatre (Design Review) ──

  async function loadReviewData(reviewId) {
    const prefix = `adversarial/reviews/${reviewId}/`;
    const getFile = async (name) => {
      const handle = activeDomain.files.get(prefix + name);
      if (!handle || typeof handle.getFile !== 'function') return null;
      try { return await readFileHandle(handle); } catch (_) { return null; }
    };

    const manifestRaw = await getFile('manifest.json');
    if (!manifestRaw) return null;
    let manifest;
    try { manifest = JSON.parse(manifestRaw); } catch (_) { return null; }

    // Load discovery files
    const discovery = [];
    for (const [path, handle] of activeDomain.files) {
      if (path.startsWith(prefix + 'discovery/') && path.endsWith('.md')) {
        const name = path.replace(prefix + 'discovery/', '');
        try {
          const content = await readFileHandle(handle);
          discovery.push({ name, content });
        } catch (_) {}
      }
    }

    // Load issue files
    const issues = [];
    for (const [path, handle] of activeDomain.files) {
      if (path.startsWith(prefix + 'issues/') && path.endsWith('.md')) {
        const name = path.replace(prefix + 'issues/', '').replace('.md', '');
        try {
          const content = await readFileHandle(handle);
          issues.push({ id: name, content });
        } catch (_) {}
      }
    }
    issues.sort((a, b) => a.id.localeCompare(b.id));

    // Load resolution files
    const resolutions = new Map();
    for (const [path, handle] of activeDomain.files) {
      if (path.startsWith(prefix + 'resolutions/') && path.endsWith('.md')) {
        const name = path.replace(prefix + 'resolutions/', '').replace('.md', '');
        try {
          const content = await readFileHandle(handle);
          // Group by issue ID (e.g., ISS-001-solution-1 → ISS-001)
          const issueId = name.replace(/-(solution-\d+|quickfix|comparison|scrutiny|simplified)$/, '');
          if (!resolutions.has(issueId)) resolutions.set(issueId, []);
          resolutions.get(issueId).push({ name, content });
        } catch (_) {}
      }
    }

    const summary = await getFile('summary.md');
    const autonomousLog = await getFile('autonomous-log.md');
    const pendingLearnings = await getFile('pending-learnings.md');

    // Load normalization files
    const normalization = [];
    for (const [path, handle] of activeDomain.files) {
      if (path.startsWith(prefix + 'normalization/') && path.endsWith('.md')) {
        const name = path.replace(prefix + 'normalization/', '');
        try {
          const content = await readFileHandle(handle);
          normalization.push({ name, content });
        } catch (_) {}
      }
    }

    return { id: reviewId, manifest, discovery, issues, resolutions, summary, autonomousLog, pendingLearnings, normalization };
  }

  function parseIssueFile(content) {
    const result = { title: '', severity: '', status: '', flaggedBy: '', level: '', section: '', whatsWrong: '', whyItMatters: '', traceability: '', proposedFix: '', track: '', resolutionStatus: '' };
    const titleMatch = content.match(/^# (ISS-\d+):\s*(.+)/m);
    if (titleMatch) { result.id = titleMatch[1]; result.title = titleMatch[2]; }
    const severityMatch = content.match(/\*\*Severity:\*\*\s*(.+)/i);
    if (severityMatch) result.severity = severityMatch[1].trim().toLowerCase();
    const statusMatch = content.match(/\*\*Status:\*\*\s*(.+)/i);
    if (statusMatch) result.status = statusMatch[1].trim().toLowerCase();
    const flaggedMatch = content.match(/\*\*Flagged By:\*\*\s*(.+)/i);
    if (flaggedMatch) result.flaggedBy = flaggedMatch[1].trim();
    const levelMatch = content.match(/\*\*Discovery Level:\*\*\s*(.+)/i);
    if (levelMatch) result.level = levelMatch[1].trim().toLowerCase();
    const sectionMatch = content.match(/\*\*Section:\*\*\s*(.+)/i);
    if (sectionMatch) result.section = sectionMatch[1].trim();
    const trackMatch = content.match(/\*\*Track:\*\*\s*(.+)/i);
    if (trackMatch) result.track = trackMatch[1].trim().toLowerCase();
    const resStatusMatch = content.match(/\*\*Resolution Status:\*\*\s*(.+)/i);
    if (resStatusMatch) result.resolutionStatus = resStatusMatch[1].trim().toLowerCase();

    // Extract body sections
    const sections = content.split(/^## /m);
    for (const sec of sections) {
      if (sec.startsWith("What's Wrong")) result.whatsWrong = sec.replace(/^What's Wrong\n+/, '').trim();
      else if (sec.startsWith('Why It Matters')) result.whyItMatters = sec.replace(/^Why It Matters\n+/, '').trim();
      else if (sec.startsWith('Traceability')) result.traceability = sec.replace(/^Traceability\n+/, '').trim();
      else if (sec.startsWith('Proposed Fix')) result.proposedFix = sec.replace(/^Proposed Fix\n+/, '').split(/^---/m)[0].trim();
    }
    return result;
  }

  async function renderReviewTheatre(reviewId) {
    const review = await loadReviewData(reviewId);
    if (!review) {
      content.innerHTML = '<div class="md-content"><p>Could not load review data.</p></div>';
      return;
    }

    const manifest = review.manifest;
    const domainLabel = activeDomain.prefix || activeDomain.name;
    let html = '<div class="review-theatre">';

    // Header — review config summary
    html += `<div class="review-header">
      <h3>Design Review #${escHtml(reviewId)}</h3>
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:12px">
        <span class="verdict-badge ${manifest.status === 'complete' ? 'verdict-conclude'
          : (manifest.status === 'running' || manifest.status === 'resolving') ? 'verdict-refine'
          : manifest.status === 'auditing' ? 'verdict-approve-changes'
          : 'verdict-neutral'}">${escHtml((manifest.status || '').toUpperCase())}</span>
        ${manifest.phase ? `<span class="phase-badge phase-${manifest.phase.replace(/[-_]/g, '-')}">${escHtml(manifest.phase.toUpperCase())}</span>` : ''}
        <span style="font-size:12px;color:var(--text-dim)">${escHtml(manifest.artifact_type || '')}</span>
      </div>
      <div class="review-config-grid">
        <div class="review-config-item"><strong>Levels</strong>${escHtml((manifest.config.levels || []).join(', '))}</div>
        <div class="review-config-item"><strong>Sections</strong>${escHtml((manifest.config.sections || []).join(', '))}</div>
        <div class="review-config-item"><strong>Perspectives</strong>${escHtml((manifest.config.perspectives || []).join(', '))}</div>
      </div>
    </div>`;

    // Stats cards
    const issuesByStatus = { critical: 0, major: 0, minor: 0, accepted: 0, deferred: 0, open: 0 };
    const parsedIssues = review.issues.map(iss => {
      const parsed = parseIssueFile(iss.content);
      parsed.rawContent = iss.content;
      if (parsed.severity === 'critical') issuesByStatus.critical++;
      else if (parsed.severity === 'major') issuesByStatus.major++;
      else issuesByStatus.minor++;
      if (parsed.resolutionStatus.includes('accepted')) issuesByStatus.accepted++;
      else if (parsed.resolutionStatus.includes('deferred')) issuesByStatus.deferred++;
      else issuesByStatus.open++;
      return parsed;
    });

    if (parsedIssues.length > 0) {
      html += `<div class="review-stats-row">
        <div class="review-stat-card stat-critical"><div class="stat-value">${issuesByStatus.critical}</div><div class="stat-label">Critical</div></div>
        <div class="review-stat-card stat-major"><div class="stat-value">${issuesByStatus.major}</div><div class="stat-label">Major</div></div>
        <div class="review-stat-card stat-minor"><div class="stat-value">${issuesByStatus.minor}</div><div class="stat-label">Minor</div></div>
      </div>
      <div class="review-stats-row">
        <div class="review-stat-card stat-accepted"><div class="stat-value">${issuesByStatus.accepted}</div><div class="stat-label">Accepted</div></div>
        <div class="review-stat-card stat-deferred"><div class="stat-value">${issuesByStatus.deferred}</div><div class="stat-label">Deferred</div></div>
        <div class="review-stat-card stat-open"><div class="stat-value">${issuesByStatus.open}</div><div class="stat-label">Open</div></div>
      </div>`;
    }

    // Discovery findings (collapsible per level)
    if (review.discovery.length > 0) {
      html += '<div class="review-discovery">';
      html += '<h3>Discovery Findings</h3>';

      const levels = { section: [], 'cross': [], holistic: [] };
      for (const d of review.discovery) {
        if (d.name.startsWith('section-')) levels.section.push(d);
        else if (d.name.startsWith('cross-')) levels.cross.push(d);
        else if (d.name.startsWith('holistic-')) levels.holistic.push(d);
      }

      const levelNames = { section: 'Section-Level', 'cross': 'Cross-Section', holistic: 'Holistic' };
      for (const [key, files] of Object.entries(levels)) {
        if (files.length === 0) continue;
        html += `<div class="discovery-level">
          <div class="discovery-level-header" onclick="this.parentElement.classList.toggle('expanded')">
            ${escHtml(levelNames[key])}
            <span class="badge">${files.length} files</span>
          </div>
          <div class="discovery-level-body">`;
        for (const f of files) {
          const label = f.name.replace('.md', '').replace(/-/g, ' ');
          const preview = f.content.replace(/^#.*\n/gm, '').trim().slice(0, 200);
          html += `<div class="discovery-file-entry">
            <div class="discovery-file-label">${escHtml(label)}</div>
            <div>${escHtml(preview)}${f.content.length > 200 ? '\u2026' : ''}</div>
          </div>`;
        }
        html += '</div></div>';
      }
      html += '</div>';
    }

    // Issue cards
    if (parsedIssues.length > 0) {
      html += '<div class="review-issues"><h3>Issues</h3>';

      // Sort by severity
      const sevOrder = { critical: 0, major: 1, minor: 2 };
      parsedIssues.sort((a, b) => (sevOrder[a.severity] ?? 3) - (sevOrder[b.severity] ?? 3));

      for (const iss of parsedIssues) {
        const sevClass = `severity-border-${iss.severity || 'minor'}`;
        const resBadgeClass = iss.resolutionStatus.includes('accepted') ? 'resolution-accepted'
          : iss.resolutionStatus.includes('rejected') ? 'resolution-rejected'
          : iss.resolutionStatus.includes('deferred') ? 'resolution-deferred'
          : iss.resolutionStatus.includes('investigating') ? 'resolution-investigating'
          : 'resolution-open';

        const perspectives = (iss.flaggedBy || '').split(/[,;]/).map(p => p.trim()).filter(Boolean);
        const perspPills = perspectives.map(p => `<span class="perspective-label">${escHtml(p)}</span>`).join('');

        html += `<div class="issue-card ${sevClass}">
          <div class="issue-card-header" onclick="this.parentElement.classList.toggle('expanded')">
            <span class="issue-id">${escHtml(iss.id || '')}</span>
            <span class="issue-title">${escHtml(iss.title)}</span>
            <span class="issue-meta">
              ${iss.track ? `<span class="track-badge track-${iss.track}">${escHtml(iss.track.toUpperCase())}</span>` : ''}
              ${iss.level ? `<span class="level-badge">${escHtml(iss.level.toUpperCase())}</span>` : ''}
              <span class="severity-badge severity-${iss.severity || 'minor'}">${escHtml((iss.severity || 'minor').toUpperCase())}</span>
              <span class="resolution-badge ${resBadgeClass}">${escHtml(iss.resolutionStatus || 'open')}</span>
            </span>
          </div>
          <div class="issue-card-body">
            <div style="margin-bottom:8px">${perspPills}</div>
            <h4>What's Wrong</h4>
            <div>${escHtml(iss.whatsWrong || 'N/A')}</div>
            <h4>Why It Matters</h4>
            <div>${escHtml(iss.whyItMatters || 'N/A')}</div>
            ${iss.section ? `<h4>Section</h4><div>${escHtml(iss.section)}</div>` : ''}
            ${iss.traceability ? `<h4>Traceability</h4><div>${escHtml(iss.traceability)}</div>` : ''}
            <h4>Proposed Fix</h4>
            <div>${escHtml(iss.proposedFix || 'N/A')}</div>`;

        // Resolution detail
        const resFiles = review.resolutions.get(iss.id || '');
        if (resFiles && resFiles.length > 0) {
          html += '<div class="resolution-detail">';
          for (const rf of resFiles) {
            const stepLabel = rf.name.replace(iss.id + '-', '').replace(/-/g, ' ');
            const preview = rf.content.replace(/^#.*\n/gm, '').trim().slice(0, 300);

            // Detect scrutiny verdict
            let verdictBadge = '';
            if (rf.name.includes('scrutiny')) {
              const verdictMatch = rf.content.match(/\*\*Verdict:\*\*\s*(APPROVE-WITH-CHANGES|APPROVE|SIMPLIFY|REJECT)/i);
              if (verdictMatch) {
                const v = verdictMatch[1].toUpperCase();
                const vClass = v === 'APPROVE' ? 'verdict-approve' : v === 'REJECT' ? 'verdict-reject' : v === 'SIMPLIFY' ? 'verdict-simplify' : 'verdict-approve-changes';
                verdictBadge = ` <span class="verdict-badge ${vClass}">${escHtml(v)}</span>`;
              }
            }

            // Mark simplified resolution files
            if (rf.name.includes('simplified')) {
              verdictBadge = ` <span class="verdict-badge verdict-simplify">SIMPLIFIED</span>`;
            }

            html += `<div class="resolution-step">
              <div class="resolution-step-label">${escHtml(stepLabel)}${verdictBadge}</div>
              <div class="resolution-step-content">${escHtml(preview)}${rf.content.length > 300 ? '\u2026' : ''}</div>
            </div>`;
          }
          html += '</div>';
        }

        html += '</div></div>'; // close issue-card-body and issue-card
      }
      html += '</div>'; // close review-issues
    }

    // Summary (if review is complete)
    if (review.summary) {
      const summaryBody = review.summary.replace(/^---[\s\S]*?---\n*/, '');
      html += `<div class="theatre-synthesis">
        <h3>Review Summary</h3>
        <div class="synthesis-body">${marked.parse(summaryBody)}</div>
      </div>`;
    }

    // Normalization reports
    if (review.normalization && review.normalization.length > 0) {
      html += '<div class="review-normalization"><h3>Normalization</h3>';
      for (const nf of review.normalization) {
        const label = nf.name.replace('.md', '').replace(/-/g, ' ');
        html += `<div class="discovery-level">
          <div class="discovery-level-header" onclick="this.parentElement.classList.toggle('expanded')">
            ${escHtml(label)}
          </div>
          <div class="discovery-level-body">
            <div class="md-content">${marked.parse(nf.content)}</div>
          </div>
        </div>`;
      }
      html += '</div>';
    }

    // Autonomous decision log
    if (review.autonomousLog) {
      html += `<div class="review-log-section">
        <h3>Autonomous Decision Log</h3>
        <div class="discovery-level">
          <div class="discovery-level-header" onclick="this.parentElement.classList.toggle('expanded')">
            Decision Log
            <span class="badge">expand</span>
          </div>
          <div class="discovery-level-body">
            <div class="md-content">${marked.parse(review.autonomousLog)}</div>
          </div>
        </div>
      </div>`;
    }

    // Pending learnings
    if (review.pendingLearnings) {
      html += `<div class="review-learnings-section">
        <h3>Pending Learnings</h3>
        <div class="discovery-level">
          <div class="discovery-level-header" onclick="this.parentElement.classList.toggle('expanded')">
            Learning Candidates
            <span class="badge">expand</span>
          </div>
          <div class="discovery-level-body">
            <div class="md-content">${marked.parse(review.pendingLearnings)}</div>
          </div>
        </div>
      </div>`;
    }

    html += '</div>'; // close review-theatre

    content.innerHTML = html;
    postProcessIds(content);

    // Update breadcrumbs
    breadcrumbs.innerHTML = `<span class="crumb-link" onclick="document.querySelector('#domain-selector').dispatchEvent(new Event('change'))">${escHtml(domainLabel)}</span><span class="sep">/</span><span class="crumb-link">adversarial</span><span class="sep">/</span><span>Review #${escHtml(reviewId)}</span>`;

    if (graphView) toggleView(false);
  }

  // ── Relative image inlining for blob-rendered HTML ──
  // HTML files open in a new tab via a blob: URL, which has no directory to
  // resolve relative paths against — so <img src="sibling.jpg"> breaks even
  // though the image sits next to the file on disk. Before creating the blob,
  // rewrite relative <img src> refs as data URIs read through the domain's
  // directory handle. Absolute, data:, and unresolvable refs pass through.
  const IMAGE_MIME = {
    jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif',
    svg: 'image/svg+xml', webp: 'image/webp', avif: 'image/avif',
    bmp: 'image/bmp', ico: 'image/x-icon'
  };
  const IMG_SRC_RE = /(<img\b[^>]*?\bsrc\s*=\s*)(?:"([^"]+)"|'([^']+)')/gi;

  function resolveRelativePath(baseDir, ref) {
    let decoded = ref;
    try { decoded = decodeURIComponent(ref); } catch (_) { /* keep raw */ }
    const parts = baseDir ? baseDir.split('/') : [];
    for (const seg of decoded.split('/')) {
      if (seg === '' || seg === '.') continue;
      if (seg === '..') {
        if (parts.length === 0) return null; // escapes the domain root
        parts.pop();
        continue;
      }
      parts.push(seg);
    }
    return parts.join('/');
  }

  async function getFileHandleByPath(dirHandle, path) {
    const parts = path.split('/');
    let dir = dirHandle;
    for (let i = 0; i < parts.length - 1; i++) {
      dir = await dir.getDirectoryHandle(parts[i]);
    }
    return await dir.getFileHandle(parts[parts.length - 1]);
  }

  function fileToDataUri(file, mime) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      // Trust the declared extension over the browser's sniffed type
      reader.onload = () => resolve(reader.result.replace(/^data:[^;,]*/, 'data:' + mime));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }

  async function inlineRelativeImages(html, htmlPath) {
    if (!activeDomain || !activeDomain.dirHandle) return html; // dev shim has no handle
    const baseDir = htmlPath.includes('/') ? htmlPath.slice(0, htmlPath.lastIndexOf('/')) : '';

    const refs = new Set();
    let m;
    while ((m = IMG_SRC_RE.exec(html)) !== null) {
      const ref = m[2] || m[3];
      if (/^(https?:|data:|blob:|file:|\/\/|\/|#)/i.test(ref)) continue;
      refs.add(ref);
    }
    if (refs.size === 0) return html;

    const replacements = new Map();
    for (const ref of refs) {
      const dot = ref.lastIndexOf('.');
      const mime = dot >= 0 ? IMAGE_MIME[ref.slice(dot + 1).toLowerCase().split(/[?#]/)[0]] : null;
      if (!mime) continue;
      const resolved = resolveRelativePath(baseDir, ref.split(/[?#]/)[0]);
      if (!resolved) continue;
      try {
        const fh = await getFileHandleByPath(activeDomain.dirHandle, resolved);
        replacements.set(ref, await fileToDataUri(await fh.getFile(), mime));
      } catch (_) { /* file missing — leave the ref as written */ }
    }
    if (replacements.size === 0) return html;

    return html.replace(IMG_SRC_RE, (full, prefix, dq, sq) => {
      const data = replacements.get(dq || sq);
      if (!data) return full;
      const quote = dq !== undefined ? '"' : "'";
      return `${prefix}${quote}${data}${quote}`;
    });
  }

  // ── Open & Render File ──
  async function openFile(path) {
    // Route adversarial workstream files to the Debate Theatre
    const wsMatch = path.match(/^adversarial\/workstreams\/(\d+)\//);
    if (wsMatch) {
      activeFile = path;
      updateHash();
      return renderDebateTheatre(wsMatch[1]);
    }

    // Route adversarial review files to the Review Theatre
    const rvMatch = path.match(/^adversarial\/reviews\/(\d+)\//);
    if (rvMatch) {
      activeFile = path;
      updateHash();
      return renderReviewTheatre(rvMatch[1]);
    }

    const handle = activeDomain.files.get(path);
    if (!handle || typeof handle.getFile !== 'function') return;

    activeFile = path;
    updateHash();
    recordRecentlyViewed(activeDomain.name, path);

    // Highlight in tree
    fileTree.querySelectorAll('.tree-item').forEach(el => {
      el.classList.toggle('active', el.dataset.path === path);
    });

    // Expand parent folders if collapsed
    if (path.includes('/')) {
      const parts = path.split('/');
      // Walk down the tree expanding each folder segment
      let searchRoot = fileTree;
      for (let i = 0; i < parts.length - 1; i++) {
        const segment = parts[i];
        const folders = searchRoot.querySelectorAll(':scope > .tree-folder');
        for (const folder of folders) {
          const headerName = folder.querySelector(':scope > .tree-item .name');
          if (headerName && headerName.textContent === segment) {
            const children = folder.querySelector('.tree-children-nested');
            if (children && children.style.display === 'none') {
              children.style.display = 'block';
              folder.querySelector(':scope > .tree-item .icon').innerHTML = '&#9660;';
            }
            searchRoot = children || folder;
            break;
          }
        }
      }
    }

    // Dispatch by file kind
    const meta = (activeDomain.fileMeta && activeDomain.fileMeta.get(path)) || classifyFile(path);
    const kind = meta.kind;

    if (kind === 'pdf') {
      // Render inline via iframe + blob URL
      const file = await handle.getFile();
      const url = URL.createObjectURL(file);
      const filename = path.split('/').pop();
      content.innerHTML = `<div class="binary-viewer"><div class="binary-viewer-header"><span class="binary-viewer-title">${escHtml(filename)}</span><a class="binary-viewer-open" href="${url}" target="_blank" rel="noopener">Open in new tab ↗</a></div><iframe class="binary-viewer-frame" src="${url}" title="${escHtml(filename)}"></iframe></div>`;
      updateBreadcrumbs(path);
      if (graphView) toggleView(false);
      return;
    }

    if (kind === 'html' || kind === 'docx') {
      // Open in new tab (HTML to preserve any inline scripts; DOCX to hand to the OS)
      const file = await handle.getFile();
      let url;
      if (kind === 'html') {
        const inlined = await inlineRelativeImages(await file.text(), path);
        url = URL.createObjectURL(new Blob([inlined], { type: 'text/html' }));
      } else {
        url = URL.createObjectURL(file);
      }
      window.open(url, '_blank');
      // Render a placeholder in the doc pane so the user knows what happened
      const filename = path.split('/').pop();
      const verb = kind === 'docx' ? 'Opened (or downloaded)' : 'Opened';
      content.innerHTML = `<div class="binary-viewer"><div class="binary-viewer-header"><span class="binary-viewer-title">${escHtml(filename)}</span><a class="binary-viewer-open" href="${url}" target="_blank" rel="noopener">Open again ↗</a></div><div class="binary-viewer-stub">${verb} in a new tab.</div></div>`;
      updateBreadcrumbs(path);
      if (graphView) toggleView(false);
      return;
    }

    // Default: textual markdown / json
    const text = await readFileHandle(handle);
    activeFilePath = path;
    activeFileText = text;
    renderMarkdown(path, text);
    updateBreadcrumbs(path);

    // Switch to doc view
    if (graphView) toggleView(false);
  }

  // ── Relative time formatting for the Recently Updated panel ──
  function formatRelativeTime(ms) {
    if (!ms) return '';
    const now = Date.now();
    const diff = now - ms;
    if (diff < 60_000) return 'just now';
    if (diff < 60 * 60_000) return `${Math.floor(diff / 60_000)}m ago`;
    if (diff < 24 * 60 * 60_000) return `${Math.floor(diff / (60 * 60_000))}h ago`;
    if (diff < 2 * 24 * 60 * 60_000) return 'yesterday';
    if (diff < 7 * 24 * 60 * 60_000) return `${Math.floor(diff / (24 * 60 * 60_000))}d ago`;
    const d = new Date(ms);
    const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const sameYear = d.getFullYear() === new Date().getFullYear();
    return sameYear ? `${months[d.getMonth()]} ${d.getDate()}` : `${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
  }

  // ── lastVisitedAt per domain (drives "NEW since visit" badge) ──
  function lastVisitedKey(domainName) {
    return `kb:lastVisitedAt:${domainName}`;
  }
  function getLastVisitedAt(domainName) {
    try {
      const raw = localStorage.getItem(lastVisitedKey(domainName));
      return raw ? parseInt(raw, 10) : 0;
    } catch (_) { return 0; }
  }
  function setLastVisitedAt(domainName, ms) {
    try {
      localStorage.setItem(lastVisitedKey(domainName), String(ms));
    } catch (_) { /* localStorage unavailable */ }
  }

  // ── Recently viewed (per-domain, localStorage) ──
  function recentlyViewedKey(domainName) {
    return `kb:recentlyViewed:${domainName}`;
  }
  function recordRecentlyViewed(domainName, path) {
    try {
      const key = recentlyViewedKey(domainName);
      const raw = localStorage.getItem(key);
      const list = raw ? JSON.parse(raw) : [];
      const filtered = list.filter(p => p !== path);
      filtered.unshift(path);
      localStorage.setItem(key, JSON.stringify(filtered.slice(0, 10)));
    } catch (_) { /* localStorage unavailable */ }
  }
  function getRecentlyViewed(domainName) {
    try {
      const raw = localStorage.getItem(recentlyViewedKey(domainName));
      return raw ? JSON.parse(raw) : [];
    } catch (_) { return []; }
  }

  function renderMarkdown(path, text) {
    // Parse frontmatter
    let frontmatter = null;
    let body = text;
    const fmMatch = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    if (fmMatch) {
      try {
        frontmatter = jsyaml.load(fmMatch[1]);
      } catch (_) {}
      body = fmMatch[2];
    }
    lastParsedFrontmatter = frontmatter;

    // Render markdown
    const html = marked.parse(body);

    // Build output
    let out = '<div class="md-content">';

    // Frontmatter card
    if (frontmatter && typeof frontmatter === 'object') {
      out += renderFrontmatterCard(frontmatter);
    }

    // Build index for structured files with ID headings
    const indexEntries = [];
    const bodyLines = body.split('\n');
    for (let i = 0; i < bodyLines.length; i++) {
      const hMatch = bodyLines[i].match(/^##\s+([TDQHI]-[A-Z]{2,6}-\d+)[:\s]+(.+)/);
      if (!hMatch) continue;
      const id = hMatch[1];
      const title = hMatch[2].trim();
      let date = '';
      let group = '';
      const isThesis = id.startsWith('T-');
      const isQuestion = id.startsWith('Q-');
      // Scan next few lines for metadata
      for (let j = i + 1; j < Math.min(i + 5, bodyLines.length); j++) {
        const line = bodyLines[j];
        if (!date) {
          const dateMatch = line.match(/(?:added|raised)\s+(\d{4}-\d{2}-\d{2})/i);
          const dateBold = line.match(/\*\*(?:Raised|Resolved):\*\*\s*(\d{4}-\d{2}-\d{2})/i);
          if (dateMatch) date = dateMatch[1];
          else if (dateBold) date = dateBold[1];
        }
        if (!group && isThesis) {
          const catInline = line.match(/category:\s*([a-z][-a-z]*)/i);
          const catBold = line.match(/\*\*Category:\*\*\s*(.+)/i);
          if (catInline) group = catInline[1].trim().toLowerCase();
          else if (catBold) group = catBold[1].trim().toLowerCase();
        }
        if (!group && isQuestion) {
          // Inline: first field is priority (e.g. `critical · open · ...`)
          const prioInline = line.match(/^`(critical|high|medium|low)\s*·/i);
          const prioBold = line.match(/\*\*Priority:\*\*\s*(.+)/i);
          if (prioInline) group = prioInline[1].trim().toLowerCase();
          else if (prioBold) group = prioBold[1].trim().toLowerCase();
        }
      }
      indexEntries.push({ id, title, date, group });
    }

    if (indexEntries.length >= 2) {
      // Determine if we should group (all entries have a group value)
      const hasGroups = indexEntries.filter(e => e.group).length >= 2;
      const isThesisFile = indexEntries[0]?.id.startsWith('T-');

      let sortedEntries = indexEntries;
      if (hasGroups) {
        if (isThesisFile) {
          // Category: alphabetical
          sortedEntries = [...indexEntries].sort((a, b) => a.group.localeCompare(b.group));
        } else {
          // Priority: fixed order
          const prioOrder = { critical: 0, high: 1, medium: 2, low: 3 };
          sortedEntries = [...indexEntries].sort((a, b) =>
            (prioOrder[a.group] ?? 4) - (prioOrder[b.group] ?? 4)
          );
        }
      }

      out += '<details class="md-index" open>';
      out += `<summary>Index · ${indexEntries.length} items</summary>`;
      out += '<table><thead><tr><th>ID</th><th>Title</th><th>Date</th></tr></thead><tbody>';

      let lastGroup = null;
      for (const entry of sortedEntries) {
        if (hasGroups && entry.group && entry.group !== lastGroup) {
          lastGroup = entry.group;
          const label = entry.group.charAt(0).toUpperCase() + entry.group.slice(1);
          out += `<tr><td colspan="3" class="idx-group">${escHtml(label)}</td></tr>`;
        }
        out += `<tr data-scroll-id="${escHtml(entry.id)}">`;
        out += `<td class="idx-id">${escHtml(entry.id)}</td>`;
        out += `<td>${escHtml(entry.title)}</td>`;
        out += `<td class="idx-date">${escHtml(entry.date)}</td>`;
        out += `</tr>`;
      }
      out += '</tbody></table></details>';
    }

    out += html;
    out += '</div>';

    content.innerHTML = out;

    // Index row click → scroll to heading
    content.querySelectorAll('.md-index tr[data-scroll-id]').forEach(row => {
      row.addEventListener('click', () => {
        const id = row.dataset.scrollId;
        const headings = content.querySelectorAll('h2');
        for (const h of headings) {
          if (h.textContent.includes(id)) {
            h.scrollIntoView({ behavior: 'smooth', block: 'start' });
            h.style.background = 'var(--accent-dim)';
            h.style.borderRadius = '4px';
            h.style.padding = '2px 8px';
            setTimeout(() => { h.style.background = ''; h.style.padding = ''; }, 2000);
            break;
          }
        }
      });
    });

    // Post-process: ID cross-links
    postProcessIds(content);
    // Post-process: metadata lines
    postProcessMetadata(content);
    // Post-process: file reference links
    postProcessFileRefs(content);
    // Post-process: edit buttons on record headings
    postProcessEditButtons(content);
    // Post-process: render mermaid diagrams
    if (typeof mermaid !== 'undefined') {
      const mermaidDivs = content.querySelectorAll('.mermaid-diagram');
      if (mermaidDivs.length) {
        mermaid.run({ nodes: mermaidDivs }).then(() => {
          mermaidDivs.forEach(div => {
            div.addEventListener('click', () => openDiagramModal(div));
          });
        });
      }
    }

    // Post-process: capabilities rich rendering
    if (path.endsWith('CAPABILITIES.md')) {
      postProcessCapabilities(content);
    }
  }

  function renderFrontmatterCard(fm) {
    const fields = [];
    for (const [key, val] of Object.entries(fm)) {
      if (key === 'categories' || typeof val === 'object') continue;
      fields.push(`<div class="fm-field"><span class="fm-label">${escHtml(key)}</span><span class="fm-value">${escHtml(String(val))}</span></div>`);
    }
    if (fm.categories && Array.isArray(fm.categories)) {
      const cats = fm.categories.map(c => typeof c === 'object' ? c.key : c).join(', ');
      fields.push(`<div class="fm-field"><span class="fm-label">categories</span><span class="fm-value">${escHtml(cats)}</span></div>`);
    }
    return `<div class="frontmatter-card">${fields.join('')}</div>`;
  }

  // ── Post-processing: ID cross-links ──
  const ID_REGEX = /\b([TDQHI])-([A-Z]{2,6})-(\d+)\b/g;

  function postProcessIds(container) {
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
    const replacements = [];

    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (node.parentElement.closest('a, code, pre, .id-link, .meta-badge, .output-ref')) continue;
      if (ID_REGEX.test(node.textContent)) {
        replacements.push(node);
      }
      ID_REGEX.lastIndex = 0;
    }

    for (const node of replacements) {
      const frag = document.createDocumentFragment();
      let last = 0;
      const text = node.textContent;
      ID_REGEX.lastIndex = 0;
      let match;
      while ((match = ID_REGEX.exec(text)) !== null) {
        if (match.index > last) {
          frag.appendChild(document.createTextNode(text.slice(last, match.index)));
        }
        const idStr = match[0];
        const link = document.createElement('a');
        link.className = 'id-link';
        link.textContent = idStr;
        link.title = getIdTitle(idStr);
        link.addEventListener('click', (e) => { e.preventDefault(); navigateToId(idStr); });
        frag.appendChild(link);
        last = match.index + match[0].length;
      }
      if (last < text.length) {
        frag.appendChild(document.createTextNode(text.slice(last)));
      }
      node.parentNode.replaceChild(frag, node);
    }
  }

  // ── Post-processing: metadata badges ──
  function postProcessMetadata(container) {
    // Find inline code blocks that match the metadata pattern
    const codeEls = container.querySelectorAll('code');
    for (const code of codeEls) {
      if (code.closest('pre')) continue;
      const text = code.textContent;
      // Match: active · high · category: foundations · added 2026-03-02 · depends on: [T-TKN-1]
      if (/^(active|superseded|open|resolved)\s*·/.test(text)) {
        const badges = parseMetadataLine(text);
        if (badges) {
          const div = document.createElement('div');
          div.className = 'meta-line';
          div.innerHTML = badges;
          code.parentNode.replaceChild(div, code);
          // Post-process ID links within badges
          postProcessIds(div);
        }
      }
      // Match question fields: Priority: critical, Status: open, etc.
    }
  }

  function parseMetadataLine(text) {
    const parts = text.split('·').map(s => s.trim());
    const badges = [];

    for (const part of parts) {
      if (/^(active|superseded|open|resolved)$/i.test(part)) {
        const status = part.toLowerCase();
        badges.push(`<span class="meta-badge status-${status}">${escHtml(part)}</span>`);
      } else if (/^(high|medium-high|medium|low)$/i.test(part)) {
        const conf = part.toLowerCase();
        badges.push(`<span class="meta-badge confidence-${conf}">${escHtml(part)}</span>`);
      } else if (/^category:\s*(.+)/i.test(part)) {
        const cat = part.match(/^category:\s*(.+)/i)[1];
        badges.push(`<span class="meta-badge category">${escHtml(cat)}</span>`);
      } else if (/^(added|revised)\s+\d{4}-\d{2}-\d{2}/i.test(part)) {
        badges.push(`<span class="meta-badge date-badge">${escHtml(part)}</span>`);
      } else if (/^depends on:\s*(.+)/i.test(part)) {
        const deps = part.match(/^depends on:\s*(.+)/i)[1];
        badges.push(`<span class="meta-badge depends">depends: ${escHtml(deps)}</span>`);
      } else if (part) {
        badges.push(`<span class="meta-badge">${escHtml(part)}</span>`);
      }
    }

    return badges.length ? badges.join('') : null;
  }

  // ── Post-processing: file reference links ──
  function postProcessFileRefs(container) {
    // Convert [deep-dives/...] and [session-notes/...] to clickable links
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
    const replacements = [];
    const REF_REGEX = /\[((?:deep-dives|session-notes|adversarial)\/[^\]]+\.md)\]/g;

    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (node.parentElement.closest('a, .file-ref-link')) continue;
      if (REF_REGEX.test(node.textContent)) {
        replacements.push(node);
      }
      REF_REGEX.lastIndex = 0;
    }

    for (const node of replacements) {
      const frag = document.createDocumentFragment();
      let last = 0;
      const text = node.textContent;
      REF_REGEX.lastIndex = 0;
      let match;
      while ((match = REF_REGEX.exec(text)) !== null) {
        if (match.index > last) {
          frag.appendChild(document.createTextNode(text.slice(last, match.index)));
        }
        const filePath = match[1];
        const link = document.createElement('a');
        link.className = 'file-ref-link';
        link.textContent = filePath;
        link.addEventListener('click', (e) => {
          e.preventDefault();
          if (activeDomain.files.has(filePath)) {
            openFile(filePath);
          }
        });
        frag.appendChild(link);
        last = match.index + match[0].length;
      }
      if (last < text.length) {
        frag.appendChild(document.createTextNode(text.slice(last)));
      }
      node.parentNode.replaceChild(frag, node);
    }
  }

  // ── ID Index ──
  async function buildIdIndex() {
    // Build index for all domains
    idIndex.clear();
    workstreamOutputs.clear();
    for (const domain of domains) {
      await indexDomainIds(domain);
    }
  }

  async function indexDomainIds(domain) {
    const structuredFiles = ['THESIS.md', 'OPEN-QUESTIONS.md', 'DECISIONS.md', 'HISTORY.md', 'IMPLICATIONS.md'];
    for (const file of structuredFiles) {
      const handle = domain.files.get(file);
      if (!handle || typeof handle.getFile !== 'function') continue;
      try {
        const text = await readFileHandle(handle);
        // Find headings with IDs
        const lines = text.split('\n');
        for (const line of lines) {
          const hMatch = line.match(/^#{1,4}\s+(.+)/);
          if (!hMatch) continue;
          const heading = hMatch[1];
          ID_REGEX.lastIndex = 0;
          const idMatch = ID_REGEX.exec(heading);
          if (idMatch) {
            const id = idMatch[0];
            // Extract title after the ID and colon
            const titleMatch = heading.match(/[TDQHI]-[A-Z]{2,6}-\d+[:\s]+(.+)/);
            const title = titleMatch ? titleMatch[1].trim() : heading;
            idIndex.set(id, {
              domain: domain.name,
              file,
              heading,
              title
            });
          }
        }
        // Build reverse index: workstream ID → T-/Q- IDs that reference it
        if (file === 'THESIS.md' || file === 'OPEN-QUESTIONS.md') {
          const wsRefRegex = /(?:workstream\s+|WS-|workstreams\/)(\d{3})/gi;
          let currentId = null;
          for (const line of lines) {
            const hMatch = line.match(/^#{1,4}\s+(.+)/);
            if (hMatch) {
              ID_REGEX.lastIndex = 0;
              const idMatch = ID_REGEX.exec(hMatch[1]);
              currentId = idMatch ? idMatch[0] : null;
            }
            if (!currentId || (!currentId.startsWith('T-') && !currentId.startsWith('Q-'))) continue;
            let wsMatch;
            wsRefRegex.lastIndex = 0;
            while ((wsMatch = wsRefRegex.exec(line)) !== null) {
              const wsId = wsMatch[1];
              if (!workstreamOutputs.has(wsId)) workstreamOutputs.set(wsId, new Set());
              workstreamOutputs.get(wsId).add(currentId);
            }
          }
        }
      } catch (_) {}
    }
  }

  function getIdTitle(id) {
    const entry = idIndex.get(id);
    return entry ? entry.title : id;
  }

  async function navigateToId(id) {
    const entry = idIndex.get(id);
    if (!entry) return;

    // Switch domain if needed
    if (!activeDomain || activeDomain.name !== entry.domain) {
      const domain = domains.find(d => d.name === entry.domain);
      if (!domain) return;
      await selectDomain(domain.name);
    }

    // Open file
    await openFile(entry.file);

    // Scroll to heading
    setTimeout(() => {
      const headings = content.querySelectorAll('h1, h2, h3, h4');
      for (const h of headings) {
        if (h.textContent.includes(id)) {
          h.scrollIntoView({ behavior: 'smooth', block: 'start' });
          // Brief highlight
          h.style.background = 'var(--accent-dim)';
          h.style.borderRadius = '4px';
          h.style.padding = '2px 8px';
          setTimeout(() => {
            h.style.background = '';
            h.style.padding = '';
          }, 2000);
          break;
        }
      }
    }, 100);
  }

  // ── Breadcrumbs ──
  function updateBreadcrumbs(path) {
    const parts = [];
    parts.push(`<span class="crumb-link" onclick="document.querySelector('#domain-selector').dispatchEvent(new Event('change'))">${escHtml(activeDomain.prefix || activeDomain.name)}</span>`);
    const segments = path.split('/');
    for (let i = 0; i < segments.length; i++) {
      parts.push(`<span class="sep">/</span>`);
      if (i === segments.length - 1) {
        parts.push(`<span>${escHtml(segments[i])}</span>`);
      } else {
        parts.push(`<span class="crumb-link">${escHtml(segments[i])}</span>`);
      }
    }
    breadcrumbs.innerHTML = parts.join('');
  }

  // ── Hover Popover ──
  const popover = document.createElement('div');
  popover.className = 'dash-popover';
  popover.style.display = 'none';
  document.body.appendChild(popover);

  let popoverTimeout = null;

  popover.addEventListener('mouseleave', (e) => {
    if (e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.dash-item')) return;
    hidePopover();
  });

  function showPopover(el) {
    const snippet = el.dataset.snippet;
    const meta = el.dataset.meta;
    if (!snippet && !meta) return;

    let html = '';
    if (meta) {
      const badges = meta.split(/\s*·\s*/).map(b => {
        const t = b.trim().toLowerCase();
        let cls = '';
        if (/^(active|resolved)/.test(t)) cls = 'badge-green';
        else if (/^superseded/.test(t)) cls = 'badge-gray';
        else if (/^open/.test(t)) cls = 'badge-amber';
        else if (/critical/.test(t)) cls = 'badge-red';
        else if (/high/.test(t)) cls = 'badge-amber';
        else if (/medium/.test(t)) cls = 'badge-cyan';
        else if (/low/.test(t)) cls = 'badge-gray';
        else if (/category:/.test(t)) cls = 'badge-purple';
        return `<span class="dash-popover-badge ${cls}">${escHtml(b.trim())}</span>`;
      }).join('');
      html += `<div class="dash-popover-meta">${badges}</div>`;
    }
    if (snippet) {
      html += `<div class="dash-popover-snippet">${escHtml(snippet)}</div>`;
    }
    popover.innerHTML = html;
    popover.style.display = 'block';

    const rect = el.getBoundingClientRect();
    const gap = 6;

    // Default: below, aligned left
    let top = rect.bottom + gap;
    let left = rect.left;

    // Measure popover
    const pRect = popover.getBoundingClientRect();

    // Flip horizontally if overflows right
    if (left + pRect.width > window.innerWidth - 8) {
      left = rect.right - pRect.width;
    }
    // Clamp left
    if (left < 8) left = 8;

    // Flip vertically if overflows bottom
    if (top + pRect.height > window.innerHeight - 8) {
      top = rect.top - pRect.height - gap;
    }

    popover.style.top = top + 'px';
    popover.style.left = left + 'px';
  }

  function hidePopover() {
    clearTimeout(popoverTimeout);
    popover.style.display = 'none';
  }

  // ── URL Hash Routing ──
  let navigatingFromHash = false;

  function updateHash() {
    if (activeDomain && activeFile) {
      const hash = `#/${activeDomain.prefix || activeDomain.name}/${activeFile}`;
      if (navigatingFromHash) {
        navigatingFromHash = false;
      } else {
        history.pushState(null, '', hash);
      }
    }
  }

  function handleHash(hash) {
    const m = hash.match(/^#\/([^/]+)\/(.+)$/);
    if (!m) { navigatingFromHash = false; return; }
    const [, domainKey, filePath] = m;
    const domain = domains.find(d => d.prefix === domainKey || d.name === domainKey);
    if (domain) {
      selectDomain(domain.name).then(() => {
        if (activeDomain.files.has(filePath)) {
          openFile(filePath);
        }
      });
    }
  }

  window.addEventListener('popstate', () => {
    navigatingFromHash = true;
    if (location.hash) {
      handleHash(location.hash);
    } else if (activeDomain) {
      activeFile = null;
      renderDashboard();
      breadcrumbs.innerHTML = '';
      navigatingFromHash = false;
    }
  });

  // ── Search ──
  // searchCache stores { domain, path, text } keyed by "domain\0path"
  async function buildSearchCache() {
    searchCache.clear();
    for (const domain of domains) {
      for (const [path, handle] of domain.files) {
        if (path.endsWith('/') || typeof handle.getFile !== 'function') continue;
        // Skip binary kinds (.pdf, .docx, .html) — they would decode as garbage
        const meta = domain.fileMeta && domain.fileMeta.get(path);
        if (meta && meta.textual === false) continue;
        try {
          const text = await readFileHandle(handle);
          searchCache.set(`${domain.name}\0${path}`, { domain: domain.name, path, text });
        } catch (_) {}
      }
    }
  }

  let searchDebounce = null;
  searchInput.addEventListener('input', () => {
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(performSearch, 200);
  });

  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      searchInput.value = '';
      searchResults.classList.add('hidden');
    }
  });

  function performSearch() {
    const query = searchInput.value.trim().toLowerCase();
    if (query.length < 2) {
      searchResults.classList.add('hidden');
      return;
    }

    // Group results by domain
    const grouped = new Map();

    for (const [, entry] of searchCache) {
      const lower = entry.text.toLowerCase();
      let idx = lower.indexOf(query);
      if (idx === -1) continue;

      const snippets = [];
      let count = 0;
      while (idx !== -1 && count < 3) {
        const start = Math.max(0, idx - 40);
        const end = Math.min(entry.text.length, idx + query.length + 40);
        let snippet = entry.text.slice(start, end).replace(/\n/g, ' ');
        if (start > 0) snippet = '...' + snippet;
        if (end < entry.text.length) snippet += '...';
        const matchStart = (start > 0 ? 3 : 0) + (idx - start);
        snippets.push({ snippet, matchStart, matchLen: query.length });
        idx = lower.indexOf(query, idx + query.length);
        count++;
      }

      if (!grouped.has(entry.domain)) grouped.set(entry.domain, []);
      grouped.get(entry.domain).push({ filePath: entry.path, snippets });
    }

    if (grouped.size === 0) {
      searchResults.innerHTML = '<div class="search-result-item"><span class="snippet">No results found</span></div>';
      searchResults.classList.remove('hidden');
      return;
    }

    let html = '';
    for (const [domainName, files] of grouped) {
      const domain = domains.find(d => d.name === domainName);
      const prefix = domain ? domain.prefix : domainName;
      html += `<div class="search-group"><div class="search-group-label">${escHtml(prefix)}</div>`;
      for (const { filePath, snippets } of files) {
        for (const { snippet, matchStart, matchLen } of snippets) {
          const highlighted = escHtml(snippet.slice(0, matchStart)) +
            '<mark>' + escHtml(snippet.slice(matchStart, matchStart + matchLen)) + '</mark>' +
            escHtml(snippet.slice(matchStart + matchLen));
          html += `<div class="search-result-item" data-domain="${escHtml(domainName)}" data-file="${escHtml(filePath)}">
            <div>${escHtml(filePath)}</div>
            <div class="snippet">${highlighted}</div>
          </div>`;
        }
      }
      html += '</div>';
    }

    searchResults.innerHTML = html;
    searchResults.classList.remove('hidden');

    // Click handlers
    searchResults.querySelectorAll('.search-result-item').forEach(el => {
      el.addEventListener('click', async () => {
        const dName = el.dataset.domain;
        const fPath = el.dataset.file;
        if (!fPath) return;
        if (activeDomain.name !== dName) {
          await selectDomain(dName);
        }
        openFile(fPath);
        searchResults.classList.add('hidden');
        searchInput.value = '';
      });
    });
  }

  // Close search when clicking outside
  document.addEventListener('click', (e) => {
    if (!searchWrap.contains(e.target)) {
      searchResults.classList.add('hidden');
    }
  });

  // ── Quick Jump (Cmd+K) ──
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
      e.preventDefault();
      qjOverlay.classList.toggle('hidden');
      if (!qjOverlay.classList.contains('hidden')) {
        qjInput.value = '';
        qjInput.focus();
        renderQuickJumpResults('');
      }
    }
    if (e.key === 'Escape' && !qjOverlay.classList.contains('hidden')) {
      qjOverlay.classList.add('hidden');
    }
  });

  qjOverlay.addEventListener('click', (e) => {
    if (e.target === qjOverlay) qjOverlay.classList.add('hidden');
  });

  qjInput.addEventListener('input', () => {
    renderQuickJumpResults(qjInput.value.trim());
  });

  qjInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const first = qjResults.querySelector('.qj-item');
      if (first) first.click();
    }
  });

  function renderQuickJumpResults(query) {
    const upper = query.toUpperCase();
    const matches = [];

    for (const [id, entry] of idIndex) {
      if (!query || id.toUpperCase().includes(upper) || entry.title.toUpperCase().includes(upper)) {
        matches.push({ id, ...entry });
      }
      if (matches.length >= 20) break;
    }

    // Sort: exact prefix matches first
    matches.sort((a, b) => {
      const aStarts = a.id.toUpperCase().startsWith(upper) ? 0 : 1;
      const bStarts = b.id.toUpperCase().startsWith(upper) ? 0 : 1;
      return aStarts - bStarts || a.id.localeCompare(b.id);
    });

    qjResults.innerHTML = matches.map(m => `
      <div class="qj-item" data-id="${escHtml(m.id)}">
        <span class="qj-id">${escHtml(m.id)}</span>
        <span class="qj-title">${escHtml(m.title)}</span>
        <span class="qj-domain">${escHtml(m.domain)}</span>
      </div>
    `).join('');

    qjResults.querySelectorAll('.qj-item').forEach(el => {
      el.addEventListener('click', () => {
        navigateToId(el.dataset.id);
        qjOverlay.classList.add('hidden');
      });
    });
  }

  // ── Graph View (Cytoscape.js) ──
  // typeColors removed — fill color is now domain-based, shape encodes type
  const domainColors = ['#3b82f6', '#f59e0b', '#34d399', '#a78bfa', '#ef4444', '#4df0ff'];
  const graphFitBtn = $('#graph-fit-btn');
  const graphSearchInput = $('#graph-search');

  // Extensions auto-register via UMD when loaded after cytoscape

  btnDocView.addEventListener('click', () => toggleView(false));
  btnGraphView.addEventListener('click', () => toggleView(true));

  function toggleView(showGraph) {
    graphView = showGraph;
    btnDocView.classList.toggle('active', !showGraph);
    btnGraphView.classList.toggle('active', showGraph);
    content.classList.toggle('hidden', showGraph);
    graphContainer.classList.toggle('hidden', !showGraph);
    if (showGraph) {
      buildAndRenderGraph();
    }
  }

  // ── Parse edges from searchCache (reused from old code) ──
  function parseEdges(nodeSet) {
    const edges = [];
    const depPatterns = [
      /depends on:\s*\[([^\]]+)\]/gi,
      /Related:\s*([^\n]+)/gi,
      /Derived from:\s*\[?([^\]\n]+)\]?/gi
    ];

    for (const [, entry] of searchCache) {
      const lines = entry.text.split('\n');
      let currentId = null;
      for (const line of lines) {
        const hMatch = line.match(/^#{1,4}\s+.*(([TDQHI])-[A-Z]{2,6}-\d+)/);
        if (hMatch) currentId = hMatch[1];
        if (!currentId) continue;

        for (const pattern of depPatterns) {
          pattern.lastIndex = 0;
          const m = pattern.exec(line);
          if (m) {
            const refs = m[1];
            ID_REGEX.lastIndex = 0;
            let idMatch;
            while ((idMatch = ID_REGEX.exec(refs)) !== null) {
              const targetId = idMatch[0];
              if (targetId !== currentId && nodeSet.has(targetId)) {
                edges.push({ source: currentId, target: targetId });
              }
            }
          }
        }
      }
    }
    return edges;
  }

  // ── Parse metadata from structured files (flat — no compound nodes) ──
  async function parseItemMeta() {
    const items = new Map(); // id → { type, title, domain, domainPrefix, status, snippet, meta }

    for (const domain of domains) {
      const prefix = domain.prefix || domain.name.replace('research-domain-', '').toUpperCase().slice(0, 3);

      // Helper: parse sections from a structured file
      const parseSections = async (fileName, type, extractExtra) => {
        const handle = domain.files.get(fileName);
        if (!handle || typeof handle.getFile !== 'function') return;
        try {
          const text = await readFileHandle(handle);
          const sections = text.split(/^## /m).slice(1);
          for (const sec of sections) {
            const headLine = sec.split('\n')[0];
            const idMatch = headLine.match(/([TDQHI]-[A-Z]{2,6}-\d+)[:\s]+(.*)/);
            if (!idMatch) continue;
            const id = idMatch[1];
            const title = idMatch[2].trim();
            let status = type === 'Q' ? 'open' : 'active';
            let snippet = '', meta = '';
            const metaMatch = sec.match(/`([^`]+)`/);
            if (metaMatch) {
              meta = metaMatch[1];
              if (extractExtra) extractExtra(meta, id);
              const statusM = meta.match(/^(active|superseded|open|resolved|overridden|retired)/i);
              if (statusM) status = statusM[1].toLowerCase();
            }
            const secLines = sec.split('\n').slice(1);
            for (const line of secLines) {
              const trimmed = line.trim();
              if (!trimmed || trimmed.startsWith('`') || trimmed.startsWith('- **') || trimmed.startsWith('|') || trimmed.startsWith('**')) continue;
              snippet = trimmed;
              break;
            }
            if (snippet.length > 200) snippet = snippet.slice(0, 197) + '\u2026';
            items.set(id, { type, title, domain: domain.name, domainPrefix: prefix, status, snippet, meta, isDerived: domain.isDerived || false });
          }
        } catch (_) {}
      };

      await parseSections('THESIS.md', 'T');
      await parseSections('OPEN-QUESTIONS.md', 'Q');
      await parseSections('DECISIONS.md', 'D');

      // Fallback: pick up H/I items from idIndex
      for (const [id, entry] of idIndex) {
        if (items.has(id)) continue;
        if (entry.domain !== domain.name) continue;
        const type = id[0];
        items.set(id, { type, title: entry.title, domain: domain.name, domainPrefix: prefix, status: type === 'H' ? 'superseded' : 'active', snippet: '', meta: '', isDerived: domain.isDerived || false });
      }
    }

    return items;
  }

  // ── Build flat Cytoscape elements ──
  function buildCytoscapeElements(items, edges) {
    const elements = [];

    // Assign domain colours
    const domainColorMap = new Map();
    let domainIdx = 0;
    for (const [, item] of items) {
      if (!domainColorMap.has(item.domainPrefix)) {
        domainColorMap.set(item.domainPrefix, domainColors[domainIdx % domainColors.length]);
        domainIdx++;
      }
    }

    // One node per item — no compound parents
    for (const [id, item] of items) {
      const shortTitle = item.title.length > 30 ? item.title.slice(0, 28) + '\u2026' : item.title;
      elements.push({
        data: {
          id,
          label: shortTitle,
          fullTitle: item.title,
          nodeType: item.type,
          domain: item.domain,
          domainPrefix: item.domainPrefix,
          domainColor: domainColorMap.get(item.domainPrefix) || '#6b7280',
          status: item.status,
          snippet: item.snippet,
          meta: item.meta,
          isDerived: item.isDerived || false
        }
      });
    }

    // Edges between items
    const itemIds = new Set(items.keys());
    for (const edge of edges) {
      if (itemIds.has(edge.source) && itemIds.has(edge.target)) {
        elements.push({ data: { id: `e-${edge.source}-${edge.target}`, source: edge.source, target: edge.target } });
      }
    }

    return { elements, domainColorMap };
  }

  // ── Cytoscape stylesheet (flat web) ──
  function getCyStylesheet() {
    return [
      // Base node — fill color from domain, shape from type
      { selector: 'node', style: {
        'width': 'mapData(degree, 0, 10, 20, 50)',
        'height': 'mapData(degree, 0, 10, 20, 50)',
        'background-color': 'data(domainColor)',
        'border-width': 1,
        'border-color': 'data(domainColor)',
        'border-opacity': 0.6,
        'label': 'data(label)',
        'text-valign': 'bottom',
        'text-halign': 'center',
        'text-margin-y': 6,
        'font-size': 10,
        'color': 'rgba(226, 226, 239, 0.7)',
        'font-family': '"Inter", sans-serif',
        'text-max-width': 100,
        'text-wrap': 'ellipsis',
        'min-zoomed-font-size': 10
      }},
      // Type: Thesis (circle)
      { selector: 'node[nodeType="T"]', style: { 'shape': 'ellipse' }},
      // Type: Question (triangle)
      { selector: 'node[nodeType="Q"]', style: { 'shape': 'triangle' }},
      // Type: Decision (square)
      { selector: 'node[nodeType="D"]', style: { 'shape': 'rectangle' }},
      // Type: History (hidden by default)
      { selector: 'node[nodeType="H"]', style: { 'shape': 'ellipse', 'background-color': '#6b7280', 'display': 'none' }},
      // Type: Implication (hidden by default)
      { selector: 'node[nodeType="I"]', style: { 'shape': 'ellipse', 'background-color': '#6b7280', 'display': 'none' }},
      // Derived domain nodes — dashed border
      { selector: 'node[?isDerived]', style: { 'border-style': 'dashed', 'border-width': 2 }},
      // Edges
      { selector: 'edge', style: {
        'width': 1,
        'line-color': 'rgba(226, 226, 239, 0.2)',
        'target-arrow-color': 'rgba(226, 226, 239, 0.2)',
        'target-arrow-shape': 'triangle',
        'arrow-scale': 0.6,
        'curve-style': 'bezier'
      }},
      // Highlight states — white border (neutral against any domain color)
      { selector: '.highlighted', style: {
        'border-width': 3,
        'border-color': '#fff',
        'border-opacity': 1,
        'z-index': 10
      }},
      { selector: '.faded', style: { 'opacity': 0.15 }},
      { selector: '.search-match', style: {
        'border-width': 3,
        'border-color': '#4df0ff',
        'border-opacity': 1,
        'z-index': 10
      }},
      { selector: '.hidden-type', style: { 'display': 'none' }}
    ];
  }

  // ── Main build + render ──
  async function buildAndRenderGraph() {
    const items = await parseItemMeta();
    if (items.size === 0) return;

    const nodeSet = new Set(items.keys());
    const edges = parseEdges(nodeSet);
    const { elements, domainColorMap } = buildCytoscapeElements(items, edges);

    // Populate domain legend (annotate derived prefixes with artifact type)
    const legendEl = document.getElementById('graph-domain-legend');
    if (legendEl) {
      const typeAbbrevMap = { 'sysdesign': 'SD', 'runbook': 'RB' };
      legendEl.innerHTML = [...domainColorMap.entries()]
        .map(([prefix, color]) => {
          const d = domains.find(dm => dm.prefix === prefix);
          const suffix = d && d.isDerived && d.artifactType ? ` (${typeAbbrevMap[d.artifactType] || d.artifactType.toUpperCase().slice(0, 2)})` : '';
          return `<span class="legend-item"><span class="legend-dot" style="background:${color}"></span>${prefix}${suffix}</span>`;
        })
        .join('');
    }

    // Destroy previous instance
    if (cy) cy.destroy();

    cy = cytoscape({
      container: graphCy,
      elements: elements,
      style: getCyStylesheet(),
      layout: {
        name: 'cose-bilkent',
        animate: 'end',
        animationDuration: 500,
        quality: 'proof',
        nodeDimensionsIncludeLabels: true,
        idealEdgeLength: 100,
        nodeRepulsion: 8000,
        padding: 30,
        fit: true
      },
      wheelSensitivity: 0.3,
      minZoom: 0.15,
      maxZoom: 4
    });

    // ── Event handlers ──

    // Tap node → navigate to document view
    cy.on('tap', 'node', (evt) => {
      const node = evt.target;
      toggleView(false);
      navigateToId(node.id());
    });

    // Double-tap → centre + zoom to neighbourhood
    cy.on('dbltap', 'node', (evt) => {
      const node = evt.target;
      const neighbourhood = node.closedNeighborhood();
      cy.animate({ fit: { eles: neighbourhood, padding: 50 }, duration: 400 });
    });

    // Hover → popover + highlight neighbourhood
    let graphPopoverTimeout = null;
    cy.on('mouseover', 'node', (evt) => {
      const node = evt.target;
      clearTimeout(graphPopoverTimeout);
      graphPopoverTimeout = setTimeout(() => {
        showGraphPopover(node);
      }, 200);

      // Highlight neighbourhood
      const connected = node.closedNeighborhood();
      cy.elements().not(connected).addClass('faded');
      node.addClass('highlighted');
      connected.edges().style({ 'line-color': '#fff', 'target-arrow-color': '#fff', 'opacity': 1, 'width': 2 });
    });

    cy.on('mouseout', 'node', () => {
      clearTimeout(graphPopoverTimeout);
      hidePopover();
      cy.elements().removeClass('faded highlighted');
      cy.edges().removeStyle('line-color target-arrow-color opacity width');
    });
  }

  function showGraphPopover(node) {
    const data = node.data();
    const renderedPos = node.renderedPosition();
    const containerRect = graphCy.getBoundingClientRect();

    let html = '';
    html += `<div class="dash-popover-meta"><span class="dash-popover-badge">${escHtml(data.id)}</span>`;
    if (data.meta) {
      const badges = data.meta.split(/\s*\u00b7\s*/).map(b => {
        const t = b.trim().toLowerCase();
        let cls = '';
        if (/^(active|resolved)/.test(t)) cls = 'badge-green';
        else if (/^superseded/.test(t)) cls = 'badge-gray';
        else if (/^open/.test(t)) cls = 'badge-amber';
        else if (/critical/.test(t)) cls = 'badge-red';
        else if (/high/.test(t)) cls = 'badge-amber';
        else if (/medium/.test(t)) cls = 'badge-cyan';
        else if (/low/.test(t)) cls = 'badge-gray';
        else if (/category:/.test(t)) cls = 'badge-purple';
        return `<span class="dash-popover-badge ${cls}">${escHtml(b.trim())}</span>`;
      }).join('');
      html += badges;
    }
    html += '</div>';
    html += `<div style="font-size:13px;color:#e2e2ef;margin:4px 0 2px">${escHtml(data.fullTitle || data.label)}</div>`;
    if (data.snippet) {
      html += `<div class="dash-popover-snippet">${escHtml(data.snippet)}</div>`;
    }
    popover.innerHTML = html;
    popover.style.display = 'block';

    const x = containerRect.left + renderedPos.x;
    const y = containerRect.top + renderedPos.y + 20;
    const pRect = popover.getBoundingClientRect();
    let left = x - pRect.width / 2;
    if (left + pRect.width > window.innerWidth - 8) left = window.innerWidth - pRect.width - 8;
    if (left < 8) left = 8;
    let top = y;
    if (top + pRect.height > window.innerHeight - 8) top = containerRect.top + renderedPos.y - pRect.height - 10;
    popover.style.top = top + 'px';
    popover.style.left = left + 'px';
  }

  // ── Toolbar: Type Filters ──
  document.querySelectorAll('.graph-type-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      btn.classList.toggle('active');
      applyTypeFilters();
    });
  });

  function applyTypeFilters() {
    const activeTypes = new Set();
    document.querySelectorAll('.graph-type-btn.active').forEach(btn => activeTypes.add(btn.dataset.type));

    if (!cy) return;

    cy.nodes().forEach(node => {
      const t = node.data('nodeType');
      node.style('display', activeTypes.has(t) ? 'element' : 'none');
    });

    // Re-center without re-layout
    cy.animate({ fit: { eles: cy.nodes(':visible'), padding: 30 }, duration: 300 });
  }

  // ── Toolbar: Fit Button ──
  graphFitBtn.addEventListener('click', () => {
    if (cy) cy.animate({ fit: { padding: 30 }, duration: 300 });
  });

  // ── Toolbar: Search ──
  let graphSearchDebounce = null;
  graphSearchInput.addEventListener('input', () => {
    clearTimeout(graphSearchDebounce);
    graphSearchDebounce = setTimeout(applyGraphSearch, 200);
  });

  function applyGraphSearch() {
    if (!cy) return;
    const query = graphSearchInput.value.trim().toLowerCase();

    // Clear previous
    cy.elements().removeClass('search-match faded');

    if (!query) return;

    const matches = cy.nodes(':visible').filter(node => {
      const id = node.id().toLowerCase();
      const label = (node.data('fullTitle') || node.data('label') || '').toLowerCase();
      return id.includes(query) || label.includes(query);
    });

    if (matches.length > 0) {
      matches.addClass('search-match');
      cy.elements().not(matches).not(matches.connectedEdges()).addClass('faded');
      cy.animate({ fit: { eles: matches, padding: 80 }, duration: 400 });
    }
  }

  // Resize — Cytoscape handles its own resize via ResizeObserver, but trigger fit
  window.addEventListener('resize', () => {
    if (graphView && cy) cy.resize();
  });

  // ── Keyboard Navigation ──
  document.addEventListener('keydown', (e) => {
    // Arrow keys in file tree
    if (e.target === document.body || e.target === fileTree) {
      const items = [...fileTree.querySelectorAll('.tree-item')];
      const active = fileTree.querySelector('.tree-item.active');
      const idx = items.indexOf(active);

      if (e.key === 'ArrowDown' && idx < items.length - 1) {
        e.preventDefault();
        items[idx + 1].click();
      } else if (e.key === 'ArrowUp' && idx > 0) {
        e.preventDefault();
        items[idx - 1].click();
      }
    }
  });

  // ── Edit Modal ──
  const editOverlay = $('#edit-overlay');
  const editModalTitle = $('#edit-modal-title');
  const editModalBody = $('#edit-modal-body');
  const editCloseBtn = $('#edit-modal-close');
  const editCancelBtn = $('#edit-cancel-btn');
  const editSaveBtn = $('#edit-save-btn');

  let editRecordId = null;
  let editRecordType = null;
  let editRecordFormat = null;
  let editParsedRecord = null;

  // Toast notification
  function showToast(message, isError) {
    const toast = document.createElement('div');
    toast.className = 'edit-toast' + (isError ? ' toast-error' : '');
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => { toast.remove(); }, 3000);
  }

  // ── Record Parser ──
  function parseRecord(fileText, recordId) {
    const lines = fileText.split('\n');
    let startLine = -1;
    let endLine = lines.length;

    // Find ## <recordId>: heading
    const headingRe = new RegExp('^##\\s+' + recordId.replace(/[-]/g, '\\-') + '[:\\s]');
    for (let i = 0; i < lines.length; i++) {
      if (headingRe.test(lines[i])) {
        startLine = i;
        break;
      }
    }
    if (startLine === -1) return null;

    // Find next ## heading or EOF
    for (let i = startLine + 1; i < lines.length; i++) {
      if (/^## /.test(lines[i])) {
        endLine = i;
        break;
      }
    }

    // Trim trailing --- and blanks
    let trimEnd = endLine;
    while (trimEnd > startLine && lines[trimEnd - 1].trim() === '') trimEnd--;
    if (trimEnd > startLine && lines[trimEnd - 1].trim() === '---') trimEnd--;
    while (trimEnd > startLine && lines[trimEnd - 1].trim() === '') trimEnd--;

    const rawLines = lines.slice(startLine, endLine);
    const headingLine = lines[startLine];
    const titleMatch = headingLine.match(/^##\s+[TDQHI]-[A-Z]{2,6}-\d+[:\s]+(.+)/);
    const title = titleMatch ? titleMatch[1].trim() : '';

    // Detect format
    let format = 'bold';
    for (let i = startLine + 1; i < trimEnd; i++) {
      if (/^`(active|draft|superseded|open|resolved|critical|high|medium|low)\s*·/.test(lines[i])) {
        format = 'inline';
        break;
      }
      if (/^\*\*(Status|Priority|Confidence):\*\*/.test(lines[i])) {
        format = 'bold';
        break;
      }
    }

    const isThesis = recordId.startsWith('T-');
    const fields = {};
    const sections = {};
    let metaEndLine = startLine + 1;

    if (format === 'inline') {
      // Find the backtick metadata line
      for (let i = startLine + 1; i < trimEnd; i++) {
        const m = lines[i].match(/^`(.+)`$/);
        if (m) {
          const meta = m[1];
          metaEndLine = i + 1;
          const parts = meta.split('·').map(s => s.trim());

          if (isThesis) {
            fields.status = parts[0] || 'active';
            fields.confidence = parts[1] || 'medium';
            for (const p of parts) {
              const catM = p.match(/^category:\s*(.+)/i);
              if (catM) fields.category = catM[1].trim();
              const addM = p.match(/^added\s+(\d{4}-\d{2}-\d{2})/i);
              if (addM) fields.added = addM[1];
              const revM = p.match(/^revised\s+(\d{4}-\d{2}-\d{2})/i);
              if (revM) fields.revised = revM[1];
              const depM = p.match(/^depends on:\s*\[([^\]]*)\]/i);
              if (depM) fields.dependencies = depM[1] ? depM[1].split(',').map(s => s.trim()).filter(Boolean) : [];
            }
          } else {
            // Question
            fields.priority = parts[0] || 'high';
            fields.status = parts[1] || 'open';
            for (const p of parts) {
              const raisM = p.match(/^raised\s+(\d{4}-\d{2}-\d{2})/i);
              if (raisM) fields.raised = raisM[1];
              const relM = p.match(/^related:\s*\[([^\]]*)\]/i);
              if (relM) fields.related = relM[1] ? relM[1].split(',').map(s => s.trim()).filter(Boolean) : [];
            }
          }
          break;
        }
      }
    } else {
      // Bold format
      for (let i = startLine + 1; i < trimEnd; i++) {
        const bm = lines[i].match(/^\*\*(.+?):\*\*\s*(.*)/);
        if (bm) {
          metaEndLine = i + 1;
          const key = bm[1].trim();
          const val = bm[2].trim();
          if (isThesis) {
            if (key === 'Status') fields.status = val;
            else if (key === 'Confidence') fields.confidence = val;
            else if (key === 'Category') fields.category = val;
            else if (key === 'Added') fields.added = val;
            else if (key === 'Last Revised') fields.revised = val;
            else if (key === 'Dependencies') {
              const dm = val.match(/\[([^\]]*)\]/);
              fields.dependencies = dm && dm[1] ? dm[1].split(',').map(s => s.trim()).filter(Boolean) : [];
            }
            else if (key === 'Supports') {
              const sm = val.match(/\[?([^\]]*)\]?/);
              fields.supports = sm && sm[1] ? sm[1].split(',').map(s => s.trim()).filter(Boolean) : [];
            }
          } else {
            if (key === 'Priority') fields.priority = val;
            else if (key === 'Status') fields.status = val;
            else if (key === 'Raised') fields.raised = val;
            else if (key === 'Target Session') fields.targetSession = val;
            else if (key === 'Related') {
              const rm = val.match(/\[?([^\]]*)\]?/);
              fields.related = rm && rm[1] ? rm[1].split(',').map(s => s.trim()).filter(Boolean) : [];
            }
          }
        } else if (!/^\s*$/.test(lines[i])) {
          // Non-blank, non-bold line — metadata block ended
          break;
        }
      }
    }

    // Skip blank lines after metadata
    while (metaEndLine < trimEnd && lines[metaEndLine].trim() === '') metaEndLine++;

    // Parse content sections
    const sectionHeaders = isThesis
      ? ['Evidence', 'Risks', 'Falsifiability']
      : ['Context', 'Working Hypotheses', 'Research Needed'];

    // Find section headers and their original text
    const sectionPositions = [];
    for (let i = metaEndLine; i < trimEnd; i++) {
      for (const sh of sectionHeaders) {
        // Match **Evidence:** or **Risks / Counter-arguments:** etc
        const re = new RegExp('^\\*\\*(' + sh + '[^*]*):\\*\\*', 'i');
        const sm = lines[i].match(re);
        if (sm) {
          sectionPositions.push({ key: sh.toLowerCase(), originalHeader: lines[i], line: i });
        }
      }
    }

    // Extract narrative (thesis) or skip to sections (questions)
    let narrativeStart = metaEndLine;
    let narrativeEnd = sectionPositions.length > 0 ? sectionPositions[0].line : trimEnd;

    if (isThesis) {
      // Narrative is everything between metadata and first section
      const narrativeLines = [];
      for (let i = narrativeStart; i < narrativeEnd; i++) {
        narrativeLines.push(lines[i]);
      }
      // Trim leading/trailing blanks
      while (narrativeLines.length && narrativeLines[0].trim() === '') narrativeLines.shift();
      while (narrativeLines.length && narrativeLines[narrativeLines.length - 1].trim() === '') narrativeLines.pop();
      sections.narrative = narrativeLines.join('\n');
    }

    // Extract each section's content
    for (let si = 0; si < sectionPositions.length; si++) {
      const sp = sectionPositions[si];
      const contentStart = sp.line + 1;
      const contentEnd = si + 1 < sectionPositions.length ? sectionPositions[si + 1].line : trimEnd;
      const contentLines = [];
      for (let i = contentStart; i < contentEnd; i++) {
        contentLines.push(lines[i]);
      }
      // Trim trailing blanks
      while (contentLines.length && contentLines[contentLines.length - 1].trim() === '') contentLines.pop();
      sections[sp.key] = { content: contentLines.join('\n'), originalHeader: sp.originalHeader };
    }

    return { startLine, endLine, format, fields, sections, rawLines, title };
  }

  // ── Form Builder ──
  function buildEditForm(recordType, format, fields, sections) {
    let html = '';

    // Title
    html += `<div class="edit-field"><label>Title</label><input type="text" id="edit-title" value="${escAttr(fields._title || '')}"></div>`;

    if (recordType === 'thesis') {
      // Status / Confidence
      html += '<div class="edit-meta-grid">';
      html += `<div class="edit-field"><label>Status</label><select id="edit-status">
        ${['active', 'draft', 'superseded'].map(s => `<option${fields.status === s ? ' selected' : ''}>${s}</option>`).join('')}
      </select></div>`;
      html += `<div class="edit-field"><label>Confidence</label><select id="edit-confidence">
        ${['high', 'medium-high', 'medium', 'low'].map(s => `<option${fields.confidence === s ? ' selected' : ''}>${s}</option>`).join('')}
      </select></div>`;
      html += '</div>';

      // Category
      const cats = lastParsedFrontmatter && lastParsedFrontmatter.categories
        ? lastParsedFrontmatter.categories.map(c => typeof c === 'object' ? c.key : c)
        : [];
      html += `<div class="edit-field"><label>Category</label><select id="edit-category">
        ${cats.map(c => `<option${fields.category === c ? ' selected' : ''}>${c}</option>`).join('')}
      </select></div>`;

      // Dependencies
      html += `<div class="edit-field"><label>Dependencies</label>${buildTagInput('edit-dependencies', fields.dependencies || [])}</div>`;

      // Supports (bold format only)
      if (format === 'bold') {
        html += `<div class="edit-field"><label>Supports</label>${buildTagInput('edit-supports', fields.supports || [])}</div>`;
      }

      // Narrative
      html += `<div class="edit-field"><label>Narrative</label><textarea id="edit-narrative" style="min-height:120px">${escAttr(sections.narrative || '')}</textarea></div>`;

      // Evidence
      const evContent = sections.evidence ? sections.evidence.content : '';
      html += `<div class="edit-field"><label>Evidence</label><textarea id="edit-evidence" style="min-height:80px">${escAttr(evContent)}</textarea></div>`;

      // Risks
      const riskContent = sections.risks ? sections.risks.content : '';
      html += `<div class="edit-field"><label>Risks</label><textarea id="edit-risks" style="min-height:80px">${escAttr(riskContent)}</textarea></div>`;

      // Falsifiability
      const falsContent = sections.falsifiability ? sections.falsifiability.content : '';
      html += `<div class="edit-field"><label>Falsifiability</label><textarea id="edit-falsifiability" style="min-height:60px">${escAttr(falsContent)}</textarea></div>`;
    } else {
      // Question form
      html += '<div class="edit-meta-grid">';
      html += `<div class="edit-field"><label>Priority</label><select id="edit-priority">
        ${['critical', 'high', 'medium', 'low'].map(s => `<option${fields.priority === s ? ' selected' : ''}>${s}</option>`).join('')}
      </select></div>`;
      html += `<div class="edit-field"><label>Status</label><input type="text" id="edit-status" value="${escAttr(fields.status || 'open')}" disabled></div>`;
      html += '</div>';

      // Related
      html += `<div class="edit-field"><label>Related</label>${buildTagInput('edit-related', fields.related || [])}</div>`;

      // Target Session (bold format only)
      if (format === 'bold') {
        html += `<div class="edit-field"><label>Target Session</label><input type="text" id="edit-target-session" value="${escAttr(fields.targetSession || '')}"></div>`;
      }

      // Context
      const ctxContent = sections.context ? sections.context.content : '';
      html += `<div class="edit-field"><label>Context</label><textarea id="edit-context" style="min-height:100px">${escAttr(ctxContent)}</textarea></div>`;

      // Working Hypotheses
      const whKey = 'working hypotheses';
      const whContent = sections[whKey] ? sections[whKey].content : '';
      html += `<div class="edit-field"><label>Working Hypotheses</label><textarea id="edit-hypotheses" style="min-height:80px">${escAttr(whContent)}</textarea></div>`;

      // Research Needed
      const rnKey = 'research needed';
      const rnContent = sections[rnKey] ? sections[rnKey].content : '';
      html += `<div class="edit-field"><label>Research Needed</label><textarea id="edit-research" style="min-height:80px">${escAttr(rnContent)}</textarea></div>`;
    }

    return html;
  }

  function buildTagInput(id, values) {
    const pills = values.map(v => `<span class="tag-pill">${escHtml(v)}<button class="tag-remove">&times;</button></span>`).join('');
    return `<div class="tag-input-wrap" data-tag-id="${id}">
      <div class="tag-pills">${pills}</div>
      <input type="text" placeholder="Type ID, press Enter">
    </div>`;
  }

  function wireTagInputs() {
    document.querySelectorAll('#edit-modal-body .tag-input-wrap').forEach(wrap => {
      const input = wrap.querySelector('input');
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ',') {
          e.preventDefault();
          const val = input.value.trim().replace(/,/g, '');
          if (!val) return;
          if (!/^[TDQHI]-[A-Z]{2,6}-\d+$/.test(val)) return;
          const pillsDiv = wrap.querySelector('.tag-pills');
          const pill = document.createElement('span');
          pill.className = 'tag-pill';
          pill.innerHTML = `${escHtml(val)}<button class="tag-remove">&times;</button>`;
          pill.querySelector('.tag-remove').addEventListener('click', () => pill.remove());
          pillsDiv.appendChild(pill);
          input.value = '';
        }
      });
      // Wire existing remove buttons
      wrap.querySelectorAll('.tag-remove').forEach(btn => {
        btn.addEventListener('click', () => btn.closest('.tag-pill').remove());
      });
    });
  }

  function collectTagValues(id) {
    const wrap = document.querySelector(`[data-tag-id="${id}"]`);
    if (!wrap) return [];
    return Array.from(wrap.querySelectorAll('.tag-pill')).map(p => {
      return p.textContent.replace('×', '').trim();
    });
  }

  // ── Serializer ──
  function serializeRecord(recordType, format, formData, parsedRecord) {
    const today = new Date().toISOString().slice(0, 10);
    let out = '';

    // Heading
    out += `## ${formData.id}: ${formData.title}\n\n`;

    if (recordType === 'thesis') {
      if (format === 'inline') {
        const parts = [
          formData.status,
          formData.confidence,
          `category: ${formData.category}`,
          `added ${formData.added || today}`,
          `revised ${today}`,
          `depends on: [${(formData.dependencies || []).join(', ')}]`
        ];
        out += '`' + parts.join(' · ') + '`\n';
      } else {
        out += `**Status:** ${formData.status}\n`;
        out += `**Confidence:** ${formData.confidence}\n`;
        out += `**Category:** ${formData.category}\n`;
        out += `**Added:** ${formData.added || today}\n`;
        out += `**Last Revised:** ${today}\n`;
        out += `**Dependencies:** [${(formData.dependencies || []).join(', ')}]\n`;
        if (formData.supports !== undefined) {
          out += `**Supports:** ${(formData.supports || []).join(', ')}\n`;
        }
      }

      // Narrative
      if (formData.narrative) {
        out += '\n' + formData.narrative.trim() + '\n';
      }

      // Sections - preserve original headers
      const sectionDefs = [
        { key: 'evidence', fallback: '**Evidence:**' },
        { key: 'risks', fallback: '**Risks:**' },
        { key: 'falsifiability', fallback: '**Falsifiability:**' }
      ];
      for (const sd of sectionDefs) {
        const content = formData[sd.key];
        if (content && content.trim()) {
          const header = (parsedRecord.sections[sd.key] && parsedRecord.sections[sd.key].originalHeader) || sd.fallback;
          out += '\n' + header + '\n' + content.trim() + '\n';
        }
      }
    } else {
      // Question
      if (format === 'inline') {
        const parts = [
          formData.priority,
          formData.status || 'open',
          `raised ${formData.raised || today}`,
          `related: [${(formData.related || []).join(', ')}]`
        ];
        out += '`' + parts.join(' · ') + '`\n';
      } else {
        out += `**Priority:** ${formData.priority}\n`;
        out += `**Status:** ${formData.status || 'open'}\n`;
        out += `**Raised:** ${formData.raised || today}\n`;
        out += `**Related:** ${(formData.related || []).join(', ')}\n`;
        if (formData.targetSession !== undefined) {
          out += `**Target Session:** ${formData.targetSession}\n`;
        }
      }

      // Sections
      const sectionDefs = [
        { key: 'context', fallback: '**Context:**' },
        { key: 'working hypotheses', fallback: '**Working Hypotheses:**' },
        { key: 'research needed', fallback: '**Research Needed:**' }
      ];
      for (const sd of sectionDefs) {
        const formKey = sd.key === 'working hypotheses' ? 'hypotheses' : sd.key === 'research needed' ? 'research' : sd.key;
        const content = formData[formKey];
        if (content && content.trim()) {
          const header = (parsedRecord.sections[sd.key] && parsedRecord.sections[sd.key].originalHeader) || sd.fallback;
          out += '\n' + header + '\n' + content.trim() + '\n';
        }
      }
    }

    out += '\n---\n';
    return out;
  }

  // ── File Write-Back ──
  async function saveRecord(recordId, newMarkdown) {
    const handle = activeDomain.files.get(activeFilePath);
    if (!handle) throw new Error('File handle not found');

    // Re-read current content
    const currentText = await readFileHandle(handle);
    const parsed = parseRecord(currentText, recordId);
    if (!parsed) throw new Error('Could not find record in file');

    // Replace lines
    const lines = currentText.split('\n');
    const before = lines.slice(0, parsed.startLine);
    const after = lines.slice(parsed.endLine);
    const newContent = before.join('\n') + (before.length ? '\n' : '') + newMarkdown + after.join('\n');

    // Update frontmatter last_updated
    const finalContent = newContent.replace(
      /^(---\n[\s\S]*?)(last_updated:\s*\d{4}-\d{2}-\d{2})([\s\S]*?\n---)/,
      '$1last_updated: ' + new Date().toISOString().slice(0, 10) + '$3'
    );

    // Request write permission and write
    const perm = await handle.requestPermission({ mode: 'readwrite' });
    if (perm !== 'granted') throw new Error('Write permission denied');

    const writable = await handle.createWritable();
    await writable.write(finalContent);
    await writable.close();

    // Re-read, re-render, scroll to edited record
    const updated = await readFileHandle(handle);
    activeFileText = updated;
    renderMarkdown(activeFilePath, updated);

    // Scroll to the edited record
    setTimeout(() => {
      const headings = content.querySelectorAll('h2');
      for (const h of headings) {
        if (h.textContent.includes(recordId)) {
          h.scrollIntoView({ behavior: 'smooth', block: 'start' });
          break;
        }
      }
    }, 100);
  }

  // ── Edit Buttons Post-Processor ──
  function postProcessEditButtons(container) {
    if (window.__DEV_MODE__) return;

    // Detect if we're in a "Resolved" section
    const headings = container.querySelectorAll('h2');
    let inResolved = false;
    for (const h of headings) {
      const text = h.textContent.trim();
      if (/^resolved$/i.test(text)) {
        inResolved = true;
        continue;
      }
      if (inResolved) {
        // All subsequent h2s are in the resolved section
      }

      // Check if this is a T- or Q- record
      const idMatch = text.match(/^([TQ]-[A-Z]{2,6}-\d+)/);
      if (idMatch && !inResolved) {
        const id = idMatch[1];
        const btn = document.createElement('button');
        btn.className = 'edit-record-btn';
        btn.title = 'Edit';
        btn.textContent = '\u270E';
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          openEditModal(id);
        });
        h.appendChild(btn);
      }
    }
  }

  // ── Modal Open/Close ──
  function openEditModal(recordId) {
    const text = activeFileText;
    if (!text) return;

    const parsed = parseRecord(text, recordId);
    if (!parsed) {
      showToast('Could not parse record ' + recordId, true);
      return;
    }

    editRecordId = recordId;
    editRecordType = recordId.startsWith('T-') ? 'thesis' : 'question';
    editRecordFormat = parsed.format;
    editParsedRecord = parsed;

    // Add title to fields for the form
    parsed.fields._title = parsed.title;

    const formHtml = buildEditForm(editRecordType, parsed.format, parsed.fields, parsed.sections);
    editModalTitle.textContent = recordId;
    editModalBody.innerHTML = formHtml;
    wireTagInputs();
    editOverlay.classList.remove('hidden');
  }

  function closeEditModal() {
    editOverlay.classList.add('hidden');
    editModalBody.innerHTML = '';
    editRecordId = null;
    editRecordType = null;
    editRecordFormat = null;
    editParsedRecord = null;
  }

  editCloseBtn.addEventListener('click', closeEditModal);
  editCancelBtn.addEventListener('click', closeEditModal);
  editOverlay.addEventListener('click', (e) => {
    if (e.target === editOverlay) closeEditModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !editOverlay.classList.contains('hidden')) {
      closeEditModal();
    }
  });

  editSaveBtn.addEventListener('click', async () => {
    if (!editRecordId || !editParsedRecord) return;

    const formData = { id: editRecordId };
    formData.title = document.getElementById('edit-title').value.trim();

    if (editRecordType === 'thesis') {
      formData.status = document.getElementById('edit-status').value;
      formData.confidence = document.getElementById('edit-confidence').value;
      formData.category = document.getElementById('edit-category').value;
      formData.added = editParsedRecord.fields.added;
      formData.dependencies = collectTagValues('edit-dependencies');
      if (editRecordFormat === 'bold') {
        formData.supports = collectTagValues('edit-supports');
      }
      formData.narrative = document.getElementById('edit-narrative').value;
      formData.evidence = document.getElementById('edit-evidence').value;
      formData.risks = document.getElementById('edit-risks').value;
      formData.falsifiability = document.getElementById('edit-falsifiability').value;
    } else {
      formData.priority = document.getElementById('edit-priority').value;
      formData.status = document.getElementById('edit-status').value;
      formData.raised = editParsedRecord.fields.raised;
      formData.related = collectTagValues('edit-related');
      if (editRecordFormat === 'bold') {
        const tsEl = document.getElementById('edit-target-session');
        if (tsEl) formData.targetSession = tsEl.value.trim();
      }
      formData.context = document.getElementById('edit-context').value;
      formData.hypotheses = document.getElementById('edit-hypotheses').value;
      formData.research = document.getElementById('edit-research').value;
    }

    const serialized = serializeRecord(editRecordType, editRecordFormat, formData, editParsedRecord);

    try {
      await saveRecord(editRecordId, serialized);
      closeEditModal();
      showToast('Saved ' + editRecordId);
    } catch (err) {
      showToast('Save failed: ' + err.message, true);
    }
  });

  function escAttr(s) {
    return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // ── Diagram Zoom Modal ──
  const diagOverlay = $('#diagram-overlay');
  const diagBody = $('#diagram-modal-body');
  const diagZoomLevel = $('#diagram-zoom-level');
  const diagCloseBtn = $('#diagram-modal-close');
  const diagZoomIn = $('#diagram-zoom-in');
  const diagZoomOut = $('#diagram-zoom-out');
  const diagZoomFit = $('#diagram-zoom-fit');

  let diagZoom = 1, diagPanX = 0, diagPanY = 0;
  let diagDragging = false, diagDragStartX = 0, diagDragStartY = 0;
  let diagStartPanX = 0, diagStartPanY = 0;

  function applyDiagramTransform() {
    const svg = diagBody.querySelector('svg');
    if (!svg) return;
    svg.style.transform = `translate(${diagPanX}px, ${diagPanY}px) scale(${diagZoom})`;
    diagZoomLevel.textContent = Math.round(diagZoom * 100) + '%';
  }

  function fitDiagramToView() {
    const svg = diagBody.querySelector('svg');
    if (!svg) return;
    const bodyRect = diagBody.getBoundingClientRect();
    const svgW = svg.viewBox.baseVal.width || svg.getBBox().width || parseFloat(svg.getAttribute('width')) || 800;
    const svgH = svg.viewBox.baseVal.height || svg.getBBox().height || parseFloat(svg.getAttribute('height')) || 600;
    diagZoom = Math.min(bodyRect.width / svgW, bodyRect.height / svgH) * 0.9;
    diagPanX = (bodyRect.width - svgW * diagZoom) / 2;
    diagPanY = (bodyRect.height - svgH * diagZoom) / 2;
    applyDiagramTransform();
  }

  function openDiagramModal(diagramDiv) {
    const svg = diagramDiv.querySelector('svg');
    if (!svg) return;
    const cloned = svg.cloneNode(true);
    cloned.style.position = 'absolute';
    cloned.removeAttribute('width');
    cloned.removeAttribute('height');
    cloned.removeAttribute('style');
    cloned.style.transformOrigin = '0 0';
    cloned.style.position = 'absolute';
    diagBody.innerHTML = '';
    diagBody.appendChild(cloned);
    diagOverlay.classList.remove('hidden');
    requestAnimationFrame(() => fitDiagramToView());
  }

  function closeDiagramModal() {
    diagOverlay.classList.add('hidden');
    diagBody.innerHTML = '';
    diagZoom = 1; diagPanX = 0; diagPanY = 0;
  }

  diagCloseBtn.addEventListener('click', closeDiagramModal);
  diagOverlay.addEventListener('click', (e) => {
    if (e.target === diagOverlay) closeDiagramModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !diagOverlay.classList.contains('hidden')) {
      closeDiagramModal();
    }
  });

  diagZoomIn.addEventListener('click', () => {
    diagZoom = Math.min(4, diagZoom + 0.25);
    applyDiagramTransform();
  });
  diagZoomOut.addEventListener('click', () => {
    diagZoom = Math.max(0.25, diagZoom - 0.25);
    applyDiagramTransform();
  });
  diagZoomFit.addEventListener('click', fitDiagramToView);

  diagBody.addEventListener('wheel', (e) => {
    if (diagOverlay.classList.contains('hidden')) return;
    e.preventDefault();
    const rect = diagBody.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const oldZoom = diagZoom;
    const delta = e.deltaY > 0 ? -0.1 : 0.1;
    diagZoom = Math.min(4, Math.max(0.25, diagZoom + delta));
    // Zoom toward cursor
    const ratio = diagZoom / oldZoom;
    diagPanX = mx - ratio * (mx - diagPanX);
    diagPanY = my - ratio * (my - diagPanY);
    applyDiagramTransform();
  }, { passive: false });

  diagBody.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    diagDragging = true;
    diagDragStartX = e.clientX;
    diagDragStartY = e.clientY;
    diagStartPanX = diagPanX;
    diagStartPanY = diagPanY;
  });
  window.addEventListener('mousemove', (e) => {
    if (!diagDragging) return;
    diagPanX = diagStartPanX + (e.clientX - diagDragStartX);
    diagPanY = diagStartPanY + (e.clientY - diagDragStartY);
    applyDiagramTransform();
  });
  window.addEventListener('mouseup', () => { diagDragging = false; });

  // ── Capabilities post-processing ──

  const CAP_GROUP_COLORS = {
    'assessment': 'assessment',
    'training': 'training',
    'discipline management': 'discipline-management',
    'client operations': 'client-operations',
    'platform administration': 'platform-administration',
    'access and identity': 'access-and-identity',
  };

  function postProcessCapabilities(container) {
    const mdContent = container.querySelector('.md-content');
    if (!mdContent) return;

    // Find h2 sections by text
    const h2s = [...mdContent.querySelectorAll('h2')];
    const sections = {};
    for (const h2 of h2s) {
      const text = h2.textContent.trim();
      if (text === 'Capability Map') sections.capMap = h2;
      else if (text === 'Key Journeys') sections.journeys = h2;
      else if (text === 'Functional Constraints') sections.constraints = h2;
    }

    if (sections.capMap) {
      const nodes = collectSectionNodes(sections.capMap);
      const groups = parseCapabilityMap(nodes);
      if (groups.length) {
        const built = buildCapabilityMapDOM(groups);
        replaceSectionNodes(sections.capMap, nodes, built);
      }
    }

    if (sections.journeys) {
      const nodes = collectSectionNodes(sections.journeys);
      const journeys = parseJourneys(nodes);
      if (journeys.length) {
        const built = buildJourneyDOM(journeys);
        replaceSectionNodes(sections.journeys, nodes, built);
      }
    }

    if (sections.constraints) {
      const nodes = collectSectionNodes(sections.constraints);
      const constraints = parseConstraints(nodes);
      if (constraints.length) {
        const built = buildConstraintDOM(constraints);
        replaceSectionNodes(sections.constraints, nodes, built);
      }
    }

    // Cross-reference CAP/J/FC IDs as scroll links
    postProcessCapabilityIds(mdContent);
    // Re-run T-/D-/Q- linking on new elements
    postProcessIds(mdContent);
  }

  function collectSectionNodes(h2) {
    const nodes = [];
    let sibling = h2.nextElementSibling;
    while (sibling) {
      if (sibling.tagName === 'H2' || sibling.tagName === 'HR') break;
      nodes.push(sibling);
      sibling = sibling.nextElementSibling;
    }
    return nodes;
  }

  function replaceSectionNodes(h2, oldNodes, newFragment) {
    // Remove old nodes
    for (const node of oldNodes) node.remove();
    // Insert new content after h2
    h2.after(newFragment);
  }

  // ── Capability Map parser ──
  function parseCapabilityMap(nodes) {
    const groups = [];
    let currentGroup = null;
    let currentCap = null;

    for (const node of nodes) {
      if (node.tagName === 'H3') {
        currentGroup = { name: node.textContent.trim(), caps: [] };
        groups.push(currentGroup);
        currentCap = null;
      } else if (node.tagName === 'H4' && currentGroup) {
        const text = node.textContent.trim();
        const match = text.match(/^(CAP-\d+):\s*(.+)/);
        currentCap = {
          id: match ? match[1] : '',
          title: match ? match[2] : text,
          description: '',
          acceptance: [],
          traces: '',
        };
        currentGroup.caps.push(currentCap);
      } else if (currentCap) {
        if (node.tagName === 'P') {
          const html = node.innerHTML;
          if (html.startsWith('<strong>Description:</strong>')) {
            currentCap.description = html.replace('<strong>Description:</strong>', '').trim();
          } else if (html.startsWith('<strong>Acceptance Criteria:</strong>')) {
            // acceptance criteria header — list follows
          } else if (html.startsWith('<strong>Traces To:</strong>')) {
            currentCap.traces = html.replace('<strong>Traces To:</strong>', '').trim();
          }
        } else if (node.tagName === 'UL') {
          // Acceptance criteria items
          const items = [...node.querySelectorAll(':scope > li')];
          currentCap.acceptance = items.map(li => li.innerHTML);
        }
      }
    }
    return groups;
  }

  // ── Capability Map builder ──
  function buildCapabilityMapDOM(groups) {
    const frag = document.createDocumentFragment();

    // Index table
    const indexDetails = document.createElement('details');
    indexDetails.className = 'cap-index';
    indexDetails.open = true;
    const allCaps = groups.flatMap(g => g.caps.map(c => ({ ...c, group: g.name })));
    indexDetails.innerHTML = `<summary>Index · ${allCaps.length} capabilities</summary>` +
      '<table><thead><tr><th>ID</th><th>Title</th><th>Group</th></tr></thead><tbody>' +
      groups.map(g => {
        const groupSlug = CAP_GROUP_COLORS[g.name.toLowerCase()] || '';
        return `<tr><td colspan="3" class="idx-group">${escHtml(g.name)}</td></tr>` +
          g.caps.map(c =>
            `<tr data-scroll-id="${escHtml(c.id)}"><td class="idx-id">${escHtml(c.id)}</td><td>${escHtml(c.title)}</td><td>${escHtml(g.name)}</td></tr>`
          ).join('');
      }).join('') +
      '</tbody></table>';
    frag.appendChild(indexDetails);

    // Click-to-scroll on index rows
    indexDetails.querySelectorAll('tr[data-scroll-id]').forEach(row => {
      row.addEventListener('click', () => {
        const id = row.dataset.scrollId;
        const target = frag.getElementById ? null : document.querySelector(`[data-cap-id="${id}"]`);
        // Deferred: will be wired after insertion
      });
    });

    // Group cards
    for (const group of groups) {
      const groupSlug = CAP_GROUP_COLORS[group.name.toLowerCase()] || '';
      const groupDiv = document.createElement('div');
      groupDiv.className = 'cap-group';
      groupDiv.dataset.group = groupSlug;

      const header = document.createElement('div');
      header.className = 'cap-group-header';
      header.innerHTML = `<span class="chevron">▼</span> ${escHtml(group.name)} <span style="font-size:11px;font-weight:400;opacity:0.6">${group.caps.length}</span>`;
      header.addEventListener('click', () => {
        header.classList.toggle('collapsed');
      });
      groupDiv.appendChild(header);

      const cardsDiv = document.createElement('div');
      cardsDiv.className = 'cap-group-cards';

      for (const cap of group.caps) {
        const card = document.createElement('div');
        card.className = 'cap-card';
        card.dataset.capId = cap.id;

        const cardHeader = document.createElement('div');
        cardHeader.className = 'cap-card-header';
        cardHeader.innerHTML = `<span class="cap-id">${escHtml(cap.id)}</span><span class="cap-title">${escHtml(cap.title)}</span><span class="chevron">▶</span>`;
        cardHeader.addEventListener('click', () => card.classList.toggle('expanded'));
        card.appendChild(cardHeader);

        const desc = document.createElement('div');
        desc.className = 'cap-card-desc';
        desc.innerHTML = cap.description;
        card.appendChild(desc);

        const body = document.createElement('div');
        body.className = 'cap-card-body';
        let bodyHtml = '';
        if (cap.acceptance.length) {
          bodyHtml += '<h5>Acceptance Criteria</h5><ul>' + cap.acceptance.map(a => `<li>${a}</li>`).join('') + '</ul>';
        }
        if (cap.traces) {
          bodyHtml += `<div class="cap-traces"><strong>Traces To:</strong> ${cap.traces}</div>`;
        }
        body.innerHTML = bodyHtml;
        card.appendChild(body);

        cardsDiv.appendChild(card);
      }

      groupDiv.appendChild(cardsDiv);
      frag.appendChild(groupDiv);
    }

    return frag;
  }

  // ── Journey parser ──
  function parseJourneys(nodes) {
    const journeys = [];
    let current = null;
    let collectingSteps = false;
    let collectingErrors = false;

    for (const node of nodes) {
      if (node.tagName === 'H3') {
        const text = node.textContent.trim();
        const match = text.match(/^(J-\d+):\s*(.+)/);
        current = {
          id: match ? match[1] : '',
          title: match ? match[2] : text,
          trigger: '',
          actor: '',
          steps: [],
          outcome: '',
          errorPaths: [],
          traces: '',
        };
        journeys.push(current);
        collectingSteps = false;
        collectingErrors = false;
      } else if (current) {
        if (node.tagName === 'P') {
          const html = node.innerHTML;
          if (html.startsWith('<strong>Trigger:</strong>')) {
            current.trigger = html.replace('<strong>Trigger:</strong>', '').trim();
            collectingSteps = false;
            collectingErrors = false;
          } else if (html.startsWith('<strong>Actor:</strong>')) {
            current.actor = html.replace('<strong>Actor:</strong>', '').trim();
          } else if (html.startsWith('<strong>Steps:</strong>')) {
            collectingSteps = true;
            collectingErrors = false;
          } else if (html.startsWith('<strong>Outcome:</strong>')) {
            current.outcome = html.replace('<strong>Outcome:</strong>', '').trim();
            collectingSteps = false;
            collectingErrors = false;
          } else if (html.startsWith('<strong>Error Paths:</strong>')) {
            collectingErrors = true;
            collectingSteps = false;
          } else if (html.startsWith('<strong>Traces To:</strong>')) {
            current.traces = html.replace('<strong>Traces To:</strong>', '').trim();
            collectingSteps = false;
            collectingErrors = false;
          }
        } else if (node.tagName === 'OL' && collectingSteps) {
          const items = [...node.querySelectorAll(':scope > li')];
          current.steps = items.map(li => li.innerHTML);
          collectingSteps = false;
        } else if (node.tagName === 'UL' && collectingErrors) {
          const items = [...node.querySelectorAll(':scope > li')];
          current.errorPaths = items.map(li => li.innerHTML);
          collectingErrors = false;
        }
      }
    }
    return journeys;
  }

  // ── Journey builder ──
  function buildJourneyDOM(journeys) {
    const frag = document.createDocumentFragment();

    for (const j of journeys) {
      const card = document.createElement('div');
      card.className = 'journey-card';
      card.dataset.capId = j.id;

      const header = document.createElement('div');
      header.className = 'journey-card-header';
      header.innerHTML =
        `<span class="j-id">${escHtml(j.id)}</span>` +
        `<span class="j-title">${escHtml(j.title)}</span>` +
        (j.actor ? `<span class="j-actor">${escHtml(j.actor)}</span>` : '') +
        `<span class="j-steps-badge">${j.steps.length} steps</span>` +
        `<span class="chevron">▶</span>`;
      header.addEventListener('click', () => card.classList.toggle('expanded'));
      card.appendChild(header);

      const body = document.createElement('div');
      body.className = 'journey-card-body';

      // Meta: trigger
      if (j.trigger) {
        const meta = document.createElement('div');
        meta.className = 'journey-meta';
        meta.innerHTML = `<span><strong>Trigger:</strong> ${j.trigger}</span>`;
        body.appendChild(meta);
      }

      // Step flow
      if (j.steps.length) {
        const flow = document.createElement('div');
        flow.className = 'step-flow';
        j.steps.forEach((step, i) => {
          const item = document.createElement('div');
          item.className = 'step-flow-item';
          item.innerHTML =
            `<div class="step-marker">${i + 1}</div>` +
            (i < j.steps.length - 1 ? '<div class="step-connector"></div>' : '') +
            `<div class="step-text">${step}</div>`;
          flow.appendChild(item);
        });
        body.appendChild(flow);
      }

      // Outcome
      if (j.outcome) {
        const outcome = document.createElement('div');
        outcome.className = 'journey-outcome';
        outcome.innerHTML = `<strong>Outcome:</strong> ${j.outcome}`;
        body.appendChild(outcome);
      }

      // Error paths
      if (j.errorPaths.length) {
        const errors = document.createElement('details');
        errors.className = 'journey-errors';
        errors.innerHTML = `<summary>Error Paths (${j.errorPaths.length})</summary>` +
          '<ul>' + j.errorPaths.map(e => `<li>${e}</li>`).join('') + '</ul>';
        body.appendChild(errors);
      }

      // Traces
      if (j.traces) {
        const traces = document.createElement('div');
        traces.className = 'journey-traces';
        traces.innerHTML = `<strong>Traces To:</strong> ${j.traces}`;
        body.appendChild(traces);
      }

      card.appendChild(body);
      frag.appendChild(card);
    }

    return frag;
  }

  // ── Constraint parser ──
  function parseConstraints(nodes) {
    const constraints = [];
    let current = null;

    for (const node of nodes) {
      if (node.tagName === 'H3') {
        const text = node.textContent.trim();
        const match = text.match(/^(FC-\d+):\s*(.+)/);
        current = {
          id: match ? match[1] : '',
          title: match ? match[2] : text,
          rule: '',
          rationale: '',
          traces: '',
        };
        constraints.push(current);
      } else if (current && node.tagName === 'P') {
        const html = node.innerHTML;
        if (html.startsWith('<strong>Rule:</strong>')) {
          current.rule = html.replace('<strong>Rule:</strong>', '').trim();
        } else if (html.startsWith('<strong>Rationale:</strong>')) {
          current.rationale = html.replace('<strong>Rationale:</strong>', '').trim();
        } else if (html.startsWith('<strong>Traces To:</strong>')) {
          current.traces = html.replace('<strong>Traces To:</strong>', '').trim();
        }
      }
    }
    return constraints;
  }

  // ── Constraint builder ──
  function buildConstraintDOM(constraints) {
    const frag = document.createDocumentFragment();

    for (const fc of constraints) {
      const card = document.createElement('div');
      card.className = 'fc-card';
      card.dataset.capId = fc.id;

      const header = document.createElement('div');
      header.className = 'fc-card-header';
      header.innerHTML =
        `<span class="fc-id">${escHtml(fc.id)}</span>` +
        `<div class="fc-content"><div class="fc-title">${escHtml(fc.title)}</div><div class="fc-rule">${fc.rule}</div></div>` +
        `<span class="chevron">▶</span>`;
      header.addEventListener('click', () => card.classList.toggle('expanded'));
      card.appendChild(header);

      const body = document.createElement('div');
      body.className = 'fc-card-body';
      let bodyHtml = '';
      if (fc.rationale) {
        bodyHtml += `<div class="fc-rationale"><strong>Rationale:</strong> ${fc.rationale}</div>`;
      }
      if (fc.traces) {
        bodyHtml += `<div class="fc-traces"><strong>Traces To:</strong> ${fc.traces}</div>`;
      }
      body.innerHTML = bodyHtml;
      card.appendChild(body);

      frag.appendChild(card);
    }

    return frag;
  }

  // ── Capability ID cross-reference linking (CAP-\d+, J-\d+, FC-\d+) ──
  function postProcessCapabilityIds(container) {
    const CAP_ID_REGEX = /\b(CAP-\d+|J-\d+|FC-\d+)\b/g;
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
    const replacements = [];

    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (node.parentElement.closest('a, code, pre, .id-link, .cap-ref-link, .cap-id, .j-id, .fc-id, .meta-badge')) continue;
      CAP_ID_REGEX.lastIndex = 0;
      if (CAP_ID_REGEX.test(node.textContent)) {
        replacements.push(node);
      }
    }

    for (const node of replacements) {
      const frag = document.createDocumentFragment();
      let last = 0;
      const text = node.textContent;
      CAP_ID_REGEX.lastIndex = 0;
      let match;
      while ((match = CAP_ID_REGEX.exec(text)) !== null) {
        if (match.index > last) {
          frag.appendChild(document.createTextNode(text.slice(last, match.index)));
        }
        const idStr = match[0];
        const link = document.createElement('a');
        link.className = 'cap-ref-link';
        link.textContent = idStr;
        link.addEventListener('click', (e) => {
          e.preventDefault();
          const target = container.querySelector(`[data-cap-id="${idStr}"]`);
          if (target) {
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            target.style.background = 'var(--accent-dim)';
            target.style.borderRadius = '8px';
            setTimeout(() => { target.style.background = ''; }, 2000);
            // Auto-expand if collapsed
            if (!target.classList.contains('expanded') && (target.classList.contains('cap-card') || target.classList.contains('journey-card') || target.classList.contains('fc-card'))) {
              target.classList.add('expanded');
            }
          }
        });
        frag.appendChild(link);
        last = match.index + match[0].length;
      }
      if (last < text.length) {
        frag.appendChild(document.createTextNode(text.slice(last)));
      }
      node.parentNode.replaceChild(frag, node);
    }

    // Wire up index table click-to-scroll
    container.querySelectorAll('.cap-index tr[data-scroll-id]').forEach(row => {
      row.addEventListener('click', () => {
        const id = row.dataset.scrollId;
        const target = container.querySelector(`[data-cap-id="${id}"]`);
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
          target.style.background = 'var(--accent-dim)';
          target.style.borderRadius = '8px';
          setTimeout(() => { target.style.background = ''; }, 2000);
          if (!target.classList.contains('expanded')) {
            target.classList.add('expanded');
          }
        }
      });
    });
  }

  // ── Utilities ──
  function escHtml(s) {
    const div = document.createElement('div');
    div.textContent = s;
    return div.innerHTML;
  }

})();
