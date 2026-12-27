const STORAGE_KEY = 'lego_10341_artemis_inventory_v1';

const DEMO_PARTS = [
  { part_num: '3001', name: 'Brique 2x4', color: 'Orange', qty_needed: 12, qty_owned: 8, img_url: '', bags: { '1': 6, '2': 6 } },
  { part_num: '3005', name: 'Brique 1x1', color: 'Blanc', qty_needed: 24, qty_owned: 24, img_url: '', bags: { '1': 24 } },
  { part_num: '3020', name: 'Plaque 2x4', color: 'Gris foncé', qty_needed: 16, qty_owned: 5, img_url: '', bags: { '3': 16 } },
  { part_num: '3942', name: 'Cône 2x2x2', color: 'Blanc', qty_needed: 4, qty_owned: 2, img_url: '', bags: { '5': 4 } }
];

const COLOR_MAP = {
  'blanc': '#F8FAFC', 'white': '#F8FAFC',
  'orange': '#F97316', 'dark orange': '#C2410C', 'orange foncé': '#C2410C',
  'gris foncé': '#475569', 'dark bluish gray': '#475569', 'dark gray': '#475569',
  'gris clair': '#CBD5E1', 'light bluish gray': '#CBD5E1', 'light gray': '#CBD5E1',
  'noir': '#0F172A', 'black': '#0F172A',
  'bleu': '#0B3D91', 'blue': '#0B3D91', 'dark blue': '#1E3A8A',
  'rouge': '#EF4444', 'red': '#EF4444',
  'transparent': '#38BDF8', 'trans-clear': '#E0F2FE', 'trans-orange': '#FB923C',
  'gris métal': '#64748B', 'pearl dark gray': '#4B5563', 'silver': '#94A3B8',
  'jaune': '#FACC15', 'yellow': '#FACC15'
};

const COLOR_ID_MAP = {
  0: 'Noir', 1: 'Bleu', 2: 'Vert', 4: 'Rouge', 14: 'Jaune', 15: 'Blanc',
  19: 'Tan', 25: 'Orange', 28: 'Dark Tan', 70: 'Reddish Brown',
  71: 'Gris clair', 72: 'Gris foncé', 85: 'Dark Purple', 179: 'Silver',
  191: 'Orange', 272: 'Dark Blue', 320: 'Dark Red', 9999: 'Spécial / Hors couleur'
};

function getColorHex(colorName) {
  if (!colorName) return '#64748B';
  const key = colorName.toString().trim().toLowerCase();
  for (const [label, hex] of Object.entries(COLOR_MAP)) {
    if (key === label || key.startsWith(label + ' ')) return hex;
  }
  return '#64748B';
}

