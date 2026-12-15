/* AMP: AccountMoneyPlanner — preserving original accounting, tags, rules, reports, and Google Drive sync. */
const DB_KEY = 'amp-data-v29', DRIVE_KEY = 'amp-drive-v29', IDB_NAME = 'amp-storage-v29', IDB_STORE = 'records';

const DEFAULT_CATEGORY_MAP = {
  'Personal Food Item Shopping': 'Groceries & Food Items',
  'Personal DMart Shopping': 'Groceries & Food Items',
  'Personal More Shopping': 'Groceries & Food Items',
  'Personal BreakFast': 'Dining & Outside Food',
  'Personal Lunch': 'Dining & Outside Food',
  'Personal Dinner': 'Dining & Outside Food',
  'Personal Snacks': 'Dining & Outside Food',
  'Office BreakFast': 'Dining & Outside Food',
  'Office Lunch': 'Dining & Outside Food',
  'Office Dinner': 'Dining & Outside Food',
  'Office Snacks': 'Dining & Outside Food',
  'Bike Petrol': 'Bike Expenses',
  'Bike Maintenance': 'Bike Expenses',
  'Bike Servicing': 'Bike Expenses',
  'Car Petrol': 'Car Expenses',
  'Car Maintenance': 'Car Expenses',
  'Car Servicing': 'Car Expenses',
  'Car Loan Installment': 'Car Expenses',
  'Personal Transport': 'Travel & Transport',
  'Personal Holiday Trip': 'Travel & Transport',
  'Home Maintenance': 'Home & Utilities',
  'Home Appliances': 'Home & Utilities',
  'Home Loan Installments': 'Home & Utilities',
  'Internet Bill': 'Home & Utilities',
  'Mobile Topup': 'Home & Utilities',
  'New Home Booking': 'Home & Utilities',
  'Personal Medical': 'Health & Medical',
  'Personal Health': 'Health & Medical',
  'Personal Education': 'Education',
  'Personal Shopping': 'Shopping & Lifestyle',
  'Personal Entertainment': 'Shopping & Lifestyle',
  'Personal Other': 'Personal & Miscellaneous',
  'Office Other': 'Personal & Miscellaneous',
  'Pocket Money': 'Personal & Miscellaneous',
  'Pashya': 'Personal & Miscellaneous',
  'Personal Saving': 'Savings & Investments',
  'Emergency Fund': 'Savings & Investments',
  'Funds': 'Savings & Investments',
  'NPS Saving': 'Savings & Investments',
  'Saving Scheme': 'Savings & Investments',
  'LIC Policy': 'Insurance & Policies',
  'Term Insurence': 'Insurance & Policies',
  'EXPLEO Salary': 'Salary & Income',
  'INFOSYS Salary': 'Salary & Income',
  'TCS Salary': 'Salary & Income',
  'UK Income': 'Salary & Income',
  'Saving Interest': 'Salary & Income',
  'FD Interest': 'Salary & Income',
  'Reimbursement': 'Salary & Income',
  'Sodexho Uploaded': 'Salary & Income',
  'Refund': 'Refunds & Cashbacks',
  'Family Help': 'Help & IOUs',
  'Friend Help': 'Help & IOUs',
  'Other Help': 'Help & IOUs',
  'Lent money': 'Help & IOUs',
  'Loan From Prashant': 'Help & IOUs',
  'Balance settlement': 'Help & IOUs',
  'IOU settlement': 'Help & IOUs',
  'Credit Card Bill': 'Transfers & Card Bills',
  'Cash From Bank': 'Transfers & Card Bills',
  'Cash From Backup': 'Transfers & Card Bills',
  'Cash From Dad': 'Transfers & Card Bills',
  'Cash From DiwaliGift': 'Transfers & Card Bills',
  'Cash From PiggyBank': 'Transfers & Card Bills',
  'Cash From Prashant': 'Transfers & Card Bills',
  'Cash From Rupesh': 'Transfers & Card Bills',
  'Cash From SQS-India': 'Transfers & Card Bills',
  'Cash From Sachin': 'Transfers & Card Bills',
  'Cash From Sodexho': 'Transfers & Card Bills',
  'Cash From Yogeshdada': 'Transfers & Card Bills',
  'Cash from Arati': 'Transfers & Card Bills',
  'Annual Charge': 'Bank & Card Charges',
  'Balance Adjustment': 'Bank & Card Charges',
  'BaseAmount': 'Savings & Investments',
  'FDBase_Amount': 'Savings & Investments',
  'Note Conversion': 'Transfers & Card Bills',
  'Recurring': 'Savings & Investments'
};

let db = { accounts: [], transactions: [], ious: [], tags: [], rules: [], categories: [], tagCategoryMap: {}, reminders: [], settings: {} },
    dashTxPage = 0,
    dashTxPageSize = 100,
    allTxPage = 0,
    txPageSize = 100,
    tagPage = 0,
    tagPageSize = 50,
    rulePage = 0,
    rulePageSize = 50,
    driveConfig = loadJson(DRIVE_KEY, {}),
    driveAccessToken = '',
    driveTokenExpiry = 0,
    drivePassphrase = '',
    driveTokenClient = null,
    mode = 'expense',
    txEntryTab = 'multi',
    repTrendMode = 'expense',
    repDonutMode = 'expense',
    repTableMode = 'expense',
    editingTxId = null,
    maskAccountValues = true,
    searchText = '',
    filterType = '',
    accountFilter = '',
    categoryFilter = '',
    tagFilter = '',
    storageReady = false,
    idbPromise = null;

const $ = s => document.querySelector(s),
      id = () => crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function fmtDate(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || '';
  const [y, m, d] = iso.split('-');
  return `${d}-${m}-${y}`;
}
function loadJson(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }

function openLocalDb() {
  if (idbPromise) return idbPromise;
  idbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(Error('This browser does not support IndexedDB storage.'));
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(IDB_STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || Error('Could not open browser storage.'));
  });
  return idbPromise;
}
async function readLocalDb() {
  const d = await openLocalDb();
  return new Promise((resolve, reject) => {
    const req = d.transaction(IDB_STORE, 'readonly').objectStore(IDB_STORE).get('daybook');
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error || Error('Could not read browser storage.'));
  });
}
async function writeLocalDb(value) {
  const d = await openLocalDb();
  return new Promise((resolve, reject) => {
    const tx = d.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(value, 'daybook');
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || Error('Could not save to browser storage.'));
    tx.onabort = () => reject(tx.error || Error('Browser storage write was interrupted.'));
  });
}

function isNoAccount(a) { return Boolean(a?.isNoAccount || /^no\s*account$/i.test(String(a?.name || '').trim())); }
function isIciciCreditCard(a) { return /^icici\s+credit\s+card$/i.test(String(a?.name || '').trim()); }
function isActiveDisplayAccount(a) {
  if (!a) return false;
  if (isNoAccount(a) || isIciciCreditCard(a)) return false;
  return a.active !== false && a.showInMenu !== false;
}

function inferCategoryForTag(tagStr) {
  const map = { ...DEFAULT_CATEGORY_MAP, ...(db.tagCategoryMap || {}) };
  for (const tg of String(tagStr || '').split(',').map(x => x.trim()).filter(Boolean)) {
    if (map[tg]) return map[tg];
    const low = tg.toLowerCase();
    if (['dmart', 'more', 'food item', 'grocery', 'vegitable', 'milk'].some(k => low.includes(k))) return 'Groceries & Food Items';
    if (['breakfast', 'lunch', 'dinner', 'snacks'].some(k => low.includes(k))) return 'Dining & Outside Food';
    if (low.includes('bike')) return 'Bike Expenses';
    if (low.includes('car')) return 'Car Expenses';
    if (['medical', 'health', 'hospital'].some(k => low.includes(k))) return 'Health & Medical';
    if (low.includes('education') || low.includes('tution')) return 'Education';
    if (['help', 'iou', 'settlement', 'loan', 'lent'].some(k => low.includes(k))) return 'Help & IOUs';
  }
  return '';
}

function cleanupZeroTags() {
  db.tags ??= [];
  const used = new Set();
  for (const t of db.transactions || []) {
    for (const part of String(t.tags || t.category || '').split(',').map(x => x.trim()).filter(Boolean)) {
      used.add(part.toLowerCase());
    }
  }
  db.tags = db.tags.filter(tg => used.has(String(tg).trim().toLowerCase()) || /^balance\s*settlement$/i.test(String(tg).trim()));
}


function consolidateTransferRecords() {
  if (!Array.isArray(db.transactions)) return;
  const byPair = new Map();
  const nonTr = [];
  for (const t of db.transactions) {
    if (t && t.type === 'transfer') {
      const k = `${String(t.id || '')}|${String(t.date || '')}|${Math.abs(Number(t.amount || 0)).toFixed(2)}|${String(t.description || '').trim()}`;
      if (!byPair.has(k)) byPair.set(k, []);
      byPair.get(k).push(t);
    } else if (t) {
      nonTr.push(t);
    }
  }
  const mergedTr = [];
  for (const [, legs] of byPair.entries()) {
    const outLeg = legs.find(x => x.direction === 'out' || Number(x.sourceAmount) < 0);
    const inLeg = legs.find(x => x.direction === 'in' || Number(x.sourceAmount) > 0);
    if (outLeg && inLeg) {
      const single = { ...outLeg, account: outLeg.account, to: inLeg.account, amount: Math.abs(Number(outLeg.amount || inLeg.amount || 0)), source: 'AMP-Transfer' };
      delete single.sourceAmount;
      delete single.direction;
      mergedTr.push(single);
    } else {
      for (const leg of legs) {
        const amtVal = Math.abs(Number(leg.amount || 0));
        const isIn = leg.direction === 'in' || (leg.sourceAmount != null && Number(leg.sourceAmount) > 0);
        let fromAcc = isIn ? (leg.to || 'acc-no-account') : leg.account;
        let toAcc = isIn ? leg.account : (leg.to || 'acc-no-account');
        if (String(leg.id || '') === 'ce6e08b4-bd88-42b8-b3e4-583334f3ceb4' || (/credit\s*card\s*bill/i.test(String(leg.description || '')) && String(leg.date || '').startsWith('2026-11'))) {
          fromAcc = 'acc-icici';
          toAcc = 'acc-sbi-cc';
        }
        const single = {
          ...leg,
          account: fromAcc,
          to: toAcc,
          amount: amtVal,
          source: 'AMP-Transfer'
        };
        delete single.sourceAmount;
        delete single.direction;
        mergedTr.push(single);
      }
    }
  }
  db.transactions = [...nonTr, ...mergedTr].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || Number(b.createdAt || 0) - Number(a.createdAt || 0));
}

function normalizeDb(d) {
  d.accounts ??= [];
  d.transactions ??= [];
  d.ious ??= [];
  d.tags ??= [];
  d.rules ??= [];
  d.settings ??= {};
  d.reminders ??= [];
  d.tagCategoryMap = { ...DEFAULT_CATEGORY_MAP, ...(d.tagCategoryMap || {}) };
  d.categories = Array.isArray(d.categories) && d.categories.length
    ? [...new Set(d.categories)]
    : [...new Set(Object.values(d.tagCategoryMap))].sort();

  d.accounts.forEach(a => {
    if (isNoAccount(a)) {
      a.name = 'No Account'; a.isNoAccount = true; a.active = false; a.showInMenu = false; a.opening = 0;
    } else if (isIciciCreditCard(a)) {
      a.active = false; a.showInMenu = false;
    } else if (a.showInMenu == null) {
      a.showInMenu = true;
    }
  });

  const known = new Set(d.tags.map(x => String(x).trim().toLowerCase()));
  for (const t of d.transactions) {
    if (!t.to && t.toAccount) t.to = t.toAccount;
    if (!String(t.status || '').trim()) t.status = d.settings?.defaultStatus || 'Cleared';
    const tg = String(t.tags || t.category || '').trim();
    if (t.tagCategory === undefined) {
      t.tagCategory = tg ? (d.tagCategoryMap[tg] || inferCategoryForTag(tg)) : '';
    }
    for (const tag of tg.split(',').map(x => x.trim()).filter(Boolean)) {
      if (!known.has(tag.toLowerCase())) { d.tags.push(tag); known.add(tag.toLowerCase()); }
    }
  }
  return d;
}

function extractRulesFromTransactions() {
  db.rules ??= [];
  const accIdToName = new Map((db.accounts || []).map(a => [a.id, String(a.name || '').trim()]));
  const accNameToId = new Map((db.accounts || []).map(a => [String(a.name || '').trim().toLowerCase(), a.id]));
  const tagGroups = new Map();

  const aliasMap = {
    'Personal Saving': ['Personal Saving', 'PPF', 'NPS', 'Saving'],
    'NPS Saving': ['NPS Saving', 'NPS', 'PPF'],
    'Saving Scheme': ['Saving Scheme', 'PPF', 'NPS', 'Saving'],
    'Funds': ['Funds', 'PPF', 'NPS', 'Mutual Fund'],
    'Emergency Fund': ['Emergency Fund', 'Emergency', 'PPF', 'NPS']
  };

  for (const t of db.transactions || []) {
    if (!t || t.type === 'settlement' || isIouOrSettlementTx(t)) continue;
    const rawTags = String(t.tags || t.category || '').split(',').map(s => s.trim()).filter(Boolean);
    if (!rawTags.length) continue;
    const tagName = rawTags[0];
    const accName = accIdToName.get(t.account) || String(t.sourceAccount || '').trim();
    const txType = ['expense', 'income', 'transfer'].includes(String(t.type || '').toLowerCase()) ? String(t.type).toLowerCase() : 'expense';

    let grp = tagGroups.get(tagName.toLowerCase());
    if (!grp) {
      grp = {
        name: tagName,
        type: txType,
        accountName: accName,
        category: tagName,
        tags: tagName,
        tagCategory: String(t.tagCategory || '').trim() || inferCategoryForTag(tagName),
        count: 0,
        tokens: new Set([tagName])
      };
      if (aliasMap[tagName]) aliasMap[tagName].forEach(al => grp.tokens.add(al));
      tagGroups.set(tagName.toLowerCase(), grp);
    }
    grp.count += 1;
    if (!grp.accountName && accName) grp.accountName = accName;

    const desc = String(t.description || '').trim();
    for (const seg of desc.replace(/[\/\-]/g, '|').split('|')) {
      const tok = seg.trim();
      if (tok.length >= 3 && tok.length <= 24 && !tok.startsWith('XX') &&
          !['UPI', 'BIL', 'MMT', 'NEFT', 'RTGS', 'ACH', 'CMS', 'CAM', 'NFS', 'IMPS', 'INFT', 'PERSONAL', 'OFFICE', 'EXPENSE', 'INCOME', 'TRANSFER', 'REFUND'].includes(tok.toUpperCase())) {
        grp.tokens.add(tok);
      }
    }
  }

  const existingNames = new Set(db.rules.map(r => String(r.name || r.category || r.tags || '').trim().toLowerCase()));

  const sortedGroups = [...tagGroups.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  for (const g of sortedGroups) {
    if (existingNames.has(g.name.toLowerCase())) continue;
    const chosenTokens = [];
    for (const tk of g.tokens) {
      if (chosenTokens.length >= 6) break;
      if (!chosenTokens.some(x => x.toLowerCase() === tk.toLowerCase())) chosenTokens.push(tk);
    }
    const accId = g.accountName ? (accNameToId.get(g.accountName.toLowerCase()) || null) : null;
    db.rules.push({
      id: id(),
      name: g.name,
      matchText: chosenTokens.join(', '),
      type: g.type,
      amount: null,
      account: accId,
      to: null,
      category: g.category,
      tags: g.tags,
      tagCategory: g.tagCategory,
      description: '',
      memo: '',
      status: db.settings?.defaultStatus || 'Cleared',
      source: 'Extracted'
    });
    existingNames.add(g.name.toLowerCase());
  }
}

function canonicalIouKey(t) {
  const iouRaw = String(t?.iou || '').trim();
  const desc = String(t?.description || '').trim();
  const origType = String(t?.originalType || '').trim().toLowerCase();
  const txType = String(t?.type || '').trim().toLowerCase();

  // Consolidate Loan From Prashant (₹1,00,000 borrowed + 4 repayments: ₹66,000 + ₹14,000 + ₹10,000 + ₹10,000)
  if (iouRaw === 'Loan From Prashant' || /^prashant\s*-\s*loan/i.test(iouRaw) || (
    (origType === 'settlement' || txType === 'settlement') && desc.toLowerCase().includes('prashant i/xx4138@yescred')
  )) {
    return 'Loan From Prashant';
  }

  // Consolidate Nov 2026 Arati ₹5,000 lent + ₹5,000 settlement (whether iou field is blank or 'Arati')
  if ((desc.toLowerCase().includes('lent to arati') || desc.toLowerCase().includes('repayment from arati') || /^balance\s*settlement\s*-\s*arati$/i.test(desc)) && String(t?.date || '').startsWith('2026-11')) {
    return 'Arati (Nov 2026)';
  }

  let base = iouRaw.includes(':') ? iouRaw.split(':')[0].trim() : iouRaw;
  base = base.replace(/^Yogesgdada/i, 'Yogeshdada');
  return base || desc.slice(0, 32).trim();
}

function rebuildIousFromTransactions() {
  db.ious ??= [];
  const byKey = new Map();
  const indexed = (db.transactions || []).map((t, i) => ({ t, i }));
  indexed.sort((a, b) => String(a.t.date || '').localeCompare(String(b.t.date || '')) || (b.i - a.i));

  for (const { t } of indexed) {
    const rawIou = String(t.iou || '').trim();
    const origType = String(t.originalType || '').trim().toLowerCase();
    const txType = String(t.type || '').trim().toLowerCase();
    const isSettle = txType === 'settlement' || origType === 'settlement' || t.iouRole === 'repayment';
    const isPrincipal = ['paid for friend', 'loan', 'borrowed loan', 'shared bill'].includes(origType);

    if (!rawIou && !isSettle && !isPrincipal) {
      delete t.iouId;
      delete t.iouRole;
      delete t.linkedIou;
      delete t.iouBalanceAfter;
      continue;
    }

    const personKey = canonicalIouKey(t);
    const mapKey = personKey.toLowerCase();
    let entry = byKey.get(mapKey);
    if (!entry) {
      const srcAmt = Number(t.sourceAmount ?? t.amount);
      const isBorrowed = origType === 'borrowed loan' || (!isSettle && srcAmt > 0);
      const tagS = String(t.tags || t.category || '').trim();
      const helpType = (tagS && tagS.toLowerCase() !== 'balance settlement') ? tagS : 'Family Help';
      entry = {
        id: 'iou-' + mapKey.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
        person: personKey,
        direction: isBorrowed ? 'borrowed' : 'lent',
        helpType,
        description: t.description || personKey,
        amount: 0,
        remaining: 0,
        settledAmount: 0,
        account: t.account || null,
        date: t.date || today(),
        _txs: []
      };
      byKey.set(mapKey, entry);
    }

    const amt = Math.abs(Number(t.amount || 0));
    t.iouId = entry.id;
    t.linkedIou = true;
    if (!isSettle) {
      t.iouRole = 'principal';
      entry.amount = Number((entry.amount + amt).toFixed(2));
      if (t.description) entry.description = t.description;
      if (t.account) entry.account = t.account;
      const tagS = String(t.tags || t.category || '').trim();
      if (tagS && tagS.toLowerCase() !== 'balance settlement') entry.helpType = tagS;
    } else {
      t.iouRole = 'repayment';
      entry.settledAmount = Number((entry.settledAmount + amt).toFixed(2));
    }
    entry._txs.push(t);
  }

  const rebuilt = [...byKey.values()].map(x => {
    x.remaining = Math.max(0, Number((x.amount - x.settledAmount).toFixed(2)));
    let running = 0;
    for (const tx of x._txs) {
      const a = Math.abs(Number(tx.amount || 0));
      if (tx.iouRole === 'principal') running = Number((running + a).toFixed(2));
      else {
        running = Math.max(0, Number((running - a).toFixed(2)));
        tx.iouBalanceAfter = running;
      }
    }
    delete x._txs;
    return x;
  });
  if (rebuilt.length) db.ious = rebuilt;
}

function linkImportedIous() {
  rebuildIousFromTransactions();
  return false;
}

async function loadPersistentDb() {
  try {
    const saved = await readLocalDb();
    if (saved) db = normalizeDb(saved);
    else {
      const legacy = normalizeDb(loadJson(DB_KEY, { accounts: [], transactions: [], ious: [] }));
      db = legacy;
      if (legacy.accounts.length || legacy.transactions.length || legacy.ious.length) await writeLocalDb(legacy);
    }
    consolidateTransferRecords();
    const linked = linkImportedIous();
    cleanupZeroTags();
    maskAccountValues = db.settings?.maskBalancesDefault !== false;
    storageReady = true;
    if (linked) await writeLocalDb(db);
    render();
  } catch (e) {
    storageReady = false; render(); toast('Browser storage error: ' + e.message);
  }
}

function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function money(n, c = 'INR') {
  try { return new Intl.NumberFormat('en-IN', { style: 'currency', currency: c, maximumFractionDigits: 2 }).format(Number(n) || 0); }
  catch { return `₹${Number(n || 0).toFixed(2)}`; }
}
function maskedAccountMoney(n, c = 'INR') { return maskAccountValues ? '••••••' : money(n, c); }
function eyeSvg(hidden) {
  return hidden
    ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>'
    : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
}
function refreshEyeButtons() {
  document.querySelectorAll('.js-eye-toggle').forEach(btn => {
    btn.innerHTML = eyeSvg(maskAccountValues);
    btn.title = maskAccountValues ? 'Show account balances' : 'Hide account balances';
  });
}

function account(i) { return db.accounts.find(a => a.id === i); }
function accountName(i) { return account(i)?.name || 'Unassigned'; }
function displayAccountName(i, fallback = '') {
  const a = account(i), name = a?.name || fallback;
  return isIciciCreditCard(a) ? 'Hidden account' : name || 'Unassigned';
}

/* Original accounting engine preserved; No Account holds 0 balance as a transfer helper */
function txAccountDelta(t, accId) {
  if (!t || !accId) return 0;
  const amt = Number(t.amount) || 0;
  if (t.type === 'transfer') {
    let d = 0;
    if (t.account === accId) d -= amt;
    if (t.to === accId) d += amt;
    return d;
  }
  if (t.account !== accId) return 0;
  if ((t.source === 'Buxfer' || t.source === 'Reconciliation') && Number.isFinite(Number(t.sourceAmount))) {
    return Number(t.sourceAmount);
  }
  if (t.iouRole === 'repayment' || t.type === 'settlement') return +amt;
  if (t.type === 'income' || t.type === 'refund') return +amt;
  if (t.type === 'expense') return -amt;
  return 0;
}
function accountImpact(a) {
  if (!a || isNoAccount(a)) return 0;
  return db.transactions.reduce((s, t) => s + txAccountDelta(t, a.id), 0);
}
function balance(a) {
  if (!a || isNoAccount(a)) return 0;
  return Number(a.opening || 0) + accountImpact(a);
}

function isIouOrSettlementTx(t) {
  if (!t) return false;
  if (t.type === 'settlement' || t.iouId || t.iouRole || t.linkedIou) return true;
  const orig = String(t.originalType || '').toLowerCase();
  if (['settlement', 'paid for friend', 'loan', 'borrowed loan', 'shared bill'].includes(orig)) return true;
  const tagStr = String(t.tags || t.category || '').toLowerCase();
  if (tagStr.includes('balance settlement') || tagStr.includes('iou settlement')) return true;
  return false;
}

let commitQueue = Promise.resolve();

function save() {
  cleanupZeroTags();
  render();
  if (!storageReady) {
    toast('Still preparing browser storage; please try again in a moment.');
    return Promise.resolve(false);
  }
  const snapshot = JSON.parse(JSON.stringify(db));
  commitQueue = commitQueue
    .then(() => writeLocalDb(snapshot))
    .then(() => {
      try { localStorage.setItem(DB_KEY + ':lastCommitAt', String(Date.now())); } catch {}
      queueDriveSave();
      return true;
    })
    .catch(e => {
      toast('Could not save locally: ' + e.message);
      return false;
    });
  return commitQueue;
}

function toast(s) {
  let e = $('#toast');
  e.textContent = s;
  e.classList.add('on');
  setTimeout(() => e.classList.remove('on'), 2600);
}
function show(title, html, wide = false, compact = false) {
  $('#title').textContent = title;
  $('#body').innerHTML = html;
  $('#modalDialog')?.classList.toggle('wide', wide);
  $('#modalDialog')?.classList.toggle('compact', compact);
  $('#modal').classList.add('open');
}
function appConfirm(title, message, confirmLabel = 'Confirm', danger = false) {
  return new Promise(resolve => {
    let settled = false;
    const finish = val => { if (settled) return; settled = true; hide(); resolve(val); };
    show(title, `<p class="note" style="margin-bottom:14px">${esc(message)}</p>
      <div class="actions">
        <button type="button" class="btn alt" id="appConfirmCancel">Cancel</button>
        <button type="button" class="btn ${danger ? 'danger' : ''}" id="appConfirmOk">${esc(confirmLabel)}</button>
      </div>`, false, true);
    $('#appConfirmCancel').onclick = () => finish(false);
    $('#appConfirmOk').onclick = () => finish(true);
    $('#close').onclick = () => finish(false);
  });
}

function openCategoryModal(existingCat = '') {
  const isEdit = Boolean(existingCat);
  const allTgs = [...new Set([...(db.tags || []), ...tagNames().map(([n]) => n)])].sort((a, b) => a.localeCompare(b));
  const selectedTags = new Set(Object.entries(db.tagCategoryMap || {}).filter(([, c]) => c === existingCat).map(([tg]) => tg));
  show(isEdit ? `Edit category · ${existingCat}` : 'Create Logical Category', `<form class="form" id="catModalForm">
    <div class="field full"><label>Category name</label><input name="catName" required value="${esc(existingCat)}" placeholder="e.g. Dining & Outside Food, Groceries & Food Items, Bike Expenses, Car Expenses"></div>
    <div class="field full">
      <label>Select linked tags (multi-selection)</label>
      <div class="multi-tag-box" id="catMultiTagsBox">
        ${allTgs.length ? allTgs.map(tg => `<label class="multi-tag-item"><input type="checkbox" name="catTags" value="${esc(tg)}" ${selectedTags.has(tg) ? 'checked' : ''}><span>${esc(tg)}</span></label>`).join('') : '<div class="muted">No tags available yet.</div>'}
      </div>
    </div>
    <div class="actions field full"><button type="button" class="btn alt" id="catCancelBtn">Cancel</button><button type="submit" class="btn">Save Category</button></div>
  </form>`);
  $('#catCancelBtn').onclick = hide;
  $('#catModalForm').onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const nextName = String(f.get('catName') || '').trim();
    if (!nextName) return toast('Enter a category name');
    const chosenTags = f.getAll('catTags').map(x => String(x).trim()).filter(Boolean);
    db.categories ??= [];
    db.tagCategoryMap ??= { ...DEFAULT_CATEGORY_MAP };
    if (isEdit && existingCat !== nextName) {
      db.categories = db.categories.filter(c => c !== existingCat);
      Object.keys(db.tagCategoryMap).forEach(k => { if (db.tagCategoryMap[k] === existingCat) db.tagCategoryMap[k] = ''; });
      db.transactions.forEach(t => { if (t.tagCategory === existingCat) t.tagCategory = nextName; });
    }
    if (!db.categories.includes(nextName)) db.categories.push(nextName);
    db.categories.sort((a, b) => a.localeCompare(b));
    Object.keys(db.tagCategoryMap).forEach(k => { if (db.tagCategoryMap[k] === nextName) db.tagCategoryMap[k] = ''; });
    chosenTags.forEach(tg => { db.tagCategoryMap[tg] = nextName; });
    db.transactions.forEach(t => {
      const txTags = String(t.tags || t.category || '').split(',').map(x => x.trim()).filter(Boolean);
      if (txTags.some(tg => chosenTags.includes(tg))) t.tagCategory = nextName;
    });
    await save();
    hide();
    toast(isEdit ? 'Category updated' : 'Category created');
  };
}

