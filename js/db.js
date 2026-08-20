// Data layer. Talks to Supabase when config.js has real keys; otherwise
// falls back to localStorage so the app still works before you set up sync.

let supabaseClient = null;
let usingSupabase = false;

function initDb() {
  if (window.SUPABASE_URL && window.SUPABASE_ANON_KEY &&
      window.SUPABASE_URL !== 'YOUR_SUPABASE_URL') {
    supabaseClient = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
    usingSupabase = true;
  } else {
    usingSupabase = false;
  }
  return usingSupabase;
}

// ---------- localStorage fallback ----------
function lsKey(table){ return `sports_tracker_${table}`; }
function lsGetAll(table){ return JSON.parse(localStorage.getItem(lsKey(table)) || '[]'); }
function lsSaveAll(table, rows){ localStorage.setItem(lsKey(table), JSON.stringify(rows)); }
function uuid(){ return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
  const r = Math.random()*16|0, v = c==='x'?r:(r&0x3|0x8); return v.toString(16);
}); }

// ---------- generic CRUD, same shape for both backends ----------
async function dbSelect(table, opts = {}) {
  if (usingSupabase) {
    let q = supabaseClient.from(table).select('*');
    if (opts.eq) for (const [k,v] of Object.entries(opts.eq)) q = q.eq(k, v);
    if (opts.order) q = q.order(opts.order, { ascending: opts.ascending !== false });
    const { data, error } = await q;
    if (error) { console.error(error); return []; }
    return data;
  }
  let rows = lsGetAll(table);
  if (opts.eq) rows = rows.filter(r => Object.entries(opts.eq).every(([k,v]) => r[k] === v));
  if (opts.order) rows = rows.slice().sort((a,b) => (a[opts.order] > b[opts.order] ? 1 : -1) * (opts.ascending === false ? -1 : 1));
  return rows;
}

async function dbInsert(table, row) {
  if (usingSupabase) {
    const { data, error } = await supabaseClient.from(table).insert(row).select().single();
    if (error) { console.error(error); throw error; }
    return data;
  }
  const rows = lsGetAll(table);
  const withId = { id: uuid(), created_at: new Date().toISOString(), ...row };
  rows.push(withId);
  lsSaveAll(table, rows);
  return withId;
}

async function dbUpdate(table, id, patch) {
  if (usingSupabase) {
    const { data, error } = await supabaseClient.from(table).update(patch).eq('id', id).select().single();
    if (error) { console.error(error); throw error; }
    return data;
  }
  const rows = lsGetAll(table);
  const idx = rows.findIndex(r => r.id === id);
  if (idx === -1) return null;
  rows[idx] = { ...rows[idx], ...patch };
  lsSaveAll(table, rows);
  return rows[idx];
}

async function dbDelete(table, id) {
  if (usingSupabase) {
    const { error } = await supabaseClient.from(table).delete().eq('id', id);
    if (error) console.error(error);
    return;
  }
  lsSaveAll(table, lsGetAll(table).filter(r => r.id !== id));
}