function getPartImageUrl(part) {
  if (part.img_url) return part.img_url;
  const cid = (part.color_id !== undefined && part.color_id !== null) ? part.color_id : 0;
  return `https://img.bricklink.com/ItemImage/PN/${cid}/${encodeURIComponent(part.part_num)}.png`;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

let state = {
  parts: [],
  bagNames: [],
  view: 'grid',
  search: '',
  statusFilter: 'all',
  colorFilter: 'all',
  bagFilters: [],
};

function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const colors = {
    success: 'bg-emerald-950/90 border-emerald-500/40 text-emerald-200',
    error: 'bg-red-950/90 border-red-500/40 text-red-200',
    info: 'bg-space-800/95 border-space-700 text-slate-200'
  };
  const el = document.createElement('div');
  el.className = `pointer-events-auto rounded-xl border px-4 py-3 text-sm shadow-xl backdrop-blur-md transition-all duration-300 ${colors[type] || colors.info}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    setTimeout(() => el.remove(), 300);
  }, 3500);
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ parts: state.parts, bagNames: state.bagNames }));
  } catch (e) {
    console.warn('Impossible de sauvegarder dans localStorage', e);
  }
}

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        state.parts = parsed;
        return;
      }
      if (parsed && Array.isArray(parsed.parts) && parsed.parts.length > 0) {
        state.parts = parsed.parts;
        state.bagNames = Array.isArray(parsed.bagNames) ? parsed.bagNames : [];
        return;
      }
    }
  } catch (e) {
    console.warn('Erreur lecture localStorage', e);
  }
  state.parts = JSON.parse(JSON.stringify(DEMO_PARTS));
  state.bagNames = ['1', '2', '3', '5'];
}

function normalizePart(raw, idx) {
  const partNum = raw.part_num || raw.part_id || raw.num || raw.ref || `P-${idx + 1}`;
  const rawColorId = raw.color_id !== undefined && raw.color_id !== '' ? parseInt(raw.color_id, 10) : null;
  const color = raw.color || raw.couleur || raw.color_name || (rawColorId !== null && COLOR_ID_MAP[rawColorId] ? `${COLOR_ID_MAP[rawColorId]} (#${rawColorId})` : (rawColorId !== null ? `Couleur #${rawColorId}` : 'Inconnue'));
  const name = raw.name || raw.nom || raw.description || `Pièce ${partNum}`;
  const qtyNeeded = Math.max(1, parseInt(raw.qty_needed ?? raw.quantity ?? raw.qty ?? raw.quantite ?? 1, 10) || 1);
  const qtyOwned = Math.max(0, Math.min(qtyNeeded, parseInt(raw.qty_owned ?? raw.owned ?? raw.obtenue ?? 0, 10) || 0));
  const imgUrl = raw.img_url || raw.image_url || raw.image || '';
  const bags = raw.bags && typeof raw.bags === 'object' ? raw.bags : {};
  return { part_num: String(partNum), color_id: rawColorId, name: String(name), color: String(color), qty_needed: qtyNeeded, qty_owned: qtyOwned, img_url: String(imgUrl), bags };
}

function populateColorFilter() {
  const select = document.getElementById('filterColor');
  const current = select.value;
  const colors = [...new Set(state.parts.map(p => p.color))].sort((a, b) => a.localeCompare(b));
  select.innerHTML = '<option value="all">Couleur : Toutes</option>' +
    colors.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
  if (colors.includes(current)) {
    select.value = current;
  } else {
    select.value = 'all';
    state.colorFilter = 'all';
  }

  const container = document.getElementById('bagCheckboxes');
  if (container) {
    state.bagFilters = state.bagFilters.filter(b => state.bagNames.includes(b));
    if (state.bagNames.length === 0) {
      container.innerHTML = '<p class="text-xs text-slate-500 px-2 py-2">Aucun sachet détecté.</p>';
    } else {
      container.innerHTML = state.bagNames.map(b => {
        const label = b === 'Hors sachets' ? 'Hors sachets' : `Sachet ${b}`;
        const checked = state.bagFilters.includes(b) ? 'checked' : '';
        return `
          <label class="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-space-800 cursor-pointer text-sm text-slate-200 transition">
            <input type="checkbox" value="${escapeHtml(b)}" class="bag-checkbox w-4 h-4 rounded border-space-700 bg-space-800 text-nasa-orange focus:ring-nasa-orange/50 accent-orange-500" ${checked} />
            <span class="truncate">${escapeHtml(label)}</span>
          </label>`;
      }).join('');

      container.querySelectorAll('.bag-checkbox').forEach(cb => {
        cb.addEventListener('change', (e) => {
          const val = e.target.value;
          if (e.target.checked) {
            if (!state.bagFilters.includes(val)) state.bagFilters.push(val);
          } else {
            state.bagFilters = state.bagFilters.filter(b => b !== val);
          }
          updateBagDropdownLabel();
          renderParts();
        });
      });
    }
    updateBagDropdownLabel();
  }
}

function updateBagDropdownLabel() {
  const label = document.getElementById('bagDropdownLabel');
  if (!label) return;
  if (state.bagFilters.length === 0) {
    label.textContent = 'Sachets : Tous';
  } else if (state.bagFilters.length === 1) {
    const b = state.bagFilters[0];
    label.textContent = b === 'Hors sachets' ? 'Hors sachets' : `Sachet ${b}`;
  } else {
    label.textContent = `Sachets (${state.bagFilters.length})`;
  }
}

function updateStats() {
  const total = state.parts.reduce((sum, p) => sum + p.qty_needed, 0);
  const owned = state.parts.reduce((sum, p) => sum + p.qty_owned, 0);
  const missing = Math.max(0, total - owned);
  const percent = total > 0 ? Math.round((owned / total) * 100) : 0;
  const completeRefs = state.parts.filter(p => p.qty_owned >= p.qty_needed).length;

  document.getElementById('statTotal').textContent = total.toLocaleString('fr-FR');
  document.getElementById('statOwned').textContent = owned.toLocaleString('fr-FR');
  document.getElementById('statMissing').textContent = missing.toLocaleString('fr-FR');
  document.getElementById('statPercent').textContent = `${percent}%`;
  document.getElementById('statRefs').textContent = `${state.parts.length} références uniques`;
  document.getElementById('statCompleteRefs').textContent = `${completeRefs} référence${completeRefs > 1 ? 's' : ''} complète${completeRefs > 1 ? 's' : ''}`;
  document.getElementById('progressBar').style.width = `${percent}%`;
}

function getFilteredParts() {
  const q = state.search.trim().toLowerCase();
  return state.parts.map((part, originalIndex) => ({ part, originalIndex })).filter(({ part }) => {
    if (q && !part.name.toLowerCase().includes(q) && !part.part_num.toLowerCase().includes(q) && !part.color.toLowerCase().includes(q)) return false;
    if (state.statusFilter === 'complete' && part.qty_owned < part.qty_needed) return false;
    if (state.statusFilter === 'missing' && part.qty_owned >= part.qty_needed) return false;
    if (state.colorFilter !== 'all' && part.color !== state.colorFilter) return false;
    if (state.bagFilters.length > 0 && !state.bagFilters.some(b => part.bags && part.bags[b] > 0)) return false;
    return true;
  });
}

function renderParts() {
  updateStats();
  const filtered = getFilteredParts();
  const container = document.getElementById('partsContainer');
  document.getElementById('resultsCount').textContent = `${filtered.length} affichée${filtered.length > 1 ? 's' : ''}`;

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="rounded-2xl bg-space-900/80 border border-space-700/80 p-12 text-center">
        <p class="text-slate-300 font-medium">Aucune pièce ne correspond à vos filtres.</p>
        <p class="text-xs text-slate-500 mt-1">Essayez de modifier votre recherche ou vos critères de filtrage.</p>
      </div>`;
    return;
  }

  if (state.view === 'grid') {
    container.innerHTML = `<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">` +
      filtered.map(({ part, originalIndex }) => {
        const isComplete = part.qty_owned >= part.qty_needed;
        const pct = Math.round((part.qty_owned / part.qty_needed) * 100);
        const hex = getColorHex(part.color);
        const resolvedImg = getPartImageUrl(part);
        const fallbackUrl = `https://cdn.rebrickable.com/media/parts/elements/${encodeURIComponent(part.part_num)}.jpg`;
        const preview = resolvedImg
          ? `<img src="${escapeHtml(resolvedImg)}" alt="${escapeHtml(part.name)}" loading="lazy" class="w-16 h-16 object-contain rounded-lg bg-white/10 p-1 shrink-0" onerror="if(!this.dataset.tried){this.dataset.tried='1';this.src='${fallbackUrl}';}else{this.style.display='none';this.nextElementSibling.style.display='flex';}" />
             <div class="hidden w-16 h-16 rounded-xl border border-white/10 items-center justify-center shadow-inner shrink-0" style="background-color: ${hex}22"><span class="w-7 h-7 rounded-md shadow-md border border-black/20" style="background-color: ${hex}"></span></div>`
          : `<div class="w-16 h-16 rounded-xl border border-white/10 flex items-center justify-center shadow-inner shrink-0" style="background-color: ${hex}22"><span class="w-7 h-7 rounded-md shadow-md border border-black/25" style="background-color: ${hex}"></span></div>`;

        return `
          <article class="rounded-2xl bg-space-900/90 border ${isComplete ? 'border-emerald-500/35' : 'border-space-700/80'} p-4 flex flex-col gap-3 shadow-lg hover:border-space-600 transition">
            <div class="flex items-start gap-3">
              ${preview}
              <div class="min-w-0 flex-1">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-[11px] font-mono px-1.5 py-0.5 rounded bg-space-800 text-slate-300 border border-space-700">#${escapeHtml(part.part_num)}</span>
                  <span class="text-[11px] font-semibold px-2 py-0.5 rounded-full ${isComplete ? 'bg-emerald-500/15 text-emerald-300' : 'bg-nasa-orange/15 text-nasa-amber'}">${isComplete ? 'Complète' : `Manque ${part.qty_needed - part.qty_owned}`}</span>
                </div>
                <h3 class="text-sm font-semibold text-white mt-1.5 line-clamp-2 leading-snug" title="${escapeHtml(part.name)}">${escapeHtml(part.name)}</h3>
                <div class="flex items-center gap-1.5 mt-1">
                  <span class="w-2.5 h-2.5 rounded-full border border-white/20" style="background-color: ${hex}"></span>
                  <span class="text-xs text-slate-400 truncate">${escapeHtml(part.color)}</span>
                </div>
              </div>
            </div>
            <div>
              <div class="flex items-center justify-between text-xs mb-1">
                <span class="text-slate-400">Quantité obtenue</span>
                <span class="font-semibold text-white">${part.qty_owned} / ${part.qty_needed}</span>
              </div>
              <div class="w-full h-1.5 bg-space-800 rounded-full overflow-hidden">
                <div class="h-full rounded-full transition-all duration-300 ${isComplete ? 'bg-emerald-400' : 'bg-nasa-orange'}" style="width: ${pct}%"></div>
              </div>
            </div>
            <div class="flex items-center justify-between gap-2 pt-1 mt-auto">
              <div class="inline-flex items-center rounded-xl bg-space-800 border border-space-700 p-0.5">
                <button onclick="updateQty(${originalIndex}, -1)" class="w-8 h-8 rounded-lg hover:bg-space-700 text-slate-300 hover:text-white font-bold transition" ${part.qty_owned <= 0 ? 'disabled style="opacity:0.35"' : ''}>−</button>
                <span class="w-8 text-center text-xs font-semibold text-white">${part.qty_owned}</span>
                <button onclick="updateQty(${originalIndex}, 1)" class="w-8 h-8 rounded-lg hover:bg-space-700 text-slate-300 hover:text-white font-bold transition" ${part.qty_owned >= part.qty_needed ? 'disabled style="opacity:0.35"' : ''}>+</button>
              </div>
              <div class="flex items-center gap-1.5">
                <button onclick="open3DViewer(${originalIndex})" class="px-2.5 py-2 rounded-xl text-xs font-medium bg-space-800 hover:bg-nasa-blue/40 text-sky-300 border border-space-700 hover:border-sky-500/40 transition" title="Voir en 3D">3D</button>
                <button onclick="toggleComplete(${originalIndex})" class="px-3 py-2 rounded-xl text-xs font-medium transition ${isComplete ? 'bg-space-800 hover:bg-space-700 text-slate-300 border border-space-700' : 'bg-emerald-600/20 hover:bg-emerald-600/35 text-emerald-300 border border-emerald-500/30'}">${isComplete ? 'Invalider' : 'Tout ✓'}</button>
              </div>
            </div>
          </article>`;
      }).join('') + `</div>`;
  } else {
    container.innerHTML = `
      <div class="rounded-2xl bg-space-900/90 border border-space-700/80 overflow-hidden shadow-lg">
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="border-b border-space-700/80 bg-space-800/60 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                <th class="px-4 py-3">Pièce</th>
                <th class="px-4 py-3">Couleur</th>
                <th class="px-4 py-3 text-center">Statut</th>
                <th class="px-4 py-3 text-center">Quantité</th>
                <th class="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-space-800/80 text-sm">
              ${filtered.map(({ part, originalIndex }) => {
                const isComplete = part.qty_owned >= part.qty_needed;
                const hex = getColorHex(part.color);
                const resolvedImg = getPartImageUrl(part);
                const listThumb = resolvedImg
                  ? `<img src="${escapeHtml(resolvedImg)}" alt="${escapeHtml(part.name)}" loading="lazy" class="w-9 h-9 object-contain rounded-md bg-white/10 p-0.5 shrink-0" onerror="this.style.display='none';" />`
                  : '';
                return `
                  <tr class="hover:bg-space-800/40 transition">
                    <td class="px-4 py-3">
                      <div class="flex items-center gap-2.5">
                        ${listThumb}
                        <span class="text-xs font-mono px-1.5 py-0.5 rounded bg-space-800 text-slate-300 border border-space-700">#${escapeHtml(part.part_num)}</span>
                        <span class="font-medium text-white">${escapeHtml(part.name)}</span>
                      </div>
                    </td>
                    <td class="px-4 py-3">
                      <div class="flex items-center gap-2">
                        <span class="w-3 h-3 rounded-full border border-white/20 shrink-0" style="background-color: ${hex}"></span>
                        <span class="text-slate-300 text-xs">${escapeHtml(part.color)}</span>
                      </div>
                    </td>
                    <td class="px-4 py-3 text-center">
                      <span class="text-xs font-semibold px-2.5 py-0.5 rounded-full ${isComplete ? 'bg-emerald-500/15 text-emerald-300' : 'bg-nasa-orange/15 text-nasa-amber'}">
                        ${isComplete ? 'Complète' : `Manque ${part.qty_needed - part.qty_owned}`}
                      </span>
                    </td>
                    <td class="px-4 py-3 text-center font-semibold text-white whitespace-nowrap">${part.qty_owned} / ${part.qty_needed}</td>
                    <td class="px-4 py-3 text-right whitespace-nowrap">
                      <div class="inline-flex items-center gap-2">
                        <div class="inline-flex items-center rounded-lg bg-space-800 border border-space-700 p-0.5">
                          <button onclick="updateQty(${originalIndex}, -1)" class="w-7 h-7 rounded hover:bg-space-700 text-slate-300 font-bold" ${part.qty_owned <= 0 ? 'disabled style="opacity:0.35"' : ''}>−</button>
                          <button onclick="updateQty(${originalIndex}, 1)" class="w-7 h-7 rounded hover:bg-space-700 text-slate-300 font-bold" ${part.qty_owned >= part.qty_needed ? 'disabled style="opacity:0.35"' : ''}>+</button>
                        </div>
                        <button onclick="open3DViewer(${originalIndex})" class="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-space-800 hover:bg-nasa-blue/40 text-sky-300 border border-space-700 transition" title="Voir en 3D">3D</button>
                        <button onclick="toggleComplete(${originalIndex})" class="px-2.5 py-1.5 rounded-lg text-xs font-medium ${isComplete ? 'bg-space-800 text-slate-300 border border-space-700' : 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/30'}">${isComplete ? 'Reset' : '✓'}</button>
                      </div>
                    </td>
                  </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>`;
  }
}

window.updateQty = function(index, delta) {
  const p = state.parts[index];
  if (!p) return;
  p.qty_owned = Math.max(0, Math.min(p.qty_needed, p.qty_owned + delta));
  saveState();
  renderParts();
};

window.toggleComplete = function(index) {
  const p = state.parts[index];
  if (!p) return;
  p.qty_owned = p.qty_owned >= p.qty_needed ? 0 : p.qty_needed;
  saveState();
  renderParts();
};

function parseCSV(text) {
  const cleanText = text.replace(/^\uFEFF/, '');
  const lines = cleanText.split(/\r?\n/).filter(l => l.trim().length > 0);
  if (lines.length < 2) throw new Error('Le fichier CSV semble vide ou ne contient pas de données.');

  const headerLine = lines[0];
  const separator = (headerLine.match(/;/g) || []).length > (headerLine.match(/,/g) || []).length ? ';' : ',';

  const splitLine = (line) => {
    const result = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === separator && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  };

  const rawHeaders = splitLine(headerLine).map(h => h.replace(/^"|"$/g, '').trim());
  const headers = rawHeaders.map(h => h.toLowerCase());
  const reservedCols = new Set(['set_num', 'color_id', 'color', 'couleur', 'color_name', 'part_num', 'part_id', 'num', 'ref', 'name', 'nom', 'description', 'qty_needed', 'quantity', 'qty', 'quantite', 'qty_owned', 'owned', 'obtenue', 'img_url', 'image_url', 'image']);
  const detectedBags = rawHeaders.filter(h => !reservedCols.has(h.toLowerCase()));

  const parts = lines.slice(1).map((line, idx) => {
    const values = splitLine(line).map(v => v.replace(/^"|"$/g, '').trim());
    const obj = {};
    headers.forEach((h, i) => { obj[h] = values[i] ?? ''; });

    const bags = {};
    detectedBags.forEach(bName => {
      const bIdx = rawHeaders.indexOf(bName);
      const count = parseInt(values[bIdx], 10) || 0;
      if (count > 0) bags[bName] = count;
    });
    obj.bags = bags;
    return normalizePart(obj, idx);
  });

  return { parts, bagNames: detectedBags };
}

function exportCSV() {
  const headers = ['part_num', 'name', 'color', 'qty_needed', 'qty_owned', 'img_url'];
  const rows = state.parts.map(p => headers.map(h => `"${String(p[h] ?? '').replace(/"/g, '""')}"`).join(','));
  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `lego_10341_artemis_inventaire_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showToast('Inventaire exporté en CSV !', 'success');
}

function openModal(id) {
  const el = document.getElementById(id);
  el.classList.remove('hidden');
  el.classList.add('flex');
}

function closeModal(id) {
  const el = document.getElementById(id);
  el.classList.add('hidden');
  el.classList.remove('flex');
}

function initEvents() {
  const btnGrid = document.getElementById('btnViewGrid');
  const btnList = document.getElementById('btnViewList');

  document.getElementById('searchInput').addEventListener('input', (e) => {
    state.search = e.target.value;
    renderParts();
  });
  document.getElementById('filterStatus').addEventListener('change', (e) => {
    state.statusFilter = e.target.value;
    renderParts();
  });
  document.getElementById('filterColor').addEventListener('change', (e) => {
    state.colorFilter = e.target.value;
    renderParts();
  });

  const bagBtn = document.getElementById('bagDropdownBtn');
  const bagMenu = document.getElementById('bagDropdownMenu');
  const bagWrapper = document.getElementById('bagDropdownWrapper');
  if (bagBtn && bagMenu) {
    bagBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      bagMenu.classList.toggle('hidden');
    });
    document.addEventListener('click', (e) => {
      if (bagWrapper && !bagWrapper.contains(e.target)) bagMenu.classList.add('hidden');
    });
  }

  const btnClearBags = document.getElementById('btnClearBags');
  if (btnClearBags) {
    btnClearBags.addEventListener('click', () => {
      state.bagFilters = [];
      document.querySelectorAll('.bag-checkbox').forEach(cb => cb.checked = false);
      updateBagDropdownLabel();
      renderParts();
    });
  }

  btnGrid.addEventListener('click', () => {
    state.view = 'grid';
    btnGrid.className = 'px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 bg-nasa-blue text-white transition';
    btnList.className = 'px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 text-slate-400 hover:text-white transition';
    renderParts();
  });

  btnList.addEventListener('click', () => {
    state.view = 'list';
    btnList.className = 'px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 bg-nasa-blue text-white transition';
    btnGrid.className = 'px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 text-slate-400 hover:text-white transition';
    renderParts();
  });

  document.getElementById('btnOpenApi').addEventListener('click', () => {
    document.getElementById('apiErrorBox').classList.add('hidden');
    openModal('modalApi');
  });
  document.getElementById('btnOpenCsv').addEventListener('click', () => openModal('modalCsv'));
  document.getElementById('btnExportCsv').addEventListener('click', exportCSV);
  document.getElementById('btnResetDemo').addEventListener('click', () => {
    state.parts = JSON.parse(JSON.stringify(DEMO_PARTS));
    state.bagNames = ['1', '2', '3', '5'];
    saveState();
    populateColorFilter();
    renderParts();
    showToast('Données de démonstration réinitialisées.', 'info');
  });

  document.querySelectorAll('[data-close]').forEach(btn => {
    btn.addEventListener('click', () => closeModal(btn.getAttribute('data-close')));
  });

  document.getElementById('btnFetchApi').addEventListener('click', async () => {
    const url = document.getElementById('apiUrl').value.trim();
    const apiKey = document.getElementById('apiKey').value.trim();
    const errorBox = document.getElementById('apiErrorBox');
    const btn = document.getElementById('btnFetchApi');
    errorBox.classList.add('hidden');

    if (!url) {
      errorBox.textContent = "Veuillez renseigner une URL d'endpoint valide.";
      errorBox.classList.remove('hidden');
      return;
    }

    const originalText = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = 'Chargement...';

    try {
      const headers = { 'Accept': 'application/json' };
      if (apiKey) headers['Authorization'] = apiKey.startsWith('Bearer ') ? apiKey : `Bearer ${apiKey}`;

      const res = await fetch(url, { headers });
      if (!res.ok) throw new Error(`Réponse HTTP ${res.status} (${res.statusText})`);

      const data = await res.json();
      const list = Array.isArray(data) ? data : (data.parts || data.results || data.items || []);
      if (!Array.isArray(list) || list.length === 0) {
        throw new Error("L'API n'a renvoyé aucune pièce exploitable.");
      }

      state.parts = list.map((item, i) => normalizePart(item, i));
      saveState();
      populateColorFilter();
      renderParts();
      closeModal('modalApi');
      showToast(`${state.parts.length} références chargées depuis LocaBriques !`, 'success');
    } catch (err) {
      errorBox.innerHTML = `<strong>Impossible de joindre l'API LocaBriques</strong><br/>${escapeHtml(err.message)}.<br/><br/>Si le navigateur bloque la requête (erreur <strong>CORS</strong>, clé invalide ou réseau), utilisez le bouton <strong>« Importer CSV »</strong> pour charger votre fichier directement.`;
      errorBox.classList.remove('hidden');
    } finally {
      btn.disabled = false;
      btn.innerHTML = originalText;
    }
  });

  const dropZone = document.getElementById('dropZone');
  const fileInput = document.getElementById('csvFileInput');

  const handleFile = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const { parts: parsed, bagNames } = parseCSV(e.target.result);
        state.parts = parsed;
        state.bagNames = bagNames;
        state.search = '';
        state.statusFilter = 'all';
        state.colorFilter = 'all';
        state.bagFilters = [];
        document.getElementById('searchInput').value = '';
        document.getElementById('filterStatus').value = 'all';
        saveState();
        populateColorFilter();
        renderParts();
        closeModal('modalCsv');
        showToast(`${parsed.length} références importées depuis ${file.name} !`, 'success');
      } catch (err) {
        showToast(`Erreur CSV : ${err.message}`, 'error');
      }
    };
    reader.readAsText(file, 'UTF-8');
  };

  dropZone.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', (e) => handleFile(e.target.files[0]));
  dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('border-nasa-orange', 'bg-nasa-orange/10');
  });
  dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('border-nasa-orange', 'bg-nasa-orange/10');
  });
  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('border-nasa-orange', 'bg-nasa-orange/10');
    handleFile(e.dataTransfer.files[0]);
  });
}

loadState();
populateColorFilter();
initEvents();
renderParts();