function openTagModal(existingTag = '') {
  const isEdit = Boolean(existingTag);
  const currentCat = isEdit ? (db.tagCategoryMap?.[existingTag] || inferCategoryForTag(existingTag) || '') : '';
  show(isEdit ? `Edit tag · ${existingTag}` : 'Create Tag', `<form class="form" id="tagModalForm">
    <div class="field full"><label>Tag name</label><input name="tagName" required value="${esc(existingTag)}" placeholder="e.g. Personal Dinner, Bike Petrol, DMart"></div>
    <div class="field full"><label>Category selection</label><select name="tagCat"><option value="">Uncategorized</option>${categoryOptions(currentCat)}</select></div>
    <div class="actions field full"><button type="button" class="btn alt" id="tagCancelBtn">Cancel</button><button type="submit" class="btn">Save Tag</button></div>
  </form>`);
  $('#tagCancelBtn').onclick = hide;
  $('#tagModalForm').onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const nextTag = String(f.get('tagName') || '').trim();
    const nextCat = String(f.get('tagCat') || '').trim();
    if (!nextTag) return toast('Enter a tag name');
    db.tags ??= [];
    db.tagCategoryMap ??= { ...DEFAULT_CATEGORY_MAP };
    if (isEdit && existingTag !== nextTag) {
      db.tags = db.tags.map(x => x === existingTag ? nextTag : x);
      db.transactions.forEach(t => {
        const parts = String(t.tags || t.category || '').split(',').map(x => x.trim()).filter(Boolean);
        if (parts.includes(existingTag)) {
          const updated = [...new Set(parts.map(x => x === existingTag ? nextTag : x))].join(', ');
          t.tags = updated; t.category = updated;
        }
      });
    } else if (!db.tags.some(x => x.toLowerCase() === nextTag.toLowerCase())) {
      db.tags.push(nextTag);
    }
    db.tagCategoryMap[nextTag] = nextCat;
    db.transactions.forEach(t => {
      const parts = String(t.tags || t.category || '').split(',').map(x => x.trim()).filter(Boolean);
      if (parts.includes(nextTag)) t.tagCategory = nextCat;
    });
    await save();
    hide();
    toast(isEdit ? 'Tag updated' : 'Tag created');
  };
}
function hide() { $('#modal').classList.remove('open'); }

function options(value = '', includeNoAccount = false) {
  return db.accounts
    .filter(a => (!isIciciCreditCard(a) && (!isNoAccount(a) || includeNoAccount)) || a.id === value)
    .map(a => `<option value="${a.id}" ${a.id === value ? 'selected' : ''}>${esc(a.name)}</option>`)
    .join('');
}

function allCategoryNames() {
  const set = new Set([...(db.categories || []), ...Object.values(DEFAULT_CATEGORY_MAP), ...Object.values(db.tagCategoryMap || {})]);
  db.transactions.forEach(t => { if (t.tagCategory) set.add(t.tagCategory); });
  return [...set].filter(Boolean).sort((a, b) => a.localeCompare(b));
}

function categoryOptions(selected = '') {
  return allCategoryNames().map(c => `<option value="${esc(c)}" ${c === selected ? 'selected' : ''}>${esc(c)}</option>`).join('');
}

function totalsByCurrency() {
  let totals = {};
  db.accounts.filter(isActiveDisplayAccount).forEach(a => {
    totals[a.currency || 'INR'] = (totals[a.currency || 'INR'] || 0) + balance(a);
  });
  return totals;
}
function groupMoney(items) {
  const totals = {};
  items.forEach(t => {
    const c = account(t.account)?.currency || t.sourceCurrency || 'INR';
    totals[c] = (totals[c] || 0) + Number(t.amount || 0);
  });
  return totals;
}

function render() {
  refreshEyeButtons();
  const month = today().slice(0, 7),
        monthTx = db.transactions.filter(t => (t.date || '').slice(0, 7) === month && !isIouOrSettlementTx(t)),
        currencies = [...new Set(db.accounts.filter(isActiveDisplayAccount).map(a => a.currency || 'INR'))];
  const income = groupMoney(monthTx.filter(t => t.type === 'income')),
        expenses = {};
  monthTx.filter(t => t.type === 'expense' || t.type === 'refund').forEach(t => {
    const c = account(t.account)?.currency || t.sourceCurrency || 'INR';
    expenses[c] = (expenses[c] || 0) + (t.type === 'refund' ? -Number(t.amount) : Number(t.amount));
  });
  const net = currencies.map(c => money((income[c] || 0) - (expenses[c] || 0), c)).join(' · ');
  const totals = totalsByCurrency();

  const settingCurrency = $('#defaultCurrencySetting');
  if (settingCurrency) {
    const opts = [...new Set(db.accounts.map(a => a.currency || 'INR'))];
    settingCurrency.innerHTML = opts.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('') || '<option value="INR">INR</option>';
    settingCurrency.value = opts.includes(db.settings?.defaultCurrency) ? db.settings.defaultCurrency : (opts.includes('INR') ? 'INR' : opts[0] || 'INR');
  }
  if ($('#weekStartSetting')) $('#weekStartSetting').value = String(db.settings?.weekStart ?? 0);
  if ($('#maskDefaultSetting')) $('#maskDefaultSetting').value = String(db.settings?.maskBalancesDefault !== false);
  if ($('#defaultStatusSetting')) $('#defaultStatusSetting').value = db.settings?.defaultStatus || 'Cleared';
  if ($('#statementEmailSetting')) $('#statementEmailSetting').value = db.settings?.statementEmail || '';
  if ($('#statementPromptSetting')) $('#statementPromptSetting').value = db.settings?.statementPrompt || 'prompt';
  if ($('#appAutoLockSetting')) $('#appAutoLockSetting').value = db.settings?.autoLockOnHide ? 'on' : 'off';
  if ($('#statementMetaInfo')) {
    const em = db.settings?.statementEmail || 'Not configured';
    const lm = db.settings?.lastStatementMonth || 'None';
    $('#statementMetaInfo').textContent = `Recipient: ${em} · Last statement month: ${lm}`;
  }
  if ($('#syncMode')) $('#syncMode').value = db.settings?.autoSync === false ? 'manual' : 'auto';
  if ($('#backupMode')) $('#backupMode').value = db.settings?.backupMode === 'manual' ? 'manual' : 'single';

  renderSyncStatus();
  renderReminders();

  $('#total').textContent = Object.entries(totals).map(([c, n]) => maskedAccountMoney(n, c)).join(' · ') || maskedAccountMoney(0);
  $('#income').textContent = Object.entries(income).map(([c, n]) => money(n, c)).join(' · ') || money(0);
  $('#expense').textContent = Object.entries(expenses).map(([c, n]) => money(n, c)).join(' · ') || money(0);
  $('#net').textContent = net || money(0);

  const activeList = db.accounts.filter(isActiveDisplayAccount);
  const inactiveList = db.accounts.filter(a => !isActiveDisplayAccount(a));
  if ($('#activeAccBadge')) $('#activeAccBadge').textContent = `${activeList.length} active`;

  const renderAccCard = a => {
    const specialNo = isNoAccount(a);
    return `<div class="account ${specialNo ? 'no-acc-box' : ''}">
      <div class="account-top">
        <span class="account-name">${esc(a.name)}</span>
        <span class="tag">${specialNo ? 'Transfer Helper (0 Hold)' : esc(a.type)}</span>
      </div>
      <div class="muted">${esc(a.currency || 'INR')}${!isActiveDisplayAccount(a) && !specialNo ? ' · Inactive' : ''}</div>
      <div class="account-bal">${maskedAccountMoney(balance(a), a.currency)}</div>
      ${a.type === 'Credit card' && a.creditLimit ? `<div class="muted">Limit ${maskedAccountMoney(a.creditLimit, a.currency)} · Available ${maskedAccountMoney(Math.max(0, a.creditLimit - Math.abs(balance(a))), a.currency)}${a.paymentDay ? ' · Due day ' + a.paymentDay : ''}</div>` : ''}
      ${a.openingBalanceNote ? `<div class="muted" style="margin-top:4px">${esc(a.openingBalanceNote)}</div>` : ''}
      <div class="account-controls">
        <button class="btn alt small" data-edit-account="${a.id}">Edit</button>
        ${specialNo ? '' : `<button class="btn alt small" data-delete-account="${a.id}">Delete</button>`}
      </div>
    </div>`;
  };
  if ($('#accountsActive')) $('#accountsActive').innerHTML = activeList.map(renderAccCard).join('') || '<div class="empty">Add active bank, card or cash accounts.</div>';
  if ($('#accountsInactive')) $('#accountsInactive').innerHTML = inactiveList.map(renderAccCard).join('') || '<div class="empty">No inactive accounts.</div>';

  renderAccountsMenu();
  renderDashboardAccounts();

  if ($('#filterAccount')) {
    const chosen = accountFilter;
    $('#filterAccount').innerHTML = '<option value="">All accounts</option>' + db.accounts.filter(a => !isIciciCreditCard(a)).map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join('');
    $('#filterAccount').value = chosen;
  }
  if ($('#filterCategory')) {
    const chosenCat = categoryFilter;
    $('#filterCategory').innerHTML = '<option value="">All categories</option>' + allCategoryNames().map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    $('#filterCategory').value = chosenCat;
  }
  if ($('#filterTag')) {
    const chosenTag = tagFilter;
    $('#filterTag').innerHTML = '<option value="">All tags</option>' + tagNames().map(([n]) => `<option value="${esc(n)}">${esc(n)}</option>`).join('');
    $('#filterTag').value = chosenTag;
  }

  renderIous();
  renderAllTransactions();
  renderDashboard();
  renderReports();
  renderCategories();
  renderTags();
  renderRules();
  renderDriveStatus();
}

function renderPagerBar(el, page, pages, totalCount, kind, unitLabel) {
  if (!el) return;
  el.innerHTML = totalCount
    ? `<button class="btn alt small" data-page-nav="${kind}:prev" ${page === 0 ? 'disabled' : ''}>Previous</button>
       <span class="muted">Page ${page + 1} of ${pages} · ${totalCount.toLocaleString()} ${unitLabel}</span>
       <button class="btn alt small" data-page-nav="${kind}:next" ${page >= pages - 1 ? 'disabled' : ''}>Next</button>`
    : '';
}

function txInlineEditorMarkup(t) {
  const tagsVal = t.tags || t.category || '';
  const catVal = t.tagCategory || '';
  return `<div class="tx-inline-editor" data-inline-pane="${esc(t.id)}">
    <div class="tx-inline-grid">
      <div class="field">
        <label>Type</label>
        <select name="type">
          <option value="expense" ${t.type === 'expense' ? 'selected' : ''}>Expense</option>
          <option value="income" ${t.type === 'income' ? 'selected' : ''}>Income</option>
          <option value="refund" ${t.type === 'refund' ? 'selected' : ''}>Refund</option>
          <option value="transfer" ${t.type === 'transfer' ? 'selected' : ''}>Transfer</option>
          <option value="settlement" ${t.type === 'settlement' ? 'selected' : ''}>Settlement</option>
        </select>
      </div>
      <div class="field span-2">
        <label>Description</label>
        <input name="description" value="${esc(t.description || '')}">
      </div>
      <div class="field">
        <label>Amount</label>
        <input name="amount" type="number" step="0.01" min="0.01" value="${esc(t.amount ?? '')}">
      </div>
      <div class="field">
        <label>Date (DD-MM-YYYY / ISO picker)</label>
        <input name="date" type="date" value="${esc(t.date || '')}">
      </div>
      <div class="field">
        <label>Account</label>
        <select name="account">${options(t.account, true)}</select>
      </div>
      <div class="field">
        <label>To account (transfers)</label>
        <select name="to"><option value="">None</option>${options(t.to, true)}</select>
      </div>
      <div class="field">
        <label>Category</label>
        <select name="tagCategory"><option value="">Uncategorized</option>${categoryOptions(catVal)}</select>
      </div>
      <div class="field">
        <label>Tags (leave blank for Untagged)</label>
        <input name="tags" list="inlineTagOptions" value="${esc(tagsVal)}">
        <datalist id="inlineTagOptions">${tagNames().map(([name]) => `<option value="${esc(name)}"></option>`).join('')}</datalist>
      </div>
      <div class="field">
        <label>Status</label>
        <input name="status" value="${esc(t.status || 'Cleared')}">
      </div>
      <div class="field">
        <label>IOU Details</label>
        <input name="iou" value="${esc(t.iou || '')}">
      </div>
      <div class="field span-2">
        <label>Memo</label>
        <input name="memo" value="${esc(t.memo || '')}">
      </div>
      <div class="actions span-4" style="margin-top:4px">
        <button type="button" class="btn alt small" data-inline-cancel="${esc(t.id)}">Cancel</button>
        <button type="button" class="btn small" data-inline-save="${esc(t.id)}">Save changes</button>
      </div>
    </div>
  </div>`;
}

function txRow(t, sequence = null) {
  const title = String(t.description || '').trim() || t.category || t.type;
  let flowDir = '';
  if (t.type === 'transfer' && accountFilter) {
    if (t.account === accountFilter && t.to !== accountFilter) flowDir = 'OUT';
    else if (t.to === accountFilter && t.account !== accountFilter) flowDir = 'IN';
  }
  const sign = t.type === 'transfer'
    ? (flowDir === 'OUT' ? '−' : flowDir === 'IN' ? '+' : '')
    : (t.source === 'Buxfer' || t.source === 'Reconciliation')
      ? (Number(t.sourceAmount) < 0 ? '−' : Number(t.sourceAmount) > 0 ? '+' : '')
      : t.type === 'expense' ? '−' : t.type === 'income' ? '+' : '';

  const rawTags = String(t.tags || t.category || '').split(',').map(x => x.trim()).filter(Boolean);
  const catName = String(t.tagCategory || '').trim();
  const isIou = isIouOrSettlementTx(t);
  const isUntagged = !isIou && rawTags.length === 0;
  const isUncat = !isIou && !catName;

  const catBadge = isIou
    ? ''
    : (catName ? `<span class="badge-cat">${esc(catName)}</span>` : '<span class="badge-uncat">Uncategorized</span>');
  const tagBadges = rawTags.map(tg => `<span class="badge-tag">#${esc(tg)}</span>`).join('');
  const flowBadge = flowDir ? `<span class="badge-tag">${flowDir}</span>` : '';
  const statusBadges = `${isUntagged ? '<span class="badge-untagged">Untagged</span>' : ''}${isIou ? '<span class="badge-iou">IOU</span>' : ''}`;
  const isEditingHere = editingTxId === t.id;
  const rowClass = isIou ? 'tx-iou-row' : (isUntagged ? 'tx-untagged-row' : (isUncat ? 'tx-uncat-row' : ''));

  const accMeta = t.type === 'transfer'
    ? `${esc(displayAccountName(t.account))}${t.to ? ' / ' + esc(displayAccountName(t.to)) : ''}`
    : esc(displayAccountName(t.account, t.account === null ? t.sourceAccount : ''));

  const amtClass = t.type === 'income' ? 'in' : t.type === 'expense' ? 'out' : t.type === 'transfer' ? (flowDir === 'OUT' ? 'out' : flowDir === 'IN' ? 'in' : 'transfer') : '';

  return `<div class="tx-list-row${sequence !== null ? ' has-sequence' : ''} ${rowClass}" data-tx-row="${esc(t.id)}">
    ${sequence !== null ? `<span class="tx-sequence">${sequence}</span>` : ''}
    <div class="tx-list-main">
      <b title="${esc(title)}">${esc(title)}</b>
      <div class="muted">
        <span>${esc(fmtDate(t.date || ''))} · ${accMeta}</span>
        ${flowBadge}${catBadge}${tagBadges}${statusBadges}
        <span>· ${esc(t.status || 'Cleared')}</span>
        ${t.iou ? `<span>· IOU: ${esc(t.iou)}</span>` : ''}
      </div>
    </div>
    <b class="tx-amount ${amtClass}">${sign}${money(t.amount, account(t.account)?.currency || t.sourceCurrency || 'INR')}</b>
    <div class="tx-actions">
      <button type="button" class="btn alt small" data-edit-tx="${esc(t.id)}">${isEditingHere ? 'Close' : 'Edit'}</button>
      <button type="button" class="btn alt small" data-delete-tx="${esc(t.id)}">×</button>
    </div>
    ${isEditingHere ? txInlineEditorMarkup(t) : ''}
  </div>`;
}

function txDayMarkup(items, firstNumber = 1, showSeq = true) {
  const byDate = new Map();
  items.forEach((t, index) => {
    const day = t.date || 'Undated';
    if (!byDate.has(day)) byDate.set(day, []);
    byDate.get(day).push({ t, number: showSeq ? (firstNumber + index) : null });
  });
  return [...byDate].map(([day, entries]) => {
    const rows = entries.map(x => x.t);
    const inc = rows.filter(t => t.type === 'income' && !isIouOrSettlementTx(t)).reduce((n, t) => n + Number(t.amount || 0), 0);
    const exp = rows.filter(t => (t.type === 'expense' || t.type === 'refund') && !isIouOrSettlementTx(t)).reduce((n, t) => n + (t.type === 'refund' ? -1 : 1) * Number(t.amount || 0), 0);
    const cur = account(rows[0]?.account)?.currency || 'INR';
    const label = day === 'Undated' ? day : `${fmtDate(day)} (${new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(day + 'T12:00:00'))})`;
    return `<section class="tx-list-day">
      <div class="tx-day-head"><b>${esc(label)}</b><span><i class="in">+${money(inc, cur)}</i><i class="out">−${money(exp, cur)}</i></span></div>
      ${entries.map(x => txRow(x.t, x.number)).join('')}
    </section>`;
  }).join('');
}

function renderAllTransactions() {
  const indexed = db.transactions.map((t, i) => ({ t, i }));
  let list = indexed
    .sort((a, b) => String(b.t.date || '').localeCompare(String(a.t.date || '')) || Number(b.t.createdAt || 0) - Number(a.t.createdAt || 0) || ((a.t.createdAt || b.t.createdAt) ? 0 : a.i - b.i))
    .filter(({ t }) => {
      const rawTags = String(t.tags || t.category || '').split(',').map(x => x.trim()).filter(Boolean);
      const catVal = String(t.tagCategory || '').trim();
      const isIou = isIouOrSettlementTx(t);
      if (filterMissing === 'untagged' && (rawTags.length > 0 || isIou || t.type === 'transfer')) return false;
      if (filterMissing === 'uncategorized' && (catVal || isIou || t.type === 'transfer')) return false;
      if (filterType && t.type !== filterType) return false;
      if (accountFilter && t.account !== accountFilter && t.to !== accountFilter) return false;
      if (categoryFilter && catVal !== categoryFilter) return false;
      if (tagFilter && !rawTags.includes(tagFilter)) return false;
      if (searchText && !`${t.date} ${fmtDate(t.date)} ${t.description} ${t.category} ${t.tags} ${t.tagCategory} ${t.iou} ${accountName(t.account)}`.toLowerCase().includes(searchText)) return false;
      return true;
    })
    .map(x => x.t);

  const pages = Math.max(1, Math.ceil(list.length / txPageSize));
  allTxPage = Math.min(allTxPage, pages - 1);
  const shown = list.slice(allTxPage * txPageSize, (allTxPage + 1) * txPageSize);
  $('#allTransactions').innerHTML = shown.length ? txDayMarkup(shown, allTxPage * txPageSize + 1, true) : '<div class="muted" style="padding:14px 0">No matching transactions.</div>';
  renderPagerBar($('#transactionPagerTop'), allTxPage, pages, list.length, 'tx', 'transactions');
  renderPagerBar($('#transactionPager'), allTxPage, pages, list.length, 'tx', 'transactions');
}

function tagNames() {
  const counts = new Map((db.tags || []).map(x => [String(x), 0]));
  db.transactions.forEach(t => String(t.tags || t.category || '').split(',').map(x => x.trim()).filter(Boolean).forEach(x => counts.set(x, (counts.get(x) || 0) + 1)));
  return [...counts].filter(([name, cnt]) => cnt > 0 || /^balance\s*settlement$/i.test(name)).sort((a, b) => a[0].localeCompare(b[0]));
}
function ensureTagsFromString(value, catHint = '') {
  db.tags ??= [];
  db.tagCategoryMap ??= { ...DEFAULT_CATEGORY_MAP };
  const known = new Set(db.tags.map(x => String(x).toLowerCase()));
  String(value || '').split(',').map(x => x.trim()).filter(Boolean).forEach(x => {
    if (!known.has(x.toLowerCase())) { db.tags.push(x); known.add(x.toLowerCase()); }
    if (catHint) db.tagCategoryMap[x] = catHint;
    else if (!db.tagCategoryMap[x]) {
      const inf = inferCategoryForTag(x);
      if (inf) db.tagCategoryMap[x] = inf;
    }
  });
}

function renderCategories() {
  const el = $('#categoryList');
  if (!el) return;
  const cats = allCategoryNames();
  el.innerHTML = cats.length ? cats.map(cat => {
    const txCnt = db.transactions.filter(t => t.tagCategory === cat).length;
    const tagList = Object.entries(db.tagCategoryMap || {}).filter(([, c]) => c === cat).map(([tg]) => tg);
    return `<div class="row">
      <span class="tag">Cat</span>
      <div class="rowmain">
        <div class="rowtitle">${esc(cat)}</div>
        <div class="rowsub">${txCnt} transaction(s) · Tags: ${esc(tagList.slice(0, 4).join(', ') || 'None')}${tagList.length > 4 ? ` +${tagList.length - 4}` : ''}</div>
      </div>
      <button class="btn alt small" data-edit-cat="${esc(cat)}">Edit</button><button class="btn danger small" data-delete-cat="${esc(cat)}">Delete</button>
    </div>`;
  }).join('') : '<div class="empty">No categories yet.</div>';
}

async function deleteCategory(catName) {
  const ok = await appConfirm('Delete Category', `Delete Category “${catName}”? Linked transactions will become Uncategorized (shown in distinct color).`, 'Delete', true);
  if (!ok) return;
  db.categories = (db.categories || []).filter(c => c !== catName);
  Object.keys(db.tagCategoryMap || {}).forEach(k => { if (db.tagCategoryMap[k] === catName) delete db.tagCategoryMap[k]; });
  db.transactions.forEach(t => { if (t.tagCategory === catName) t.tagCategory = ''; });
  save();
  toast(`Deleted category “${catName}”; affected transactions are now Uncategorized`);
}

function renderTags() {
  const el = $('#tagList');
  if (!el) return;
  const q = ($('#tagSearch')?.value || '').trim().toLowerCase();
  const tags = tagNames().filter(([name]) => {
    const cat = inferCategoryForTag(name);
    return !q || name.toLowerCase().includes(q) || cat.toLowerCase().includes(q);
  });
  const pages = Math.max(1, Math.ceil(tags.length / tagPageSize));
  tagPage = Math.min(tagPage, pages - 1);
  const shown = tags.slice(tagPage * tagPageSize, (tagPage + 1) * tagPageSize);
  renderPagerBar($('#tagPagerTop'), tagPage, pages, tags.length, 'tag', 'tags');
  renderPagerBar($('#tagPagerBottom'), tagPage, pages, tags.length, 'tag', 'tags');
  el.innerHTML = shown.length
    ? shown.map(([name, count]) => {
        const cat = inferCategoryForTag(name);
        return `<div class="row">
          <span class="tag">#</span>
          <div class="rowmain">
            <div class="rowtitle">${esc(name)} ${cat ? `<span class="badge-cat">${esc(cat)}</span>` : '<span class="badge-uncat">Uncategorized</span>'}</div>
            <div class="rowsub">${count} transaction${count === 1 ? '' : 's'}</div>
          </div>
          <button class="btn alt small" data-rename-tag="${esc(name)}">Rename</button>
          <button class="btn danger small" data-delete-tag="${esc(name)}">Delete</button>
        </div>`;
      }).join('')
    : '<div class="empty">No tags found.</div>';
}

