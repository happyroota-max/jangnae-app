// 이름표 인식: 사진은 휴대폰 밖으로 나가지 않는다.
const OCR = (() => {
  const hsv = (r, g, b) => {
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let h = 0;
    if (d) h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, mx ? d / mx : 0, mx / 255];
  };
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

  function load(file) {
    return new Promise((ok, no) => {
      const url = URL.createObjectURL(file), im = new Image();
      im.onload = () => {
        const k = Math.min(1, 2400 / Math.max(im.width, im.height));
        const c = canvas(Math.round(im.width * k), Math.round(im.height * k));
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); ok(c);
      };
      im.onerror = () => { URL.revokeObjectURL(url); no(new Error('사진을 열 수 없습니다')); };
      im.src = url;
    });
  }

  // 분홍색 원(이름표) 영역 찾기
  function findTags(src) {
    const k = Math.min(1, 800 / src.width), w = Math.round(src.width * k), h = Math.round(src.height * k);
    const c = canvas(w, h), x = c.getContext('2d');
    x.drawImage(src, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data, m = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      const [H, S, V] = hsv(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
      m[i] = H >= 295 && H <= 350 && S > 0.35 && V > 0.25 ? 1 : 0;
    }
    const out = [];
    for (let s = 0; s < w * h; s++) {
      if (!m[s]) continue;
      const st = [s]; m[s] = 0;
      let n = 0, x0 = w, x1 = 0, y0 = h, y1 = 0;
      while (st.length) {
        const p = st.pop(), px = p % w, py = (p / w) | 0; n++;
        x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
        for (const q of [px > 0 ? p - 1 : -1, px < w - 1 ? p + 1 : -1, p - w, p + w])
          if (q >= 0 && q < w * h && m[q]) { m[q] = 0; st.push(q); }
      }
      const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
      if (bw >= 24 && bw / bh > 0.7 && bw / bh < 1.4 && n > bw * bh * 0.3)
        out.push({ x: x0 / k, y: y0 / k, w: bw / k, h: bh / k });
    }
    return out;
  }

  // 원 안의 흰 글자만 검정으로 남긴다
  function crop(src, t, th) {
    const S = 420, c = canvas(S, S), x = c.getContext('2d');
    x.drawImage(src, t.x, t.y, t.w, t.h, 0, 0, S, S);
    const im = x.getImageData(0, 0, S, S), d = im.data, r = S / 2;
    for (let i = 0; i < S * S; i++) {
      const px = i % S, py = (i / S) | 0;
      // 분홍 바탕과 검은 테두리는 초록 성분이 낮고 흰 글자는 높다
      const ink = Math.hypot(px - r, py - r) < r * 0.85 && d[i * 4 + 1] > th;
      d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = ink ? 0 : 255;
    }
    x.putImageData(im, 0, 0);
    return c;
  }

  const jamo = s => s.replace(/\s/g, '').normalize('NFD');
  function sim(a, b) {
    a = jamo(a); b = jamo(b);
    if (!a || !b) return 0;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++)
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return 1 - prev[b.length] / Math.max(a.length, b.length);
  }

  // 읽은 글자 하나(이름표 1개)를 회원 1명과 맞춘다
  function match(text, members) {
    const hangul = text.split('\n').map(l => l.replace(/[^가-힣]/g, '')).filter(Boolean);
    const nums = (text.match(/\d+/g) || []).map(Number);
    let best = null;
    for (const m of members) {
      const s = Math.max(0, ...hangul.map(l => sim(l, m.name)));
      const num = m.no !== '' && nums.includes(Number(m.no));
      const ok = s >= 0.75 || (num && s >= 0.4);
      const score = s + (num ? 0.4 : 0);
      if (ok && (!best || score > best.score)) best = { id: m.id, score };
    }
    return best && best.id;
  }

  let worker;
  async function getWorker() {
    if (!worker) {
      const base = new URL('.', location.href).href;
      worker = await Tesseract.createWorker(['kor', 'eng'], 1, {
        workerPath: base + 'vendor/worker.min.js', corePath: base + 'vendor', langPath: base + 'lang',
        workerBlobURL: false,
      });
      await worker.setParameters({ tessedit_pageseg_mode: '6' });
    }
    return worker;
  }

  async function read(files, members, progress) {
    const w = await getWorker(), found = new Set();
    let tags = 0, unread = 0;
    for (let f = 0; f < files.length; f++) {
      const src = await load(files[f]), list = findTags(src);
      for (let i = 0; i < list.length; i++) {
        progress(`사진 ${f + 1} · 이름표 ${i + 1}/${list.length} 읽는 중`);
        let text = '', id = null;
        for (const th of [110, 95, 125]) {  // 밝기가 다른 사진에 대비해 기준을 바꿔 다시 읽는다
          text += (await w.recognize(crop(src, list[i], th))).data.text + '\n';
          if ((id = match(text, members))) break;
        }
        tags++;
        if (id) found.add(id); else unread++;
      }
      if (!list.length) {  // 분홍 이름표를 못 찾으면 사진 전체를 읽는다
        progress(`사진 ${f + 1} 전체 읽는 중`);
        const { data } = await w.recognize(src);
        for (const l of data.text.split('\n'))
          for (const word of [l.replace(/[^가-힣]/g, ''), ...l.split(/\s+/)]) {
            const m = members.find(m => sim(word.replace(/[^가-힣]/g, ''), m.name) >= 0.85);
            if (m) found.add(m.id);
          }
      }
    }
    return { ids: [...found], tags, unread };
  }
  return { read, findTags, crop, load, match, getWorker };
})();
