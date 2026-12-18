(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ManualEngine = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  const HEAD = ['id','label','value','version','page','quote','draft','draft_version','draft_page'];
  const MAX_BYTES = 256 * 1024, MAX_ROWS = 100, MAX_CELL = 1000;
  const SENSITIVE = new Set(['__proto__','prototype','constructor']);
  const fail = (code, message, line) => { const e = new Error(message); e.code = code; if (line != null) e.line = line; throw e; };
  const chars = s => [...s].length;
  const formula = (s, line) => {
    const x=s.trim();
    const negativeScalar=/^-\s*\d+(?:[.,]\d+)?(?:\s*[\p{L}°%][\p{L}°%0-9 /.-]*)?$/u.test(x);
    if (/^[=+@]/.test(x) || (/^-/.test(x) && !negativeScalar)) fail('FORMULA_INJECTION','formula-like cell rejected',line);
  };

  function parse(text) {
    if (typeof text !== 'string') fail('TYPE','CSV must be a string');
    const bytes = new TextEncoder().encode(text).length;
    if (bytes > MAX_BYTES) fail('FILE_TOO_LARGE','CSV exceeds 256 KiB');
    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
    for (let i=0;i<text.length;i++) {
      const c=text.charCodeAt(i);
      if ((c < 0x20 && c !== 9 && c !== 10 && c !== 13) || c === 0x7f) fail('CONTROL_CHAR','dangerous control character',1);
    }
    const rows=[]; let row=[], field='', quoted=false, afterQuote=false, line=1;
    const pushField=()=>{ row.push(field.trim()); field=''; afterQuote=false; };
    const pushRow=()=>{ pushField(); if (row.length===1 && row[0]==='') { row=[]; return; } rows.push({cells:row,line}); row=[]; };
    for(let i=0;i<text.length;i++) {
      const c=text[i];
      if (quoted) {
        if (c === '"') { if (text[i+1] === '"') { field+='"'; i++; } else { quoted=false; afterQuote=true; } }
        else { field+=c; if(c==='\n') line++; }
      } else if (afterQuote) {
        if (c===' ' || c==='\t') continue;
        if (c===',') { pushField(); }
        else if (c==='\n') { pushRow(); line++; }
        else if (c==='\r') { if(text[i+1]==='\n') i++; pushRow(); line++; }
        else fail('CSV_SYNTAX','characters after closing quote',line);
      } else if (c==='"' && field.trim()==='') { field=''; quoted=true; }
      else if (c==='"') fail('CSV_SYNTAX','bare quote in unquoted field',line);
      else if (c===',') pushField();
      else if (c==='\n') { pushRow(); line++; }
      else if (c==='\r') { if(text[i+1]==='\n') i++; pushRow(); line++; }
      else field+=c;
    }
    if (quoted) fail('CSV_SYNTAX','unterminated quoted field',line);
    if (field!=='' || row.length) pushRow();
    if (!rows.length) fail('HEADER','missing header',1);
    if (rows[0].cells.length!==HEAD.length || rows[0].cells.some((x,i)=>x!==HEAD[i])) fail('HEADER','header must be id,label,value,version,page,quote,draft,draft_version,draft_page',rows[0].line);
    if (rows.length===1) fail('DATA_ROWS','CSV must contain at least one data row',rows[0].line);
    if (rows.length-1>MAX_ROWS) fail('ROW_LIMIT','too many data rows',rows[MAX_ROWS+1]?.line);
    const out=[], seen=new Set(), version={value:null};
    for(const r of rows.slice(1)) {
      if(r.cells.length!==HEAD.length) fail('COLUMN_COUNT','each row must have 9 fields',r.line);
      const o={}; HEAD.forEach((k,i)=>{o[k]=r.cells[i]; if(chars(o[k])>MAX_CELL) fail('CELL_LIMIT','field exceeds 1000 characters',r.line); formula(o[k],r.line);});
      if(!/^[A-Za-z][A-Za-z0-9_-]{0,31}$/.test(o.id) || SENSITIVE.has(o.id)) fail('ID','invalid or sensitive id',r.line);
      if(!o.label) fail('LABEL','label is required',r.line);
      if(seen.has(o.id)) fail('DUPLICATE_ID','duplicate id',r.line); seen.add(o.id);
      if(!o.version) fail('VERSION','version is required',r.line);
      if(version.value===null) version.value=o.version; else if(o.version!==version.value) fail('MULTI_VERSION','file contains multiple versions',r.line);
      if(!/^[1-9]\d*$/.test(o.page)||!Number.isSafeInteger(Number(o.page))) fail('PAGE','page must be a positive integer',r.line);
      if(o.draft_page!=='' && (!/^[1-9]\d*$/.test(o.draft_page)||!Number.isSafeInteger(Number(o.draft_page)))) fail('DRAFT_PAGE','draft_page must be empty or a positive integer',r.line);
      out.push(o);
    }
    return out;
  }

  function inspect(row) {
    const r={}; HEAD.forEach(k=>r[k]=String(row?.[k] ?? '').trim());
    const codes=[];
    if(!r.value || !r.quote) codes.push('missing_evidence');
    if(r.draft_version!==r.version) codes.push('wrong_version');
    if(r.draft_page!==r.page) codes.push('wrong_page');
    if(r.value && r.draft!==r.value) codes.push('wrong_value');
    return codes;
  }
  function stringify(rows) {
    if(!Array.isArray(rows) || rows.length>MAX_ROWS) fail('ROW_LIMIT','rows must contain at most 100 rows');
    const normalized=rows.map((r,i)=>{ const o={}; HEAD.forEach(k=>o[k]=String(r?.[k] ?? '').trim()); return o; });
    const csvCell=(v)=>{ formula(v,null); return /[",\r\n]/.test(v)?`"${v.replaceAll('"','""')}"`:v; };
    // Reuse parse validation, including ID, version, page, limits and uniqueness.
    const result=[HEAD.join(','),...normalized.map(r=>HEAD.map(k=>csvCell(r[k])).join(','))].join('\n')+'\n';
    parse(result);
    return result;
  }
  return {parse,stringify,inspect};
});