function addTag() { openTagModal(''); }
function renameTag(oldTag) { openTagModal(oldTag); return;
  const next = '';
  const value = '';
  if (db.tagCategoryMap?.[oldTag]) {
    db.tagCategoryMap[value] = db.tagCategoryMap[oldTag];
    delete db.tagCategoryMap[oldTag];
  }
  db.tags = (db.tags || []).map(x => x === oldTag ? value : x);
  db.transactions.forEach(t => {
    const raw = String(t.tags || t.category || '');
    const parts = raw.split(',').map(x => x.trim()).filter(Boolean);
    if (parts.includes(oldTag)) {
      const updated = [...new Set(parts.map(x => x === oldTag ? value : x))].join(', ');
      t.tags = updated; t.category = updated;
    }
  });
  db.rules.forEach(r => {
    const parts = String(r.category || r.tags || '').split(',').map(x => x.trim()).filter(Boolean);
    if (parts.includes(oldTag)) {
      const updated = [...new Set(parts.map(x => x === oldTag ? value : x))].join(', ');
      r.category = updated; if (r.tags) r.tags = updated;
    }
  });
  save(); toast('Tag updated');
}

async function deleteTag(tagName) {
  const ok = await appConfirm('Delete Tag', `Delete Tag “${tagName}”? Affected transactions will be left Untagged without forcing another tag.`, 'Delete', true);
  if (!ok) return;
  db.tags = (db.tags || []).filter(x => x !== tagName);
  db.transactions.forEach(t => {
    const parts = String(t.tags || t.category || '').split(',').map(x => x.trim()).filter(Boolean);
    if (parts.includes(tagName)) {
      const updated = parts.filter(x => x !== tagName).join(', ');
      t.tags = updated; t.category = updated;
    }
  });
  save(); toast(`Deleted tag “${tagName}”; linked transactions are now Untagged`);
}

function renderDashboardAccounts() {
  const el = $('#dashboardAccounts');
  if (!el) return;
  const rows = db.accounts.filter(isActiveDisplayAccount).sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
  el.innerHTML = rows.length
    ? rows.map(a => `<div class="dashboard-account-row">
        <span><b>${esc(a.name)}</b><small>${esc(a.type)}</small></span>
        <strong class="${balance(a) < 0 ? 'out' : 'in'}">${maskedAccountMoney(balance(a), a.currency || 'INR')}</strong>
      </div>`).join('')
    : '<div class="empty">Add active accounts to see their balances.</div>';
}

function renderAccountsMenu() {
  const el = $('#accountMenu');
  if (!el) return;
  const active = db.accounts.filter(isActiveDisplayAccount);
  el.innerHTML = active.length
    ? active.map(a => `<button type="button" class="account-nav-row" data-account-nav="${a.id}">
        <span class="account-nav-name" title="${esc(a.name)}">${esc(a.name)}</span>
        <span class="account-nav-balance">${maskedAccountMoney(balance(a), a.currency)}</span>
      </button>`).join('')
    : '<span class="muted">No active accounts</span>';
}

function accountForm(a = null) {
  let editing = !!a;
  const specialNo = isNoAccount(a);
  show(editing ? 'Edit Account' : 'Add Account', `<form class="form" id="accountForm">
    <div class="field full"><label>Account name</label><input name="name" required ${specialNo ? 'readonly' : ''} value="${esc(a?.name || '')}" placeholder="Salary, savings, cash, credit card"></div>
    <div class="field"><label>Type</label><select name="type">${['Bank', 'Savings', 'Cash', 'Credit card', 'Investment', 'Other'].map(t => `<option ${a?.type === t ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
    <div class="field"><label>Currency</label><select name="currency">${['INR', 'USD', 'EUR', 'GBP', 'AED'].map(c => `<option ${a?.currency === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
    <div class="field card-fields"><label>Card limit (optional)</label><input name="creditLimit" type="number" min="0" step="0.01" value="${a?.creditLimit ?? ''}"></div>
    <div class="field card-fields"><label>Cash limit (optional)</label><input name="cashLimit" type="number" min="0" step="0.01" value="${a?.cashLimit ?? ''}"></div>
    <div class="field card-fields"><label>Statement day</label><input name="statementDay" type="number" min="1" max="31" value="${a?.statementDay ?? 2}"></div>
    <div class="field card-fields"><label>Payment due day</label><input name="paymentDay" type="number" min="1" max="31" value="${a?.paymentDay ?? 22}"></div>
    <div class="field full"><label>Current balance today</label><input name="current" type="number" step="0.01" ${specialNo ? 'readonly' : ''} required value="${specialNo ? 0 : (editing ? balance(a) : '')}" placeholder="Credit card debt can be a negative number"></div>
    <label class="field full" style="display:flex;flex-direction:row;align-items:center;gap:8px"><input type="checkbox" name="showInMenu" style="width:auto" ${!specialNo && a?.showInMenu !== false ? 'checked' : ''} ${specialNo ? 'disabled' : ''}> Show this account in Menu &amp; Dashboard</label>
    <label class="field full" style="display:flex;flex-direction:row;align-items:center;gap:8px"><input type="checkbox" name="active" style="width:auto" ${!specialNo && a?.active !== false ? 'checked' : ''} ${specialNo ? 'disabled' : ''}> Active account (clear for closed/inactive accounts)</label>
    <div class="actions field full"><button type="button" class="btn alt cancel">Cancel</button><button class="btn">Save Account</button></div>
  </form>`);
  $('.cancel').onclick = hide;
  const accountType = $('#accountForm').elements.namedItem('type'),
        toggleCardFields = () => document.querySelectorAll('#accountForm .card-fields').forEach(x => x.style.display = accountType.value === 'Credit card' ? 'flex' : 'none');
  accountType.onchange = toggleCardFields;
  toggleCardFields();
  $('#accountForm').onsubmit = e => {
    e.preventDefault();
    let f = new FormData(e.target),
        name = specialNo ? 'No Account' : f.get('name').trim(),
        current = specialNo ? 0 : Number(f.get('current')),
        active = specialNo ? false : (f.get('active') === 'on'),
        showInMenu = specialNo ? false : (f.get('showInMenu') === 'on');
    if (editing) {
      a.name = name; a.type = f.get('type'); a.currency = f.get('currency'); a.active = active; a.showInMenu = showInMenu;
      a.creditLimit = Number(f.get('creditLimit')) || null; a.cashLimit = Number(f.get('cashLimit')) || null;
      a.statementDay = Number(f.get('statementDay')) || 2; a.paymentDay = Number(f.get('paymentDay')) || 22;
      a.opening = specialNo ? 0 : (current - accountImpact(a));
    } else {
      db.accounts.push({ id: id(), name, type: f.get('type'), currency: f.get('currency'), active, showInMenu, creditLimit: Number(f.get('creditLimit')) || null, cashLimit: Number(f.get('cashLimit')) || null, statementDay: Number(f.get('statementDay')) || 2, paymentDay: Number(f.get('paymentDay')) || 22, opening: current });
    }
    save(); hide(); toast(editing ? 'Account updated' : 'Account saved');
  };
}

function matchRuleForText(descText) {
  const q = String(descText || '').trim().toLowerCase();
  if (!q) return null;
  let best = null, bestLen = 0;
  for (const r of db.rules || []) {
    const tokens = String(r.matchText || r.description || r.name || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
    for (const tok of tokens) {
      if (q.includes(tok) && tok.length > bestLen) { best = r; bestLen = tok.length; }
    }
  }
  return best;
}

function renderRules() {
  const el = $('#ruleList');
  if (!el) return;
  const q = ($('#ruleSearch')?.value || '').trim().toLowerCase();
  const rules = (db.rules || [])
    .filter(r => !q || `${r.name || ''} ${r.matchText || ''} ${r.category || ''} ${r.tags || ''} ${r.tagCategory || ''} ${accountName(r.account)}`.toLowerCase().includes(q))
    .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
  const pages = Math.max(1, Math.ceil(rules.length / rulePageSize));
  rulePage = Math.min(rulePage, pages - 1);
  const shown = rules.slice(rulePage * rulePageSize, (rulePage + 1) * rulePageSize);
  renderPagerBar($('#rulePagerTop'), rulePage, pages, rules.length, 'rule', 'rules');
  renderPagerBar($('#rulePagerBottom'), rulePage, pages, rules.length, 'rule', 'rules');
  el.innerHTML = shown.length
    ? shown.map(r => `<div class="row">
        <span class="bubble">⚑</span>
        <div class="rowmain">
          <div class="rowtitle">${esc(r.name || r.description || 'Transaction rule')} ${r.tagCategory ? `<span class="badge-cat">${esc(r.tagCategory)}</span>` : ''}</div>
          <div class="rowsub">${esc(r.matchText ? 'Match: ' + r.matchText : 'No match text')} · ${esc(String(r.type || 'expense'))} · ${esc(displayAccountName(r.account))}${r.category || r.tags ? ' · Tag: ' + esc(r.category || r.tags) : ''}</div>
        </div>
        <button class="btn alt small" data-edit-rule="${esc(r.id)}">Edit</button>
        <button class="btn danger small" data-delete-rule="${esc(r.id)}">Delete</button>
      </div>`).join('')
    : '<div class="empty">No rules yet.</div>';
}

function ruleForm(rule = null) {
  const r = rule || {};
  show(rule ? 'Edit Rule' : 'Add Rule', `<form class="form" id="ruleForm">
    <div class="field full"><label>Rule name</label><input name="name" required value="${esc(r.name || '')}" placeholder="e.g. DMart Groceries"></div>
    <div class="field full"><label>Keywords to match in description (comma-separated)</label><input name="matchText" value="${esc(r.matchText || '')}" placeholder="e.g. DMART, More, Petrol"></div>
    <div class="field"><label>Transaction type</label><select name="type"><option value="expense" ${r.type === 'expense' ? 'selected' : ''}>Expense</option><option value="income" ${r.type === 'income' ? 'selected' : ''}>Income</option><option value="transfer" ${r.type === 'transfer' ? 'selected' : ''}>Transfer</option></select></div>
    <div class="field"><label>Account</label><select name="account"><option value="">Choose account</option>${options(r.account, true)}</select></div>
    <div class="field"><label>Category</label><select name="tagCategory"><option value="">None</option>${categoryOptions(r.tagCategory || inferCategoryForTag(r.category || r.tags || ''))}</select></div>
    <div class="field"><label>Tag</label><input name="category" list="tagOptions" value="${esc(r.category || r.tags || '')}"><datalist id="tagOptions">${tagNames().map(([name]) => `<option value="${esc(name)}"></option>`).join('')}</datalist></div>
    <div class="field full"><label>Set description to (optional)</label><input name="description" value="${esc(r.description || '')}"></div>
    <div class="field"><label>Status</label><input name="status" value="${esc(r.status || 'Cleared')}"></div>
    <div class="field"><label>To account (transfers)</label><select name="to"><option value="">Choose account</option>${options(r.to, true)}</select></div>
    <div class="actions field full"><button type="button" class="btn alt cancel">Cancel</button><button class="btn">Save Rule</button></div>
  </form>`);
  $('.cancel').onclick = hide;
  $('#ruleForm').onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target),
          name = String(f.get('name') || '').trim(),
          catTag = String(f.get('category') || '').trim(),
          chosenCat = String(f.get('tagCategory') || '').trim() || inferCategoryForTag(catTag),
          ruleData = {
            name,
            matchText: String(f.get('matchText') || '').trim() || String(f.get('description') || '').trim() || name,
            type: f.get('type'),
            account: f.get('account') || null,
            to: f.get('to') || null,
            amount: null,
            category: catTag,
            tags: catTag,
            tagCategory: chosenCat,
            description: String(f.get('description') || '').trim(),
            memo: '',
            status: String(f.get('status') || 'Cleared').trim() || 'Cleared'
          };
    ensureTagsFromString(catTag, chosenCat);
    if (rule) Object.assign(rule, ruleData);
    else db.rules.push({ id: id(), ...ruleData, source: 'User' });
    const ok = await save();
    if (!ok) return;
    hide(); toast(rule ? 'Rule updated' : 'Rule added');
  };
}
async function deleteRule(rule) { const ok = await appConfirm('Delete Rule', `Delete the rule “${rule.name || 'Transaction rule'}”?`, 'Delete', true); if (!ok) return; db.rules = db.rules.filter(r => r.id !== rule.id); save(); }

function findPastByDescription(q) {
  const needle = String(q || '').trim().toLowerCase();
  if (!needle) return null;
  const sorted = [...db.transactions].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  return sorted.find(t => String(t.description || '').trim().toLowerCase() === needle)
      || sorted.find(t => String(t.description || '').trim().toLowerCase().includes(needle))
      || null;
}

function descriptionSuggestionRows(query = '') {
  const q = String(query || '').trim().toLowerCase();
  const groups = new Map();
  db.transactions.forEach(t => {
    const desc = String(t.description || '').trim(), key = desc.toLowerCase();
    if (!desc || (q && !key.includes(q))) return;
    const old = groups.get(key) || { description: desc, count: 0, tx: t };
    old.count++;
    if (String(t.date || '') > String(old.tx.date || '')) old.tx = t;
    groups.set(key, old);
  });
  const past = [...groups.values()].sort((a, b) => b.count - a.count || String(b.tx.date || '').localeCompare(String(a.tx.date || ''))).slice(0, 6);
  return past.map(x => `<button type="button" class="suggestion" data-suggest-tx="${esc(x.tx.id)}">
    <b>${esc(x.description)}</b>
    <span>${x.count} past · ${esc(displayAccountName(x.tx.account))} · Today &amp; Amt blank</span>
  </button>`).join('') || '<div class="muted" style="padding:4px">Type a description or pick from history.</div>';
}

/* Merged Add Transaction modal: Multiple (single line) on LEFT & DEFAULT; on existing record selection, Date = today, Description = old, Account = blank or same account as before */
function transactionForm(t = null) {
  if (!db.accounts.filter(isActiveDisplayAccount).length) { toast('Add an active account first'); accountForm(); return; }
  if (t) {
    editingTxId = t.id;
    switchView('transactionsSection');
    renderAllTransactions();
    return;
  }

  mode = 'expense';
  txEntryTab = 'multi'; // Multiple window on LEFT and DEFAULT
  const defaultStatus = db.settings?.defaultStatus || 'Cleared';
  const accListHtml = `<option value="">— Account —</option>` + options('', true);

  const makeBulkLine = idx => `<tr>
    <td><select name="bType"><option value="expense">Expense</option><option value="income">Income</option><option value="transfer">Transfer</option></select></td>
    <td><input name="bDesc" list="descHistoryDatalist" placeholder="Description (select existing)"></td>
    <td><select name="bAcc">${accListHtml}</select></td>
    <td><input name="bAmt" type="number" min="0.01" step="0.01" placeholder="Amount"></td>
    <td><input name="bDate" type="date" value="${today()}"></td>
    <td><select name="bCat"><option value="">Category</option>${categoryOptions('')}</select></td>
    <td><input name="bTags" list="tagOptions" placeholder="Tag"></td>
    <td><button type="button" class="btn danger small" data-del-bulk-line="${idx}">×</button></td>
  </tr>`;

  const html = `
    <div class="tabs" style="margin-bottom:14px">
      <button type="button" class="btn" data-entry-tab="multi">Multiple Transaction</button>
      <button type="button" class="btn alt" data-entry-tab="single">Single Transaction</button>
    </div>

    <datalist id="descHistoryDatalist">
      ${[...new Set(db.transactions.map(x => String(x.description || '').trim()).filter(Boolean))].slice(0, 400).map(d => `<option value="${esc(d)}"></option>`).join('')}
    </datalist>
    <datalist id="tagOptions">
      ${tagNames().map(([name]) => `<option value="${esc(name)}"></option>`).join('')}
    </datalist>

    <!-- DEFAULT LEFT PANE: MULTIPLE TRANSACTIONS (SINGLE LINE) -->
    <div id="multiEntryPane">
      <div class="note" style="margin-bottom:10px">On selecting an existing description: uses past <strong>Description</strong>, sets <strong>Date = today (${esc(fmtDate(today()))})</strong>, keeps <strong>Amount blank</strong>, and selects the <strong>same account as before</strong> (or blank if none).</div>
      <form id="bulkTxForm">
        <div class="bulk-table-wrap">
          <table class="bulk-table">
            <thead>
              <tr>
                <th style="width:92px">Type</th>
                <th style="min-width:190px">Description</th>
                <th style="width:125px">Account</th>
                <th style="width:92px">Amount</th>
                <th style="width:120px">Date</th>
                <th style="width:135px">Category</th>
                <th style="width:120px">Tag</th>
                <th style="width:34px"></th>
              </tr>
            </thead>
            <tbody id="bulkLinesBody">
              ${makeBulkLine(0)}
              ${makeBulkLine(1)}
              ${makeBulkLine(2)}
              ${makeBulkLine(3)}
            </tbody>
          </table>
        </div>
        <div style="margin-top:10px"><button type="button" class="btn alt small" id="addBulkLineBtn">＋ Add row</button></div>
        <div class="actions"><button type="button" class="btn alt cancel">Cancel</button><button type="submit" class="btn">Save All Rows</button></div>
      </form>
    </div>

    <!-- SINGLE TRANSACTION PANE -->
    <div id="singleEntryPane" style="display:none">
      <div class="tabs">
        <button type="button" class="btn" data-mode="expense">Expense</button>
        <button type="button" class="btn alt" data-mode="income">Income</button>
        <button type="button" class="btn alt" data-mode="transfer">Transfer</button>
      </div>
      <form class="form" id="txForm">
        <div class="field full">
          <label>Description / payee (selecting existing uses old Description, sets today's Date, keeps Amount blank, and selects same Account)</label>
          <input name="description" autocomplete="off" required placeholder="Type or select existing description">
          <div class="suggestions" id="descriptionSuggestions">${descriptionSuggestionRows('')}</div>
        </div>
        <div class="field"><label>Amount</label><input name="amount" type="number" min="0.01" step="0.01" required placeholder="Enter amount"></div>
        <div class="field"><label>Date</label><input name="date" type="date" required value="${today()}"></div>
        <div class="field" id="catSelectWrap"><label>Category</label><select name="tagCategory"><option value="">Uncategorized</option>${categoryOptions('')}</select></div>
        <div class="field" id="categoryWrap"><label>Tag (optional)</label><input name="category" list="tagOptions" placeholder="Leave blank for Untagged"></div>
        <div class="field"><label id="accountLabel">Account</label><select name="account">${accListHtml}</select></div>
        <div class="field" id="toWrap" style="display:none"><label>To account</label><select name="to"><option value="">— To Account —</option>${options('', true)}</select></div>
        <div class="field full"><label>Memo / details</label><input name="memo" placeholder="Optional details"></div>
        <div class="field"><label>Status</label><input name="status" value="${esc(defaultStatus)}"></div>
        <div class="field"><label>IOU Details</label><input name="iou" placeholder="Person or IOU reference"></div>
        <label class="field full" style="display:flex;flex-direction:row;align-items:center;gap:8px"><input type="checkbox" name="saveRule" style="width:auto"> Save as a reusable rule</label>
        <div class="actions field full"><button type="button" class="btn alt cancel">Cancel</button><button class="btn">Save Transaction</button></div>
      </form>
    </div>
  `;

  show('Add Transaction', html, true);

  document.querySelectorAll('[data-entry-tab]').forEach(btn => {
    btn.onclick = () => {
      txEntryTab = btn.dataset.entryTab;
      document.querySelectorAll('[data-entry-tab]').forEach(b => b.className = `btn ${b.dataset.entryTab === txEntryTab ? '' : 'alt'}`);
      $('#multiEntryPane').style.display = txEntryTab === 'multi' ? 'block' : 'none';
      $('#singleEntryPane').style.display = txEntryTab === 'single' ? 'block' : 'none';
      $('#modalDialog')?.classList.toggle('wide', txEntryTab === 'multi');
    };
  });

  // Multi single-line wiring
  let lineCounter = 4;
  const tbody = $('#bulkLinesBody');
  const bindBulkLine = tr => {
    const dIn = tr.querySelector('[name="bDesc"]');
    const aSel = tr.querySelector('[name="bAcc"]');
    const tSel = tr.querySelector('[name="bType"]');

    const amt = tr.querySelector('[name="bAmt"]');
    const dt = tr.querySelector('[name="bDate"]');
    const catSel = tr.querySelector('[name="bCat"]');
    const tg = tr.querySelector('[name="bTags"]');

    const applyLookupToLine = () => {
      const past = findPastByDescription(dIn.value);
      if (past) {
        dIn.value = past.description || dIn.value;
        dt.value = today();
        amt.value = '';
        aSel.value = past.account && [...aSel.options].some(o => o.value === past.account) ? past.account : '';
        if (past.type && ['expense', 'income', 'transfer'].includes(past.type)) tSel.value = past.type;
        const pastTag = past.tags || past.category || '';
        if (pastTag && !tg.value.trim()) tg.value = pastTag;
        const infCat = past.tagCategory || inferCategoryForTag(pastTag);
        if (infCat) catSel.value = infCat;
      } else {
        const rule = matchRuleForText(dIn.value);
        if (rule) {
          if (rule.account && [...aSel.options].some(o => o.value === rule.account)) aSel.value = rule.account;
          const rTag = rule.category || rule.tags || '';
          if (rTag && !tg.value.trim()) tg.value = rTag;
          const rCat = rule.tagCategory || inferCategoryForTag(rTag);
          if (rCat) catSel.value = rCat;
        }
      }
    };

    dIn.addEventListener('change', applyLookupToLine);
    tg.addEventListener('change', () => {
      const inf = inferCategoryForTag(tg.value);
      if (inf && !catSel.value) catSel.value = inf;
    });
  };
  tbody.querySelectorAll('tr').forEach(bindBulkLine);

  $('#addBulkLineBtn').onclick = () => {
    tbody.insertAdjacentHTML('beforeend', makeBulkLine(lineCounter++));
    bindBulkLine(tbody.lastElementChild);
  };
  tbody.addEventListener('click', e => {
    const btn = e.target.closest('[data-del-bulk-line]');
    if (!btn) return;
    if (tbody.children.length <= 1) return toast('Keep at least one line');
    btn.closest('tr').remove();
  });

  $('#bulkTxForm').onsubmit = e => {
    e.preventDefault();
    const trs = [...tbody.querySelectorAll('tr')];
    let savedCount = 0;
    for (const tr of trs) {
      const rowType = tr.querySelector('[name="bType"]').value;
      const rowDesc = tr.querySelector('[name="bDesc"]').value.trim();
      const rowAcc = tr.querySelector('[name="bAcc"]').value;
      const rowTo = '';
      const rowAmt = Number(tr.querySelector('[name="bAmt"]').value);
      const rowDate = tr.querySelector('[name="bDate"]').value || today();
      const rowCat = tr.querySelector('[name="bCat"]').value.trim();
      const rowTags = tr.querySelector('[name="bTags"]').value.trim();
      if (!rowDesc && !(rowAmt > 0)) continue;
      if (!rowDesc || !(rowAmt > 0) || !rowAcc) {
        return toast('Each filled line needs Description, Amount (> 0), and Account');
      }
      if (rowType === 'transfer' && (!rowTo || rowTo === rowAcc)) {
        return toast('Transfer line needs two different accounts');
      }
      const finalCat = rowCat || inferCategoryForTag(rowTags) || (rowType === 'transfer' ? 'Transfers & Card Bills' : '');
      ensureTagsFromString(rowTags, finalCat);
      db.transactions.push({
        id: id(),
        createdAt: Date.now() + savedCount,
        type: rowType,
        amount: rowAmt,
        date: rowDate,
        account: rowAcc,
        to: rowType === 'transfer' ? rowTo : null,
        category: rowTags,
        tags: rowTags,
        tagCategory: finalCat,
        description: rowDesc,
        status: defaultStatus,
        memo: '',
        iou: ''
      });
      savedCount++;
    }
    if (!savedCount) return toast('Enter at least one complete line');
    save(); hide(); toast(`Saved ${savedCount} transaction(s)`);
  };

  // Single transaction wiring
  const form = $('#txForm');
  const desc = form.elements.namedItem('description');
  const amtIn = form.elements.namedItem('amount');
  const dateIn = form.elements.namedItem('date');
  const accSel = form.elements.namedItem('account');
  const catSel = form.elements.namedItem('tagCategory');
  const catIn = form.elements.namedItem('category');
  const suggestions = $('#descriptionSuggestions');

  const applyTxLookup = (txItem) => {
    if (!txItem) return;
    setTxMode(txItem.type || 'expense');
    desc.value = txItem.description || '';
    dateIn.value = today();
    amtIn.value = '';
    accSel.value = txItem.account && [...accSel.options].some(o => o.value === txItem.account) ? txItem.account : '';
    if (txItem.to && [...form.elements.namedItem('to').options].some(o => o.value === txItem.to)) {
      form.elements.namedItem('to').value = txItem.to;
    }
    const pastTag = txItem.tags || txItem.category || '';
    catIn.value = pastTag;
    const infCat = txItem.tagCategory || inferCategoryForTag(pastTag);
    if (infCat) catSel.value = infCat;
  };

  desc.addEventListener('input', () => {
    suggestions.innerHTML = descriptionSuggestionRows(desc.value);
    const rule = matchRuleForText(desc.value);
    if (rule) {
      if (rule.account && [...accSel.options].some(o => o.value === rule.account)) accSel.value = rule.account;
      const rTag = rule.category || rule.tags || '';
      if (rTag && !catIn.value.trim()) catIn.value = rTag;
      const rCat = rule.tagCategory || inferCategoryForTag(rTag);
      if (rCat && !catSel.value) catSel.value = rCat;
    }
  });
  desc.addEventListener('focus', () => suggestions.innerHTML = descriptionSuggestionRows(desc.value));
  desc.addEventListener('change', () => {
    const past = findPastByDescription(desc.value);
    if (past) applyTxLookup(past);
  });
  catIn.addEventListener('change', () => {
    const inf = inferCategoryForTag(catIn.value);
    if (inf && !catSel.value) catSel.value = inf;
  });

  suggestions.addEventListener('mousedown', e => {
    const b = e.target.closest('[data-suggest-tx]');
    if (!b) return;
    e.preventDefault();
    const past = db.transactions.find(x => x.id === b.dataset.suggestTx);
    applyTxLookup(past);
    suggestions.innerHTML = '';
    amtIn.focus();
  });

  document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => setTxMode(b.dataset.mode));
  document.querySelectorAll('.cancel').forEach(b => b.onclick = hide);

  form.onsubmit = e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const tagVal = String(f.get('category') || '').trim();
    const catVal = String(f.get('tagCategory') || '').trim() || inferCategoryForTag(tagVal) || (mode === 'transfer' ? 'Transfers & Card Bills' : '');
    const accVal = String(f.get('account') || '');
    if (!accVal) return toast('Please choose an account');
    const v = {
      type: mode,
      amount: Number(f.get('amount')),
      date: f.get('date') || today(),
      account: accVal,
      to: mode === 'transfer' ? f.get('to') : null,
      category: tagVal,
      tags: tagVal,
      tagCategory: catVal,
      description: String(f.get('description') || '').trim(),
      memo: String(f.get('memo') || ''),
      status: String(f.get('status') || defaultStatus).trim() || defaultStatus,
      iou: String(f.get('iou') || '')
    };
    if (mode === 'transfer' && (!v.to || v.account === v.to)) return toast('Choose two different accounts');
    ensureTagsFromString(v.tags, v.tagCategory);
    db.transactions.push({ id: id(), createdAt: Date.now(), ...v });
    if (f.get('saveRule') === 'on') {
      db.rules.push({
        id: id(),
        name: v.description || v.tags || 'Transaction rule',
        matchText: v.description,
        type: v.type,
        amount: null,
        account: v.account,
        to: v.to,
        category: v.tags,
        tags: v.tags,
        tagCategory: v.tagCategory,
        description: v.description,
        memo: v.memo,
        status: v.status,
        source: 'User'
      });
    }
    save(); hide(); toast('Transaction saved');
  };
}

