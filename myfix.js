/* 畫面緬文修正（第28任 2026-11-20，老闆「主管那邊要有個功能可以改緬甸錯字」）
   畫面上固定的緬文（按鈕、標題、提示）翻錯時，主管在主管頁「緬文對照」改好，手機和主管頁打開畫面就換成新的字。
   程式裡的緬文照舊不動（照譯稿回填的規則不變），只在「畫面上」換：
     修正表＝{ 原本的緬文: 改好的緬文 }，存在後台設定「緬文修正」。
     手機同步時跟著選單一起拿（core.js），另外記在手機本機，下次開 App、還沒登入的畫面也換得到；主管頁讀資料時拿。
   跟「試作改叫對照」同一種做法（MutationObserver 看畫面每次畫完），但多兩個保護：
     ① 打字欄（textarea、input）裡的內容不換：那是使用者自己打的
     ② 改好的字可能包含原本的字（例：原本「甲乙」改成「甲乙丙」），換過一次的節點記下「寫進去的值」，
        同一個值不再換第二次，不然會越換越長；也只有真的變了才寫回，避免叫醒觀察器無限循環（第27任踩過）
   掛 [data-nomyfix] 的區塊不換（主管頁「緬文對照」要顯示原本的字）。
   換好以後順便把「失敗」包成不准拆成兩行（第30任，見 keepNode）。
   提供 window.FarmMyFix：set(修正表, 要不要記在本機)、fixStr(字串)、get()、scan(程式原文)、
     tidy(哪一塊)＝馬上做完這一塊（平常畫完會自己做，畫完當下就要量位置的才要叫） */
