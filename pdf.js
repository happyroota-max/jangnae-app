// 정관을 A4 이미지 쪽으로 그린 뒤 PDF로 묶는다 (한글 글꼴 문제 없음)
const PDF = (() => {
  const W = 1240, H = 1754, M = 110;
  function pages(blocks) {
    const out = []; let c, x, y;
    const add = () => { c = document.createElement('canvas'); c.width = W; c.height = H; x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.fillStyle = '#111'; x.textBaseline = 'top'; out.push(c); y = M; };
    add();
    for (const b of blocks) {
      const size = b.t === 'title' ? 48 : b.t === 'h' ? 32 : 27, lh = size * 1.6;
      x.font = `${b.t ? 700 : 400} ${size}px P, sans-serif`;
      const lines = [];
      for (const para of String(b.s).split('\n')) {
        let line = '';
        for (const ch of para) { if (x.measureText(line + ch).width > W - M * 2) { lines.push(line); line = ch; } else line += ch; }
        lines.push(line);
      }
      if (b.t === 'h') y += 20;
      for (const l of lines) {
        if (y + lh > H - M) { const f = x.font; add(); x.font = f; }
        x.fillText(l, b.t === 'title' ? (W - x.measureText(l).width) / 2 : M, y); y += lh;
      }
      y += b.t === 'title' ? 30 : 8;
    }
    return out;
  }
  function file(canvases) {
    const enc = new TextEncoder(), parts = [], off = []; let len = 0;
    const push = d => { const u = typeof d === 'string' ? enc.encode(d) : d; parts.push(u); len += u.length; };
    const obj = (n, head, stream) => { off[n] = len; push(`${n} 0 obj\n${head}\n`); if (stream) { push('stream\n'); push(stream); push('\nendstream\n'); } push('endobj\n'); };
    push('%PDF-1.4\n');
    const n = canvases.length;
    obj(1, '<</Type/Catalog/Pages 2 0 R>>');
    obj(2, `<</Type/Pages/Count ${n}/Kids[${canvases.map((_, i) => 3 + i * 3 + ' 0 R').join(' ')}]>>`);
    canvases.forEach((c, i) => {
      const p = 3 + i * 3, jpg = Uint8Array.from(atob(c.toDataURL('image/jpeg', .92).split(',')[1]), ch => ch.charCodeAt(0));
      const draw = 'q 595 0 0 842 0 0 cm /I Do Q';
      obj(p, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</XObject<</I ${p + 2} 0 R>>>>/Contents ${p + 1} 0 R>>`);
      obj(p + 1, `<</Length ${draw.length}>>`, draw);
      obj(p + 2, `<</Type/XObject/Subtype/Image/Width ${c.width}/Height ${c.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>`, jpg);
    });
    const xref = len, total = 3 + n * 3;
    push(`xref\n0 ${total}\n0000000000 65535 f \n`);
    for (let i = 1; i < total; i++) push(String(off[i]).padStart(10, '0') + ' 00000 n \n');
    push(`trailer\n<</Size ${total}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`);
    return new File(parts, '장내FC_정관.pdf', { type: 'application/pdf' });
  }
  return { pages, file };
})();