function setTxMode(v) {
  mode = v;
  document.querySelectorAll('[data-mode]').forEach(b => b.className = `btn ${b.dataset.mode === mode ? '' : 'alt'}`);
  $('#toWrap').style.display = mode === 'transfer' ? 'flex' : 'none';
  $('#categoryWrap').style.display = 'flex';
  $('#catSelectWrap').style.display = 'flex';
  $('#accountLabel').textContent = mode === 'transfer' ? 'From account' : 'Account';
  const catSel = $('#txForm')?.elements?.namedItem('tagCategory');
  if (mode === 'transfer' && catSel && !catSel.value) {
    catSel.value = 'Transfers & Card Bills';
  }
}

/* IOUs & Balance Settlements */
function recalculateIou(iouId) {
  const x = db.ious.find(i => i.id === iouId);
  if (!x) return;
  const linked = db.transactions.filter(t => t.iouId === iouId).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const principal = linked.filter(t => t.iouRole === 'principal');
  if (!principal.length) return;
  x.amount = principal.reduce((s, t) => s + Number(t.amount), 0);
  const paid = linked.filter(t => t.iouRole === 'repayment').reduce((s, t) => s + Number(t.amount), 0);
  x.remaining = Math.max(0, Number((x.amount - paid).toFixed(2)));
  x.settledAmount = Number(paid.toFixed(2));
  let running = 0;
  linked.forEach(t => {
    if (t.iouRole === 'principal') running += Number(t.amount);
    else if (t.iouRole === 'repayment') {
      running = Math.max(0, Number((running - Number(t.amount)).toFixed(2)));
      t.iouBalanceAfter = running;
    }
  });
}

function renderIous() {
  const all = [...db.ious].sort((a, b) => Number(b.remaining > 0) - Number(a.remaining > 0) || Number(b.remaining || 0) - Number(a.remaining || 0) || (b.date || '').localeCompare(a.date || '')),
        open = all.filter(x => Number(x.remaining) > 0),
        row = x => {
          recalculateIou(x.id);
          return `<div class="row iou" data-id="${x.id}">
            <div class="bubble">↔</div>
            <div class="rowmain">
              <div class="rowtitle">${esc(x.person)}${x.helpType ? ` · <span class="badge-cat">${esc(x.helpType)}</span>` : ''}</div>
              <div class="rowsub">${esc(x.description || (x.direction === 'lent' ? 'Lent' : 'Borrowed'))} · ${x.remaining > 0 ? 'Open' : 'Settled'} · Settled: ${money(x.settledAmount || 0, account(x.account)?.currency)}</div>
            </div>
            <b class="amount">${money(x.remaining, account(x.account)?.currency)}</b>
          </div>`;
        };
  $('#iouTop').innerHTML = open.length ? open.slice(0, 5).map(row).join('') : '<div class="empty">No open IOUs.</div>';
  $('#ious').innerHTML = all.length ? all.map(row).join('') : '<div class="empty">No IOUs yet.</div>';
}

function iouDetails(x) {
  if (!x) return;
  recalculateIou(x.id);
  const linked = db.transactions.filter(t => t.iouId === x.id).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const items = linked.length ? linked.map(t => `<div class="row">
    <div class="rowmain">
      <div class="rowtitle">${esc(t.description || t.originalType || t.type)}</div>
      <div class="rowsub">${esc(fmtDate(t.date))} · ${t.iouRole === 'repayment' ? 'Balance Settlement' : 'Principal'} · ${esc(accountName(t.account))}${t.iou ? ' · IOU: ' + esc(t.iou) : ''}</div>
    </div>
    <b class="amount ${t.iouRole === 'repayment' ? 'in' : ''}">${money(t.amount, account(t.account || x.account)?.currency)}</b>
    <button type="button" class="btn alt small" data-edit-iou-tx="${esc(t.id)}" data-parent-iou="${esc(x.id)}">Edit</button>
  </div>`).join('') : '<div class="empty">No linked transactions found.</div>';
  const settled = Number(x.settledAmount ?? (Number(x.amount || 0) - Number(x.remaining || 0)));
  show('IOU Details', `<div class="card" style="box-shadow:none;margin-bottom:12px">
    <div class="account-top">
      <b>${esc(x.person)}</b>
      <span style="display:flex;gap:6px;align-items:center">
        <span class="tag">${esc(x.helpType || (x.direction === 'lent' ? 'Owe me' : 'I owe'))}</span>
        <button type="button" class="btn danger small" data-review-delete-iou="${esc(x.id)}">Delete IOU</button>
      </span>
    </div>
    ${x.description ? `<div class="rowsub">Description: ${esc(x.description)}</div>` : ''}
    <div class="rowsub">Original amount ${money(x.amount, account(x.account)?.currency)} · Settled amount ${money(settled, account(x.account)?.currency)} · Remaining ${money(x.remaining, account(x.account)?.currency)}</div>
  </div>
  <div class="cardhead"><h3 style="margin:0;font-size:13px">Related Transactions</h3>${Number(x.remaining) > 0 ? `<button class="btn small" data-settle-iou="${x.id}">＋ Record Balance Settlement</button>` : ''}</div>
  <div class="list">${items}</div>`);
}

function editIouLinkedTxModal(txId, parentIouId) {
  const t = db.transactions.find(item => item.id === txId);
  const parentIou = db.ious.find(item => item.id === parentIouId);
  if (!t) return;
  show('Edit IOU Transaction', `<form class="form" id="editIouTxForm">
    <div class="field full"><label>Description</label><input name="description" required value="${esc(t.description || '')}"></div>
    <div class="field"><label>Amount</label><input name="amount" type="number" step="0.01" min="0.01" required value="${esc(t.amount ?? '')}"></div>
    <div class="field"><label>Date</label><input name="date" type="date" required value="${esc(t.date || '')}"></div>
    <div class="field"><label>Account</label><select name="account">${options(t.account, true)}</select></div>
    <div class="field"><label>Role</label><select name="iouRole"><option value="principal" ${t.iouRole === 'principal' ? 'selected' : ''}>Principal</option><option value="repayment" ${t.iouRole === 'repayment' ? 'selected' : ''}>Balance Settlement</option></select></div>
    <div class="field"><label>IOU Label / Reference</label><input name="iou" value="${esc(t.iou || '')}"></div>
    <div class="field"><label>Status</label><input name="status" value="${esc(t.status || 'Cleared')}"></div>
    <div class="field full"><label>Memo</label><input name="memo" value="${esc(t.memo || '')}"></div>
    <div class="actions field full">
      <button type="button" class="btn alt" id="cancelEditIouTxBtn">Back to IOU</button>
      <button type="submit" class="btn">Save Transaction</button>
    </div>
  </form>`);
  $('#cancelEditIouTxBtn').onclick = () => parentIou ? iouDetails(parentIou) : hide();
  $('#editIouTxForm').onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const nextDesc = String(f.get('description') || '').trim();
    const nextAmt = Number(f.get('amount'));
    const nextDate = String(f.get('date') || '').trim();
    const nextAcc = String(f.get('account') || '');
    const nextRole = String(f.get('iouRole') || t.iouRole || 'principal');
    const nextIou = String(f.get('iou') || '').trim();
    const nextStatus = String(f.get('status') || 'Cleared').trim() || 'Cleared';
    const nextMemo = String(f.get('memo') || '').trim();
    if (!nextDesc || !(nextAmt > 0) || !nextDate) return toast('Description, Amount, and Date are required');
    t.description = nextDesc;
    t.amount = nextAmt;
    t.date = nextDate;
    t.account = nextAcc;
    t.iouRole = nextRole;
    t.type = nextRole === 'repayment' ? 'settlement' : (parentIou?.direction === 'borrowed' ? 'income' : 'expense');
    t.iou = nextIou;
    t.status = nextStatus;
    t.memo = nextMemo;
    t.updatedAt = Date.now();
    if (t.source === 'Buxfer' || t.source === 'Reconciliation') {
      const isInflow = nextRole === 'repayment' ? (parentIou?.direction !== 'borrowed') : (parentIou?.direction === 'borrowed');
      t.sourceAmount = (isInflow ? 1 : -1) * nextAmt;
    }
    rebuildIousFromTransactions();
    await save();
    toast('IOU transaction updated');
    const refreshed = db.ious.find(item => item.id === parentIouId) || db.ious.find(item => item.person.toLowerCase() === canonicalIouKey(t).toLowerCase());
    if (refreshed) iouDetails(refreshed);
    else hide();
  };
}

function reviewDeleteIouModal(iouId) {
  const x = db.ious.find(item => item.id === iouId);
  if (!x) return;
  recalculateIou(x.id);
  const linked = db.transactions.filter(t => t.iouId === x.id).sort((a, b) => (a.date || '').localeCompare(b.date || ''));

  // Calculate exact account balance impact when these linked transactions are removed
  const accImpactMap = new Map();
  for (const t of linked) {
    if (!t.account) continue;
    const delta = txAccountDelta(t, t.account);
    accImpactMap.set(t.account, (accImpactMap.get(t.account) || 0) + delta);
  }

  const accPreviewRows = [...accImpactMap.entries()].map(([accId, netTxDelta]) => {
    const accObj = account(accId);
    if (!accObj || isNoAccount(accObj)) return '';
    const curBal = balance(accObj);
    const afterBal = Number((curBal - netTxDelta).toFixed(2));
    const adj = Number((-netTxDelta).toFixed(2));
    return `<div class="row">
      <div class="rowmain">
        <div class="rowtitle">${esc(accObj.name)}</div>
        <div class="rowsub">Current: ${money(curBal, accObj.currency)} → After Deletion: <b>${money(afterBal, accObj.currency)}</b></div>
      </div>
      <b class="amount ${adj >= 0 ? 'in' : 'out'}">${adj >= 0 ? '+' : '−'}${money(Math.abs(adj), accObj.currency)}</b>
    </div>`;
  }).filter(Boolean).join('') || '<div class="muted">No active account balance changes.</div>';

  const txReviewRows = linked.map(t => `<div class="row">
    <div class="rowmain">
      <div class="rowtitle">${esc(t.description || t.type)}</div>
      <div class="rowsub">${esc(fmtDate(t.date))} · ${t.iouRole === 'repayment' ? 'Balance Settlement' : 'Principal'} · ${esc(accountName(t.account))}</div>
    </div>
    <b class="amount">${money(t.amount, account(t.account)?.currency)}</b>
  </div>`).join('') || '<div class="empty">No linked transactions.</div>';

  show('Review Before Deleting IOU', `
    <p class="note" style="background:#fff6f5;color:#7a271f;border:1px solid #f2c7c2">
      Review all linked transactions for <b>${esc(x.person)}</b> below. Confirming will delete this IOU and all <b>${linked.length}</b> linked transaction(s), automatically adjusting the affected account balances as shown.
    </p>
    <div class="section-title">Account Balance Adjustments Upon Deletion</div>
    <div class="list" style="margin-bottom:12px">${accPreviewRows}</div>
    <div class="section-title">Linked Transactions to Be Deleted (${linked.length})</div>
    <div class="list" style="max-height:220px;overflow:auto;margin-bottom:12px">${txReviewRows}</div>
    <div class="actions">
      <button type="button" class="btn alt" id="cancelDeleteIouBtn">Cancel</button>
      <button type="button" class="btn danger" id="confirmDeleteIouBtn">Confirm Delete &amp; Adjust Accounts</button>
    </div>
  `, true);

  $('#cancelDeleteIouBtn').onclick = () => iouDetails(x);
  $('#confirmDeleteIouBtn').onclick = async () => {
    const delTs = Date.now();
    recordDeletedTxKeys(linked, delTs);
    db.transactions = db.transactions.filter(t => t.iouId !== x.id);
    db.ious = db.ious.filter(item => item.id !== x.id);
    await save();
    hide();
    toast(`Deleted IOU “${x.person}” and adjusted account balances`);
  };
}

function iouForm() {
  if (!db.accounts.filter(isActiveDisplayAccount).length) { toast('Add an active account first'); accountForm(); return; }
  let dir = 'lent';
  show('Track An IOU', `<div class="tabs"><button class="btn" data-dir="lent">Owe me</button><button class="btn alt" data-dir="borrowed">I owe</button></div>
    <form class="form" id="iouForm">
      <div class="field"><label>Payee / Person</label><input name="person" required placeholder="Friend or family name"></div>
      <div class="field"><label>Help category</label><select name="helpType"><option value="Family Help">Family Help</option><option value="Friend Help">Friend Help</option><option value="Others Help">Others Help</option></select></div>
      <div class="field full"><label>Description</label><input name="description" required placeholder="Reason or purpose for IOU"></div>
      <div class="field"><label>Amount</label><input name="amount" type="number" min="0.01" step="0.01" required></div>
      <div class="field"><label>Date</label><input name="date" type="date" value="${today()}"></div>
      <div class="field full"><label>Account</label><select name="account">${options()}</select></div>
      <div class="actions field full"><button type="button" class="btn alt cancel">Cancel</button><button class="btn">Save IOU</button></div>
    </form>`);
  document.querySelectorAll('[data-dir]').forEach(b => b.onclick = () => { dir = b.dataset.dir; document.querySelectorAll('[data-dir]').forEach(x => x.className = `btn ${x.dataset.dir === dir ? '' : 'alt'}`); });
  $('.cancel').onclick = hide;
  $('#iouForm').onsubmit = e => {
    e.preventDefault();
    let f = new FormData(e.target),
        amt = Number(f.get('amount')),
        a = f.get('account'),
        person = f.get('person').trim(),
        helpType = f.get('helpType'),
        customDesc = f.get('description').trim(),
        date = f.get('date') || today();
    const debt = { id: id(), direction: dir, person, helpType, description: customDesc, amount: amt, remaining: amt, settledAmount: 0, account: a, date };
    db.ious.push(debt);
    ensureTagsFromString(helpType, 'Help & IOUs');
    db.transactions.push({
      id: id(),
      createdAt: Date.now(),
      iouId: debt.id,
      iouRole: 'principal',
      type: dir === 'lent' ? 'expense' : 'income',
      amount: amt,
      date,
      account: a,
      category: helpType,
      tags: helpType,
      tagCategory: 'Help & IOUs',
      description: customDesc || ((dir === 'lent' ? 'Lent to ' : 'Borrowed from ') + person),
      iou: `${person}: ${amt.toLocaleString('en-IN')}`,
      linkedIou: true,
      originalType: dir === 'lent' ? 'Paid for friend' : 'Borrowed loan',
      status: db.settings?.defaultStatus || 'Cleared'
    });
    save(); hide(); toast('IOU saved');
  };
}

function settle(x) {
  show('Record Balance Settlement', `<p class="muted">${esc(x.person)} · remaining ${money(x.remaining, account(x.account)?.currency)}</p>
    <form class="form" id="settleForm">
      <div class="field"><label>Settlement amount</label><input name="amount" type="number" min="0.01" max="${x.remaining}" step="0.01" required value="${x.remaining}"></div>
      <div class="field"><label>Settlement date</label><input name="date" type="date" value="${today()}"></div>
      <div class="field"><label>Help category</label><select name="helpType"><option value="Family Help" ${x.helpType === 'Family Help' ? 'selected' : ''}>Family Help</option><option value="Friend Help" ${x.helpType === 'Friend Help' ? 'selected' : ''}>Friend Help</option><option value="Others Help" ${x.helpType === 'Others Help' ? 'selected' : ''}>Others Help</option></select></div>
      <div class="field"><label>Payee</label><input name="payee" value="${esc(x.person)}" required></div>
      <div class="field full"><label>Description (starts with Balance Settlement -)</label><input name="description" required value="Balance Settlement - ${esc(x.person)}"></div>
      <div class="field full"><label>Account</label><select name="account">${options(x.account, true)}</select></div>
      <div class="actions field full"><button type="button" class="btn alt cancel">Cancel</button><button class="btn">Save Settlement</button></div>
    </form>`);
  $('.cancel').onclick = hide;
  const amtField = $('#settleForm').elements.namedItem('amount');
  const descField = $('#settleForm').elements.namedItem('description');
  const payeeField = $('#settleForm').elements.namedItem('payee');
  const syncDesc = () => {
    const p = payeeField.value.trim() || x.person;
    const a = Number(amtField.value || 0);
    descField.value = `Balance Settlement - ${p}${a > 0 ? ` (${money(a, account(x.account)?.currency || 'INR')})` : ''}`;
  };
  amtField.addEventListener('input', syncDesc);
  payeeField.addEventListener('input', syncDesc);

  $('#settleForm').onsubmit = e => {
    e.preventDefault();
    let f = new FormData(e.target),
        n = Number(f.get('amount')),
        accId = f.get('account') || x.account,
        payee = f.get('payee').trim() || x.person,
        rawDesc = f.get('description').trim();
    if (n > x.remaining) return toast('Amount exceeds remaining balance');
    const finalDesc = /^balance\s*settlement/i.test(rawDesc) ? rawDesc : `Balance Settlement - ${payee} - ${rawDesc}`;
    const remaining = Number((x.remaining - n).toFixed(2)), date = f.get('date') || today();
    const cur = account(accId)?.currency || 'INR';
    ensureTagsFromString('Balance settlement', 'Help & IOUs');
    db.transactions.push({
      id: id(),
      createdAt: Date.now(),
      iouId: x.id,
      iouRole: 'repayment',
      type: 'settlement',
      amount: n,
      date,
      account: accId,
      category: 'Balance settlement',
      tags: 'Balance settlement',
      tagCategory: 'Help & IOUs',
      description: finalDesc,
      iou: `${payee}: ${n.toLocaleString('en-IN')}`,
      linkedIou: true,
      originalType: 'Settlement',
      status: 'Cleared',
      memo: remaining ? `IOU: ${payee} · Settled: ${money(n, cur)} · Remaining: ${money(remaining, cur)}` : `IOU: ${payee} · Settled: ${money(n, cur)} · Final settlement`
    });
    recalculateIou(x.id);
    save(); iouDetails(x); toast('Balance settlement recorded');
  };
}

function recordDeletedTxKeys(txList, deletedAt = Date.now()) {
  db.deletedTxIds ??= {};
  for (const item of (txList || [])) {
    if (!item) continue;
    const keys = new Set();
    if (item.id) keys.add(`id:${String(item.id).trim()}`);
    keys.add(txIdentityKey(item));
    for (const k of keys) {
      if (k) db.deletedTxIds[k] = Math.max(Number(db.deletedTxIds[k] || 0), Number(deletedAt || Date.now()));
    }
  }
}

async function deleteTx(t) {
  if (!t) return;
  const linked = t.iouRole === 'principal';
  const ok = await appConfirm('Delete Transaction', linked ? 'Delete this IOU principal and all linked settlements?' : `Delete “${t.description || t.category || t.type}”?`, 'Delete', true);
  if (!ok) return;
  const delTs = Date.now();
  if (linked) {
    const removed = db.transactions.filter(x => x.iouId === t.iouId);
    recordDeletedTxKeys(removed, delTs);
    db.transactions = db.transactions.filter(x => x.iouId !== t.iouId);
    db.ious = db.ious.filter(x => x.id !== t.iouId);
  } else {
    recordDeletedTxKeys([t], delTs);
    const targetKey = txIdentityKey(t);
    db.transactions = db.transactions.filter(x => txIdentityKey(x) !== targetKey);
    if (t.iouId) recalculateIou(t.iouId);
  }
  if (editingTxId === t.id) editingTxId = null;
  save(); toast('Transaction deleted');
}

async function deleteAccount(a) {
  if (!a || isNoAccount(a)) return;
  if (db.transactions.some(t => t.account === a.id || t.to === a.id)) return toast('This account has transactions. Move or delete those transactions first.');
  const ok = await appConfirm('Delete Account', `Delete Account “${a.name}”?`, 'Delete', true);
  if (!ok) return;
  db.accounts = db.accounts.filter(x => x.id !== a.id);
  save(); toast('Account deleted');
}

/* Date Presets & Reports with Expense/Income Toggle & Hover Tooltips */
function dateString(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function computePeriodRange(p, customFrom = '', customTo = '') {
  const now = new Date(), end = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 29), to = end;
  const q = Math.floor(end.getMonth() / 3) * 3;
  if (p === 'last-7-days') {
    start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 6);
  } else if (p === 'last-week') {
    const dow = end.getDay();
    const lastSat = new Date(end.getFullYear(), end.getMonth(), end.getDate() - dow - 1);
    start = new Date(lastSat.getFullYear(), lastSat.getMonth(), lastSat.getDate() - 6);
    to = lastSat;
  } else if (p === 'recent' || p === 'last-30-days') {
    start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 29);
  } else if (p === 'last-month') {
    start = new Date(end.getFullYear(), end.getMonth() - 1, 1);
    to = new Date(end.getFullYear(), end.getMonth(), 0);
  } else if (p === 'last-3-months') {
    start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 89);
  } else if (p === 'last-3-calendar-months') {
    start = new Date(end.getFullYear(), end.getMonth() - 3, 1);
    to = new Date(end.getFullYear(), end.getMonth(), 0);
  } else if (p === 'month' || p === 'this-month') {
    start = new Date(end.getFullYear(), end.getMonth(), 1);
  } else if (p === 'quarter' || p === 'this-quarter') {
    start = new Date(end.getFullYear(), q, 1);
  } else if (p === 'last-quarter') {
    start = new Date(end.getFullYear(), q - 3, 1);
    to = new Date(end.getFullYear(), q, 0);
  } else if (p === '6-months' || p === 'last-6-months') {
    start = new Date(end.getFullYear(), end.getMonth() - 5, 1);
  } else if (p === '12-months' || p === 'last-12-months') {
    start = new Date(end.getFullYear(), end.getMonth() - 11, 1);
  } else if (p === 'year-to-date') {
    start = new Date(end.getFullYear(), 0, 1);
  } else if (p === 'last-year') {
    start = new Date(end.getFullYear() - 1, 0, 1);
    to = new Date(end.getFullYear() - 1, 11, 31);
  } else if (p === 'custom') {
    if (customFrom) start = new Date(customFrom + 'T00:00:00');
    if (customTo) to = new Date(customTo + 'T00:00:00');
    if (start > to) [start, to] = [to, start];
  }
  return { start: dateString(start), end: dateString(to) };
}

function reportRange() { return computePeriodRange($('#rangePreset').value, $('#reportFrom').value, $('#reportTo').value); }
function dashboardRange() { return computePeriodRange($('#dashboardPreset').value, $('#dashboardFrom').value, $('#dashboardTo').value); }

function bucketKey(date, granularity) {
  const d = new Date(date + 'T00:00:00'), y = d.getFullYear(), m = d.getMonth();
  if (granularity === 'day') return { key: date, label: fmtDate(date).slice(0, 5) };
  if (granularity === 'year') return { key: String(y), label: String(y) };
  if (granularity === 'quarter') { const q = Math.floor(m / 3) + 1; return { key: `${y}-Q${q}`, label: `Q${q} '${String(y).slice(-2)}` }; }
  return { key: `${y}-${String(m + 1).padStart(2, '0')}`, label: new Intl.DateTimeFormat('en-IN', { month: 'short' }).format(d) + (granularity === 'month' && d.getMonth() === 0 ? ` '${String(y).slice(-2)}` : '') };
}
function bucketList(start, end, granularity) {
  let d = new Date(start + 'T00:00:00'), last = new Date(end + 'T00:00:00'), list = [], seen = new Set();
  while (d <= last) {
    const b = bucketKey(dateString(d), granularity);
    if (!seen.has(b.key)) { list.push({ ...b, income: 0, expense: 0 }); seen.add(b.key); }
    if (granularity === 'day') d.setDate(d.getDate() + 1);
    else d = new Date(d.getFullYear(), d.getMonth() + 1, 1);
  }
  return list;
}
function balanceAt(a, date) {
  if (!a || isNoAccount(a)) return 0;
  return Number(a.opening || 0) + db.transactions.reduce((s, t) => {
    if ((t.date || '') > date) return s;
    return s + txAccountDelta(t, a.id) + (t.type === 'transfer' && t.to === a.id ? +Number(t.amount || 0) : 0);
  }, 0);
}
function compactAmount(n, c) {
  try { return new Intl.NumberFormat('en-IN', { style: 'currency', currency: c, notation: 'compact', maximumFractionDigits: 1 }).format(n); }
  catch { return String(n); }
}

