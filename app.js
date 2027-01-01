const KEY = 'jnfc';
const DB = Object.assign({ members: [], att: {}, rules: [], hist: [], revised: '' }, JSON.parse(localStorage.getItem(KEY) || '{}'));
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(DB)); return true; } catch (e) { alert('저장하지 못했습니다. 휴대폰 저장 공간을 확인해 주세요.'); return false; } };
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const dayName = d => { const t = new Date(d + 'T00:00'); return `${t.getMonth() + 1}월 ${t.getDate()}일 (${'일월화수목금토'[t.getDay()]})`; };
const dot = d => d ? d.split('-').map(Number).join('. ') + '.' : '-';
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const byNo = (a, b) => (a.no === '' ? 1e9 : +a.no) - (b.no === '' ? 1e9 : +b.no) || a.name.localeCompare(b.name, 'ko');
const member = id => DB.members.find(m => m.id === id);
const active = () => DB.members.filter(m => !m.left).sort(byNo);
const season = () => { const y = Object.keys(DB.att).sort().pop(); return y ? y.slice(0, 4) : today().slice(0, 4); };

const S = { view: 'home', date: today(), sel: new Set(), files: [], draft: null, form: null, withHist: false };

/* ---------- 배경: 축구장과 중앙선 원 안의 엠블럼 ---------- */
// 축구장 선은 화면 크기에 맞춰 그린다. 아래 선은 항상 하단 메뉴 위에 온다.
function draw() {
  const box = $('#bg').getBoundingClientRect(), W = box.width, H = box.height, k = Math.min(W, 480) / 390, cx = W / 2;
  const top = 52 * k, bottom = $('#tabs').getBoundingClientRect().top - box.top - 12, h = bottom - top, cy = top + h / 2;
  const x = 14 * k, pw = 220 * k, ph = Math.min(105 * k, h * .15), gw = 110 * k, gh = ph * .38, arc = ph * .37;
  const rect = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`;
  $('#bg').innerHTML = `<svg viewBox="0 0 ${W} ${H}">${Array.from({ length: 12 }, (_, i) => `<rect y="${i * H / 12}" width="${W}" height="${H / 12 + 1}" fill="${i % 2 ? '#1f6b35' : '#25773d'}"/>`).join('')}
<g fill="none" stroke="rgba(255,255,255,.5)" stroke-width="2.5">${rect(x, top, W - 2 * x, h)}<path d="M${x} ${cy}H${W - x}"/><circle id="cc" cx="${cx}" cy="${cy}" r="${104 * k}"/>
${rect(cx - pw / 2, top, pw, ph)}${rect(cx - gw / 2, top, gw, gh)}<path d="M${cx - 47 * k} ${top + ph}Q${cx} ${top + ph + arc} ${cx + 47 * k} ${top + ph}"/>
${rect(cx - pw / 2, bottom - ph, pw, ph)}${rect(cx - gw / 2, bottom - gh, gw, gh)}<path d="M${cx - 47 * k} ${bottom - ph}Q${cx} ${bottom - ph - arc} ${cx + 47 * k} ${bottom - ph}"/></g>
<image id="em" href="emblem.png" x="${cx - 68 * k}" y="${cy - 99 * k}" width="${136 * k}" height="${189 * k}"/></svg>`;
  $('#em').style.opacity = S.view === 'home' ? 1 : .38;
}

const head = (t, s, input = '') => `<div class="head"><h1>${t}</h1><p>${s}</p>${input}</div>`;
const dateHead = t => head(t, `${dayName(S.date)} 정기 운동 ▾`, `<input type="date" value="${S.date}" data-c="date">`);
const seg = on => `<div class="seg">${[['check', '명단 체크'], ['photo', '사진 업로드'], ['log', '저장 기록']].map(([v, n]) => `<button class="${v === on ? 'on' : ''}" data-a="go" data-v="${v}">${n}</button>`).join('')}</div>`;
const search = '<input class="card search" data-i="search" placeholder="🔍 이름 또는 등번호 검색">';
const checkRow = m => `<button class="row" data-a="toggle" data-v="${m.id}" data-k="${esc(m.name + ' ' + m.no)}"><i>${esc(m.no)}</i><span>${esc(m.name)}</span><em class="${S.sel.has(m.id) ? 'y' : ''}">${S.sel.has(m.id) ? '✓' : ''}</em></button>`;
const list = (rows, empty) => `<div class="card list">${rows.join('') || `<div class="row"><span>${empty}</span></div>`}</div>`;

// 출석 수정 초안: 저장된 기록(base)과 현재 선택(ids)
const draftFor = (ids, mode, photo = []) => ({ mode, base: [...(DB.att[S.date] || [])], ids: [...ids], out: [], photo });

const V = {
  home: () => `<div class="center"><div class="title">장내FC</div><div class="gold">${season()} 시즌</div></div>
    <div class="stats"><div class="card"><small>올해 운동</small><b>${Object.keys(DB.att).filter(d => d.startsWith(season())).length}회</b></div><div class="card"><small>등록 회원</small><b>${active().length}명</b></div></div>
    <div class="gap"></div><button class="btn primary" data-a="today" data-v="check">오늘 출석 체크</button><button class="btn" data-a="today" data-v="photo">사진으로 출석 올리기</button>
    <div class="grid"><button class="btn" data-a="go" data-v="rank">🏆<span>출석 우수회원</span></button><button class="btn" data-a="go" data-v="rules">📘<span>정관</span></button></div>`,

  check: () => `${dateHead('출석 체크')}${seg('check')}${search}${list(DB.members.filter(m => !m.left || S.sel.has(m.id)).sort(byNo).map(checkRow), '회원 탭에서 회원을 먼저 등록해 주세요')}
    <button class="btn primary" data-a="saveCheck">${S.sel.size}명 출석 저장</button>`,

  photo: () => `${dateHead('사진 업로드')}${seg('photo')}
    ${S.files.length ? `<div class="thumbs">${S.files.map(f => `<img src="${f.url}" alt="">`).join('')}</div>` : '<div class="card drop">📷<b>이름표 사진 1~2장</b><small>이름표가 겹치지 않게 정면에서 찍어 주세요</small></div>'}
    <label class="btn">사진 찍기<input type="file" accept="image/*" capture="environment" data-c="file" hidden></label>
    <label class="btn">앨범에서 선택<input type="file" accept="image/*" multiple data-c="file" hidden></label>
    <button class="btn primary" data-a="readTags" id="read">이름표 읽기</button>`,

  log: () => `${head('출석 기록', '날짜를 누르면 수정할 수 있습니다')}${seg('log')}
    ${list(Object.keys(DB.att).sort().reverse().map(d => `<button class="row" data-a="edit" data-v="${d}"><span>${d.slice(0, 4)}. ${dayName(d)}</span><b>${DB.att[d].length}명</b><small>수정 ›</small></button>`), '저장한 출석이 없습니다')}`,

  result: () => {
    const D = S.draft, saved = D.mode === 'edit';
    const rows = D.ids.map(member).filter(Boolean).sort(byNo).map(m => `<div class="row" data-k="${esc(m.name + ' ' + m.no)}"><i>${esc(m.no)}</i><span>${esc(m.name)}</span>${saved ? '' : `<small class="${D.photo.includes(m.id) ? '' : 'gold'}">${D.photo.includes(m.id) ? '사진 인식' : D.base.includes(m.id) ? '저장됨' : '직접 추가'}</small>`}<button data-a="remove" data-v="${m.id}"><u>제외</u></button></div>`);
    const outs = D.out.map(member).filter(Boolean).map(m => `<div class="card ex"><span>제외함 · <s>${esc(m.name)} ${esc(m.no)}</s></span><button data-a="restore" data-v="${m.id}"><u class="gold">되돌리기</u></button></div>`).join('');
    const adds = saved ? D.ids.filter(i => !D.base.includes(i)).map(member).map(m => `<div class="card ex"><span>추가함 · ${esc(m.name)} ${esc(m.no)}</span><button data-a="cancel" data-v="${m.id}"><u>취소</u></button></div>`).join('') : '';
    return `${saved ? head('출석 수정', `${dayName(S.date)} · 저장된 출석 ${D.base.length}명`) : head('인식 결과 확인', `${dayName(S.date)} 정기 운동`)}
    ${saved ? search : `<div class="thumbs">${S.files.map(f => `<img src="${f.url}" alt="">`).join('')}</div>${D.note ? `<div class="note">${D.note}</div>` : ''}`}
    ${list(rows, '출석한 회원이 없습니다')}${outs}${adds}<button class="btn" data-a="openAdd">＋ 회원 직접 추가</button>
    <button class="btn primary" data-a="saveDraft">${saved ? `변경 내용 저장 (${D.ids.length}명)` : `${D.ids.length}명 출석 저장`}</button>`;
  },

  add: () => `${head('회원 직접 추가', '출석에 없는 회원을 선택하세요')}${search}${list(active().filter(m => !S.draft.ids.includes(m.id)).map(checkRow), '추가할 회원이 없습니다')}
    <button class="btn primary" data-a="confirmAdd">${S.sel.size}명 추가</button>`,

  rank: () => {
    const y = season(), days = Object.keys(DB.att).filter(d => d.startsWith(y)), n = {};
    days.forEach(d => DB.att[d].forEach(id => n[id] = (n[id] || 0) + 1));
    const all = active().filter(m => n[m.id]).map(m => ({ m, c: n[m.id] })).sort((a, b) => b.c - a.c || byNo(a.m, b.m));
    all.forEach((r, i) => r.r = i && all[i - 1].c === r.c ? all[i - 1].r : i + 1);
    const top = all.filter(r => r.r <= 10), ties = top.filter(r => r.r === top[top.length - 1]?.r).length;
    S.share = `장내FC ${y}년 출석 우수회원\n총 ${days.length}회 운동\n\n` + top.map(r => `${r.r}위 ${r.m.name} (${r.c}회)`).join('\n');
    return `${head('출석 우수회원', `${y}년 1월 ~ 12월 · 총 ${days.length}회`)}
    ${list(top.map(r => `<div class="row"><i class="${r.r < 4 ? 'top' : ''}">${r.r}</i><span>${esc(r.m.name)}</span><small>${Math.round(r.c / days.length * 100)}%</small><b>${r.c}회</b></div>`), '저장한 출석이 없습니다')}
    ${top.length > 10 ? `<div class="note">${top[top.length - 1].r}위 동률 ${ties}명 포함 · 총 ${top.length}명 선정</div>` : ''}
    ${top.length ? '<button class="btn primary" data-a="share">선정 결과 공유</button>' : ''}`;
  },

  members: () => `${head('회원 관리', `등록 회원 ${active().length}명`)}${search}
    <div class="note">배번과 연락처는 칸을 눌러 고치면 바로 저장됩니다. 이름을 누르면 수정·삭제합니다.</div>
    <div class="card gridt"><div class="gr gh"><span>배번</span><span>회원명</span><span>연락처</span><span>생년월일</span></div>
    ${active().map(m => `<div class="gr" data-k="${esc(m.name + ' ' + m.no)}"><input data-g="no" data-id="${m.id}" value="${esc(m.no)}" inputmode="numeric" aria-label="배번"><button data-a="member" data-v="${m.id}">${esc(m.name)}</button><input data-g="tel" data-id="${m.id}" value="${esc(m.tel)}" type="tel" aria-label="연락처"><span>${esc(m.born)}</span></div>`).join('') || '<div class="gr"><span class="empty">등록한 회원이 없습니다</span></div>'}</div>
    <button class="btn primary" data-a="member" data-v="">＋ 회원 추가</button>
    <label class="btn">명단 파일 가져오기<input type="file" accept=".json,application/json" data-c="import" hidden></label>`,

  member: () => {
    const f = S.form, field = (l, k, extra = '') => `<label class="card field"><small>${l}</small><input data-f="${k}" value="${esc(f[k])}" ${extra}></label>`;
    return `${head(f.id ? '회원 수정' : '회원 추가', '회원 정보를 입력한 뒤 저장하세요')}
    ${field('회원명', 'name')}${field('배번', 'no', 'inputmode="numeric"')}${field('연락처', 'tel', 'type="tel"')}${field('생년월일', 'born', 'inputmode="decimal" placeholder="1975.07.02"')}
    <button class="btn primary" data-a="saveMember">저장</button>
    ${f.id ? '<button class="btn" data-a="delMember">회원 삭제</button>' : ''}`;
  },

  rules: () => {
    let ch = null;
    const body = sortedRules().map(a => `${a.ch !== ch ? `<h3>${esc(ch = a.ch)}</h3>` : ''}<button class="a" data-a="article" data-v="${a.id}" data-k="${esc([a.ch, a.no, a.title, a.body].join(' '))}"><b>${esc(a.no)} (${esc(a.title)})</b><p>${esc(a.body)}</p></button>`).join('');
    return `${head('정관', DB.revised ? `최종 개정 ${dot(DB.revised)}` : '등록한 조항이 없습니다')}<input class="card search" data-i="search" placeholder="🔍 조항 내용 검색">
    <div class="card art">${body || '<h3>조항 편집을 눌러 첫 조항을 추가하세요</h3>'}</div>
    <div class="three"><button class="btn" data-a="article" data-v="">조항 편집</button><button class="btn" data-a="go" data-v="history">개정 이력</button><button class="btn" data-a="go" data-v="export">PDF 내보내기</button></div>`;
  },

  article: () => {
    const f = S.form, field = (l, k, ph) => `<label class="card field"><small>${l}</small><input data-f="${k}" value="${esc(f[k])}" placeholder="${ph}"></label>`;
    return `${head('조항 편집', esc(f.ch) || '새 조항')}${field('장', 'ch', '제1장 총칙')}${field('조 번호', 'no', '제1조')}${field('제목', 'title', '명칭')}
    <label class="card field"><small>내용</small><textarea data-f="body">${esc(f.body)}</textarea></label>
    <label class="card field date"><small>개정일</small><input type="date" data-f="date" value="${f.date}" style="position:static;opacity:1"></label>
    <button class="btn primary" data-a="saveArticle">개정 저장</button><div class="two"><button class="btn" data-a="newArticle">조항 추가</button><button class="btn" data-a="delArticle">조항 삭제</button></div>`;
  },

  history: () => `${head('개정 이력', '바뀐 내용을 신·구 대조로 보관합니다')}
    ${DB.hist.slice().reverse().map(h => `<div class="card diff"><h3>${dot(h.date)} · ${esc(h.no)} ${h.kind}</h3>${h.before ? `<small>개정 전</small><p><s>${esc(h.before)}</s></p>` : ''}${h.after ? `<small>개정 후</small><p>${esc(h.after)}</p>` : ''}</div>`).join('') || '<div class="card diff"><p>개정 이력이 없습니다</p></div>'}`,

  export: () => {
    let ch = null;
    const blocks = [{ t: 'title', s: '장내FC 정관' }];
    sortedRules().forEach(a => { if (a.ch !== ch) blocks.push({ t: 'h', s: ch = a.ch }); blocks.push({ s: `${a.no} (${a.title}) ${a.body}` }); });
    if (S.withHist && DB.hist.length) { blocks.push({ t: 'h', s: '개정 이력' }); DB.hist.forEach(h => blocks.push({ s: `${dot(h.date)} ${h.no} ${h.kind}${h.before ? '\n개정 전: ' + h.before : ''}${h.after ? '\n개정 후: ' + h.after : ''}` })); }
    S.pages = PDF.pages(blocks);
    return `${head('PDF 내보내기', '내보낼 내용을 확인하세요')}<div class="paper">${S.pages.map(c => `<img src="${c.toDataURL('image/jpeg', .7)}" alt="">`).join('')}</div>
    <button class="card ex" data-a="withHist"><span>개정 이력 포함</span><u class="gold">${S.withHist ? '포함' : '포함 안 함'} ▾</u></button><button class="btn primary" data-a="sharePdf">PDF 만들어 공유</button>`;
  },
};

const num = s => +(String(s).match(/\d+/) || [1e9])[0];
const sortedRules = () => DB.rules.slice().sort((a, b) => num(a.ch) - num(b.ch) || num(a.no) - num(b.no));
const text = a => `(${a.title}) ${a.body}`;

const TABS = [['home', '홈', ['home']], ['check', '출석', ['check', 'photo', 'log', 'result', 'add']], ['rank', '순위', ['rank']], ['rules', '정관', ['rules', 'article', 'history', 'export']], ['members', '회원', ['members', 'member']]];
function render(keep) {
  const y = scrollY;
  $('#app').innerHTML = V[S.view]();
  $('#tabs').innerHTML = TABS.map(([v, n, g]) => `<button class="${g.includes(S.view) ? 'on' : ''}" data-a="go" data-v="${v}">${n}</button>`).join('');
  draw();
  scrollTo(0, keep ? y : 0);
  fit();
}
// 홈: 화면 크기가 달라도 첫 버튼이 중앙선 원(엠블럼) 아래에 오게 한다
function fit() {
  const g = $('.gap'); if (!g) return;
  g.style.minHeight = g.style.height = '0';
  const space = $('#tabs').getBoundingClientRect().top - 12 - $('.grid').getBoundingClientRect().bottom - scrollY;
  g.style.height = Math.max(0, space) + 'px';   // 세 줄을 하단 메뉴 바로 위까지 내린다

}
addEventListener('resize', () => { draw(); fit(); });
// 아이폰은 실행 직후 화면 높이가 바뀌어도 resize를 알리지 않을 때가 있어 배경 크기를 직접 지켜본다
new ResizeObserver(() => { draw(); fit(); }).observe($('#bg'));
const go = v => { if (v === 'check') S.sel = new Set(DB.att[S.date] || []); if (v === 'add') S.sel = new Set(); S.view = v; render(); };

async function share(data, fallback) {
  if (navigator.canShare ? navigator.canShare(data) : navigator.share) { try { await navigator.share(data); } catch (e) { if (e.name !== 'AbortError') alert('공유하지 못했습니다'); } }
  else fallback();
}

const A = {
  go,
  today: v => { S.date = today(); clearFiles(); go(v); },
  toggle: id => { S.sel.has(id) ? S.sel.delete(id) : S.sel.add(id); const e = document.querySelector(`[data-a=toggle][data-v="${id}"] em`); e.className = S.sel.has(id) ? 'y' : ''; e.textContent = S.sel.has(id) ? '✓' : ''; $('.btn.primary').textContent = `${S.sel.size}명 ${S.view === 'add' ? '추가' : '출석 저장'}`; },
  saveCheck: () => store([...S.sel]),
  edit: d => { S.date = d; S.draft = draftFor(DB.att[d], 'edit'); go('result'); },
  remove: id => { const D = S.draft; D.ids = D.ids.filter(i => i !== id); D.out.push(id); render(true); },
  restore: id => { const D = S.draft; D.out = D.out.filter(i => i !== id); D.ids.push(id); render(true); },
  cancel: id => { S.draft.ids = S.draft.ids.filter(i => i !== id); render(true); },
  openAdd: () => go('add'),
  confirmAdd: () => { const D = S.draft; S.sel.forEach(id => { D.ids.push(id); D.out = D.out.filter(i => i !== id); }); go('result'); },
  saveDraft: () => store(S.draft.ids),
  async readTags() {
    if (!S.files.length) return alert('사진을 먼저 찍거나 골라 주세요');
    if (!active().length) return alert('회원 탭에서 회원을 먼저 등록해 주세요');
    const b = $('#read'), msg = t => { b.textContent = t; };
    b.disabled = true; msg('글자 인식 준비 중');
    try {
      const r = await OCR.read(S.files.map(f => f.file), active(), msg);
      if (S.view !== 'photo') return;
      const prev = DB.att[S.date] || [];   // 이미 저장한 날짜면 기존 출석에 더한다
      S.draft = draftFor(new Set([...prev, ...r.ids]), 'photo', r.ids);
      S.draft.note = r.tags ? `이름표 ${r.tags}개 중 ${r.tags - r.unread}개를 회원과 맞췄습니다` : `이름표 ${r.ids.length}개를 읽었습니다`;
      go('result');
    } catch (e) { console.error(e); alert('사진을 읽지 못했습니다. 다시 시도해 주세요.'); b.disabled = false; msg('이름표 읽기'); }
  },
  share: () => share({ text: S.share }, () => navigator.clipboard.writeText(S.share).then(() => alert('결과를 복사했습니다'))),
  member: id => { S.form = { ...(member(id) || { id: '', name: '', no: '', tel: '', born: '' }) }; go('member'); },
  saveMember() {
    const f = S.form; f.name = f.name.trim(); f.no = String(f.no).trim();
    if (f.born && !/^\d{4}([.\-]\d{1,2}){0,2}$/.test(f.born.trim())) return alert('생년월일은 1975.07.02 형식으로 입력해 주세요');
    if (!f.name) return alert('이름을 입력해 주세요');
    if (f.no && !/^\d+$/.test(f.no)) return alert('등번호는 숫자로 입력해 주세요');
    if (f.no && active().some(m => m.id !== f.id && m.no === f.no) && !confirm('같은 등번호의 회원이 있습니다. 저장할까요?')) return;
    if (f.id) Object.assign(member(f.id), f); else DB.members.push({ ...f, id: uid() });
    if (save()) go('members');
  },
  delMember() {
    const m = member(S.form.id);
    if (!confirm(`${m.name} 회원을 삭제할까요? 이 회원의 출석 기록도 함께 지워지며 되돌릴 수 없습니다.`)) return;
    DB.members = DB.members.filter(x => x !== m);
    for (const d in DB.att) { DB.att[d] = DB.att[d].filter(id => id !== m.id); if (!DB.att[d].length) delete DB.att[d]; }
    if (save()) go('members');
  },
  article: id => {
    const a = DB.rules.find(r => r.id === id);
    if (!a && DB.rules.length) return alert('고칠 조항을 눌러 주세요. 새 조항은 조항을 연 화면의 "조항 추가"로 넣습니다.');
    S.form = a ? { ...a, date: today() } : { id: '', ch: '', no: '', title: '', body: '', date: today() }; go('article');
  },
  newArticle: () => { S.form = { id: '', ch: S.form?.ch || '', no: '', title: '', body: '', date: today() }; go('article'); },
  saveArticle() {
    const { date, ...a } = S.form;
    if (!a.no.trim() || !a.body.trim()) return alert('조 번호와 내용을 입력해 주세요');
    const old = DB.rules.find(r => r.id === a.id);
    if (old && ['ch', 'no', 'title', 'body'].every(k => old[k] === a[k])) return go('rules');
    DB.hist.push({ date, no: a.no, kind: old ? '수정' : '신설', before: old ? text(old) : '', after: text(a) });
    if (old) Object.assign(old, a); else DB.rules.push({ ...a, id: uid() });
    DB.revised = date; if (save()) go('rules');
  },
  delArticle() {
    const old = DB.rules.find(r => r.id === S.form.id);
    if (!old) return go('rules');
    if (!confirm(`${old.no}를 삭제할까요?`)) return;
    DB.hist.push({ date: S.form.date, no: old.no, kind: '삭제', before: text(old), after: '' });
    DB.rules = DB.rules.filter(r => r !== old); DB.revised = S.form.date; if (save()) go('rules');
  },
  withHist: () => { S.withHist = !S.withHist; render(true); },
  sharePdf() {
    const f = PDF.file(S.pages);
    share({ files: [f] }, () => { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); });
  },
};

function store(ids) {
  if (!ids.length && !DB.att[S.date]) return alert('출석한 회원을 선택해 주세요');
  if (!ids.length) { if (!confirm(`${dayName(S.date)} 출석 기록을 삭제할까요?`)) return; delete DB.att[S.date]; }
  else DB.att[S.date] = ids;
  if (save()) { clearFiles(); go('log'); }
}
function clearFiles() { S.files.forEach(f => URL.revokeObjectURL(f.url)); S.files = []; }

document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) A[b.dataset.a](b.dataset.v); });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.f) S.form[t.dataset.f] = t.value;
  if (t.dataset.i === 'search') { const q = t.value.trim(); document.querySelectorAll('[data-k]').forEach(r => r.hidden = !r.dataset.k.includes(q)); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.g) { editCell(t); return; }
  if (t.dataset.c === 'date' && t.value) { S.date = t.value; go(S.view); }
  if (t.dataset.c === 'import' && t.files.length) { importMembers(t.files[0]); t.value = ''; return; }
  if (t.dataset.c === 'file' && t.files.length) {
    const more = [...t.files].map(file => ({ file, url: URL.createObjectURL(file) }));
    S.files = [...S.files, ...more].slice(-2); render();
  }
});
// 그리드에서 고친 값은 바로 저장한다
function editCell(t) {
  const m = member(t.dataset.id), k = t.dataset.g, v = t.value.trim();
  if (k === 'no' && v && !/^\d+$/.test(v)) { alert('배번은 숫자로 입력해 주세요'); t.value = m.no; return; }
  if (k === 'no' && v && v !== m.no && active().some(x => x !== m && x.no === v) && !confirm('같은 배번의 회원이 있습니다. 저장할까요?')) { t.value = m.no; return; }
  m[k] = t.value = v;
  t.closest('.gr').dataset.k = m.name + ' ' + m.no;
  save();
}

// 명단 파일은 휴대폰 안에서만 읽는다. 이름과 배번이 같은 회원은 건너뛴다.
async function importMembers(file) {
  let rows;
  try { rows = JSON.parse(await file.text()).members; if (!Array.isArray(rows)) throw 0; }
  catch (e) { return alert('명단 파일이 아닙니다'); }
  const str = v => String(v ?? '').trim();
  const key = m => str(m.name) + '|' + str(m.no), have = new Set(active().map(key));
  const add = rows.filter(r => r && str(r.name) && !have.has(key(r))).map(r => ({ name: str(r.name), no: str(r.no), tel: str(r.tel), born: str(r.born) }));
  add.forEach((m, i) => { m.id = uid() + i; });
  if (!confirm(`${add.length}명을 추가합니다. 이미 있는 ${rows.length - add.length}명은 건너뜁니다.`)) return;
  DB.members.push(...add);
  if (save()) go('members');
}

navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
render();