(function () {
  'use strict';
  const STORE = 'farm-myfix';
  const ATTRS = ['placeholder', 'aria-label', 'title', 'data-label'];
  // 緬文字母區 U+1000～U+109F（用字元代碼組出來：編輯工具會把 \u 跳脫寫成真的緬文字，緬文守門會擋）
  const MY_LO = String.fromCharCode(0x1000), MY_HI = String.fromCharCode(0x109f);
  const MY_CLASS = '[' + MY_LO + '-' + MY_HI + ']';
  const isMyanmarCode = code => code >= 0x1000 && code <= 0x109f;
  let map = {};
  let pairs = []; // [原本, 改好]；換字用 map 整段比對，這裡只拿來判斷「有沒有修正」
  // 換過的節點記下「原本的值、寫進去的值」：同一個值不再換第二次；修正表改了（含還原）時，先把畫面上換過的換回原本的字再重換
  const written = new WeakMap(); // 文字節點 → { orig, val }；元素 → { 屬性: { orig, val } }
  const touched = new Set();

  /** 至少有一個緬文字母（只有緬文句號、逗號、數字的片段不列、不換：改了會動到每一句的句尾、每個數字） */
  function hasLetter(s) {
    for (let i = 0; i < s.length; i++) {
      const code = s.charCodeAt(i);
      if ((code >= 0x1000 && code <= 0x103f) || (code >= 0x1050 && code <= 0x109f)) return true;
    }
    return false;
  }
  function hasMyanmar(s) {
    for (let i = 0; i < s.length; i++) if (isMyanmarCode(s.charCodeAt(i))) return true;
    return false;
  }
  /** 只收「原本的字有緬文、改好的字不空白、兩個不一樣」的 */
  function cleanMap(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    Object.keys(raw).forEach(from => {
      const to = raw[from];
      if (typeof to !== 'string' || !to.trim() || to === from || !hasLetter(from)) return;
      out[from] = to;
    });
    return out;
  }
  /* 整段一樣才換（抓BUG第16輪 手機1、2）：用跟「緬文對照」清單同一個規則（FRAG_RE）切出字串裡每一整段緬文，
     那一整段剛好是修正表裡的原字才換。原本是「字串裡出現就換」：
       ① 緬文詞之間沒有空格，短的一段常常是別句長句的一部分 → 改一句，上百句不相干的跟著變
       ② 改好的字含原字時，程式把換過的字存起來再寫回（例：登出鈕），會再換一次、越換越長
     整段比對：換完那段就是「改好的字」，後台不准它又是另一句的原字，所以同一串字換幾次都一樣 */
  const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  function fixStr(s) {
    const text = String(s == null ? '' : s);
    if (!pairs.length || !hasMyanmar(text)) return text;
    return text.replace(FRAG_RE, frag => (own(map, frag) ? map[frag] : frag));
  }
  function skipped(node) {
    for (let p = node.parentNode; p; p = p.parentNode) {
      if (p.nodeType !== 1) continue;
      if (/^(TEXTAREA|SCRIPT|STYLE|INPUT)$/.test(p.tagName)) return true;
      if (p.hasAttribute && p.hasAttribute('data-nomyfix')) return true;
    }
    return false;
  }
  function fixText(node) {
    const cur = node.nodeValue, rec = written.get(node);
    if ((rec && rec.val === cur) || skipped(node)) return;
    const next = fixStr(cur);
    if (next === cur) return;
    node.nodeValue = next;
    written.set(node, { orig: cur, val: next });
    touched.add(node);
  }
  function fixAttrs(el) {
    if (!el.getAttribute || (el.closest && el.closest('[data-nomyfix]'))) return;
    const done = written.get(el) || {};
    ATTRS.forEach(name => {
      const cur = el.getAttribute(name);
      if (!cur || (done[name] && done[name].val === cur)) return;
      const next = fixStr(cur);
      if (next === cur) return;
      el.setAttribute(name, next);
      done[name] = { orig: cur, val: next };
      written.set(el, done);
      touched.add(el);
    });
  }
  function fixNode(root) {
    if (!pairs.length || !root || typeof document === 'undefined' || !document.createTreeWalker) return;
    if (root.nodeType === 3) { fixText(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 9) return;
    const walker = document.createTreeWalker(root, 4);
    const texts = [];
    for (let n = walker.nextNode(); n; n = walker.nextNode()) if (hasMyanmar(n.nodeValue)) texts.push(n);
    texts.forEach(fixText);
    const sel = ATTRS.map(a => '[' + a + ']').join(',');
    (root.nodeType === 1 ? [root] : []).concat(Array.from(root.querySelectorAll(sel))).forEach(fixAttrs);
    // 主管頁一直重畫：已經不在畫面上的節點不用再記（不然越記越多）
    if (touched.size > 2000) touched.forEach(n => { if (!n.isConnected) touched.delete(n); });
  }
  /* 緬文「失敗」不准從中間拆成兩行（第30任）：窄的格子會把它斷開，下一行單獨看剛好是「成功」。
     程式寫到這個詞的地方很多，一格一格包一直漏 → 在這裡統一做：每次畫完、上面換好字以後，把這個詞包起來，手機和主管頁都一樣。
       整段外面再包一層、掛 data-nomyfix：拆成幾塊以後，其中一塊可能剛好是別句的原字，不可以又被換掉
       標籤自己取名字、不用 span：樣式裡有「這一格裡的 span 自己一行」的規則，會把一句話切開 */
  const KEEP_BOX = 'farm-text', KEEP_WORD = 'farm-word', KEEP_MAX = 24; // 主管改的字太長就不包，不然會把格子撐開
  const keptFrom = new WeakMap(); // 外面那一層 → 還沒換字以前的整段（修正表改了，要放回去重換）
  /** 要包的詞：程式裡寫的，和總經理在「緬文對照」改過的 */
  function wholeWords() {
    const word = window.FarmWords ? window.FarmWords.failMy : '';
    return [word, map[word]].filter(one => one && one.length <= KEEP_MAX).sort((a, b) => b.length - a.length);
  }
  const literal = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  /** 這一段字：外面包一層，裡面的「失敗」不准換行，其他照樣可以換行 */
  function keepText(node, cut) {
    const box = document.createElement(KEEP_BOX), rec = written.get(node);
    keptFrom.set(box, rec && rec.val === node.nodeValue ? rec.orig : node.nodeValue);
    box.setAttribute('data-nomyfix', '');
    node.nodeValue.split(cut).filter(Boolean).forEach(part => {
      if (!cut.test(part)) { box.append(part); return; }
      const word = document.createElement(KEEP_WORD);
      word.style.whiteSpace = 'nowrap';
      word.textContent = part;
      box.append(word);
    });
    touched.delete(node);
    node.replaceWith(box);
  }
  function keepNode(root) {
    if (!root || typeof document === 'undefined' || !document.createTreeWalker) return;
    const words = wholeWords(), texts = root.nodeType === 3 ? [root] : [];
    if (!words.length) return;
    const cut = new RegExp('(' + words.map(literal).join('|') + ')');
    if (root.nodeType === 1) {
      const walker = document.createTreeWalker(root, 4);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) texts.push(node);
    }
    const canKeep = box => box instanceof HTMLElement && !/^(TEXTAREA|SCRIPT|STYLE|OPTION)$/.test(box.tagName) && !box.closest(KEEP_BOX);
    texts.filter(node => cut.test(node.nodeValue) && canKeep(node.parentNode)).forEach(node => keepText(node, cut));
  }
  /** 修正表改了：包起來的先整段放回原本的字，才換得到新的 */
  function unkeepAll() {
    if (typeof document === 'undefined' || !document.createTreeWalker) return;
    document.querySelectorAll(KEEP_BOX).forEach(box => box.replaceWith(keptFrom.get(box) || box.textContent));
  }
  /** 剛畫好的這一塊：先換主管改過的字，再把「失敗」包起來 */
  function tidy(root) {
    fixNode(root);
    keepNode(root);
  }
  function fixPage() {
    if (typeof document === 'undefined' || !document.body) return;
    tidy(document.body);
    if (document.title) document.title = fixStr(document.title);
  }
  /** 畫面上換過、而且之後沒被程式改掉的字，換回原本的（還原、改成別的字時用） */
  function undoAll() {
    touched.forEach(node => {
      const rec = written.get(node);
      written.delete(node);
      if (!rec || !node.isConnected) return;
      if (node.nodeType === 3) { if (node.nodeValue === rec.val) node.nodeValue = rec.orig; return; }
      Object.keys(rec).forEach(name => { if (node.getAttribute(name) === rec[name].val) node.setAttribute(name, rec[name].orig); });
    });
    touched.clear();
  }
  function set(raw, keep) {
    const before = JSON.stringify(map);
    undoAll();
    map = cleanMap(raw);
    if (JSON.stringify(map) !== before) unkeepAll(); // 每次重讀都會叫這裡，沒改就不動畫面
    pairs = Object.keys(map).sort((a, b) => b.length - a.length).map(k => [k, map[k]]);
    if (keep) { try { localStorage.setItem(STORE, JSON.stringify(map)); } catch (e) { /* 本機存不了就只用這一次 */ } }
    fixPage();
  }
  /* 主管頁「緬文對照」用：從程式原文找出每一段緬文，配上它前面最近的中文（當作「這句在講什麼」）。
     例：'送出／（送出的緬文）' → { my: '（送出的緬文）', zh: '送出' } */
  const FRAG_RE = new RegExp(MY_CLASS + '(?:[' + MY_LO + '-' + MY_HI + String.fromCharCode(0x200b, 0x200c, 0x200d) + ' ]*' + MY_CLASS + ')?', 'g');
  const ZH_RE = new RegExp('[' + String.fromCharCode(0x3400) + '-' + String.fromCharCode(0x9fff) + '][^<>`\'"${}' + MY_LO + '-' + MY_HI + ']*', 'g');
  const SLOT_RE = new RegExp('[{][_' + String.fromCharCode(0x3400) + '-' + String.fromCharCode(0x9fff) + ']+[}]', 'g');
  function zhBefore(line, at) {
    // words.js 的整句裡有 {天數} 這種要放進去的字，不是說明：拿掉再找，不然清單上的中文只剩「天數」，看不出是哪一句（第30任）
    const before = (line.slice(0, at).replace(SLOT_RE, '').match(ZH_RE) || []).pop();
    const any = before || (line.match(ZH_RE) || [])[0] || '';
    return any.replace(/[／/（(\s]+$/, '').trim().slice(-60);
  }
  function scan(source) {
    const found = [];
    String(source || '').split('\n').forEach(line => {
      if (!hasMyanmar(line)) return;
      let m;
      FRAG_RE.lastIndex = 0;
      while ((m = FRAG_RE.exec(line))) if (hasLetter(m[0])) found.push({ my: m[0], zh: zhBefore(line, m.index) });
    });
    return found;
  }
  function start() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(STORE) || '{}'); } catch (e) { saved = {}; }
    map = cleanMap(saved);
    pairs = Object.keys(map).sort((a, b) => b.length - a.length).map(k => [k, map[k]]);
    if (typeof document === 'undefined') return;
    const go = () => {
      fixPage();
      if (typeof MutationObserver !== 'function' || !document.body) return;
      new MutationObserver(list => list.forEach(m => {
        if (m.type === 'childList') m.addedNodes.forEach(tidy);
        else if (m.type === 'characterData') tidy(m.target);
        else fixNode(m.target);
      })).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    };
    if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
    // 確認、提示視窗不在畫面節點裡，要自己換
    ['alert', 'confirm', 'prompt'].forEach(name => {
      const native = window[name];
      if (typeof native !== 'function') return;
      window[name] = function (msg, ...rest) { return native.call(window, fixStr(msg), ...rest); };
    });
  }
  window.FarmMyFix = { set, fixStr, get: () => Object.assign({}, map), scan, hasMyanmar, tidy };
  start();
})();