function drawReportTrend(buckets, currency, trendMode = 'expense') {
  const canvas = $('#cashFlowChart');
  if (!canvas) return;
  canvas._buckets = buckets;
  canvas._currency = currency;
  canvas._trendMode = trendMode;
  const rect = canvas.getBoundingClientRect(), w = Math.max(260, rect.width || 440), h = Math.max(180, rect.height || 210), dpr = window.devicePixelRatio || 1;
  canvas.width = w * dpr; canvas.height = h * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const left = 52, right = 12, top = 14, bottom = 30, pw = w - left - right, ph = h - top - bottom;
  const vals = buckets.flatMap(b => trendMode === 'income' ? [b.income] : trendMode === 'expense' ? [b.expense] : [b.income, b.expense]);
  const max = Math.max(1, ...vals);
  ctx.font = '10px system-ui'; ctx.textBaseline = 'middle';
  for (let i = 0; i <= 4; i++) {
    const y = top + ph * i / 4, value = max * (1 - i / 4);
    ctx.strokeStyle = '#edf0ed'; ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(w - right, y); ctx.stroke();
    ctx.fillStyle = '#87928b'; ctx.textAlign = 'right'; ctx.fillText(compactAmount(value, currency), left - 6, y);
  }
  const drawSeries = (key, color, fillAlpha) => {
    if (!buckets.length) return;
    ctx.beginPath();
    buckets.forEach((b, i) => {
      const x = left + (buckets.length === 1 ? pw / 2 : pw * i / (buckets.length - 1));
      const y = top + ph - (b[key] / max) * ph;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = color; ctx.lineWidth = 2.2; ctx.stroke();
    if (buckets.length > 1) {
      ctx.lineTo(left + pw, top + ph);
      ctx.lineTo(left, top + ph);
      ctx.closePath();
      ctx.fillStyle = fillAlpha;
      ctx.fill();
    }
    buckets.forEach((b, i) => {
      const x = left + (buckets.length === 1 ? pw / 2 : pw * i / (buckets.length - 1));
      const y = top + ph - (b[key] / max) * ph;
      ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
    });
  };
  if (trendMode === 'expense' || trendMode === 'both') drawSeries('expense', '#d96d61', 'rgba(217,109,97,0.14)');
  if (trendMode === 'income' || trendMode === 'both') drawSeries('income', '#29865e', 'rgba(41,134,94,0.14)');

  buckets.forEach((b, i) => {
    if (buckets.length <= 8 || i === 0 || i === buckets.length - 1 || i % Math.ceil(buckets.length / 6) === 0) {
      const x = left + (buckets.length === 1 ? pw / 2 : pw * i / (buckets.length - 1));
      ctx.fillStyle = '#77847d'; ctx.textAlign = 'center'; ctx.fillText(b.label, x, h - 12);
    }
  });
}

function drawDonut(canvasId, listId, rows, currency, basePalette) {
  const c = $('#' + canvasId), el = $('#' + listId);
  if (!c || !el) return;
  const total = rows.reduce((s, x) => s + x[1], 0);
  const colors = basePalette || ['#d96d61', '#e6935c', '#d9ae58', '#4b7bec', '#29865e', '#8854d0', '#45aaf2'];
  const rect = c.getBoundingClientRect(), dpr = devicePixelRatio || 1, size = Math.max(120, Math.min(rect.width || 150, 150));
  c.width = size * dpr; c.height = size * dpr;
  const ctx = c.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const rOut = size * .43, rIn = size * .26, cx = size / 2, cy = size / 2;
  c._slices = [];
  let a = -Math.PI / 2;
  if (!total) {
    ctx.beginPath(); ctx.arc(cx, cy, rOut, 0, Math.PI * 2); ctx.arc(cx, cy, rIn, 0, Math.PI * 2, true); ctx.fillStyle = '#edf1ee'; ctx.fill();
    c.title = 'No entries in selected period';
  } else {
    rows.forEach((r, i) => {
      const da = r[1] / total * Math.PI * 2;
      const col = colors[i % colors.length];
      ctx.beginPath();
      ctx.arc(cx, cy, rOut, a, a + da);
      ctx.arc(cx, cy, rIn, a + da, a, true);
      ctx.closePath();
      ctx.fillStyle = col;
      ctx.fill();
      c._slices.push({ start: a, end: a + da, label: r[0], amount: r[1], pct: (100 * r[1] / total).toFixed(1), currency });
      a += da;
    });
    c.title = `Total: ${money(total, currency)} · Hover slice for details`;
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#20312b'; ctx.font = 'bold 11.5px system-ui';
  ctx.fillText(compactAmount(total, currency), cx, cy);
  el.innerHTML = rows.length
    ? rows.map((r, i) => `<div class="donut-row"><span><i class="dot" style="background:${colors[i % colors.length]}"></i>${esc(r[0])}</span><b>${money(r[1], currency)} · ${(total ? (100 * r[1] / total).toFixed(1) : 0)}%</b></div>`).join('')
    : '<div class="empty">No data in this period.</div>';
}

function renderReports() {
  const currencySelect = $('#reportCurrency');
  if (!currencySelect) return;
  const accountSelect = $('#reportAccount'), catSelect = $('#reportCategory'), tagSelect = $('#reportTag');
  const oldAccount = accountSelect?.value || '', oldCat = catSelect?.value || '', oldTag = tagSelect?.value || '';

  if (accountSelect) {
    accountSelect.innerHTML = '<option value="">All accounts</option>' + db.accounts.filter(a => !isIciciCreditCard(a) && !isNoAccount(a)).map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join('');
    accountSelect.value = oldAccount;
  }
  if (catSelect) {
    catSelect.innerHTML = '<option value="">All categories</option><option value="__UNCATEGORIZED__">Uncategorized</option>' + allCategoryNames().map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    catSelect.value = oldCat;
  }
  if (tagSelect) {
    tagSelect.innerHTML = '<option value="">All tags</option><option value="__UNTAGGED__">Untagged</option>' + tagNames().map(([name]) => `<option value="${esc(name)}">${esc(name)}</option>`).join('');
    tagSelect.value = oldTag;
  }

  const reportAccount = accountSelect?.value || '', reportCategory = catSelect?.value || '', reportTag = tagSelect?.value || '';
  const currencies = [...new Set(db.accounts.map(a => a.currency || 'INR'))];
  const selected = currencies.includes(currencySelect.value) ? currencySelect.value : (currencies.includes('INR') ? 'INR' : currencies[0] || 'INR');
  currencySelect.innerHTML = currencies.map(c => `<option value="${esc(c)}" ${c === selected ? 'selected' : ''}>${esc(c)}</option>`).join('') || '<option value="INR">INR</option>';

  const range = reportRange(), currency = currencySelect.value || 'INR', granularity = $('#granularity').value;
  const tx = db.transactions.filter(t => {
    if ((t.date || '') < range.start || (t.date || '') > range.end) return false;
    if ((account(t.account)?.currency || t.sourceCurrency || 'INR') !== currency) return false;
    if (reportAccount && t.account !== reportAccount) return false;
    const catVal = String(t.tagCategory || '').trim();
    if (reportCategory === '__UNCATEGORIZED__' && catVal) return false;
    if (reportCategory && reportCategory !== '__UNCATEGORIZED__' && catVal !== reportCategory) return false;
    const tTags = String(t.tags || t.category || '').split(',').map(x => x.trim()).filter(Boolean);
    if (reportTag === '__UNTAGGED__' && tTags.length > 0) return false;
    if (reportTag && reportTag !== '__UNTAGGED__' && !tTags.includes(reportTag)) return false;
    return true;
  });

  const cashFlowTx = tx.filter(t => !isIouOrSettlementTx(t));
  const inc = cashFlowTx.filter(t => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0);
  const exp = cashFlowTx.filter(t => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0) - cashFlowTx.filter(t => t.type === 'refund').reduce((s, t) => s + Number(t.amount), 0);
  const netVal = inc - exp;
  const savRate = inc > 0 ? ((netVal / inc) * 100).toFixed(1) : '0.0';
  const daysSpan = Math.max(1, Math.round((new Date(range.end + 'T00:00:00') - new Date(range.start + 'T00:00:00')) / 86400000) + 1);
  const ending = db.accounts.filter(a => isActiveDisplayAccount(a) && (a.currency || 'INR') === currency && (!reportAccount || a.id === reportAccount)).reduce((s, a) => s + balanceAt(a, range.end), 0);

  $('#reportIncome').textContent = money(inc, currency);
  $('#reportExpenses').textContent = money(exp, currency);
  $('#reportNet').textContent = money(netVal, currency);
  if ($('#reportSavingsRate')) $('#reportSavingsRate').textContent = `${savRate}% savings rate`;
  if ($('#reportAvgDaily')) $('#reportAvgDaily').textContent = money(exp / daysSpan, currency);
  if ($('#reportEndBalanceFoot')) $('#reportEndBalanceFoot').textContent = `Period end balance: ${maskedAccountMoney(ending, currency)}`;
  $('#reportPeriodLabel').textContent = `${fmtDate(range.start)} — ${fmtDate(range.end)} · ${currency}`;

  // Toggle button states
  document.querySelectorAll('[data-rep-trend-mode]').forEach(b => b.className = `btn small ${b.dataset.repTrendMode === repTrendMode ? '' : 'alt'}`);
  document.querySelectorAll('[data-rep-donut-mode]').forEach(b => b.className = `btn small ${b.dataset.repDonutMode === repDonutMode ? '' : 'alt'}`);
  document.querySelectorAll('[data-rep-table-mode]').forEach(b => b.className = `btn small ${b.dataset.repTableMode === repTableMode ? '' : 'alt'}`);

  if ($('#repTrendLegend')) {
    $('#repTrendLegend').innerHTML = repTrendMode === 'expense'
      ? '<span><i class="dot" style="background:#d96d61"></i>Expenses</span>'
      : repTrendMode === 'income'
        ? '<span><i class="dot" style="background:#29865e"></i>Income</span>'
        : '<span><i class="dot" style="background:#d96d61"></i>Expenses</span><span><i class="dot" style="background:#29865e"></i>Income</span>';
  }

  const buckets = bucketList(range.start, range.end, granularity);
  cashFlowTx.forEach(t => {
    if (t.type !== 'income' && t.type !== 'expense' && t.type !== 'refund') return;
    const k = bucketKey(t.date, granularity).key, b = buckets.find(x => x.key === k);
    if (b) b[t.type === 'refund' ? 'expense' : t.type] += (t.type === 'refund' ? -1 : 1) * Number(t.amount);
  });
  drawReportTrend(buckets, currency, repTrendMode);

  const expByTag = {}, incByTag = {}, expByCat = {};
  cashFlowTx.forEach(t => {
    const tagK = t.tags || t.category || 'Untagged';
    const catK = t.tagCategory || 'Uncategorized';
    if (t.type === 'expense' || t.type === 'refund') {
      const delta = (t.type === 'refund' ? -1 : 1) * Number(t.amount);
      expByTag[tagK] = (expByTag[tagK] || 0) + delta;
      expByCat[catK] = (expByCat[catK] || 0) + delta;
    } else if (t.type === 'income') {
      incByTag[tagK] = (incByTag[tagK] || 0) + Number(t.amount);
    }
  });

  const donutSource = repDonutMode === 'income' ? incByTag : expByTag;
  const donutRows = Object.entries(donutSource).sort((a, b) => b[1] - a[1]);
  drawDonut('reportExpenseDonut', 'reportDonutLegend', donutRows.slice(0, 7), currency, repDonutMode === 'income' ? ['#29865e', '#4bb583', '#7cd1a8', '#38ada9', '#079992', '#78e08f', '#218c74'] : ['#d96d61', '#e6935c', '#d9ae58', '#4b7bec', '#8854d0', '#45aaf2', '#a55eea']);

  const tableSource = repTableMode === 'income' ? incByTag : expByTag;
  const tableRows = Object.entries(tableSource).sort((a, b) => b[1] - a[1]);
  const tableTotal = tableRows.reduce((s, x) => s + Math.max(0, x[1]), 0);
  $('#expenseBreakdown').innerHTML = tableRows.length
    ? `<table class="rep-table"><thead><tr><th>Tag</th><th class="num">Amount</th><th class="num">% Usage</th></tr></thead><tbody>${
        tableRows.map(([name, n]) => {
          const pct = tableTotal > 0 ? ((n / tableTotal) * 100).toFixed(1) : '0.0';
          return `<tr><td><span class="badge-tag">${esc(name)}</span></td><td class="num">${money(n, currency)}</td><td class="num"><b>${pct}%</b></td></tr>`;
        }).join('')
      }</tbody></table>`
    : '<div class="empty">No entries in this range.</div>';

  const catSorted = Object.entries(expByCat).sort((a, b) => b[1] - a[1]);
  const catTotal = catSorted.reduce((s, x) => s + Math.max(0, x[1]), 0);
  if ($('#categorySummaryTable')) {
    $('#categorySummaryTable').innerHTML = catSorted.length
      ? `<table class="rep-table"><thead><tr><th>Category</th><th class="num">Expense</th><th class="num">% Share</th></tr></thead><tbody>${
          catSorted.map(([cName, val]) => `<tr><td><span class="badge-cat">${esc(cName)}</span></td><td class="num">${money(val, currency)}</td><td class="num">${catTotal > 0 ? ((val / catTotal) * 100).toFixed(1) : '0.0'}%</td></tr>`).join('')
        }</tbody></table>`
      : '<div class="empty">No category expenses in range.</div>';
  }

  const duration = Math.max(1, Math.round((new Date(range.end + 'T00:00:00') - new Date(range.start + 'T00:00:00')) / 86400000) + 1),
        prevEnd = new Date(new Date(range.start + 'T00:00:00').getTime() - 86400000),
        prevStart = new Date(prevEnd.getTime() - (duration - 1) * 86400000),
        prior = {};
  db.transactions.filter(t => !isIouOrSettlementTx(t) && t.type === 'expense' && (t.date || '') >= dateString(prevStart) && (t.date || '') <= dateString(prevEnd) && (account(t.account)?.currency || 'INR') === currency)
    .forEach(t => prior[t.tags || t.category || 'Untagged'] = (prior[t.tags || t.category || 'Untagged'] || 0) + Number(t.amount));
  const moverNames = new Set([...Object.keys(expByTag), ...Object.keys(prior)]),
        movers = [...moverNames].map(name => ({ name, change: (expByTag[name] || 0) - (prior[name] || 0) })).sort((a, b) => Math.abs(b.change) - Math.abs(a.change)).slice(0, 5);
  $('#topMovers').innerHTML = movers.length
    ? movers.map(m => `<div class="row"><div class="rowmain"><div class="rowtitle">${esc(m.name)}</div></div><b class="${m.change > 0 ? 'out' : 'in'}">${m.change > 0 ? '+' : ''}${money(m.change, currency)}</b></div>`).join('')
    : '<div class="empty">No tag changes to compare.</div>';

  const activeRows = db.accounts.filter(a => isActiveDisplayAccount(a) && (a.currency || 'INR') === currency && (!reportAccount || a.id === reportAccount));
  const allocTotal = activeRows.reduce((s, a) => s + Math.abs(balanceAt(a, range.end)), 0);
  $('#balanceAllocation').innerHTML = activeRows.length
    ? `<table class="rep-table"><thead><tr><th>Account</th><th class="num">Balance</th><th class="num">% Share</th></tr></thead><tbody>${
        activeRows.map(a => {
          const val = balanceAt(a, range.end);
          const pct = allocTotal > 0 ? ((Math.abs(val) / allocTotal) * 100).toFixed(1) : '0.0';
          return `<tr><td>${esc(a.name)}</td><td class="num ${val < 0 ? 'out' : 'in'}">${maskedAccountMoney(val, currency)}</td><td class="num">${pct}%</td></tr>`;
        }).join('')
      }</tbody></table>`
    : '<div class="empty">No active accounts in this currency.</div>';
}

/* Dashboard rendering + Paging */
function dashboardCurrencyOptions() {
  const el = $('#dashboardCurrency');
  if (!el) return 'INR';
  const currencies = [...new Set(db.accounts.map(a => a.currency || 'INR'))],
        preferred = db.settings?.defaultCurrency || 'INR',
        selected = currencies.includes(el.value) ? el.value : (currencies.includes(preferred) ? preferred : (currencies.includes('INR') ? 'INR' : currencies[0] || 'INR'));
  el.innerHTML = currencies.map(c => `<option value="${esc(c)}" ${c === selected ? 'selected' : ''}>${esc(c)}</option>`).join('') || '<option value="INR">INR</option>';
  return el.value || 'INR';
}
function flowIntoBucket(b, t) {
  if (isIouOrSettlementTx(t)) return;
  if (t.type === 'income') b.income += Number(t.amount);
  else if (t.type === 'expense') b.expense += Number(t.amount);
  else if (t.type === 'refund') b.expense -= Number(t.amount);
}
function dailyBuckets(start, end) {
  const out = [];
  for (let d = new Date(start + 'T00:00:00'), last = new Date(end + 'T00:00:00'); d <= last; d.setDate(d.getDate() + 1)) {
    out.push({ key: dateString(d), label: new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric' }).format(d), income: 0, expense: 0 });
  }
  return out;
}
function drawDashboardBars(id, buckets, currency, diverging = false) {
  const canvas = $('#' + id);
  if (!canvas) return;
  canvas._buckets = buckets; canvas._currency = currency; canvas._diverging = diverging;
  const rect = canvas.getBoundingClientRect(), w = Math.max(260, rect.width || 440), h = Math.max(170, rect.height || 205), dpr = window.devicePixelRatio || 1;
  canvas.width = w * dpr; canvas.height = h * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const left = 48, right = 8, top = 12, bottom = 34, pw = w - left - right, ph = h - top - bottom,
        max = Math.max(1, ...buckets.flatMap(b => [Math.max(0, b.income), Math.max(0, b.expense)])),
        slot = pw / Math.max(1, buckets.length), bw = Math.min(18, slot * .28), zero = top + ph / 2;
  ctx.font = '9px system-ui'; ctx.textBaseline = 'middle';
  for (let i = 0; i <= 4; i++) {
    const y = top + ph * i / 4, value = diverging ? max * (1 - i / 2) : max * (1 - i / 4);
    ctx.strokeStyle = '#edf0ed'; ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(w - right, y); ctx.stroke();
    ctx.fillStyle = '#87928b'; ctx.textAlign = 'right'; ctx.fillText(compactAmount(value, currency), left - 5, y);
  }
  buckets.forEach((v, i) => {
    const cx = left + slot * (i + .5), hi = (diverging ? ph / 2 : ph) * Math.max(0, v.income) / max, he = (diverging ? ph / 2 : ph) * Math.max(0, v.expense) / max;
    ctx.fillStyle = '#29865e'; ctx.fillRect(diverging ? cx - bw / 2 : cx - bw - 2, diverging ? zero - hi : top + ph - hi, bw, hi);
    ctx.fillStyle = '#d96d61'; ctx.fillRect(diverging ? cx - bw / 2 : cx + 2, diverging ? zero : top + ph - he, bw, he);
    if (buckets.length <= 9 || i === 0 || i === buckets.length - 1 || i % Math.max(1, Math.ceil(48 / slot)) === 0) {
      ctx.fillStyle = '#77847d'; ctx.textAlign = 'center';
      ctx.fillText(v.key?.length === 10 && buckets.length > 15 ? String(Number(v.key.slice(-2))) : v.label, cx, h - 14);
    }
  });
}
function drawYoYChart(labels, current, lastYear, currency) {
  const canvas = $('#dashboardYoYChart');
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect(), w = Math.max(260, rect.width || 440), h = Math.max(170, rect.height || 205), dpr = window.devicePixelRatio || 1;
  canvas.width = w * dpr; canvas.height = h * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const left = 50, right = 9, top = 12, bottom = 30, pw = w - left - right, ph = h - top - bottom,
        min = Math.min(0, ...current, ...lastYear), max = Math.max(1, ...current, ...lastYear), span = max - min;
  ctx.font = '9px system-ui'; ctx.textBaseline = 'middle';
  for (let i = 0; i <= 4; i++) {
    const y = top + ph * i / 4, value = max - span * i / 4;
    ctx.strokeStyle = '#edf0ed'; ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(w - right, y); ctx.stroke();
    ctx.fillStyle = '#87928b'; ctx.textAlign = 'right'; ctx.fillText(compactAmount(value, currency), left - 5, y);
  }
  const draw = (values, color) => {
    ctx.beginPath();
    values.forEach((v, i) => {
      const x = left + pw * i / Math.max(1, values.length - 1), y = top + ph - (v - min) / span * ph;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke();
  };
  draw(lastYear, '#d96d61'); draw(current, '#29865e');
  const slot = pw / Math.max(1, labels.length - 1), skip = Math.max(1, Math.ceil(labels.length / 6), Math.ceil(48 / slot));
  labels.forEach((label, i) => {
    if (i % skip === 0 || i === labels.length - 1) {
      const x = left + pw * i / Math.max(1, labels.length - 1);
      ctx.fillStyle = '#77847d'; ctx.textAlign = 'center'; ctx.fillText(label, x, h - 12);
    }
  });
}
function categoryTotals(txs, type) {
  const m = new Map();
  txs.filter(t => !isIouOrSettlementTx(t) && t.type === type).forEach(t => {
    const n = Number(t.amount) || 0, k = String(t.tags || t.category || 'Untagged').split(',')[0].trim() || 'Untagged';
    m.set(k, (m.get(k) || 0) + n);
  });
  return [...m].sort((a, b) => b[1] - a[1]).slice(0, 5);
}
function renderDashboard() {
  const currency = dashboardCurrencyOptions(), range = dashboardRange(), preset = $('#dashboardPreset').value;
  const allCurrency = db.transactions.filter(t => (account(t.account)?.currency || t.sourceCurrency || 'INR') === currency);
  const filtered = allCurrency.filter(t => (t.date || '') >= range.start && (t.date || '') <= range.end);
  const sorted = [...filtered].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  $('#dashboardRangeLabel').textContent = `${fmtDate(range.start)} — ${fmtDate(range.end)} · ${currency}`;
  renderIous();

  const cashFlowFiltered = filtered.filter(t => !isIouOrSettlementTx(t));
  const pIncome = cashFlowFiltered.filter(t => t.type === 'income').reduce((n, t) => n + Number(t.amount || 0), 0),
        pExpense = cashFlowFiltered.filter(t => t.type === 'expense' || t.type === 'refund').reduce((n, t) => n + (t.type === 'refund' ? -1 : 1) * Number(t.amount || 0), 0);
  $('#selectedIncome').textContent = money(pIncome, currency);
  $('#selectedExpenses').textContent = money(pExpense, currency);
  $('#selectedNet').textContent = money(pIncome - pExpense, currency);
  $('#dashboardCustomDates').classList.toggle('show', preset === 'custom');
  $('#dashboardPeriodCaption').textContent = 'Monthly When Range Exceeds 45 Days';
  $('#dashboardTransactionCount').textContent = `${filtered.length.toLocaleString()} matching`;

  // Dashboard Paged Transactions (50/100/150/200, top & bottom)
  const dPages = Math.max(1, Math.ceil(sorted.length / dashTxPageSize));
  dashTxPage = Math.min(dashTxPage, dPages - 1);
  const dStart = dashTxPage * dashTxPageSize;
  const shown = sorted.slice(dStart, dStart + dashTxPageSize);
  $('#dashboardTransactions').innerHTML = shown.length ? txDayMarkup(shown, dStart + 1, true) : '<div class="empty">No transactions in this date range.</div>';
  renderPagerBar($('#dashPagerTop'), dashTxPage, dPages, sorted.length, 'dash', 'transactions');
  renderPagerBar($('#dashPagerBottom'), dashTxPage, dPages, sorted.length, 'dash', 'transactions');

  // Week chart
  const now = new Date(), weekEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate()),
        weekStartSetting = Number(db.settings?.weekStart ?? 0),
        weekOffset = (weekEnd.getDay() - weekStartSetting + 7) % 7,
        weekStart = new Date(weekEnd.getFullYear(), weekEnd.getMonth(), weekEnd.getDate() - weekOffset),
        weekTo = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + 6);
  $('#weekChartTitle').textContent = 'Income And Expenses · ' + new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }).format(weekStart) + ' – ' + new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }).format(weekTo);
  const week = dailyBuckets(dateString(weekStart), dateString(weekTo)), weekMap = new Map(week.map(b => [b.key, b]));
  allCurrency.filter(t => (t.date || '') >= dateString(weekStart) && (t.date || '') <= dateString(weekTo)).forEach(t => {
    const b = weekMap.get(t.date); if (b) flowIntoBucket(b, t);
  });
  drawDashboardBars('dashboardWeekChart', week, currency, false);

  const days = Math.round((new Date(range.end + 'T00:00:00') - new Date(range.start + 'T00:00:00')) / 86400000) + 1;
  const period = days <= 45 ? dailyBuckets(range.start, range.end) : bucketList(range.start, range.end, 'month');
  const periodMap = new Map(period.map(b => [b.key, b]));
  cashFlowFiltered.forEach(t => {
    const key = days <= 45 ? t.date : bucketKey(t.date, 'month').key, b = periodMap.get(key);
    if (b) flowIntoBucket(b, t);
  });
  drawDashboardBars('dashboardPeriodChart', period, currency, false);
  drawDonut('dashboardExpenseDonut', 'dashboardExpenseTop', categoryTotals(filtered, 'expense'), currency, ['#d96d61', '#5b9d7a', '#8fc0a5', '#b4d6c3', '#d6e8dc']);
  drawDonut('dashboardIncomeDonut', 'dashboardIncomeTop', categoryTotals(filtered, 'income'), currency, ['#29865e', '#5b9d7a', '#8fc0a5', '#b4d6c3', '#d6e8dc']);

  const yearStart = new Date(now.getFullYear(), now.getMonth() - 11, 1), yearEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate()),
        year = bucketList(dateString(yearStart), dateString(yearEnd), 'month'), yearMap = new Map(year.map(b => [b.key, b]));
  allCurrency.filter(t => (t.date || '') >= dateString(yearStart) && (t.date || '') <= dateString(yearEnd)).forEach(t => {
    const b = yearMap.get(bucketKey(t.date, 'month').key); if (b) flowIntoBucket(b, t);
  });
  drawDashboardBars('dashboardYearChart', year, currency, true);

  const day = Math.min(now.getDate(), new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate());
  const current = Array(day).fill(0), lastYear = Array(day).fill(0);
  const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`,
        lastStart = `${now.getFullYear() - 1}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  allCurrency.filter(t => !isIouOrSettlementTx(t)).forEach(t => {
    if (t.type !== 'expense' && t.type !== 'refund') return;
    const n = Number(t.amount) * (t.type === 'refund' ? -1 : 1), d = Number((t.date || '').slice(8, 10));
    if (t.date >= monthStart && t.date <= today() && d >= 1 && d <= day) current[d - 1] += n;
    else if (t.date >= lastStart && t.date < `${now.getFullYear() - 1}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(day + 1).padStart(2, '0')}` && d >= 1 && d <= day) lastYear[d - 1] += n;
  });
  $('#dashboardYoYLabel').textContent = `${new Intl.DateTimeFormat('en-IN', { month: 'short', year: 'numeric' }).format(now)} vs ${new Intl.DateTimeFormat('en-IN', { month: 'short', year: 'numeric' }).format(new Date(now.getFullYear() - 1, now.getMonth(), 1))}`;
  drawYoYChart(Array.from({ length: day }, (_, i) => String(i + 1)), current, lastYear, currency);
}

/* Hover Tooltips on Bar, Line & Donut Charts */
function bindChartHover(canvas) {
  if (!canvas || canvas.dataset.hoverBound) return;
  canvas.dataset.hoverBound = '1';
  canvas.addEventListener('mousemove', e => {
    const r = canvas.getBoundingClientRect();
    if (Array.isArray(canvas._slices) && canvas._slices.length) {
      const x = e.clientX - r.left, y = e.clientY - r.top;
      const cx = r.width / 2, cy = r.height / 2;
      const dx = x - cx, dy = y - cy;
      let ang = Math.atan2(dy, dx);
      if (ang < -Math.PI / 2) ang += Math.PI * 2;
      const hit = canvas._slices.find(s => ang >= s.start && ang <= s.end);
      canvas.title = hit ? `${hit.label}: ${money(hit.amount, hit.currency)} (${hit.pct}%)` : canvas.title;
      return;
    }
    const b = canvas._buckets;
    if (!b?.length) return;
    const left = 50, right = 10, slot = Math.max(1, (r.width - left - right) / b.length);
    const idx = Math.max(0, Math.min(b.length - 1, Math.floor((e.clientX - r.left - left) / slot)));
    const item = b[idx];
    const net = (item.income || 0) - (item.expense || 0);
    canvas.title = `${item.label} · Income: ${money(item.income, canvas._currency)} · Expenses: ${money(item.expense, canvas._currency)} · Net: ${money(net, canvas._currency)}`;
  });
}
['dashboardWeekChart', 'dashboardPeriodChart', 'dashboardYearChart', 'cashFlowChart', 'dashboardExpenseDonut', 'dashboardIncomeDonut', 'reportExpenseDonut'].forEach(id => bindChartHover($('#' + id)));

/* Google Drive OAuth & 15-Minute Active Session Sync */
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file',
      DRIVE_FOLDER_NAME = 'AMP_Finance_Data',
      DRIVE_FILENAME = 'AMP - encrypted finance data.json',
      DRIVE_SINGLE_BACKUP_FILENAME = 'AMP - single latest backup.json',
      LEGACY_DRIVE_FILENAME = 'Daybook - encrypted finance data.json',
      DRIVE_ACTIVE_SESSION_MS = 15 * 60 * 1000;

let driveFileId = driveConfig?.fileId || '',
    driveLastModified = '',
    driveSyncing = false,
    driveConnecting = false,
    driveStartupPromptShown = false,
    driveSessionStartedAt = 0,
    driveLastActivityAt = 0,
    driveSessionExpiredNotified = false;

if (driveConfig?.accessToken && Number(driveConfig?.tokenExpiry || 0) > Date.now() + 30000) {
  const savedActivity = Number(driveConfig?.lastActivityAt || 0);
  if (!savedActivity || (Date.now() - savedActivity) <= DRIVE_ACTIVE_SESSION_MS) {
    driveAccessToken = driveConfig.accessToken;
    driveTokenExpiry = Number(driveConfig.tokenExpiry);
    driveSessionStartedAt = Number(driveConfig?.sessionStartedAt || Date.now());
    driveLastActivityAt = savedActivity || Date.now();
  } else {
    driveConfig.accessToken = '';
    driveConfig.tokenExpiry = 0;
  }
}
if (!drivePassphrase && driveConfig?.passphrase) {
  drivePassphrase = driveConfig.passphrase;
}

function touchDriveActivity() {
  if (!driveAccessToken || Date.now() >= Number(driveTokenExpiry || 0)) return;
  const now = Date.now();
  if (driveLastActivityAt && (now - driveLastActivityAt) > DRIVE_ACTIVE_SESSION_MS) {
    expireDriveSession('Session ended after 15 minutes of inactivity.');
    return;
  }
  driveLastActivityAt = now;
  if (!driveSessionStartedAt) driveSessionStartedAt = now;
  driveSessionExpiredNotified = false;
  saveDriveConfig();
}

function expireDriveSession(reason = '15-minute sync session expired. Reconnect Google Drive to continue syncing.') {
  const hadSession = Boolean(driveAccessToken) || Number(driveTokenExpiry || 0) > 0;
  driveAccessToken = '';
  driveTokenExpiry = 0;
  driveSessionStartedAt = 0;
  driveLastActivityAt = 0;
  releaseSingleSessionLock().catch(() => {});
  if (driveConfig) {
    driveConfig.accessToken = '';
    driveConfig.tokenExpiry = 0;
    driveConfig.sessionStartedAt = 0;
    driveConfig.lastActivityAt = 0;
    saveDriveConfig();
  }
  renderDriveStatus();
  if (hadSession && !driveSessionExpiredNotified) {
    driveSessionExpiredNotified = true;
    toast(reason);
  }
}

function checkDriveSessionTimeout() {
  if (!driveAccessToken) return false;
  const now = Date.now();
  if (now >= Number(driveTokenExpiry || 0)) {
    expireDriveSession('Google token expired. Reconnect Google Drive to continue syncing.');
    return true;
  }
  if (driveLastActivityAt && (now - driveLastActivityAt) > DRIVE_ACTIVE_SESSION_MS) {
    expireDriveSession('15-minute sync session expired. Click Connect Google Drive to resume.');
    return true;
  }
  return false;
}

function driveConnected() {
  if (!driveAccessToken || Date.now() >= Number(driveTokenExpiry || 0)) return false;
  if (driveLastActivityAt && (Date.now() - driveLastActivityAt) > DRIVE_ACTIVE_SESSION_MS) {
    return false;
  }
  return true;
}

function formatRemainingSession() {
  if (!driveConnected()) return '';
  const base = driveLastActivityAt || Date.now();
  const remMs = Math.max(0, DRIVE_ACTIVE_SESSION_MS - (Date.now() - base));
  const mins = Math.floor(remMs / 60000);
  const secs = Math.floor((remMs % 60000) / 1000);
  return `${mins}m ${String(secs).padStart(2, '0')}s left in 15m session`;
}

function renderDriveBanner() {
  let banner = $('#driveConnectionBanner');
  const workspace = $('.workspace');
  if (!banner && workspace) {
    banner = document.createElement('div');
    banner.id = 'driveConnectionBanner';
    banner.style.cssText = 'margin:12px 26px 0;padding:10px 14px;border-radius:12px;border:1px solid #cfe3d8;background:#edf7f1;color:#172b26;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;font-size:12px;';
    const mainEl = workspace.querySelector('main.content');
    if (mainEl) workspace.insertBefore(banner, mainEl);
  }
  if (!banner) return;
  if (driveConnected()) {
    const syncLabel = driveConfig?.lastSyncAt ? `Last synced: ${new Date(driveConfig.lastSyncAt).toLocaleString('en-IN')}` : 'Active sync enabled';
    const remText = formatRemainingSession();
    banner.style.borderColor = '#b9dec9';
    banner.style.background = '#edf7f1';
    banner.style.color = '#172b26';
    banner.innerHTML = `<span><b>Connected to Google Drive</b> · ${esc(syncLabel)} · ${esc(remText)}</span>
      <span style="display:flex;gap:8px;align-items:center">
        <button type="button" class="btn alt small" id="bannerSyncNowBtn">Sync Now</button>
        <button type="button" class="btn alt small" id="bannerDriveSetupBtn">Drive Settings</button>
      </span>`;
    $('#bannerSyncNowBtn')?.addEventListener('click', () => {
      touchDriveActivity();
      syncDriveNow('manual').catch(err => toast('Sync error: ' + err.message));
    });
    $('#bannerDriveSetupBtn')?.addEventListener('click', () => cloudPanel());
  } else {
    banner.style.borderColor = '#ebd49d';
    banner.style.background = '#fff9eb';
    banner.style.color = '#59430c';
    banner.innerHTML = `<span><b>Google Drive session not active (15m window)</b> · Connect Google Drive to sync transactions across laptop &amp; mobile</span>
      <button type="button" class="btn small" id="bannerConnectDriveBtn">Connect Google Drive</button>`;
    $('#bannerConnectDriveBtn')?.addEventListener('click', () => cloudPanel());
  }
}

function renderDriveStatus() {
  const b = $('#data');
  if (b) {
    b.textContent = driveConnected() ? 'Google Drive connected' : 'Backup & Google Drive';
  }
  renderSyncStatus();
  renderDriveBanner();
}

function renderSyncStatus(extra = '') {
  const el = $('#syncStatusInfo');
  if (!el) return;
  const synced = driveConfig.lastSyncAt ? new Date(driveConfig.lastSyncAt).toLocaleString('en-IN') : 'Never';
  const backups = driveConfig.lastBackupAt ? new Date(driveConfig.lastBackupAt).toLocaleString('en-IN') : 'Never';
  const remText = formatRemainingSession();
  const stateText = driveConnecting
    ? 'Connecting to Google Drive…'
    : driveConnected()
      ? `Connected (15m active session · ${remText})`
      : (driveConfig?.clientId ? '15m session expired / paused · click Connect to resume' : 'Not connected on this device');
  el.innerHTML = '<b>' + esc(stateText) + '</b>'
    + '<div class="rowsub">Last sync: ' + esc(synced) + (driveConfig.lastSyncCount != null ? ' · ' + Number(driveConfig.lastSyncCount).toLocaleString() + ' transactions' : '') + '</div>'
    + '<div class="rowsub">Single Drive backup (' + DRIVE_FOLDER_NAME + '/' + DRIVE_SINGLE_BACKUP_FILENAME + '): ' + esc(backups) + '</div>'
    + (extra ? '<div class="rowsub">' + esc(extra) + '</div>' : '');
}

function saveDriveConfig() {
  driveConfig = {
    ...(driveConfig || {}),
    accessToken: driveAccessToken || '',
    tokenExpiry: Number(driveTokenExpiry || 0),
    sessionStartedAt: Number(driveSessionStartedAt || 0),
    lastActivityAt: Number(driveLastActivityAt || 0),
    passphrase: drivePassphrase || ''
  };
  localStorage.setItem(DRIVE_KEY, JSON.stringify(driveConfig));
}

function recordDriveSync(direction) {
  driveConfig.lastSyncAt = new Date().toISOString();
  driveConfig.lastSyncCount = db.transactions.length;
  driveConfig.lastSyncDirection = direction;
  saveDriveConfig();
  renderDriveStatus();
}

function driveHeaders(extra = {}) {
  if (checkDriveSessionTimeout() || !driveConnected()) return null;
  return { Authorization: `Bearer ${driveAccessToken}`, ...extra };
}

function bytesToB64(bytes) {
  let s = '';
  bytes.forEach(b => s += String.fromCharCode(b));
  return btoa(s);
}

function b64ToBytes(value) {
  return Uint8Array.from(atob(value), c => c.charCodeAt(0));
}

async function encryptPayload(payloadObj, passphrase = drivePassphrase) {
  if (!passphrase) throw Error('Enter your Drive encryption passphrase to sync.');
  const enc = new TextEncoder(),
        salt = crypto.getRandomValues(new Uint8Array(16)),
        iv = crypto.getRandomValues(new Uint8Array(12));
  const material = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 310000, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt']
  );
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(payloadObj)));
  return {
    application: 'AMP',
    formatVersion: 1,
    encryption: 'AES-GCM-256',
    keyDerivation: 'PBKDF2-SHA256',
    iterations: 310000,
    salt: bytesToB64(salt),
    iv: bytesToB64(iv),
    data: bytesToB64(new Uint8Array(encrypted))
  };
}

async function decryptPayload(envelope, passphrase = drivePassphrase) {
  if (!['AMP', 'Daybook'].includes(envelope?.application) || envelope.formatVersion !== 1) {
    throw Error('The Drive file is not an AMP encrypted backup.');
  }
  if (!passphrase) {
    throw Error('Enter your Drive encryption passphrase to decrypt.');
  }
  const enc = new TextEncoder(),
        material = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: b64ToBytes(envelope.salt), iterations: Number(envelope.iterations), hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  );
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64ToBytes(envelope.iv) }, key, b64ToBytes(envelope.data));
    const result = JSON.parse(new TextDecoder().decode(plain));
    if (!result.accounts || !result.transactions) throw Error('Invalid AMP data.');
    return result;
  } catch {
    throw Error('Could not decrypt Drive data. Check your 12+ character passphrase.');
  }
}

async function encryptDb() { return encryptPayload(db, drivePassphrase); }
async function decryptDb(envelope) { return decryptPayload(envelope, drivePassphrase); }

function txIdentityKey(t) {
  const acc = String(t?.account || '').trim();
  const dir = String(t?.direction || '').trim();
  const role = String(t?.iouRole || '').trim();
  if (t?.id) return `id:${String(t.id).trim()}|${acc}|${dir}|${role}`;
  return `tx:${String(t?.date || '')}|${Number(t?.amount || 0).toFixed(2)}|${String(t?.type || '')}|${String(t?.description || '').trim().toLowerCase()}|${acc}|${dir}|${role}`;
}

function mergeDbStates(localState, remoteState) {
  const loc = normalizeDb(JSON.parse(JSON.stringify(localState || {})));
  const rem = normalizeDb(JSON.parse(JSON.stringify(remoteState || {})));

  const accById = new Map();
  const accByName = new Map();
  for (const a of [...loc.accounts, ...rem.accounts]) {
    if (!a) continue;
    const nKey = String(a.name || '').trim().toLowerCase();
    const existing = accById.get(a.id) || (nKey ? accByName.get(nKey) : null);
    if (!existing) {
      accById.set(a.id, { ...a });
      if (nKey) accByName.set(nKey, accById.get(a.id));
    } else {
      Object.assign(existing, a, { opening: a.opening ?? existing.opening });
    }
  }

  const txMap = new Map();
  for (const t of [...rem.transactions, ...loc.transactions]) {
    if (!t) continue;
    const key = txIdentityKey(t);
    const prev = txMap.get(key);
    if (!prev) {
      txMap.set(key, { ...t });
    } else {
      const prevTs = Number(prev.updatedAt || prev.createdAt || 0);
      const curTs = Number(t.updatedAt || t.createdAt || 0);
      txMap.set(key, curTs >= prevTs ? { ...prev, ...t } : { ...t, ...prev });
    }
  }

  const iouMap = new Map();
  for (const item of [...rem.ious, ...loc.ious]) {
    if (!item) continue;
    const key = item.id || `${String(item.person || '').toLowerCase()}|${item.date || ''}|${Number(item.amount || 0)}`;
    iouMap.set(key, { ...(iouMap.get(key) || {}), ...item });
  }

  const ruleMap = new Map();
  for (const r of [...rem.rules, ...loc.rules]) {
    if (!r) continue;
    const key = r.id || String(r.name || r.matchText || '').trim().toLowerCase();
    if (key) ruleMap.set(key, { ...(ruleMap.get(key) || {}), ...r });
  }

  const remMap = new Map();
  for (const rm of [...rem.reminders, ...loc.reminders]) {
    if (!rm) continue;
    const key = rm.id || `${String(rm.name || '').toLowerCase()}|${rm.date || ''}`;
    remMap.set(key, { ...(remMap.get(key) || {}), ...rm });
  }

  const mergedTombstones = { ...(rem.deletedTxIds || {}), ...(loc.deletedTxIds || {}) };
  for (const [k, v] of Object.entries(mergedTombstones)) {
    mergedTombstones[k] = Math.max(Number(rem.deletedTxIds?.[k] || 0), Number(loc.deletedTxIds?.[k] || 0), Number(v || 0));
  }

  for (const t of txMap.values()) {
    if (!t.createdAt) t.createdAt = Date.now();
  }
  const finalTransactions = [...txMap.values()].filter(t => {
    const txTs = Number(t?.updatedAt || t?.createdAt || 0);
    const idKey = t?.id ? `id:${String(t.id).trim()}` : '';
    const sigKey = txIdentityKey(t);
    const delIdTs = idKey ? Number(mergedTombstones[idKey] || 0) : 0;
    const delSigTs = sigKey ? Number(mergedTombstones[sigKey] || 0) : 0;
    const maxDelTs = Math.max(delIdTs, delSigTs);
    if (!maxDelTs) return true;
    return txTs > maxDelTs;
  });

  const merged = normalizeDb({
    accounts: [...accById.values()],
    transactions: finalTransactions,
    ious: [...iouMap.values()],
    tags: [...new Set([...(rem.tags || []), ...(loc.tags || [])])],
    rules: [...ruleMap.values()],
    reminders: [...remMap.values()],
    categories: [...new Set([...(rem.categories || []), ...(loc.categories || [])])],
    tagCategoryMap: { ...(rem.tagCategoryMap || {}), ...(loc.tagCategoryMap || {}) },
    settings: { ...(rem.settings || {}), ...(loc.settings || {}) },
    deletedTxIds: mergedTombstones
  });
  rebuildIousFromTransactions.call(null);
  return merged;
}

const AMP_DEVICE_ID_KEY = 'amp-device-id-v37',
      AMP_SESSION_ID_KEY = 'amp-session-id-v37',
      DRIVE_SESSION_LOCK_FILENAME = 'AMP - active session lock.json';

function getAmpDeviceId() {
  let did = '';
  try {
    did = localStorage.getItem(AMP_DEVICE_ID_KEY) || '';
    if (!did) {
      did = 'dev-' + (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);
      localStorage.setItem(AMP_DEVICE_ID_KEY, did);
    }
  } catch {
    did = 'dev-fallback';
  }
  return did;
}

function getAmpDeviceLabel() {
  const ua = String(navigator.userAgent || '');
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  return isMobile ? 'Mobile Browser/App' : 'Laptop Browser/App';
}

function getCurrentSessionId() {
  try {
    return sessionStorage.getItem(AMP_SESSION_ID_KEY) || '';
  } catch {
    return '';
  }
}

function setCurrentSessionId(sid) {
  try {
    if (sid) sessionStorage.setItem(AMP_SESSION_ID_KEY, sid);
    else sessionStorage.removeItem(AMP_SESSION_ID_KEY);
  } catch {}
}

let driveFolderId = driveConfig?.folderId || '',
    driveBackupFileId = driveConfig?.backupFileId || '',
    driveLockFileId = driveConfig?.lockFileId || '';

function saveDriveIds() {
  driveConfig = {
    ...(driveConfig || {}),
    folderId: driveFolderId || '',
    fileId: driveFileId || '',
    backupFileId: driveBackupFileId || '',
    lockFileId: driveLockFileId || ''
  };
  saveDriveConfig();
}

async function trashDriveItem(itemId) {
  if (!itemId) return;
  try {
    await driveApi(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(itemId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trashed: true })
    });
  } catch {}
}

async function ensureDriveFolder() {
  if (driveFolderId) {
    try {
      const check = await driveApi(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(driveFolderId)}?fields=id,name,trashed`);
      if (check?.id && !check.trashed) return check.id;
    } catch {}
    driveFolderId = '';
  }
  const q = encodeURIComponent(`name='${DRIVE_FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`);
  const found = await driveApi(`https://www.googleapis.com/drive/v3/files?spaces=drive&q=${q}&orderBy=createdTime asc&fields=files(id,name,createdTime)&pageSize=50`);
  const folders = found.files || [];
  if (folders.length > 0) {
    // Keep oldest canonical folder, auto-trash any empty duplicate folders created earlier
    const primary = folders[0];
    driveFolderId = primary.id;
    saveDriveIds();
    for (let i = 1; i < folders.length; i++) {
      const dup = folders[i];
      try {
        const cq = encodeURIComponent(`'${dup.id}' in parents and trashed=false`);
        const children = await driveApi(`https://www.googleapis.com/drive/v3/files?spaces=drive&q=${cq}&fields=files(id)&pageSize=5`);
        if (!children.files?.length) await trashDriveItem(dup.id);
      } catch {}
    }
    return driveFolderId;
  }
  const created = await driveApi('https://www.googleapis.com/drive/v3/files?fields=id', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: DRIVE_FOLDER_NAME, mimeType: 'application/vnd.google-apps.folder' })
  });
  driveFolderId = created.id;
  saveDriveIds();
  return driveFolderId;
}

async function findDriveFile(targetName = DRIVE_FILENAME, folderId = null) {
  const cachedId = targetName === DRIVE_FILENAME
    ? driveFileId
    : targetName === DRIVE_SINGLE_BACKUP_FILENAME
      ? driveBackupFileId
      : targetName === DRIVE_SESSION_LOCK_FILENAME
        ? driveLockFileId
        : '';

  if (cachedId) {
    try {
      const check = await driveApi(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(cachedId)}?fields=id,name,modifiedTime,trashed`);
      if (check?.id && !check.trashed) return check;
    } catch {}
  }

  const nameClause = targetName === DRIVE_FILENAME
    ? `(name='${DRIVE_FILENAME}' or name='${LEGACY_DRIVE_FILENAME}')`
    : `name='${targetName}'`;
  const parentClause = folderId ? ` and '${folderId}' in parents` : '';
  const q = encodeURIComponent(`${nameClause}${parentClause} and trashed=false`);
  const data = await driveApi(`https://www.googleapis.com/drive/v3/files?spaces=drive&q=${q}&orderBy=modifiedTime desc&fields=files(id,name,modifiedTime)&pageSize=50`);
  const matches = data.files || [];
  if (!matches.length) return null;

  const primary = matches[0];
  // Auto-trash duplicate copies of the same file so Drive stays at 1 copy per file
  for (let i = 1; i < matches.length; i++) {
    await trashDriveItem(matches[i].id);
  }

  if (targetName === DRIVE_FILENAME) driveFileId = primary.id;
  else if (targetName === DRIVE_SINGLE_BACKUP_FILENAME) driveBackupFileId = primary.id;
  else if (targetName === DRIVE_SESSION_LOCK_FILENAME) driveLockFileId = primary.id;
  saveDriveIds();
  return primary;
}

async function acquireSingleSessionLock(folderId) {
  const now = Date.now();
  const deviceId = getAmpDeviceId();
  const deviceLabel = getAmpDeviceLabel();
  const existingFile = await findDriveFile(DRIVE_SESSION_LOCK_FILENAME, folderId);
  if (existingFile?.id) {
    try {
      const rawLock = await driveApi(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(existingFile.id)}?alt=media`);
      const expiresAt = Number(rawLock?.expiresAt || 0);
      const activeDevId = String(rawLock?.deviceId || '');
      if (expiresAt > now && activeDevId && activeDevId !== deviceId) {
        const untilStr = new Date(expiresAt).toLocaleTimeString('en-IN');
        throw Error(`Session active on ${rawLock?.deviceLabel || 'another device'} until ${untilStr}. Close/end that session or wait for it to expire before connecting here.`);
      }
    } catch (err) {
      if (String(err?.message || '').includes('Session active on')) throw err;
    }
  }
  const sid = crypto.randomUUID ? crypto.randomUUID() : `${now}-${Math.random().toString(36).slice(2)}`;
  setCurrentSessionId(sid);
  const lockPayload = {
    sessionId: sid,
    deviceId,
    deviceLabel,
    startedAt: now,
    lastHeartbeatAt: now,
    expiresAt: now + DRIVE_ACTIVE_SESSION_MS
  };
  await uploadDriveFile(lockPayload, existingFile, DRIVE_SESSION_LOCK_FILENAME, folderId);
}

async function releaseSingleSessionLock() {
  if (!driveAccessToken) return;
  try {
    const folderId = await ensureDriveFolder();
    const existingFile = await findDriveFile(DRIVE_SESSION_LOCK_FILENAME, folderId);
    if (existingFile?.id) {
      const rawLock = await driveApi(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(existingFile.id)}?alt=media`);
      if (!rawLock?.deviceId || rawLock.deviceId === getAmpDeviceId()) {
        const cleared = { ...(rawLock || {}), expiresAt: 0, endedAt: Date.now() };
        await uploadDriveFile(cleared, existingFile, DRIVE_SESSION_LOCK_FILENAME, folderId);
      }
    }
  } catch {}
  setCurrentSessionId('');
}

async function driveApi(url, opts = {}) {
  const headers = driveHeaders(opts.headers || {});
  if (!headers) throw Error('15-minute Google Drive sync session expired. Click Connect Google Drive to continue.');
  const res = await fetch(url, { ...opts, headers });
  if (!res.ok) {
    let msg = '';
    try { let e = await res.json(); msg = e.error?.message || e.error_description || ''; } catch {}
    throw Error(msg || `Google Drive request failed (${res.status})`);
  }
  return res.status === 204 ? null : res.json();
}

async function readDriveFile(file) {
  const result = await driveApi(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`);
  return decryptDb(result);
}

async function uploadDriveFile(envelope, file = null, filename = DRIVE_FILENAME, folderId = null) {
  let targetFile = file;
  if (!targetFile?.id) {
    targetFile = await findDriveFile(filename, folderId);
  }
  const boundary = 'amp_' + crypto.randomUUID().replaceAll('-', '');
  const metaObj = { name: filename, mimeType: 'application/json' };
  if (!targetFile?.id && folderId) metaObj.parents = [folderId];
  const metadata = JSON.stringify(metaObj);
  const body = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(envelope)}\r\n--${boundary}--`;
  const url = targetFile?.id
    ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(targetFile.id)}?uploadType=multipart&fields=id,name,modifiedTime`
    : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime';
  const saved = await driveApi(url, {
    method: targetFile?.id ? 'PATCH' : 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body
  });
  if (filename === DRIVE_FILENAME) {
    driveFileId = saved.id;
    driveLastModified = saved.modifiedTime || new Date().toISOString();
  } else if (filename === DRIVE_SINGLE_BACKUP_FILENAME) {
    driveBackupFileId = saved.id;
  } else if (filename === DRIVE_SESSION_LOCK_FILENAME) {
    driveLockFileId = saved.id;
  }
  saveDriveIds();
  return saved;
}

async function updateSingleDriveBackup() {
  if (!driveConnected()) throw Error('Connect Google Drive first.');
  const folderId = await ensureDriveFolder();
  const existingBackup = await findDriveFile(DRIVE_SINGLE_BACKUP_FILENAME, folderId);
  const envelope = await encryptDb();
  await uploadDriveFile(envelope, existingBackup, DRIVE_SINGLE_BACKUP_FILENAME, folderId);
  driveConfig.lastBackupAt = new Date().toISOString();
  driveConfig.lastBackupCount = db.transactions.length;
  saveDriveConfig();
  renderSyncStatus();
}

async function pushDrive(force = false) {
  if (checkDriveSessionTimeout() || !driveConnected() || driveSyncing || (!force && db.settings?.autoSync === false)) return false;
  touchDriveActivity();
  driveSyncing = true;
  try {
    const folderId = await ensureDriveFolder();
    if (direction === 'connect' || direction === 'manual' || direction === 'push') {
      await acquireSingleSessionLock(folderId);
    }
    const file = await findDriveFile(DRIVE_FILENAME, folderId) || await findDriveFile(DRIVE_FILENAME);
    if (direction === 'push') {
      const envelope = await encryptDb();
      await uploadDriveFile(envelope, file, DRIVE_FILENAME, folderId);
      if (db.settings?.backupMode !== 'manual') {
        const existingBackup = await findDriveFile(DRIVE_SINGLE_BACKUP_FILENAME, folderId);
        await uploadDriveFile(envelope, existingBackup, DRIVE_SINGLE_BACKUP_FILENAME, folderId);
        driveConfig.lastBackupAt = new Date().toISOString();
        driveConfig.lastBackupCount = db.transactions.length;
      }
      recordDriveSync('Pushed Local');
      return true;
    }
    const envelope = await encryptDb();
    await uploadDriveFile(envelope, file, DRIVE_FILENAME, folderId);
    if (db.settings?.backupMode !== 'manual') await updateSingleDriveBackup();
    recordDriveSync('Uploaded');
    return true;
  } catch (e) {
    renderSyncStatus('Sync failed: ' + e.message);
    throw e;
  } finally {
    driveSyncing = false;
  }
}

async function syncDriveNow(direction = 'bidirectional') {
  if (checkDriveSessionTimeout() || !driveConnected()) throw Error('15-minute Google Drive sync session is not active. Click Connect Google Drive.');
  if (driveSyncing) return false;
  touchDriveActivity();
  driveSyncing = true;
  try {
    const folderId = await ensureDriveFolder();
    const file = await findDriveFile(DRIVE_FILENAME, folderId) || await findDriveFile(DRIVE_FILENAME);
    if (!file) {
      const envelope = await encryptDb();
      await uploadDriveFile(envelope, null, DRIVE_FILENAME, folderId);
      if (db.settings?.backupMode !== 'manual') {
        const existingBackup = await findDriveFile(DRIVE_SINGLE_BACKUP_FILENAME, folderId);
        await uploadDriveFile(envelope, existingBackup, DRIVE_SINGLE_BACKUP_FILENAME, folderId);
        driveConfig.lastBackupAt = new Date().toISOString();
        driveConfig.lastBackupCount = db.transactions.length;
      }
      recordDriveSync('Uploaded');
      return true;
    }

    driveFileId = file.id;
    driveLastModified = file.modifiedTime || '';
    const remote = await readDriveFile(file);
    const localHas = Boolean(db.accounts.length || db.transactions.length);

    if (!localHas) {
      db = normalizeDb(remote);
      rebuildIousFromTransactions();
      await writeLocalDb(db);
      render();
      recordDriveSync('Downloaded');
      return true;
    }

    db = mergeDbStates(db, remote);
    rebuildIousFromTransactions();
    await writeLocalDb(db);
    render();

    const mergedEnvelope = await encryptDb();
    await uploadDriveFile(mergedEnvelope, file, DRIVE_FILENAME, folderId);
    if (db.settings?.backupMode !== 'manual') {
      const existingBackup = await findDriveFile(DRIVE_SINGLE_BACKUP_FILENAME, folderId);
      await uploadDriveFile(mergedEnvelope, existingBackup, DRIVE_SINGLE_BACKUP_FILENAME, folderId);
      driveConfig.lastBackupAt = new Date().toISOString();
      driveConfig.lastBackupCount = db.transactions.length;
    }
    recordDriveSync('Merged & Synced');
    return true;
  } catch (e) {
    renderSyncStatus('Sync failed: ' + e.message);
    throw e;
  } finally {
    driveSyncing = false;
  }
}

async function initializeDriveData() {
  return syncDriveNow('connect');
}

function connectGoogle(interactivePrompt = '') {
  const form = $('#driveForm');
  const clientId = (form ? String(new FormData(form).get('clientId') || '') : String(driveConfig?.clientId || '')).trim();
  const passphrase = (form ? String(new FormData(form).get('passphrase') || '') : String(drivePassphrase || '')).trim();

  if (!clientId.includes('.apps.googleusercontent.com')) {
    return toast('Enter a valid Google OAuth web client ID.');
  }
  if (passphrase.length < 12) {
    return toast('Enter your Drive encryption passphrase (at least 12 characters).');
  }
  if (!window.google?.accounts?.oauth2) {
    return toast('Google sign-in is still loading. Try again in a moment.');
  }

  driveConfig = { ...(driveConfig || {}), clientId };
  drivePassphrase = passphrase;
  saveDriveConfig();

  const submitBtn = form?.querySelector('button[type="submit"]');
  driveConnecting = true;
  renderSyncStatus();
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Connecting to Google Drive…';
  }

  const resetConnectUi = () => {
    driveConnecting = false;
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Connect Google Drive';
    }
    renderDriveStatus();
  };

  try {
    driveTokenClient = google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: DRIVE_SCOPE,
      include_granted_scopes: true,
      error_callback: err => {
        resetConnectUi();
        toast('Google sign-in popup closed or blocked: ' + (err?.message || err?.type || 'Try again'));
      },
      callback: async response => {
        if (response.error) {
          resetConnectUi();
          toast('Google authorization failed: ' + response.error);
          return;
        }
        const now = Date.now();
        driveAccessToken = response.access_token;
        const oauthExp = now + (Number(response.expires_in || 3600) - 90) * 1000;
        driveTokenExpiry = Math.min(oauthExp, now + DRIVE_ACTIVE_SESSION_MS);
        driveSessionStartedAt = now;
        driveLastActivityAt = now;
        driveSessionExpiredNotified = false;
        saveDriveConfig();
        try {
          await initializeDriveData();
          resetConnectUi();
          hide();
          show('Connected to Google Drive', `<p class="note" style="background:#edf7f1;color:#172b26;border:1px solid #b9dec9">
            <b>Google Drive is connected for a 15-minute active sync session!</b><br>
            Your transactions stay synced across your session (${Number(db.transactions.length).toLocaleString()} transactions) and automatically expire after 15 minutes of inactivity.
          </p>
          <div class="actions"><button type="button" class="btn" id="driveConnectedOkBtn">Continue</button></div>`, false, true);
          $('#driveConnectedOkBtn')?.addEventListener('click', hide);
          toast('Connected (15m sync session active)');
        } catch (e) {
          resetConnectUi();
          toast(e.message);
        }
      }
    });
    driveTokenClient.requestAccessToken({ prompt: interactivePrompt });
  } catch (err) {
    resetConnectUi();
    toast('Could not start Google sign-in: ' + err.message);
  }
}

let syncTimer = null;
function queueDriveSave() {
  if (checkDriveSessionTimeout()) return;
  if (!driveAccessToken || db.settings?.autoSync === false) return;
  touchDriveActivity();
  if (!driveConnected()) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    syncTimer = null;
    syncDriveNow('auto').catch(e => toast('Drive sync error: ' + e.message));
  }, 900);
}

async function pollDrive() {
  if (checkDriveSessionTimeout()) return;
  if (!driveConnected() || db.settings?.autoSync === false || driveSyncing || syncTimer) return;
  try {
    const folderId = await ensureDriveFolder();
    const file = await findDriveFile(DRIVE_FILENAME, folderId) || await findDriveFile(DRIVE_FILENAME);
    if (!file || file.modifiedTime === driveLastModified) {
      renderDriveBanner();
      return;
    }
    const remote = await readDriveFile(file);
    db = mergeDbStates(db, remote);
    rebuildIousFromTransactions();
    await writeLocalDb(db);
    driveLastModified = file.modifiedTime;
    driveFileId = file.id;
    recordDriveSync('Synced');
    render();
  } catch {}
}

function maybePromptDriveOnStart() {
  if (driveStartupPromptShown) return;
  driveStartupPromptShown = true;
  if (driveConnected()) {
    toast('Connected to Google Drive (15m session)');
    syncDriveNow('startup').catch(() => {});
    return;
  }
  setTimeout(() => {
    if (driveConnected() || $('#modal')?.classList.contains('open')) return;
    show('Connect Google Drive for Sync', `<p class="note">Start a 15-minute Google Drive sync session to keep transactions synced across your laptop and mobile browser/app. Sessions automatically expire after 15 minutes.</p>
      <div class="actions">
        <button type="button" class="btn alt" id="skipDriveStartBtn">Later</button>
        <button type="button" class="btn" id="openDriveFromStartBtn">Connect Google Drive</button>
      </div>`, false, true);
    $('#skipDriveStartBtn')?.addEventListener('click', hide);
    $('#openDriveFromStartBtn')?.addEventListener('click', () => cloudPanel());
  }, 600);
}

function cloudPanel() {
  show('Sync With Google Drive', `<p class="note">AMP runs a <strong>15-minute active sync session</strong> into <strong>${DRIVE_FOLDER_NAME}</strong> and automatically expires the session after 15 minutes to prevent unintended background overwrites across devices.</p>
    <form id="driveForm" class="form">
      <div class="field full"><label>Google OAuth web client ID</label><input name="clientId" required placeholder="123…apps.googleusercontent.com" value="${esc(driveConfig.clientId || '')}"></div>
      <div class="field full"><label>Drive encryption passphrase</label><input name="passphrase" type="password" minlength="12" required placeholder="At least 12 characters" value="${esc(drivePassphrase || '')}"></div>
      <div class="actions field full"><button type="submit" class="btn">Connect Google Drive (15m Session)</button></div>
    </form>
    <div class="actions" style="justify-content:space-between;margin-top:12px">
      <button type="button" class="btn danger small" id="wipeLocalDeviceBtn">Clear Local Data on This Device</button>
      <span style="display:flex;gap:8px;flex-wrap:wrap">
        ${driveConnected() ? '<button type="button" class="btn alt small" id="pushLocalNow">Push Local to Drive</button><button type="button" class="btn alt small" id="syncNow">Sync Now</button><button type="button" class="btn alt small" id="disconnectDrive">End Session</button>' : ''}
      </span>
    </div>`);
  $('#wipeLocalDeviceBtn')?.addEventListener('click', async () => {
    const ok = await appConfirm('Clear Local Data on This Device', 'This deletes local IndexedDB/localStorage transactions on this browser/app so you can connect to Google Drive cleanly. Continue?', 'Clear Local Data', true);
    if (!ok) return;
    db = normalizeDb({ accounts: [], transactions: [], ious: [], tags: [], rules: [], categories: [], tagCategoryMap: {}, reminders: [], settings: {} });
    try {
      localStorage.removeItem(DB_KEY);
      localStorage.removeItem(DB_KEY + ':lastCommitAt');
      expireDriveSession('');
      if ('indexedDB' in window) {
        await new Promise(res => {
          const req = indexedDB.deleteDatabase(IDB_NAME);
          req.onsuccess = res; req.onerror = res; req.onblocked = res;
        });
        idbPromise = null;
        await openLocalDb();
        await writeLocalDb(db);
      }
    } catch {}
    render();
    toast('Local device data cleared. Connect Google Drive to pull clean data.');
    cloudPanel();
  });
  $('#driveForm').onsubmit = e => { e.preventDefault(); connectGoogle(''); };
  $('#pushLocalNow')?.addEventListener('click', () => { touchDriveActivity(); syncDriveNow('push').then(ok => toast(ok ? 'Pushed local data to Google Drive' : 'Push could not start')).catch(e => toast(e.message)); });
  $('#syncNow')?.addEventListener('click', () => { touchDriveActivity(); syncDriveNow('manual').then(ok => toast(ok ? 'Synced to Google Drive' : 'Sync could not start')).catch(e => toast(e.message)); });
  $('#disconnectDrive')?.addEventListener('click', () => {
    expireDriveSession('Google Drive sync session ended');
    cloudPanel();
  });
}

/* Backup & History Import (Import lives exclusively in Backup window) */
function backupPanel() {
  show('Backup & Google Drive', `<p class="note">Import historical transactions or restore a JSON backup here (one-time/backup workflow). Export reports &amp; data in HTML, PDF, or Excel (CSV) from their respective sections.</p>
    <div class="actions" style="justify-content:flex-start;margin-bottom:14px">
      <button class="btn" id="importHistoryBtn">Import Transaction History (JSON / CSV)</button>
      <button class="btn alt" id="exportJson">Export Full JSON Backup</button>
    </div>
    <div class="section-title">Google Drive</div>
    <button class="btn alt" id="driveOpen">Set Up Google Drive Sync</button>`);
  $('#importHistoryBtn').onclick = () => { $('#file').accept = '.json,.csv'; $('#file').click(); };
  $('#exportJson').onclick = () => download('amp-backup-' + today() + '.json', JSON.stringify(db, null, 2), 'application/json');
  $('#driveOpen').onclick = cloudPanel;
}

function download(name, body, type) {
  let a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([body], { type }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1200);
}

function exportRowsCsv(filename, headers, rows) {
  const csv = [headers, ...rows].map(r => r.map(v => '"' + String(v ?? '').replaceAll('"', '""') + '"').join(',')).join('\r\n');
  download(filename, csv, 'text/csv');
  toast(`Exported ${filename}`);
}

function exportTransactionsExcel() {
  const sorted = [...db.transactions].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  exportRowsCsv(
    `amp-transactions-${today()}.csv`,
    ['Date', 'Description', 'Category', 'Tags', 'Type', 'Amount', 'Currency', 'Account', 'Status', 'IOU', 'Memo'],
    sorted.map(t => [fmtDate(t.date), t.description, t.tagCategory || 'Uncategorized', t.tags || t.category || '', t.type, t.amount, account(t.account)?.currency || 'INR', accountName(t.account), t.status || 'Cleared', t.iou || '', t.memo || ''])
  );
}

function exportAccountsExcel() {
  exportRowsCsv(
    `amp-accounts-${today()}.csv`,
    ['Name', 'Type', 'Currency', 'Active', 'Balance'],
    db.accounts.map(a => [a.name, a.type, a.currency || 'INR', isActiveDisplayAccount(a) ? 'Active' : 'Inactive/Special', balance(a)])
  );
}

function exportTagsExcel() {
  exportRowsCsv(
    `amp-tags-${today()}.csv`,
    ['Tag', 'Category', 'Transactions'],
    tagNames().map(([n, cnt]) => [n, inferCategoryForTag(n) || 'Uncategorized', cnt])
  );
}

function exportRulesExcel() {
  exportRowsCsv(
    `amp-rules-${today()}.csv`,
    ['Rule Name', 'Match Text', 'Type', 'Category', 'Tag', 'Account'],
    (db.rules || []).map(r => [r.name, r.matchText, r.type, r.tagCategory || inferCategoryForTag(r.category || r.tags || '') || '', r.category || r.tags || '', accountName(r.account)])
  );
}

function exportVisualReportHtml(titleText, subtitleText, canvases, tableHtml) {
  const imgs = canvases.map(c => {
    const el = $('#' + c.id);
    const src = el ? el.toDataURL('image/png') : '';
    return src ? `<div style="margin:12px 0"><h3>${esc(c.label)}</h3><img src="${src}" style="max-width:100%;border:1px solid #e2e8e3;border-radius:10px"></div>` : '';
  }).join('');
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(titleText)}</title>
    <style>body{font-family:system-ui,sans-serif;max-width:960px;margin:24px auto;color:#20312b}table{width:100%;border-collapse:collapse;margin-top:10px}th,td{padding:8px;border-bottom:1px solid #e5eae5;text-align:left}th.num,td.num{text-align:right}</style></head>
    <body><h1>${esc(titleText)}</h1><p>${esc(subtitleText)}</p>${imgs}${tableHtml || ''}</body></html>`;
  download(`amp-${titleText.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${today()}.html`, html, 'text/html');
  toast('Exported HTML report');
}

function exportPdfPrint() {
  window.print();
}

function buildMonthlyStatementHtml() {
  const m = today().slice(0, 7);
  const mTx = db.transactions.filter(t => (t.date || '').startsWith(m) && !isIouOrSettlementTx(t));
  const inc = mTx.filter(t => t.type === 'income').reduce((s, t) => s + Number(t.amount || 0), 0);
  const exp = mTx.filter(t => t.type === 'expense' || t.type === 'refund').reduce((s, t) => s + (t.type === 'refund' ? -1 : 1) * Number(t.amount || 0), 0);
  return `<!doctype html><html><head><meta charset="utf-8"><title>AMP Monthly Statement (${esc(m)})</title>
    <style>body{font-family:system-ui,sans-serif;max-width:860px;margin:24px auto;color:#20312b}table{width:100%;border-collapse:collapse}th,td{padding:7px;border-bottom:1px solid #e5eae5;text-align:left}th.num,td.num{text-align:right}</style></head>
    <body><h1>AccountMoneyPlanner — Monthly Statement (${esc(m)})</h1>
    <p>Plan Smart. Save Better. Grow Bigger.</p>
    <p><b>Income:</b> ${money(inc)} · <b>Expenses:</b> ${money(exp)} · <b>Net:</b> ${money(inc - exp)}</p>
    <table><thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Tag</th><th class="num">Amount</th></tr></thead><tbody>${
      mTx.map(t => `<tr><td>${esc(fmtDate(t.date))}</td><td>${esc(t.description)}</td><td>${esc(t.tagCategory || 'Uncategorized')}</td><td>${esc(t.tags || '')}</td><td class="num">${money(t.amount)}</td></tr>`).join('')
    }</tbody></table></body></html>`;
}

/* Reminders */
function renderReminders() {
  const el = $('#reminderList'); if (!el) return;
  const rows = [...(db.reminders || [])].sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  el.innerHTML = rows.length ? rows.map(r => `<div class="row">
    <span class="bubble">◷</span>
    <div class="rowmain"><div class="rowtitle">${esc(r.name)}</div><div class="rowsub">Due ${esc(fmtDate(r.date))}${r.repeat && r.repeat !== 'none' ? ' · ' + esc(r.repeat) : ''}${r.amount ? ' · ' + money(r.amount, r.currency || 'INR') : ''}</div></div>
    <button class="btn alt small" data-edit-reminder="${esc(r.id)}">Edit</button>
    <button class="btn danger small" data-delete-reminder="${esc(r.id)}">Delete</button>
  </div>`).join('') : '<div class="empty">No reminders yet.</div>';
}
function reminderForm(r = null) {
  show(r ? 'Edit Reminder' : 'Add Reminder', `<form class="form" id="reminderForm">
    <div class="field full"><label>Reminder name</label><input name="name" required value="${esc(r?.name || '')}" placeholder="LIC premium"></div>
    <div class="field"><label>Due date</label><input type="date" name="date" required value="${esc(r?.date || today())}"></div>
    <div class="field"><label>Repeat</label><select name="repeat"><option value="none">Does not repeat</option><option value="monthly" ${r?.repeat === 'monthly' ? 'selected' : ''}>Monthly</option><option value="yearly" ${r?.repeat === 'yearly' ? 'selected' : ''}>Yearly</option></select></div>
    <div class="field"><label>Amount (optional)</label><input type="number" name="amount" step="0.01" min="0" value="${esc(r?.amount || '')}"></div>
    <div class="field"><label>Currency</label><select name="currency">${[...new Set(db.accounts.map(a => a.currency || 'INR'))].map(c => `<option ${c === (r?.currency || 'INR') ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
    <div class="actions field full"><button type="button" class="btn alt" id="cancelReminder">Cancel</button><button class="btn">Save Reminder</button></div>
  </form>`);
  $('#cancelReminder').onclick = hide;
  $('#reminderForm').onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target), item = { id: r?.id || id(), name: String(f.get('name')).trim(), date: f.get('date') || today(), repeat: f.get('repeat'), amount: Number(f.get('amount')) || 0, currency: f.get('currency'), completed: false };
    if (r) Object.assign(r, item); else (db.reminders ??= []).push(item);
    if (await save()) { hide(); renderReminders(); toast('Reminder saved'); }
  };
}
async function checkDueReminders() {
  let changed = false;
  for (const r of (db.reminders || [])) {
    if (r.completed || r.date > today() || r.lastNotified === today()) continue;
    toast(`Reminder due: ${r.name} (${fmtDate(r.date)})`);
    if ('Notification' in window && Notification.permission === 'granted') {
      try { new Notification('AMP reminder: ' + r.name, { body: (r.amount ? money(r.amount, r.currency) + ' · ' : '') + 'Due ' + fmtDate(r.date) }); } catch {}
    }
    r.lastNotified = today();
    if (r.repeat === 'monthly') { const d = new Date(r.date + 'T00:00:00'); d.setMonth(d.getMonth() + 1); r.date = dateString(d); r.lastNotified = ''; }
    else if (r.repeat === 'yearly') { const d = new Date(r.date + 'T00:00:00'); d.setFullYear(d.getFullYear() + 1); r.date = dateString(d); r.lastNotified = ''; }
    else r.completed = true;
    changed = true;
  }
  if (changed) await save();
}

/* Mobile Menu Flapper & Navigation (Dashboard shows active selection like all other menus) */
function setMobileDrawer(open) {
  $('#sidebar')?.classList.toggle('open', open);
  $('#drawerBackdrop')?.classList.toggle('open', open);
}
function switchView(viewId, preserveScroll = false) {
  const section = document.getElementById(viewId);
  if (!section) return;
  const alreadyActive = section.classList.contains('view-active');
  document.querySelectorAll('.content > .section').forEach(x => x.classList.toggle('view-active', x === section));
  document.querySelectorAll('.sidenav [data-view]').forEach(x => x.classList.toggle('active', x.dataset.view === viewId));
  document.querySelectorAll('.mobile-nav [data-view]').forEach(x => x.classList.toggle('active', x.dataset.view === viewId));
  setMobileDrawer(false);
  history.replaceState(null, '', '#' + viewId);
  if (!preserveScroll && !alreadyActive) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  if (viewId === 'iousSection') renderIous();
  if (viewId === 'remindersSection') renderReminders();
  if (viewId === 'reportsSection') renderReports();
  if (viewId === 'overview') renderDashboard();
  if (viewId === 'settingsSection') render();
  if (viewId === 'rulesSection') renderRules();
  if (viewId === 'tagsSection') { renderCategories(); renderTags(); }
}

/* Global Event Delegation */
$('#menuFlapperBtn')?.addEventListener('click', () => setMobileDrawer(!$('#sidebar').classList.contains('open')));
$('#drawerBackdrop')?.addEventListener('click', () => setMobileDrawer(false));
$('#mobileMore')?.addEventListener('click', () => setMobileDrawer(!$('#sidebar').classList.contains('open')));

$('#dashPageSize')?.addEventListener('change', e => { dashTxPageSize = Number(e.target.value) || 100; dashTxPage = 0; renderDashboard(); });
$('#pageSize')?.addEventListener('change', e => { txPageSize = Number(e.target.value) || 100; allTxPage = 0; renderAllTransactions(); });
$('#tagPageSize')?.addEventListener('change', e => { tagPageSize = Number(e.target.value) || 50; tagPage = 0; renderTags(); });
$('#rulePageSize')?.addEventListener('change', e => { rulePageSize = Number(e.target.value) || 50; rulePage = 0; renderRules(); });

function toggleInlineTxEditor(txId) {
  editingTxId = editingTxId === txId ? null : txId;
  if ($('#overview')?.classList.contains('view-active')) renderDashboard();
  if ($('#transactionsSection')?.classList.contains('view-active')) renderAllTransactions();
}

document.body.addEventListener('dblclick', e => {
  const row = e.target.closest('[data-tx-row]');
  if (!row || e.target.closest('.tx-inline-editor') || e.target.closest('button') || e.target.closest('input') || e.target.closest('select')) return;
  editingTxId = row.dataset.txRow;
  if ($('#overview')?.classList.contains('view-active')) renderDashboard();
  if ($('#transactionsSection')?.classList.contains('view-active')) renderAllTransactions();
});

document.body.addEventListener('click', e => {
  const eye = e.target.closest('.js-eye-toggle');
  if (eye) {
    e.preventDefault(); e.stopPropagation();
    maskAccountValues = !maskAccountValues;
    render();
    return;
  }

  const trendModeBtn = e.target.closest('[data-rep-trend-mode]');
  if (trendModeBtn) { repTrendMode = trendModeBtn.dataset.repTrendMode; renderReports(); return; }
  const donutModeBtn = e.target.closest('[data-rep-donut-mode]');
  if (donutModeBtn) { repDonutMode = donutModeBtn.dataset.repDonutMode; renderReports(); return; }
  const tableModeBtn = e.target.closest('[data-rep-table-mode]');
  if (tableModeBtn) { repTableMode = tableModeBtn.dataset.repTableMode; renderReports(); return; }

  const pageBtn = e.target.closest('[data-page-nav]');
  if (pageBtn) {
    const [kind, dir] = pageBtn.dataset.pageNav.split(':');
    const delta = dir === 'next' ? 1 : -1;
    if (kind === 'dash') { dashTxPage = Math.max(0, dashTxPage + delta); renderDashboard(); }
    if (kind === 'tx') { allTxPage = Math.max(0, allTxPage + delta); renderAllTransactions(); }
    if (kind === 'tag') { tagPage = Math.max(0, tagPage + delta); renderTags(); }
    if (kind === 'rule') { rulePage = Math.max(0, rulePage + delta); renderRules(); }
    return;
  }

  const inlineSave = e.target.closest('[data-inline-save]');
  if (inlineSave) {
    const txId = inlineSave.dataset.inlineSave;
    const t = db.transactions.find(x => x.id === txId);
    const pane = document.querySelector(`[data-inline-pane="${txId}"]`);
    if (t && pane) {
      const nextType = pane.querySelector('[name="type"]').value;
      const nextDesc = pane.querySelector('[name="description"]').value.trim();
      const nextAmt = Number(pane.querySelector('[name="amount"]').value);
      const nextDate = pane.querySelector('[name="date"]').value;
      const nextAcc = pane.querySelector('[name="account"]').value;
      const nextTo = nextType === 'transfer' ? (pane.querySelector('[name="to"]').value || null) : null;
      const nextCat = pane.querySelector('[name="tagCategory"]').value.trim();
      const nextTags = pane.querySelector('[name="tags"]').value.trim();
      const nextStatus = pane.querySelector('[name="status"]').value.trim() || 'Cleared';
      const nextIou = pane.querySelector('[name="iou"]').value.trim();
      const nextMemo = pane.querySelector('[name="memo"]').value.trim();
      if (!nextDesc || !(nextAmt > 0) || !nextDate) return toast('Description, Amount, and Date are required');
      const finalCat = nextCat || inferCategoryForTag(nextTags) || (nextType === 'transfer' ? 'Transfers & Card Bills' : '');
      const prevAmt = Number(t.amount || 0);
      Object.assign(t, {
        type: nextType,
        description: nextDesc,
        amount: nextAmt,
        date: nextDate,
        account: nextAcc,
        to: nextTo,
        category: nextTags,
        tags: nextTags,
        tagCategory: finalCat,
        status: nextStatus,
        iou: nextIou,
        memo: nextMemo,
        updatedAt: Date.now()
      });
      if (t.source === 'Buxfer' || t.source === 'Reconciliation') {
        const prevSign = Number(t.sourceAmount || 0) < 0 ? -1 : 1;
        const neg = t.type === 'expense' || (t.type === 'transfer' && t.direction === 'out' && !t.to);
        t.sourceAmount = (t.type === 'transfer' && t.sourceAmount != null && Math.abs(prevAmt - nextAmt) > 0 ? prevSign : (neg ? -1 : 1)) * nextAmt;
        if (t.type === 'expense') t.sourceAmount = -Math.abs(nextAmt);
        else if (t.type === 'income' || t.type === 'refund') t.sourceAmount = Math.abs(nextAmt);
        t.sourceDate = fmtDate(nextDate);
        t.sourceAccount = accountName(nextAcc);
      }
      if (t.type === 'transfer' && t.id) {
        db.transactions.forEach(mate => {
          if (mate !== t && mate.id === t.id && mate.type === 'transfer') {
            mate.description = nextDesc;
            mate.date = nextDate;
            mate.category = nextTags;
            mate.tags = nextTags;
            mate.tagCategory = finalCat;
            mate.status = nextStatus;
            mate.updatedAt = Date.now();
          }
        });
      }
      rebuildIousFromTransactions();
      ensureTagsFromString(nextTags, finalCat);
      editingTxId = null;
      save();
      toast('Transaction updated');
    }
    return;
  }
  const inlineCancel = e.target.closest('[data-inline-cancel]');
  if (inlineCancel) {
    editingTxId = null;
    if ($('#overview')?.classList.contains('view-active')) renderDashboard();
    if ($('#transactionsSection')?.classList.contains('view-active')) renderAllTransactions();
    return;
  }

  const et = e.target.closest('[data-edit-tx]');
  if (et) {
    toggleInlineTxEditor(et.dataset.editTx);
    return;
  }
  const clickedTxRow = e.target.closest('[data-tx-row]');
  if (clickedTxRow && !e.target.closest('.tx-inline-editor') && !e.target.closest('button') && !e.target.closest('input') && !e.target.closest('select')) {
    toggleInlineTxEditor(clickedTxRow.dataset.txRow);
    return;
  }

  if (e.target.closest('#addCategory')) { openCategoryModal(''); return; }
  const ecat = e.target.closest('[data-edit-cat]');
  if (ecat) { openCategoryModal(ecat.dataset.editCat); return; }
  const dcat = e.target.closest('[data-delete-cat]');
  if (dcat) return deleteCategory(dcat.dataset.deleteCat);

  if (e.target.closest('#exportTxExcelBtn')) return exportTransactionsExcel();
  if (e.target.closest('#exportTxPdfBtn, #exportDashPdfBtn, #exportReportPdf, #exportAccountsPdfBtn, #exportTagsPdfBtn, #exportRulesPdfBtn')) return exportPdfPrint();
  if (e.target.closest('#exportAccountsExcelBtn')) return exportAccountsExcel();
  if (e.target.closest('#exportTagsExcelBtn')) return exportTagsExcel();
  if (e.target.closest('#exportRulesExcelBtn')) return exportRulesExcel();
  if (e.target.closest('#exportDashHtmlBtn')) {
    return exportVisualReportHtml('Dashboard Summary', $('#dashboardRangeLabel')?.textContent || '', [
      { id: 'dashboardWeekChart', label: 'Weekly Cash Flow' },
      { id: 'dashboardPeriodChart', label: 'Period Trend' },
      { id: 'dashboardYearChart', label: 'Last 12 Months' }
    ]);
  }
  if (e.target.closest('#exportReportHtml')) {
    return exportVisualReportHtml('Reports & Insights', $('#reportPeriodLabel')?.textContent || '', [
      { id: 'cashFlowChart', label: 'Trend Over Time' },
      { id: 'reportExpenseDonut', label: 'Share by Tag' }
    ], $('#expenseBreakdown')?.innerHTML || '');
  }

  if (e.target.closest('#previewStatementBtn')) {
    const em = $('#statementEmailSetting')?.value.trim() || db.settings?.statementEmail || 'maheshpatukale@gmail.com';
    db.settings ??= {}; db.settings.statementEmail = em; db.settings.lastStatementMonth = today().slice(0, 7); save();
    show('Monthly Statement Preview', `<p class="muted">Prepared for <b>${esc(em)}</b> · Month: <b>${esc(today().slice(0, 7))}</b></p><div class="note" style="margin-bottom:10px">In local browser mode, download the HTML statement below; when hosted on Google Apps Script with a daily trigger, it emails automatically on the 1st of each month.</div><button class="btn" id="dlStmtFromModal">Download statement (HTML)</button>`);
    $('#dlStmtFromModal').onclick = () => download(`amp-statement-${today().slice(0, 7)}.html`, buildMonthlyStatementHtml(), 'text/html');
    return;
  }
  if (e.target.closest('#downloadStatementHtmlBtn')) {
    download(`amp-statement-${today().slice(0, 7)}.html`, buildMonthlyStatementHtml(), 'text/html');
    toast('Downloaded monthly statement HTML');
    return;
  }

  let settleButton = e.target.closest('[data-settle-iou]');
  if (settleButton) { const debt = db.ious.find(x => x.id === settleButton.dataset.settleIou); if (debt) settle(debt); return; }
  const editIouTxBtn = e.target.closest('[data-edit-iou-tx]');
  if (editIouTxBtn) { editIouLinkedTxModal(editIouTxBtn.dataset.editIouTx, editIouTxBtn.dataset.parentIou); return; }
  const reviewDelIouBtn = e.target.closest('[data-review-delete-iou]');
  if (reviewDelIouBtn) { reviewDeleteIouModal(reviewDelIouBtn.dataset.reviewDeleteIou); return; }
  if (e.target.closest('#enableNotifications')) {
    if (!('Notification' in window)) return toast('This browser does not support notifications.');
    Notification.requestPermission().then(x => toast(x === 'granted' ? 'Browser reminders enabled' : 'Notification permission was not granted'));
    return;
  }
  if (e.target.closest('#addReminder')) return reminderForm();
  const er = e.target.closest('[data-edit-reminder]'); if (er) return reminderForm(db.reminders.find(r => r.id === er.dataset.editReminder));
  const dr = e.target.closest('[data-delete-reminder]'); if (dr) { db.reminders = db.reminders.filter(r => r.id !== dr.dataset.deleteReminder); save(); return; }
  if (e.target.closest('#addTag')) return addTag();
  if (e.target.closest('#addRule')) return ruleForm();
  const erule = e.target.closest('[data-edit-rule]'); if (erule) return ruleForm(db.rules.find(r => r.id === erule.dataset.editRule));
  const drule = e.target.closest('[data-delete-rule]'); if (drule) { const item = db.rules.find(r => r.id === drule.dataset.deleteRule); if (item) deleteRule(item); return; }
  let b = e.target.closest('[data-open]');
  if (b) { if (b.dataset.open === 'account') accountForm(); else if (b.dataset.open === 'transaction') transactionForm(); else if (b.dataset.open === 'iou') iouForm(); return; }
  let tag = e.target.closest('[data-rename-tag]'); if (tag) return renameTag(tag.dataset.renameTag);
  let dtag = e.target.closest('[data-delete-tag]'); if (dtag) return deleteTag(dtag.dataset.deleteTag);
  let eb = e.target.closest('[data-edit-account]'); if (eb) return accountForm(account(eb.dataset.editAccount));
  let da = e.target.closest('[data-delete-account]'); if (da) return deleteAccount(account(da.dataset.deleteAccount));
  let dt = e.target.closest('[data-delete-tx]'); if (dt) return deleteTx(db.transactions.find(t => t.id === dt.dataset.deleteTx));
  let io = e.target.closest('.iou'); if (io) { let x = db.ious.find(i => i.id === io.dataset.id); if (x) iouDetails(x); return; }
  if (e.target.closest('#data') || e.target.closest('#sideData') || e.target.closest('#settingsData')) backupPanel();
  if (e.target.closest('#close')) hide();

  const v = e.target.closest('[data-view]');
  if (v) {
    e.preventDefault();
    const m = v.dataset.menu;
    if (m) { const sub = document.getElementById(m); sub?.classList.toggle('expanded'); v.classList.toggle('expanded'); }
    switchView(v.dataset.view);
    return;
  }
  const ac = e.target.closest('[data-account-nav]');
  if (ac) {
    accountFilter = ac.dataset.accountNav;
    const select = $('#filterAccount'); if (select) select.value = accountFilter;
    allTxPage = 0; switchView('transactionsSection'); renderAllTransactions();
    return;
  }
});

$('#syncMode')?.addEventListener('change', async () => { db.settings ??= {}; db.settings.autoSync = $('#syncMode').value === 'auto'; await save(); });
$('#backupMode')?.addEventListener('change', async () => { db.settings ??= {}; db.settings.backupMode = $('#backupMode').value === 'manual' ? 'manual' : 'single'; await save(); });
$('#maskDefaultSetting')?.addEventListener('change', async () => { db.settings ??= {}; db.settings.maskBalancesDefault = $('#maskDefaultSetting').value === 'true'; maskAccountValues = db.settings.maskBalancesDefault; await save(); });
$('#defaultStatusSetting')?.addEventListener('change', async () => { db.settings ??= {}; db.settings.defaultStatus = $('#defaultStatusSetting').value || 'Cleared'; await save(); });
$('#statementEmailSetting')?.addEventListener('change', async () => { db.settings ??= {}; db.settings.statementEmail = $('#statementEmailSetting').value.trim(); await save(); });
$('#statementPromptSetting')?.addEventListener('change', async () => { db.settings ??= {}; db.settings.statementPrompt = $('#statementPromptSetting').value; await save(); });
$('#syncNowSetting')?.addEventListener('click', () => { if (!driveConnected()) return cloudPanel(); pushDrive(true).then(ok => toast(ok ? 'Synced to Google Drive' : 'Sync not started')).catch(e => toast(e.message)); });
$('#driveBackupNow')?.addEventListener('click', () => { if (!driveConnected()) return cloudPanel(); updateSingleDriveBackup().then(() => toast('Updated single Drive backup file')).catch(e => toast(e.message)); });
$('#driveSettingsOpen')?.addEventListener('click', cloudPanel);
$('#defaultCurrencySetting')?.addEventListener('change', () => { db.settings ??= {}; db.settings.defaultCurrency = $('#defaultCurrencySetting').value; save(); });
$('#weekStartSetting')?.addEventListener('change', () => { db.settings ??= {}; db.settings.weekStart = Number($('#weekStartSetting').value); save(); });
$('#dashboardPreset')?.addEventListener('change', e => { const custom = e.target.value === 'custom'; $('#dashboardCustomDates').classList.toggle('show', custom); dashTxPage = 0; if (!custom) renderDashboard(); });
$('#applyDashboard')?.addEventListener('click', () => { dashTxPage = 0; renderDashboard(); });
$('#dashboardCurrency')?.addEventListener('change', () => { db.settings ??= {}; db.settings.defaultCurrency = $('#dashboardCurrency').value; save(); });
$('#rangePreset')?.addEventListener('change', e => $('#customDates').classList.toggle('show', e.target.value === 'custom'));
$('#applyReport')?.addEventListener('click', renderReports);
$('#granularity')?.addEventListener('change', renderReports);
$('#reportCurrency')?.addEventListener('change', renderReports);
$('#reportAccount')?.addEventListener('change', renderReports);
$('#reportCategory')?.addEventListener('change', renderReports);
$('#reportTag')?.addEventListener('change', renderReports);
$('#tagSearch')?.addEventListener('input', () => { tagPage = 0; renderTags(); });
$('#ruleSearch')?.addEventListener('input', () => { rulePage = 0; renderRules(); });
$('#modal')?.addEventListener('click', e => { if (e.target.id === 'modal') hide(); });
$('#search')?.addEventListener('input', e => { searchText = e.target.value.toLowerCase(); allTxPage = 0; renderAllTransactions(); });
$('#filterType')?.addEventListener('change', e => { filterType = e.target.value; allTxPage = 0; renderAllTransactions(); });
$('#filterMissing')?.addEventListener('change', e => { filterMissing = e.target.value; allTxPage = 0; renderAllTransactions(); });
$('#filterAccount')?.addEventListener('change', e => { accountFilter = e.target.value; allTxPage = 0; renderAllTransactions(); });
$('#filterCategory')?.addEventListener('change', e => { categoryFilter = e.target.value; allTxPage = 0; renderAllTransactions(); });
$('#filterTag')?.addEventListener('change', e => { tagFilter = e.target.value; allTxPage = 0; renderAllTransactions(); });
window.addEventListener('resize', () => { clearTimeout(window.daybookChartResize); window.daybookChartResize = setTimeout(() => { renderReports(); renderDashboard(); }, 120); });


function parseCsvRows(text) {
  const rows = [];
  let row = [], cell = '', inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i], next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') { cell += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else cell += ch;
    } else {
      if (ch === '"') inQuotes = true;
      else if (ch === ',') { row.push(cell); cell = ''; }
      else if (ch === '\r' && next === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; i++; }
      else if (ch === '\n' || ch === '\r') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += ch;
    }
  }
  if (cell.length || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(c => String(c).trim() !== ''));
}

function normalizeImportDate(raw) {
  const s = String(raw || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return today();
}

function importCsvHistory(csvText) {
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) throw Error('CSV file has no data rows.');
  const headers = rows[0].map(h => String(h || '').trim().toLowerCase());
  const col = (...names) => headers.findIndex(h => names.includes(h));
  const iDate = col('date', 'transaction date');
  const iDesc = col('description', 'payee', 'details', 'narration');
  const iAmt = col('amount');
  const iType = col('type', 'transaction type');
  const iAcc = col('account', 'account name');
  const iCat = col('category');
  const iTags = col('tags', 'tag');
  const iStatus = col('status');
  const iMemo = col('memo', 'notes', 'note');
  const iIou = col('iou', 'iou details');

  if (iDate === -1 || iAmt === -1) throw Error('CSV must contain at least Date and Amount columns.');

  const existingKeys = new Set(db.transactions.map(t => `${t.date}|${Number(t.amount).toFixed(2)}|${(t.description || '').trim().toLowerCase()}|${t.account || ''}`));
  let added = 0, skipped = 0;

  for (let r = 1; r < rows.length; r++) {
    const line = rows[r];
    const date = normalizeImportDate(line[iDate]);
    const desc = iDesc !== -1 ? String(line[iDesc] || '').trim() : '';
    const rawAmt = Number(String(line[iAmt] || '0').replace(/,/g, '').trim());
    if (!Number.isFinite(rawAmt) || rawAmt === 0) continue;

    const accName = iAcc !== -1 ? String(line[iAcc] || '').trim() : '';
    let accObj = db.accounts.find(a => String(a.name || '').trim().toLowerCase() === accName.toLowerCase());
    if (!accObj && accName && !/^none$/i.test(accName)) {
      accObj = { id: id(), name: accName, type: /card/i.test(accName) ? 'Credit card' : /cash/i.test(accName) ? 'Cash' : 'Bank', currency: 'INR', active: true, showInMenu: true, opening: 0 };
      db.accounts.push(accObj);
    }
    const accId = accObj ? accObj.id : null;

    const rawType = iType !== -1 ? String(line[iType] || '').trim().toLowerCase() : '';
    let txType = 'expense';
    if (rawType.includes('transfer')) txType = 'transfer';
    else if (rawType.includes('settlement')) txType = 'settlement';
    else if (rawType.includes('refund')) txType = 'refund';
    else if (rawType.includes('income') || (rawType === '' && rawAmt > 0)) txType = 'income';
    else if (rawType.includes('expense') || rawAmt < 0) txType = 'expense';

    const absAmt = Math.abs(rawAmt);
    const rawTags = iTags !== -1 ? String(line[iTags] || '').trim() : '';
    const rawCat = iCat !== -1 ? String(line[iCat] || '').trim() : '';
    // If CSV comes from Buxfer, its "Tags" column holds AMP Tags and Category is inferred if not explicitly provided
    const tagStr = rawTags || '';
    const inferredCat = rawCat || inferCategoryForTag(tagStr);
    if (tagStr) ensureTagsFromString(tagStr, inferredCat);
    if (inferredCat && !(db.categories || []).includes(inferredCat)) {
      db.categories = [...new Set([...(db.categories || []), inferredCat])].sort();
    }

    const dedupKey = `${date}|${absAmt.toFixed(2)}|${desc.toLowerCase()}|${accId || ''}`;
    if (existingKeys.has(dedupKey)) { skipped++; continue; }
    existingKeys.add(dedupKey);

    db.transactions.push({
      id: id(),
      createdAt: Date.now() + added,
      type: txType,
      direction: txType === 'transfer' ? (rawAmt >= 0 ? 'in' : 'out') : undefined,
      amount: absAmt,
      date,
      account: accId,
      to: null,
      category: tagStr,
      tags: tagStr,
      tagCategory: inferredCat || '',
      description: desc || tagStr || txType,
      status: (iStatus !== -1 && String(line[iStatus] || '').trim()) || db.settings?.defaultStatus || 'Cleared',
      memo: iMemo !== -1 ? String(line[iMemo] || '').trim() : '',
      iou: iIou !== -1 ? String(line[iIou] || '').trim() : '',
      iouRole: txType === 'settlement' ? 'repayment' : undefined
    });
    added++;
  }
  return { added, skipped };
}

$('#file')?.addEventListener('change', async e => {
  let f = e.target.files[0]; if (!f) return;
  try {
    const fname = f.name.toLowerCase();
    if (fname.endsWith('.json')) {
      let incoming = JSON.parse(await f.text());
      if (!incoming.accounts || !incoming.transactions) throw Error('This is not an AMP backup.');
      const okImport = await appConfirm('Import JSON Backup', 'Load this JSON backup into AccountMoneyPlanner? Account opening balances and transactions will be loaded directly without synthetic adjustments.', 'Import Backup', false);
      if (!okImport) return;
      db = normalizeDb(incoming);
      consolidateTransferRecords();
      rebuildIousFromTransactions();
      linkImportedIous();
      extractRulesFromTransactions();
      cleanupZeroTags();
      const ok = await save(); if (!ok) return;
      hide(); toast(`Loaded ${db.transactions.length.toLocaleString()} transactions`);
    } else if (fname.endsWith('.csv')) {
      const text = await f.text();
      const okCsv = await appConfirm('Import CSV Transactions', 'Import transactions from this CSV file? Existing Tags will auto-map to matching Categories, and unmapped items will be marked Uncategorized / Untagged for easy editing.', 'Import CSV', false);
      if (!okCsv) return;
      const { added, skipped } = importCsvHistory(text);
      rebuildIousFromTransactions();
      extractRulesFromTransactions();
      cleanupZeroTags();
      const ok = await save(); if (!ok) return;
      hide(); toast(`Imported ${added.toLocaleString()} transaction(s)${skipped ? ` · ${skipped} duplicate(s) skipped` : ''}`);
    }
  } catch (err) { toast('Import failed: ' + err.message); }
  finally { e.target.value = ''; e.target.accept = '.json,.csv'; }
});

async function sha256Hex(str) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(str || '')));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
function isAppLockConfigured() {
  return Boolean(db.settings?.appLockHash);
}
function showAppLockScreen() {
  if (!isAppLockConfigured()) return toast('Set a passcode in Settings first to enable App Lock');
  const ov = $('#appLockOverlay');
  if (ov) {
    ov.classList.add('open');
    const inp = $('#unlockPasscodeInput');
    if (inp) { inp.value = ''; setTimeout(() => inp.focus(), 50); }
  }
}
function hideAppLockScreen() {
  $('#appLockOverlay')?.classList.remove('open');
}
$('#lockAppBtn')?.addEventListener('click', () => showAppLockScreen());
$('#lockNowFromSettingsBtn')?.addEventListener('click', () => showAppLockScreen());
$('#appAutoLockSetting')?.addEventListener('change', async () => {
  db.settings ??= {};
  db.settings.autoLockOnHide = $('#appAutoLockSetting').value === 'on';
  await save();
  toast('Auto-lock preference saved');
});
$('#saveAppLockBtn')?.addEventListener('click', async () => {
  const raw = String($('#appLockPasscodeInput')?.value || '').trim();
  if (raw.length < 4) return toast('Enter at least 4 characters for the passcode');
  db.settings ??= {};
  db.settings.appLockHash = await sha256Hex(raw);
  $('#appLockPasscodeInput').value = '';
  await save();
  toast('App Lock passcode saved');
});
$('#clearAppLockBtn')?.addEventListener('click', async () => {
  const ok = await appConfirm('Disable Passcode Lock', 'Remove the App Lock passcode from this device?', 'Disable', true);
  if (!ok) return;
  db.settings ??= {};
  delete db.settings.appLockHash;
  hideAppLockScreen();
  await save();
  toast('App Lock passcode disabled');
});
async function attemptUnlock() {
  const raw = String($('#unlockPasscodeInput')?.value || '');
  if (!raw) return toast('Enter your passcode');
  const h = await sha256Hex(raw);
  if (h === db.settings?.appLockHash) {
    hideAppLockScreen();
    toast('Workspace unlocked');
  } else {
    toast('Incorrect passcode');
  }
}
$('#unlockSubmitBtn')?.addEventListener('click', attemptUnlock);
$('#unlockPasscodeInput')?.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); attemptUnlock(); } });

const firstView = location.hash.slice(1);
if (document.getElementById(firstView)) switchView(firstView);
loadPersistentDb().then(() => maybePromptDriveOnStart());
setInterval(pollDrive, 20000);
setInterval(checkDueReminders, 30000);
document.addEventListener('visibilitychange', () => { if (document.hidden && db.settings?.autoLockOnHide && isAppLockConfigured()) showAppLockScreen(); if (!document.hidden) checkDueReminders(); });
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
setInterval(() => {
  if (checkDriveSessionTimeout()) return;
  if (driveConnected()) renderDriveBanner();
}, 15000);
['pointerdown', 'keydown', 'input'].forEach(ev => {
  document.addEventListener(ev, () => {
    if (driveAccessToken) touchDriveActivity();
  }, { passive: true });
});
