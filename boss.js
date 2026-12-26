/* 主管網頁：帳號密碼登入，從後台讀資料，畫出總覽、日曆、客戶履歷、地圖、紀錄表 */
/* global FarmWords, FARM_CONFIG */
(function () {
  const $ = id => document.getElementById(id);
  /* 固定詞、存檔句子的緬文（words.js，手機和主管頁共用）。一律從這裡查，不要在別處另寫一張對照表。
     words.js 沒載到時（更新那一刻舊網頁配到新程式、下載斷掉）只會少緬文，其他照常能用：每一個都有「照原字」的預設 */
  const asIs = value => String(value == null ? '' : value), asHtml = value => esc(value), noMy = () => '';
  const {
    wordMy = noMy, wordBi = asIs, wordHtml = asHtml, biHtml = asHtml, typedHtml = asHtml, hasMy = noMy,
    taskMy = noMy, checkMy = noMy, closingMy = noMy, rejectMy = noMy, plantFailMy = noMy, noMeetMy = noMy, pricesMy = noMy,
    errorMy = noMy, statsMy = noMy, goalMy = noMy, goalZh = goal => goal.label, harvestOverMy = noMy, typedHeadOf = () => null
  } = typeof FarmWords === 'undefined' ? {} : FarmWords;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  /* 0.5.15 董事長「作物都要改成英文跟緬甸文」（0.5.13 只改了業務手機）：主管網頁客戶的作物也顯示「English／緬文」；對照表跟 app.js 同一份，試算表存的值照舊是中文 */
  const CROP_MY = { 番茄: 'ခရမ်းချဉ်သီး', 西瓜: 'ဖရဲသီး', 南瓜: 'ရွှေဖရုံသီး', 絲瓜: 'သပွတ်သီး', 茄子: 'ခရမ်းသီး', 苦瓜: 'ကြက်ဟင်းခါးသီး',
    辣椒: 'ငရုတ်သီး', 玉米: 'ပြောင်းဖူး', 花椰菜: 'ပန်းဂေါ်ဖီ', 青花菜: 'ပန်းဂေါ်ဖီစိမ်း', 洋香瓜: 'သခွားမွှေးသီး', 扁蒲: 'ဘူးသီး', 水稻: 'စပါး',
    高麗菜: 'ဂေါ်ဖီထုပ်' };
  const CROP_EN = { 番茄: 'Tomato', 西瓜: 'Watermelon', 南瓜: 'Pumpkin', 絲瓜: 'Luffa', 茄子: 'Eggplant', 苦瓜: 'Bitter gourd', 辣椒: 'Chili',
    玉米: 'Corn', 花椰菜: 'Cauliflower', 青花菜: 'Broccoli', 洋香瓜: 'Melon', 扁蒲: 'Bottle gourd', 水稻: 'Rice', 高麗菜: 'Cabbage' };
  /** 作物的緬文，不是選單裡的照原字：組緬文句子（價格清單）時用 */
  const cropMyOr = crop => CROP_MY[crop] || crop;
  const cropText = c => (CROP_MY[c] && !/[က-႟]/.test(c) ? `${CROP_EN[c] || c}／${CROP_MY[c]}` : wordBi(c));
  /* 0.5.15 客戶「每月找 10 個農民（2/10）試作（0）推廣（2）一般（0）」：後台的新增農民目標有 parts 就多寫一行三類各幾位（跟業務手機同樣寫法）；舊後台沒有 parts 就不寫 */
  const planParts = x => (x && x.parts ? `<small class="sub planparts">${planCounts(x, kind => kind.replace('農民', ''))}<span class="my">${planCounts(x, kind => BI[kind])}</span></small>` : '');
  /** 三類農民各幾位，用「・」接起來；wordOf＝那一類要寫什麼字（中文、緬文各叫一次，緬文用 BI 表的字，跟手機同樣寫法） */
  const planCounts = (x, wordOf) => ['試作農民', '推廣農民', '一般農民'].map(kind => `${wordOf(kind)} ${esc(String(x.parts[kind] || 0))}`).join('・');
  /** 備用網址（0.4.30）：跟業務頁同一份清單（config.js 的 mirrors），主管頁網址＝每個網址＋boss.html；設定留空就不顯示 */
  function renderMirrors() {
    const box = $('mirrors'), ul = $('mirrorList');
    if (!box || !ul) return;
    const list = (typeof FARM_CONFIG !== 'undefined' && Array.isArray(FARM_CONFIG.mirrors)) ? FARM_CONFIG.mirrors : [];
    box.hidden = !list.length;
    // Cloudflare 會把 /boss.html 自動轉成 /boss（0.4.30 實測），比對時兩邊都去掉 .html
    const norm = s => String(s).replace(/\.html$/, '');
    const here = norm(typeof location !== 'undefined' ? location.origin + location.pathname : '');
    ul.innerHTML = list.map(m => { const u = String(m.url).replace(/\/?$/, '/') + 'boss.html';
      return `<li><a href="${esc(u)}">${esc(u)}</a>${norm(u) === here ? '<span class="pill p-grn">現在用的<span class="my">လက်ရှိ သုံးနေသည်</span></span>' : ''}</li>`; }).join('');
  }
  const DAY = 86400000;
  const s2d = s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const d2s = d => d.toISOString().slice(0, 10);
  const addDays = (s, n) => d2s(new Date(s2d(s).getTime() + n * DAY));
  const md = s => { const d = s2d(s); return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`; };

  const KEY_NAME = 'farm-boss-key';
  const MORE_TABS = ['progress', 'accounts', 'errors', 'myfix', 'admin']; // 第24任 第七批：地圖、紀錄表、日曆改在「客戶」「拜訪」裡切換 // 第24任 必改第二批⑦：錯誤紀錄 // 收在「更多」底下的分頁（2026-11-12 規劃 C）

  /* ───── 主管網頁中文＋緬文（2026-11-12 董事長；緬文是示意，待校對）─────
     畫面畫好後掃一遍：文字剛好是下表的詞，就在後面補緬文（小字）；輸入框提示也補。不用改每一段畫面程式 */
  const BI = {
    '主管控制台': 'မန်နေဂျာ ထိန်းချုပ်စာမျက်နှာ', '農戶拜訪總覽': 'လယ်ကွင်းသွားရောက်မှု အကျဉ်းချုပ်', '登入': 'ဝင်ရန်', '登出': 'ထွက်ရန်', '重新整理': 'ပြန်လည်ဖော်ပြ', '開啟試算表': 'Sheet ဖွင့်',
    '總覽': 'အကျဉ်းချုပ်', '客戶': 'ဖောက်သည်', '日曆': 'ပြက္ခဒိန်', '試作報告': 'နှိုင်းယှဉ် အစီရင်ခံစာ', '農民任務': 'လယ်သမား လုပ်ငန်း', '更多 ▾': 'နောက်ထပ်',
    '工作進度明細': 'လုပ်ငန်း တိုးတက်မှု', '田區地圖': 'လယ်ကွက် မြေပုံ', '拜訪紀錄表': 'သွားရောက်မှု မှတ်တမ်း', '業務帳號': 'ဝန်ထမ်း အကောင့်',
    '逾期未回訪': 'ရက်ကျော် မသွားရသေး', '今天該回訪': 'ယနေ့ သွားရန်', '近 7 天拜訪次數': '၇ ရက်အတွင်း သွားရောက်မှု', '追蹤中的客戶': 'စောင့်ကြည့်ဆဲ ဖောက်သည်',
    '每位業務': 'ဝန်ထမ်း တစ်ဦးချင်း', '逾期': 'ရက်ကျော်', '最新拜訪': 'နောက်ဆုံး သွားရောက်မှု', '沒有': 'မရှိ', '各地區': 'ဒေသအလိုက်',
    '要注意的': 'သတိပြုရန်', '快採收待盯': 'ရိတ်သိမ်းခါနီး စောင့်ကြည့်ရန်',
    '全部客戶': 'ဖောက်သည် အားလုံး', '全部業務': 'ဝန်ထမ်း အားလုံး', '全部地區': 'ဒေသ အားလုံး', '全部類型': 'အမျိုးအစား အားလုံး', // 0.4.88 中2：「快採收待盯」的緬文是 0.4.82 示意待校對；註解原本寫在這四個詞條前面，把它們變成註解

    '全部結果': 'ရလဒ် အားလုံး', '全部類別': 'အမျိုးအစား အားလုံး',
    '農民': 'လယ်သမား', '一般農民': 'ပုံမှန် လယ်သမား', '試作農民': 'နှိုင်းယှဉ် လယ်သမား', '推廣農民': 'စံပြ လယ်သမား', /* 0.5.11 低F：三類農民的緬文（同手機 MINE_TYPES，待校對） */ '盤商': 'ကုန်သည်', '種子商': 'မျိုးစေ့ဆိုင်', '試作': 'နှိုင်းယှဉ်', '推廣': 'စံပြ', '農戶': 'ပုံမှန် လယ်သမား', '一般拜訪': 'ပုံမှန်သွားရောက်', '結案': 'စာရင်းပိတ်',
    '系統': 'စနစ်', '達成': 'ပြည့်မီ', '進行中': 'လုပ်ဆောင်ဆဲ', '成功': 'အောင်မြင်', '失敗': 'မအောင်မြင်', '結束': 'ပြီးဆုံး', '取消': 'ပယ်ဖျက်', '完成': 'ပြီး', '停用': 'ပိတ်ထား',
    '編號': 'နံပါတ်', '類別': 'အမျိုးအစား', '品項': 'ပစ္စည်း', '期間': 'ကာလ', '結果': 'ရလဒ်', '量測': 'တိုင်းတာ', '報告': 'အစီရင်ခံ',
    '業務': 'ဝန်ထမ်း', '拜訪': 'သွားရောက်', '拜訪過的客戶': 'သွားရောက်ခဲ့သော ဖောက်သည်', '新增客戶': 'ဖောက်သည်အသစ်', '試作 開始／完成': 'နှိုင်းယှဉ် စတင်／ပြီးဆုံး', '計劃達成': 'ပစ်မှတ် ပြည့်မီမှု',
    '地區': 'ဒေသ', '本月拜訪': 'ဤလ သွားရောက်', '進行中的試作': 'လုပ်ဆောင်ဆဲ နှိုင်းယှဉ်မှု', '拜訪時間': 'သွားရောက်သည့်အချိန်', '作物狀況': 'သီးနှံ အခြေအနေ', '問題': 'ပြဿနာ', '下一步': 'နောက်တစ်ဆင့်', '狀態': 'အခြေအနေ',
    '作物': 'သီးနှံ', '行情': 'ဈေးကွက်', '反應': 'တုံ့ပြန်မှု', '摘要': 'အနှစ်ချုပ်', '打字': 'စာ', '價格': 'ဈေးနှုန်း',
    '開通新的業務帳號': 'ဝန်ထမ်း အကောင့်သစ် ဖွင့်', '開通業務帳號': 'အကောင့် ဖွင့်', '重設密碼': 'စကားဝှက် ပြန်သတ်မှတ်', '我已經記下了': 'မှတ်ပြီးပြီ', '派給業務': 'ဝန်ထမ်းကို ပေး',
    '已拜訪': 'သွားရောက်ပြီး', '預定回訪': 'သွားရန် စီစဉ်', '逾期（大圓點）': 'ရက်ကျော် (အစက်ကြီး)', '今天該去': 'ယနေ့ သွားရန်', '已排定': 'စီစဉ်ပြီး',
    '⬇ 下載 Word': 'Word ဒေါင်းလုဒ်', '⬇ 試作報告（Word）': '⬇ နှိုင်းယှဉ် အစီရင်ခံစာ（Word）', '⬇ 錄音報告 PDF（中文）': 'အသံ အစီရင်ခံစာ PDF (တရုတ်)', '⬇ 錄音報告 PDF（緬文）': 'အသံ အစီရင်ခံစာ PDF (မြန်မာ)', '▶ 聽原始錄音（緬甸語）': '▶ မူရင်းအသံ နားထောင် (မြန်မာဘာသာ)', '🔊 念中文摘要': 'တရုတ် အနှစ်ချုပ် ဖတ်',
    '田區導航 ↗': 'လမ်းညွှန်', '導航 ↗': 'လမ်းညွှန်', '用 Google 地圖導航 ↗': 'Google မြေပုံဖြင့် လမ်းညွှန် ↗', '最近 30 天完成或取消的': 'ရက် ၃၀ အတွင်း ပြီး/ပယ်ဖျက်', '沒有任務': 'လုပ်ငန်း မရှိ', '還沒有': 'မရှိသေး',
    // 總經理、主管匯報、我的任務（2026-11-12）
    '匯報': 'အစီရင်ခံစာ', '任務內容': 'လုပ်ငန်း အကြောင်းအရာ',
    '任務': 'လုပ်ငန်း', '主管匯報': 'မန်နေဂျာ အစီရင်ခံစာ', '我的任務': 'ကျွန်ုပ်၏ လုပ်ငန်း', '派出任務': 'လုပ်ငန်း ပေး', '主管': 'မန်နေဂျာ', '總經理': 'အထွေထွေမန်နေဂျာ',
    '寫匯報給總經理': 'အထွေထွေမန်နေဂျာထံ အစီရင်ခံစာ ရေး', '送出匯報': 'အစီရင်ခံစာ ပို့', '我送出的匯報': 'ကျွန်ုပ် ပို့ခဲ့သော အစီရင်ခံစာ', '全部匯報': 'အစီရင်ခံစာ အားလုံး',
    '未讀': 'မဖတ်ရသေး', '已回覆': 'ပြန်စာ ပေးပြီး', '回覆': 'ပြန်စာ', '送出回覆': 'ပြန်စာ ပို့', '總經理回覆': 'အထွေထွေမန်နေဂျာ ပြန်စာ', '系統附上的數字': 'စနစ် ကိန်းဂဏန်း',
    '開通新帳號': 'အကောင့်သစ် ဖွင့်', '開通帳號': 'အကောင့် ဖွင့်', '業務、主管帳號': 'ဝန်ထမ်း၊ မန်နေဂျာ အကောင့်', '完成了': 'ပြီးပြီ', '派給主管的任務': 'မန်နေဂျာထံ ပေးသော လုပ်ငန်း',
    '再送一次確認': 'ထပ်ပို့ပြီး အတည်ပြုပါ', '放棄確認、改成新的一份': 'အတည်ပြုခြင်း ရပ်ပြီး အသစ်တစ်စောင် ပြောင်းရေးမည်',
    // 0.4.94（第11任第五輪 4）主管第一天會按的鈕（緬文示意，待校對）
    '確認結案': 'စာရင်းပိတ် အတည်ပြု', '退回（不結案）': 'ပယ်ချ (စာရင်းမပိတ်)', '派給主管': 'မန်နေဂျာကို ပေး', '取消任務': 'လုပ်ငန်း ပယ်ဖျက်',
    '啟用': 'ဖွင့်', '知道了': 'သိပြီ' // 「派給業務」「停用」上面已經有
  };
  const BI_PH = { '帳號': 'အကောင့်', '密碼': 'စကားဝှက်', '新密碼': 'စကားဝှက်အသစ်', '新密碼再輸入一次': 'စကားဝှက်အသစ် ထပ်ရိုက်ပါ', '搜尋全部客戶：名字、電話、編號、作物': 'ဖောက်သည်အားလုံး ရှာရန် - နာမည်၊ ဖုန်း၊ နံပါတ်၊ သီးနှံ' };
  function biDom(root) {
    if (!root || typeof document.createTreeWalker !== 'function') return; // 本機測試的假畫面沒有這個，略過
    const w = document.createTreeWalker(root, 4); // 4＝只走文字
    const hits = [];
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const t = n.nodeValue.trim(), p = n.parentNode;
      if (!t || !BI[t] || !p || /^(SCRIPT|STYLE|TEXTAREA)$/.test(p.nodeName)) continue;
      if (n.nextSibling && n.nextSibling.classList && n.nextSibling.classList.contains('my')) continue; // 已經補過
      hits.push(n);
    }
    hits.forEach(n => {
      const my = BI[n.nodeValue.trim()];
      if (n.parentNode.nodeName === 'OPTION') { if (n.parentNode.hasAttribute('value')) n.nodeValue = n.nodeValue + '／' + my; return; } // 選項裡不能放小字，直接接在後面；沒有 value 的選項文字就是值，不能動
      const s = document.createElement('span'); s.className = 'my'; s.textContent = my;
      n.parentNode.insertBefore(s, n.nextSibling);
    });
    root.querySelectorAll('input[placeholder]').forEach(el => { const my = BI_PH[el.placeholder]; if (my) el.placeholder = el.placeholder + '／' + my; });
  }
  /** 這台裝置的識別碼：第一次用時隨機產生、只存在這台裝置（登出也不清）。登入時帶給後台，
      以前登入成功過的裝置，不會被外人亂猜密碼造成的鎖定擋住（第七輪 A-2）。存不了（無痕模式）就每次新產生 */
  function deviceId() {
    const K = 'farm-device-id';
    try { const old = localStorage.getItem(K); if (old && /^[A-Za-z0-9]{32}$/.test(old)) return old; } catch (e) { /* 存不了 */ }
    const a = new Uint8Array(16); crypto.getRandomValues(a);
    const id = Array.from(a, b => b.toString(16).padStart(2, '0')).join('');
    try { localStorage.setItem(K, id); } catch (e) { /* 存不了 */ }
    return id;
  }
  const state = { key: null, data: null, tab: 'today', trial: null, photos: {}, audios: {}, mustChange: false,
    hist: {},        // 客戶完整履歷（總覽只帶最近 500 筆，點進客戶時另外拿）
    histReq: {},     // 正在拿的履歷
    histErr: {},     // 抓BUG第9輪 主管組2（第28任）：完整履歷沒讀到的原因（畫面要說「沒讀到」，不能說「還沒有拜訪紀錄」）
    rf: {},          // 試作報告篩選
    pm: '',          // 工作進度看哪個月
    prog: {},        // 各月份的工作進度（後台算好的）
    progReq: {},
    photoReq: {},    // 照片下載中的請求，同一張不重複下載
    areq: {},        // 0526 抓BUG C1（第23任）：錄音報告每筆拜訪的狀態 { busy, msg }；記在這裡，整頁重畫後按鈕照樣停用、訊息照樣在
    cf: { q: '', staff: '', area: '', type: '', show: 'attn' }, // 客戶頁的搜尋與篩選；預設只看要注意的（2026-11-12 規劃 B）
    grpOpen: {},     // 客戶頁各業務分組有沒有展開（使用者按過才記）
    moreOpen: false, // 「更多」分頁列有沒有打開
    renderGen: 0,    // 每畫一次加一，舊畫面的照片迴圈看到不同就停
    loadSeq: 0,      // 0.4.75（1號主管清單低5）：每次 load 加一，回來時不是最新那次就丟掉
    loading: 0,      // 正在重讀的那一次（loadSeq），沒有在讀是 0
    dataGen: 0 };    // 畫面資料被動作（確認結案、派任務、標已讀…）改過就加一：在那之前出發的 load 晚到時不採用，改重讀一次
  const STATE_INIT = Object.keys(state).reduce((m, k) => { m[k] = 1; return m; }, {}); // 第26任：一開始就有的欄位（登出時的保險用，見 logout）
  /** 動作回來的資料寫進畫面資料（一律走這裡，dataGen 才會加一） */
  function setData(patch) { Object.assign(state.data, patch); state.dataGen++; }
  // 登入後的金鑰記在這台電腦的瀏覽器裡（存不了就每次重新登入）
  const keyStore = {
    get() { try { return localStorage.getItem(KEY_NAME); } catch (e) { return null; } },
    set(v) { try { if (v) localStorage.setItem(KEY_NAME, v); else localStorage.removeItem(KEY_NAME); } catch (e) { /* 無痕模式存不了 */ } }
  };

  // 0.4.88 中4：請求一定有時間上限（網路卡住不回應也不斷線時，不能永遠白畫面）。照片、錄音、報告檔比較大，給 90 秒
  // 0.5.26 錄音報告：後台要請 Gemini 聽完錄音再做 PDF，給 170 秒（逾時的話後台照樣做完存檔，再按一次就直接拿到）
  const API_TIMEOUT_MS = 30000, API_FILE_TIMEOUT_MS = 90000, API_AREPORT_TIMEOUT_MS = 170000;
  async function api(payload) {
    const sentKey = state.key;
    // 第24輪 主管4（第29任）：AI 診斷的「開始診斷」後台要等 AI 回（按鈕寫大約 1 分鐘），比照錄音報告給 170 秒
    const longWait = payload.action === 'audioReport' || (payload.action === 'aiDiag' && payload.op === 'run');
    const ms = longWait ? API_AREPORT_TIMEOUT_MS : ['photo', 'audio', 'report'].indexOf(payload.action) >= 0 ? API_FILE_TIMEOUT_MS : API_TIMEOUT_MS;
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    let timedOut = false;
    let timer = null;
    // 有的手機按了取消，連線還是卡著不結束 → 時間到就不等它了，不然一直停在「讀取中…」「正在存檔…」（手機 core.js 的 post 也是這樣做）
    const timeUp = new Promise((resolve, reject) => {
      timer = setTimeout(() => { timedOut = true; if (ctl) ctl.abort(); reject(new Error('逾時')); }, (typeof window !== 'undefined' && window.BOSS_TEST_TIMEOUT_MS) || ms);
    });
    timeUp.catch(() => {}); // 先回應了就沒有人等它，不要算成程式錯誤
    let data;
    try {
      const res = await Promise.race([timeUp, fetch(FARM_CONFIG.gasUrl, {
        method: 'POST', redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(Object.assign({ deviceKey: sentKey }, payload)), signal: ctl ? ctl.signal : undefined
      })]);
      // 第26任：後台本身出錯（例如試算表服務故障）時回的是錯誤網頁、不是資料，原本解析失敗被說成「連不上伺服器，請確認網路」→ 分開說
      try { data = await Promise.race([timeUp, res.json()]); } catch (pe) {
        if (!pe || pe.name !== 'SyntaxError') throw pe; // 逾時、斷線照舊
        data = { ok: false, code: 'BAD_RESPONSE', message: '伺服器回應異常（狀態 ' + res.status + '），不是網路問題；請稍後再試，一直出現請看錯誤紀錄或告訴總經理／ဆာဗာ တုံ့ပြန်မှု မမှန်ပါ (အခြေအနေ ' + res.status + ')၊ အင်တာနက် ပြဿနာ မဟုတ်ပါ၊ ခဏအကြာတွင် ထပ်ကြိုးစားပါ၊ ဆက်တိုက် ပေါ်နေပါက 「အမှား မှတ်တမ်း」 ကို ကြည့်ပါ သို့မဟုတ် အထွေထွေမန်နေဂျာကို ပြောပြပါ' };
      }
    } catch (e) {
      // 登出或換人之後才斷線：也當成上一個人的回應丟掉，不然上一位的失敗訊息會跳到下一位的畫面（第29任，人性化 A9）
      if (payload.action !== 'login' && state.key !== sentKey) return new Promise(() => {});
      if (timedOut) { const t = new Error('逾時'); t.timeout = true; throw t; }
      throw e;
    } finally { clearTimeout(timer); }
    // 請求還在路上時登出或換了別人登入：這個回應是上一個人的，丟掉（不回來，呼叫的地方就不會把它寫進新的人的畫面）
    // （自行審查 S7：原本會把上一位的匯報清單蓋到新的人畫面上，或登出後 state.data 是 null 而出錯）
    if (payload.action !== 'login' && state.key !== sentKey) return new Promise(() => {});
    return data;
  }

  /* ───── 底部提示條（第29任，人性化 A4）─────
     按完按鈕的結果原本只寫在頁面上方或表單旁邊那一行，捲到下面按的時候看不到，以為沒反應、又按一次。
     現在同一句話也顯示在畫面最下面：成功是綠字，4 秒後自己消失；失敗是紅字，留到按「知道了」或按下一顆按鈕 */
  const TIP_OK_MS = 4000;
  let tipTimer = null;
  let tipStay = ''; // 提示條上「看完還要做事」的那句（例：業務手機收不到）。人一按按鈕就清掉，所以它還在的時候來的都是晚到的結果，不可以把它換掉
  let tipRoom = 0; // 紅字在的時候，頁面最下面多留的空間（px）
  let formWarn = null; // 「還沒填好」那種紅字：{ line, why }，照著改了就收起來
  let fixedWarn = ''; // 已經照著改好的那一句：匯報頁重畫時不再寫
  const isBadText = text => String(text || '').indexOf('⚠') === 0;
  /** 頁面上那一行訊息的樣式：失敗（⚠ 開頭）用紅字 */
  const msgClass = text => (isBadText(text) ? 'sub err' : 'sub');
  /** opts：bad＝失敗（沒給就看句子是不是 ⚠ 開頭）、stay＝不是失敗、但是看完還要做事，一樣要按「知道了」才收、
     my＝另外給的緬文、relogin＝旁邊放「重新登入」按鈕、
     again＝剛才按的那顆（失敗要再按一次的）、或還沒填好的那一格，被提示條蓋住時捲到看得見 */
  function showTip(text, opts) {
    const tip = $('tipBar'), want = opts || {};
    formWarn = null;
    if (asksReload(text)) state.askedSeq = state.loadSeq;
    if (!tip || !$('tipText')) return;
    const before = tipStay, kept = before && !String(text || '').includes(before) ? before : '';
    hideTip();
    if (!text) return;
    const bad = want.bad == null ? isBadText(text) : !!want.bad, stays = bad || !!want.stay || !!before;
    tipStay = want.stay ? text : before;
    $('tipText').textContent = kept ? [text, want.my, kept].filter(Boolean).join('\n') : text;
    $('tipMy').textContent = kept ? '' : want.my || '';
    $('tipLogin').hidden = !want.relogin;
    $('tipClose').hidden = !stays;
    tip.className = 'tipbar ' + (bad ? 'bad' : 'good');
    tip.setAttribute('role', bad ? 'alert' : 'status');
    tip.hidden = false;
    if (window.FarmMyFix && window.FarmMyFix.tidy) window.FarmMyFix.tidy(tip); // 下面馬上要量它多高，先換好字
    placeTip();
    if (!stays) { tipTimer = setTimeout(hideTip, TIP_OK_MS); return; }
    if (!tip.getBoundingClientRect) return; // 本機測試的假畫面量不了位置
    makeTipRoom();
    showAgain(want.again);
  }
  /** 提示條上正寫著紅字（要按「知道了」才收的） */
  const tipIsRed = () => !!$('tipBar') && !$('tipBar').hidden && !$('tipClose').hidden;
  function hideTip() {
    clearTimeout(tipTimer);
    tipTimer = null;
    tipStay = '';
    if (!$('tipBar')) return;
    $('tipBar').hidden = true;
    freeTipRoom();
  }
  /** 紅字會一直留著 → 頁面最下面多留空間，被它蓋到的東西捲得上來 */
  function makeTipRoom() {
    const app = $('app'), css = window.getComputedStyle ? window.getComputedStyle(app) : {};
    const usual = parseFloat(css.paddingBottom) - tipRoom;
    const extra = Math.round(window.innerHeight - $('tipBar').getBoundingClientRect().top + 8 - usual);
    if (!(extra > tipRoom)) return;
    tipRoom = extra;
    app.style.paddingBottom = usual + extra + 'px';
  }
  /** 紅字收起來以後把多留的空間拿掉。捲在最下面時先不拿：頁面一變短，瀏覽器會把整頁往下推，手指底下的按鈕就跑掉
     → 等捲上去，或換到別頁（newPage）再拿 */
  function freeTipRoom(newPage) {
    if (!tipRoom || !$('tipBar').hidden) return;
    const lowest = document.documentElement.scrollHeight - tipRoom - window.innerHeight; // 拿掉以後最多捲到哪裡
    if (!newPage && window.scrollY > Math.max(0, lowest)) return;
    $('app').style.paddingBottom = '';
    tipRoom = 0;
  }
  /** 紅字叫人「再按一次」，那顆卻被紅字蓋住、或跑到畫面外 → 捲到提示條上面。整頁重畫過，用 buttonKey 找新的那一顆 */
  function showAgain(pressed) {
    if (!pressed || !window.scrollBy) return;
    const key = buttonKey(pressed);
    const btn = Array.from($('panel').querySelectorAll('button,input,select,textarea')).find(one => buttonKey(one) === key);
    if (!btn) return;
    const box = btn.getBoundingClientRect(), floor = $('tipBar').getBoundingClientRect().top - 8;
    if (!box.height) return; // 收在沒打開的框裡
    if (box.bottom > floor) window.scrollBy(0, box.bottom - floor);
    else if (box.top < 0) window.scrollBy(0, box.top - 8);
  }
  /** 表單還沒填好、不能送出：那一行寫紅字，底部提示條也寫；照著選人、打字以後兩邊一起收起來（dropFormWarn）。
     field＝要填的那一格：游標放進去，被提示條蓋住就捲上來 */
  function warnForm(line, why, field) {
    if (line) {
      line.textContent = why;
      line.className = 'sub err';
    }
    if (field) field.focus({ preventScroll: true });
    showTip(why, { bad: true, again: field });
    formWarn = { line, why };
  }
  function dropFormWarn() {
    if (!formWarn) return;
    const { line, why } = formWarn;
    hideTip();
    formWarn = null;
    fixedWarn = why;
    if (!line) return;
    line.textContent = '';
    line.className = 'sub';
  }
  /** 這句話叫人按「重新整理」看結果：重新讀到資料以後就過時了，要清掉，不然照做了紅字還在，會一直按 */
  const asksReload = text => String(text || '').indexOf('「重新整理」') >= 0;
  const RELOADED = '已重新讀取，請看下面的清單／ပြန်လည်ရယူပြီးပါပြီ၊ အောက်ပါစာရင်းကို ကြည့်ပါ';
  /** 任務頁、帳號頁：seq＝這次讀取的編號；那句話出現之前就發出去的讀取不算 */
  function dropReloadMsgs(seq) {
    if (seq <= (state.askedSeq || 0)) return;
    const onPage = { tasks: state.taskMsg, accounts: state.acctMsg }[state.tab];
    ['taskMsg', 'acctMsg'].forEach(name => { if (asksReload(state[name])) state[name] = ''; });
    if (asksReload(onPage)) showTip(RELOADED);
  }
  /** 提示條要放多高：審核卡開著就放在它最下面那排按鈕上面，手機放在底部導覽上面，都沒有就照樣式表 */
  function placeTip() {
    const tip = $('tipBar');
    if (!tip || tip.hidden || !tip.style) return;
    const below = document.querySelector('.review>.rbtns') || $('bnav');
    const box = below && below.getBoundingClientRect ? below.getBoundingClientRect() : null;
    tip.style.bottom = box && box.height ? Math.round(window.innerHeight - box.top + 8) + 'px' : '';
  }
  function bindTip() {
    if ($('tipClose')) $('tipClose').addEventListener('click', hideTip);
    if ($('tipLogin')) $('tipLogin').addEventListener('click', relogin);
    if (typeof document.addEventListener !== 'function') return; // 本機測試的假畫面沒有
    // 失敗的紅字留到下一次操作：按了別的按鈕、連結、勾選就收起來。
    //   在事件一開始（捕捉階段）就收，那顆按鈕自己要說的新訊息才不會跟著被收掉
    document.addEventListener('click', ev => {
      const hit = ev.target.closest ? ev.target.closest('button,a,summary,input[type=checkbox]') : null;
      if (hit) state.closeStay = '';
      if (hit && !hit.closest('#tipBar')) hideTip();
    }, true);
    ['input', 'change'].forEach(type => document.addEventListener(type, dropFormWarn, true));
    window.addEventListener('resize', placeTip);
    window.addEventListener('scroll', () => freeTipRoom(), { passive: true });
    window.addEventListener('storage', ev => { if (ev.key && ev.key === draftKey()) keepMineAgain(); }); // 別的分頁動到暫存才會觸發
  }

  /* ───── 按下去要有反應（第29任，人性化 A5）─────
     等後台回來的時候，按鈕停用、中文字換成「正在…」，緬文小字也換成「正在…」的緬文；成功、失敗、丟例外都一定還原。
     等的時候整頁可能重畫（換分頁再回來、別的資料讀完），新畫出來的同一顆按鈕又能按 → 記在 busyWork，render 最後補上。
     還原時只動「字還是正在…」的按鈕，重畫過、字已經不一樣的不寫回舊字 */
  const busyWork = new Map(); // 哪一顆按鈕 → { text, painted: [{ btn, node, old }] }
  const buttonKey = btn => (btn.id || '') + '|' + JSON.stringify(btn.dataset || {});
  const firstTextNode = btn => Array.from(btn.childNodes || []).find(node => node.nodeType === 3 && node.nodeValue.trim()) || null;
  function paintBusy(btn, work) {
    const node = firstTextNode(btn), size = btn.getBoundingClientRect ? btn.getBoundingClientRect() : {};
    const small = btn.querySelector ? btn.querySelector('.my') : null, busyMy = wordMy(work.text);
    work.painted.push({ btn, node, old: node ? node.nodeValue : '', small, oldMy: small ? small.textContent : '' });
    btn.disabled = true;
    btn.setAttribute('aria-busy', 'true');
    if (node) node.nodeValue = work.text;
    if (node && small && busyMy) small.textContent = busyMy;
    keepSize(btn, size);
  }
  /** 「正在…」比原本的字長：按鈕照原本的大小，不然窄螢幕會把它擠到下一行、整頁往下跳。放不下就用小一點的字（boss.html 的 .tight） */
  function keepSize(btn, size) {
    if (!(size.width > 0)) return; // 收在沒打開的框裡、本機測試的假畫面
    btn.style.width = size.width + 'px';
    btn.style.minHeight = size.height + 'px';
    btn.classList.toggle('tight', btn.scrollWidth > btn.clientWidth || btn.offsetHeight > size.height + 1);
  }
  function freeSize(btn) {
    if (!btn.style || !btn.classList) return;
    btn.style.width = '';
    btn.style.minHeight = '';
    btn.classList.remove('tight');
  }
  function unpaintBusy(work) {
    work.painted.forEach(({ btn, node, old, small, oldMy }) => {
      btn.disabled = false;
      btn.setAttribute('aria-busy', 'false');
      // 認中文那一段：緬文可能被主管的「緬文修正」換過字，拿來比會比不到、還原不了
      if (node && node.nodeValue === work.text) {
        node.nodeValue = old;
        if (small) small.textContent = oldMy;
      }
      freeSize(btn);
    });
  }
  const SAVE_AGAIN_TEXT = ['⚠ 連不上伺服器，不確定有沒有存到。請再按一次，重複按沒有關係', 'ဆာဗာနှင့် ချိတ်ဆက်၍ မရပါ၊ သိမ်းပြီးပြီလား မသေချာပါ။ နောက်တစ်ကြိမ် ထပ်နှိပ်ပါ၊ ထပ်နှိပ်မိလည်း ကိစ္စမရှိပါ။'];
  async function withBusy(btn, text, run) {
    const key = buttonKey(btn), work = { text, painted: [] };
    busyWork.set(key, work);
    paintBusy(btn, work);
    // 後台要再問一次才刪的：第二次送出時畫面可能已經重畫，按下去那顆不在了 → 現在畫面上的那一顆也要停用，不然會再按一次
    if (btn.isConnected === false) repaintBusy();
    try { return await run(); } finally {
      if (busyWork.get(key) === work) busyWork.delete(key);
      unpaintBusy(work);
    }
  }
  /** 整頁重畫後：還在等後台的按鈕，新畫出來的那一顆也要停用、寫「正在…」 */
  function repaintBusy() {
    if (!busyWork.size) return;
    $('panel').querySelectorAll('button').forEach(btn => {
      const work = busyWork.get(buttonKey(btn));
      if (work && !work.painted.some(done => done.btn === btn)) paintBusy(btn, work);
    });
  }

  /* ───── 打到一半的字（第29任，人性化 A9；第30任改成「一份一格」）─────
     匯報、回覆、任務內容打到一半，重新整理、登入過期、登出再登入，字都不見 → 照帳號記在這台裝置，同一個帳號回來就放回去。
     規則四條：
     1 一份一格，用「送出代號」認。接著打就把自己上一格換成新的；別的分頁打的是別格，誰也蓋不到誰。
     2 送到了、或按「不派這條了」的代號記進 done：哪個分頁都不再存、也不再放回來。
     3 打開或登入時放回最新的那一份。放回來、這頁沒再改過的不重存：別頁可能接著打了更多，也可能已經清掉。
     4 每個帳號一把鑰匙，換人登入看不到別人的字；超過 7 天沒再存的刪掉。
     送出代號同時給後台認：斷線後再送、或兩個分頁各送一次，後台知道是同一份，不會變兩份。
     例：甲頁打好匯報沒送，乙頁把它放回來、送出。甲頁登出時看到代號在 done，就不會把送過的又存回去。 */
  const DRAFT_PREFIX = 'farm-boss-draft-';
  const DRAFT_KEEP_MS = 7 * 86400000;
  const draftAccount = () => String((state.data && state.data.account) || '').toLowerCase();
  const draftKey = () => (draftAccount() ? DRAFT_PREFIX + draftAccount() : '');
  const draftFresh = at => Date.now() - Number(at) < DRAFT_KEEP_MS;
  const draftRid = draft => draft.rid || draft.sent.rid; // 回覆的代號放在 sent 裡
  /** 這個帳號存在這台裝置的：{ list: [{ part 哪一段, rid 送出代號, at 幾點存的（算 7 天）, typedAt 幾點打的（排先後）, draft 內容 }], done: { 送出代號: 幾點送到 } } */
  function readDrafts(key) {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch (e) { /* 無痕模式、內容壞掉：當成沒有 */ }
    const list = (Array.isArray(saved.list) ? saved.list : []).filter(one => one && one.part && one.rid && one.draft);
    return { list, done: Object.assign({}, saved.done) };
  }
  /** 存回去，順便拿掉過期的、送到了的。存得進去回 true（無痕模式、空間滿了回 false，頁面照常用） */
  function writeDrafts(key, { list, done }) {
    const doneNow = Object.fromEntries(Object.entries(done).filter(([, at]) => draftFresh(at)));
    const left = list.filter(one => draftFresh(one.at) && !doneNow[one.rid]);
    try {
      if (left.length || Object.keys(doneNow).length) localStorage.setItem(key, JSON.stringify({ list: left, done: doneNow }));
      else localStorage.removeItem(key);
      return true;
    } catch (e) { return false; }
  }
  /** 這一段，這個分頁手上是哪一份：rid 代號、typedAt 幾點打的、typed 這頁打過沒有（放回來沒再改的是 false）、from 放回來時的內容 */
  const NO_DRAFT = { rid: '', typedAt: 0, typed: false, from: null };
  const myDraft = part => (state.draftMine || {})[part] || NO_DRAFT;
  function setMyDraft(part, mine) {
    state.draftMine = Object.assign({}, state.draftMine, { [part]: Object.assign({}, myDraft(part), mine) });
  }
  /** 記下這頁打的一份；draft 給 null 就是清掉自己那一格（別頁的不動） */
  function keepDraft(part, draft, typedAt = Date.now()) {
    const key = draftKey(), before = myDraft(part).rid;
    if (!key) return false;
    if (!draft && !before) return true;
    const saved = readDrafts(key), rid = draft ? draftRid(draft) : '';
    saved.list = saved.list.filter(one => one.part !== part || (one.rid !== before && one.rid !== rid));
    if (draft) saved.list.push({ part, rid, at: Date.now(), typedAt, draft });
    setMyDraft(part, draft ? { rid, typedAt, typed: true } : NO_DRAFT);
    if (!draft && state.draftBack) delete state.draftBack[part]; // 送出或清空了：「已經放回來了」那行也拿掉
    return writeDrafts(key, saved);
  }
  /** 第一份是接著第二份打的：派給誰、哪位農民一樣，開頭的字也一樣 */
  const goesOn = (one, before) => hasText(before.text) && one.staff === before.staff && one.cid === before.cid
    && String(one.text || '').trim().startsWith(String(before.text).trim());
  /**
   * 這一份送到了、或不派了。它的前半份（這頁放回來時的、別頁還開著的）一起算送過，不然整份送完，半份又冒出來。
   * 不算的兩種：按過送出還不知道結果的（要留著讓人確認）、這頁手上現在這一份（等的時候已經在打下一條，剛好是前半也不能丟）
   */
  function finishDraft(part, sent) {
    const key = draftKey(), mine = myDraft(part);
    if (!key) return;
    const saved = readDrafts(key);
    const others = saved.list.filter(one => one.part === part && one.rid !== mine.rid && !unsureDraft(one.draft)).map(one => one.draft);
    const halves = others.concat(mine.from || []).filter(draft => goesOn(sent, draft));
    [sent].concat(halves).forEach(draft => { saved.done[draftRid(draft)] = Date.now(); });
    writeDrafts(key, saved);
  }
  const hasText = text => !!String(text || '').trim();
  /**
   * 送出代號：後台靠它認出「同一份又送一次」。box 記著 rid（代號）、ridKey（這個代號是哪個內容的）、asked（按過送出、還不知道結果的那一次）。
   * 內容沒變就用同一個；改了換新的；改回送出過的內容就用回那一次的
   */
  function stampRid(box, content) {
    const known = [box.asked, box].find(one => one && one.rid && one.ridKey === content);
    Object.assign(box, { rid: known ? known.rid : newRid(), ridKey: content });
  }
  const markAsked = box => { box.asked = { rid: box.rid, ridKey: box.ridKey }; };
  /**
   * 這份匯報還沒按送出，送出時要用的代號：字一樣就同一個、改了字換新的（brief.next）。
   * 打字時就先給，另一個分頁放回同一份時才會是同一個；按過送出、還不知道結果的用 brief.rid
   */
  function nextBriefRid(brief, text) {
    const box = brief.next || (brief.next = {});
    stampRid(box, text);
    return box.rid;
  }
  /** 匯報要記的內容，沒字回 null */
  function briefDraft() {
    const brief = state.bf || {};
    if (!hasText(brief.sentText) && !hasText(brief.text)) return null;
    return { text: brief.text, rid: brief.rid || nextBriefRid(brief, brief.text.trim()), sentText: brief.sentText };
  }
  const keepBriefDraft = () => keepDraft('brief', briefDraft());
  /** 這則回覆的送出代號那一格 */
  function replyBox(id) {
    const boxes = state.replyRid || (state.replyRid = {});
    return boxes[id] || (boxes[id] = {});
  }
  function replyDraftOf(id) {
    const text = (state.replyDraft || {})[id];
    if (!hasText(text)) return null;
    stampRid(replyBox(id), text.trim());
    return { text, sent: replyBox(id) };
  }
  const keepReplyDraft = id => keepDraft('reply:' + id, replyDraftOf(id));
  /** 任務頁有沒有自己打、還沒送出的字。「派任務追問」帶進來的句子（preset）一個字都沒改就不算；
     按過送出、還沒確認有沒有派到的（asked）要算，不然重新整理後再派會變兩條 */
  function hasOwnTask() {
    const task = state.tf || {};
    return hasText(task.text) && (task.text !== task.preset || !!task.asked);
  }
  /** 派給誰、哪位農民、寫什麼都一樣，才算同一條任務 */
  const taskContent = task => [task.staff, task.cid, String(task.text).trim()].join('|');
  function taskDraft() {
    if (!hasOwnTask()) return null;
    stampRid(state.tf, taskContent(state.tf));
    return Object.assign({}, state.tf);
  }
  const keepTaskDraft = () => keepDraft('task', taskDraft());
  /* 沒派出去、但框裡已經在打下一條的任務：另外記在 state.taskLeft，列在表單上面，按「再派一次」用原本的送出代號重送。
     例：第一條還在送就打好第二條，第一條斷線；原本紅字叫人「再按一次」，按下去送的是第二條，第一條的字不見了（第30任，獨立審查） */
  const leftTasks = () => state.taskLeft || (state.taskLeft = []);
  const leftPart = one => 'left:' + one.rid;
  /* 正在「再派一次」的那幾條：還不知道結果，不能同時按「不派這條了」（說好拿掉了，失敗回來又冒出來；Neon 第5輪 4） */
  const sendingLeft = new Set();
  /** 「還沒派成」那一行的緬文：任務內容和原因前面的中文已經寫了，只講派給誰、還沒派成 */
  const leftMy = one => `<span class="my">${one.to ? `ဤလုပ်ငန်း (${esc(one.to)} ကို ပေးရန်) တာဝန်ပေးမှု မအောင်မြင်သေးပါ` : `ဤလုပ်ငန်း တာဝန်ပေးမှု မအောင်မြင်သေးပါ`}</span>`;
  const leftHtml = () => leftTasks().map(one => `<p class="sub err taskleft">⚠ 「${esc(one.text)}」${one.to ? `（派給 ${esc(one.to)}）` : ''}還沒派成：${esc(one.why)}${leftMy(one)}<br>`
    + `<button class="btn" type="button" data-taskagain="${esc(one.rid)}">再派一次<span class="my">လုပ်ငန်း ထပ်ပေး</span></button> `
    + `<button class="btn" type="button" data-taskdrop="${esc(one.rid)}"${sendingLeft.has(one.rid) ? ' disabled' : ''}>不派這條了<span class="my">ဤလုပ်ငန်း မပေးတော့ပါ</span></button></p>`).join('');
  /** 這個代號用完了（派成功、或不派了）：框裡如果剛好打著一樣的字，忘掉它、換新的，不然會被當成送過的而不再暫存 */
  function forgetTaskRid(rid) {
    const task = state.tf || {};
    if (task.asked && task.asked.rid === rid) delete task.asked;
    if (task.rid !== rid) return;
    Object.assign(task, { rid: '', ridKey: '' });
    keepTaskDraft();
  }
  /** 這一條的結果：派成功（或不派了）就從清單拿掉，沒成功就換上新的原因 */
  function settleLeftTask(one, r) {
    const still = r.ok ? null : Object.assign({}, one, { why: r.message || '派發失敗／တာဝန်ပေးမှု မအောင်မြင်ပါ' });
    state.taskLeft = leftTasks().filter(other => other.rid !== one.rid).concat(still ? [still] : []);
    if (!still) finishDraft(leftPart(one), one);
    keepDraft(leftPart(one), still);
    if (!still) forgetTaskRid(one.rid);
  }
  /** 畫面上打好、還沒送到的每一份（別的分頁已經送到的不算） */
  function myDrafts() {
    const drafts = { brief: briefDraft(), task: taskDraft() }, { done } = readDrafts(draftKey());
    leftTasks().forEach(one => { drafts[leftPart(one)] = one; });
    Object.keys(state.replyDraft || {}).forEach(id => { drafts['reply:' + id] = replyDraftOf(id); });
    return Object.keys(drafts).filter(part => drafts[part]).map(part => ({ part, rid: draftRid(drafts[part]), draft: drafts[part] }))
      .filter(one => !done[one.rid]);
  }
  /** 按過送出、還不知道有沒有送到的：一定要留著代號，不然再送會變兩份 */
  const unsureDraft = draft => hasText(draft.sentText) || !!(draft.asked || (draft.sent || {}).asked);
  /**
   * 登出前、登入過期時：畫面上還沒送出的每一份都存，全部存好才回 true（才可以說「字還在」）。
   * 放回來、這頁沒再改過的也要存：別頁可能已經把那一格換掉，只剩這頁還有；先後照原本打字的時間，不搶在別頁後來打的前面。
   * 別頁已經接著這份打完整的，留別頁那份就好。例：這頁打了半份匯報，到另一頁接著打完，回這頁登出，再登入要看到整份（第30任，獨立審查）
   */
  function keepAllDrafts() {
    const { list } = readDrafts(draftKey());
    const wholeElsewhere = one => !unsureDraft(one.draft)
      && list.some(other => other.part === one.part && other.rid !== one.rid && goesOn(other.draft, one.draft));
    const stored = one => list.some(other => other.rid === one.rid && draftFresh(other.at)); // 寫不進新的，但同一份本來就存好了
    const keepOne = one => {
      const { typed, typedAt } = myDraft(one.part);
      if (wholeElsewhere(one)) return keepDraft(one.part, null);
      const kept = keepDraft(one.part, one.draft, typed || !typedAt ? Date.now() : typedAt) || stored(one);
      setMyDraft(one.part, { typed });
      return kept;
    };
    return myDrafts().map(keepOne).every(Boolean);
  }
  /** 別的分頁把這頁打的那一格換掉了（例：放回去之後改寫成另一份）：這頁的字還在畫面上、也沒送出，補回去，時間照原本的 */
  function keepMineAgain() {
    const { list } = readDrafts(draftKey());
    myDrafts().filter(one => myDraft(one.part).typed && !list.some(other => other.rid === one.rid))
      .forEach(one => keepDraft(one.part, one.draft, myDraft(one.part).typedAt));
  }
  /**
   * 這台裝置存不存得進這些字：真的存一次，再放回原本的樣子。登出前先這樣試，問完按「取消」就什麼都沒動（Neon 第5輪 2）。
   * 不可以另外找一格試：空間快滿時，另一格存得下、自己那一格存不下，或反過來，話就說錯了（Neon 第6輪 3）
   */
  function canKeepDrafts() {
    const key = draftKey(), mine = state.draftMine, back = Object.assign({}, state.draftBack);
    let before = null;
    try { before = localStorage.getItem(key); } catch (e) { return false; }
    const kept = keepAllDrafts();
    Object.assign(state, { draftMine: mine, draftBack: back });
    try {
      if (before === null) localStorage.removeItem(key);
      else localStorage.setItem(key, before);
    } catch (e) { /* 放不回去就留著剛存的，一樣是畫面上這些字 */ }
    return kept;
  }
  /** 超過 7 天的刪掉（這台裝置上所有帳號的都清，離職的人打的字不會一直留著） */
  function dropOldDrafts() {
    try {
      Object.keys(localStorage).filter(key => key.indexOf(DRAFT_PREFIX) === 0).forEach(key => writeDrafts(key, readDrafts(key)));
    } catch (e) { /* 這台裝置不能存 */ }
  }
  /** 放回匯報。畫面上已經有字、或正在確認上一份有沒有送到的，不蓋掉 */
  function restoreBriefDraft(saved) {
    const now = state.bf || {};
    if (!saved || isGM() || hasText(now.text) || hasText(now.sentText)) return '';
    const text = String(saved.text || ''), rid = String(saved.rid || ''), sentText = String(saved.sentText || '');
    state.bf = { text, rid: sentText ? rid : '', sentText };
    if (!sentText && rid) state.bf.next = { rid, ridKey: text.trim() }; // 還沒送過的：代號只認這段字，改寫成別的就換新的
    return '匯報';
  }
  function restoreTaskDraft(saved) {
    if (!saved || !hasText(saved.text) || hasText((state.tf || {}).text)) return '';
    state.tf = Object.assign({}, saved, { staff: String(saved.staff || ''), cid: saved.cid || '', text: String(saved.text) });
    dropGoneTaskCust();
    return '任務內容';
  }
  /**
   * 打到一半的任務，選好的客戶後來結案或被刪了：選單裡已經沒有他，講清楚，不要默默變成「不指定客戶」派出去（第30任，抓BUG第29輪）。
   * 放回草稿、重新整理後重畫，兩條路都走這裡
   */
  function dropGoneTaskCust() {
    if (state.taskSending) return; // 正在派出：等結果回來再看，不然送出的這一條會被當成「已經在打下一條」
    const form = state.tf || {}, cust = (state.data.customers || []).find(c => c.id === form.cid);
    const toBoss = (state.data.bossList || []).some(b => b.account === form.staff); // 派給主管可以綁已結案的（例如整理結案報告）
    if (!form.cid || (cust && (cust.status !== '已結束' || toBoss))) return;
    form.cid = '';
    if (form.lastSent) return; // 剛派完那一條的客戶還留在選單上，不是要派給他下一條：不用講
    if (cust) state.taskMsg = '⚠ ' + sayWho(cust, '這位客戶已結案，不能再派任務／ဤဖောက်သည် စာရင်းပိတ်ပြီးဖြစ်၍ လုပ်ငန်း ထပ်မပေးနိုင်ပါ');
    else state.taskMsg = '⚠ 原本選的客戶已經不在清單裡（可能被刪除），請重新選／ယခင်ရွေးထားသော ဖောက်သည်သည် စာရင်းထဲတွင် မရှိတော့ပါ（ဖျက်ထားခြင်း ဖြစ်နိုင်ပါသည်）၊ ပြန်ရွေးပါ။';
    state.taskGone = state.taskMsg;
  }
  function restoreLeftTask(saved) {
    if (!hasText(saved.text) || leftTasks().some(one => one.rid === saved.rid)) return '';
    state.taskLeft = [saved].concat(leftTasks()); // 最新的先放、舊的往前插，先派的就排在前面
    return '任務內容';
  }
  function restoreReplyDraft(id, saved) {
    const drafts = state.replyDraft || (state.replyDraft = {});
    const listed = isGM() && (state.data.briefs || []).some(brief => brief.id === id);
    if (!saved || !listed || !hasText(saved.text) || hasText(drafts[id])) return '';
    drafts[id] = String(saved.text);
    if (saved.sent) (state.replyRid || (state.replyRid = {}))[id] = saved.sent;
    return '回覆';
  }
  /** 放回一份，回「匯報」「任務內容」這種名字；同一段畫面上已經有字了就不放、回空字串 */
  function restoreDraft({ part, draft }) {
    if (part === 'brief') return restoreBriefDraft(draft);
    if (part === 'task') return restoreTaskDraft(draft);
    if (part.startsWith('left:')) return restoreLeftTask(draft);
    return part.startsWith('reply:') ? restoreReplyDraft(part.slice(6), draft) : '';
  }
  /** 登入後第一次讀到資料時放回來，同一段有好幾份就放最新的（每次登入只做一次；平常按「重新整理」時字本來就在畫面上） */
  function restoreDrafts() {
    const account = draftAccount();
    if (!account || state.draftsFor === account) return;
    state.draftsFor = account;
    state.draftBack = {};
    dropOldDrafts();
    const names = new Set();
    readDrafts(draftKey()).list.sort((one, other) => other.typedAt - one.typedAt).forEach(one => {
      const name = restoreDraft(one);
      if (!name) return;
      state.draftBack[one.part] = true;
      setMyDraft(one.part, { rid: one.rid, typedAt: one.typedAt, typed: false, from: one.draft });
      names.add(name);
    });
    tellDraftsBack(names);
  }
  function tellDraftsBack(names) {
    const waiting = names.has('匯報') && hasText(state.bf.sentText); // 上次送出沒收到確認的那份
    if (waiting) names.delete('匯報');
    const lines = [], linesMy = [];
    if (names.size) {
      lines.push(draftBackText([...names]));
      linesMy.push(draftBackMy([...names]));
    }
    if (waiting) {
      lines.push('⚠ 上次的匯報還沒確認有沒有送到，請到「主管匯報」按「再送一次確認」（不會變成兩份）');
      linesMy.push('ယခင်အကြိမ် အစီရင်ခံစာ ရောက်မရောက် အတည်မပြုရသေးပါ၊ 「မန်နေဂျာ အစီရင်ခံစာ」 သို့ သွားပြီး 「ထပ်ပို့ပြီး အတည်ပြုပါ」 ကို နှိပ်ပါ (နှစ်စောင် ဖြစ်မသွားပါ)');
    }
    if (lines.length) showTip(lines.reverse().join('\n'), { my: linesMy.reverse().join('\n') });
  }
  const draftBackText = names => `上次打到一半的${names.join('、')}已經放回來了`;
  /** 「匯報、任務內容」的緬文，放進緬文句子裡用。中文那幾個名稱是代號（names.has 會比對），不能改 */
  const draftNamesMy = names => names.map(name => BI[name]).join('、');
  const draftBackMy = names => `ယခင်အကြိမ်က တစ်ဝက်တစ်ပျက် ရေးထားသော 「${draftNamesMy(names)}」 ကို ပြန်ထည့်ပေးထားပါပြီ`;
  /** 表單上面那一行「已經放回來了」（送出或清空就不見） */
  const draftBackHtml = (part, name) => ((state.draftBack || {})[part] ? `<p class="sub draftback">${draftBackText([name])}<span class="my">${draftBackMy([name])}</span></p>` : '');
  /** 登出確認視窗第一句的緬文：整句寫，不拿中文的片段拼。waiting＝匯報按過送出、還不知道有沒有送到 */
  function unsentMy(waiting, names) {
    if (!waiting) return `「${draftNamesMy(names)}」 မပို့ရသေးပါ၊ ယခု အကောင့်ထွက်မည်လား။`;
    return names.length ? `အစီရင်ခံစာ ရောက်မရောက် အတည်မပြုရသေးပါ၊ 「${draftNamesMy(names)}」 လည်း မပို့ရသေးပါ၊ ယခု အကောင့်ထွက်မည်လား။` : 'အစီရင်ခံစာ ရောက်မရောက် အတည်မပြုရသေးပါ၊ ယခု အကောင့်ထွက်မည်လား။';
  }
  /** 還沒送出的是哪幾樣，給登出前的確認視窗第一句用：中文放 zh、緬文放 my；沒有就回 null */
  function unsentText() {
    const parts = myDrafts().map(one => one.part), hasPart = word => parts.some(part => part.startsWith(word));
    const waiting = hasPart('brief') && hasText(state.bf.sentText), names = [];
    if (!waiting && hasPart('brief')) names.push('匯報');
    if (hasPart('reply:')) names.push('回覆');
    if (hasPart('task') || hasPart('left:')) names.push('任務內容');
    const lines = waiting ? ['匯報還沒確認有沒有送到'] : [];
    if (names.length) lines.push(names.join('、') + '還沒送出');
    if (!lines.length) return null;
    return { zh: lines.join('，') + '，現在登出嗎？', my: unsentMy(waiting, names) };
  }
  /** 按「登出」：有沒送出的字才問一次。按了「確定」才存，按「取消」什麼都不動 */
  function onLogoutClick() {
    const unsent = unsentText();
    if (!unsent) { logout(); return; }
    const ask = kept => confirm(kept
      ? biText(unsent.zh + '\n打好的字會留在這台裝置，下次用同一個帳號登入還在（最多留 7 天）。', unsent.my + '\nရိုက်ထားသော စာများသည် ဤစက်ထဲတွင် ကျန်နေပါမည်၊ နောက်တစ်ကြိမ် ဤအကောင့်ဖြင့်ပင် ပြန်ဝင်ပါက ရှိနေပါဦးမည် (အများဆုံး 7 ရက် သိမ်းထားပါမည်)။')
      : biText(unsent.zh + '\n這台裝置存不了字，登出後打好的字會不見。', unsent.my + '\nဤစက်တွင် စာသိမ်းမရပါ။ ထွက်လိုက်ပါက ရေးထားသော စာများ ပျောက်သွားပါမည်။'));
    const canKeep = canKeepDrafts();
    if (!ask(canKeep)) return;
    if (!keepAllDrafts() && canKeep && !ask(false)) return; // 剛才說留得住，真的存卻存不進去（空間被別的分頁用掉）：照實再問一次
    logout();
  }
  /** 送匯報、回覆時登入過期：確定字存好了才說「還在」 */
  function loginExpiredText() {
    return keepAllDrafts() ? '⚠ 登入過期了，你打的字還在。請按「重新登入」，登入後會放回來。／ဝင်ရောက်မှု သက်တမ်းကုန်ပြီ၊ ရေးထားသော စာများ ရှိနေသေးသည်။ 「ပြန်ဝင်ရန်」 ကို နှိပ်ပါ၊ ပြန်ဝင်ပြီးပါက ပြန်ထည့်ပေးပါမည်။'
      : '⚠ 登入過期了。這台裝置存不了字，請先把打好的字複製起來，再按「重新登入」。／ဝင်ရောက်မှု သက်တမ်းကုန်ပြီ။ ဤစက်တွင် စာသိမ်းမရပါ၊ ရေးထားသော စာများကို အရင် ကူးယူထားပြီးမှ 「ပြန်ဝင်ရန်」 ကို နှိပ်ပါ။';
  }
  /** 登入過期以後，匯報頁上也一直有「重新登入」：提示條按「知道了」收起來，還是找得到 */
  const reloginBtn = () => (state.loginExpired ? ' <button class="btn primary" type="button" data-relogin>重新登入<span class="my">ပြန်ဝင်ရန်</span></button>' : '');
  /** 「重新登入」：回登入頁，帳號先填好 */
  function relogin() {
    const account = draftAccount(), kept = myDrafts().length > 0 && keepAllDrafts(); // 沒有打到一半的字，就不說「會放回來」
    logout();
    showLogin(kept ? '請重新登入，剛剛打的字會放回來／ပြန်ဝင်ပါ၊ စောစောက ရေးထားသော စာများ ပြန်ထည့်ပေးပါမည်။' : '請重新登入／ပြန်ဝင်ပါ');
    $('acct').value = account;
    $('pw').focus();
  }

  /* ───── 登入：主管帳號＋密碼 ───── */
  function showLogin(msg) {
    $('app').hidden = true; $('login').hidden = false;
    $('loginMsg').textContent = msg || '';
    $('loginMsg').className = msg ? 'sub err' : 'sub';
  }

  async function onLogin(ev) {
    ev.preventDefault();
    const payload = { action: 'login', role: '主管', account: $('acct').value.trim(), password: $('pw').value, deviceId: deviceId() };
    if (state.mustChange) {
      if ($('newPw').value.length < 6) { showLogin('新密碼至少 6 個字／စကားဝှက်အသစ် အနည်းဆုံး ၆ လုံး'); return; }
      if ($('newPw').value !== $('newPw2').value) { showLogin('兩次輸入的新密碼不一樣／စကားဝှက်နှစ်ခု မတူပါ'); return; }
      payload.newPassword = $('newPw').value;
    }
    $('loginMsg').textContent = '確認中…／စစ်ဆေးနေသည်'; $('loginMsg').className = 'sub';
    $('loginBtn').disabled = true;
    try {
      const r = await api(payload);
      if (r.code === 'MUST_CHANGE') { state.mustChange = true; state.mustChangeAcct = payload.account.toLowerCase(); $('newPwBox').hidden = false; $('loginMsg').textContent = r.message; return; }
      if (!r.ok) { showLogin(r.message || '登入失敗／ဝင်ရောက်မှု မအောင်မြင်'); return; }
      state.key = r.deviceKey; keyStore.set(r.deviceKey);
      ['pw', 'newPw', 'newPw2'].forEach(id => { $(id).value = ''; });
      state.mustChange = false; $('newPwBox').hidden = true;
      load();
    } catch (e) {
      showLogin('連不上伺服器，請確認網路後再試／ဆာဗာနှင့် ချိတ်မရပါ၊ အင်တာနက် စစ်ပြီး ထပ်စမ်းပါ');
    } finally {
      $('loginBtn').disabled = false;
    }
  }

  // 登出時把上一個人的畫面狀態全部清掉（同一台電腦換帳號：上一位打開的匯報、草稿、表單不能帶給下一位；
  // 2026-11-12 實測抓到：主管打開過的匯報，總經理一登入就自己展開、被標成已讀）
  // 總經理BUG(2號)低6：「要設定新密碼」只在登入成功時清，換帳號、登出都不清 → 下一個人被卡在改密碼欄
  function clearMustChange() {
    state.mustChange = false;
    const box = $('newPwBox'); if (box) box.hidden = true;
    ['newPw', 'newPw2'].forEach(id => { const e = $(id); if (e) e.value = ''; });
  }
  /** 0.4.80（2號第2任 0.4.79 清單低5）：登出也通知後台停用這把金鑰（跟業務手機同做法）。背景送、最多等 5 秒，失敗照樣登出（畫面先清，不卡住） */
  function serverLogout(key) {
    if (!key || typeof fetch !== 'function') return;
    try {
      const ctl = typeof AbortController === 'function' ? new AbortController() : null;
      const timer = ctl ? setTimeout(() => ctl.abort(), 5000) : null;
      fetch(FARM_CONFIG.gasUrl, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'logout', deviceKey: key }), signal: ctl ? ctl.signal : undefined })
        .catch(() => {}).finally(() => { if (timer) clearTimeout(timer); });
    } catch (e) { /* 送不出去照樣登出 */ }
  }
  function logout() {
    serverLogout(state.key);
    // 瀏覽器裡存的已經是別的分頁剛登入的另一把就不要動，不然那一位重新整理會被登出（第30任，抓BUG第29輪）
    if (!state.key || keyStore.get() === state.key) keyStore.set(null);
    state.key = null; state.data = null;
    clearMustChange();
    hideTip(); // 上一位的提示、「正在…」的按鈕不留給下一位（第29任，人性化 A4、A5）
    busyWork.clear();
    sendingLeft.clear();
    savingErrors.clear();
    // 讀取中標記與快取也清掉：換人後舊請求的回應會被丟掉（S7），標記不清就永遠是「讀取中」、新的人讀不到（第二輪自行審查 T5）
    Object.assign(state, { progReq: {}, histReq: {}, histErr: {}, photoReq: {}, prog: {}, hist: {}, photos: {}, audios: {}, areq: {}, cacheGen: (state.cacheGen || 0) + 1 }); // areq：登出後舊請求的回應會被丟掉，「正在做」要一起清，不然下一位登入按鈕一直停用
    Object.assign(state, { tab: 'today', trial: null, briefOpen: '', bf: null, replyDraft: {}, tf: null, af: null, newPw: null,
      taskMsg: '', briefMsg: '', acctMsg: '', moreOpen: false, cf: { q: '', staff: '', area: '', type: '', show: 'attn' },
      closeMsg: '', rf: {}, pm: '', grpOpen: {}, lastTab: '', replyRid: {}, loadedAt: 0, closeMsgSeq: 0 }); // 主管BUG#9：換人登入不留上一位的結案訊息、篩選、月份、展開狀態
    try { if (player) player.pause(); player = null; playingId = ''; playingBtn = null; } catch (e) { /* 還沒播過 */ }
    try { if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel(); } catch (e) { /* 不支援朗讀 */ }
    // 第26任（保哥角度審查第 14 點）：登出原本靠上面幾行手動列欄位歸零，之後新增欄位忘了加就會留給下一位登入的人 →
    //   再加一道保險：一開始沒有、上面也沒歸零的欄位（執行中才長出來的）全部拿掉；計數器（防舊回應蓋新資料用的）留著
    const RESET_KEEP = ['dataGen', 'loadSeq', 'renderGen', 'cacheGen', 'closeMsgSeq', 'mustChangeAcct', 'errs', 'ef', 'errMsg', 'errsLoading', 'errTurn', 'vstaff', 'onlyFlag', 'onlyFail', 'openCards', 'showTest', 'review', 'closeSending'];
    Object.keys(state).forEach(k => { if (!(k in STATE_INIT) && RESET_KEEP.indexOf(k) < 0 && ['progReq', 'histReq', 'photoReq', 'areq', 'briefOpen', 'bf', 'replyDraft', 'tf', 'af', 'newPw', 'taskMsg', 'briefMsg', 'acctMsg', 'moreOpen', 'cf', 'closeMsg', 'grpOpen', 'lastTab', 'replyRid', 'loadedAt'].indexOf(k) < 0) delete state[k]; });
    Object.assign(state, { errs: null, ef: undefined, errMsg: '', errsLoading: false, errTurn: (state.errTurn || 0) + 1, vstaff: '', onlyFlag: false, onlyFail: false, openCards: {}, showTest: false, review: null, closeSending: null }); // 第25任 審查④：錯誤紀錄、第七批的篩選和審核狀態也不留給下一位
    showLogin();
  }

  /** 0.4.88 中4：還沒有畫面（剛打開頁面自動讀取）時，顯示看得見的「讀取中」；失敗時同一塊顯示原因＋「重試」 */
  function showBoot(msg, failed) {
    const b = $('boot');
    if (!b) return;
    $('login').hidden = true; $('app').hidden = true; b.hidden = false;
    $('bootMsg').textContent = msg; $('bootMsg').className = failed ? 'sub err' : 'sub';
    $('bootRetry').hidden = !failed; $('bootLogin').hidden = !failed;
  }
  const hideBoot = () => { const b = $('boot'); if (b) b.hidden = true; };
  const mmToday = () => new Date(Date.now() + 390 * 60000).toISOString().slice(0, 10); // 緬甸日期（UTC+6:30）
  /** auto === true：程式自己去拿下一批可疑拜訪（不是人按的）。回來時人已經離開今天頁就不換，免得打斷他打字、選選單，或讓別的分頁正在讀的東西停在「讀取中」；
      回到今天頁會再拿一次（loadMoreDoubts）。「重新整理」按鈕會把點擊事件傳進來，所以只認 true */
  async function load(auto) {
    if (!state.key) { hideBoot(); showLogin(); return; }
    $('loginMsg').textContent = '讀取中…／ဖတ်နေသည်';
    if (!state.data) showBoot('讀取中…／ဖတ်နေသည်…', false);
    if (!/^讀取中/.test($('updated').textContent)) state.updatedText = $('updated').textContent; // 中途再讀一次時，這裡已經是「讀取中」
    if (state.data) $('updated').textContent = '讀取中…／ဖတ်နေသည်';
    const seq = ++state.loadSeq, gen = state.dataGen;
    state.loading = seq;
    let data;
    try { data = await api({ action: 'boss' }); }
    catch (e) { data = { ok: false, code: 'NETWORK', message: e && e.timeout ? '伺服器超過 30 秒沒有回應（網路太慢或卡住），請按「重試」／ဆာဗာ စက္ကန့် ၃၀ ကျော် အဖြေ မပြန်ပါ (လိုင်းနှေး သို့မဟုတ် ရပ်နေ)၊ 「ထပ်စမ်း」 ကို နှိပ်ပါ' : '連不上伺服器，請確認網路後按「重試」／ဆာဗာနှင့် ချိတ်မရပါ၊ အင်တာနက် စစ်ပြီး 「ထပ်စမ်း」 ကို နှိပ်ပါ' }; }
    // 0.4.75（1號主管清單低5）：Apps Script 同時處理好幾個請求，回來順序不一定 → 不是最新那次的結果丟掉；
    // 出發後畫面資料被動作改過（例如剛確認結案）→ 這份可能是改之前的，不採用，重讀一次
    if (seq !== state.loadSeq) return;
    state.loading = 0;
    if (auto === true && state.data && state.tab !== 'today') { $('updated').textContent = state.updatedText || ''; return; }
    if (gen !== state.dataGen && state.data) { load(auto); return; }
    if (!data.ok) {
      if (data.code === 'BAD_LOGIN' || data.code === 'NOT_BOSS') { hideBoot(); logout(); showLogin(data.message || '登入失敗／ဝင်ရောက်မှု မအောင်မြင်'); return; }
      // 已經有畫面時，暫時的錯誤只顯示在上方，不要把人踢回登入頁
      if (state.data) { $('updated').textContent = '⚠ ' + (data.message || '更新失敗／အပ်ဒိတ် မအောင်မြင်') + '（顯示的是上次的資料，按「重新整理」再試）／（ယခင် ဒေတာ ပြနေသည်၊ 「ပြန်လည်ဖော်ပြ」 နှိပ်ပြီး ထပ်စမ်းပါ）'; return; }
      if ($('boot')) { showBoot('⚠ ' + (data.message || '讀取失敗／ဖတ်ရှုမှု မအောင်မြင်'), true); return; } // 0.4.88 中4：原因＋重試
      showLogin(data.message || '讀取失敗／ဖတ်ရှုမှု မအောင်မြင်'); return;
    }
    hideBoot();
    // 0.5.24（第21任抓BUG）：連「正在拿」的標記一起換新、換世代：重讀前發出去的履歷／進度晚到就丟掉，重讀後馬上重拿（原本會被標記擋住、存進舊的）
    Object.assign(state, { hist: {}, transcripts: {}, prog: {}, histReq: {}, histErr: {}, progReq: {}, cacheGen: (state.cacheGen || 0) + 1 }); // 第28任：按「重新整理」也清掉「沒讀到」，重拿一次
    keepThisClosing();
    state.data = data;
    // 人就在錯誤紀錄，清單舊了（檢查碼對不上）、或上次沒讀到：清單也換新的。沒變就不動，正在看的那筆不會自己跳掉
    if (state.errMsg === '⚠ ' + NOT_SAVED) state.errMsg = ''; // 清單已經是新的，看清單就知道；那筆被刪掉的話也沒有東西可以再試
      if (state.tab === 'errors' && state.errs && (!state.errs.ok || errorListBehind())) dropErrorList();
    // 按「重新整理」：之前讀失敗的資料管理名單、拜訪、AI 診斷狀態清掉，畫面重畫時再讀一次（抓BUG第24輪 主管3、5，第29任）
    // 第25輪 主管4、7（第29任）：讀成功的也要重讀——帳號頁剛開的業務、業務剛上傳的拜訪、AI 診斷逾時後後台跑完的結果，原本都看不到
    if (state.ai && !state.ai.busy) state.ai.st = null;
    if (state.adm) {
      admSettle(state.adm);
      state.adm.histFail = {};
      admRefreshHist(state.adm, true);
      if (state.adm.list && !state.adm.list.ok) state.adm.list = null;
      // 名單標「要重讀」，人不在資料管理頁也一樣（帳號頁剛開的業務；抓BUG第26輪 主管5）；進資料管理時背景重讀，舊名單先留著
      else if (state.adm.list) state.adm.listStale = true;
      if (state.adm.listStale && state.tab === 'admin') { state.adm.listStale = false; loadAdminList(); }
    }
    if (window.FarmMyFix) window.FarmMyFix.set(data.myFixes || {}, true); // 第28任：主管改好的畫面緬文
    state.loadedAt = Date.now(); // 0.4.88 低8：切回頁面時判斷要不要重讀
    if (seq > (state.closeMsgSeq || 0)) clearOldMsg(); // 0.4.88 低7：讀完新資料，上一次結案的提示清掉（按完確認緊接著那次重讀不清，才看得到「已確認結案」）
    // 0.4.88 低3：進度明細的月份不在最近 6 個月（例如頁面開著跨月）→ 改回本月
    if (state.pm && monthsBack(6).indexOf(state.pm) < 0) state.pm = '';
    // 客戶頁沒有指定客戶時，顯示篩選結果的第一位（custSelected），不再固定第一位客戶
    $('login').hidden = true; $('app').hidden = false;
    $('who').textContent = data.name + (data.role === '總經理' ? '（總經理／အထွေထွေမန်နေဂျာ）' : '（主管／မန်နေဂျာ）');
    // 總經理的帳號分頁管業務和主管（2026-11-12）；分頁名稱換掉後補一次緬文
    const accTab = document.querySelector('.tab[data-tab="accounts"]');
    if (accTab) { accTab.textContent = data.role === '總經理' ? '業務、主管帳號' : '業務帳號'; biDom(accTab.parentNode); }
    const admTab = document.querySelector('.tab[data-tab="admin"]');
    if (admTab) admTab.hidden = data.role !== '總經理'; // 第28任：資料管理只有總經理看得到
    const aiBtn = document.getElementById('aiBtn');
    if (aiBtn) aiBtn.hidden = data.role !== '總經理'; // 第28任 2026-11-21：AI 診斷只有總經理看得到
    $('updated').textContent = (t => '更新於 ' + t + '（緬甸時間）／' + t + ' တွင် အပ်ဒိတ်လုပ်ပြီး (မြန်မာစံတော်ချိန်)')((() => { try { return new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Yangon' }); } catch (e) { return new Date(Date.now() + 6.5 * 3600000).toISOString().slice(11, 16); } })()); // 0.5.18 C8：原本用手機／電腦自己的時區，台灣看差一個半小時
    // 0.4.38 董事長：「開啟試算表」只有總經理有（後台只給總經理網址，主管拿到的是空的就藏起來）
    $('sheetLink').href = data.sheetUrl || '#';
    $('sheetLink').hidden = !(data.role === '總經理' && data.sheetUrl);
    restoreDrafts(); // 打到一半的字放回來（第29任，人性化 A9）
    dropReloadMsgs(seq); // 「請按重新整理看看」那句已經照做了（第29任，人性化 A4）
    render();
  }

  /* ───── 計算 ───── */
  const active = () => state.data.customers.filter(c => c.status !== '已結束' && c.status !== '暫停');
  // 主管BUG(2號)#8：暫停、已結束的客戶不算逾期／今天（原本地圖畫紅色大圓點、履歷寫逾期，跟總覽不一致）→ 'stop'，地圖畫灰色
  // 0.4.94（第11任第五輪 5）：剛拜訪、後台還沒處理完（最後拜訪日還沒更新）→ 算已回訪，總覽逾期數、逾期清單、客戶頁一致
  // 結案在等主管確認的農民不算逾期：手機日程、日報、自動派任務都不算，這裡也一樣（第30任，抓BUG第30輪）
  const waitingClose = c => !isShop(c) && closeHeldOf(c.id);
  const dueState = c => (c.status === '已結束' || c.status === '暫停') ? 'stop' : !c.nextDue || waitingClose(c) ? 'none' : visitingNow(c) ? 'ok' : c.nextDue < state.data.today ? 'late' : c.nextDue === state.data.today ? 'due' : 'ok';
  const visitsOf = id => (state.hist[id] || state.data.visits.filter(v => v.cid === id)).slice().sort((a, b) => b.time.localeCompare(a.time));
  /* 第27任 2026-11-18 董事長「主管的網頁第幾週還沒改成第幾天」：改成跟手機一樣，從客戶的種植日期算「種植第 N 天／作物生長天數」。
     沒填種植日期、日期在後面（還沒種）就不寫天數；量測提醒第29任改成「N 天沒拜訪」 */
  /** 作物能不能改生長天數：手機自己加的「其他」不在試算表選單分頁，後台一定存不起來（抓BUG第28輪 主管B8）。還沒設天數的作物照樣能改 */
  const cropInMenu = crop => String(crop || '').trim() !== '其他';
  const cropDaysOf = crop => { const n = Number(((state.data && state.data.cropDays) || {})[String(crop || '').trim()]); return n > 0 ? n : 0; };
  /* 採收到哪裡了（第30任，董事長 2026-12-16「先改第二批」）：番茄一採就是兩個月，第一次採收那天過了不代表該結案。
     採收期＝從第一次採收起大約可以採幾天，在客戶履歷「✎ 改」，沒填當 0 天。
     例：番茄 75 天採收、採收期 60 天 → 第 76～135 天「採收中」，第 136 天起「採收期已過 1 天，請結案」。
     手機 app.js、後台 harvestRows_ 是同一套（test-採收期三邊_第30任 拿同一張表比） */
  const pickDaysMap = () => (state.data && state.data.pickDays) || {};
  const pickDaysOf = crop => Number(pickDaysMap()[String(crop || '').trim()]) || 0;
  /** pastDays＝過了採收日幾天（當天 0、還沒到是負的）。phase：'' 還沒採收、pick 採收中、over 採收期已過；over＝過了幾天 */
  function harvestPhase(pastDays, pickDays) {
    if (!(pastDays > 0)) return { phase: '', over: 0 };
    const over = pastDays - pickDays;
    return over > 0 ? { phase: 'over', over } : { phase: 'pick', over: 0 };
  }
  /** 這位農民今天採收到哪裡。已結案、暫停、結案在等確認的不算：不用催他結案 */
  function harvestNowOf(c) {
    const days = growDayOf(c, state.data.today), total = cropDaysOf(c.crop);
    if (days == null || !total || !isActive(c) || waitingClose(c)) return harvestPhase(0, 0);
    return harvestPhase(days - total, pickDaysOf(c.crop));
  }
  const overText = days => `採收期已過 ${days} 天，請結案／${harvestOverMy(days)}`;
  const growDayOf = (c, date) => {
    const pd = String((c && c.plantDate) || '').slice(0, 10), d = String(date || '').slice(0, 10);
    if (!/^\d{4}-\d\d-\d\d$/.test(pd) || !/^\d{4}-\d\d-\d\d$/.test(d) || d < pd) return null;
    return Math.round((s2d(d) - s2d(pd)) / DAY);
  };
  /* 農民種第二季以後（董事長 2026-12-16「先改第二批」，第30任）：編號不變，後台給每筆拜訪、對照「第幾季」，給客戶種完的各季（pastSeasons）。
     只種過一季的都沒有這些欄，畫面跟以前一樣 */
  const seasonBi = no => (no ? `第 ${no} 季／စိုက်ရာသီ ${no}` : '');
  const seasonPill = no => (no ? `<span class="pill">第 ${no} 季<span class="my">စိုက်ရာသီ ${no}</span></span> ` : '');
  const pastSeasonOf = (c, no) => ((c && c.pastSeasons) || []).find(s => s.no === no) || null;
  /** 上一季的拜訪要照上一季的作物、種植日期算第幾天，不能拿這一季的 */
  const custInSeason = (c, no) => pastSeasonOf(c, no) || c;
  /** 履歷時間軸換季的地方加一條：「第 1 季：番茄・種植 5/1・結案 8/1」。list 由新到舊 */
  function seasonHeadHtml(c, list, i) {
    const no = list[i].season;
    if (!no || (i && list[i - 1].season === no)) return '';
    const past = pastSeasonOf(c, no), s = past || c;
    const parts = [listCropBi(s.crop || ''), s.plantDate ? `種植日期／စိုက်သည့်ရက် ${s.plantDate}` : '', past ? (past.closeDate ? `結案／စာရင်းပိတ် ${past.closeDate}` : '') : '現在這一季／ယခုစိုက်ရာသီ'];
    return `<div class="seasonhead">${seasonPill(no)}${parts.filter(Boolean).map(esc).join('・')}</div>`;
  }
  /** 又種新的一季要怎麼做，[中文, 緬文]。改種植日期、改作物、改類型都講這一句；已經結案的講 ENDED（跟後台擋改種植日期的那句一樣） */
  const NEXT_SEASON_HOW = ['收成後又種新的一季，請按「取消」：要先結案，再請業務在手機「種植資料」按「開始下一季」。',
    'ရိတ်သိမ်းပြီး နောက်စိုက်ရာသီ စိုက်ခြင်းဆိုလျှင် 「ပယ်ဖျက်」 ကို နှိပ်ပါ - အရင် စာရင်းပိတ်ပြီးမှ ဝန်ထမ်းအား ဖုန်း၏ 「စိုက်ပျိုးမှု အချက်အလက်」 တွင် 「နောက်စိုက်ရာသီ စတင်ရန်」 ကို နှိပ်ခိုင်းပါ။'];
  const NEXT_SEASON_ENDED = ['這位已經結案。要種新的一季，請業務在手機按「開始下一季」。',
    'ဤလယ်သမားကို စာရင်းပိတ်ပြီး ဖြစ်သည်။ စိုက်ရာသီအသစ် စိုက်မည်ဆိုလျှင် ဝန်ထမ်းအား ဖုန်းတွင် 「နောက်စိုက်ရာသီ စတင်ရန်」 ကို နှိပ်ခိုင်းပါ။'];
  /** 還在種的人，種植日期改得比原本預計採收日還晚：多半是想開始種下一季，先問清楚（手機同一條：app.js askPlantDateMove） */
  function askPlantDateMove(cid, sown) {
    const c = custOf(cid), before = String(c.plantDate || '').slice(0, 10), total = cropDaysOf(c.crop);
    if (!isActive(c) || !sown || !before || !total || daysBetween(before, sown) <= total) return true;
    return confirm(`種植日期要從 ${before} 改成 ${sown}，比原本預計採收的日子還晚。\n\n只是更正打錯的日期，按「確定」。\n${NEXT_SEASON_HOW[0]}\n\n`
      + `စိုက်သည့်ရက်ကို ${before} မှ ${sown} သို့ ပြောင်းမည်၊ ယခင် ခန့်မှန်း ရိတ်သိမ်းရက်ထက် နောက်ကျနေသည်။\nမှားရိုက်ထားသော ရက်ကို ပြင်ရုံသာဆိုလျှင် 「OK」 ကို နှိပ်ပါ။\n${NEXT_SEASON_HOW[1]}`);
  }
  /* 第27任 2026-11-18 董事長「主管設定業務顏色，業務分顏色主管才看得清楚」：每位業務一個顏色（帳號頁選；沒選的自動從色票配，不跟別人重複）。
     名字前面加一個色點（名字照樣寫，不只靠顏色）；日曆行程、客戶分組、業務卡片也帶色點 */
  const STAFF_COLORS_DEF = ['#1f6fb4', '#d62728', '#2a9d3a', '#8e44ad', '#e67e22', '#0e9aa7', '#8c564b', '#d63384', '#556b2f', '#b8860b', '#34495e', '#c0392b'];
  let scCache = { d: null, gen: -1, m: {} };
  function staffColorMap() {
    if (scCache.d === state.data && scCache.gen === state.dataGen) return scCache.m;
    const d = state.data || {}, set = d.staffColors || {}, pal = (d.colorChoices && d.colorChoices.length ? d.colorChoices : STAFF_COLORS_DEF);
    // 抓BUG第7輪 主管組1：原本按帳號排序、依名次從「沒被手選的色」挑 → 手選一位或新開帳號，其他自動配色的人全部換色。
    //   改成穩定：照試算表帳號列的順序（新帳號排最後），每人從「帳號算出的起點」往後找第一個沒被手選、也沒被前面的人配走的色；只有撞到的人會移
    const people = [];
    (d.salesAccounts || []).concat(d.staffList || []).forEach(x => {
      const acct = String(x.account || '').toLowerCase();
      if (x.name && acct && x.role !== '主管' && !people.some(p => p.acct === acct)) people.push({ acct, name: String(x.name) });
    });
    const used = new Set(Object.values(set)), m = {};
    const start = acct => { let h = 0; for (let k = 0; k < acct.length; k++) h = (h * 31 + acct.charCodeAt(k)) % 9973; return h % pal.length; };
    people.forEach(p => {
      let c = set[p.acct];
      if (!c) { const s0 = start(p.acct); for (let k = 0; k < pal.length && !c; k++) { const x = pal[(s0 + k) % pal.length]; if (!used.has(x)) c = x; } c = c || pal[s0]; used.add(c); }
      // 抓BUG第7輪 主管組3：同名（試算表手改姓名）時名字只能對到一位；帳號頁改用 '@帳號' 查，不受影響
      if (!(p.name in m)) m[p.name] = c; m['@' + p.acct] = c;
    });
    scCache = { d: state.data, gen: state.dataGen, m };
    return m;
  }
  const staffColorOf = name => staffColorMap()[String(name || '')] || '';
  const sdot = name => { const c = staffColorOf(name); return c ? `<i class="sdot" style="--sc:${c}" aria-hidden="true"></i>` : ''; };
  const staffTag = (name, empty) => { const n = String(name || ''); return n ? sdot(n) + esc(n) : esc(empty || ''); };
  const growDayText = (c, date) => { const n = growDayOf(c, date); if (n == null) return ''; const T = cropDaysOf(c.crop); return T ? `第 ${n} 天／${T} 天` : `第 ${n} 天`; };
  /** 「種植第 20 天／90 天」後面空一格接緬文（董事長譯稿 E1、F19）；沒填種植日期回空字串 */
  function growPhrase(c, date) {
    const zh = growDayText(c, date);
    if (!zh) return '';
    const n = growDayOf(c, date), T = cropDaysOf(c.crop);
    return '種植' + zh + ' စိုက်ပျိုးချိန် ' + n + ' ရက်မြောက်' + (T ? '／' + T + ' ရက်' : '');
  }

  function render() {
    state.renderGen++;
    dropSwapNote();
    // 第25任：工作進度上方的統計卡原本把測試帳號的客戶、拜訪也算進去，跟同一頁的業務卡片、全員對照表（預設不列測試帳號）對不起來 → 一樣預設不算，「顯示測試資料」才算
    const notTest = x => state.showTest || !isTestStaff(x.staff);
    const cs = active().filter(notTest);
    const late = cs.filter(c => dueState(c) === 'late'), due = cs.filter(c => dueState(c) === 'due');
    const weekAgo = addDays(state.data.today, -6);
    const week = state.data.visits.filter(v => v.time.slice(0, 10) >= weekAgo && notTest(v));
    $('stats').hidden = state.tab !== 'progress'; // 第24任 第七批升級版一-5：「0 逾期」這種統計卡不在首頁佔位置，放到工作進度
    $('stats').innerHTML = [
      ['red', late.length, '逾期未回訪'], ['yel', due.length, '今天該回訪'],
      ['grn', week.length, '近 7 天拜訪次數'], ['', cs.length, '追蹤中的客戶']
    ].map(([k, n, t]) => `<div class="card stat ${k}"><b>${n}</b><span class="sub">${t}</span></div>`).join('');
    document.querySelectorAll('.tab[data-tab]').forEach(t => t.setAttribute('aria-selected', t.dataset.tab === state.tab || ({ today: 'today', latest: 'visits', trial: 'customers' }[t.dataset.tab] === navGroup(state.tab) && navGroup(state.tab) !== 'more'))); // 第七批：拜訪（卡片／表格／日曆）、客戶（清單／地圖）同一顆亮
    // 「更多」裡的分頁（地圖、紀錄表、進度明細、業務帳號）：選到其中一個時，第二列保持打開
    const inMore = MORE_TABS.indexOf(state.tab) >= 0;
    $('moreTabs').hidden = !(state.moreOpen || inMore);
    $('moreBtn').setAttribute('aria-expanded', String(!$('moreTabs').hidden));
    $('moreBtn').setAttribute('aria-selected', String(inMore));
    // 手機上分頁列會橫向捲動：選到的分頁捲進畫面裡
    // 主管BUG#3（1號 0.4.63）：只在換分頁時捲，同一頁重畫（標已讀、載完履歷、派任務）不要把人拉回分頁列
    const curTab = document.querySelector('.tab[data-tab][aria-selected="true"]');
    if (state.tab !== state.lastTab && curTab && curTab.scrollIntoView) curTab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (state.tab !== state.lastTab) freeTipRoom(true); // 換頁了：上一頁為紅字多留的空間拿掉（第29任，人性化 A4）
    // 錯誤紀錄每次走進去都重讀：紅點是後台剛算的，清單還是上次打開時的話，會變成紅點寫 2、點進去說沒有
    if (state.tab === 'errors' && state.tab !== state.lastTab) dropErrorList();
    if (state.tab !== state.lastTab) notePage();
    state.lastTab = state.tab;
    // 主管匯報分頁的紅點：總經理＝還沒看過的匯報（含 100 份以外的舊未讀，後台算的 briefUnread）；
    // 主管＝總經理有新回覆、這台電腦還沒打開看過的（總經理BUG(2號)中2，不加試算表欄位，記在瀏覽器）
    const unread = briefUnreadCount(); // 第25任 審查第二批：原本這裡另寫一份同樣的算法
    $('briefBadge').hidden = !unread; $('briefBadge').textContent = unread ? String(unread) : '';
    // 抓BUG第6輪 主管組3：整頁重畫（重新整理、離開 10 分鐘切回來自動重讀）也保留同一位客戶打開的修改框和打到一半的字
    const d0 = $('custDetail'), keepCid = d0 ? d0.dataset.cid : '', keepBoxes = d0 ? openFixBoxes(d0) : [];
    if (keepBoxes.length && state.tab === 'trial' && !state.trial) state.trial = keepCid; // 沒點名字就開了修改框：先記住是他，排序變了才不會換成別位、打的字不見（第30任，抓BUG第30輪）
    const keepFocus = state.tab === 'admin' && state.tab === state.lastPainted ? focusedInput() : null;
    const cameToToday = state.tab === 'today' && state.lastPainted !== 'today';
    state.lastPainted = state.tab;
    const keepMyFix = openFixBoxes($('mfList'), state.mf && state.mf.saved); // 「緬文對照」打到一半的另一句也留著
    const cardSpot = reviewSpot();
    $('panel').innerHTML = segBar() + ({ today: renderToday, overdue: renderOverdue, review: renderReview, moremenu: renderMoreMenu, latest: renderLatest, cal: renderCal, trial: renderTrial, map: renderMap, table: renderTable, reports: renderReports, progress: () => staffCards() + renderProgress(), tasks: renderTasks, accounts: renderAccounts, briefs: renderBriefs, errors: renderErrors, myfix: renderMyFix, admin: renderAdmin, aidiag: renderAiDiag })[state.tab](); // 第24任 第七批：今天、逾期、審核、更多（手機）；本月目標、每位業務卡片搬到工作進度
    backToSpot(cardSpot);
    if (state.tab === 'tasks') bindTasks();
    if (state.tab === 'briefs') bindBriefs();
    if (state.tab === 'accounts') bindAccounts();
    if (state.tab === 'errors') bindErrors();
    if (state.tab === 'myfix') { bindMyFix(); restoreFixBoxes($('mfList'), keepMyFix); }
    if (state.tab === 'admin') { admRestoreInputs(admState()); bindAdmin(); focusAgain(keepFocus); } // 第28任：資料管理
    if (state.tab === 'aidiag') bindAiDiag(); // 第28任：AI 診斷
    if (state.tab === 'trial') bindCustomers();
    bindGo($('panel'));
    biDom($('panel')); biDom($('stats')); // 補緬文
    $('panel').querySelectorAll('[data-staff]').forEach(el => el.addEventListener('click', () => {
      // 點業務卡片：到客戶頁，只看這位業務要注意的客戶
      state.cf = { q: '', staff: el.dataset.staff, area: '', type: '', show: 'attn' }; state.trial = null; state.tab = 'trial'; render();
    }));
    { const d1 = $('custDetail'); if (d1 && keepCid && d1.dataset.cid === keepCid) keepFixBoxesLeft({ id: keepCid }, restoreFixBoxes(d1, keepBoxes.concat(fixBoxesLeft(keepCid)))); }
    bindMedia($('panel')); syncPlayer($('panel')); // 0.4.88 中8：重畫後舊錄音接到新按鈕，找不到就停
    $('panel').querySelectorAll('[data-filter]').forEach(el => el.addEventListener('change', () => { state.rf[el.dataset.filter] = el.value; render(); }));
    $('panel').querySelectorAll('[data-month]').forEach(el => el.addEventListener('change', () => { state.pm = el.value; render(); }));
    if (state.tab === 'progress') loadProgress(state.pm);
    if (state.tab === 'progress') loadProgress(monthsBack(1)[0]); // 業務卡片的月計劃用本月進度（第七批：卡片搬到工作進度）
    bindNav7(); paintNav7(); // 第24任 第七批
    if (state.tab === 'trial') { loadPhotos(); loadHistory(); }
    // 0.5.18（抓BUG C4）：日曆最少 770 寬，手機上打開只看到上週一到週三 → 橫向捲到「今天」那格
    if (state.tab === 'cal') {
      const w = $('panel').querySelector('.cal-wrap'), td = w && w.querySelector('.day.today');
      if (w && td && w.scrollWidth > w.clientWidth && td.getBoundingClientRect) w.scrollLeft = Math.max(0, w.scrollLeft + td.getBoundingClientRect().left - w.getBoundingClientRect().left - 8);
    }
    repaintBusy(); // 還在等後台的按鈕照樣停用（第29任，人性化 A5）
    placeTip(); // 進出審核卡時，提示條的高度要跟著換
    if (cameToToday) loadMoreDoubts();
  }

  /** 播放錄音、朗讀摘要、下載報告的按鈕（整頁重畫和只重畫履歷都用這個；綁過的標 data-mbound 不重複綁） */
  function bindMedia(root) {
    root.querySelectorAll('[data-play]:not([data-mbound]),[data-speak]:not([data-mbound]),[data-report]:not([data-mbound]),[data-areport]:not([data-mbound])').forEach(el => {
      el.dataset.mbound = '1';
      el.addEventListener('click', () => (el.dataset.play ? playAudio(el) : el.dataset.speak ? speak(el) : downloadReport(el)));
    });
    root.querySelectorAll('[data-report]').forEach(el => { if ((state.reportBusy || {})[el.dataset.report]) reportButtonBusy(el); }); // 重畫前就在下載的，新按鈕也寫「下載中」
    root.querySelectorAll('[data-oldphoto]:not([data-mbound])').forEach(el => { el.dataset.mbound = '1'; el.addEventListener('click', () => showOldPhoto(el)); });
    // 第26任：客戶履歷「✎ 改階段」的「存」
    root.querySelectorAll('[data-stsave]:not([data-mbound])').forEach(el => { el.dataset.mbound = '1'; el.addEventListener('click', () => saveStageFix(el)); });
    // 第27任：客戶履歷「✎ 改內容／種植日期／生長天數／回訪」的「存」「清除」
    root.querySelectorAll('[data-fixsave]:not([data-mbound])').forEach(el => { el.dataset.mbound = '1'; el.addEventListener('click', () => saveFix(el, false)); });
    root.querySelectorAll('[data-fixclear]:not([data-mbound])').forEach(el => { el.dataset.mbound = '1'; el.addEventListener('click', () => saveFix(el, true)); });
    // 第28任：逐字稿打開框框時才去後台讀
    root.querySelectorAll('[data-tsload]:not([data-mbound])').forEach(el => {
      el.dataset.mbound = '1';
      const box = el.closest('details');
      if (box) box.addEventListener('toggle', () => loadTranscript(box));
    });
    // 第28任 保哥迴圈 R1-07（Gemini）：完整履歷沒讀到時，只重拿這位客戶（不用整頁重新整理）
    root.querySelectorAll('[data-histretry]:not([data-mbound])').forEach(el => {
      el.dataset.mbound = '1';
      el.addEventListener('click', () => {
        if (state.histErr) delete state.histErr[el.dataset.histretry];
        el.disabled = true;
        if ($('custDetail')) refreshCustDetail(); else render();
        loadHistory();
      });
    });
  }
  /** 主管頁存檔後檢查：後台沒回成功，就在框框下面寫原因（後台沒說原因就寫「沒有存成功，請再試一次」），回 true 讓呼叫的地方停下 */
  function showSaveFailed(r, msg) {
    if (r && r.ok) return false;
    const why = (r && r.message) || fixMsg('沒有存成功，請再試一次');
    if (msg) msg.textContent = why;
    if (msg && msg.isConnected === false) showTip(why, { bad: true }); // 等的時候切到別的分頁了：那個框已經不在，改用最下面的提示（第30任，抓BUG第30輪）
    return true;
  }
  /* 第27任 2026-11-18 董事長「主管可以修改業務錯字、天數，設定回訪」：客戶履歷可以改 ① 拜訪的打字內容 ② 種植日期 ③ 作物生長天數（整個作物一起改）④ 下次回訪日（可清除）。
     key＝「種類:編號」（text:拜訪編號、plantDate:客戶編號、nextDue:客戶編號、cropDays:作物）。
     緬文照董事長 Antigravity 譯稿 E4、F20：標籤後面接緬文小字（例：「✎ 改內容 အကြောင်းအရာ ပြင်」），「存」「清除」按鈕也一樣 */
  function fixBoxHtml(key, label, input, canClear) {
    const labelMy = fixLabelMy(label);
    const summary = `✎ ${esc(label)}${labelMy ? `<span class="my">${esc(labelMy)}</span>` : ''}`;
    const clearBtn = canClear ? ` <button class="btn" type="button" data-fixclear="${esc(key)}">清除<span class="my">ရှင်းမည်</span></button>` : '';
    return `<details class="stfix"><summary>${summary}</summary>${input} <button class="btn" type="button" data-fixsave="${esc(key)}">存<span class="my">သိမ်းမည်</span></button>${clearBtn}`
      + ` <span class="sub" data-fixmsg></span></details>`;
  }
  const FIX_LABEL_MY = { 改: 'ပြင်', 改內容: 'အကြောင်းအရာ ပြင်', 設定回訪: 'ပြန်သွားရန် သတ်မှတ်', 改緬文: 'မြန်မာစာ ပြင်', '看／改逐字稿': 'စကားပြောမှတ်တမ်း ကြည့်／ပြင်' };
  /** 修改框標籤的緬文；「改（番茄全部一起改）」這種帶作物名的另外拼 */
  function fixLabelMy(label) {
    if (FIX_LABEL_MY[label]) return FIX_LABEL_MY[label];
    const crop = String(label).match(/^改（(.+)全部一起改）$/);
    // 抓BUG第17輪 主管2：作物名只放中文那半（「Tomato／緬文名」的緬文名跟後面的緬文黏成一段，緬文對照就對不上這句）
    return crop ? `ပြင်မည်（${crop[1].split('／')[0]} အားလုံး အတူတူ ပြင်မည်）` : '';
  }
  /** 修改框下面的提示字：中文後面接「／緬文」（譯稿 D、E4、F20） */
  const FIX_MSG_MY = {
    內容不能空白: 'အကြောင်းအရာ အလွတ်ထား၍ မရပါ', 請先選日期: 'ရက်စွဲ အရင်ရွေးပါ', '存檔中…': 'သိမ်းနေသည်…',
    請先選階段: 'အဆင့် အရင်ရွေးပါ', '沒有存成功，請再試一次': 'သိမ်းဆည်းမှု မအောင်မြင်ပါ၊ ထပ်ကြိုးစားပါ', '讀取中…': 'ဖတ်နေသည်…',
    這筆還沒有逐字稿: 'ဤမှတ်တမ်းတွင် စကားပြောမှတ်တမ်း မရှိသေးပါ', '沒有讀到逐字稿，請關掉再打開一次': 'စကားပြောမှတ်တမ်း ဖတ်မရပါ၊ ပိတ်ပြီး ပြန်ဖွင့်ပါ',
  };
  const fixMsg = zh => (FIX_MSG_MY[zh] ? zh + '／' + FIX_MSG_MY[zh] : zh);
  /* 「✎ 改」框框的 key＝「種類:編號」，這裡換成送後台的動作。
     第28任 2026-11-20 老闆「主管要能改緬甸錯字」加了兩種：
       ctext:欄位|客戶編號（名字、鎮、村、老闆、地址）、my:欄位|拜訪編號（緬文版那幾行、transcript＝逐字稿） */
  function fixRequestOf(kind, id, val) {
    const bar = id.indexOf('|'), field = id.slice(0, bar), target = id.slice(bar + 1);
    if (kind === 'text') return { action: 'visitTextFix', visitId: id, text: val };
    if (kind === 'cropDays') return { action: 'cropDaysFix', crop: id, days: val };
    if (kind === 'pickDays') return { action: 'pickDaysFix', crop: id, days: val };
    if (kind === 'ctext') return { action: 'custTextFix', cid: target, field, value: val };
    if (kind === 'my') return { action: 'visitMyFix', visitId: target, field, text: val };
    return { action: 'custFix', cid: id, what: kind, value: val };
  }
  const CTEXT_MAX = { name: 60, village: 60, town: 60, owner: 60, address: 200 }; // 跟後台 PROFILE_MAP 一樣
  /** 客戶資料的字（名字、鎮、村、老闆、地址）旁邊的「✎ 改」 */
  function ctextFixHtml(c, field) {
    const cur = String(c[field] == null ? '' : c[field]);
    const input = `<input type="text" data-fixin maxlength="${CTEXT_MAX[field]}" value="${esc(cur)}" aria-label="改字／စာပြင်ရန်">`;
    return fixBoxHtml('ctext:' + field + '|' + c.id, '改', input);
  }
  /**
   * 種植日期框下面的提醒：填播種那天。客戶履歷和資料管理共用這一句。
   * 「種植第 N 天」和採收日都從播種那天算：11/1 播種、11/25 移栽，填成 11/25 就會少算 24 天（第30任，董事長 2026-12-15）。
   */
  function plantDateHintHtml(hintId) {
    return `<div class="sub" id="${hintId}">填播種那天，不是移栽那天<span class="my myrow">မျိုးစေ့ချတဲ့နေ့ကို ထည့်ပါ၊ ပြောင်းစိုက်တဲ့နေ့ မဟုတ်ပါ</span></div>`;
  }
  /** 客戶履歷種植日期旁邊的「✎ 改」，日期框下面接著提醒 */
  function plantDateFixHtml(customer) {
    const input = `<input type="date" data-fixin value="${esc(customer.plantDate || '')}" aria-label="種植日期／စိုက်သည့်ရက်" aria-describedby="plantDateHint">`;
    // 日期框和提示包成一塊、靠上對齊：電腦寬時「存」和左邊的「種植日期」照舊跟日期框同一排，不會被提示擠下去
    return fixBoxHtml('plantDate:' + customer.id, '改', `<div style="display:inline-block;vertical-align:top">${input}${plantDateHintHtml('plantDateHint')}</div>`);
  }
  /** 拜訪那幾行緬文版（摘要、作物、反應、問題、下一步）下面的「✎ 改緬文」 */
  function myFixHtml(v, field, cur) {
    const max = field === 'summary' ? 3000 : 1000; // 跟後台 MY_FIELDS_ 一樣
    const input = `<textarea data-fixin lang="my" maxlength="${max}" rows="3" aria-label="改緬文／မြန်မာစာ ပြင်">${esc(cur)}</textarea>`;
    return fixBoxHtml('my:' + field + '|' + v.id, '改緬文', input);
  }
  /** 逐字稿很長，總覽不帶：主管點開「✎ 看／改逐字稿」才去後台讀（讀過的記在 state.transcripts） */
  function transcriptFixHtml(v) {
    const known = (state.transcripts || {})[v.id];
    const input = `<textarea data-fixin data-tsload="${esc(v.id)}" lang="my" maxlength="40000" rows="6" aria-label="緬文逐字稿／မြန်မာ စကားပြောမှတ်တမ်း">${esc(known || '')}</textarea>`;
    return fixBoxHtml('my:transcript|' + v.id, '看／改逐字稿', input);
  }
  async function loadTranscript(box) {
    const ta = box.querySelector('[data-tsload]'), msg = box.querySelector('[data-fixmsg]');
    const typedOver = ta && ta.dataset.typedOver; // 重新整理前打到一半的字：留著，只把原文讀回來比
    if (!ta || !box.open || (ta.value && typedOver === undefined) || ta.dataset.loaded) return;
    const save = box.querySelector('[data-fixsave]');
    if (save) save.disabled = true;
    ta.readOnly = true; // 讀完才能打字：先打的話原文放不進來，一存就把整份逐字稿蓋成那幾個字（第30任，抓BUG第30輪）
    if (msg) msg.textContent = fixMsg('讀取中…');
    let r; try { r = await api({ action: 'visitTranscript', visitId: ta.dataset.tsload }); } catch (e) { r = null; }
    const loaded = !!(r && r.ok);
    if (save) save.disabled = !loaded;
    ta.readOnly = !loaded;
    if (!loaded) { if (msg) msg.textContent = (r && r.message) || fixMsg('沒有讀到逐字稿，請關掉再打開一次'); return; }
    if (msg) msg.textContent = r.text ? '' : fixMsg('這筆還沒有逐字稿');
    ta.dataset.loaded = '1';
    const typed = ta.value;
    delete ta.dataset.typedOver; // 讀到了，之後看 defaultValue 就好
    ta.defaultValue = r.text;
    ta.value = typedOver === undefined ? r.text : typed;
    if (typedOver !== undefined && !sameTyped(r.text, typedOver)) tellChanged(ta, r.text);
    (state.transcripts = state.transcripts || {})[r.visitId] = r.text;
  }
  /** 主管頁拿到的全部拜訪：最近 500 筆，加上更早、還在等人看的可疑拜訪。算次數、算「最後一次」的照舊只看最近那一份（state.data.visits） */
  const allVisits = () => (state.data.visits || []).concat(state.data.olderSus || []);
  /** 同一筆拜訪在總覽、完整履歷、審核卡留底（keptCard）可能各有一份，改完都要換 */
  function eachVisit(id, fn) {
    const kept = Object.values((state.review || {}).cards || {});
    allVisits().concat(...Object.values(state.hist || {}), kept).forEach(v => { if (v && v.id === id) fn(v); });
  }
  /* 客戶資料改好後，畫面上的資料跟著換。名字另外存在拜訪、任務、試作各一份（後台 renameCustomerCopies_ 也一起換），
     不換的話「最新拜訪」「任務」要等重新整理才看到新名字（抓BUG第16輪 主管2） */
  function renameLocal(cid, field, value) {
    (state.data.customers || []).forEach(c => { if (c.id === cid) c[field] = value; });
    if (field !== 'name') return;
    nameCount.of = null; // 改完可能變成同名（或不再同名），清單上的編號要重算
    const copies = allVisits().concat(...Object.values(state.hist || {}), state.data.tasks || [], state.data.trials || [], state.data.closings || [], state.data.harvestSoon || [], state.data.harvestPick || []);
    copies.forEach(x => { if (x && x.cid === cid) x.name = value; });
  }
  /** 沒點名字、直接在預設顯示的那一位上存檔：先記住是他，不然存完排序變了，右邊會跳成別位（第30任，抓BUG第29輪） */
  function pinShownCustomer(btn) {
    const shown = btn.closest && btn.closest('#custDetail');
    if (shown && !state.trial && shown.dataset.cid) state.trial = shown.dataset.cid;
  }
  /** 存檔的途中履歷重畫過，原本那一格已經不在畫面上：找回現在的那一格，失敗的原因才看得到 */
  function boxOnScreen(box, attr, key) {
    if (box.isConnected !== false) return box;
    const now = Array.from(document.querySelectorAll('[data-' + attr + ']')).find(b => b.dataset[attr] === key);
    return now ? now.parentNode : box;
  }
  async function saveFix(btn, clear) {
    pinShownCustomer(btn);
    const key = btn.dataset.fixsave || btn.dataset.fixclear || '', i = key.indexOf(':'), kind = key.slice(0, i), id = key.slice(i + 1);
    const box = btn.parentNode || btn, inp = box.querySelector('[data-fixin]'), msg = box.querySelector('[data-fixmsg]');
    const val = clear ? '' : String(inp ? inp.value : '').trim();
    const isText = kind === 'text' || kind === 'ctext' || kind === 'my';
    if (!clear && !val && kind !== 'cropDays' && kind !== 'pickDays') { if (msg) msg.textContent = fixMsg(isText ? '內容不能空白' : '請先選日期'); return; }
    if (kind === 'plantDate' && !askPlantDateMove(id, val)) return;
    box.querySelectorAll('button').forEach(b => { b.disabled = true; }); if (msg) msg.textContent = fixMsg('存檔中…');
    const payload = fixRequestOf(kind, id, val);
    if (isText && inp) payload.was = String(inp.defaultValue); // 打開時看到的原文：別的主管先改過的話，後台會擋下來，不會整段蓋掉（第30任，抓BUG第30輪）
    let r; try { r = await api(payload); } catch (e) { r = null; }
    box.querySelectorAll('button').forEach(b => { b.disabled = false; });
    if (showSaveFailed(r, boxOnScreen(box, 'fixsave', key).querySelector('[data-fixmsg]'))) return;
    if (kind === 'text') eachVisit(id, v => { v.text = r.text; });
    else if (kind === 'my' && r.field === 'transcript') (state.transcripts = state.transcripts || {})[r.visitId] = r.text;
    else if (kind === 'my') { if (r.my) eachVisit(r.visitId, v => { v.my = r.my; }); }
    else if (kind === 'ctext') renameLocal(r.cid, r.field, r.value);
    else if (kind === 'cropDays') state.data.cropDays = r.cropDays || {};
    else if (kind === 'pickDays') state.data.pickDays = r.pickDays || {};
    else (state.data.customers || []).forEach(c => { if (c.id === id) c[kind] = kind === 'nextDue' ? r.nextDue : r.plantDate; });
    // 抓BUG第5輪 主管組1：快採收清單跟著後台重算的換；主管組2：畫面資料改了 dataGen 加一（出發較早的重讀晚到時不採用、改重讀）
    setData(Array.isArray(r.harvestSoon) ? { harvestSoon: r.harvestSoon, harvestPick: r.harvestPick || [] } : {});
    if ($('custDetail')) refreshCustDetail(key);
    // 抓BUG第6輪 主管組2：回訪日、種植日期改了，左邊客戶清單（逾期標籤、要注意的）和上方「今天」紅點也跟著重畫
    // 抓BUG第28輪 主管B2：跟搜尋框重畫清單同一套（bindCustList 接分組收合記錄＋bindGo、biDom 補「今天該回訪」等標籤的緬文）
    const cl = $('custList'); if (cl && kind !== 'text') { cl.innerHTML = renderCustList(); bindCustList(cl); biDom(cl); }
    if (typeof paintNav7 === 'function') paintNav7();
  }
  /* 第26任 2026-11-18 董事長「業務填錯生長週期，主管後台要能改」：客戶履歷每筆拜訪（結案那筆除外）可以改生長階段 */
  const STAGE_LIST = ['播種', '發芽', '長大', '開花', '結果', '採收', '採收後', '剖面圖']; // 跟手機、後台同一份 8 個值
  function stageFixHtml(v) {
    const cur = String(v.stage || '');
    // 緬文照董事長譯稿 D3～D5
    return `<details class="stfix"><summary>✎ 改階段<span class="my">အဆင့်ပြင်</span></summary><select data-stsel="${esc(v.id)}" aria-label="生長階段／ကြီးထွားမှု အဆင့်">${cur ? '' : '<option value="" selected>— 選階段 —／— အဆင့် ရွေးပါ —</option>'}`
      + `${STAGE_LIST.map(s => `<option value="${s}"${s === cur ? ' selected' : ''}>${wordBi(s)}</option>`).join('')}</select> <button class="btn" type="button" data-stsave="${esc(v.id)}`
      + `">存<span class="my">သိမ်းမည်</span></button> <span class="sub" data-stmsg="${esc(v.id)}"></span></details>`;
  }
  async function saveStageFix(btn) {
    pinShownCustomer(btn);
    const id = btn.dataset.stsave, box = btn.parentNode || btn;
    const sel = box.querySelector('[data-stsel]'), msg = box.querySelector('[data-stmsg]');
    const st = sel ? sel.value : '';
    if (!st) { if (msg) msg.textContent = fixMsg('請先選階段'); return; } // 抓BUG 後台組：原本沒選就送，後台回「資料格式錯誤」看不懂（緬文照譯稿 D12）
    btn.disabled = true; if (msg) msg.textContent = fixMsg('存檔中…');
    let r; try { r = await api({ action: 'stageFix', visitId: id, stage: st }); } catch (e) { r = null; }
    btn.disabled = false;
    if (showSaveFailed(r, boxOnScreen(box, 'stsave', id).querySelector('[data-stmsg]'))) return;
    // 畫面上的這筆跟著改（總覽、完整履歷兩份都改），再重畫履歷
    eachVisit(id, v => { v.stage = r.stage; });
    state.dataGen++; // 抓BUG第5輪 主管組2：同 saveFix
    // 抓BUG 後台組：存的途中切到別的分頁 → 原本整頁 render() 會洗掉正在打的匯報、任務文字；履歷還在畫面上才重畫履歷，不在就只改資料（回來時照新值畫）
    if ($('custDetail')) refreshCustDetail(id); // 抓BUG第5輪 主管組3：剛存的那格顯示新值、其他打開的格子保留
  }
  /**
   * 點客戶名字：到客戶頁看他的履歷。窄螢幕時履歷在清單下面，自動捲過去。
   * 寬螢幕履歷在右上角，平常不捲（一位一位往下點時畫面不會一直跳）；點最下面「已結案的農民」那組，或右邊已經捲過頭、整片空白時才捲（第29任 2026-12-14）
   */
  function bindGo(root) {
    root.querySelectorAll('[data-go]:not([data-bound])').forEach(el => (el.dataset.bound = '1', el).addEventListener('click', () => {
      state.trial = el.dataset.go; state.tab = 'trial'; render();
      const d = $('custDetail');
      if (!d || !d.scrollIntoView) return;
      const narrow = window.matchMedia && window.matchMedia('(max-width:820px)').matches;
      const place = d.getBoundingClientRect ? d.getBoundingClientRect() : { top: 0, bottom: Infinity };
      const blank = place.bottom < window.innerHeight / 3;
      const fromEnded = !!el.closest('[data-grp="__ended"]') && place.top < 0;
      if (narrow || blank || fromEnded) d.scrollIntoView({ block: 'start' });
    }));
  }

  /** 客戶履歷：總覽只有最近 500 筆，舊客戶的早期拜訪會不見，點進來時拿完整的（2026-11-11 抓到） */
  async function loadHistory() {
    const c = custSelected();
    if (!c || state.hist[c.id] || state.histReq[c.id] || (state.histErr || {})[c.id]) return; // 已經有、或正在拿，不重複要；第28任：沒讀到的不自動一直重拿（每次重畫都會叫），按「重新整理」才重拿
    const gen = state.cacheGen, req = state.histReq, dgen = state.dataGen; // 0.5.24：記下出發時的世代和標記表；抓BUG第6輪 主管組1：也記畫面資料版本
    req[c.id] = true;
    let r;
    try { r = await api({ action: 'history', cid: c.id }); } catch (e) { r = null; } finally { delete req[c.id]; }
    if (gen !== state.cacheGen) return;
    if (!r || !r.ok) { // 第28任 抓BUG第9輪 主管組2：原本讀失敗什麼都不說，畫面寫「還沒有拜訪紀錄」
      (state.histErr = state.histErr || {})[c.id] = (r && r.message) || '網路不穩／အင်တာနက် မတည်ငြိမ်';
      const now0 = state.tab === 'trial' && custSelected();
      if (now0 && now0.id === c.id) { if ($('custDetail')) refreshCustDetail(); else render(); }
      return;
    }
    if (dgen !== state.dataGen) { loadHistory(); return; } // 出發後主管改過打字、階段等（可能是改之前的資料）→ 不採用，重拿一次
    state.hist[c.id] = r.visits;
    const now = state.tab === 'trial' && custSelected();
    if (now && now.id === c.id) { if ($('custDetail')) refreshCustDetail(); else render(); } // 0.4.75 低3：只重畫履歷，不重建搜尋框
  }

  /* ───── 聲音：原始錄音（緬甸語）＋用手機內建語音念中文摘要 ───── */
  function soundBtns(v) {
    const a = v.audio ? `<button class="btn" type="button" data-play="${esc(v.audio)}">▶ 聽原始錄音（緬甸語）</button>` : '';
    const s = v.summary ? `<button class="btn" type="button" data-speak="${esc(v.id)}">🔊 念中文摘要</button>` : '';
    // 0.5.26 董事長「錄音轉 Word 給主管看報告用」→「改成 PDF，中文跟緬甸語版本」：兩顆按鈕，各下載一種語言
    // 0526 抓BUG C1（第23任）：正在做時（state.areq）兩顆都停用，進度訊息放在按鈕旁的小字（不改按鈕文字），重畫後照樣在
    const q = (typeof state !== 'undefined' && state.areq && state.areq[v.id]) || {}, dis = q.busy ? ' disabled' : '';
    const w = v.audio ? `<button class="btn" type="button" data-areport="${esc(v.id)}" data-lang="zh"${dis}>⬇ 錄音報告 PDF（中文）</button> <button class="btn" type="button" data-areport="${esc(v.id)}`
      + `" data-lang="my"${dis}>⬇ 錄音報告 PDF（緬文）</button> <span class="sub" data-areqmsg="${esc(v.id)}">${esc(q.msg || '')}</span>` : '';
    return a || s ? `<div class="sounds">${a} ${s} ${w}</div>` : '';
  }

  let player = null, playingId = '', playingBtn = null, playTurn = 0;
  const READING_AUDIO = '讀取錄音中…／အသံဖိုင် ဖတ်နေသည်…';
  const PLAY_LABEL = '▶ 聽原始錄音（緬甸語）';
  const playHtml = () => esc(PLAY_LABEL) + `<span class="my">${BI[PLAY_LABEL]}</span>`; // 0.4.75（1號主管清單低9）：還原時連緬文小字一起還原
  /** 0.4.88 中7／中8：停掉正在播的錄音，按鈕恢復（朗讀前、登出時用） */
  function stopAudio() {
    try { if (player) player.pause(); } catch (e) { /* 已經停了 */ }
    if (playingBtn && playingBtn.isConnected !== false) playingBtn.innerHTML = playHtml();
    player = null; playingId = ''; playingBtn = null;
  }
  /** 0.4.88 中8：整頁或履歷重畫後，正在播的那段如果畫面上還有按鈕，就接到新按鈕（照播、按鈕寫「停止」）；畫面上找不到了就停掉，不讓它在背景一直播 */
  function syncPlayer(root) {
    if (!player && !playingBtn) return;
    const nb = playingId && root && root.querySelector ? root.querySelector(`[data-play="${CSS && CSS.escape ? CSS.escape(playingId) : playingId}"]`) : null;
    if (nb) { playingBtn = nb; nb.textContent = player ? '⏸ 停止／ရပ်မည်' : READING_AUDIO; return; }
    if (playingBtn && playingBtn.isConnected) return; // 按鈕還在（重畫的不是它那一塊）
    try { if (player) player.pause(); } catch (e) { /* 已經停了 */ }
    player = null; playingId = ''; playingBtn = null;
  }
  async function playAudio(btn) {
    const id = btn.dataset.play;
    if (player && playingId === id) { player.pause(); player = null; playingId = ''; playingBtn = null; btn.innerHTML = playHtml(); return; }
    if (playingId === id && !player) return; // 還在讀，再按一次不要讀第二份：兩份會同時播，第一份停不掉（第30任，抓BUG第29輪）
    try { if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel(); } catch (e) { /* 不支援朗讀 */ } // 0.4.88 中7：播錄音先停朗讀，不要兩個同時出聲
    // 換聽另一段：上一段停掉，按鈕也要恢復（原本會一直停在「停止」；2026-11-11 抓到）
    if (player) player.pause();
    if (playingBtn && playingBtn !== btn) playingBtn.innerHTML = playHtml();
    // 讀取中就先記是哪一段：履歷剛好重畫時，syncPlayer 才接得到新按鈕，讀完照樣播（第30任，抓BUG第30輪）
    player = null; playingId = id; playingBtn = btn;
    const turn = ++playTurn, stillMine = () => playTurn === turn && playingId === id;
    const giveUp = html => { playingBtn.innerHTML = html; player = null; playingId = ''; playingBtn = null; };
    btn.textContent = READING_AUDIO;
    if (!state.audios[id]) {
      let r;
      try { r = await api({ action: 'audio', fileId: id }); } catch (e) { r = { ok: false, message: e && e.timeout ? '讀錄音超過時間沒回應，請再按一次／အသံဖိုင် ဖတ်ချိန် ကျော်လွန်၍ အဖြေ မရပါ၊ ထပ်နှိပ်ပါ' : '連不上伺服器，錄音沒讀到，請再按一次／ဆာဗာနှင့် ချိတ်မရ၍ အသံဖိုင် မဖတ်နိုင်ပါ၊ ထပ်နှိပ်ပါ' }; } // 0.4.88 低1：斷線跟不能播分開
      if (!stillMine()) return; // 讀取期間又按了別段
      if (!r.ok) { giveUp(esc(r.message || '錄音讀取失敗／အသံဖိုင် ဖတ်မရပါ')); return; }
      state.audios[id] = `data:${r.mime};base64,${r.data}`;
    }
    if (!stillMine()) return; // 讀取期間又按了別段
    try {
      player = new Audio(state.audios[id]);
      const me = player;
      player.onended = () => { if (playingBtn) playingBtn.innerHTML = playHtml(); if (player === me) { player = null; playingId = ''; playingBtn = null; } };
      await player.play();
      if (player === me && playingBtn) playingBtn.textContent = '⏸ 停止／ရပ်မည်';
    } catch (e) {
      // 0.4.88 低1：被下一段（或停止、朗讀）打斷的不是「不能播」
      if (!stillMine()) return;
      if (e && e.name === 'AbortError') { giveUp(playHtml()); return; } // 狀態一起清，下一次按才是「播放」不是「停止」
      giveUp(e && e.name === 'NotAllowedError' ? '瀏覽器擋住播放，請再按一次／Browser မှ ဖွင့်ခွင့် တားထားသည်၊ ထပ်နှိပ်ပါ' : '這支手機無法播放這段錄音／ဤဖုန်းသည် ဤအသံဖိုင်ကို မဖွင့်နိုင်ပါ');
    }
  }

  function speak(btn) {
    // 先找客戶履歷（完整），再找總覽（最近 500 筆）：較舊的拜訪只在履歷裡（第七輪 D-4）
    const inHist = Object.keys(state.hist || {}).map(k => (state.hist[k] || []).find(x => x.id === btn.dataset.speak)).find(Boolean);
    const v = inHist || allVisits().find(x => x.id === btn.dataset.speak) || (state.data.closings || []).map(x => x.visit).find(x => x && x.id === btn.dataset.speak);
    if (!v) { btn.textContent = '找不到這筆摘要，請按「重新整理」／ဤအနှစ်ချုပ်ကို ရှာမတွေ့ပါ၊ 「ပြန်လည်ဖော်ပြ」 ကိုနှိပ်ပါ။'; return; }
    if (!('speechSynthesis' in window)) { btn.textContent = '這個瀏覽器不支援朗讀／ဤ Browser သည် အသံထွက် ဖတ်ပြခြင်း မပံ့ပိုးပါ'; return; }
    stopAudio(); // 0.4.88 中7：朗讀先停錄音
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(relabelStr(`${v.name}。${v.summary}。問題：${v.issue || '無'}。下一步：${v.next || '無'}。`)); // 抓BUG第9輪 主管組3（第28任）：朗讀不在畫面上，換字要自己做（同確認視窗）
    u.lang = 'zh-TW'; u.rate = 0.95;
    speechSynthesis.speak(u);
  }

  // 結案那筆資料記成一般拜訪（統計照舊），畫面上標「結案」（董事長 2026-11-12）
  // 主管BUG(2號)#9：被退回的結案標「結案（已退回）」灰底，不是綠色結案
  // 結案清單中3（0.4.74）：待主管確認的結案標黃色「結案（待確認）」，跟已確認的綠色分開
  const catPill = v => v.closing && v.closeRejected ? '<span class="pill">結案（已退回）<span class="my">စာရင်းပိတ်（ပယ်ချပြီး）</span></span> ' : v.closing && v.closePending ? '<span class="pill p-yel">結案（待確認）<span class="my">စာရင်းပိတ်（စစ်ဆေးဆဲ）</span></span> ' : `<span class="pill p-grn">${esc(v.closing ? '結案' : (v.cat || '試作'))}</span> `;
  /** 沒有摘要時要說清楚原因：處理中、處理失敗、沒送翻譯（原本處理失敗也寫「沒有需要翻譯的內容」；2026-11-11 抓到） */
  function noSummaryText(v) {
    // 後台BUG(2號)中5：待處理但有錯誤訊息＝翻譯延遲（額度不足、Gemini 暫時無法使用、上次失敗等重試），不要再寫「約 10 分鐘內完成」
    // 額度不足（後台寫的「翻譯額度不足…」，或舊資料的 429／402／503）→「翻譯額度不足，稍後自動補」（第8任定的字樣）
    // 第24任 必改清單 ②③：後台說額度用完（402，要有人儲值，不會自己好）→ 寫清楚要儲值；斷路器暫停中 → 寫幾點後自動再試
    const gm = (typeof state !== 'undefined' && state.data && state.data.gemini) || {};
    const CREDIT_TXT = '⚠ 翻譯額度已用完，需要儲值／ဘာသာပြန်ရန် ငွေပမာဏ ကုန်သွားပြီ၊ ငွေဖြည့်ရန် လိုသည်';
    if (v.status === '待處理' && gm.creditOut) return CREDIT_TXT;
    if (v.status === '待處理' && v.error && /\b402\b|預付額度用完/.test(v.error)) return CREDIT_TXT;
    if (v.status === '待處理' && Number(gm.pausedUntil) > Date.now()) {
      let t = ''; try { t = new Date(Number(gm.pausedUntil)).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Yangon' }); } catch (e) { t = ''; }
      return '⏳ 翻譯服務忙碌，' + t + '（緬甸時間）後自動再試／ဘာသာပြန်ဝန်ဆောင်မှု အလုပ်များနေသည်၊ ' + t + ' (မြန်မာစံတော်ချိန်) နောက်ပိုင်း အလိုအလျောက် ထပ်ကြိုးစားမည်';
    }
    if (v.status === '待處理' && v.error && /翻譯服務忙碌|\b503\b/.test(v.error)) return '⏳ 翻譯服務忙碌（Google 那邊），稍後自動補／Google ဘာသာပြန် ဝန်ဆောင်မှု အသုံးများနေပါသည်၊ နောက်မှ အလိုအလျောက် ဖြည့်ပေးပါမည်။'; // 第26任 老闆核准：503 是 Google 太忙，不說成額度不足（舊資料的 503 原文也一樣）
    if (v.status === '待處理' && v.error && /暫時連不上/.test(v.error)) return '⏳ 翻譯服務暫時連不上，稍後自動補／ဘာသာပြန် ဝန်ဆောင်မှု ခေတ္တ ချိတ်ဆက်မရပါ၊ နောက်မှ အလိုအလျောက် ဖြည့်ပေးမည်'; // 不是額度的問題，不要讓人以為要儲值
    if (v.status === '待處理' && v.error && /額度不足|\b(429|402|503)\b/.test(v.error)) return '⏳ 翻譯額度不足，稍後自動補／ဘာသာပြန် ခွဲတမ်း မလောက်ပါ၊ နောက်မှ အလိုအလျောက် ဖြည့်ပေးမည်';
    if (v.status === '待處理') return v.error ? '⏳ 翻譯延遲（上次失敗，稍後自動重試）／ဘာသာပြန် နောက်ကျနေ（ယခင် မအောင်မြင်၊ နောက်မှ အလိုအလျောက် ထပ်စမ်းမည်）' : '翻譯處理中，約 10 分鐘內完成／ဘာသာပြန်နေဆဲ၊ ၁၀ မိနစ်ခန့်အတွင်း ပြီးမည်'; // 第24任 必改第二批③：原文不直接秀，收進「詳細」（errDetail）
    if (v.status === '翻譯異常' && /安全規則擋下/.test(v.error || '')) return '⚠ 這筆被翻譯服務的安全規則擋下，重新處理也不會過；請直接看業務打的字、照片，聽錄音'
      + '／ဤမှတ်တမ်းကို ဘာသာပြန် ဝန်ဆောင်မှု၏ လုံခြုံရေး စည်းမျဉ်းက ပိတ်ထား၍ ပြန်လုပ်ဆောင်လည်း အောင်မြင်မည် မဟုတ်ပါ၊ ဝန်ထမ်း ရိုက်ထားသော စာနှင့် ဓာတ်ပုံကို တိုက်ရိုက် ကြည့်ပြီး အသံကို နားထောင်ပါ';
    if (v.status === '處理異常' || v.status === '翻譯異常') return byRole('⚠ 處理失敗' + '（原因排除後，到試算表選單「農業CRM → 重新處理「處理異常」的拜訪」，或把狀態改回「待處理」、重試次數改 0）' + '／လုပ်ဆောင်မှု မအောင်မြင်（အကြောင်းရင်း ရှင်းပြီးနောက် Sheet မီနူး 「စိုက်ပျိုးရေးCRM → ပြန်လုပ်ရန်」 နှိပ်ပါ သို့မဟုတ် အခြေအနေကို 「စောင့်ဆိုင်းဆဲ」 နှင့် ကြိုးစားမှု 0 ပြောင်းပါ）',
      '⚠ 處理失敗，請總經理重新處理。內容請先直接看業務打的字、照片，聽錄音／⚠ လုပ်ဆောင်မှု မအောင်မြင်ပါ၊ ပြန်လုပ်ဆောင်ပေးရန် အထွေထွေမန်နေဂျာကို ပြောပါ။ အကြောင်းအရာကို ဝန်ထမ်း ရိုက်ထားသော စာနှင့် ဓာတ်ပုံများတွင် အရင် တိုက်ရိုက် ကြည့်ပါ၊ အသံဖိုင်ကို နားထောင်ပါ');
    const hasStuff = v.audio || (v.photos && v.photos.length) || v.text;
    return hasStuff ? '（沒有翻譯：翻譯功能關閉中，或這筆沒有送翻譯）／（ဘာသာပြန် မရှိပါ - ဘာသာပြန် ပိတ်ထားခြင်း သို့မဟုတ် ဘာသာပြန်ရန် မပို့ထားခြင်း ဖြစ်နိုင်）' : '（沒有需要翻譯的內容）／（ဘာသာပြန်ရန် လိုအပ်သော အကြောင်းအရာ မရှိပါ）';
  }
  /** 第24任 必改第二批③：沒有摘要時的錯誤原文（可能是英文技術訊息）收進可展開的「詳細」，平常只看到上面的白話說明 */
  function errDetail(v) { return !v.summary && v.error ? `<details class="errdet"><summary>詳細<span class="my">အသေးစိတ်</span></summary><span class="sub pre">${biHtml(String(v.error).slice(0, 600), errorMy(v.error))}</span></details>` : ''; }
  function visitItem(v) {
    const flag = v.check && v.check !== '現場拍攝' ? ` <span class="pill p-yel">${biHtml(v.check, checkMy(v.check))}</span>` : '';
    const st = v.summary ? '' : ` <span class="pill ${v.status === '待處理' ? 'p-yel' : 'p-red'}">${esc(v.status)}</span>`;
    const pending = noSummaryText(v);
    return `<li>${catPill(v)}<b><a href="javascript:void 0" data-go="${esc(v.cid)}">${esc(v.name)}</a></b>｜${staffTag(v.staff)}｜${esc(v.time)}${flag}${st}<br>
      ${v.summary ? esc(v.summary) + `<br><span class="sub">問題／ပြဿနာ：${esc(v.issue || '—')}　下一步／နောက်တစ်ဆင့်：${esc(v.next || '—')}</span>` : `<span class="sub">${esc(pending)}</span>${errDetail(v)}`}
      ${v.closing ? `<br><span class="sub">${biHtml(v.closing, closingMy(v.closing))}</span>` : ''}${v.prices ? `<br><span class="sub pre">價格／ဈေးနှုန်း：${biHtml(v.prices, pricesMy(v.prices, cropMyOr))}</span>` : ''}
      ${v.plantFail ? '<br>' + plantFailTag(v) : ''}
      ${v.noMeet ? `<br><span class="pill p-yel">沒拜訪<span class="my">မသွားဖြစ်ပါ</span></span> <span class="sub">${biHtml(v.noMeet, noMeetMy(v.noMeet))}</span>` : ''}
      ${v.nav ? `<br><a href="${esc(v.nav)}" target="_blank" rel="noopener">導航 ↗</a>` : ''}${soundBtns(v)}</li>`;
  }

  /* ───── 總覽：每位業務一張卡片（任務、逾期、月計劃、試作、最近拜訪）（2026-11-12 規劃 A） ───── */
  const daysBetween = (a, b) => Math.round((s2d(b) - s2d(a)) / DAY);
  const pct = x => Math.max(0, Math.min(100, Number(x) || 0));
  /** 目標算哪一段時間：（本週）（本月）。工作進度選了以前的月份，「本月」是那個月，直接寫幾月；名稱自己就寫了「每月…」的不重複寫 */
  function goalPeriod(goal, monthNo) {
    if (!goal.period) return { zh: '', my: '' };
    if (monthNo && goal.period === '本月') return { zh: `（${monthNo} 月）`, my: `（${monthNo} လပိုင်း）` };
    if (/[每本][週月]/.test(goal.label)) return { zh: '', my: '' };
    return { zh: `（${goal.period}）`, my: `（${wordMy(goal.period)}）` };
  }
  /** 目標名稱：後台組出來的緬文規則在 words.js 的 goalMy（跟手機同一支）。「計劃」分頁的說明可以自己打成「中文／緬文」：拆開，期間才能接在各自那一半後面 */
  function goalNames(goal) {
    const halves = goal.label.split('／'), at = halves.findIndex(hasMy); // 中文裡自己也有「／」：從第一段緬文切開，不是從第一個「／」
    if (at < 1) return { zh: goalZh(goal), my: goalMy(goal) };
    return { zh: halves.slice(0, at).join('／'), my: halves.slice(at).join('／') };
  }
  /** 目標的類別選錯、算不出來：直接講，不寫 0（寫 0 會以為業務沒做事）；怎麼改寫在「目標怎麼算」 */
  const WRONG_CAT = '<span class="pill p-yel">類別選錯，算不出來<span class="my">အမျိုးအစား ရွေးမှား၊ တွက်မရ</span></span>';
  function goalHtml(goal, monthNo) {
    const when = goalPeriod(goal, monthNo), name = goalNames(goal);
    return esc(name.zh + when.zh) + (name.my || when.zh ? `<span class="my">${esc(name.my + when.my)}</span>` : '');
  }
  /* 太久沒去（第29任 2026-12-14 董事長）：農民超過 7 天、種子商和盤商超過 30 天沒打卡亮紅字；原本是試作第 14、28、56 天量測提醒。
     天數在試算表設定分頁改，後台放在 bossCfg.quietDays 送來；這裡的 7、30 只在舊後台沒送時用（第30任）。
     規則跟手機 app.js、後台 visitNeeds_ 同一張表（規格「該去沒去只有一套規則」，test-該去沒去一套規則_第30任 三邊都比） */
  const QUIET_DAYS = { farmer: 7, shop: 30 }, QUIET_SOON = 3; // QUIET_SOON：變紅之前幾天算「快該回訪」
  const quietLimits = () => (state.data && state.data.bossCfg && state.data.bossCfg.quietDays) || QUIET_DAYS;
  const quietLimit = c => quietLimits()[isShop(c) ? 'shop' : 'farmer'];
  const isShop = c => c.type === '盤商' || c.type === '種子商';
  const isDate = x => /^\d{4}-\d\d-\d\d/.test(String(x || ''));
  /** 從哪一天開始數：上次打卡日；上次打卡之後才播種的，從播種日（播種前不催）；都沒有就用對照／推廣的開始日 */
  function quietFrom(c) {
    const days = [lastDayOf(c), isShop(c) ? '' : c.plantDate].filter(isDate).map(x => String(x).slice(0, 10)).sort();
    return days.pop() || String((activeTrialOf(c.id) || {}).start || '');
  }
  /** 這位農民的結案在等主管確認（不用催）。notWaiting＝後台說這筆不算在等（那筆拜訪被刪了、後面又有更新的結案），手機和自動任務也照同一個判斷 */
  const closeHeldOf = cid => (state.data.closings || []).some(x => x.cid === cid && !x.notWaiting);
  /**
   * 幾天沒去了（從 quietFrom 數）；不用催的回 null：已結束、暫停、農民結案在等主管確認；主管約好以後日子的，那天以前也不催。
   * 店家簽約在等確認的照樣要跑
   */
  function quietAge(c) {
    const today = state.data.today, from = quietFrom(c);
    if (!isActive(c) || c.status === '已結案' || waitingClose(c)) return null;
    if (isDate(c.nextDue) && c.nextDue >= today) return null;
    return isDate(from) ? daysBetween(from, today) : null;
  }
  /** 太久沒去的紅字；不用提醒回空字串 */
  function quietText(c) {
    const age = quietAge(c);
    if (age === null || age <= quietLimit(c)) return '';
    const days = daysBetween(lastDayOf(c) || quietFrom(c), state.data.today);
    return `${days} 天沒拜訪／${days} ရက် မသွားဖြစ်ပါ`;
  }
  /** 快該回訪：還沒變紅，但再過幾天就會（農民第 5～7 天、店第 28～30 天，跟手機的黃色一樣）。約的日子已經過了的寫逾期，不寫這個 */
  function quietSoon(c) {
    const age = quietAge(c), limit = quietLimit(c);
    return age !== null && dueState(c) !== 'late' && age <= limit && age > Math.max(limit - QUIET_SOON, 0);
  }
  /** 只因為太久沒去要列的：逾期、今天該回訪的列在那兩邊，同一位不算兩次。超過上限越多倍的排越前面 */
  const quietList = customers => customers.filter(c => ['late', 'due'].indexOf(dueState(c)) < 0 && quietText(c))
    .sort((a, b) => quietAge(b) / quietLimit(b) - quietAge(a) / quietLimit(a));
  const custOf = cid => state.data.customers.find(c => c.id === cid) || {};
  /** 本週（含今天往前 7 天）和上週（再往前 7 天）的拜訪次數；總覽只帶最近 500 筆，上週可能不全時標出來（優化 5） */
  function weekCompare(name) {
    const d = state.data, w1 = addDays(d.today, -6), w2 = addDays(d.today, -13);
    const days = d.visits.filter(v => v.staff === name).map(v => v.time.slice(0, 10));
    const oldest = d.visits.map(v => v.time.slice(0, 10)).sort()[0];
    return { now: days.filter(x => x >= w1).length, prev: days.filter(x => x >= w2 && x < w1).length, partial: d.visits.length >= (d.visitMax || 500) && oldest >= w2 }; // 第25任 審查第二批：上限由後台送（visitMax） // 0.4.88 低4：最舊那筆剛好是上週第一天，那天可能被 500 筆截掉一半，也算可能不全
  }
  /** 這位業務最後一次拜訪的時間：總覽只有最近 500 筆，裡面沒有他就用後台另外帶的 */
  const lastVisitOf = s => state.data.visits.filter(v => v.staff === s.name).map(v => v.time).sort().pop() || s.lastVisit || '';
  function staffCards() {
    const d = state.data, staff = (d.staffList || []).filter(s => state.showTest || !isTestStaff(s.name)); // 第25任④：測試帳號預設不列（同全員對照表）
    if (!staff.length) return '';
    const max = d.maxTasks || 10, idleWarn = cfg7().idleDays; // 第25任②：跟設定「沒拜訪提醒天數」（原本寫死 3）
    const p = state.prog[monthsBack(1)[0]];
    const card = s => {
      const open = (d.tasks || []).filter(t => t.status === '待辦' && t.account === s.account).length;
      const late = active().filter(c => c.staff === s.name && dueState(c) === 'late').length;
      const ts = (d.trials || []).filter(t => t.staff === s.name), n = st => ts.filter(t => t.status === st).length;
      const quiet = quietList(active().filter(c => c.staff === s.name)).length;
      const wk = weekCompare(s.name);
      // 比上週少超過兩成、而且至少少 2 次才標紅（剛好少兩成不標）；上週太少（<3）不比。只少一次很平常：3 次變 2 次就亮紅字，看久了大家就不看了（第30任）
      const drop = !wk.partial && wk.prev >= 3 && wk.prev - wk.now >= 2 && wk.now < wk.prev * 0.8;
      const last = lastVisitOf(s);
      const idle = last ? daysBetween(last, d.today) : null;
      const ps = p && p.ok ? ((p.staff || []).find(x => x.name === s.name) || { plan: [] }).plan || [] : null;
      const plan = !p ? '<span class="sub">月計劃讀取中…<span class="my">လစဉ် စီမံချက် ဖတ်နေသည်…</span></span>' : !p.ok ? '<span class="sub">月計劃讀取失敗<span class="my">လစဉ် စီမံချက် ဖတ်မရပါ</span></span>'
        : ps.length ? ps.slice(0, 3).map(goal => goal.wrongCat ? `<span>${goalHtml(goal)}　${WRONG_CAT}</span>` : `<span>${goalHtml(goal)}　${goal.done}／${goal.target}${goal.done >= goal.target ? ' <span class="pill p-grn">達成</span>' : ''}${planParts(goal)}`
          + `<span class="bar"><i style="width:${pct(goal.pct)}%"></i></span></span>`).join('')
          + (ps.length > 3 ? `<span class="sub">還有 ${ps.length - 3} 項，看下面「每位業務的目標明細」<span class="my">နောက်ထပ် ${ps.length - 3} ခု ရှိသေးသည်၊ အောက်ပါ 「ဝန်ထမ်းတစ်ဦးချင်း ပစ်မှတ် အသေးစိတ်」 ကြည့်ပါ</span></span>` : '') // 第25任③：卡片已在工作進度頁
        : '<span class="sub">本月沒有訂目標<span class="my">ဤလ ပစ်မှတ် မသတ်မှတ်ရသေး</span></span>';
      return `<button type="button" class="card scard" data-staff="${esc(s.name)}">
        <span class="top"><b>${staffTag(s.name)}</b><span class="sub">${esc(s.account)}</span></span>
        <span class="row">任務 <b>${open}／${max}</b>${late ? ` <span class="pill p-red">逾期回訪 ${late}<span class="my">ရက်ကျော် ပြန်သွားရန် ${late}</span></span>` : ''}`
          + `${quiet ? ` <span class="pill p-red">久未回訪 ${quiet}<span class="my">မသွားဖြစ်သည်မှာ ကြာပြီ ${quiet}</span></span>` : ''}`
          + `${idle == null ? ' <span class="pill p-yel">近期沒有拜訪<span class="my">မကြာသေးမီ သွားရောက်မှု မရှိပါ</span></span>' : idle >= idleWarn ?` <span class="pill p-yel">${idle}`
            + ` 天沒拜訪<span class="my">${idle} ရက် မသွားဖြစ်</span></span>` : ''}`
          + `</span>
        ${plan}
        <span class="row">近 7 天拜訪 <b>${wk.now}</b> 次（前 7 天 ${wk.prev}${wk.partial ? '，資料可能不全' : ''}）<span class="my">၇ ရက်အတွင်း သွားရောက်မှု ${wk.now} ကြိမ်（ယခင် ၇ ရက် ${wk.prev}`
          + `${wk.partial ? '，ဒေတာ မပြည့်စုံနိုင်ပါ' : ''}）</span>${drop ? ` <span class="pill p-red">比前 7 天少 ${wk.prev - wk.now} 次<span class="my">ယခင် ၇ ရက်ထက် ${wk.prev - wk.now}`
            + ` ကြိမ် နည်းသည်</span></span>` : ''}`
          + `</span>
        <span class="row">試作 `
          + `<span class="pill p-yel">進行中 ${n('進行中')}<span class="my">လုပ်ဆောင်ဆဲ ${n('進行中')}</span></span><span class="pill p-grn">成功 ${n('成功')}<span class="my">အောင်မြင် ${n('成功')}`
          + `</span></span><span class="pill p-red">失敗 ${n('失敗')}<span class="my">မအောင်မြင် ${n('失敗')}</span></span>${n('結束') ? `<span class="pill">結束 ${n('結束')}`
            + `<span class="my">ပြီးဆုံး ${n('結束')}</span></span>` : ''}`
          + `</span>
        <span class="sub">最近拜訪／မကြာသေးမီ သွားရောက်မှု：${last ? esc(last.slice(5, 16)) : '—'}</span></button>`;
    };
    return `<h3>每位業務 <span class="sub">（點卡片看這位業務要注意的客戶）<span class="my">（ကတ်ကို နှိပ်ပြီး ဤဝန်ထမ်း သတိပြုရမည့် ဖောက်သည်များ ကြည့်ပါ）</span></span></h3><div class="staffcards">${staff.map(card).join('')}</div>`;
  }

  /* ───── 第24任 第七批（老闆核准「設計版」＋「升級版」）：主管頁改成「今天」待辦頁、連續審核、精簡拜訪卡片、手機 4 個導覽 ───── */
  // 導覽分組：手機底部「今天｜拜訪｜客戶｜更多」；電腦頂部 7 個（今天、拜訪、客戶、任務、試作報告、主管匯報、更多）
  const NAV = { today: ['today', 'overdue', 'review'], visits: ['latest', 'table', 'cal'], customers: ['trial', 'map'], more: ['moremenu', 'tasks', 'reports', 'briefs', 'progress', 'accounts', 'errors', 'myfix', 'admin', 'aidiag'] };
  const navGroup = t => Object.keys(NAV).find(g => NAV[g].indexOf(t) >= 0) || 'today';
  const SEGS = { visits: [['latest', '卡片<span class="my">ကတ်ပုံစံ</span>'], ['table', '表格<span class="my">ဇယားပုံစံ</span>'], ['cal', '日曆']], customers: [['trial', '清單<span class="my">စာရင်းပုံစံ</span>'], ['map', '地圖<span class="my">မြေပုံ</span>']] };
  const MORE_ITEMS = [['tasks', '任務'], ['reports', '試作報告'], ['briefs', '主管匯報'], ['progress', '工作進度<span class="my">လုပ်ငန်း တိုးတက်မှု</span>'], ['accounts', '業務帳號'], ['errors', '錯誤紀錄<span class="my">အမှား မှတ်တမ်း</span>'], ['myfix', '緬文對照<span class="my">မြန်မာစာ တိုက်ဆိုင်ချက်</span>'], ['admin', '資料管理<span class="my">ဒေတာ စီမံခန့်ခွဲမှု</span>']]; // 第28任：資料管理只有總經理（renderMoreMenu 會濾掉） // 第28任：主管改畫面緬文
  /** 主管頁設定（後台設定分頁：主管頁還早時間、沒拜訪提醒天數、測試帳號）；舊後台沒送就用預設 */
  function cfg7() {
    const c = (state.data && state.data.bossCfg) || {};
    const idle = Math.round(Number(c.idleDays));
    return { earlyUntil: /^\d\d:\d\d$/.test(String(c.earlyUntil || '')) ? c.earlyUntil : '10:00', idleDays: idle >= 1 && idle <= 60 ? idle : 3,
      testAccounts: (Array.isArray(c.testAccounts) ? c.testAccounts : []).map(x => String(x).toLowerCase()) };
  }
  /** E：測試帳號（設定分頁「測試帳號」）的業務名字。主管頁預設隱藏他們的拜訪、客戶、結案（右上「顯示測試資料」打開才看） */
  // 第25任 審查第三批：isTestStaff 在 500 筆拜訪的迴圈裡一筆呼叫一次，原本每次都重切設定、重掃名單 → 同一份資料（state.data 同一個、dataGen 沒變）只算一次
  let tnCache = { d: null, gen: -1, m: {} };
  function testNames() {
    if (tnCache.d === state.data && tnCache.gen === state.dataGen) return tnCache.m;
    const m = testNamesCalc(); tnCache = { d: state.data, gen: state.dataGen, m }; return m;
  }
  function testNamesCalc() {
    const t = cfg7().testAccounts; if (!t.length) return {};
    const tn = state.data.bossCfg && state.data.bossCfg.testNames; // 第25任 審查⑧：後台直接給的姓名（含已停用帳號，跟日報同一批）；舊後台沒送才自己從名單換
    if (Array.isArray(tn)) { const m = {}; tn.forEach(n => { m[String(n)] = true; }); return m; }
    const m = {}; (state.data.staffList || []).concat(state.data.bossList || []).forEach(s => { if (t.indexOf(String(s.account).toLowerCase()) >= 0) m[s.name] = true; });
    return m;
  }
  const isTestStaff = name => !!testNames()[name];
  const hideTest = list => (state.showTest ? list : (list || []).filter(x => !isTestStaff(x.staff)));
  /** 按「派任務追問」時先幫主管帶好的句子：哪一筆拜訪、有哪些警示，後面接緬文 */
  function askPreset(x) {
    const flags = flagsOf(x), when = x.time.slice(5, 16), warnMy = flags.map(f => f.my).filter(Boolean).join('、');
    const askZh = `請說明 ${when} 這筆拜訪：${flags.map(f => f.txt.replace(/^\S+ /, '')).join('、')}`;
    // 任務內容最多存 200 字，留至少 60 字給主管自己補一句：中文加緬文太長，就改用沒有警示的短句；還是太長就只留中文
    const askMy = [warnMy ? `${when} သွားရောက်မှုကို ရှင်းပြပါ: ${warnMy}` : '', `${when} သွားရောက်မှုကို ရှင်းပြပါ။`].find(my => my && (askZh + '／' + my).length <= 140);
    return askZh + (askMy ? '／' + askMy : '');
  }
  /** D：一筆拜訪的警示標籤（防作弊資訊一個都不少，只是整理成標籤；照片明細在「展開」裡） */
  function flagsOf(v) {
    // 「第1張（換掉的）：…」講的是被業務換掉的那張，另外寫一個標籤；算到現在這張頭上，業務會被冤枉
    const parts = String(v.check || '').split('｜'), out = [];
    const goneNos = [...new Set(parts.map(part => (/^\s*第(\d+)張（換掉的/.exec(part) || [])[1]).filter(Boolean))]; // 同一張換掉兩次的只寫一次
    const ck = parts.filter(part => !/^\s*第\d+張（換掉的/.test(part)).join('｜');
    const [goneZh, goneMy] = swapSay('flag', { no: goneNos.join('、') });
    if (goneNos.length) out.push({ k: 'gone', txt: '📷 ' + goneZh, my: goneMy });
    const old = (ck.match(/非當下拍攝|非現場即時拍攝/g) || []).length;
    const m = ck.match(/位置不符（(\d+(?:\.\d+)?) 公尺）/);
    if (m) { const n = Number(m[1]); out.push({ k: 'loc', txt: '📍 位置不符 ' + (n >= 1000 ? (n / 1000).toFixed(1) + ' 公里' : n + ' 公尺'),
      my: n >= 1000 ? `တည်နေရာ ${(n / 1000).toFixed(1)} ကီလိုမီတာ ကွာ` : `တည်နေရာ ${n} မီတာ ကွာ` }); }
    if (/無定位/.test(ck)) out.push({ k: 'nogps', txt: '📍 無定位', my: 'တည်နေရာ မရှိ' });
    // 抓BUG第9輪 主管組1（第28任）：寫出是第幾張（檢查原文「第7張（相簿）：非當下拍攝」），主管才找得到那一張；舊資料沒寫張號就照舊只寫張數
    const oldNos = ck.split('｜').map(p => p.trim()).filter(p => /非當下拍攝|非現場即時拍攝/.test(p)).map(p => (p.match(/^第(\d+)張/) || [])[1]).filter(Boolean);
    const nosMy = 'အမှတ် ' + oldNos.join('、') + ' ပုံသည် ထိုအချိန်က ရိုက်ထားခြင်း မဟုတ်ပါ'; // 緬文照譯稿 F2（只寫張數的舊句照舊）
    if (old) out.push({ k: 'old', txt: oldNos.length === old ? '📷 第 ' + oldNos.join('、') + ' 張非當下拍攝' : '📷 ' + old + ' 張非當下拍攝',
      my: oldNos.length === old ? nosMy : `${old} ပုံ နေရာတင်ရိုက် မဟုတ်` });
    // 提交前審查 Q4／BOSS-3（第29任）：相簿照片沒有拍攝時間、檔案時間又是剛剛的（手機寫「無法確認是不是現拍」）也標出來、算可疑——
    //   可能是舊照片轉存過，原本整段以「第N張（相簿）：」開頭被下面那條濾掉，主管頁看不到
    const unsureNos = ck.split('｜').map(p => p.trim()).filter(p => /無法確認是不是現拍/.test(p)).map(p => (p.match(/^第(\d+)張/) || [])[1] || '?');
    if (unsureNos.length) out.push({ k: 'unsure', txt: '📷 第 ' + unsureNos.join('、') + ' 張沒有拍攝時間，無法確認是不是現拍',
      my: `ပုံ ${unsureNos.join('、')} ရိုက်ချိန်မရှိ၊ နေရာတင်ရိုက် မသေချာ` });
    if (/^【簡易翻譯】/.test(String(v.summary || ''))) out.push({ k: 'simple', txt: '🔤 簡易翻譯', my: 'ရိုးရှင်း ဘာသာပြန်' });
    ck.split('｜').map(p => p.trim()).filter(p => p && !/非當下拍攝|非現場即時拍攝|位置不符|無定位|^現場拍攝$|^第\d+張（[^）]*）：/.test(p)).forEach(p => out.push({ k: 'other', txt: '⚠ ' + p.slice(0, 40), my: checkMy(p) }));
    const late = lateUploadDays(v);
    if (late) out.push({ k: 'lateup', txt: `⏱ 晚 ${late} 天才上傳（${String(v.recv).slice(5, 16)} 收到）`,
      my: `${late} ရက် နောက်ကျမှ တင် (${String(v.recv).slice(5, 16)} လက်ခံရရှိ)` });
    return out;
  }
  /** 一個警示標籤：中文後面接緬文小字。審核卡、拜訪卡片都用這一支 */
  const flagHtml = flag => `<span class="flag f-${flag.k}">${esc(flag.txt)}${flag.my ? `<span class="my">${esc(flag.my)}</span>` : ''}</span>`;
  /**
   * 晚幾天才上傳：收件日比拜訪日晚 1 天以上（離線好幾天才連上網路）。第29任 時間不符調查 A6：原本主管頁看不到收件時間。
   * 例：11/26 拜訪、12/01 才收到 → 5。舊後台沒給收件時間、或日期讀不懂 → 0
   */
  function lateUploadDays(v) {
    if (v.lateDays != null) return Number(v.lateDays) || 0; // 抓BUG第27輪：新後台直接給（跟日報同一個數）；舊後台沒給才照下面自己算
    // 提交前審查（第29任）：用「手機按儲存」到「收件」實際經過的時間算，滿 24 小時才算晚一天
    //   後台-1／BOSS-4：總經理改拜訪日期只動拜訪時間，用拜訪時間算會被說成業務晚上傳 → 改用手機時間（沒有才用拜訪時間）
    //   BOSS-2：原本只比日期，昨天 23:55 存、今天 00:05 收到也算晚 1 天
    const msOf = s => { const m = /^(\d{4})-(\d\d)-(\d\d) (\d{1,2}):(\d\d)/.exec(String(s || '')); return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5]) : NaN; };
    const saved = isFinite(msOf(v.saved)) ? msOf(v.saved) : msOf(v.time), recv = msOf(v.recv);
    if (!isFinite(saved) || !isFinite(recv)) return 0;
    const days = Math.floor((recv - saved) / 86400000);
    return days >= 1 && days < 366 ? days : 0; // 手機時鐘壞掉差一年以上的不算（照片時間檢查另有註記；366 天門檻同後台）
  }
  /* 可疑拜訪：哪些算、要不要再看、誰幾點看過，都由後台算好送來（Code.gs doubtField_），今天頁、拜訪頁、日報是同一份。
     原本「看過」只記在按的那一台瀏覽器，換一台又要重看；放著 7 天沒人看的自己不見（董事長 2026-12-17 第三批） */
  function suspiciousList() {
    return hideTest(allVisits()).filter(v => v.susWait).sort((a, b) => b.time.localeCompare(a.time));
  }
  /** 叫他「再按一次」的紅字裡，這一筆的收掉、別筆的留著。例如後來改按「派任務追問」，派好就算看過了 */
  function dropSeenFail(id) {
    if (!(state.seenFails || {})[id]) return;
    const shown = redShown(), closing = closeFailShown() ? state.closeFail : '';
    delete state.seenFails[id];
    if (shown) state.closeMsg = [closing, ...Object.values(state.seenFails)].filter(Boolean).join('\n'); // 結案送出中那一行是空的，沒送到時才接回去
  }
  /** 審核可疑拜訪時，眼前這張是不是這一筆 */
  function inFront(id) {
    const card = state.tab === 'review' && state.review ? reviewItems()[state.review.i] : null;
    return !!card && card.id === id;
  }
  /** 「這張卡已經換成新的照片」只能寫在那一張卡上。去看客戶紀錄、派任務、按手機返回鍵離開了就收掉（那筆還在清單裡），
      不然回來時眼前是別位，照著按就把別位標成看過。後來換成別句的（例如斷線）不是這一句，不收 */
  function dropSwapNote() {
    const note = state.swapNote;
    if (!note || inFront(note.id)) return;
    delete state.swapNote;
    if ((state.seenFails || {})[note.id] === note.text) dropSeenFail(note.id);
  }
  /** 讀完新資料，上一次的提示清掉。只留「照片剛換過，看過請再按一次」：那張卡還在眼前、他還沒再按，那句不見了會以為剛才按了沒反應。
      別的主管已經看過的不留（「已看過」那顆按鈕也不在了） */
  function clearOldMsg() {
    const note = state.swapNote, card = note && inFront(note.id) ? reviewItems()[state.review.i] : null;
    const stay = !!card && !card.seenBy && state.seenFails[note.id] === note.text;
    if (stay) state.seenFails = { [note.id]: note.text };
    // 「看完還要做事」的那句（例：業務手機收不到，要請總經理換人）人還沒按過任何一顆，也留著（第四批二合換照片）
    const keepStay = stayShown() ? state.closeStay : '';
    state.closeMsg = [stay ? note.text : '', keepStay].filter(Boolean).join('\n');
  }
  /** 後台說這筆看過了（或改回還沒看）：畫面上每一份都跟著換 */
  function applySeen(answer, pressed) {
    dropSeenFail(answer.visitId);
    const seen = answer.seen || {};
    const change = visit => Object.assign(visit, { susWait: !!answer.wait, seenBy: seen.by || '', seenAt: seen.at || '' });
    let changed = pressed ? change(pressed) : null; // pressed＝按下去時的那一筆。存的時候剛好整頁重讀、履歷清掉了，畫面上會找不到
    eachVisit(answer.visitId, visit => { changed = change(visit); });
    // 較舊的看過以後，後台就不再送；在客戶履歷改回還沒看時要補回去，今天頁才數得到
    const missing = answer.wait && changed && !allVisits().some(visit => visit.id === answer.visitId);
    setData(missing ? { olderSus: (state.data.olderSus || []).concat(changed) } : {}); // 還在路上的舊資料回來時，不可以蓋掉剛改好的
    if (state.tab === 'today') loadMoreDoubts(); // 沒等存好、沒等派好就先回今天頁的：那時候這筆還算沒看，現在才看完
  }
  /** 後台說這筆的照片剛被業務換過：畫面上每一份都換成新的照片，主管看過、再按一次才算 */
  function applySwapped(answer) {
    eachVisit(answer.visitId, visit => Object.assign(visit, answer.now));
    setData({}); // 還在路上的舊資料回來時，不可以蓋掉剛換好的
  }
  /** 標「已看過」或「改回還沒看」。存在後台，所以要等它回來才算數；斷線時不知道存到沒，再按一次就好 */
  async function saveSeen(btn, visitId, seen, pressed) {
    let answer;
    const swaps = swapCount(pressed); // 主管眼前這筆換過幾次；後台那邊比較多，就是他看的時候又被換過
    try { answer = await withBusy(btn, '正在存檔，請稍候…', () => api({ action: 'visitSeen', visitId, seen, swaps })); }
    catch (e) { return { ok: false, offline: true, message: SAVE_AGAIN_TEXT.join('／') }; }
    if (answer.ok) applySeen(answer, pressed);
    return answer;
  }
  const seenWhen = at => (at ? `${md(at.slice(0, 10))} ${at.slice(11, 16)}` : '');
  /** 「已看過：王主管 12/17 14:05」，旁邊可以改回；還沒有人看過就不畫 */
  function seenLineHtml(visit) {
    if (!visit.seenBy) return '';
    const who = esc(`${visit.seenBy} ${seenWhen(visit.seenAt)}`.trim());
    return `<p class="sub seenline">已看過：${who}<span class="my">ကြည့်ပြီး: ${who}</span>`
      + ` <button class="btn" type="button" data-unseen="${esc(visit.id)}">改回還沒看<span class="my">မကြည့်ရသေး အဖြစ် ပြန်ပြောင်း</span></button></p>`;
  }
  const UNSEEN_DONE_TEXT = '已改回還沒看／မကြည့်ရသေး အဖြစ် ပြန်ပြောင်းပြီးပါပြီ';
  /** 「改回還沒看」按鈕。客戶履歷讀完會自己重畫一次，所以整頁重畫和只重畫履歷都要接 */
  function bindUnseen(root) {
    root.querySelectorAll('[data-unseen]').forEach(btn => btn.addEventListener('click', async () => {
      const R = state.tab === 'review' ? state.review : null, id = btn.dataset.unseen;
      if (R && R.saving) return;
      let visit = null, answer;
      eachVisit(id, one => { visit = one; });
      if (R) holdReview(R);
      try { answer = await saveSeen(btn, id, false, visit); } finally { if (R) R.saving = false; }
      if (!state.data) return; // 等的時候登出了
      const text = answer.ok ? sayWho(visit || { id }, UNSEEN_DONE_TEXT) : seenFailText(visit || { id }, answer, false);
      if (answer.ok && state.tab !== 'review') $('panel').querySelectorAll(`[data-unseen="${id}"]`).forEach(old => old.closest('.seenline').remove()); // 選單正打開著就不重畫，這一行先拿掉
      if (state.tab === 'review' || redShown() || !answer.ok) { tellSeen(text, id); return; } // 沒存成的要記著，別筆存好不可以蓋掉
      if (state.seenFails) delete state.seenFails[id]; // 存好了：結案送出中記著的那一行也拿掉，沒送到時才不會又接回去
      repaintQuietly();
      if (!tipIsRed()) showTip(text);
    }));
  }
  function briefUnreadCount() {
    const d = state.data;
    return d.role === '總經理' ? Math.max((d.briefs || []).filter(b => !b.read).length, Number(d.briefUnread) || 0) : (d.briefs || []).filter(newReply).length;
  }
  const mmNowHM = () => { const t = new Date(Date.now() + 390 * 60000); return String(t.getUTCHours()).padStart(2, '0') + ':' + String(t.getUTCMinutes()).padStart(2, '0'); };
  const WEEKDAY = '日一二三四五六'; const WEEKDAY_MY = ['တနင်္ဂနွေ', 'တနင်္လာ', 'အင်္ဂါ', 'ဗုဒ္ဓဟူး', 'ကြာသပတေး', 'သောကြာ', 'စနေ'];
  /** 升級版一-4「團隊今天」：每位業務今天幾筆、最後拜訪時間；滿 N 天沒拜訪黃底（工作進度的業務卡片也是黃的）。今天有拜訪的排前面，黃底的排最後 */
  function teamToday() {
    const d = state.data, c = cfg7();
    return (d.staffList || []).filter(s => state.showTest || !isTestStaff(s.name)).map(s => {
      const vs = d.visits.filter(v => v.staff === s.name), last = lastVisitOf(s);
      const idle = last ? daysBetween(last.slice(0, 10), d.today) : null;
      return { name: s.name, today: vs.filter(v => v.time.slice(0, 10) === d.today).length, last, idle, warn: idle == null || idle >= c.idleDays };
    }).sort((a, b) => ((b.today > 0) - (a.today > 0)) || (a.warn - b.warn) || (b.today - a.today) || String(b.last).localeCompare(String(a.last)));
  }
  /** 「農民超過 7 天、店超過 30 天」：天數照設定分頁 */
  function quietRuleText() {
    const limits = quietLimits();
    return { zh: `農民超過 ${limits.farmer} 天、店超過 ${limits.shop} 天`, my: `လယ်သမား ${limits.farmer} ရက်ကျော်၊ ဆိုင် ${limits.shop} ရက်ကျော်` };
  }
  /** 系統沒整理成功、按「重新處理」救得回來的拜訪（哪些算由後台決定） */
  const failedList = () => hideTest(state.data.visits).filter(v => v.redo);
  /** 升級版一-3「需要你處理」：每列一個數字，點了直接進處理畫面；at＝那個畫面的哪一段 */
  function needList() {
    const d = state.data;
    const mine = active().filter(c => state.showTest || !isTestStaff(c.staff)), late = mine.filter(c => dueState(c) === 'late');
    return [
      { go: 'review:close', n: hideTest(d.closings || []).length, t: '待確認結案', my: 'အတည်ပြုစောင့်ဆဲ စာရင်းပိတ်မှု' },
      { go: 'review:sus', n: suspiciousList().length, t: '可疑拜訪', my: 'သံသယရှိဖွယ် သွားရောက်မှု', sub: '位置不符／照片不是當天拍的／照片沒有拍攝時間／手機時間不對' + (d.susOlder ? `。另有 ${d.susOlder} 筆較舊的沒列在這裡` : ''),
        subMy: 'တည်နေရာ မကိုက်ညီ／သွားရောက်သည့်နေ့က ရိုက်ထားသော ဓာတ်ပုံ မဟုတ်／ဓာတ်ပုံတွင် ရိုက်ချိန် မရှိ／ဖုန်းအချိန် မမှန်ပါ' + (d.susOlder ? `။ ပိုဟောင်းသော မှတ်တမ်း နောက်ထပ် ${d.susOlder} ခု ဤစာရင်းတွင် မပါပါ` : '') },
      { go: 'failed', n: failedList().length, t: '處理失敗', my: 'လုပ်ဆောင်မှု မအောင်မြင်', sub: '系統沒有整理成功的拜訪', subMy: 'စနစ်က လုပ်ဆောင်ရာတွင် မအောင်မြင်သော သွားရောက်မှုများ' },
      { go: 'overdue', n: late.length, t: '逾期沒回訪', my: 'ရက်ကျော် ပြန်မသွားရသေး' },
      { go: 'overdue', at: 'quietSec', n: quietList(mine).length, t: '太久沒去', my: 'မသွားဖြစ်သည်မှာ ကြာပြီ', sub: quietRuleText().zh, subMy: quietRuleText().my },
      { go: 'overdue', n: Array.isArray(d.harvestSoon) ? hideTest(d.harvestSoon).length : 0, t: '快採收待盯' },
      // 主管看到的是總經理的新回覆，不是沒讀的匯報（第30任，抓BUG第29輪）
      Object.assign({ go: 'briefs', n: briefUnreadCount() }, d.role === '總經理' ? { t: '未讀主管匯報', my: 'မဖတ်ရသေးသော မန်နေဂျာ အစီရင်ခံစာ' } : { t: '新回覆', my: 'ပြန်စာ အသစ်' })
    ];
  }
  function renderToday() {
    const d = state.data, c = cfg7(), hm = mmNowHM(), dt = s2d(d.today);
    const greet = hm < '11:00' ? '早安' : hm < '18:00' ? '午安' : '晚安'; const greetMy = hm < '11:00' ? 'မင်္ဂလာနံနက်ခင်းပါ' : hm < '18:00' ? 'မင်္ဂလာနေ့လယ်ခင်းပါ' : 'မင်္ဂလာညနေခင်းပါ';
    const team = teamToday(), out = team.filter(x => x.today > 0), idle = team.filter(x => !x.today);
    const early = hm < c.earlyUntil;
    const need = needList(), total = need.reduce((s, x) => s + x.n, 0);
    const staffLink = x => `<a href="javascript:void 0" data-staffv="${esc(x.name)}">${esc(x.name)}</a>`;
    const hello = `<div class="hello"><b>${greet}，${esc(d.name || '')}<span class="my">${greetMy}၊ ${esc(d.name || '')}</span></b><span class="sub">${esc(d.today)}`
      + `（星期${WEEKDAY[dt.getUTCDay()]}）・緬甸時間 ${hm}<span class="my">${esc(d.today)}（${WEEKDAY_MY[dt.getUTCDay()]} နေ့）・မြန်မာစံတော်ချိန် ${hm}</span></span></div>`;
    const one = `<div class="card oneline"><b>今天 ${out.length}／${team.length} 位業務已出門<span class="my">ယနေ့ ဝန်ထမ်း ${out.length}／${team.length} ဦး အပြင်ထွက်ပြီးပါပြီ</span></b><span class="sub">${!team.length ? '還沒有業務帳號<span class="my">ဝန်ထမ်း အကောင့် မရှိသေးပါ</span>'
      : early && idle.length ? `還早（緬甸 ${esc(c.earlyUntil)} 前不算沒動）<span class="my">စောသေးသည်（မြန်မာ ${esc(c.earlyUntil)} မတိုင်မီ မလှုပ်ရှားဟု မမှတ်ပါ）</span>` : idle.length ? '還沒動／မလှုပ်ရှားသေးသူ：' + idle.map(staffLink).join('、') : '大家都出門了<span class="my">အားလုံး အပြင်ထွက်ပြီးပါပြီ</span>'}</span></div>`;
    const needH = `<section class="need"><h3>需要你處理<span class="my">သင် ဖြေရှင်းရန် လိုသည်</span> <span class="pill ${total ? 'p-red' : 'p-grn'}">${total}</span></h3>${total || d.susOlder
      ? `<ul class="needlist">${need.map(x => `<li${x.n ? '' : ' class="zero"'}><button type="button" data-need="${esc(x.go)}"${x.at ? ` data-at="${esc(x.at)}"` : ''}${x.n ? '' : ' disabled'}><span class="nt">${esc(x.t)}`
        + `${x.my ? `<span class="my">${esc(x.my)}</span>` : ''}${x.sub ? `<small class="sub">${esc(x.sub)}${x.subMy ? `<span class="my">${esc(x.subMy)}</span>` : ''}</small>` : ''}`
        + `</span><b>${x.n}</b><span class="arr" aria-hidden="true">＞</span></button></li>`).join('')}</ul>`
      : '<p class="sub allclear">今天沒有要你處理的事<span class="my">ယနေ့ သင် ဖြေရှင်းရမည့် ကိစ္စ မရှိပါ</span></p>'}</section>`;
    const teamH = `<section class="team"><h3>團隊今天<span class="my">အဖွဲ့ ယနေ့ အခြေအနေ</span></h3><ul class="teamlist">${team.map(x => `<li${x.warn ? ' class="warn"' : ''}`
      + `><button type="button" data-staffv="${esc(x.name)}"><span class="nm">${esc(x.name)}${isTestStaff(x.name) ? ' <span class="pill">測試<span class="my">စမ်းသပ်</span></span>' : ''}`
      + `</span><span class="nv">${x.today ? `今天 <b>${x.today}</b> 筆・最後 ${esc(x.last.slice(11, 16))}<span class="my">ယနေ့ ${x.today} ခု・နောက်ဆုံး ${esc(x.last.slice(11, 16))}</span>` : x.last ? '最後／နောက်ဆုံး ' + esc(x.last.slice(5, 16)) : '還沒有拜訪<span class="my">မသွားရောက်ရသေးပါ</span>'}`
      + `${x.warn ? ` <span class="pill p-yel">${x.idle == null ? '沒有拜訪紀錄<span class="my">သွားရောက် မှတ်တမ်း မရှိပါ</span>' : x.idle + ' 天沒拜訪<span class="my">' + x.idle + ' ရက် မသွားဖြစ်ပါ</span>'}</span>` : ''}`
      + `</span></button></li>`).join('') || '<li class="empty">還沒有業務帳號<span class="my">ဝန်ထမ်း အကောင့် မရှိသေးပါ</span></li>'}</ul></section>`;
    return hello + one + (state.closeMsg ? `<p class="${msgClass(state.closeMsg)}" id="closeMsg" aria-live="polite">${esc(state.closeMsg)}</p>` : '') + `<div class="today2">${needH}${teamH}</div>`;
  }
  /** 逾期沒回訪、太久沒去、快採收待盯（從「需要你處理」點進來） */
  function renderOverdue() { return `<p><button class="btn" type="button" data-nav="today">← 回今天<span class="my">ယနေ့သို့ ပြန်</span></button></p>` + renderHarvestSoon() + renderTodayLists(); }
  /** 更多（手機）：任務、試作報告、主管匯報、工作進度、帳號、錯誤紀錄；有未讀或待辦顯示紅點數字 */
  /**
   * 「更多」裡的紅點，選單和手機底部共用一份。
   * 錯誤紀錄只算最近 7 天沒處理的，後台算好送來（Code.gs openErrors_）：全部都算的話，很久以前的一直掛著，紅點永遠不會不見
   */
  function moreBadges() {
    const d = state.data || {};
    return { briefs: briefUnreadCount(), tasks: (d.tasks || []).filter(t => t.status === '待辦' && t.account === d.account).length, errors: Number(d.errNew) || 0 };
  }
  /** 讀錯誤紀錄、勾「已處理」時，後台一起帶回最新的紅點數字和檢查碼。連勾兩筆，先算好的可能後到：比手上這個還早算的不用 */
  function takeErrorCount(answer) {
    if (!state.data || !answer || !answer.ok || answer.errNew === undefined || answer.at < state.errCountAt) return;
    state.errCountAt = answer.at;
    if (answer.errNew !== (Number(state.data.errNew) || 0) || answer.errSum !== (Number(state.data.errSum) || 0)) setData({ errNew: answer.errNew, errSum: answer.errSum });
  }
  function renderMoreMenu() {
    const badge = moreBadges();
    return `<ul class="moremenu">${MORE_ITEMS.filter(([t]) => t !== 'admin' || isGM()).map(([t, n]) => `<li><button type="button" data-nav="${t}"><span>${n}</span>${badge[t] ? `<b class="badge">${badge[t]}</b>` : ''}`
      + `<span class="arr" aria-hidden="true">＞</span></button></li>`).join('')}</ul>`;
  }
  /** 拜訪、客戶分頁上方的切換（卡片／表格／日曆、清單／地圖） */
  function segBar() {
    const g = navGroup(state.tab), s = SEGS[g]; if (!s) return '';
    return `<div class="segs" role="group" aria-label="切換顯示方式／ပြသပုံ ပြောင်းရန်">${s.map(([t, n]) => `<button type="button" data-nav="${t}" aria-pressed="${state.tab === t}">${n}</button>`).join('')}</div>`;
  }
  /* ───── 升級版二：連續審核（待確認結案、可疑拜訪） ───── */
  const nfmt = x => (x === '' || x == null ? '' : isFinite(Number(x)) ? Number(x).toLocaleString('en-US') : String(x));
  const msum7 = m => (m ? [m.variety, m.sampleCount !== '' && m.sampleCount != null ? m.sampleCount + wordBi(m.sampleUnit || '') : '', m.weightKg !== '' && m.weightKg != null ? m.weightKg + 'kg' : '', wordBi(m.husk || '')]
    .filter(x => x !== '' && x != null).join(' ') + (m.days !== '' && m.days != null ? '・' + m.days + ' 天／' + m.days + ' ရက်' : '') : '');
  /** 結案的分類＋試作／推廣結果（例：推廣農民・推廣成功） */
  const closeGroupTxt = c => (c.group ? c.group + (c.trialOutcome ? '・' + (c.trialCat || (c.group === '推廣農民' ? '推廣' : '試作')) + c.trialOutcome : '') : '');
  /** 店家洽談結果的緬文：「已簽約」是一個詞；舊手機送的是整句「洽談成功：談好了」，走結案那一套 */
  const resultMy = c => wordMy(c.result) || closingMy(c.result);
  /** 「種植失敗」的紅牌子，後面接天氣、溫度、原因（拜訪卡片、客戶履歷、審核卡共用） */
  const plantFailTag = visit => `<span class="pill p-red">種植失敗<span class="my">စိုက်ပျိုးမှု မအောင်မြင်</span></span> <span class="sub">${biHtml(visit.plantFail, plantFailMy(visit.plantFail))}</span>`;
  /** 這筆結案是作物死掉、沒收成的（業務勾了種植失敗）。店家沒有這件事。visit 是結案那次拜訪 */
  const cropFailed = (closing, visit) => !closing.result && !!(visit && visit.plantFail);
  /** 審核卡「結果」那一格：店家寫洽談結果，農民寫分類＋試作／推廣結果，後面接緬文。都沒有就回空字串。
      沒收成的也寫出來：他的價格、產量本來就沒有，不寫的話看起來像業務漏填。對照失敗的已經寫「失敗」，不用寫兩次 */
  function closeResultBi(c, visit) {
    if (c.result) return c.result + (resultMy(c) ? '／' + resultMy(c) : '');
    const failed = cropFailed(c, visit) && c.trialOutcome !== '失敗' ? '種植失敗' : '';
    const zh = [closeGroupTxt(c), failed].filter(Boolean).join('・');
    if (!zh || (c.group && !wordMy(c.group))) return zh;
    const trialKind = c.trialCat || (c.group === '推廣農民' ? '推廣' : '試作');
    const trialMy = c.trialOutcome ? wordMy(trialKind) + ' ' + wordMy(c.trialOutcome) : '';
    return zh + '／' + [wordMy(c.group), trialMy, failed && wordMy(failed)].filter(Boolean).join('・');
  }
  /** 業務改好重送的結案（更正）：第幾次、上次為什麼退回、改之前寫什麼（對照結果、採收量測不在那一行字裡，另外接在後面） */
  function fixTag(closing) {
    const fix = closing.fix;
    if (!fix) return '';
    const why = fix.why ? biHtml('上次退回：' + fix.why, `ယခင်အကြိမ် ပယ်ချခဲ့သည့် အကြောင်းရင်း - ${rejectMy(fix.why) || fix.why}`) : ''; // 主管自己寫的說明沒有緬文，照原樣放
    const more = [fix.outcome ? wordBi(fix.outcome) : '', msum7(fix.measure)].filter(Boolean).map(text => '｜' + esc(text)).join('');
    const failed = fix.plantFail ? ' ' + plantFailTag(fix) : ''; // 沒收成的沒有價格、產量，不寫的話「改之前」只看到一排「—」
    const before = fix.before ? biHtml('改之前：' + fix.before, `မပြင်မီ - ${closingMy(fix.before) || fix.before}`) + more + failed : '';
    const title = `更正（第 ${fix.n} 次）`;
    return ` <span class="pill p-yel">${esc(title)}<span class="my">ပြင်ဆင်ချက် (${esc(fix.n)} ကြိမ်မြောက်)</span></span>` + [why, before].filter(Boolean).map(line => `<span class="sub fixline">${line}</span>`).join('');
  }
  /** 那筆拜訪被刪掉的結案不能確認；例外：本來就確認過、總經理重新打開的，按錯了還要確認得回來 */
  const canConfirm = closing => !closing.custDeleted && (!closing.visitDeleted || !!closing.reopened);
  /** 審核卡上的提醒標籤：更正、客戶已結束、採收量測、分類、結案後還有拜訪（跟舊的待確認清單同一套字） */
  function closeTags(c) {
    return fixTag(c) + (c.custEnded && !c.pastSeason ? ' <span class="pill p-yel">客戶已經是「已結束」：確認＝維持結束，退回＝不記這筆結案（客戶仍是已結束）<span class="my">ဖောက်သည်သည် 「စာရင်းပိတ်ပြီး」 ဖြစ်နေသည် - အတည်ပြု＝ဆက်လက် စာရင်းပိတ်ထားမည်၊ ပယ်ချ＝ဤစာရင်းပိတ်မှု မမှတ်ယူပါ (ဖောက်သည်မှာ စာရင်းပိတ်ပြီး အတိုင်း ရှိမည်)</span></span>' : '')
      + (msum7(c.measure) ? ' <span class="pill p-grn">' + esc(msum7(c.measure)) + '</span>' : '')
      + (c.after && (c.after.visits || c.after.trials) ? ' <span class="pill p-red">結案之後還有 ' + (c.after.visits || 0) + ' 筆拜訪' + (c.after.trials ? '、' + c.after.trials + ' 件新開始的試作（確認後新試作不會跟著結束）' : '')
        + '，請先看客戶履歷再決定<span class="my">စာရင်းပိတ်ပြီးနောက် သွားရောက်မှု ' + (c.after.visits || 0) + ' ခု' + (c.after.trials ? '、အသစ်စတင်သော နှိုင်းယှဉ်မှု ' + c.after.trials + ' ခု (အတည်ပြုပြီးနောက် နှိုင်းယှဉ်မှုအသစ် လိုက်မပိတ်ပါ)' : '')
        + ' ရှိသေးသည်၊ ဖောက်သည် မှတ်တမ်း အရင်ကြည့်ပြီး ဆုံးဖြတ်ပါ</span></span>' : '');
  }
  function closeExtra(c) { return [c.result ? esc(closeResultBi(c)) + (c.result === '已簽約' && c.reason ? '｜說明／မှတ်ချက် ' + esc(c.reason) : '') : '', c.region ? '賣到／ရောင်းသည့်နေရာ ' + esc(regionBi(c.region)) : '', c.phone ? '電話／ဖုန်း ' + esc(c.phone) : '', c.reason && !c.result ? '原因／အကြောင်းရင်း ' + esc(c.reason) : '', c.progress ? '進度／တိုးတက်မှု ' + esc(c.progress) : ''].filter(Boolean).join('｜'); }
  /**
   * 盤商、種子商確認簽約／結案後會怎樣（第28任 抓BUG第12輪 主管1、2）：看客戶清單裡這家店「現在」的負責業務和狀態，不是送結案的那位業務。
   * 例：業務乙送了簽約、之後店家改派給業務丙 → 寫「照樣由業務丙負責」；負責業務已清空、店家是已結束 → 確認只記這筆，不會回到任何業務的清單。
   */
  function dealerAfterConfirm(c) {
    const cu = closingCustNow(c), owner = String(cu.staff || '').trim();
    // 第13輪 主管1：找不到、已結束、沒人負責分開說（原本找不到也寫「沒人負責（已結束）」，往來中、沒人負責的店也被寫成已結束）
    // 第14輪 主管3：新後台的 cust 跟結案清單同一次算，「找不到」就是真的不在客戶清單（被刪、編號打錯），重新整理也一樣 → 直接說確認的後果；
    //   舊後台（沒帶 cust、退回查舊的客戶資料）才可能是還沒更新
    if (!cu.found) return c.cust ? '客戶清單裡找不到這家店（編號 ' + (c.cid || '（空白）') + '，可能已刪掉或打錯）：確認只記下這筆，不會改到任何客戶。'
      : '客戶清單裡找不到這家店（可能剛新增還沒更新，或已從試算表刪掉），請先重新整理再確認。';
    if (cu.status === '已結束') return '這家店目前是已結束：確認只記下這筆，不會回到任何業務的清單。';
    if (!owner) return '這家店目前沒有指定負責業務：確認後照樣沒人負責（每位業務都看得到），' + byRole('請在試算表指定負責業務。', '請總經理指定負責業務。');
    return '確認後這家店照樣由' + owner + '負責、可以繼續拜訪。';
  }
  /** 上面那句的緬文（董事長譯稿 F12、F17），分支跟 dealerAfterConfirm 一一對應 */
  function dealerAfterConfirmMy(c) {
    const cu = closingCustNow(c), owner = String(cu.staff || '').trim();
    if (!cu.found && c.cust) {
      return 'ဖောက်သည်စာရင်းတွင် ဤဆိုင်ကို ရှာမတွေ့ပါ（နံပါတ် ' + (c.cid || '(ဗလာ)') + '၊ ဖျက်ထားခြင်း သို့မဟုတ် ရိုက်မှားခြင်း ဖြစ်နိုင်သည်）'
        + ' - အတည်ပြုခြင်းသည် ဤမှတ်တမ်းကိုသာ မှတ်သားမည်ဖြစ်ပြီး မည်သည့်ဖောက်သည်ကိုမှ ပြောင်းလဲမည် မဟုတ်ပါ။';
    }
    if (!cu.found) {
      return 'ဖောက်သည်စာရင်းတွင် ဤဆိုင်ကို ရှာမတွေ့ပါ（အသစ်ထည့်ထားပြီး မမွမ်းမံရသေးခြင်း သို့မဟုတ် Sheet မှ ဖျက်ထားခြင်း ဖြစ်နိုင်သည်）၊ အရင် ပြန်လည်ဖော်ပြပြီးမှ အတည်ပြုပါ။';
    }
    if (cu.status === '已結束') return 'ဤဆိုင်သည် လက်ရှိတွင် စာရင်းပိတ်ပြီး ဖြစ်သည် - အတည်ပြုခြင်းသည် ဤမှတ်တမ်းကိုသာ မှတ်သားမည်ဖြစ်ပြီး မည်သည့်ဝန်ထမ်း စာရင်းသို့မှ ပြန်ရောက်မည် မဟုတ်ပါ။';
    if (!owner) return 'ဤဆိုင်တွင် လက်ရှိ တာဝန်ခံ ဝန်ထမ်း သတ်မှတ်မထားပါ - အတည်ပြုပြီးနောက်တွင်လည်း တာဝန်ခံ မရှိသေးပါ（ဝန်ထမ်းတိုင်း မြင်ရမည်）၊ ' + byRole('Sheet တွင် တာဝန်ခံ ဝန်ထမ်း သတ်မှတ်ပေးပါ။', 'တာဝန်ခံ ဝန်ထမ်း သတ်မှတ်ပေးရန် အထွေထွေမန်နေဂျာကို ပြောပါ။');
    return 'အတည်ပြုပြီးနောက် ဤဆိုင်ကို ' + owner + ' ကပင် ဆက်လက် တာဝန်ယူပြီး ဆက်သွားရောက်နိုင်သည်။';
  }
  /**
   * 這筆待確認結案的店家「現在」的資料（第28任 抓BUG第13輪 主管1、2）：後台在每筆結案帶 cust（跟結案清單一起更新，確認失敗、
   * 確認一筆後換下一張卡都是新的）；舊後台沒帶才退回查整份客戶資料。回 { found, staff, status, signed }
   */
  /** 這筆簽約之前，這家店有沒有已確認的簽約（第14輪 主管4：先確認晚的那筆，早的那筆不算「再一次簽約」） */
  function signedEarlier(c) {
    const cu = closingCustNow(c);
    return typeof cu.signedBefore === 'boolean' ? cu.signedBefore : cu.signed === true;
  }
  function closingCustNow(c) {
    if (c && c.cust && typeof c.cust === 'object' && 'found' in c.cust) return c.cust;
    const cu = state.data.customers.find(x => x.id === c.cid);
    return cu ? { found: true, staff: cu.staff, status: cu.status, signed: cu.signed === true } : { found: false };
  }
  /** 確認結案的二次確認：沿用舊清單的後果說明（防按錯的最後一道關），有缺資料再列出缺項（設計版 B） */
  function confirmText(c, miss) {
    const signed = c.result === '已簽約', dealer = !!c.result;
    // 第28任起盤商、種子商結案後不改已結束、照樣跟著業務 → 店家這兩句改說實際的後果（原本寫「改已結束、不能再拜訪」，主管可能因此退回正確的簽約；抓BUG第11輪 主管1）。
    //   原本的緬文那句是「要確認結案嗎？確認後這位客戶會結束」，對店家不對 → 店家改放譯稿 F12、F17 的緬文（最後空一行），農民照舊
    const stays = dealerAfterConfirm(c);
    const farmerMy = c.pastSeason && c.custEnded ? `\n\nဤလယ်သမား၏ စိုက်ရာသီ ${c.season} ကို စာရင်းပိတ်ရန် အတည်ပြုမလား။ သူ နောက်ပိုင်း စိုက်ခဲ့သည့် စိုက်ရာသီကိုလည်း စာရင်းပိတ်ပြီးဖြစ်သည်၊ အတည်ပြုလျှင် စိုက်ရာသီ ${c.season} ၏ ရလဒ်ကိုသာ မှတ်တမ်းတင်မည်။` : c.pastSeason ? `\n\nဤလယ်သမား၏ စိုက်ရာသီ ${c.season} ကို စာရင်းပိတ်ရန် အတည်ပြုမလား။ နောက်စိုက်ရာသီကို စိုက်နေပြီ ဖြစ်သည်၊ အတည်ပြုပြီးနောက် ယခုစိုက်နေသည့် စိုက်ရာသီသည် ပုံမှန်အတိုင်း ဆက်ရှိမည်၊ ပြီးဆုံးသွားမည် မဟုတ်ပါ။` : '\n\nဤလယ်သမားကို စာရင်းပိတ်ရန် အတည်ပြုမလား။ အတည်ပြုပြီးပါက ပြန်သွားရန် သတိမပေးတော့ပါ၊ စာရင်းမပိတ်မီကတည်းက လုပ်ဆောင်နေဆဲ နှိုင်းယှဉ်မှုများလည်း ပြီးဆုံးသွားပါမည်။';
    const dealerMy = '\n\n' + (signed ? 'ဤဆိုင် စာချုပ်ချုပ်ပြီးကြောင်း အတည်ပြုပါသလား။' : 'ဤဆိုင်ကို စာရင်းပိတ်ရန် အတည်ပြုမလား (' + (resultMy(c) || String(c.result || '').slice(0, 40)) + ')။') + dealerAfterConfirmMy(c);
    return '【' + [c.name, c.staff, c.date].filter(Boolean).join('｜') + '】\n' + (signed ? '確認這家店已簽約？' + (c.reason ? '（' + String(c.reason).slice(0, 40) + '）' : '') + stays
      : dealer ? '確認這家店結案（' + String(c.result).slice(0, 40) + '）？' + stays : c.pastSeason ? (c.custEnded ? `確認這位農民第 ${c.season} 季結案？他後來種的那一季也已經結案，確認只記下第 ${c.season} 季的結果。` : `確認這位農民第 ${c.season} 季結案？他已經在種下一季，確認後現在這一季照常，不會結束。`) : '確認這位農民結案？確認後不再提醒回訪，結案前就在進行的試作也會結束。')
      + (cropFailed(c, closingVisit(c)) ? '\n⚠ 種植失敗／' + wordMy('種植失敗') : '')
      + (miss.length ? '\n⚠ 這筆缺／ဤတစ်ခုတွင် လိုနေသည်：' + miss.join('、') : '') + (dealer ? dealerMy : farmerMy);
  }
  /** 第26任 清死程式：舊清單 renderClosings 的「沒升級提示」搬來審核卡（結案分頁沒有結果欄時，盤商洽談結案的資料全空，不要顯示成農民收成） */
  function noResultCol(c) { return !c.result && !c.group && !c.trialOutcome && !c.buyer && (c.price === '' || c.price == null) && (c.yield === '' || c.yield == null); }
  /** 這筆結案的那次拜訪：總覽只有最近 500 筆，等太久的由後台跟著結案一起帶來（x.visit） */
  const closingVisit = x => state.data.visits.find(v => v.id === x.visitId) || x.visit || null;
  function closeMissing(c, v) {
    if (c.visitDeleted) return []; // 拜訪已經刪除，照片本來就看不到：寫「缺照片」會像業務沒拍
    const miss = [];
    const failed = cropFailed(c, v) || /失敗/.test(String(c.trialOutcome || '')) || /種植失敗/.test(String(c.reason || ''));
    if (c.result) { if (!c.reason) miss.push('簽約內容／စာချုပ် အကြောင်းအရာ'); }
    else if (!failed) { if (c.price === '' || c.price == null) miss.push('價格／ဈေးနှုန်း'); if (c.yield === '' || c.yield == null) miss.push('產量／အထွက်နှုန်း'); if (!c.buyer) miss.push('收購客戶／ဝယ်သူ'); }
    if (c.result) return miss; // 店家本來就不用拍照：卡片上有一句灰字「沒有照片」就夠了，不算缺
    if (!(v && v.photos && v.photos.length)) miss.push('照片／ဓာတ်ပုံ');
    return miss;
  }
  /** 審核卡的照片：這筆的照片；沒有就用這位客戶最近一筆有照片的拜訪（最多 3 張） */
  function reviewPhotos(cid, v) {
    // 抓BUG第9輪 主管組1（第28任）：原本最多 3 張（照片上限 6 時代），上限 12 後有問題的第 7 張主管看不到 → 全放
    // 第28任 R1-04：一起帶原序號（nos，有缺號才有）
    const withNos = src => { const a = src.photos.slice(); a.nos = src.photoNos || null; a.swaps = src.swaps; return a; };
    if (v && v.photos && v.photos.length) return withNos(v);
    const w = visitsOf(cid).find(x => x.photos && x.photos.length && (!v || x.season === v.season)); // 種過兩季的：只找同一季的照片
    if (!w) return [];
    const others = withNos(w);
    others.from = String(w.time || '').slice(5, 10).replace('-', '/'); // 別次拜訪的照片：審核卡要寫是哪一天的
    return others;
  }
  function reviewItems() {
    const R = state.review; if (!R) return [];
    return R.kind === 'close' ? R.ids.map(id => (state.data.closings || []).find(c => c.visitId === id)).filter(Boolean)
      : R.ids.map(id => keptCard(R, id)).filter(Boolean);
  }
  /**
   * 審核名單裡的一張可疑拜訪，手上最新那份；看到一半重讀，較舊的被別的主管看掉、或被刪掉就不會再送來，留著原本那張。
   * 不留的話眼前這張會不出聲換成下一位，一按「已看過」就標錯人。留著的再按一次，後台會說誰已經看過、或這筆不見了
   */
  function keptCard(R, id) {
    R.cards = R.cards || {};
    R.cards[id] = allVisits().find(v => v.id === id) || R.cards[id];
    return R.cards[id];
  }
  /**
   * 可疑拜訪標好以後，跳到下一張還沒看的；後面沒有就從頭找，全部看過就回今天。
   * 看過的卡留在原位、不從名單拿掉：別的主管同時在看，拿掉的話眼前這張會自己變成下一位，一按就標錯人
   */
  function nextUnseen(R) {
    const items = reviewItems(), order = items.map((one, i) => (R.i + i) % items.length);
    const at = order.find(i => !items[i].seenBy);
    if (at === undefined) { state.review = null; state.tab = 'today'; return; }
    R.i = at;
    R.keep = items[at].id;
    R.movedAt = Date.now();
    R.focusRv = 'seen';
    window.scrollTo(0, 0);
  }
  function startReview(kind) {
    const ids = kind === 'close' ? hideTest(state.data.closings || []).map(c => c.visitId) : suspiciousList().map(v => v.id);
    state.review = { kind, ids, i: 0, rej: null }; state.tab = 'review'; render();
  }
  /**
   * 第15輪 主管1：審核卡原本只記「第幾張」（R.i）。按確認後清單換新，前面少了一筆（例如別的主管剛確認了），同一個位置就變成別家店，
   * 失敗訊息卻還是剛剛那家的。按確認／退回時記下「這一筆」（R.keep），換新清單後先找它在哪裡；找不到（成功了、已從清單移除）才照位置往下一筆
   */
  function followKeptItem(R, items) {
    if (!R.keep) return;
    const at = items.findIndex(it => (R.kind === 'close' ? it.visitId : it.id) === R.keep);
    if (at >= 0) R.i = at; else R.keep = null;
  }
  /**
   * 結案名單換新以前，記住眼前這張是哪一筆。例：主管正在寫乙的退回原因，業務把前面的甲改好重送（或總經理重新打開甲），
   * 名單前面多一張，同一個位置就變成別人，照原位置再按「退回」會退錯人
   */
  function keepThisClosing() {
    const R = state.review, now = R && R.kind === 'close' && !R.keep ? reviewItems()[R.i] : null;
    if (now) R.keep = now.visitId;
  }
  let reviewShown = ''; // 眼前這張審核卡是哪一筆
  const reviewCardBox = () => ($('panel').querySelector ? $('panel').querySelector('#reviewCard') : null); // 舊測試的假畫面沒有 querySelector
  /** 審核卡重畫以前：眼前是哪一張、捲到哪裡、停在哪一格。不在審核卡上回 null */
  function reviewSpot() {
    const card = reviewCardBox();
    if (!card) return null;
    const now = document.activeElement, at = now && now.closest && now.closest('#reviewCard') ? now : null;
    const button = at && at.dataset.rv ? `[data-rv="${at.dataset.rv}"]` : '', reason = at && at.name === 'rj' ? `input[name=rj][value="${at.value}"]` : '';
    return { shown: reviewShown, top: card.scrollTop, on: button || reason, typing: focusedInput() };
  }
  /** 重畫完還是同一張，就停在原來的地方。例：退回原因寫到一半，整頁資料剛好重讀回來，卡片會跳回最上面、「送出退回」又看不到了 */
  function backToSpot(spot) {
    const card = reviewCardBox();
    if (!card || !spot || spot.shown !== reviewShown) return;
    card.scrollTop = spot.top;
    const again = spot.on && card.querySelector(spot.on);
    if (again) again.focus({ preventScroll: true });
    else focusAgain(spot.typing);
  }
  /** 同一張卡重畫，照片比上次畫的時候多換過一次＝剛在他眼前換掉：0.5 秒內點到的「已看過」不算，新照片他還沒看到。
      按「已看過」時碰到、離開又打開同一位、放著一陣子自己重讀，都會走到這裡 */
  function guardSwapped(R, visit) {
    const { painted } = R, swaps = swapCount(visit);
    if (painted && painted.id === visit.id && swaps > painted.swaps) R.movedAt = Date.now();
    R.painted = { id: visit.id, swaps };
  }
  function renderReview() {
    const R = state.review, items = reviewItems();
    if (!R || !items.length) { state.review = null; state.tab = 'today'; return renderToday(); }
    followKeptItem(R, items);
    if (R.i >= items.length) R.i = items.length - 1;
    const x = items[R.i], close = R.kind === 'close';
    reviewShown = R.kind + ' ' + (close ? x.visitId + ' 更正' + (x.fix ? x.fix.n : 0) : x.id); // 業務又更正過＝內容換了，要從頭看
    if (!close) R.keep = x.id; // 名單重讀後還是同一張；結案的在換名單以前才記（keepThisClosing）
    if (!close) guardSwapped(R, x);
    const v = close ? closingVisit(x) : x;
    const cu = custOf(x.cid), photos = close ? reviewPhotos(x.cid, v) : (x.photos || []).slice(); // 抓BUG第9輪 主管組1：可疑拜訪也全放
    const nosOf = close ? photos.nos : x.photoNos; // 第28任 R1-04：照片原序號（有缺號才有）
    const flags = v ? flagsOf(v) : [];
    const pos = `${close ? '待確認結案<span class="my">အတည်ပြုစောင့်ဆဲ စာရင်းပိတ်မှု</span>' : '可疑拜訪<span class="my">သံသယရှိဖွယ် သွားရောက်မှု</span>'} ${R.i + 1}／${items.length}`;
    const head = close ? `<h2 class="rh">${esc(x.name || '客戶／ဖောက်သည် ' + (x.cid || '（沒有編號／နံပါတ် မရှိ）'))}・${wordHtml(cu.type || x.group || '')}${custInSeason(cu, x.season).crop ? '・' + esc(cropText(custInSeason(cu, x.season).crop)) : ''}`
      + `${x.season ? '　' + seasonPill(x.season) : ''}</h2><p class="sub">${staffTag(x.staff, '業務未填／ဝန်ထမ်း မဖြည့်ရသေး')}・送出／ပို့ပြီး ${esc(x.date || '日期未填／ရက်စွဲ မဖြည့်ရသေး')}${isTestStaff(x.staff) ? ' <span class="pill">測試<span class="my">စမ်းသပ်</span></span>' : ''}</p>`
      : `<h2 class="rh">${wordHtml(x.cat || '')}・${esc(x.name)}</h2><p class="sub">${staffTag(x.staff)}・${esc(x.time)}</p>`;
    const cells = close ? `<div class="r4">
        <div><span class="sub">價格</span><b>${x.price === '' || x.price == null ? '—' : esc(nfmt(x.price)) + ' ' + wordHtml(x.priceUnit || '')}</b></div>
        <div><span class="sub">產量<span class="my">အထွက်နှုန်း</span></span><b>${x.yield === '' || x.yield == null ? '—' : esc(nfmt(x.yield)) + ' ' + wordHtml(x.yieldUnit || '')}</b></div>
        <div><span class="sub">收購客戶<span class="my">ဝယ်သူ</span></span><b>${esc(x.buyer || '—')}</b></div>
        <div><span class="sub">結果</span><b>${esc(closeResultBi(x, v) || (noResultCol(x) ? '洽談結果沒記到（結案分頁少了「結果」欄，請在試算表按「第一次安裝／升級」）／ဆွေးနွေးမှု ရလဒ် မှတ်တမ်း မဝင်ပါ (စာရင်းပိတ် စာမျက်နှာတွင် 「ရလဒ်」 ကော်လံ လိုနေသည်၊ Sheet တွင် 「ပထမအကြိမ် တပ်ဆင်／အပ်ဒိတ်」 နှိပ်ပါ)' : '收成結案／ရိတ်သိမ်း စာရင်းပိတ်'))}`
          + `</b></div></div>
      ${v && v.plantFail ? `<p>${plantFailTag(v)}</p>` : ''}${closeTags(x) ? `<p class="rtags">${closeTags(x)}</p>` : ''}${closeExtra(x) ? `<p class="sub">${closeExtra(x)}</p>` : ''}` : '';
    const rFig = (id, no) => `<figure class="pfig"><button type="button" class="rthumb" data-photo="${esc(id)}" data-big="${esc(id)}`
      + `" aria-label="看大圖 照片 ${no} ပုံကြီးကြည့်ရန် ဓာတ်ပုံ ${no}">讀取中…<span class="my">ဖတ်နေသည်</span></button><figcaption>照片 ${no}<span class="my">ဓာတ်ပုံ ${no}</span></figcaption></figure>`; /* 第27任：照片加編號，對得上打字裡的「照片 N」 */
    // 抓BUG第19輪 主管3（第29任）：對照拜訪一張照片都沒有時，兩欄那條路原本不寫「沒有照片」→ 兩條路共用同一句
    const rNoPhoto = '<p class="sub">（沒有照片）<span class="my">（ဓာတ်ပုံ မရှိပါ）</span></p>';
    const phFrom = close && photos.from ? `<p class="sub">這筆沒有照片，下面是 ${esc(photos.from)} 那次拜訪的照片<span class="my">ဤစာရင်းပိတ်မှုတွင် ဓာတ်ပုံ မပါပါ၊ အောက်တွင် ${esc(photos.from)} က သွားရောက်မှု၏ ဓာတ်ပုံများကို ပြထားပါသည်။</span></p>` : '';
    const sides = !close ? cmpSidesOf(x) : null; // 第28任 2026-11-22：可疑拜訪是對照農民的 → 照片分兩邊（結案卡的照片來自好幾筆拜訪，照舊一排）
    const ph = sides ? `<div class="cmp2">${[['公司內部<span class="my">ကုမ္ပဏီအတွင်းပိုင်း</span>', sides.own], ['對照組<span class="my">နှိုင်းယှဉ်အုပ်စု</span>', sides.cmp]].map(([title, sd]) => `<div class="cmpcol"><h4>${title}</h4>`
      + `${sd.photos.length ? `<div class="rphotos">${sd.photos.map(p => rFig(p.id, p.no)).join('')}</div>` : ''}${sd.text ? `<p class="pre" data-nomyfix>${esc(sd.text)}</p>` : ''}</div>`).join('')}</div>`
      + (sides.own.photos.length || sides.cmp.photos.length ? '' : rNoPhoto)
      : photos.length ? phFrom + `<div class="rphotos">${photos.map((id, i) => rFig(id, (nosOf || [])[i] || i + 1)).join('')}</div>` : rNoPhoto;
    const fl = flags.length ? `<div class="flags big">${flags.map(flagHtml).join('')}</div>` : '';
    const sum = v && v.summary ? `<p class="rsum"><button class="btn" type="button" data-speak="${esc(v.id)}" aria-label="念中文摘要／တရုတ် အနှစ်ချုပ် ဖတ်">🔊</button> ${esc(v.summary)}</p>` : v ? `<p class="sub">${esc(noSummaryText(v))}</p>` : '';
    const miss = close ? closeMissing(x, v) : [];
    const missH = miss.length ? `<p class="rmiss">⚠ 缺／လိုနေ：${miss.map(esc).join('、')}</p>` : '';
    // 抓BUG第20輪 主管1／後台1（第29任）：這筆結案的拜訪已被刪除（資料管理）→ 確認不了，只能退回，或先還原拜訪（新字待譯 J11）
    const goneH = close && x.custDeleted ? '<p class="rmiss">' + byRole('⚠ 這位客戶已經被刪除（資料管理），這筆結案不能確認；請先到資料管理還原這位客戶，或按退回<span class="my">⚠ ဤဖောက်သည်ကို ဖျက်ထားပြီးဖြစ်၍（ဒေတာ စီမံခန့်ခွဲမှု）ဤစာရင်းပိတ်မှုကို အတည်ပြု၍ မရပါ၊ ဒေတာ စီမံခန့်ခွဲမှုတွင် ဤဖောက်သည်ကို အရင် ပြန်ယူပါ သို့မဟုတ် 「ပယ်ချ」 ကိုနှိပ်ပါ။</span>', '⚠ 這位客戶已經被刪除，這筆結案不能確認；要留著請總經理還原這位客戶，不要就按退回<span class="my">⚠ ဤဖောက်သည်ကို ဖျက်ထားပြီးဖြစ်၍ ဤစာရင်းပိတ်မှုကို အတည်ပြု၍ မရပါ၊ ဆက်ထားလိုလျှင် ဤဖောက်သည်ကို ပြန်ယူပေးရန် အထွေထွေမန်နေဂျာကို ပြောပါ၊ မထားလိုလျှင် 「ပယ်ချ」 ကို နှိပ်ပါ</span>') + '</p>' : close && x.visitDeleted && x.reopened ? '<p class="rmiss">⚠ 這筆結案的拜訪已經刪除了<span class="my">⚠ ဤစာရင်းပိတ်မှု၏ သွားရောက်မှုကို ဖျက်ထားပြီးဖြစ်သည်</span></p>'
      : close && x.visitDeleted ? '<p class="rmiss">' + byRole('⚠ 這筆結案的拜訪已經被刪除（資料管理），不能確認；請按退回，或先到資料管理還原那筆拜訪<span class="my">⚠ ဤစာရင်းပိတ်မှု၏ သွားရောက်မှုကို ဖျက်ထားပြီးဖြစ်၍（ဒေတာ စီမံခန့်ခွဲမှု）အတည်ပြု၍ မရပါ၊ 「ပယ်ချ」 ကိုနှိပ်ပါ သို့မဟုတ် ဒေတာ စီမံခန့်ခွဲမှုတွင် ထိုသွားရောက်မှုကို အရင် ပြန်ယူပါ</span>', '⚠ 這筆結案的拜訪已經被刪除，不能確認；請按退回，要留著請總經理還原那筆拜訪<span class="my">⚠ ဤစာရင်းပိတ်မှု၏ သွားရောက်မှုကို ဖျက်ထားပြီးဖြစ်၍ အတည်ပြု၍ မရပါ၊ 「ပယ်ချ」 ကို နှိပ်ပါ၊ သို့မဟုတ် ဆက်ထားလိုလျှင် ထိုသွားရောက်မှုကို ပြန်ယူပေးရန် အထွေထွေမန်နေဂျာကို ပြောပါ</span>') + '</p>' : '';
    // 第28任 抓BUG第11輪 主管3：店家簽約後照樣在業務清單，可能又送一次簽約 → 這家已經簽過的，審核卡提醒主管（新字待譯）
    // 第14輪 主管4：後台有帶 signedBefore（比這筆早的已確認簽約）就看它；舊後台才退回看「這家有沒有簽過」
    const againH = close && x.result === '已簽約' && signedEarlier(x) ? '<p class="rmiss">⚠ 這家店之前已經簽過約（主管確認過），這筆是再一次簽約<span class="my">ဤဆိုင်သည် ယခင်က စာချုပ်ချုပ်ပြီးဖြစ်သည်（မန်နေဂျာ အတည်ပြုပြီး）၊ ဤတစ်ခုသည် ထပ်မံ စာချုပ်ချုပ်ခြင်း ဖြစ်သည်</span></p>' : '';
    // 上一季的結案還沒確認，農民已經開始種下一季：確認只算那一季
    const pastH = close && x.pastSeason ? (x.custEnded ? `<p class="sub">這是第 ${x.season} 季的結案，農民後來種的那一季也已經結案；確認只記下第 ${x.season} 季的結果<span class="my">ဤသည်မှာ စိုက်ရာသီ ${x.season} ၏ စာရင်းပိတ်မှု ဖြစ်သည်၊ လယ်သမား နောက်ပိုင်း စိုက်ခဲ့သည့် စိုက်ရာသီကိုလည်း စာရင်းပိတ်ပြီးဖြစ်သည် - အတည်ပြုလျှင် စိုက်ရာသီ ${x.season} ၏ ရလဒ်ကိုသာ မှတ်တမ်းတင်မည်</span></p>` : `<p class="sub">這是第 ${x.season} 季的結案，農民已經在種下一季；確認後，現在這一季照常<span class="my">ဤသည်မှာ စိုက်ရာသီ ${x.season} ၏ စာရင်းပိတ်မှု ဖြစ်သည်၊ လယ်သမားသည် နောက်စိုက်ရာသီကို စိုက်နေပြီ ဖြစ်သည် - အတည်ပြုပြီးနောက် ယခုစိုက်နေသည့် စိုက်ရာသီသည် ပုံမှန်အတိုင်း ဆက်ရှိမည်</span></p>`) : '';
    const reopenedH = close && x.reopened && !x.custDeleted ? '<p class="rmiss">⚠ 這筆之前確認過，總經理又重新打開了：要他繼續種就按「退回」，真的種完了再按「確認結案」<span class="my">⚠ ဤစာရင်းပိတ်မှုကို မန်နေဂျာက ယခင်က အတည်ပြုပြီးဖြစ်သော်လည်း အထွေထွေမန်နေဂျာက ပြန်ဖွင့်ထားသည် - ဤလယ်သမား ဆက်စိုက်မည်ဆိုလျှင် 「ပယ်ချ」 ကို နှိပ်ပါ၊ စိုက်ပျိုးမှု တကယ် ပြီးဆုံးသွားပြီဆိုမှသာ 「စာရင်းပိတ် အတည်ပြု」 ကို နှိပ်ပါ</span></p>' : '';
    const rej = R.rej === (close ? x.visitId : x.id) ? rejectPanel() : '';
    const sending = close ? !!state.closeSending : !!R.saving; // 送出途中不換張：換了，失敗的紅字會出現在別人的卡上，照著再按就按錯人（第29任，人性化 A4）
    // 結果寫在固定按鈕列裡、按鈕的正上方：原本在卡片最後面，卡片一長就被捲到看不到（第29任，人性化 A4）
    const msgLine = `<p class="closemsg ${msgClass(state.closeMsg)}" id="closeMsg" aria-live="polite">${esc(state.closeMsg || '')}</p>`;
    const btns = close ? `<div class="rbtns">${msgLine}`
      + `<button class="btn" type="button" data-rv="reject"${state.closeSending ? ' disabled' : ''}>退回（寫原因）<span class="my">ပယ်ချ（အကြောင်းရင်း ရေး）</span></button>`
      + `<button class="btn primary" type="button" data-rv="confirm" data-vid="${esc(x.visitId)}"${state.closeSending || !canConfirm(x) ? ' disabled' : ''}`
      + `>確認結案</button></div>`
      : `<div class="rbtns">${msgLine}<button class="btn" type="button" data-rv="ask"${sending ? ' disabled' : ''}>派任務追問<span class="my">မေးမြန်းရန် လုပ်ငန်း ပေး</span></button>`
        + `${x.seenBy ? '' : `<button class="btn primary" type="button" data-rv="seen"${sending ? ' disabled' : ''}>已看過<span class="my">ကြည့်ပြီး</span></button>`}</div>`;
    return `<div class="review" id="reviewCard"><div class="rtop"><button class="btn" type="button" data-rv="exit">← 回今天<span class="my">ယနေ့သို့ ပြန်</span></button><b>${pos}`
      + `</b><span><button class="btn" type="button" data-rv="prev" aria-label="上一筆／ယခင်တစ်ခု"${R.i && !sending ? '' : ' disabled'}>‹</button><button class="btn" type="button" data-rv="next" aria-label="下一筆／နောက်တစ်ခု"${R.i < items.length - 1 && !sending ? '' : ' disabled'}`
      + `>›</button></span></div>
      <div class="rcard">${head}${pastH}${cells}${ph}${swapsHtml(close ? photos.swaps : x.swaps)}${fl}${close ? '' : seenLineHtml(x)}${sum}${againH}${reopenedH}${missH}${goneH}<p class="sub"><a href="javascript:void 0" data-go="${esc(x.cid)}">看這位客戶的完整紀錄<span class="my">ဤဖောက်သည်၏ မှတ်တမ်း အပြည့်အစုံ ကြည့်ရန်</span></a></p>${rej}`
        + `</div>
      ${btns}</div>`;
  }
  /** 存好以後更新畫面。等的時候人已經到別的分頁打字、打開下拉選單，就只換紅點和客戶履歷：
      整頁重畫游標會跑掉，接著打的字進不去；打開的選單會自己關掉 */
  function repaintQuietly() {
    const typing = document.activeElement, detail = $('custDetail');
    const inPanel = !!typing && /^(INPUT|TEXTAREA|SELECT)$/.test(typing.tagName) && $('panel').contains(typing); // 回覆匯報、客戶履歷「✎ 改」的框沒有 id，不可以用 focusedInput 認
    if (state.tab === 'review' || !inPanel) { render(); return; }
    if (detail && !detail.contains(typing)) refreshCustDetail(); // 正在履歷裡改字：履歷也先不重畫，按「存」時會重畫
    paintNav7();
  }
  /** 手上還沒看的可疑拜訪都看完了，後台還有更舊的沒送來（一次最多 100 筆）：到今天頁時再拿一批。
      已經在重讀就不用再拿，那一份裡面就有 */
  function loadMoreDoubts() {
    if (state.data.susOlder && !suspiciousList().length && !state.loading) load(true);
  }
  /** 審核的結果：卡片還在就寫在按鈕上面；全部審完、回到今天頁時改用底部提示條（第29任，人性化 A4）。
      stay＝看完還要做事的（例：業務手機收不到，要請總經理換人），不可以幾秒就自己收掉 */
  function tellClose(text, stay) {
    state.closeMsg = text;
    state.closeStay = stay ? text : '';
    repaintQuietly();
    tellCloseLater(text, stay);
  }
  /** 「已看過」「改回還沒看」的結果：等的時候人可能已經去審結案、正在寫退回原因。
      那張卡跟這件事無關，只換按鈕上面那句，不整張重畫（重畫游標會跑掉，後面打的字進不去） */
  function tellSeen(text, id) {
    const reviewing = state.tab === 'review', here = reviewing && $('closeMsg'); // 審核卡按鈕上面那一行
    const line = here && state.review && state.review.kind === 'close' && here;
    const withClose = closeFailShown(), bad = isBadText(text), stay = stayShown();
    if (!redShown() && !state.closeSending) state.seenFails = {}; // 上一次的紅字已經收掉了（換張、離開、重讀）：從頭算。結案送出中那一行是空的，不算收掉
    if (bad) state.seenFails[id] = text;
    else delete state.seenFails[id];
    const lines = [withClose ? state.closeFail : '', ...Object.values(state.seenFails), stay ? state.closeStay : ''].filter(Boolean);
    if (!lines.length && !line) { tellClose(text); return; } // 沒有還要再按一次的：照舊講結果
    state.closeMsg = lines.length ? lines.join('\n') : text; // 還要再按一次的一件一行，別筆存好不可以蓋掉
    if (!line) { // 不在結案卡上
      repaintQuietly();
      if (reviewing) return; // 人在可疑拜訪卡上：按鈕上面那一行就寫著；按好的已經換下一張了
      if (bad) showTip(state.closeMsg);
      else if (!tipIsRed()) showTip(text); // 提示條上正寫著還要再按的紅字就不換掉
      return;
    }
    paintNav7();
    line.textContent = state.closeMsg; // 紅字還在、看過存好了：不用另外講（清單的數字已經換了）。用提示條會蓋住「送出退回」
    line.className = `closemsg ${msgClass(state.closeMsg)}`;
    const again = document.querySelector('[data-rv="rejsend"]');
    if (again && document.activeElement === again) showRejectAgain(); // 多了一行會把「送出退回」往下推；正在改退回原因的不動他的游標
    tellCloseLater(state.closeMsg, stay);
  }
  /** 那一行正寫著「看完還要做事」的那句，人還沒按過任何一顆 */
  const stayShown = () => !!state.closeStay && String(state.closeMsg).endsWith(state.closeStay);
  /** 「確認結案」「送出退回」沒送到的紅字還留著：那一件還沒處理，不可以被別的結果蓋掉 */
  const closeFailShown = () => !!state.closeFail && String(state.closeMsg).startsWith(state.closeFail);
  /** 按鈕上面那一行（今天頁最上面）正寫著還要再按一次的紅字：結案沒送到，或「已看過」「改回還沒看」沒存成（一筆拜訪一行） */
  function redShown() {
    if (closeFailShown()) return true;
    const seen = Object.values(state.seenFails || {});
    return !!seen.length && String(state.closeMsg).startsWith(seen.join('\n'));
  }
  function tellCloseLater(text, stay) {
    if (state.tab !== 'review') { showTip(text, { stay }); return; } // 送出途中點去看客戶紀錄、回今天，結果也看得到
    if (stay || isBadText(text)) return; // 留到換張、離開審核卡、按下一顆按鈕
    setTimeout(() => { if (state.tab === 'review' && state.closeMsg === text) clearClose(); }, TIP_OK_MS); // 成功的字留太久，會被看成是眼前這一張的
  }
  /** 按鈕上面那句收掉（不重畫整張卡，捲到哪裡不變） */
  function clearClose() {
    state.closeMsg = '';
    if ($('closeMsg')) $('closeMsg').textContent = '';
  }
  const closeWho = x => x.name || '客戶／ဖောက်သည် ' + (x.cid || '');
  /** 審核失敗的句子一定寫出是哪一位：等後台的時候可能已經離開那張卡 */
  function closeFailText(x, message) {
    return '⚠ ' + (message.indexOf(closeWho(x)) >= 0 ? message : sayWho(x, message));
  }
  /** 退回以後那句話的後半：原因業務手機看不看得到。他已經結案、簽約、在種下一季、被刪除的，手機不會收到；負責的業務沒有在用的帳號，要先換人 */
  function toldText(reply) {
    if (reply.noAccount) return byRole(['（負責的業務沒有在用的帳號，手機收不到。請到「資料管理」把這位客戶的「負責業務」換成別人，新的業務手機就會看到）', '（တာဝန်ခံ ဝန်ထမ်းတွင် လက်ရှိ ဖွင့်ထားသော အကောင့် မရှိ၍ ဤပယ်ချမှုသည် ဝန်ထမ်းဖုန်းသို့ ရောက်မည် မဟုတ်ပါ။ 「ဒေတာ စီမံခန့်ခွဲမှု」 တွင် ဤဖောက်သည်၏ 「တာဝန်ခံ ဝန်ထမ်း」 အဖြစ် အခြားဝန်ထမ်းတစ်ဦးကို ပြောင်းသတ်မှတ်ပေးပါ၊ ပြောင်းပြီးလျှင် တာဝန်ခံ ဝန်ထမ်းအသစ်က သူ၏ ဖုန်းတွင် ဤပယ်ချမှုကို မြင်ရမည်）'],
      ['（負責的業務沒有在用的帳號，手機收不到。請總經理到「資料管理」把這位客戶的「負責業務」換成別人，新的業務手機就會看到）', '（တာဝန်ခံ ဝန်ထမ်းတွင် လက်ရှိ ဖွင့်ထားသော အကောင့် မရှိ၍ ဤပယ်ချမှုသည် ဝန်ထမ်းဖုန်းသို့ ရောက်မည် မဟုတ်ပါ။ 「ဒေတာ စီမံခန့်ခွဲမှု」 တွင် ဤဖောက်သည်၏ 「တာဝန်ခံ ဝန်ထမ်း」 အဖြစ် အခြားဝန်ထမ်းတစ်ဦးကို ပြောင်းသတ်မှတ်ပေးရန် အထွေထွေမန်နေဂျာကို ပြောပါ၊ ပြောင်းပြီးလျှင် တာဝန်ခံ ဝန်ထမ်းအသစ်က သူ၏ ဖုန်းတွင် ဤပယ်ချမှုကို မြင်ရမည်）']);
    return reply.toPhone === false ? ['（這一筆業務手機收不到，要補資料請直接跟業務說）', '（ဤပယ်ချမှုသည် ဝန်ထမ်းဖုန်းသို့ ရောက်မည် မဟုတ်ပါ၊ အချက်အလက် ထပ်ဖြည့်ခိုင်းလိုလျှင် ဝန်ထမ်းကို တိုက်ရိုက် ပြောပါ）'] : ['（原因已傳給業務）', '（အကြောင်းရင်း ဝန်ထမ်းထံ ပို့ပြီး）'];
  }
  /** 我之前按的已經存好了（那次畫面說沒成功），這次改按另一顆 */
  const ownAnswerText = (name, ok) => `「${name}」你之前按的「${ok ? '退回' : '確認結案'}」已經存好了，這次按的「${ok ? '確認結案' : '退回'}」沒有存。`
    + '這一筆已經從清單拿掉，請到客戶履歷看清楚'
    + `／「${name}」 အတွက် သင် ယခင်က နှိပ်ခဲ့သော 「${ok ? 'ပယ်ချ' : BI['確認結案']}」 ကို စနစ်က သိမ်းပြီးသား ဖြစ်သည်၊ ယခုအကြိမ် နှိပ်လိုက်သော 「${ok ? BI['確認結案'] : 'ပယ်ချ'}」 ကိုတော့ စနစ်က မသိမ်းခဲ့ပါ။ သူ၏ စာရင်းပိတ်မှု ကတ်ကို စာရင်းမှ ဖယ်ရှားပြီးပြီ၊ ဖောက်သည် မှတ်တမ်းတွင် သေချာကြည့်ပါ`;
  /** 斷線：後台可能已經收到了。再按一次，後台認得這筆處理過（回 DONE_ALREADY），不會記兩次 */
  function closeOfflineText(x, ok) {
    const now = state.tab === 'review' && state.review ? reviewItems()[state.review.i] : null;
    return offlineText(now && now.visitId === x.visitId, ok ? ['確認結案', BI['確認結案']] : ['送出退回', 'ပယ်ချမှု ပေးပို့']);
  }
  /** here＝那顆按鈕還在眼前。已經離開了要講回到哪一位、按哪一顆，不然他會按到眼前這位的 */
  function offlineText(here, [btn, btnMy]) {
    const back = here ? '' : '回到這一位，';
    const my = back ? `ဆာဗာနှင့် ချိတ်ဆက်မရပါ၊ ရောက်မရောက် မသေချာပါ။ ဤဖောက်သည် မှတ်တမ်းသို့ ပြန်သွားပြီး 「${btnMy}」 ကို တစ်ကြိမ် ထပ်နှိပ်ပါ၊ လုပ်ဆောင်ပြီးသားဖြစ်ပါက ထပ်မမှတ်ပါ။` : `ဆာဗာနှင့် ချိတ်ဆက်မရပါ၊ ရောက်မရောက် မသေချာပါ။ 「${btnMy}」 ကို တစ်ကြိမ် ထပ်နှိပ်ပါ၊ လုပ်ဆောင်ပြီးသားဖြစ်ပါက ထပ်မမှတ်ပါ။`;
    return `連不上伺服器，不確定有沒有送到。請${back}再按一次「${btn}」，已經處理過的不會重複記／${my}`;
  }
  /** 「已看過」「改回還沒看」沒存成的句子 */
  function seenFailText(visit, answer, seen) {
    const here = seen ? inFront(visit.id) : !!$('panel').querySelector(`[data-unseen="${visit.id}"]`);
    const btn = seen ? ['已看過', 'ကြည့်ပြီး'] : ['改回還沒看', 'မကြည့်ရသေး အဖြစ် ပြန်ပြောင်း'];
    if (!here && answer.offline) return closeFailText(visit, offlineText(false, btn));
    return closeFailText(visit, !here && answer.code === 'CHANGED' ? swapSay('away').filter(Boolean).join('／') : plainMessage(answer));
  }
  /** 任務頁還有一段沒派出去的字，按「派任務追問」會換掉它 → 先問（第29任，人性化 A9） */
  function replaceTaskText() {
    const own = state.tf.text.trim();
    const zh = `任務頁還有一段沒派出去的字：\n「${own.length > 60 ? own.slice(0, 60) + '…' : own}」\n要換成追問這筆拜訪嗎？`
      + '換掉後那段字會不見，不能復原。\n想留著請按「取消」，先到「任務」把它派出去。';
    return biText(zh, `လုပ်ငန်း စာမျက်နှာတွင် မပို့ရသေးသည့် စာ ရှိနေသေးသည်။\nဤသွားရောက်မှုအကြောင်း မေးမြန်းရန် ပြောင်းမလား။ ပြောင်းလိုက်ပါက ထိုစာ ပျောက်သွားပြီး ပြန်ယူမရတော့ပါ။\nသိမ်းထားလိုပါက 「ပယ်ဖျက်」 ကို နှိပ်ပါ၊ 「လုပ်ငန်း」 သို့ အရင်သွားပြီး ပေးပို့လိုက်ပါ။`);
  }
  /** 這一筆的退回原因不用再留了（退回成功、或按取消） */
  const dropRejDraft = visitId => { if (state.rejDrafts) delete state.rejDrafts[visitId]; };
  /** 設計版 C：退回原因面板（常用原因可複選＋自己寫，至少一項） */
  const REJ_REASONS = ['價格不合理', '缺照片', '照片非現場', '位置不符', '資料不完整', '還在種', '選錯農民', '其他']; // 還在種、選錯農民：重新打開以後退回最常用的兩種
  function rejectPanel() {
    // 抓BUG第2輪 主管組4：送出途中畫面重畫（照片載完、切回分頁重讀），「送出退回」原本又能按 → 送出中（closeSending）一律停用
    // 第25任 審查⑤：勾選和說明照拜訪編號記在 state.rejDrafts，畫面重讀（切回來超過 10 分鐘、跨午夜）後照樣帶回，不會寫到一半就清空；
    //   記在審核卡外面：斷線後先去看客戶紀錄再回來，寫好的原因還在（第30任 整批審查）
    const R = state.review, dr = (state.rejDrafts || {})[R.rej] || { reasons: [], note: '' }, can = dr.reasons.length || dr.note.trim(); // 草稿跟著那一筆（換到別筆不帶過去）
    return `<fieldset class="rejpanel"><legend>退回原因（至少選一項或寫說明）<span class="my">ပယ်ချသည့် အကြောင်းရင်း（အနည်းဆုံး တစ်ခု ရွေးပါ သို့မဟုတ် စာရေးပါ）</span></legend>${REJ_REASONS.map(r => `<label class="rjc"><input type="checkbox" name="rj" value="${esc(r)}`
      + `"${dr.reasons.indexOf(r) >= 0 ? ' checked' : ''}> ${wordHtml(r)}</label>`).join('')}`
      + `
      <textarea id="rejNote" maxlength="300" placeholder="寫給業務看的說明（例：價格比市價低一半，請確認單位）／ဝန်ထမ်းဖတ်ရန် မှတ်ချက်ရေးပါ (ဥပမာ: ဈေးနှုန်းက ဈေးကွက်ဈေးထက် တစ်ဝက်နည်းနေသည်၊ ယူနစ်ကို ပြန်စစ်ပါ)">${esc(dr.note)}</textarea>
      <div class="rbtns"><button class="btn" type="button" data-rv="rejcancel"${state.closeSending ? ' disabled' : ''}>取消</button>`
        + `<button class="btn primary" type="button" data-rv="rejsend" data-vid="${esc(R.rej)}"${can && !state.closeSending ? '' : ' disabled'}`
        + `>送出退回<span class="my">ပယ်ချမှု ပေးပို့</span></button></div></fieldset>`;
  }
  /** 審核卡等後台的時候不能換張、不能派任務：換了，結果會寫在別人的卡上。存完整張卡重畫，按鈕會自己開回來；R.saving 由呼叫的人放開 */
  function holdReview(R) {
    R.saving = true;
    $('panel').querySelectorAll('[data-rv="prev"],[data-rv="next"],[data-rv="ask"],[data-rv="seen"]').forEach(other => { other.disabled = true; });
  }
  /** 「中文／緬文」兩半都寫上是哪一位：結果出來時，畫面上已經換成下一位了 */
  function sayWho(visit, text) {
    const halves = text.split('／');
    const my = halves.findIndex((half, i) => i > 0 && hasMy(half)); // 第一段固定是中文那半：看過的主管名字是緬文時，那半也有緬文字
    return halves.map((half, i) => (i === 0 ? `${closeWho(visit)}：${half}` : i === my ? `${closeWho(visit)} - ${half}` : half)).join('／');
  }
  /** 後台的錯誤訊息去掉開頭的 ⚠；沒有訊息的就是斷線，請他再按一次 */
  const plainMessage = answer => String(answer.message || SAVE_AGAIN_TEXT.join('／')).replace(/^⚠ /, '');
  /** 審核卡按「已看過」：後台存好才換下一張 */
  async function markThisSeen(btn, R, visit) {
    R.focusRv = '';
    // 剛換到這張 0.5 秒內的不收：連點兩下，第二下剛好落在下一張的「已看過」上，會把還沒看的那筆也標掉（抓BUG第26輪 主管6，第29任）
    if (R.saving || Date.now() - (R.movedAt || 0) < 500) return;
    holdReview(R);
    let answer;
    try { answer = await saveSeen(btn, visit.id, true, visit); } finally { R.saving = false; }
    const still = state.review === R && state.tab === 'review'; // 等的時候可能已經離開，或登出換人
    if (!state.data) return;
    if (answer.code === 'NOT_FOUND') { // 這筆剛被刪掉：留在畫面上怎麼按都不會過，拿掉換下一張
      const rest = list => (list || []).filter(one => one.id !== visit.id);
      setData({ visits: rest(state.data.visits), olderSus: rest(state.data.olderSus) });
      R.ids = R.ids.filter(id => id !== visit.id);
      R.movedAt = Date.now(); // 換成下一位了：連點的第二下不可以把他也標掉
      if (still && !reviewItems().length) { state.review = null; state.tab = 'today'; }
    }
    if (answer.code === 'CHANGED') applySwapped(answer);
    if (!answer.ok) {
      const left = !still && state.tab === 'today', text = seenFailText(visit, answer, true);
      if (answer.code === 'CHANGED' && inFront(visit.id)) state.swapNote = { id: visit.id, text };
      tellSeen(text, visit.id);
      if (left) loadMoreDoubts(); // 最後一張剛好被刪掉、人已經先回今天頁：也要去拿下一批
      return;
    }
    if (still) nextUnseen(R);
    const other = answer.seen && answer.seen.by !== state.data.name ? `${answer.seen.by} ${seenWhen(answer.seen.at)}`.trim() : '';
    tellSeen(sayWho(visit, other ? `${other} 已經看過了，不用再看／ဤမှတ်တမ်းကို ${other} က ကြည့်ပြီးပါပြီ၊ ထပ်ကြည့်ရန် မလိုပါ` : '已標「看過」／「ကြည့်ပြီး」 ဟု မှတ်ပြီး'), visit.id);
  }
  function bindReview() {
    const box = $('panel').querySelector ? $('panel').querySelector('#reviewCard') : null; if (!box) return; // 舊測試的假畫面沒有 querySelector
    const R = state.review, items = reviewItems(), x = items[R.i], close = R.kind === 'close';
    const go = d => {
      if (close ? state.closeSending : R.saving) return; // 等後台回來：滑動、上一筆、下一筆都先不換張
      R.keep = null; // 自己換張：不再跟著剛剛那筆
      R.i = Math.max(0, Math.min(items.length - 1, R.i + d));
      R.rej = null;
      state.closeMsg = '';
      render();
      window.scrollTo(0, 0);
    };
    // 用按鈕換卡、標看過、按退回後整頁重畫：焦點放回新卡的同一顆按鈕（退回放第一個原因），不掉到整頁（第26輪 主管7）
    if (R.focusRv) {
      const want = R.focusRv;
      R.focusRv = '';
      const other = { prev: 'next', next: 'prev' }[want];
      const target = want === 'reject' ? box.querySelector('input[name=rj]') : box.querySelector(`[data-rv="${want}"]:not([disabled])`);
      // 翻到第一張／最後一張時那顆停用：改放反方向那顆，再不行放卡片本身——不能放到卡片第一顆「← 回今天」，再按 Enter 就整個離開審核（獨立審查抓到）
      const fallback = (other && box.querySelector(`[data-rv="${other}"]:not([disabled])`)) || box;
      if (fallback === box) box.tabIndex = -1;
      (target || fallback).focus();
    }
    let from = null; // 左右滑動切換：要明顯是橫的、只用一根手指，往下捲時手指斜一點不會跳到別張（第30任，抓BUG第30輪）
    box.addEventListener('touchstart', e => { from = e.touches.length > 1 ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY }; }, { passive: true });
    box.addEventListener('touchend', e => {
      if (!from) return;
      const end = e.changedTouches[0], dx = end.clientX - from.x, dy = end.clientY - from.y;
      from = null;
      if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy) && !R.rej) go(dx < 0 ? 1 : -1);
    });
    const rp = box.querySelector('.rejpanel');
    if (rp) {
      const upd = () => {
        const draft = { reasons: [...rp.querySelectorAll('input[name=rj]:checked')].map(i => i.value), note: $('rejNote').value }; // 第25任 審查⑤：記下草稿
        state.rejDrafts = Object.assign({}, state.rejDrafts, { [R.rej]: draft });
        // 抓BUG第3輪 主管組3：送出途中再勾原因，原本又能按「送出退回」（送兩次）→ 送出中一律停用
        rp.querySelector('[data-rv="rejsend"]').disabled = !(draft.reasons.length || draft.note.trim()) || !!state.closeSending;
      };
      rp.addEventListener('change', upd); $('rejNote').addEventListener('input', upd);
    }
    box.querySelectorAll('[data-big]').forEach(b => b.addEventListener('click', () => { const src = state.photos[b.dataset.big]; if (src) showBig(src); }));
    box.querySelectorAll('[data-rv]').forEach(b => b.addEventListener('click', async () => {
      const a = b.dataset.rv;
      if (a === 'exit') { state.review = null; state.tab = 'today'; state.closeMsg = ''; render(); return; }
      if (a === 'prev' || a === 'next' || a === 'seen' || a === 'reject') R.focusRv = a;
      if (a === 'prev') return go(-1);
      if (a === 'next') return go(1);
      if (a === 'seen') { markThisSeen(b, R, x); return; }
      // 第26任 低風險修正3①：原本一按就標「看過」→ 盤商、種子商（任務只能派給農民）或已結束的客戶派不出去，這筆可疑拜訪卻已經從清單消失；
      //   改成：派不了就留在清單、寫原因；派得了就帶到任務頁，任務真的派出去才標「看過」
      if (a === 'ask') {
        const cu = (state.data.customers || []).find(c => c.id === x.cid);
        if (!cu || cu.status === '已結束') { // 農民、盤商、種子商都可以追問；找不到人、已經結案的才派不了
          const my = cu ? `ဤဖောက်သည်သည် စာရင်းပိတ်ပြီး ဖြစ်ပါသည်၊ လက်ရှိ ဆက်သွယ်နေသော ဖောက်သည်များအတွက်သာ လုပ်ငန်း ပေးနိုင်ပါသည်။ ${x.staff || BI['業務']} ကို တိုက်ရိုက် ဆက်သွယ်ပါ (ဤမှတ်တမ်းကို စာရင်းတွင် ဆက်ထားပါမည်)။` : `ဤဖောက်သည်ကို စာရင်းတွင် ရှာမတွေ့ပါ၊ လက်ရှိ ဆက်သွယ်နေသော ဖောက်သည်များအတွက်သာ လုပ်ငန်း ပေးနိုင်ပါသည်။ ${x.staff || BI['業務']} ကို တိုက်ရိုက် ဆက်သွယ်ပါ (ဤမှတ်တမ်းကို စာရင်းတွင် ဆက်ထားပါမည်)။`;
          tellClose(`⚠ ${cu ? '這位客戶已結案' : '找不到這位客戶'}，任務只能派給往來中的客戶；請直接聯絡 ${x.staff || '業務'}（這筆先留在清單）／${my}`);
          return;
        }
        const s = (state.data.staffList || []).find(y => y.name === x.staff);
        // 抓BUG第2輪 主管組2：拜訪的業務沒有啟用中的帳號（停用、離職、名字對不上）→ 原本帶到任務頁時選單沒選到人，瀏覽器預設第一位，按送出就派給別人。改成派不了就留在清單、寫原因（緬文待譯 D13）
        if (!s) {
          const who = x.staff || '這位業務', whoMy = x.staff || 'ဤဝန်ထမ်း';
          tellClose(`⚠ ${who} 沒有啟用中的業務帳號，任務派不出去；請直接聯絡，或到任務頁自己選業務（這筆先留在清單）`
            + `／${whoMy} တွင် ဖွင့်ထားသော ဝန်ထမ်းအကောင့် မရှိ၍ လုပ်ငန်း ပေးပို့၍ မရပါ၊ တိုက်ရိုက် ဆက်သွယ်ပါ သို့မဟုတ် လုပ်ငန်း စာမျက်နှာတွင် ဝန်ထမ်းကို ကိုယ်တိုင် ရွေးပါ`
            + '（ဤတစ်ခုကို စာရင်းထဲတွင် ခေတ္တထားမည်）'); // 緬文照譯稿 D13
          return;
        }
        const preset = askPreset(x);
        if (hasOwnTask() && state.tf.text !== preset && !confirm(replaceTaskText())) return;
        const before = state.tf || {}; // 同一筆追問上次斷線、還不知道有沒有派到：送出代號帶著，再派才不會變兩條（第30任 整批審查）
        state.tf = { staff: s.account, cid: x.cid, text: preset, preset, seenVid: x.id, askStaff: s.account, askCid: x.cid, askSwaps: swapCount(x) };
        if (before.asked && before.asked.ridKey === taskContent(state.tf)) state.tf.asked = before.asked;
        keepTaskDraft(); // 換掉的那段，暫存和「已經放回來了」那行也拿掉
        state.review = null;
        state.tab = 'tasks';
        render();
        return; }
      // 改按別顆：上一次「請再按一次…」的紅字先收掉，不然退回到一半，紅字還指著確認結案（第29任，人性化 A4）
      if (a === 'reject') { R.rej = x.visitId; state.closeMsg = ''; render(); return; }
      if (a === 'rejcancel') { R.rej = null; dropRejDraft(x.visitId); state.closeMsg = ''; render(); return; }
      if (a === 'confirm' || a === 'rejsend') {
        const ok = a === 'confirm', v = closingVisit(x), miss = ok ? closeMissing(x, v) : [];
        if (ok && !confirm(relabelStr(confirmText(x, miss)))) return; // 抓BUG第8輪 主管組3：確認視窗不在畫面裡，換字要自己做
        const reasons = ok ? [] : [...box.querySelectorAll('input[name=rj]:checked')].map(i => i.value), note = ok ? '' : $('rejNote').value.trim();
        box.querySelectorAll('[data-rv]').forEach(y => { y.disabled = true; });
        if (!redShown()) state.seenFails = {}; // 那一行還寫著的「已看過」「改回還沒看」沒存成先記著，沒送到時接回去
        clearClose();
        state.closeSending = x.visitId;
        R.keep = x.visitId; // 第15輪 主管1：換新清單後先找回這一筆（失敗時留在同一家，成功時它不在了才往下一筆）
        let r;
        const payload = Object.assign({ action: 'closeDecide', visitId: x.visitId, decision: ok ? 'confirm' : 'reject' }, ok ? {} : { reasons, note }, { fixNo: x.fix ? x.fix.n : 0 });
        const mark = x.visitId + (ok ? ' 確認' : ' 退回');
        try { r = await withBusy(b, ok ? '正在確認結案…' : '正在退回…', () => api(payload)); } catch (e) {
          r = { ok: false, offline: true, message: closeOfflineText(x, ok) };
        } finally { state.closeSending = null; }
        if (r.offline || r.code === 'BAD_RESPONSE') state.closeUnsure = mark; // 這一次可能已經送到了
        // 抓BUG第2輪 主管組3：後台回「已處理過」時原本一律當成功、說「別人處理過了」→ 別人做的跟我相反（我退回、他已確認）也看不出來。
        //   後台有帶 state（已確認／已退回）：跟我這次要做的一樣才當成功；不一樣就寫出實際結果、不跳下一筆（緬文待譯 D14）
        // 總經理按錯「重新打開」、又確認回來的：後台寫的還是原本確認的人，要看自己剛才有沒有按過「確認結案」
        const backAsWas = !!r && x.reopened && r.state === '已確認' && state.closeUnsure === x.visitId + ' 確認';
        const byMe = backAsWas || (!!r && !!r.by && r.by === state.data.name);
        if (r && r.code === 'DONE_ALREADY') r = !r.state || r.state === (ok ? '已確認' : '已退回') ? Object.assign({}, r, { ok: true, already: true })
          : byMe ? Object.assign({}, r, { message: ownAnswerText(x.name, ok) })
          // 抓BUG第3輪 主管組2：那筆已不在清單，畫面會換成下一筆 → 訊息只寫「這筆」會被看成眼前那筆；改成寫出是哪一位、已從清單移除（緬文待譯 D14 改這句）
          : Object.assign({}, r, { message: `「${x.name}」已經被別人「${r.state}」，跟你這次要做的（${ok ? '確認結案' : '退回'}）不一樣，已從清單移除；請到客戶履歷看清楚`
            + `／「${x.name}」 ကို အခြားသူက 「${wordMy(r.state) || r.state}」 လုပ်ပြီးဖြစ်၍ ယခု သင်လုပ်မည့်（${ok ? BI['確認結案'] : 'ပယ်ချ'}）နှင့် မတူသောကြောင့် စာရင်းမှ ဖယ်ရှားပြီးပြီ၊ ဖောက်သည် မှတ်တမ်းတွင် သေချာကြည့်ပါ` }); // 緬文照譯稿 D14
        // 抓BUG第20輪 主管1（第29任）：拜訪被刪掉的結案，後台帶回的新清單已經沒有它，畫面會換成下一家 →
        //   訊息原本只寫「這筆…不要的話按退回」，主管照著按，退掉的是下一家。改成寫出是哪一家、已從清單移除（新字待譯 J11）
        if (r && r.code === 'VISIT_DELETED' && r.custDeleted) r = Object.assign({}, r, { message: `「${x.name}」：${r.message}` });
        else if (r && r.code === 'VISIT_DELETED') r = Object.assign({}, r, { message: byRole(`「${x.name}」這筆結案的拜訪已經被刪除（資料管理），沒有確認；請按退回，或先到資料管理還原那筆拜訪再確認／「${x.name}」၏ ဤစာရင်းပိတ်မှု သွားရောက်မှုကို ဖျက်လိုက်ပြီးဖြစ်၍（ဒေတာ စီမံခန့်ခွဲမှု）အတည်မပြုရသေးပါ；ပယ်ချ ကိုနှိပ်ပါ သို့မဟုတ် ဒေတာ စီမံခန့်ခွဲမှုတွင် ထိုသွားရောက်မှုကို ဦးစွာ ပြန်ယူပြီးမှ အတည်ပြုပါ`,
          `「${x.name}」這筆結案的拜訪已經被刪除，沒有確認；請按退回，要留著請總經理還原那筆拜訪／「${x.name}」 - ဤစာရင်းပိတ်မှု၏ သွားရောက်မှုကို ဖျက်ထားပြီးဖြစ်၍ အတည်ပြု၍ မရပါ၊ 「ပယ်ချ」 ကို နှိပ်ပါ၊ သို့မဟုတ် ဆက်ထားလိုလျှင် ထိုသွားရောက်မှုကို ပြန်ယူပေးရန် အထွေထွေမန်နေဂျာကို ပြောပါ`) });
        if (r.closings) setData({ closings: r.closings });
        // 退回失敗、這筆還在清單裡：原因面板照樣開著，勾好的原因和說明留著，直接再按一次就好（第29任，人性化 A4）
        //   改按「確認結案」的就收起來（勾好的原因還記著，再按「退回」會帶回來）
        if (r.ok || ok || !reviewItems().some(item => item.visitId === x.visitId)) R.rej = null;
        if (r.ok) {
          dropRejDraft(x.visitId);
          // 後台有帶是誰處理的（by）：斷線那一次其實沒送到、是別的主管退回的，不能說「剛剛已經送到」，我寫的原因沒有傳出去（第30任，抓BUG第30輪）
          // 斷線、Google 回錯誤頁以後再按一次，後台說處理過了：是自己剛剛那一次送到的，不要說成「別人」
          const mine = r.already && (byMe || (r.by === undefined && state.closeUnsure === mark)), sent = mine ? '（剛剛已經送到，沒有重複記）' : '', sentMy = mine ? '(စောစောက ပေးပို့ပြီးပါပြီ၊ ထပ်မမှတ်ပါ)' : '';
          const doneText = r.already && !mine ? '這筆別人已經處理過了，跳下一筆／ဤတစ်ခုကို အခြားသူ လုပ်ဆောင်ပြီးပါပြီ၊ နောက်တစ်ခုသို့ ကျော်မည်' : ok ? `已確認結案：${x.name}${sent}／စာရင်းပိတ်မှု အတည်ပြုပြီး：${x.name}${sentMy}` : `已退回：${x.name}${sent}`
            + `${toldText(r)[0]}／ပယ်ချပြီး：${x.name}${sentMy}${toldText(r)[1]}`;
          if (state.closeUnsure === mark) state.closeUnsure = '';
          state.closeMsgSeq = state.loadSeq + 1;
          tellClose(doneText, !ok && r.toPhone === false && (!r.already || mine));
          load();
          return;
        } // closeMsgSeq：緊接著的重讀不清掉訊息（同舊清單 0.4.88 低7）
        const seenLeft = state.seenFails; // 「已看過」「改回還沒看」沒存成的還沒處理：接在下面，不可以被換掉
        state.closeFail = closeFailText(x, r.message || '處理失敗／မအောင်မြင်ပါ');
        state.seenFails = seenLeft;
        tellClose([state.closeFail, ...Object.values(seenLeft)].join('\n'));
        if (!ok) showRejectAgain(); // 按確認結案失敗時不能把焦點放過去：再按 Enter 就把這筆退回了
        // 第14輪 主管2：失敗但後台帶了新的待確認清單 → 整份也重讀一次，客戶資料、拜訪清單跟結案清單說法一致（成功那條本來就會重讀）
        if (r.closings) { state.closeMsgSeq = state.loadSeq + 1; load(); }
      }
    }));
  }
  /** 退回失敗：整張卡重畫後會捲回最上面，把「送出退回」捲回眼前，直接再按一次就好（第29任，人性化 A4） */
  function showRejectAgain() {
    const again = document.querySelector('[data-rv="rejsend"]');
    if (!again || !again.scrollIntoView) return;
    again.scrollIntoView({ block: 'center' });
    again.focus({ preventScroll: true });
  }
  /* 手機返回鍵：先關大圖、再回上一個分頁，不要直接離開主管頁（原本審到一半按返回，勾好的退回原因就不見；第30任，抓BUG第30輪）。
     做法：換分頁、開大圖時各墊一格瀏覽紀錄，farmTab＝那一格在看哪個分頁 */
  const canStepBack = () => typeof history !== 'undefined' && typeof history.pushState === 'function';
  let pageNoted = false, steppingBack = false, closingBig = false;
  function notePage() {
    if (!canStepBack() || steppingBack) return;
    if (!pageNoted) history.replaceState({ farmTab: state.tab }, '');
    else if ((history.state || {}).farmTab !== state.tab) history.pushState({ farmTab: state.tab }, '');
    pageNoted = true;
  }
  function onStepBack(ev) {
    if (closingBig) { closingBig = false; return; } // 點一下關大圖時自己退的那一格，不是人按的
    const big = $('bigPhoto');
    if (big && !big.hidden) { hideBig(big); return; }
    const want = (ev.state || {}).farmTab || 'today';
    const tab = want === 'review' && !state.review ? 'today' : want; // 已經離開的審核卡不重開
    // 審核完回到「今天」、或已經登出：那一格跟現在的畫面一樣，再往回一格，不然要按好幾下才有反應（第30任，抓BUG第31輪）
    if (!state.data || tab === state.tab) { history.back(); return; }
    state.tab = tab;
    if (tab !== 'review') state.review = null;
    steppingBack = true;
    try { render(); } finally { steppingBack = false; }
    window.scrollTo(0, 0);
  }
  let bigTurn = 0; // 大圖打開過幾次。讀比較慢的那張晚到時，看得出主管已經點了別張
  /** 照片大圖。note 有給就寫在圖上面（例：「照片 3：換掉的那張」），主管才不會當成現在的照片 */
  function showBig(src, note) {
    bigTurn++;
    if (canStepBack() && !(history.state || {}).big) history.pushState({ farmTab: state.tab, big: true }, '');
    let d = document.getElementById('bigPhoto');
    if (!d) {
      d = document.createElement('div');
      d.id = 'bigPhoto';
      d.className = 'bigphoto';
      d.setAttribute('role', 'dialog');
      d.setAttribute('aria-label', '照片大圖／ဓာတ်ပုံ အကြီး');
      d.tabIndex = -1;
      d.addEventListener('click', () => hideBig(d));
      // 鍵盤：Esc 關掉；Tab 不讓焦點跑到黑幕後面，留在「另存檔案」（抓BUG第21輪 主管1，第29任）
      d.addEventListener('keydown', ev => {
        if (ev.key === 'Escape') { ev.preventDefault(); hideBig(d); return; }
        if (ev.key !== 'Tab') return;
        ev.preventDefault();
        const save = d.querySelector('[data-bigsave]');
        if (save) save.focus();
      });
      document.body.appendChild(d);
    }
    bigOpener = document.activeElement; // 關掉後焦點回到打開它的那格照片
    // 大圖開著時畫面可能重畫（自動重讀），舊的那格就不在了 → 也記照片編號，關掉時找新畫出來的那格（抓BUG第22輪 主管2，第29任）
    const from = (bigOpener && bigOpener.dataset) || {};
    bigOpenerPhoto = from.big || from.photo || from.oldphoto || '';
    d.innerHTML = `${note ? `<b class="bignote">${note}</b>` : ''}<img src="${src}" alt="照片大圖／ဓာတ်ပုံ အကြီး"><span class="sub">點一下關閉<span class="my">ပိတ်ရန် တစ်ချက်နှိပ်ပါ</span></span>`
      + `<a class="btn" data-bigsave href="${src}" download="${bigFileName(src)}">另存檔案<span class="my">ဖိုင်သိမ်းရန်</span></a>`; // 第28任 董事長「上傳的圖片…可以另存檔案」
    d.querySelector('[data-bigsave]').addEventListener('click', ev => ev.stopPropagation()); // 按存檔不要順便關掉大圖
    d.hidden = false;
    d.focus();
  }
  /* 大圖關掉：焦點還給打開它的那格照片（原本掉到整頁最上面，只用鍵盤的人要從頭 Tab 回來；抓BUG第21輪 主管1，第29任） */
  let bigOpener = null, bigOpenerPhoto = '';
  function hideBig(d) {
    d.hidden = true;
    if (canStepBack() && (history.state || {}).big) { closingBig = true; history.back(); } // 點一下關掉的：墊的那一格也收掉
    let back = bigOpener;
    if (!(back && back.isConnected) && bigOpenerPhoto) {
      const id = CSS.escape(bigOpenerPhoto);
      back = document.querySelector(`[data-big="${id}"], [data-photo="${id}"], [data-oldphoto="${id}"]`);
    }
    bigOpener = null;
    bigOpenerPhoto = '';
    if (back && back.isConnected && typeof back.focus === 'function') back.focus();
  }
  /** 存檔用的檔名：照片_年月日時分秒.jpg（副檔名照圖片格式：png、webp 照實，其他當 jpg） */
  function bigFileName(src) {
    const ext = (/^data:image\/(png|webp)/.exec(String(src || '')) || [])[1] || 'jpg';
    const t = new Date(), two = n => String(n).padStart(2, '0');
    return '照片_' + t.getFullYear() + two(t.getMonth() + 1) + two(t.getDate()) + two(t.getHours()) + two(t.getMinutes()) + two(t.getSeconds()) + '.' + ext;
  }
  /* ───── 業務自己換過的照片（董事長 2026-12-24「拍錯照片可以自行更改」）─────
     照片下面寫哪一張、幾點換的，按「看換掉的那張」才去拿原本那張。審核卡、拜訪卡片、客戶履歷都用這一段。
     後台只有換過的拜訪才帶 swaps：[{ no 第幾張, at 幾點換的, old 原本那張的檔 }]；old 是空的＝上傳以前就在手機換好，原本那張沒有傳上來 */
  /** 中文、緬文。緬文空的在等譯稿，先只寫中文 */
  const SWAP_TEXT = {
    line: ['照片 {no} 換過（{when}）', 'ဓာတ်ပုံ {no} ကို အစားထိုးထားသည်（{when}）'],
    look: ['看換掉的那張', 'အစားမထိုးမီက မူလပုံ ကြည့်ရန်'],
    none: ['上傳以前就換的，原本那張沒有傳上來', 'မတင်မီကတည်းက အစားထိုးထား၍ မူလပုံကို တင်မထားပါ'],
    more: ['更早還換過 {count} 次', 'ယခင်ကလည်း {count} ကြိမ် အစားထိုးခဲ့သေးသည်'],
    big: ['照片 {no}：換掉的那張', 'ဓာတ်ပုံ {no} - အစားမထိုးမီက မူလပုံ'],
    flag: ['第 {no} 張原本的照片有疑問，業務換掉了', 'ပုံ {no} ၏ သံသယရှိဖွယ် မူလပုံကို ဝန်ထမ်းက အစားထိုးထားသည်'],
    away: ['照片剛剛被業務換過，還沒有標成看過。請回到這一位，看過新的照片再按一次「已看過」', 'ဓာတ်ပုံကို ဝန်ထမ်းက ယခုလေးတင် အစားထိုးလိုက်၍ စနစ်က 「ကြည့်ပြီး」 ဟု မမှတ်ရသေးပါ။ ထိုဖောက်သည်၏ ကတ်သို့ ပြန်သွားပြီး ပုံသစ်ကို ကြည့်ပါ၊ ပြီးမှ 「ကြည့်ပြီး」 ကို ထပ်နှိပ်ပါ']
  };
  const SWAPS_SHOWN = 3; // 一筆最多可以換 30 次：只列最近幾次，其他收起來，不然警示和按鈕會被推到很下面
  const swapSay = (key, values) => SWAP_TEXT[key].map(text => text.replace(/\{(\w+)\}/g, (all, name) => values[name]));
  const swapCount = visit => ((visit && visit.swaps) || []).length;
  function swapLineHtml(swap) {
    const look = `<button class="btn" type="button" data-oldphoto="${esc(swap.old)}" data-no="${esc(swap.no)}">${biHtml(...swapSay('look'))}</button><span class="err" aria-live="polite"></span>`;
    return `<p>${biHtml(...swapSay('line', { no: swap.no, when: seenWhen(swap.at) }))} ${swap.old ? look : `<span>${biHtml(...swapSay('none'))}</span>`}</p>`;
  }
  function swapsHtml(swaps) {
    const lines = (swaps || []).map(swapLineHtml);
    if (!lines.length) return '';
    const early = lines.splice(0, Math.max(0, lines.length - SWAPS_SHOWN));
    const folded = early.length ? `<details><summary>${biHtml(...swapSay('more', { count: early.length }))}</summary>${early.join('')}</details>` : '';
    return `<div class="sub swapline">${folded}${lines.join('')}</div>`;
  }
  /** 按「看換掉的那張」。等的時候已經離開、換到別張卡，或又點開別張照片，就不要突然跳出大圖；讀不到，原因寫在按鈕旁邊 */
  async function showOldPhoto(btn) {
    const id = btn.dataset.oldphoto, turn = ++bigTurn;
    const answer = await withBusy(btn, '讀取中…', () => getPhoto(id));
    const here = btn.isConnected ? btn : $('panel').querySelector(`[data-oldphoto="${CSS.escape(id)}"]`); // 等的時候畫面重畫過，按鈕是新的那一顆
    if (!here) return; // 已經去別的地方了
    here.parentNode.querySelector('.err').textContent = state.photos[id] ? '' : ` ${answer.message}`;
    if (!state.photos[id] || turn !== bigTurn) return;
    here.focus({ preventScroll: true }); // 大圖關掉時，焦點回到這顆按鈕
    showBig(state.photos[id], biHtml(...swapSay('big', { no: here.dataset.no })));
  }
  /* ───── 設計版 D：最新拜訪改精簡卡片（一行標題、有問題才出現警示、縮圖一列、摘要 3 行、展開看全部） ───── */
  /** 最新拜訪卡片的縮圖：一般拜訪照舊一排最多 4 張；對照農民分兩邊，各最多 2 張（第28任 2026-11-22 老闆「要分」） */
  function vcardThumbsHtml(v, ph) {
    const thumb = id => `<span class="vthumb lazy" data-lazyphoto="${esc(id)}"></span>`;
    const s = cmpSidesOf(v);
    if (!s) return ph.length ? `<div class="vthumbs">${ph.map(thumb).join('')}</div>` : '';
    if (!s.own.photos.length && !s.cmp.photos.length) return ''; // 兩邊都沒照片不畫兩個空框，同一般拜訪（抓BUG第19輪 主管3，第29任）
    const col = (title, side) => `<div class="cmpcol"><h4>${title}</h4>${side.photos.length ? `<div class="vthumbs">${side.photos.slice(0, 2).map(p => thumb(p.id)).join('')}</div>` : ''}</div>`;
    return `<div class="cmp2">${col('公司內部<span class="my">ကုမ္ပဏီအတွင်းပိုင်း</span>', s.own)}${col('對照組<span class="my">နှိုင်းယှဉ်အုပ်စု</span>', s.cmp)}</div>`;
  }
  /* 拜訪卡片沒有緬文整理時，展開內容放業務自己打的原文（第30任 2026-12-15，董事長附截圖「拜訪卡片只有中文」）。
     緬文整理是後台請 Gemini 順便寫的，試算表一半多是空的；業務打的字多半就是緬文，放上來緬甸主管就看得懂，不另外叫 AI 翻譯、不花錢。
     摘要、問題、下一步只要有一項有中文卻沒有緬文版，就放原文；緬文整理完整就照舊只放緬文版。
     原文太長只放前面一段（最多 ORIG_MAX_LINES 行、ORIG_MAX_CHARS 字），後面接「看這位客戶的完整紀錄」（客戶履歷有全文），卡片才不會被撐得很長 */
  const ORIG_MAX_CHARS = 200, ORIG_MAX_LINES = 6;
  function lacksMyVersion(visit) {
    if (!visit.my) return true;
    return ['summary', 'issue', 'next'].some(key => String(visit[key] || '').trim() && !myVersionOf(visit, key));
  }
  /** 緬文的母音、聲調、疊字記號接在前一個字母後面，切字時要跟著留下來（例：子音和後面的母音符號是同一個字，不能只留子音、把母音切掉）；用字元代碼判斷，見 AGENTS.md 已知的坑 */
  const joinsLetterBefore = code => (code >= 0x102b && code <= 0x103e) || (code >= 0x1056 && code <= 0x1059);
  function cutLetters(letters, at) {
    let end = at;
    while (end < letters.length && (joinsLetterBefore(letters[end].charCodeAt(0)) || letters[end - 1].charCodeAt(0) === 0x1039)) end++;
    return letters.slice(0, end).join('');
  }
  /** 原文取前面一段：整行整行拿，字數用完的那一行從中間切。回 text（放得下的那一段）和 cut（後面還有沒放的） */
  function shortTyped(text) {
    const kept = [];
    let room = ORIG_MAX_CHARS;
    for (const line of text.split('\n')) {
      if (kept.length >= ORIG_MAX_LINES || room <= 0) break;
      const letters = Array.from(line);
      const piece = letters.length <= room ? line : cutTypedLine(line, room, !kept.length);
      if (piece !== null) kept.push(piece);
      room -= letters.length;
    }
    const part = kept.join('\n');
    return { text: part, cut: part !== text };
  }
  /** 一行放不下、要從中間切。切點落在程式自己加的標題裡（例：「【別間公司：Acme】（照片 3）」切成「【別間公司」），
      標題就認不出來，畫面只印中文半截、沒有緬文 → 這一行整行不放（回 null，前一行後面照樣接「…」）；
      第一行就這樣（前面什麼都還沒放），整個標題留下，不然框裡只剩「…」（第30任，審查員 R3） */
  function cutTypedLine(line, room, isFirst) {
    const letters = Array.from(line), head = typedHeadOf(line);
    const lettersBefore = at => Array.from(line.slice(0, at)).length; // 字串位置換成第幾個字（表情符號一個字佔兩個位置）
    if (!head || room <= lettersBefore(head.start) || room >= lettersBefore(head.end)) return cutLetters(letters, room);
    return isFirst ? letters.slice(0, lettersBefore(head.end)).join('') : null;
  }
  /** 卡片展開內容裡的「打字內容」：業務原文（緬文整理完整、或業務沒打字就不放） */
  function vcardTypedHtml(visit) {
    const text = String(visit.text || '').trim();
    if (!text || !lacksMyVersion(visit)) return '';
    const part = shortTyped(text);
    const whole = part.cut ? `<a href="javascript:void 0" data-go="${esc(visit.cid)}">看這位客戶的完整紀錄<span class="my">ဤဖောက်သည်၏ မှတ်တမ်း အပြည့်အစုံ ကြည့်ရန်</span></a>` : '';
    return `<div class="vorig"><span class="sub">打字內容<span class="my">ရိုက်ထားသော စာ</span></span>`
      + `<p class="pre" data-nomyfix>${typedHtml(part.text)}${part.cut ? '…' : ''}</p>${whole}</div>`;
  }
  function vcard(v) {
    const f = flagsOf(v), ph = (v.photos || []).slice(0, 4);
    const chk = String(v.check || '').split('｜').map(s => s.trim()).filter(Boolean);
    // 摘要中文只放在 <summary>（打開時整段顯示，見 boss.html .vmore[open]）；展開內容不再放第二次，只放緬文版（第30任 2026-12-15 董事長「摘要出現兩次」）
    const more = [
      v.summary ? myLineText(v, 'summary') : '', vcardTypedHtml(v),
      v.issue ? `<p class="sub">問題／ပြဿနာ：${esc(v.issue)}</p>${myLineText(v, 'issue')}` : '', v.next ? `<p class="sub">下一步／နောက်တစ်ဆင့်：${esc(v.next)}</p>${myLineText(v, 'next')}` : '',
      chk.length ? `<ul class="sub chk">${chk.map(c => `<li>${biHtml(c, checkMy(c))}</li>`).join('')}</ul>` : '',
      v.closing ? `<p class="sub">${biHtml(v.closing, closingMy(v.closing))}</p>` : '', v.prices ? `<p class="sub pre">價格／ဈေးနှုန်း：${biHtml(v.prices, pricesMy(v.prices, cropMyOr))}</p>` : '',
      v.plantFail ? `<p>${plantFailTag(v)}</p>` : '',
      v.noMeet ? `<p><span class="pill p-yel">沒拜訪<span class="my">မသွားဖြစ်ပါ</span></span> <span class="sub">${biHtml(v.noMeet, noMeetMy(v.noMeet))}</span></p>` : '',
      v.summary ? '' : errDetail(v),
      v.nav ? `<p><a href="${esc(v.nav)}" target="_blank" rel="noopener">導航 ↗</a></p>` : '', soundBtns(v)].join('');
    return `<li class="vcard${f.length ? ' hasflag' : ''}"><div class="vh">${catPill(v)}<b><a href="javascript:void 0" data-go="${esc(v.cid)}">${esc(v.name)}</a></b><span class="sub">・${staffTag(v.staff)}`
      + `${isTestStaff(v.staff) ? '（測試／စမ်းသပ်）' : ''}・${esc(v.time.slice(5, 16))}</span></div>
      ${f.length ? `<div class="flags">${f.map(x => `${flagHtml(x)}`).join('')}</div>` : ''}
      ${seenLineHtml(v)}${vcardThumbsHtml(v, ph)}${swapsHtml(v.swaps)}
      <details class="vmore" data-vid="${esc(v.id)}"${state.openCards && state.openCards[v.id] ? ' open' : ''}><summary class="vsum">${v.summary ? esc(v.summary) : `<span class="sub">${esc(noSummaryText(v))}</span>`}`
        + ` <span class="vexp">展開<span class="my">ချဲ့ကြည့်</span></span></summary>${more}</details></li>`; // 點摘要本身就展開（不另佔一行）
  }
  const VISIT_PAGE = 15; // 拜訪卡片一次列幾筆，按一次「再看」多這麼多
  const cardsShown = () => Math.max(VISIT_PAGE, Number(state.cardMax) || 0);
  /** 後台一次只給最近 500 筆：剛好給滿時才要講「更早的請看客戶履歷」，不讓主管以為全部都在這裡（看後台給幾筆，不是看畫面剩幾筆） */
  function visitCapNote() {
    if (state.data.visits.length < (state.data.visitMax || VISIT_TABLE_MAX)) return '';
    return `<p class="sub">只顯示最近 ${VISIT_TABLE_MAX} 筆${byRole('，更早的請看客戶履歷或開試算表<span class="my">နောက်ဆုံး ' + VISIT_TABLE_MAX + ' ခုသာ ပြထားသည်၊ ပိုစောသည်များကို ဖောက်သည် မှတ်တမ်း သို့မဟုတ် Sheet တွင် ကြည့်ပါ', '，更早的請看客戶履歷<span class="my">နောက်ဆုံး ' + VISIT_TABLE_MAX + ' ခုသာ ပြထားသည်၊ ယခင် သွားရောက်မှုများကို ဖောက်သည် မှတ်တမ်းတွင် ကြည့်ပါ')}</span></p>`;
  }
  /** 「只看某某 ✕」：卡片和表格用同一個篩選，按了就看全部的業務 */
  const vstaffChip = () => (!state.vstaff ? '' : `<button type="button" class="btn" data-vstaffclear>只看 ${esc(state.vstaff)} ✕<span class="my">${esc(state.vstaff)} သာ ကြည့် ✕</span></button>`);
  function renderLatest() {
    const pick = visits => hideTest(visits).filter(v => !state.vstaff || v.staff === state.vstaff).sort((a, b) => b.time.localeCompare(a.time));
    let list = pick(state.data.visits);
    // 第25任 審查⑥：按鈕上的數字原本只算最新 15 筆、按下去卻從全部篩 → 數字和列出的筆數對不上。改成兩邊都看全部（主管頁讀到的最近 500 筆），再列最新 15 筆
    const doubts = pick(allVisits()).filter(v => v.sus), failed = list.filter(v => v.redo);
    const only = state.onlyFail ? failed : state.onlyFlag ? doubts : null; // 有篩選就全部列，不要只給 15 筆：前面寫幾筆就要找得到幾筆
    const rest = only ? 0 : Math.max(0, list.length - cardsShown());
    list = only || list.slice(0, cardsShown());
    const tools = `<div class="vtools"><button type="button" class="btn" data-onlyflag aria-pressed="${!!state.onlyFlag}">${state.onlyFlag ? '✓ ' : ''}只看可疑的（${doubts.length}`
      + `）<span class="my">သံသယရှိဖွယ်များသာ ကြည့်ရန်（${doubts.length}）</span></button>${failed.length || state.onlyFail ? `<button type="button" class="btn" data-onlyfail aria-pressed="${!!state.onlyFail}">${state.onlyFail ? '✓ ' : ''}只看處理失敗的（${failed.length}）`
      + `<span class="my">လုပ်ဆောင်မှု မအောင်မြင်သည်များသာ ကြည့်ရန်（${failed.length}）</span></button>` : ''}${vstaffChip()}</div>`;
    return `<section><h3><span class="pill p-grn">最新拜訪</span> <span class="sub">${only ? `${state.onlyFail ? '處理失敗' : '可疑'}的拜訪（共 ${only.length} 筆）<span class="my">${state.onlyFail ? 'လုပ်ဆောင်မှု မအောင်မြင်သော သွားရောက်မှု' : 'သံသယရှိဖွယ် သွားရောက်မှု'}（${only.length}）</span>` : `最近 ${list.length} 筆<span class="my">နောက်ဆုံး ${list.length} ခု</span>`}`
      + `</span></h3>${tools}<ul class="list vcards">${list.map(vcard).join('') || '<li class="empty">' + (only ? `${state.onlyFail ? '沒有處理失敗的拜訪<span class="my">လုပ်ဆောင်မှု မအောင်မြင်သော သွားရောက်မှု မရှိပါ</span>' : '沒有可疑的拜訪<span class="my">သံသယရှိဖွယ် သွားရောက်မှု မရှိပါ</span>'}` : '還沒有拜訪紀錄。業務用打卡網頁上傳後，這裡就會出現<span class="my">သွားရောက်မှု မှတ်တမ်း မရှိသေးပါ။ ဝန်ထမ်း မှတ်တမ်းတင် ဝဘ်မှ တင်ပြီးလျှင် ဤနေရာတွင် ပေါ်လာမည်</span>')
        + '</li>'}</ul>${moreCardsHtml(rest)}</section>`;
  }
  /** 清單最下面：還有沒列出來的就給「再看」，全部列完了才講更早的要去哪裡找。只看可疑的、處理失敗的已經全部列出來，rest 是 0 */
  function moreCardsHtml(rest) {
    if (!rest) return state.onlyFlag || state.onlyFail ? '' : visitCapNote();
    return `<p class="morecards"><button type="button" class="btn" data-morecards>再看 ${Math.min(VISIT_PAGE, rest)} 筆（還有 ${rest}）<span class="my">နောက်ထပ် ${Math.min(VISIT_PAGE, rest)} ခု ကြည့်မည် (${rest} ခု ကျန်သေးသည်)</span></button></p>`;
  }
  /** 縮圖：捲到看得到才下載（15 筆 × 照片一次全抓太慢、太耗流量） */
  function lazyPhotos(root) {
    const els = [...root.querySelectorAll('[data-lazyphoto]')]; if (!els.length) return;
    const fill = async el => {
      const id = el.dataset.lazyphoto;
      el.removeAttribute('data-lazyphoto');
      const r = await getPhoto(id);
      if (!el.isConnected) return;
      if (state.photos[id]) {
        el.innerHTML = `<img src="${state.photos[id]}" alt="田間照片／လယ်ကွက် ဓာတ်ပုံ" loading="lazy">`;
        zoomable(el, id); // 跟客戶履歷的照片同一套：能用鍵盤開，關掉大圖回到這一張，不會捲回前一張卡片（第30任，抓BUG第32輪）
      } else el.textContent = (r && r.message) || '讀取失敗／ဖတ်ရှုမှု မအောင်မြင်';
    };
    if (typeof IntersectionObserver === 'undefined') { els.slice(0, 8).forEach(fill); return; }
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); fill(e.target); } }), { rootMargin: '200px' });
    els.forEach(el => io.observe(el));
  }
  /** 拜訪卡片打開時，完整摘要放在 <summary> 裡；<summary> 整塊都是開關，點一下就收起。
     可是主管常要選摘要裡的字去複製：拖曳選字一放開、雙擊選一個詞，瀏覽器都會先送一次「點一下」，卡片一收起來字就選不到了；
     手機寬時卡片收起、下面的東西往上移，雙擊的第二下還會點到別的按鈕（第30任，審查員 R2、R3）。
     所以卡片打開時，滑鼠點摘要不馬上收起，等 CARD_CLOSE_WAIT_MS：這段時間點了第二下（雙擊、三擊）、或摘要裡選著字，就不收起。
     鍵盤（Enter、空白鍵）按的照樣馬上收起，選著字也一樣，不然用鍵盤的主管會以為按鍵壞了。收著的卡片點一下照常馬上打開 */
  const CARD_CLOSE_WAIT_MS = 500; // Windows 預設「連點兩下」最慢算到 0.5 秒；等得比這短，點得慢的人第二下會點到收起後移上來的東西
  const cardCloseTimers = new WeakMap();
  function keepOpenWhileSelecting(event) {
    const card = event.currentTarget.parentElement;
    if (!card.open || event.detail === 0) return; // 收著的照常打開；鍵盤按的（detail 是 0）照常收起
    event.preventDefault();
    clearTimeout(cardCloseTimers.get(card));
    if (event.detail >= 2) return; // 雙擊、三擊是在選字
    cardCloseTimers.set(card, setTimeout(() => closeUnlessPicked(card), CARD_CLOSE_WAIT_MS));
  }
  /** 時間到：卡片還在畫面上（中途整頁重畫過就不管舊的）、摘要裡沒有選著字，才收起 */
  function closeUnlessPicked(card) {
    if (!card.isConnected || !card.open || pickedInside(card.firstElementChild)) return;
    card.open = false;
  }
  /** 這一塊裡面有沒有選著字（手機長按選字不會送「點一下」，不會走到這裡） */
  function pickedInside(box) {
    if (typeof window.getSelection !== 'function') return false;
    const picked = window.getSelection();
    return !picked.isCollapsed && picked.rangeCount > 0 && picked.getRangeAt(0).intersectsNode(box);
  }
  /** 「再看 15 筆」：接在下面多列幾張，畫面停在原地，鍵盤的位置移到新的第一張 */
  function showMoreCards() {
    const before = cardsShown();
    state.cardMax = before + VISIT_PAGE;
    render();
    const first = $('panel').querySelectorAll('.vcards > .vcard')[before], summary = first && first.querySelector('summary');
    if (summary) summary.focus({ preventScroll: true });
  }
  /** 日曆往前、往後翻一週；0＝回到今天那幾週 */
  function flipCalendar(step) {
    state.calWeeks = step ? (Number(state.calWeeks) || 0) + step : 0;
    render();
    const same = $('panel').querySelector(`[data-calgo="${step}"]`), next = same && !same.disabled ? same : $('panel').querySelector('[data-calgo="1"]');
    if (next) next.focus({ preventScroll: true });
  }
  /** 新導覽、今天頁、審核、拜訪卡片的按鈕（render 最後呼叫） */
  function bindNav7() {
    const P = $('panel');
    P.querySelectorAll('[data-nav]').forEach(b => b.addEventListener('click', () => { state.tab = b.dataset.nav; state.moreOpen = false; render(); window.scrollTo(0, 0); }));
    P.querySelectorAll('[data-need]').forEach(b => b.addEventListener('click', () => {
      const g = b.dataset.need;
      if (g.indexOf('review:') === 0) { startReview(g.slice(7)); return; }
      if (g === 'failed') { Object.assign(state, { tab: 'latest', vstaff: '', onlyFlag: false, onlyFail: true }); render(); window.scrollTo(0, 0); return; }
      const part = b.dataset.at;
      state.tab = g;
      render();
      window.scrollTo(0, 0);
      if (part && $(part) && $(part).scrollIntoView) $(part).scrollIntoView({ block: 'start' }); // 直接帶到「太久沒去」那一段，不用往下找
    }));
    P.querySelectorAll('[data-staffv]').forEach(b => b.addEventListener('click', () => {
      state.vstaff = b.dataset.staffv;
      state.cardMax = 0;
      state.onlyFlag = false;
      state.onlyFail = false;
      state.tab = 'latest';
      render();
      window.scrollTo(0, 0);
    }));
    // 展開的卡片記住（重畫後照樣打開：正在聽錄音、看照片明細時不會被收回去）
    P.querySelectorAll('details.vmore[data-vid]').forEach(d => d.addEventListener('toggle', () => {
      state.openCards = state.openCards || {};
      if (d.open) state.openCards[d.dataset.vid] = true; else delete state.openCards[d.dataset.vid];
    }));
    P.querySelectorAll('details.vmore[data-vid] > summary').forEach(summary => summary.addEventListener('click', keepOpenWhileSelecting));
    P.querySelectorAll('details[data-planbox]').forEach(box => box.addEventListener('toggle', () => {
      state.planOpen = Object.assign({}, state.planOpen, { [box.dataset.planbox]: box.open });
    }));
    P.querySelectorAll('[data-onlyflag]').forEach(b => b.addEventListener('click', () => { state.onlyFlag = !state.onlyFlag; state.onlyFail = false; render(); }));
    P.querySelectorAll('[data-onlyfail]').forEach(b => b.addEventListener('click', () => { state.onlyFail = !state.onlyFail; state.onlyFlag = false; render(); }));
    bindUnseen(P);
    P.querySelectorAll('[data-vstaffclear]').forEach(b => b.addEventListener('click', () => { state.vstaff = ''; state.cardMax = 0; render(); }));
    P.querySelectorAll('[data-morecards]').forEach(b => b.addEventListener('click', showMoreCards));
    P.querySelectorAll('[data-calgo]').forEach(b => b.addEventListener('click', () => flipCalendar(Number(b.dataset.calgo))));
    if (state.tab === 'review') { bindReview(); loadPhotos(); }
    // 設計版 I：表格在窄螢幕變一列一張卡片，每格前面要有欄名 → 沒寫 data-label 的照表頭補上
    if (P.querySelectorAll) P.querySelectorAll('.tbl table').forEach(t => {
      const hs = [...t.querySelectorAll('thead th')].map(h => h.textContent.trim());
      t.querySelectorAll('tbody tr').forEach(r => [...r.children].forEach((td, i) => { if (!td.dataset.label && hs[i]) td.dataset.label = hs[i]; }));
    });
    lazyPhotos(P);
  }
  /** 底部（手機）／頂部（電腦）導覽的選取狀態、紅點 */
  function paintNav7() {
    const g = navGroup(state.tab), need = state.data ? needList().reduce((s, x) => s + x.n, 0) : 0;
    document.querySelectorAll('#bnav [data-bnav]').forEach(b => b.setAttribute('aria-current', b.dataset.bnav === g ? 'page' : 'false'));
    const tb = $('todayBadge'); if (tb) { tb.hidden = !need; tb.textContent = need ? String(need) : ''; }
    const mb = $('moreBadge'); if (mb) { const b = state.data ? moreBadges() : null, n = b ? b.briefs + b.tasks : 0; mb.hidden = !n; mb.textContent = n ? String(n) : ''; } // 第25任 審查⑦：匯報＋自己的待辦任務（錯誤紀錄不算進底部紅點：沒處理的可能一直很多，紅點會一直亮）
    const st = $('showTest');
    if (st) {
      st.hidden = !cfg7().testAccounts.length;
      st.setAttribute('aria-pressed', String(!!state.showTest));
      st.textContent = state.showTest ? '隱藏測試資料／စမ်းသပ် ဒေတာ ဖျောက်ရန်' : '顯示測試資料／စမ်းသပ် ဒေတာ ပြရန်';
    }
  }
  /** 0.4.82 董事長「蔬菜快採收前 10 天要提醒業務到現場、通知主管盯業務」：預計採收日（種植日期＋作物生長天數）0～10 天內，或採收期已過還沒結案（紅字）。舊後台沒送就不顯示。
      正在採收的（state.data.harvestPick）另外列在下面，不是紅字、不算進「需要你處理」的數字（第30任） */
  function renderHarvestSoon() {
    if (!Array.isArray(state.data.harvestSoon)) return '';
    const list = typeof hideTest === 'function' ? hideTest(state.data.harvestSoon) : state.data.harvestSoon; // 第25任 審查③：「需要你處理」的數字有排除測試帳號，點進來的清單也要排除（抽函式跑的舊測試沒有 hideTest）
    const overDays = h => (h.overDays == null ? harvestPhase(-h.daysLeft, pickDaysOf(h.crop)).over : h.overDays); // 舊後台沒送 overDays
    const left = h => (h.overdue ? `<span class="pill p-red">採收期已過 ${esc(overDays(h))} 天，請結案<span class="my">${esc(harvestOverMy(overDays(h)))}</span></span>` : h.daysLeft === 0 ? '<span class="pill p-yel">今天採收<span class="my">ယနေ့ ရိတ်သိမ်း</span></span>' : `<span class="pill p-yel">剩 ${esc(h.daysLeft)}`
      + ` 天<span class="my">${esc(h.daysLeft)} ရက် ကျန်</span></span>`);
    return `<section class="harvest"><h3><span class="pill p-yel">快採收待盯</span> <span class="sub">預計採收日前 10 天內，請業務到現場；紅色＝採收期已過還沒結案<span class="my">ခန့်မှန်း ရိတ်သိမ်းရက်မတိုင်မီ ၁၀ ရက်အတွင်း ဝန်ထမ်း ကွင်းဆင်းခိုင်းပါ၊ အနီရောင်＝ရိတ်သိမ်းကာလကျော်ပြီး စာရင်းမပိတ်ရသေး</span></span></h3>
      <ul class="list">${list.map(h => `<li${h.overdue ? ' class="hs-late"' : ''}>${harvestWhoHtml(h)}${left(h)}<br>
        <span class="sub">預計採收 ${esc(h.harvestDate)}（種植 ${esc(h.plantDate)}）｜最後拜訪 ${esc(h.lastVisit || '沒有')}<span class="my">ခန့်မှန်း ရိတ်သိမ်း ${esc(h.harvestDate)}`
          + `（စိုက် ${esc(h.plantDate)}）｜နောက်ဆုံး သွားရောက်မှု ${esc(h.lastVisit || 'မရှိ')}</span></span></li>`).join('') || '<li class="empty">沒有</li>'}</ul>${harvestPickHtml()}</section>`;
  }
  /** 快採收、採收中名單每一列的開頭：業務｜農民（作物） */
  function harvestWhoHtml(h) {
    return `${staffTag(h.staff, '未指派／တာဝန် မပေးရသေး')}｜<b><a href="javascript:void 0" data-go="${esc(h.cid)}">${esc(h.name)}</a></b>（${esc(listCropBi(h.crop))}）`;
  }
  /** 正在採收的農民：只給主管看到哪一天為止，不用催。沒有人在採收就整段不出現 */
  function harvestPickHtml() {
    const list = hideTest(state.data.harvestPick || []);
    if (!list.length) return '';
    const row = h => `<li>${harvestWhoHtml(h)}<br><span class="sub">預計採收 ${esc(h.harvestDate)} ～ ${esc(h.harvestEnd)}<span class="my">ခန့်မှန်း ရိတ်သိမ်းကာလ ${esc(h.harvestDate)} ～ ${esc(h.harvestEnd)}</span></span></li>`;
    return `<h3 class="longsub"><span class="pill">採收中（${list.length}）<span class="my">ရိတ်သိမ်းနေဆဲ (${list.length})</span></span> <span class="sub">還在採收，不用催結案<span class="my">ရိတ်သိမ်းနေဆဲဖြစ်၍ စာရင်းပိတ်ရန် မလိုသေးပါ</span></span></h3>
      <ul class="list">${list.map(row).join('')}</ul>`;
  }
  function renderTodayLists() {
    const cs = active().filter(c => state.showTest || !isTestStaff(c.staff)); // 第25任 審查③：同「需要你處理」的逾期數字
    const late = cs.filter(c => dueState(c) === 'late'), due = cs.filter(c => dueState(c) === 'due'), quiet = quietList(cs);
    const li = c => {
      const l = visitsOf(c.id)[0], quietWord = dueState(c) === 'late' ? '' : quietText(c);
      return `<li><b><a href="javascript:void 0" data-go="${esc(c.id)}">${esc(c.name)}</a></b>（${esc(listCropBi(c.crop) || '—')}）— ${staffTag(c.staff, '未指派／တာဝန် မပေးရသေး')}`
        + `${c.nextDue ? ' — 應回訪／ပြန်သွားရန် ' + md(c.nextDue) : ''}${quietWord ? ' — ' + esc(quietWord) : ''}${l && l.issue && l.issue !== '無' ? `<br><span class="sub">上次問題／ယခင် ပြဿနာ：${esc(l.issue)}</span>` : ''}</li>`;
    };
    return `<section><h3><span class="pill p-red">逾期</span></h3><ul class="list">${late.map(li).join('') || '<li class="empty">沒有</li>'}</ul></section>
      <section><h3><span class="pill p-yel">今天該回訪</span></h3><ul class="list">${due.map(li).join('') || '<li class="empty">沒有</li>'}</ul></section>
      <section id="quietSec"><h3 class="longsub"><span class="pill p-red">太久沒去（${quiet.length}）<span class="my">မသွားဖြစ်သည်မှာ ကြာပြီ (${quiet.length})</span></span> <span class="sub">${quietRuleText().zh}<span class="my">${quietRuleText().my}</span></span></h3>
        <ul class="list">${quiet.map(li).join('') || '<li class="empty">沒有</li>'}</ul></section>`;
  }
  /* 舊的最新拜訪（一筆一大段）第24任第七批 D 改成精簡卡片，見 vcard／renderLatest */

  function renderCal() {
    const t = s2d(state.data.today);
    const weeks = Number(state.calWeeks) || 0; // 翻到哪裡：0＝平常（上星期一開始三個星期），-1＝往前一週
    const monday = addDays(state.data.today, -((t.getUTCDay() + 6) % 7) - 7 + weeks * 7);
    const days = Array.from({ length: 21 }, (_, i) => addDays(monday, i));
    const ev = {}; days.forEach(d => { ev[d] = []; });
    // 抓BUG第4輪 主管組2：日曆也照「隱藏測試資料」排除測試帳號的拜訪、客戶（今天、紀錄表都排除了，日曆漏掉 → 跟首頁對不上）
    // 第29任 時間不符調查 A5：資料是收件順序，補傳的早上那筆原本排在中午那筆下面 → 同一天照拜訪時間排
    hideTest(state.data.visits).slice().sort((a, b) => String(a.time).localeCompare(String(b.time))).forEach(v => {
      const d = v.time.slice(0, 10);
      if (ev[d]) ev[d].push(`<button class="ev visit" data-go="${esc(v.cid)}">${sdot(v.staff)}✅ ${esc(v.time.slice(11, 16))} ${esc(v.name)}</button>`);
    });
    hideTest(active()).forEach(c => {
      const s = dueState(c);
      if (s === 'late' && !ev[state.data.today]) return; // 翻到沒有今天的那幾週：逾期的都寫在今天那一格
      if (s === 'late') ev[state.data.today].unshift(`<button class="ev late" data-go="${esc(c.id)}">${sdot(c.staff)}⚠ 逾期／ရက်ကျော်｜${esc(c.name)}</button>`);
      else if (c.nextDue && ev[c.nextDue]) ev[c.nextDue].push(`<button class="ev follow" data-go="${esc(c.id)}">${sdot(c.staff)}🔔 回訪／ပြန်သွားရန်｜${esc(c.name)}</button>`);
    });
    const oldest = hideTest(state.data.visits).map(v => v.time.slice(0, 10)).sort()[0];
    const nav = `<div class="calnav"><button type="button" class="btn" data-calgo="-1">← 上一週<span class="my">ယခင်အပတ်</span></button>`
      + `<b>${days[0].slice(0, 4)}/${md(days[0])}～${md(days[20])}</b>`
      + `<button type="button" class="btn" data-calgo="0"${weeks ? '' : ' disabled'}>回今天<span class="my">ယနေ့သို့ ပြန်</span></button>`
      + `<button type="button" class="btn" data-calgo="1">下一週 →<span class="my">နောက်အပတ်</span></button></div>`;
    return nav + (oldest && days[0] < oldest ? visitCapNote() : '') + `<div class="cal-wrap"><div class="cal">${['一', '二', '三', '四', '五', '六', '日'].map(x => `<div class="dow">週${x}<span class="my">${WEEKDAY_MY['日一二三四五六'.indexOf(x)]}</span></div>`).join('')}
      ${days.map(d => `<div class="day${d === state.data.today ? ' today' : ''}"><span class="d">${md(d)}${d === state.data.today ? ' 今天<span class="my">ယနေ့</span>' : ''}`
        + `</span>${ev[d].join('')}</div>`).join('')}`
        + `</div></div>
      <div class="legend"><span style="--c:var(--paddy)">已拜訪</span><span style="--c:var(--turmeric)">預定回訪</span><span style="--c:var(--chili)">逾期</span></div>
      <p class="sub">點任何一個行程，就會打開那位客戶的試作履歷。✅ 拜訪也在 Google 日曆「農戶拜訪」裡；🔔 回訪、⚠ 逾期不會寫進 Google 日曆。<span class="my">မည်သည့် အစီအစဉ်ကိုမဆို နှိပ်လျှင် ထိုဖောက်သည်၏ နှိုင်းယှဉ်မှု မှတ်တမ်း ပွင့်လာမည်။ ✅ သွားရောက်မှုများသည် Google ပြက္ခဒိန် 「農戶拜訪」 (လယ်သမား သွားရောက်မှု) တွင်လည်း ရှိသည်၊ 🔔 ပြန်သွားရန်နှင့် ⚠ ရက်ကျော်များကို Google ပြက္ခဒိန်ထဲသို့ ထည့်မည် မဟုတ်ပါ။</span></p>`;
  }

  /* ───── 客戶頁：搜尋＋篩選＋按業務分組，預設只列要注意的（2026-11-12 規劃 B） ───── */
  const isActive = c => c.status !== '已結束' && c.status !== '暫停';
  /** 結案（主管確認過）的農民；盤商、種子商結案後照樣往來，不算 */
  const isEndedFarmer = c => (c.status === '已結束' || c.status === '已結案') && (c.type || '農民') === '農民';
  /** 客戶右邊標籤的字：逾期／今天該回訪／太久沒去／試作進行中／7 天內拜訪過；都不是就回 null。「要注意的」列哪些人看 needsAttn */
  /** 0.4.94（第11任第五輪 5）：這位客戶在拜訪清單裡最新的一天（後台翻譯完才更新「最後拜訪日」，今天剛上傳的還沒算進去） */
  let nvCache = { src: null, map: {} };
  /** 這位客戶還沒處理完的拜訪裡最新的一天（只看還沒處理完的；已完成的會更新最後拜訪日） */
  function newestVisitDay(cid) {
    const vs = state.data.visits || [];
    if (nvCache.src !== vs) {
      const m = {};
      vs.forEach(v => { if (v.status === '已完成') return; const day = String(v.time || '').slice(0, 10); if (day > (m[v.cid] || '')) m[v.cid] = day; });
      nvCache = { src: vs, map: m };
    } // 每次讀到新資料才重算一次
    return nvCache.map[cid] || '';
  }
  /** 這位客戶進行中的試作（清單裡第一件）。第15任：原本每次從頭找，排序 3000 位客戶時每次比較都找兩遍（重畫約 1.9 秒）→ 每次讀到新資料才建一次對照表 */
  let atCache = { src: null, map: new Map() };
  function activeTrialOf(cid) {
    const ts = state.data.trials || [];
    if (atCache.src !== ts) { const m = new Map(); ts.forEach(x => { if (x.status === '進行中' && !m.has(x.cid)) m.set(x.cid, x); }); atCache = { src: ts, map: m }; }
    return atCache.map.get(cid);
  }
  /** 7 天內有「還沒處理完」的拜訪（待處理、處理中、處理異常），而且比最後拜訪日新：當作已拜訪。超過 7 天還沒跟上就照常算逾期，不會永遠被蓋掉 */
  function visitingNow(c) { const nv = newestVisitDay(c.id); return !!nv && (!c.lastVisit || nv > c.lastVisit) && nv >= addDays(state.data.today, -6); }
  function attnOf(c) {
    const d = state.data, s = dueState(c);
    if (visitingNow(c)) return { cls: 'p-grn', text: `${md(newestVisitDay(c.id))} 拜訪（處理中）／${md(newestVisitDay(c.id))} သွားရောက်မှု（လုပ်ဆောင်နေဆဲ）`, rank: 3 }; // 剛拜訪、還沒處理完：不算逾期
    if (isActive(c) && s === 'late') return { cls: 'p-red', text: `逾期 ${daysBetween(c.nextDue, d.today)} 天／ရက်ကျော် ${daysBetween(c.nextDue, d.today)} ရက်`, rank: 0 };
    if (isActive(c) && s === 'due') return { cls: 'p-yel', text: '今天該回訪', rank: 1 };
    const quiet = quietText(c);
    if (quiet) return { cls: 'p-red', text: quiet, rank: 1.5 };
    const t = activeTrialOf(c.id);
    if (t) return { cls: harvestNowOf(c).phase === 'over' ? 'p-red' : 'p-yel', text: trialPillText(t.cat || '試作', listGrowText(c)), rank: 2 }; // 第27任：第幾週改種植第幾天
    if (c.lastVisit && c.lastVisit >= addDays(d.today, -6)) return { cls: 'p-grn', text: `${md(c.lastVisit)} 拜訪／${md(c.lastVisit)} သွားရောက်မှု`, rank: 3 }; // 主管BUG(2號)#11：7 天＝今天往前 6 天（原本 -7 算了 8 天，跟「近 7 天拜訪次數」不一致）
    return null;
  }
  /* 客戶清單右邊的標籤要寫什麼。老闆 2026-11-20：拜訪紀錄那邊有「種植第 N 天」，清單也要有（一般、推廣、對照農民都要）。
     沒在做試作、有填種植日期的農民：綠標後面加「・種植第 N 天／T 天」；原本沒有標籤的，單獨出一個綠標。
     這裡只管「顯示」：排序和「要注意的」篩選看 listAttnOf（＝attnOf，再加上未簽約的店），
     例：20 天前拜訪的推廣農民多了天數標籤，但不會因此變成要注意（第28任）
     老闆 2026-11-20 晚「客戶只要有種植天數一律改為橘色」：帶了種植天數的標籤改用橘色（p-yel，跟試作／推廣進行中那顆同色）；
     紅色（逾期、太久沒去）照舊紅色、不加天數。
     採收期已過的一律紅色，「N 天沒拜訪」「逾期」後面也接「採收期已過 N 天，請結案」：兩件事都要做（第30任，董事長 2026-12-16） */
  function listPillOf(c) {
    const pill = plainListPill(c);
    if (!quietSoon(c)) return pill;
    // 快該回訪的會列在「要注意的」，標籤最前面要寫原因；未簽約的店照舊紅色
    const text = '快該回訪／ပြန်သွားရန် နီးပြီ' + (pill ? '・' + pill.text : '');
    return { cls: pill && pill.cls === 'p-red' ? 'p-red' : 'p-yel', text };
  }
  function plainListPill(c) {
    if (isEndedFarmer(c)) return { cls: 'p-end', text: '已結案' + (lastDayOf(c) ? `・${md(lastDayOf(c))} 拜訪` : ''), my: lastDayOf(c) ? `စာရင်းပိတ်ပြီး၊ ${md(lastDayOf(c))} သွားခဲ့` : 'စာရင်းပိတ်ပြီး' };
    const attn = attnOf(c);
    const dealer = c.type === '盤商' || c.type === '種子商';
    if (isUnsignedDealer(c)) return unsignedPill(attn);
    if (dealer || c.status === '已結束' || c.status === '暫停') return attn; // 老闆 2026-11-20：暫停的不顯示
    const grow = listGrowText(c);
    if (!grow) return attn;
    const isOver = harvestNowOf(c).phase === 'over';
    if (!attn) return { cls: isOver ? 'p-red' : 'p-yel', text: grow };
    if (attn.rank === 2) return attn; // 進行中的對照、推廣：天數已經寫在裡面
    if (isOver) return { cls: 'p-red', text: wordBi(attn.text) + '・' + grow };
    if (attn.cls !== 'p-grn') return attn;
    return { cls: 'p-yel', text: attn.text + '・' + grow };
  }
  /* 第28任 2026-11-21 董事長「主管網頁 客戶 未簽約種子商綠色，要顯示紅色未簽約字體」：
     盤商、種子商還沒有主管確認過的簽約（後台 signed 不是 true）→ 右邊標籤一律紅色，開頭寫「未簽約」，原本的拜訪日期等字接在後面。
     例：綠色「11/20 拜訪」→ 紅色「未簽約・11/20 拜訪」。已簽約的照舊。緬文照譯稿 A396（沒簽約）。排序、要注意的篩選看 listAttnOf（未簽約也算要注意，見下面） */
  const isUnsignedDealer = c => (c.type === '盤商' || c.type === '種子商') && c.signed !== true && c.status !== '已結束';
  /* 老闆 2026-11-22（抓BUG第18輪 主管3 要他決定）選「算要注意」：未簽約的店也算「要注意的」——預設清單看得到、排在綠標前面。
     排在逾期（0）、今天該回訪（1）、太久沒去（1.5）後面，進行中的試作（2）前面；原本就有更緊急提醒的照原本的順序。
     只給清單的篩選、排序用；總覽、日曆等其他地方的 attnOf 不變。快該回訪（1.9）排在未簽約後面（第30任） */
  const UNSIGNED_RANK = 1.8, SOON_RANK = 1.9;
  function listAttnOf(c) {
    const a = attnOf(c), ranks = [a ? a.rank : 9];
    // 暫停的店不算要注意（同暫停的農民 isActive）；紅色「未簽約」標籤照舊（抓BUG第19輪 主管2，第29任）
    if (isUnsignedDealer(c) && c.status !== '暫停') ranks.push(UNSIGNED_RANK);
    if (quietSoon(c)) ranks.push(SOON_RANK);
    const rank = Math.min(...ranks);
    return rank === 9 ? null : Object.assign({}, a || {}, { rank });
  }
  /**
   * 「要注意的」只列真的要去做事的：逾期、今天該回訪、太久沒去、快該回訪、還沒簽約的店。
   * 董事長 2026-12-16：原本進行中的對照、推廣和 7 天內去過的也算，64 位客戶列了 63 位，跟沒有篩選一樣。那些在「全部客戶」看
   */
  const needsAttn = c => { const a = listAttnOf(c); return !!a && a.rank <= SOON_RANK; };
  function unsignedPill(attn) {
    const word = '未簽約／စာချုပ် မချုပ်ရသေး';
    return { cls: 'p-red', text: attn ? word + '・' + wordBi(attn.text) : word };
  }
  /* 清單標籤的種植天數：還在長「種植第 N 天／T 天」、採收中「種植第 N 天・採收中」、採收期也過了「採收期已過 N 天，請結案」。
     原本過了採收日就寫「種植日期待更新」，主管看了會去改日期，其實是該結案（第30任，董事長 2026-12-16） */
  function listGrowText(c) {
    const now = harvestNowOf(c), today = state.data.today;
    if (now.phase === 'over') return overText(now.over);
    if (now.phase !== 'pick') return growPhrase(c, today);
    const day = growDayOf(c, today);
    return `種植第 ${day} 天・採收中／စိုက်ပျိုးချိန် ${day} ရက်မြောက်・${wordMy('採收中')}`;
  }
  /* 第28任 2026-11-21 董事長「主管 農戶拜訪總覽 客戶 這邊中文都要改成中文跟緬甸話並行，緬甸主管看不懂中文」：
     客戶清單每一列灰字（類型・作物・地區）改成中緬並行。緬文全部用主管頁原本就有的譯稿字（BI、對照農民 G6、其他 အခြား），不新寫緬文；
     地區名稱還沒有緬文譯稿 → 先跟手機一樣加英文（曼德勒區 Mandalay），緬文待譯 J7。
     例：「推廣農民・Cauliflower／ပန်းဂေါ်ဖီ・Sai Wai Yan -曼德勒區」→「推廣農民／စံပြ လယ်သမား・Cauliflower／ပန်းဂေါ်ဖီ・Sai Wai Yan -曼德勒區 Mandalay」 */
  /** 進行中標籤前面的「對照／推廣」也帶緬文（對照＝နှိုင်းယှဉ်，譯稿 E2 的字） */
  const trialCatMy = cat => (cat === '試作' ? 'နှိုင်းယှဉ်' : BI[cat] || '');
  const trialCatBi = cat => (trialCatMy(cat) ? cat + '／' + trialCatMy(cat) : cat);
  /** 進行中標籤：有種植天數「推廣／緬文 種植第 N 天…」；沒有「推廣中／緬文 進行中緬文」——中文都在斜線前（抓BUG第18輪 主管1：原本「中」黏在緬文後面） */
  const trialPillText = (cat, grow) => (grow ? trialCatBi(cat) + ' ' + grow : cat + '中／' + (trialCatMy(cat) ? trialCatMy(cat) + '・' : '') + 'လုပ်ဆောင်ဆဲ'); // 抓BUG第28輪 主管B4：中間用「・」不用空格（空格會接成清單裡沒有的一整段，緬文對照改不到）
  const kindBi = k => { const my = k === '試作農民' ? admKindMy('對照農民') : BI[k]; return my ? k + '／' + my : k; };
  const listCropBi = c => (c === '其他' ? '其他／အခြား' : cropText(c));
  const REGION_EN = { 曼德勒區: 'Mandalay', 仰光區: 'Yangon', 奈比多區: 'Nay Pyi Taw' };
  const REGION_MY = { 曼德勒區: 'မန္တလေးတိုင်း', 仰光區: 'ရန်ကုန်တိုင်း', 奈比多區: 'နေပြည်တော်' }; // 第29任：照 Gemini 譯稿 J7（原本先放英文）
  const regionBi = s => String(s).replace(/曼德勒區|仰光區|奈比多區/g, m => m + ' ' + REGION_MY[m]);
  const NO_STAFF = '（未指派）';
  /** 緬文數字（字元代碼 0x1040～0x1049）換成 0-9；後台存電話一律是 0-9（抓BUG第28輪 主管B6） */
  const asciiDigits = s => String(s).split('').map(ch => { const n = ch.charCodeAt(0) - 0x1040; return n >= 0 && n <= 9 ? String(n) : ch; }).join('');
  /** 符合篩選的客戶。有打搜尋字時找全部客戶（不限「要注意的」），找不到人才不會以為客戶不見 */
  /** 搜尋用的字：不分大小寫、全形半形（NFKC）、緬文數字當一般數字、空格和看不見的零寬字拿掉（不同鍵盤打的緬文名字才對得上；第30任，抓BUG第30輪） */
  const searchText = value => asciiDigits(String(value == null ? '' : value).normalize('NFKC').toLowerCase()).replace(/[\s\u200B-\u200D\u2060\uFEFF]/g, '');
  /** 電話只比數字：存的是「09-450 123 456」，打「09450123」也找得到 */
  function phoneHas(phone, q) {
    const wanted = q.replace(/[-()+]/g, '');
    return /^\d{3,}$/.test(wanted) && searchText(phone).replace(/[-()+]/g, '').includes(wanted);
  }
  /** 搜尋的字（先過 searchText）有沒有對到這位客戶；客戶頁和資料管理共用，兩邊找得到的人才會一樣（第30任，抓BUG第32輪） */
  const custMatches = (c, q) => [c.name, c.phone, c.id, c.crop, c.crop ? cropText(String(c.crop)) : '', c.area, c.area ? regionBi(String(c.area)) : '']
    .some(x => searchText(x).includes(q)) || phoneHas(c.phone, q);
  /** 有別位同名的客戶才多寫編號，不然清單上兩列一模一樣、任務會派錯人（第30任，抓BUG第30輪） */
  let nameCount = { of: null, map: null };
  function sameNameNo(c) {
    const all = state.data.customers;
    if (nameCount.of !== all) {
      nameCount = { of: all, map: new Map() };
      all.forEach(x => nameCount.map.set(x.name, (nameCount.map.get(x.name) || 0) + 1));
    }
    return nameCount.map.get(c.name) > 1 ? `（${c.id}）` : '';
  }
  function custFiltered() {
    const f = state.cf, q = searchText(f.q); // 抓BUG第28輪 主管B6：緬文鍵盤打的電話（緬文數字）也找得到
    // 0.4.85 中4（第11任 0.4.84 清單）：搜尋框寫「搜尋全部客戶」→ 有搜尋字時真的搜全部，不受業務、地區、類型篩選限制；
    // 篩選本身沒動，清空搜尋就回到原本的篩選
    if (q) return state.data.customers.filter(c => custMatches(c, q)); // 第二批提交前審查：比的欄位也轉 0-9（名字裡有緬文數字照樣搜得到） // 0.5.18 C3：畫面上作物寫「英文／緬文」，用看到的字也要搜得到
    return state.data.customers.filter(c => custInPick(c) && (f.show !== 'attn' || needsAttn(c)) && (f.show !== 'ended' || isEndedFarmer(c)));
  }
  /** 符合業務、地區、類型三個下拉（0.5.11 低B：類型照一般／試作／推廣農民） */
  function custInPick(c) {
    const f = state.cf;
    return (!f.staff || (c.staff || NO_STAFF) === f.staff) && (!f.area || c.area === f.area) && (!f.type || (c.kind || c.type || '農民') === f.type);
  }
  /** 「要注意的」又沒在搜尋：清單最下面多列一組全部已結案的農民 */
  const showsEndedGroup = () => state.cf.show === 'attn' && !state.cf.q.trim();
  /** 清單上看得到的所有人（含最下面已結案那組） */
  const custListed = () => (showsEndedGroup() ? custFiltered().concat(endedInPick()) : custFiltered());
  /** 右邊（手機在下面）要顯示誰的履歷：有指定就是他，沒有就是篩選結果的第一位 */
  function custSelected() {
    const cs = state.data.customers;
    // 0.4.75（1號主管清單低4）：有指定客戶但清單裡已經沒有（被刪、改編號）→ 回 null、畫面寫「找不到」，不悄悄改顯示另一位
    if (state.trial) return cs.find(x => x.id === state.trial) || null;
    return sortByAttn(custFiltered())[0] || null;
  }
  /** 履歷那一欄的內容（低3、低4 共用） */
  function custDetailHtml() {
    const c = custSelected();
    if (c) return renderCustDetail(c);
    if (state.trial) return `<p class="err">找不到這位客戶（編號 ${esc(state.trial)}），可能已經從客戶清單刪掉或改了編號。請按「重新整理」，或在左邊另選一位。<span class="my">ဤဖောက်သည် မတွေ့ပါ（နံပါတ် ${esc(state.trial)}`
      + `）၊ ဖောက်သည် စာရင်းမှ ဖျက်ခံရခြင်း သို့မဟုတ် နံပါတ် ပြောင်းသွားခြင်း ဖြစ်နိုင်သည်။ 「ပြန်လည်ဖော်ပြ」 နှိပ်ပါ သို့မဟုတ် ဘယ်ဘက်မှ အခြားတစ်ဦး ရွေးပါ။</span></p>`;
    return state.cf.q ? '<p class="empty">找不到符合的客戶。<span class="my">ကိုက်ညီသော ဖောက်သည် မတွေ့ပါ။</span></p>' : '<p class="empty">左邊選一位客戶，就會在這裡看到他的履歷。<span class="my">ဘယ်ဘက်မှ ဖောက်သည် တစ်ဦး ရွေးလျှင် ဤနေရာတွင် သူ၏ မှတ်တမ်း မြင်ရမည်။</span></p>';
  }
  const FIX_INPUTS = '[data-fixin],[data-stsel],[data-mfin]'; // mfin＝「緬文對照」那頁的框（第30任，抓BUG第29輪）
  /** 抓BUG第5、6輪 主管組3：履歷裡打開的修改框（✎ 改內容／種植日期／天數／回訪／改階段）和打到一半的值；savedKey＝剛存好的那格，不保留（顯示新值） */
  /** 正在打字的那一格：整頁重畫後游標放回去，不然手機鍵盤會收起來（第30任，抓BUG第30輪） */
  function focusedInput() {
    const el = document.activeElement;
    if (!el || !el.id || !/^(INPUT|TEXTAREA)$/.test(el.tagName) || !$('panel').contains(el)) return null;
    return { id: el.id, at: el.selectionStart };
  }
  function focusAgain(was) {
    const el = was && $(was.id);
    if (!el || document.activeElement === el) return;
    el.focus({ preventScroll: true });
    try { el.setSelectionRange(was.at, was.at); } catch (e) { /* 日期、數字框沒有游標位置 */ }
  }
  /** 修改框打開那時候的內容（下拉選單看原本選的那一項） */
  function openedValue(inp) {
    if (inp.dataset.typedOver !== undefined) return inp.dataset.typedOver; // 逐字稿還在讀，畫面又重畫：以剛才記下的原文為準
    if (inp.tagName !== 'SELECT') return inp.defaultValue;
    const first = Array.from(inp.options).find(choice => choice.defaultSelected) || inp.options[0];
    return first ? first.value : '';
  }
  const sameTyped = (a, b) => String(a).replace(/\r\n?/g, '\n') === String(b).replace(/\r\n?/g, '\n');
  function openFixBoxes(d, savedKey) {
    if (!d || !d.querySelectorAll) return [];
    return Array.from(d.querySelectorAll('details.stfix[open]')).map(x => {
      const b = x.querySelector('[data-fixsave],[data-stsave],[data-mfsave]'), inp = x.querySelector(FIX_INPUTS);
      const kind = b && ['fixsave', 'stsave', 'mfsave'].find(name => b.dataset[name]);
      return kind ? { k: kind, v: b.dataset[kind], val: inp ? inp.value : null, was: inp && openedValue(inp), told: !!(inp && inp.dataset.told) } : null;
    }).filter(x => x && x.v !== savedKey);
  }
  /**
   * 重畫後把打開的修改框放回來，回傳「這次畫面上還沒有那一格」的（完整履歷還沒讀到，等一下再放）。
   *   沒打過字的：用剛讀到的新內容。塞回舊字的話，一按存就把別的主管剛改好的蓋掉。
   *   打過字的：字留著；內容已經被別人改了就寫出來給他看，他再按一次「存」才換掉（第30任，抓BUG第31輪）
   */
  function restoreFixBoxes(d, keep) {
    return (keep || []).filter(o => {
      const b = d && Array.from(d.querySelectorAll('[data-' + o.k + ']')).find(x => x.dataset[o.k] === o.v), box = b && b.closest('details');
      if (!box) return true;
      box.open = true;
      const inp = box.querySelector(FIX_INPUTS);
      if (!inp || o.val == null || sameTyped(o.val, o.was)) return false;
      const now = openedValue(inp);
      inp.value = o.val;
      if (inp.dataset.tsload && !now) inp.dataset.typedOver = o.was; // 逐字稿要另外去讀，讀到才比得出來（loadTranscript）
      else if (o.told || !sameTyped(now, o.was)) tellChanged(inp, now);
      return false;
    });
  }
  function tellChanged(inp, now) {
    inp.dataset.told = '1';
    const msg = inp.closest('details').querySelector('[data-fixmsg],[data-stmsg],[data-mfmsg]');
    const shown = String(now).length > 80 ? String(now).slice(0, 80) + '…' : String(now);
    if (msg) msg.textContent = `別人剛改過這裡，現在是：「${shown}」。你打的字還在；確定要換掉，請再按一次「存」／အခြားသူ တစ်ဦးက ဤနေရာကို မကြာမီက ပြင်ထားပါသည်၊ ယခု “${shown}” ဖြစ်နေပါသည်။ သင် ရိုက်ထားသော စာ ရှိနေဆဲပါ။ လက်ရှိစာကို သင့်စာဖြင့် အစားထိုးရန် သေချာလျှင် “သိမ်းမည်” ကို နောက်တစ်ကြိမ် နှိပ်ပါ။`;
  }
  /** 重新整理後完整履歷還沒讀到，舊的那筆拜訪還不在畫面上：打到一半的先收著，讀到再放回去（第30任，抓BUG第31輪） */
  const fixBoxesLeft = cid => (state.fixLeft && state.fixLeft.cid === cid ? state.fixLeft.boxes : []);
  function keepFixBoxesLeft(c, boxes) { state.fixLeft = c && boxes.length ? { cid: c.id, boxes } : null; }
  /** 0.4.75（1號主管清單低3）：只重畫履歷那一欄（搜尋時、履歷讀完時），不重畫整頁 → 搜尋框不會被重建、手機鍵盤不會收起來 */
  function refreshCustDetail(savedKey) {
    const d = $('custDetail');
    if (!d) return;
    state.renderGen++; // 舊畫面的照片迴圈停掉
    const c = custSelected();
    // 抓BUG第5輪 主管組3：履歷重畫（完整履歷載完、別的欄存完）原本把打開的修改框和打到一半的字洗掉 → 同一位客戶就記下來、重畫後放回（剛存好的那格 savedKey 除外，顯示新值）
    const keep = c && d.dataset.cid === c.id ? openFixBoxes(d, savedKey).concat(fixBoxesLeft(c.id)) : [];
    d.dataset.cid = c ? c.id : '';
    d.innerHTML = custDetailHtml();
    keepFixBoxesLeft(c, restoreFixBoxes(d, keep));
    bindGo(d); bindMedia(d); bindUnseen(d); biDom(d); syncPlayer(d); // 0.4.88 中8
    const box = $('custList');
    if (box) box.querySelectorAll('.crow[data-go]').forEach(b => b.setAttribute('aria-current', String(!!c && b.dataset.go === c.id)));
    loadPhotos(); loadHistory();
  }
  /** 照「要注意的程度」排（逾期最前），同程度照姓名。第15任：先把每位的程度算好一次再排（原本每次比較都重算兩位，3000 位要算好幾萬次）；排出來的順序跟原本一樣 */
  function sortByAttn(list) {
    if (state.cf.show === 'ended' && !state.cf.q.trim()) return sortByLastVisit(list); // 已結案的沒有逾期可排
    const rank = new Map(list.map(c => { const a = listAttnOf(c); return [c, a ? a.rank : 9]; }));
    return list.slice().sort((a, b) => (rank.get(a) - rank.get(b)) || String(a.name).localeCompare(String(b.name)));
  }
  /** 最近一次拜訪的日子。結案那筆還沒翻譯完就確認時，最後拜訪日還是上一次的 → 也看還沒處理完的那筆 */
  const lastDayOf = c => [String(c.lastVisit || ''), newestVisitDay(c.id)].sort()[1];
  /** 最近拜訪的排前面（剛結案的在最上面） */
  function sortByLastVisit(list) {
    const dayOf = new Map(list.map(c => [c, lastDayOf(c)]));
    return list.slice().sort((a, b) => dayOf.get(b).localeCompare(dayOf.get(a)) || String(a.name).localeCompare(String(b.name)));
  }
  /** 清單的一列：名字、類型、作物、地區，右邊標籤；按了開履歷 */
  function custRowHtml(c, sel) {
    const a = listPillOf(c);
    return `<li><button type="button" class="crow" data-go="${esc(c.id)}" aria-current="${sel && sel.id === c.id}"><span><b data-nomyfix>${esc(c.name)}${esc(sameNameNo(c))}</b><span class="sub">${esc(kindBi(c.kind || c.type || '農民'))}`
      + `${c.crop ? '・' + esc(listCropBi(c.crop)) : ''}${c.area ? '・' + esc(regionBi(c.area)) : ''}</span></span>${a ? `<span class="pill ${a.cls}">${esc(a.text)}${a.my ? `<span class="my">${esc(a.my)}</span>` : ''}</span>` : ''}</button></li>`;
  }
  /**
   * 「要注意的」清單最下面固定多一組「已結案的農民」（全部都列，上面那些組照舊），跟著業務、地區、類型篩選。
   * 原因：結案那筆是 7 天以前的，主管一確認他就不算要注意了，選業務也找不到，看起來像整個不見
   * （例：Ko Htain Linn 12-06 拜訪、12-14 才確認，選業務 Htoo Myat Lin 找不到；客戶 2026-12-14 回報，第29任）。
   * 20 位以內、或有選業務時直接展開，再多就先收著
   */
  const ENDED_OPEN_MAX = 20;
  const endedInPick = () => state.data.customers.filter(c => isEndedFarmer(c) && custInPick(c));
  /** 清單最上面的按鈕：那一組在最下面，前面常有十幾位，沒有這顆會以為沒有他 */
  function goEndedHtml() {
    const count = endedInPick().length;
    return count ? `<button type="button" class="btn goended" data-goended>已結案的農民（${count}）↓<span class="my">စာရင်းပိတ်ပြီးသော လယ်သမားများ (${count})</span></button>` : '';
  }
  function endedGroupHtml(sel) {
    const ended = sortByLastVisit(endedInPick());
    if (!ended.length) return '';
    const open = '__ended' in state.grpOpen ? state.grpOpen.__ended : !!state.cf.staff || ended.length <= ENDED_OPEN_MAX;
    return `<details class="grp" data-grp="__ended"${open ? ' open' : ''}><summary>已結案的農民（${ended.length}）<span class="my">စာရင်းပိတ်ပြီးသော လယ်သမားများ (${ended.length})</span></summary><ul>${ended.map(c => custRowHtml(c, sel)).join('')}</ul></details>`;
  }
  function renderCustList() {
    const sel = custSelected(), groups = custGroupsHtml(custFiltered(), sel);
    return showsEndedGroup() ? goEndedHtml() + groups + endedGroupHtml(sel) : groups;
  }
  /** 清單照業務分組；沒有人就寫原因 */
  function custGroupsHtml(list, sel) {
    if (!list.length) return `<p class="empty">${state.cf.q ? '找不到符合的客戶<span class="my">ကိုက်ညီသော ဖောက်သည် မတွေ့ပါ</span>' : state.cf.show === 'attn' ? '沒有要注意的客戶（篩選選「全部客戶」可以看全部）<span class="my">သတိပြုရမည့် ဖောက်သည် မရှိပါ（စစ်ထုတ်ရာတွင် 「ဖောက်သည် အားလုံး」 ရွေးပြီး အားလုံး ကြည့်နိုင်သည်）</span>' : '沒有符合篩選的客戶<span class="my">စစ်ထုတ်မှုနှင့် ကိုက်ညီသော ဖောက်သည် မရှိပါ</span>'}</p>`;
    const order = (state.data.staffList || []).map(s => s.name);
    const groups = {};
    list.forEach(c => { const k = c.staff || NO_STAFF; (groups[k] = groups[k] || []).push(c); });
    const names = Object.keys(groups).sort((a, b) => { const ia = order.indexOf(a), ib = order.indexOf(b); return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib) || a.localeCompare(b); });
    const openDefault = list.length <= 40 || names.length === 1;
    return `<p class="sub" style="margin:0 0 6px">共 ${list.length} 位<span class="my">စုစုပေါင်း ${list.length} ဦး</span></p>` + names.map(k => {
      const open = k in state.grpOpen ? state.grpOpen[k] : openDefault;
      return `<details class="grp" data-grp="${esc(k)}"${open ? ' open' : ''}><summary>${k === NO_STAFF ? `${esc(k)}<span class="my">တာဝန် မပေးရသေး</span>` : staffTag(k)}（${groups[k].length}）</summary><ul>${sortByAttn(groups[k]).map(c => custRowHtml(c, sel)).join('')}</ul></details>`;
    }).join('');
  }
  function bindCustomers() {
    const q = $('custQ');
    if (q) q.addEventListener('input', () => {
      state.cf.q = q.value; const box = $('custList'); box.innerHTML = renderCustList(); bindCustList(box); biDom(box);
      // 0.4.75（1號主管清單低3）：履歷跟著換（指定的客戶不在搜尋結果裡就改看結果第一位）；只重畫履歷那一欄
      if (state.trial && !custListed().some(c => c.id === state.trial)) state.trial = null;
      const c = custSelected(), d = $('custDetail');
      if (d && d.dataset.cid !== (c ? c.id : '')) refreshCustDetail();
    });
    $('panel').querySelectorAll('[data-cf]').forEach(el => el.addEventListener('change', () => { state.cf[el.dataset.cf] = el.value; state.trial = null; render(); }));
    bindCustList($('custList'));
  }
  function bindCustList(box) {
    if (!box) return;
    box.querySelectorAll('details[data-grp]').forEach(el => {
      const drawnOpen = el.open, isEndedGrp = el.dataset.grp === '__ended';
      el.addEventListener('toggle', () => {
        // 瀏覽器畫出「本來就打開」的分組時會自己發一次 toggle，不是使用者按的 → 已結案那組不記，不然選過一次業務，回到全部業務時一百多位整串攤開
        if (isEndedGrp && !('__ended' in state.grpOpen) && el.open === drawnOpen) return;
        state.grpOpen[el.dataset.grp] = el.open;
      });
    });
    const goEnded = box.querySelector('[data-goended]');
    if (goEnded) goEnded.addEventListener('click', () => {
      const group = box.querySelector('details[data-grp="__ended"]');
      group.open = true;
      group.scrollIntoView({ block: 'start' });
      group.querySelector('summary').focus({ preventScroll: true }); // 用鍵盤操作的人接著按 Tab 就是這一組，不會跳回最上面
    });
    bindGo(box); // 綁過的會標 data-bound，render() 再綁整頁時不會重複
  }

  function renderTrial() {
    const cs = state.data.customers;
    if (!cs.length) return '<p class="empty">還沒有客戶。業務在打卡網頁選「臨時新增農民」，或在試算表「客戶清單」新增。<span class="my">ဖောက်သည် မရှိသေးပါ။ ဝန်ထမ်းမှ မှတ်တမ်းတင် ဝဘ်တွင် 「လယ်သမားအသစ် ထည့်」 ရွေးခြင်း သို့မဟုတ် Sheet 「ဖောက်သည် စာရင်း」 တွင် ထည့်နိုင်သည်။</span></p>';
    const f = state.cf;
    const sel = (key, label, values, all) => `<select data-cf="${key}" aria-label="${label}">${all ? `<option value="">${all}</option>` : ''}${values.map(v => {
      const [val, txt] = Array.isArray(v) ? v : [v, v];
      return `<option value="${esc(val)}"${f[key] === val ? ' selected' : ''}>${esc(txt)}</option>`;
    }).join('')}</select>`;
    const uniq = arr => [...new Set(arr.filter(Boolean))];
    // 主管BUG(2號)#13：客戶的負責業務沒有帳號（已刪或打錯）時標「（沒有帳號）」，主管才知道要重新指派；照樣能篩，不然那些客戶篩不出來
    const hasAcct = new Set((state.data.staffList || []).map(s => s.name)), off = new Set(state.data.staffOff || []);
    const staffNames = uniq((state.data.staffList || []).map(s => s.name).concat(cs.map(c => c.staff || NO_STAFF)))
      .map(n => (n === NO_STAFF ? [n, n + '／တာဝန် မပေးရသေး'] : hasAcct.has(n) ? n : [n, n + (off.has(n) ? STAFF_OFF_TEXT : NO_ACCT_TEXT)])); // 0.4.94（第五輪 8）：停用的寫「已停用」
    // 抓BUG第28輪 主管B7：選的值已經不在選項裡就清掉（下拉會顯示第一項「全部」，篩選卻還在，主管看不出卡在哪）
    const typeOpts = ['一般農民', '試作農民', '推廣農民', '盤商', '種子商'].concat(cs.some(c => (c.type || '農民') === '農民' && !c.kind) ? ['農民'] : []);
    const optVals = { staff: staffNames.map(v => (Array.isArray(v) ? v[0] : v)), area: uniq(cs.map(c => c.area)), type: typeOpts };
    Object.keys(optVals).forEach(k => { if (f[k] && optVals[k].indexOf(f[k]) < 0) f[k] = ''; });
    const tools = `<div class="custtools"><input type="search" id="custQ" placeholder="搜尋全部客戶：名字、電話、編號、作物" value="${esc(f.q)}" aria-label="搜尋客戶／ဖောက်သည် ရှာရန်">
      <div class="filters">${sel('show', '顯示／ပြသမှု', [['attn', '要注意的'], ['all', '全部客戶'], ['ended', '已結案的農民／စာရင်းပိတ်ပြီးသော လယ်သမားများ'] /* 董事長 2026-12-14：總經理帳號也要看得到已結案的農民 */])}${sel('staff', '業務／ဝန်ထမ်း', staffNames, '全部業務')}${sel('area', '地區／ဒေသ', uniq(cs.map(c => c.area)).map(area => [area, regionBi(area)]), '全部地區')}`
        + `${sel('type', '類型／အမျိုးအစား', ['一般農民', '試作農民', '推廣農民', '盤商', '種子商'].concat(cs.some(c => (c.type || '農民') === '農民' && !c.kind) ? ['農民'] : []), '全部類型') /* 0.5.11 低B：可以只看一般／試作／推廣農民；還有沒分類的舊資料才多一個「農民」 */}`
        + `</div>
      <span class="sub">要注意的＝逾期、今天該回訪、農民超過 ${quietLimits().farmer} 天沒去、店超過 ${quietLimits().shop} 天沒去、快該回訪（前 ${QUIET_SOON} 天）、未簽約的店。剛去過的、進行中的在「全部客戶」看`
        + `<span class="my">သတိပြုရန် = ရက်ကျော်၊ ယနေ့ သွားရန်၊ လယ်သမား ${quietLimits().farmer} ရက်ကျော် မသွားဖြစ်၊ ဆိုင် ${quietLimits().shop} ရက်ကျော် မသွားဖြစ်၊ ပြန်သွားရန် နီးပြီ (မတိုင်မီ ${QUIET_SOON} ရက်)၊ စာချုပ်မချုပ်ရသေးသော ဆိုင်။ မကြာသေးမီက သွားရောက်ပြီးသော ဖောက်သည်နှင့် လုပ်ဆောင်ဆဲ ဖောက်သည်များကို 「ဖောက်သည် အားလုံး」 တွင် ကြည့်ပါ</span></span></div>`;
    const c = custSelected();
    return `<div class="custgrid"><div>${tools}<div id="custList">${renderCustList()}</div></div>
      <div id="custDetail" data-cid="${esc(c ? c.id : '')}">${custDetailHtml()}</div></div>`;
  }

  /** 0.5.23（第21任，客戶主管「這幾句看不到緬文」）：中文下面加一行 Gemini 同時寫的緬文版；舊紀錄沒有就不顯示 */
  const myVersionOf = (v, k) => (v && v.my && typeof v.my[k] === 'string' ? v.my[k].trim() : '');
  /** 只印緬文版、不帶「✎ 改」的按鈕：最新拜訪的卡片用（按鈕只有客戶履歷那頁有接） */
  const myLineText = (v, k) => (myVersionOf(v, k) ? `<div class="my-line" lang="my" data-nomyfix>${esc(myVersionOf(v, k))}</div>` : '');
  function myLine(v, k) {
    const s = myVersionOf(v, k);
    if (!s) return '';
    // data-nomyfix：這是資料（Gemini 寫的緬文版），不是程式寫死的字，「緬文對照」的換字不碰（抓BUG第16輪 主管1）
    return `<div class="my-line" lang="my" data-nomyfix>${esc(s)}</div>${v.id ? myFixHtml(v, k, s) : '' /* 第28任：主管改緬甸錯字 */}`;
  }

  /**
   * 客戶履歷最下面那句話。總覽只帶最近 500 筆拜訪，老客戶的早期紀錄要另外讀「完整履歷」，所以有三種情況：
   *   - 完整履歷沒讀到（網路斷、伺服器忙）：一定要說，並給「重試」——就算畫面上已經有最近幾筆，也可能少了早期的（第10輪 主管組2）
   *   - 還在讀：說「讀取中」，不能說「還沒有拜訪紀錄」，不然主管會以為業務從沒去過（第10輪 主管組1）
   *   - 讀完了、真的一筆都沒有：才說「還沒有拜訪紀錄」
   */
  function histStatusHtml(c, hasList) {
    const err = (state.histErr || {})[c.id];
    // 緬文照譯稿 F3
    if (err) {
      return `<p class="err">完整拜訪紀錄沒讀到（${esc(err)}）。<span class="my">သွားရောက်မှု မှတ်တမ်း အပြည့်အစုံ ဖတ်မရပါ。</span>` // 抓BUG第17輪 主管1：原因 err 本身已是「中文／緬文」，緬文這行不再印一次
        + ` <button type="button" class="btn" data-histretry="${esc(c.id)}">重試<span class="my">ပြန်စမ်းရန်</span></button></p>`;
    }
    if (hasList) return '';
    if (!(state.hist || {})[c.id]) return '<p class="sub">讀取完整拜訪紀錄中…<span class="my">သွားရောက်မှု မှတ်တမ်း အပြည့်အစုံ ဖတ်နေသည်…</span></p>';
    return '<p class="empty">這位客戶還沒有拜訪紀錄。<span class="my">ဤဖောက်သည်တွင် သွားရောက်မှု မှတ်တမ်း မရှိသေးပါ။</span></p>';
  }
  /* 第28任 2026-11-22 老闆「要分」：主管頁的客戶履歷、審核卡、最新拜訪卡片裡，對照農民的拜訪也跟手機一樣分左右兩邊（左「公司內部」、右「對照組」）。
     拆法跟手機 app.js cmpSplitText、後台 frCmpSplit_ 同一套：段落標題只認一行的開頭；「〔」開頭的附加說明、第一個標題前的字放左邊；
     照片照打字裡寫的「（照片 N）」分邊，沒寫到的放左邊。不是對照農民的打字（沒有別間公司／別的作物段）照原本一欄 */
  const CMP_HEAD_RE = /^【(自己的|別間公司[^】]*|別的作物[^】]*)】/;
  // 程式自己接在後面的說明行（〔…〕、手機照片／錄音讀不到、🎤 逐字稿）放左邊，同手機 CMP_NOTE_RE（抓BUG第19輪 手機3、4，第29任）
  const CMP_NOTE_RE = /^(〔|（(手機照片 \d+ 張讀不到|錄音讀不到))/;
  function cmpSplitText(text) {
    const segs = [], before = [], notes = [];
    let cur = null;
    // 主管頁拿到的是「打字內容」原文，後台從不在裡面接逐字稿：🎤 開頭的行都是業務自己打的，照段落分（抓BUG第23輪 主管3，第29任）
    String(text || '').split('\n').forEach(line => {
      const m = CMP_HEAD_RE.exec(line);
      if (m) { cur = { title: m[1], lines: [line] }; segs.push(cur); return; }
      if (CMP_NOTE_RE.test(line.trim())) { notes.push(line.trim()); return; }
      if (!cur) { before.push(line.trim()); return; }
      cur.lines.push(line);
    });
    const whole = g => g.lines.join('\n').trim();
    const own = before.concat(segs.filter(g => g.title === '自己的').map(g => whole(g).replace(CMP_HEAD_RE, '').trim()), notes).filter(Boolean).join('\n');
    return { own, cmp: segs.filter(g => g.title !== '自己的').map(whole) };
  }
  const cmpPhotoNos = seg => { const m = /^【[^】]*】（照片 ([\d、 ]+)）/.exec(String(seg || '')); return m ? m[1].split('、').map(x => Number(x.trim())).filter(Boolean) : []; };
  /** 一筆拜訪分兩邊：{ own: { text, photos: [{ id, no }] }, cmp: {…} }；不是對照農民的打字回 null */
  function cmpSidesOf(v) {
    const sp = cmpSplitText(v && v.text);
    if (!sp.cmp.length) return null;
    const nos = [].concat(...sp.cmp.map(cmpPhotoNos));
    const photos = ((v && v.photos) || []).map((id, i) => ({ id, no: (v.photoNos || [])[i] || i + 1 }));
    return { own: { text: sp.own, photos: photos.filter(p => nos.indexOf(p.no) < 0) }, cmp: { text: sp.cmp.join('\n'), photos: photos.filter(p => nos.indexOf(p.no) >= 0) } };
  }
  const histFig = (id, no) => `<figure class="pfig"><div class="photo" data-photo="${esc(id)}">載入中…／ဖတ်နေသည်…</div><figcaption>照片 ${no}<span class="my">ဓာတ်ပုံ ${no}</span></figcaption></figure>`;
  /** 履歷一筆拜訪的照片格子（一般拜訪，原本那一排；第27任 董事長「要，加編號」：對照農民打字寫「照片 N」，格子下面標第幾張） */
  function histPhotosHtml(v) {
    return `<div class="photos">${v.photos.length ? v.photos.map((id, i) => histFig(id, (v.photoNos || [])[i] || i + 1)).join('') : '<div class="photo">沒有照片／ဓာတ်ပုံ မရှိပါ</div>'}${swapsHtml(v.swaps)}</div>`;
  }
  /** 履歷一筆對照農民拜訪：左右兩欄，各自放照片和那一段字 */
  function cmpHistHtml(v) {
    const s = cmpSidesOf(v);
    const col = (title, side) => `<div class="cmpcol"><h4>${title}</h4>${side.photos.length ? `<div class="photos">${side.photos.map(p => histFig(p.id, p.no)).join('')}</div>` : ''}`
      + `${side.text ? `<p class="pre" data-nomyfix>${typedHtml(side.text)}</p>` : ''}</div>`;
    // 兩邊都沒照片：照一般拜訪寫「沒有照片」（抓BUG第19輪 主管3，第29任）
    const none = s.own.photos.length || s.cmp.photos.length ? '' : histPhotosHtml({ photos: [] });
    return `${none}<div class="cmp2">${col('公司內部<span class="my">ကုမ္ပဏီအတွင်းပိုင်း</span>', s.own)}${col('對照組<span class="my">နှိုင်းယှဉ်အုပ်စု</span>', s.cmp)}</div>${swapsHtml(v.swaps)}`;
  }
  /** 客戶履歷「採收期：60 天 ✎ 改」。生長天數還沒填就不列：沒有採收日，採收期算不出來 */
  function pickDaysRowHtml(crop) {
    const name = String(crop || '').trim();
    if (!cropDaysOf(name) || !cropInMenu(name)) return '';
    const days = name in pickDaysMap() ? pickDaysOf(name) : null;
    const input = `<input type="text" inputmode="numeric" maxlength="5" data-fixin value="${days === null ? '' : days}" aria-label="採收期／ရိတ်သိမ်းကာလ" style="width:6em">`;
    return `<span>採收期：${days === null ? '未設' : days + ' 天'}<span class="my">ရိတ်သိမ်းကာလ：${days === null ? 'မသတ်မှတ်ရသေး' : days + ' ရက်'}</span> ${fixBoxHtml('pickDays:' + name, '改（' + cropText(name) + '全部一起改）', input)}</span>`;
  }
  function renderCustDetail(c) {
    const list = visitsOf(c.id), s = dueState(c);
    const dealer = c.type === '盤商' || c.type === '種子商';
    const kv = (k, val) => val !== '' && val != null ? `<span>${k}：${esc(val)}</span>` : '';
    // 第28任 2026-11-20 老闆「主管要能改緬甸錯字」：名字、鎮、村、老闆、地址旁邊多一個「✎ 改」
    const kvFix = (k, val, field) => val !== '' && val != null ? `<span>${k}：<span data-nomyfix>${esc(val)}</span> ${ctextFixHtml(c, field)}</span>` : '';
    const signTag = dealer && c.signed === true ? ' <span class="pill p-grn">已簽約<span class="my">စာချုပ်ချုပ်ပြီး</span></span>' : ''; // 第28任 抓BUG第11輪 主管3：簽約後不再改已結束，另外標出來
    return `<div class="card profile"><span><b data-nomyfix>${esc(c.name)}</b>（${esc(c.id)}・${esc(kindBi(c.kind || c.type || '農民'))}${c.season ? '・' + esc(seasonBi(c.season)) : ''}）${signTag} ${ctextFixHtml(c, 'name')}</span><span>${esc(regionBi(c.area || ''))}</span>${kvFix('鎮／မြို့နယ်', c.town, 'town')}`
      + `${kvFix('村／ကျေးရွာ', c.village, 'village') /* 0.4.75 董事長「農民改鎮跟村」：鄉改村、鎮放前面 */}${kv('電話／ဖုန်း', c.phone)}
        ${dealer ? kvFix('老闆／ဆိုင်ရှင်', c.owner, 'owner') + kvFix('地址／လိပ်စာ', c.address, 'address') + kv('作物／သီးနှံ', listCropBi(c.crop)) + kv('品牌（舊資料）／တံဆိပ်（ဒေတာဟောင်း）', c.brand) + kv('其他／အခြား', c.fertilizer) /* 0.4.73 董事長：盤商、種子商品牌改作物；舊的品牌資料有才顯示 */
          : kv('作物／သီးနှံ', listCropBi(c.crop)) + kv('品種／မျိုး', c.variety) + kv('代碼／ကုဒ်', c.varCode) + kv('目前種植面積／လက်ရှိ စိုက်ဧက', c.areaNow === '' || c.areaNow == null ? '' : c.areaNow + ' ' + wordBi(state.data.areaUnit || '英畝'))
            + kv('可種植面積／စိုက်နိုင်သော ဧက', c.areaMax === '' || c.areaMax == null ? '' : c.areaMax + ' ' + wordBi(state.data.areaUnit || '英畝')) /* 主管BUG#11 */ + `<span>種植日期／စိုက်သည့်ရက်：${esc(c.plantDate || '—')} ${plantDateFixHtml(c)}</span>` /* 第27任：主管改種植日期 */
            + (String(c.crop || '').trim() && cropInMenu(c.crop) ? `<span>生長天數：${cropDaysOf(c.crop) ? cropDaysOf(c.crop) + ' 天' : '未設'}<span class="my">ကြီးထွားရက်：${cropDaysOf(c.crop) ? cropDaysOf(c.crop) + ' ရက်' : 'မသတ်မှတ်ရသေး'}</span> ${fixBoxHtml('cropDays:' + String(c.crop).trim(), '改（' + cropText(c.crop) + '全部一起改）', `<input type="number" min="1" max="3650" step="1" data-fixin value="${cropDaysOf(c.crop) || ''}`
              + `" aria-label="生長天數／ကြီးထွားရက်" style="width:6em">`)}</span>` : '') /* 第27任：主管改作物生長天數 */
            + pickDaysRowHtml(c.crop)
            + kv('其他／အခြား', c.fertilizer)
            + `<span>試作／နှိုင်းယှဉ်：${esc(c.trial || '—')}${c.start ? '（' + md(c.start) + ' 開始／စတင်）' : ''}</span>`}<span>負責／တာဝန်ခံ：${staffTag(c.staff, '—')}</span>
        <span>下次回訪／နောက်တစ်ကြိမ် သွားရန်：${c.nextDue ? md(c.nextDue) : '—'} ${s === 'late' ? '<span class="pill p-red">逾期</span>' : s === 'due' ? '<span class="pill p-yel">今天<span class="my">ယနေ့</span></span>' : s === 'stop' ? `<span class="pill">${wordHtml(c.status)}</span>` : ''}`
          + `${c.status !== '已結束' ? fixBoxHtml('nextDue:' + c.id, '設定回訪', `<input type="date" data-fixin value="${esc(c.nextDue || '')}" aria-label="下次回訪日／နောက်တစ်ကြိမ် သွားမည့်ရက်">`, !!c.nextDue) : '' /* 第27任：系統不再自動排回訪，由主管設 */}`
          + `</span>
        ${c.lat != null && c.lng != null ? `<a href="https://www.google.com/maps/search/?api=1&query=${c.lat},${c.lng}" target="_blank" rel="noopener">田區導航 ↗</a>` : ''}</div>
      ${(state.data.trials || []).filter(t => t.cid === c.id).map(t => `<div class="card" style="margin-bottom:10px">${seasonPill(t.season)}<b>${esc(trialCatBi(t.cat))} ${esc(t.id)}</b>：${esc(cropText(t.item || '—'))}`
        + `（${esc(t.start || '')} ～ ${esc(t.end || '進行中／လုပ်ဆောင်ဆဲ')}）
        <span class="pill ${t.status === '成功' ? 'p-grn' : t.status === '失敗' ? 'p-red' : 'p-yel'}">${esc(t.status)}</span>
        ${t.hasReport ? ` <button class="btn" type="button" data-report="${esc(t.id)}">⬇ 試作報告（Word）</button>` : ''}
        ${seedText(t) ? `<div class="sub">${esc(seedText(t))}</div>` : ''}
        ${t.conclusion ? `<div class="sub pre" style="margin-top:6px">結論／နိဂုံး：${esc(t.conclusion)}</div>` : ''}</div>`).join('')}
      <div class="timeline">${list.map((v, i) => `${seasonHeadHtml(c, list, i)}<div class="entry">${catPill(v)}${v.stage ? '<span class="pill p-yel">' + wordHtml(v.stage) + '</span> ' : '' /* 0.4.78 生長階段 */}`
        + `${!dealer && !v.closing && v.id ? stageFixHtml(v) : '' /* 第26任：主管改階段 */}<b>${esc(v.time)}</b>${!dealer && growDayText(custInSeason(c, v.season), String(v.time).slice(0, 10)) ? `　${growPhrase(custInSeason(c, v.season), String(v.time).slice(0, 10))}` : '' /* 第27任：試作第幾週改種植第幾天 */}`
        + ` <span class="sub">${staffTag(v.staff)}</span>
        <div class="sub">${v.lat != null && v.lng != null ? `📍 <a href="${esc(v.nav)}" target="_blank" rel="noopener">${v.lat.toFixed(5)}, ${v.lng.toFixed(5)}（導航／လမ်းညွှန်）</a>` : '📍 <span style="color:var(--chili)">無定位／တည်နေရာ မရှိ</span>'}`
          + `
        　📷 ${v.check ? biHtml(v.check, checkMy(v.check)) : '現場拍攝／ကွင်းထဲတွင် ရိုက်ထားသည်'}</div>${seenLineHtml(v)}
        <div class="box${cmpSidesOf(v) ? ' cmpbox' : '' /* 抓BUG第28輪 主管B1：對照拜訪單欄（電腦寬原本兩欄被擠進左邊 200 寬） */}">${cmpSidesOf(v) ? cmpHistHtml(v) : histPhotosHtml(v)}
        <dl class="kv"><dt>${dealer ? '行情' : '作物'}</dt><dd>${esc(v.crop || '—')}${myLine(v, 'crop')}</dd><dt>反應</dt><dd>${esc(v.feedback || '—')}${myLine(v, 'feedback')}`
          + `</dd><dt>問題</dt><dd>${esc(v.issue || '—')}${myLine(v, 'issue')}</dd><dt>下一步</dt><dd>${esc(v.next || '—')}${myLine(v, 'next')}</dd>
        <dt>摘要</dt><dd>${esc(v.summary || noSummaryText(v))}${errDetail(v)}${myLine(v, 'summary')}</dd>
        ${v.noMeet ? `<dt>沒拜訪<span class="my">မသွားဖြစ်ပါ</span></dt><dd><span class="pill p-yel">沒拜訪<span class="my">မသွားဖြစ်ပါ</span></span> ${biHtml(v.noMeet, noMeetMy(v.noMeet))}</dd>` : ''}`
          + `${v.closing ? `<dt>結案</dt><dd>${biHtml(v.closing, closingMy(v.closing))}</dd>` : ''}${v.plantFail ? `<dt>種植失敗<span class="my">စိုက်ပျိုးမှု မအောင်မြင်</span></dt><dd>${biHtml(v.plantFail, plantFailMy(v.plantFail))}</dd>` : ''}`
          + `${v.text ? `<dt>打字</dt><dd class="pre">${cmpSidesOf(v) ? '（對照農民：內容分在上面兩欄）（နှိုင်းယှဉ် လယ်သမား - အကြောင်းအရာများကို အပေါ်ကော်လံနှစ်ခုတွင် ခွဲထားပါသည်）' /* 第28任 2026-11-22 不重複印；改內容照舊在下面 */ : `<span data-nomyfix>${typedHtml(v.text)}</span>` /* 抓BUG第28輪 主管B3：不換字只包業務打的字 */}${v.id ? fixBoxHtml('text:' + v.id, '改內容', `<textarea data-fixin data-nomyfix maxlength="3000" rows="4" aria-label="打字內容／ရိုက်ထားသော စာ">${esc(v.text)}</textarea>`) : '' /* 第27任：主管改業務打錯的字 */}</dd>` : ''}`
          + `${v.id && v.audio ? `<dt>逐字稿<span class="my">စကားပြောမှတ်တမ်း</span></dt><dd>${transcriptFixHtml(v)}</dd>` : '' /* 第28任：主管改緬甸錯字 */}`
          + `${v.prices ? `<dt>價格</dt><dd class="pre">${biHtml(v.prices, pricesMy(v.prices, cropMyOr))}</dd>` : ''}</dl></div>${soundBtns(v)}</div>`).join('') + histStatusHtml(c, list.length > 0)}</div>`;
  }

  /** 一張照片只下載一次（下載中的也共用同一個請求）；換了畫面，舊畫面的迴圈就停，不再下載別的客戶的照片（2026-11-11 抓到） */
  function getPhoto(id) {
    if (state.photos[id]) return Promise.resolve({ ok: true });
    if (!state.photoReq[id]) {
      state.photoReq[id] = api({ action: 'photo', fileId: id })
        .then(r => { if (r.ok) state.photos[id] = `data:${r.mime};base64,${r.data}`; return r; })
        .catch(() => ({ ok: false, message: '照片讀取失敗／ဓာတ်ပုံ ဖတ်မရပါ' }))
        .finally(() => { delete state.photoReq[id]; });
    }
    return state.photoReq[id];
  }
  // 主管BUG(2號)#14：原本一張一張等，老客戶照片多要等很久 → 同時抓 3 張（太多會被 Apps Script 擋；換畫面照樣停）
  const PHOTO_PARALLEL = 3;
  /* 客戶履歷的照片點了開大圖（可另存）。審核卡的縮圖本來就有自己的點擊（data-big），這裡跳過，不綁兩次。
     原本履歷只放圖、不接點擊，主管在看一位客戶所有照片的地方反而不能放大（抓BUG第19輪 主管4，第29任） */
  function zoomable(el, id) {
    if (el.dataset.big) return;
    el.style.cursor = 'zoom-in';
    const open = () => { if (state.photos[id]) showBig(state.photos[id]); };
    el.addEventListener('click', open);
    // 鍵盤也打得開：Tab 移得到、按 Enter 或空白鍵開大圖（同審核卡縮圖是按鈕；抓BUG第20輪 主管2，第29任）
    el.tabIndex = 0;
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', '看大圖 ပုံကြီးကြည့်ရန်');
    el.addEventListener('keydown', ev => {
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      ev.preventDefault();
      open();
    });
  }
  async function loadPhotos() {
    const gen = state.renderGen;
    const els = [...$('panel').querySelectorAll('[data-photo]')];
    let next = 0;
    const worker = async () => {
      while (next < els.length) {
        if (gen !== state.renderGen) return;
        const el = els[next++], id = el.dataset.photo;
        if (!id) continue;
        const r = await getPhoto(id);
        if (!el.isConnected) continue;
        if (state.photos[id]) { el.innerHTML = `<img src="${state.photos[id]}" alt="田間照片／လယ်ကွက် ဓာတ်ပုံ">`; zoomable(el, id); }
        else el.textContent = (r && r.message) || '照片讀取失敗／ဓာတ်ပုံ ဖတ်မရပါ';
      }
    };
    await Promise.all(Array.from({ length: Math.min(PHOTO_PARALLEL, els.length) }, worker));
  }

  /**
   * 地圖的點用什麼顏色，跟客戶清單的紅、黃同一套判斷：
   * late＝逾期或太久沒去、due＝今天該去或快該回訪、stop＝暫停或已結束、ok＝其他。
   * 綠色只寫「其他」：快採收的也是綠點，寫「還不用去」會跟「快採收，請到現場」互相打架
   */
  function mapStateOf(c) {
    const s = dueState(c);
    if (s === 'stop') return s;
    if (s === 'late' || quietText(c)) return 'late';
    return s === 'due' || quietSoon(c) ? 'due' : 'ok';
  }
  function renderMap() {
    const pts = hideTest(state.data.customers).filter(c => c.lat && c.lng); // 抓BUG第4輪 主管組2：地圖同日曆，隱藏測試帳號的客戶
    if (!pts.length) return '<p class="empty">還沒有田區座標。業務第一次拜訪時的位置會自動記成田區座標。<span class="my">လယ်ကွက် တည်နေရာ မရှိသေးပါ။ ဝန်ထမ်း ပထမဆုံး သွားရောက်သည့် တည်နေရာကို အလိုအလျောက် မှတ်သားပေးမည်။</span></p>';
    const lats = pts.map(c => c.lat), lngs = pts.map(c => c.lng);
    const pad = 0.02, minLat = Math.min(...lats) - pad, maxLat = Math.max(...lats) + pad, minLng = Math.min(...lngs) - pad, maxLng = Math.max(...lngs) + pad;
    const W = 700, H = 420;
    const x = v => 50 + (v - minLng) / (maxLng - minLng) * (W - 160), y = v => 30 + (maxLat - v) / (maxLat - minLat) * (H - 60);
    const color = s => s === 'late' ? 'var(--chili)' : s === 'due' ? 'var(--turmeric)' : s === 'stop' ? '#9a9a9a' : 'var(--paddy)';
    return `<div class="card map"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="田區位置圖／လယ်ကွက် တည်နေရာ မြေပုံ">
      <rect width="${W}" height="${H}" fill="var(--bg)" rx="8"/>
      ${pts.map(c => { const s = mapStateOf(c);
      return `<g data-go="${esc(c.id)}" style="cursor:pointer"><circle cx="${x(c.lng)}" cy="${y(c.lat)}" r="${s === 'late' ? 12 : 8}" fill="${color(s)}" fill-opacity=".85" stroke="var(--surface)" stroke-width="2"/>
        <text x="${x(c.lng) + 15}" y="${y(c.lat) + 4}" fill="var(--fg)" font-size="12" font-weight="700">${esc(c.name)}</text></g>`; }).join('')}
      </svg><div class="legend"><span style="--c:var(--chili)">逾期或太久沒去（大圓點）<span class="my">ရက်ကျော် သို့မဟုတ် မသွားဖြစ်သည်မှာ ကြာပြီ (အစက်ကြီး)</span></span><span style="--c:var(--turmeric)">今天該去、快該回訪<span class="my">ယနေ့ သွားရမည်၊ ပြန်သွားရန် နီးပြီ</span></span><span style="--c:var(--paddy)">其他<span class="my">အခြား</span></span><span style="--c:#9a9a9a">暫停／已結束<span class="my">ခေတ္တရပ်／စာရင်းပိတ်ပြီး</span></span></div></div>
      <ul class="list" style="margin-top:10px">${pts.map(c => `<li><b><a href="javascript:void 0" data-go="${esc(c.id)}">${esc(c.name)}</a></b>・${esc(regionBi(c.area || ''))}　<a href="https://www.google.com/maps/search/?api=1&query=${c.lat}`
        + `,${c.lng}" target="_blank" rel="noopener">用 Google 地圖導航 ↗</a></li>`).join('')}</ul>`;
  }

  /* ───── 試作報告列表（2B）：依結果、地區、業務篩選，下載 Word ───── */
  /** 這一件給了幾包種子。進行中、種的是作物、又空著才寫「還沒填」（業務在手機首頁「我負責的客戶」補）；試肥料的、已經結束的空著就不寫 */
  function seedText(trial) {
    const bags = (String(trial.dosage || '').match(/^([\d.]+)包$/) || [])[1];
    if (bags && trial.seed) return `給了幾包種子：${bags}包／ပေးထားသော မျိုးစေ့ထုပ် အရေအတွက်：${bags} ထုပ်`;
    return trial.dosage || (trial.seed && trial.status === '進行中' ? '幾包種子還沒填／မျိုးစေ့ထုပ် အရေအတွက် မဖြည့်ရသေး' : '');
  }
  function renderReports() {
    const ts = (state.data.trials || []).slice().sort((a, b) => String(b.end || b.start).localeCompare(String(a.end || a.start)));
    if (!ts.length) return '<p class="empty">還沒有試作。業務在打卡網頁選「試作」或「推廣」→「開始新的試作」，結束時填結果，報告會自動產生在這裡。<span class="my">နှိုင်းယှဉ်မှု မရှိသေးပါ။ ဝန်ထမ်းသည် မှတ်တမ်းတင် ဝဘ်တွင်「နှိုင်းယှဉ်」သို့မဟုတ်「စံပြ」→「နှိုင်းယှဉ်မှု အသစ် စတင်ရန်」ကို ရွေးချယ်ပြီး ပြီးဆုံးချိန်တွင် ရလဒ်ဖြည့်ပါက အစီရင်ခံစာသည် ဤနေရာတွင် အလိုအလျောက် ထွက်ပေါ်လာမည်။</span></p>';
    const f = state.rf;
    const opt = (key, label, values) => `<select data-filter="${key}" aria-label="${label}／${BI[label]}"><option value="">全部${label}</option>${values.map(v => `<option value="${esc(v)}`
      + `"${f[key] === v ? ' selected' : ''}>${esc(key === 'area' ? regionBi(v) : v)}</option>`).join('')}</select>`;
    const uniq = k => [...new Set(ts.map(t => t[k]).filter(Boolean))];
    const list = ts.filter(t => (!f.status || t.status === f.status) && (!f.area || t.area === f.area) && (!f.staff || t.staff === f.staff) && (!f.cat || t.cat === f.cat));
    const pill = s => `<span class="pill ${s === '成功' ? 'p-grn' : s === '失敗' ? 'p-red' : s === '進行中' ? 'p-yel' : ''}">${esc(s)}</span>`;
    const rep = t => t.hasReport ? `<button class="btn" type="button" data-report="${esc(t.id)}">⬇ 下載 Word</button>`
      : t.report === '待產生' ? '<span class="sub">報告產生中（約 10 分鐘）<span class="my">အစီရင်ခံစာ ထုတ်နေသည်（၁၀ မိနစ်ခန့်）</span></span>' : t.report === '產生失敗' ? byRole('<div><span class="pill p-red">報告產生失敗<span class="my">အစီရင်ခံစာ ထုတ်မရပါ</span></span><br><span class="sub">到試算表「試作」分頁，把「報告狀態」改回「待產生」、「報告重試」改 0，會再做一次<span class="my">Sheet 「試作」 (နှိုင်းယှဉ်) စာမျက်နှာသို့ သွား၍ 「報告狀態」 (အစီရင်ခံစာ အခြေအနေ) ကို 「ထုတ်ရန်」 သို့ ပြန်ပြောင်းပြီး 「報告重試」 (ကြိုးစားမှု) ကို 0 သို့ ပြောင်းပါက ထပ်မံ လုပ်ဆောင်ပါမည်</span></span></div>', '<span class="pill p-red">報告產生失敗，請總經理重新產生<span class="my">အစီရင်ခံစာ ထုတ်မရပါ၊ ပြန်ထုတ်ပေးရန် အထွေထွေမန်နေဂျာကို ပြောပါ</span></span>') : '<span class="sub">結束後才有報告<span class="my">ပြီးဆုံးပြီးမှ အစီရင်ခံစာ ထွက်မည်</span></span>';
    return `<div class="filters">${opt('status', '結果', ['進行中', '成功', '失敗', '結束'])}${opt('cat', '類別', uniq('cat'))}${opt('area', '地區', uniq('area'))}${opt('staff', '業務', uniq('staff'))}</div>
      <div class="tbl"><table><thead><tr><th>編號</th><th>類別</th><th>客戶</th><th>品項</th><th>期間</th><th>結果</th><th>量測</th><th>報告</th></tr></thead><tbody>
      ${list.map(t => `<tr><td>${esc(t.id)}</td><td>${esc(t.cat)}</td><td><a href="javascript:void 0" data-go="${esc(t.cid)}">${esc(t.name)}</a><br><span class="sub">${esc(regionBi(t.area || ''))}`
        + `・${staffTag(t.staff, '')}</span></td>
        <td>${esc(cropText(t.item || '—'))}<br><span class="sub">${esc(seedText(t))}</span></td><td>${esc(t.start || '')} ～ ${esc(t.end || '')}</td><td>${pill(t.status)}`
          + `${t.reason ? `<br><span class="sub">${esc(t.reason)}</span>` : ''}</td>
        <td class="sub">${[t.height !== '' && t.height != null ? '株高／အပင်အမြင့် ' + esc(t.height) : '', t.grains !== '' && t.grains != null ? '穗粒／အစေ့ ' + esc(t.grains) : '', t.yield !== '' && t.yield != null ? '產量／အထွက်နှုန်း ' + esc(t.yield) + ' ' + esc(wordBi(t.yieldUnit || '')) : '', t.score ? '評分／အမှတ် ' + esc(t.score) : ''].filter(Boolean).join('<br>') || '—'}`
          + `</td><td>${rep(t)}</td></tr>`).join('') || '<tr><td colspan="8" class="empty">沒有符合篩選的試作<span class="my">စစ်ထုတ်မှုနှင့် ကိုက်ညီသော နှိုင်းယှဉ်မှု မရှိပါ</span></td></tr>'}
      </tbody></table></div><p class="sub">共 ${list.length} 件。Word 報告也存在該客戶的雲端硬碟資料夾。<span class="my">စုစုပေါင်း ${list.length} ခု။ Word အစီရင်ခံစာကို ထိုဖောက်သည်၏ Drive ဖိုင်တွဲတွင်လည်း သိမ်းထားသည်။</span></p>`;
  }

  /** base64 → 檔案下載（錄音報告用；0526 抓BUG C3：原本 Uint8Array.from(atob, 每字一個函式) 幾 MB 慢 20～40 倍，改一般迴圈） */
  function saveB64(data, mime, name) {
    const s = atob(data), bytes = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  // 0526 抓BUG C2：錄音報告的進度、結果訊息附緬文（緬文示意，待校對）
  const AREQ_MSG = {
    busy: '正在做錄音報告，約需一兩分鐘…／အသံ အစီရင်ခံစာ ပြုလုပ်နေသည်၊ ၁～၂ မိနစ်ခန့် စောင့်ပါ…',
    partial: '已下載，但報告不完整（原因在報告最後；過半小時再按會重做）／ဒေါင်းလုဒ်ပြီး၊ သို့သော် အစီရင်ခံစာ မပြည့်စုံပါ (အကြောင်းရင်း အစီရင်ခံစာ အဆုံးတွင် ကြည့်ပါ၊ နာရီဝက်ကြာမှ ထပ်နှိပ်လျှင် ပြန်ထုတ်မည်)',
    timeout: '報告還在做，過一兩分鐘再按一次就能下載／အစီရင်ခံစာ ပြုလုပ်နေဆဲ၊ ၁～၂ မိနစ်နေမှ ထပ်နှိပ်လျှင် ဒေါင်းနိုင်မည်',
    fail: '下載失敗，請再試／ဒေါင်းလုဒ် မအောင်မြင်ပါ၊ ထပ်ကြိုးစားပါ',
    server: '／မအောင်မြင်ပါ၊ ခဏနေမှ ထပ်နှိပ်ပါ' // 接在後台的中文訊息後面
  };
  /** 錄音報告：一筆拜訪一個狀態（中文、緬文兩顆共用，後台按一顆就兩種一起做）；更新「現在畫面上」的按鈕和訊息，不用按下去那顆的舊參照（重畫後它已經不在畫面上） */
  async function downloadAudioReport(btn) {
    const id = btn.dataset.areport;
    if (state.areq[id] && state.areq[id].busy) return;
    const setQ = (busy, msg) => {
      state.areq[id] = { busy, msg };
      document.querySelectorAll('[data-areport]').forEach(b => { if (b.dataset.areport === id) b.disabled = busy; });
      document.querySelectorAll('[data-areqmsg]').forEach(s => { if (s.dataset.areqmsg === id) s.textContent = msg; });
    };
    setQ(true, AREQ_MSG.busy);
    try {
      const r = await api({ action: 'audioReport', visitId: id, lang: btn.dataset.lang === 'my' ? 'my' : 'zh' });
      if (!r.ok) { setQ(false, hasMy(r.message) ? r.message : (r.message || '下載失敗') + AREQ_MSG.server); return; } // 後台的原因自己有緬文就不再接一段
      if (!r.data) { setQ(false, AREQ_MSG.fail); return; }
      saveB64(r.data, r.mime, r.name);
      setQ(false, r.complete === false ? AREQ_MSG.partial : '');
    } catch (e) {
      setQ(false, e && e.timeout ? AREQ_MSG.timeout : AREQ_MSG.fail);
    }
  }
  async function downloadReport(btn) {
    if (btn.dataset.areport) return downloadAudioReport(btn); // 0.5.26 錄音報告
    // 0.4.75（1號主管清單低9）：存 innerHTML，緬文小字才不會黏成一串
    // 0.4.85 低4：原文字記在 data 屬性（第一次按才記）——失敗一次後按鈕變成錯誤訊息，再按時不能把錯誤訊息當原文字
    if (btn.dataset.label == null) btn.dataset.label = btn.innerHTML;
    const label = btn.dataset.label, id = btn.dataset.report, busy = state.reportBusy || (state.reportBusy = {});
    // 等的時候履歷可能重畫過，按下去那顆已經不在畫面上：結果寫到現在畫面上的那顆（第30任，抓BUG第30輪）
    const shown = fn => [btn].concat(Array.from(document.querySelectorAll('[data-report]')).filter(b => b !== btn && b.dataset.report === id)).forEach(fn);
    if (busy[id]) return;
    busy[id] = true;
    shown(reportButtonBusy);
    let failed = '';
    try {
      const r = await api({ action: 'report', trialId: id });
      if (!r.ok) { failed = r.message || '下載失敗／ဒေါင်းလုဒ် မအောင်မြင်'; return; }
      // 試作報告這段自己寫完整（不叫 saveB64）：舊測試 test-boss0485 只拿 downloadReport 單獨跑；解碼一樣用一般迴圈（0526 抓BUG C3）
      const s = atob(r.data), bytes = new Uint8Array(s.length);
      for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([bytes], { type: r.mime }));
      const a = document.createElement('a'); a.href = url; a.download = r.name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (e) {
      failed = '下載失敗，請再試／ဒေါင်းလုဒ် မအောင်မြင်ပါ၊ ထပ်ကြိုးစားပါ';
    } finally {
      delete busy[id];
      shown(b => { b.disabled = false; if (failed) b.textContent = failed; else b.innerHTML = b.dataset.label || label; });
    }
  }
  function reportButtonBusy(btn) {
    if (btn.dataset.label == null) btn.dataset.label = btn.innerHTML;
    btn.textContent = '下載中…／ဒေါင်းနေသည်';
    btn.disabled = true;
  }

  /* ───── 工作進度（2C）：每位業務的數字、月計劃達成、各地區統計 ───── */
  function monthsBack(n) {
    const out = [];
    const [y, m] = state.data.today.split('-').map(Number);
    for (let i = 0; i < n; i++) { const d = new Date(Date.UTC(y, m - 1 - i, 1)); out.push(d.toISOString().slice(0, 7)); }
    return out;
  }
  /** 工作進度「打開才看」的兩塊（目標明細、目標怎麼算）：打開了就記著，換月份、重新整理、別的月份晚到而重畫時照樣開著（bindNav7 記進 state.planOpen） */
  const planBoxTag = key => `<details class="plandet" data-planbox="${key}"${(state.planOpen || {})[key] ? ' open' : ''}>`;
  /** 目標怎麼算：平常收起來，看不懂數字、要訂新目標時才打開（第30任） */
  const goalRulesHtml = () => planBoxTag('rules') + '<summary>目標怎麼算<span class="my">ပစ်မှတ် တွက်ပုံ</span></summary><ul class="list">' + [
    ['類別「農戶」：拜訪次數只算一般拜訪；其他指標算全部農民（試作、推廣、一般都算）。',
      'အမျိုးအစား 「လယ်သမား」： 「သွားရောက်သည့် အကြိမ်」 တွင် ပုံမှန်သွားရောက်မှုကိုသာ တွက်သည်； အခြား အညွှန်းများတွင် လယ်သမားအားလုံးကို တွက်သည်（နှိုင်းယှဉ်၊ စံပြ၊ ပုံမှန် အားလုံး ထည့်တွက်သည်）။'],
    ['開始試作、完成試作的類別只能選試作、推廣；簽約只能選盤商、種子商。選別的會寫「類別選錯，算不出來」。',
      '「နှိုင်းယှဉ် စတင်」 နှင့် 「နှိုင်းယှဉ် ပြီးဆုံး」 အတွက် အမျိုးအစားအဖြစ် နှိုင်းယှဉ် သို့မဟုတ် စံပြကိုသာ ရွေးနိုင်သည်； 「စာချုပ်」 အတွက် ကုန်သည် သို့မဟုတ် မျိုးစေ့ဆိုင်ကိုသာ ရွေးနိုင်သည်။ အခြား အမျိုးအစား ရွေးထားလျှင် 「အမျိုးအစား ရွေးမှား၊ တွက်မရ」 ဟု ပေါ်မည်။'],
    ['開始試作算當初開始的那位業務，客戶後來換給別人也不變。完成試作包含成功、失敗、結束（沒填成功或失敗的）。',
      '「နှိုင်းယှဉ် စတင်」 ကို မူလ စတင်ခဲ့သော ဝန်ထမ်းအတွက် တွက်သည်၊ နောက်ပိုင်း ဖောက်သည်ကို အခြားဝန်ထမ်းထံ လွှဲလိုက်လျှင်လည်း မပြောင်းပါ။ 「နှိုင်းယှဉ် ပြီးဆုံး」 တွင် အောင်မြင်၊ မအောင်မြင်၊ ပြီးဆုံး（အောင်မြင်/မအောင်မြင် မရေးထားသည်များ） သုံးမျိုးလုံး ပါဝင်သည်။'],
    ['改目標只影響這個月和以後。每個月過完，系統會把當月的目標存下來，看以前的月份用當時的目標。',
      'ပစ်မှတ်ကို ပြင်လျှင် ဤလနှင့် နောက်ပိုင်းလများအတွက်သာ အကျုံးဝင်သည်။ လတစ်လ ကုန်သွားတိုင်း စနစ်က ထိုလ၏ ပစ်မှတ်ကို သိမ်းထားမည်၊ ယခင်လများကို ကြည့်လျှင် ထိုစဉ်က ပစ်မှတ်ဖြင့် ပြမည်။']
  ].map(([zh, my]) => `<li>${zh}<span class="my">${my}</span></li>`).join('') + '</ul></details>';
  function renderProgress() {
    const months = monthsBack(6);
    if (!state.pm) state.pm = months[0];
    const sel = `<div class="filters"><select data-month="1" aria-label="月份／လ">${months.map(m => `<option value="${m}"${m === state.pm ? ' selected' : ''}>${m.slice(0, 4)}`
      + ` 年 ${Number(m.slice(5))} 月／${m.slice(0, 4)} နှစ် ${Number(m.slice(5))} လ</option>`).join('')}</select></div>`;
    const p = state.prog[state.pm];
    if (!p) return sel + '<p class="sub">讀取中…<span class="my">ဖတ်နေသည်</span></p>';
    if (!p.ok) return sel + `<p class="empty">${esc(p.message || '讀取失敗／ဖတ်ရှုမှု မအောင်မြင်')}</p>`;
    const pastMonth = state.pm === months[0] ? 0 : Number(state.pm.slice(5));
    const planHtml = list => list.length ? `<div class="plans">${list.map(x => x.wrongCat ? `<span>${goalHtml(x, pastMonth)} ${WRONG_CAT}</span>` : `<span>${goalHtml(x, pastMonth)}<span class="bar"><i style="width:${Math.max(0, Math.min(100, x.pct))}`
      + `%"></i></span>${x.done}／${x.target}${x.done >= x.target ? ' <span class="pill p-grn">達成</span>' : ''}${planParts(x)}</span>`).join('')}</div>` : '<span class="sub">沒有目標<span class="my">ပစ်မှတ် မရှိပါ</span></span>';
    const cats = ['試作', '推廣', '農戶', '盤商', '種子商']; // 「農戶」顯示成「一般拜訪」；盤商、種子商分開算（2026-11-11 董事長）
    // 0.4.85 中5：各地區表選過去月份時只有拜訪數照月份，客戶數、進行中試作是今天的 → 表頭寫所選月份、那幾欄標（目前）
    // 第26任 抓BUG第2輪 主管組5：各地區表預設排除測試帳號（後台 regions），勾「顯示測試資料」才用含測試帳號的 regionsAll（舊後台沒有就照用 regions）
    // 第24任 第七批設計版 K：一張全員對照表（一列一人：拜訪、新客戶、試作、三個目標達成率）；全部是 0 的人收到表格下面一行；測試帳號預設不列
    const ppl = p.staff.filter(x => state.showTest || !isTestStaff(x.name));
    const zero = x => !x.visits && !x.newCustomers && !x.trialsStarted && !x.trialsEnded && !(x.plan || []).some(y => y.done);
    // 一格的內容包成一塊：手機寬時這一格是彈性排版，散開的話每一段各佔一欄，達成率會被擠成一個字一行（第30任）
    const goal = (person, i) => {
      const plan = (person.plan || [])[i];
      if (!plan) return '—';
      const reached = `<b>${Math.round(Math.max(0, Number(plan.pct) || 0))}%</b>（${plan.done}／${plan.target}）`;
      return `<div>${goalHtml(plan, pastMonth)} ${plan.wrongCat ? WRONG_CAT : reached}</div>`;
    };
    const live = ppl.filter(x => !zero(x)), idle = ppl.filter(zero);
    // 選了過去的月份就寫那個月，不寫「本月」（第30任，抓BUG第32輪）
    const monthNo = Number(state.pm.slice(5)), noneText = state.pm === months[0]
      ? { some: '本月尚無紀錄／ဤလ မှတ်တမ်း မရှိသေး', all: '本月大家都還沒有紀錄<span class="my">ဤလတွင် အားလုံး မှတ်တမ်း မရှိသေးပါ</span>' }
      : { some: `${monthNo} 月沒有紀錄／${monthNo} လပိုင်း မှတ်တမ်း မရှိ`, all: `${monthNo} 月大家都沒有紀錄<span class="my">${monthNo} လပိုင်း မည်သူမှ မှတ်တမ်း မရှိပါ</span>` };
    return sel + `<h3>全員對照（${esc(p.label)}）<span class="my">ဝန်ထမ်း အားလုံး နှိုင်းယှဉ်ချက် (${Number(state.pm.slice(5))} လပိုင်း)</span></h3><div class="tbl"><table><thead><tr><th>業務</th><th>拜訪</th>${cats.map(c => `<th>${c === '農戶' ? '一般拜訪' : c}</th>`).join('')}<th>拜訪過的客戶</th><th>新增客戶</th><th>試作 開始／完成</th><th>目標 1<span class="my">ပစ်မှတ် ၁</span></th><th>目標 2<span class="my">ပစ်မှတ် ၂</span></th><th>目標 3<span class="my">ပစ်မှတ် ၃</span></th></tr></thead><tbody>
      ${live.map(x => `<tr><td data-label="業務／ဝန်ထမ်း"><b>${esc(x.name)}</b></td><td data-label="拜訪／သွားရောက်">${x.visits}</td>${cats.map(c => `<td data-label="${c === '農戶' ? '一般拜訪／ပုံမှန်သွားရောက်' : trialCatBi(c)}`
        + `">${(x.byCategory || {})[c] || 0}</td>`).join('')}`
        + `<td data-label="拜訪過的客戶／သွားရောက်ခဲ့သော ဖောက်သည်">${x.customersVisited}</td><td data-label="新增客戶／ဖောက်သည်အသစ်">${x.newCustomers}</td><td data-label="試作 開始／完成／နှိုင်းယှဉ် စတင်／ပြီးဆုံး">${x.trialsStarted}`
        + `／${x.trialsEnded}</td><td data-label="目標 1／ပစ်မှတ် ၁">${goal(x, 0)}</td><td data-label="目標 2／ပစ်မှတ် ၂">${goal(x, 1)}</td><td data-label="目標 3／ပစ်မှတ် ၃">${goal(x, 2)}</td></tr>`).join('') || `<tr><td colspan="13" class="empty">${ppl.length ? noneText.all : '沒有業務帳號<span class="my">ဝန်ထမ်း အကောင့် မရှိပါ</span>'}</td></tr>`}
      </tbody></table></div>${idle.length ? `<p class="sub notask">${noneText.some}：${idle.map(x => esc(x.name)).join('、')}</p>` : ''}
      ${planBoxTag('detail')}<summary>每位業務的目標明細<span class="my">ဝန်ထမ်းတစ်ဦးချင်း ပစ်မှတ် အသေးစိတ်</span></summary><ul class="list">${ppl.map(person => `<li><b>${esc(person.name)}`
        + `</b> ${planHtml(person.plan)}</li>`).join('')}</ul></details>
      <h3>各地區（${esc(p.label)}）<span class="my">ဒေသအလိုက် (${Number(state.pm.slice(5))} လပိုင်း)</span></h3><div class="tbl"><table><thead><tr><th>地區</th><th>農民（目前）<span class="my">လယ်သမား（လက်ရှိ）</span></th><th>盤商（目前）<span class="my">ကုန်သည်（လက်ရှိ）</span></th><th>種子商（目前）<span class="my">မျိုးစေ့ဆိုင်（လက်ရှိ）</span></th><th>${Number(state.pm.slice(5))} 月拜訪<span class="my">${Number(state.pm.slice(5))} လ သွားရောက်မှု</span></th><th>進行中的試作（目前）<span class="my">လုပ်ဆောင်ဆဲ နှိုင်းယှဉ်မှု（လက်ရှိ）</span></th></tr></thead><tbody>      ${(state.showTest && p.regionsAll ? p.regionsAll : p.regions).map(r => `<tr><td>${esc(wordBi(regionBi(r.area)))}`
        + `</td><td>${r.customers}</td><td>${r.dealers}</td><td>${r.seeds || 0}</td><td>${r.visits}</td><td>${r.trialsActive}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">還沒有客戶<span class="my">ဖောက်သည် မရှိသေးပါ</span></td></tr>'}
      </tbody></table></div><p class="sub">${byRole('目標在試算表「計劃」分頁設定：月份空白＝每個月都適用；業務空白＝每位業務各自的目標；', '目標由總經理訂，要改請找總經理。')}指標有拜訪次數、拜訪客戶數、新增客戶、開始試作、完成試作、簽約（盤商、種子商結案「已簽約」；還在等主管確認、被退回的不算；類別空白＝兩種都算）。新增客戶的類別填「農戶」時，會另外列出試作、推廣、一般農民各幾位。<span class="my">${byRole('ပစ်မှတ်ကို Sheet 「စီမံချက်」 စာမျက်နှာတွင် သတ်မှတ်သည် - လ အလွတ်＝လစဉ် အကျုံးဝင်； ဝန်ထမ်း အလွတ်＝ဝန်ထမ်းတစ်ဦးချင်းစီ၏ ပစ်မှတ်； ', 'ပစ်မှတ်ကို အထွေထွေမန်နေဂျာက သတ်မှတ်သည်၊ ပြင်လိုလျှင် အထွေထွေမန်နေဂျာကို ဆက်သွယ်ပါ။ ')}အညွှန်းများမှာ သွားရောက်မှု အကြိမ်၊ သွားရောက်ခဲ့သော ဖောက်သည်၊ ဖောက်သည်အသစ်၊ နှိုင်းယှဉ် စတင်၊ နှိုင်းယှဉ် ပြီးဆုံး၊ စာချုပ်ချုပ် (ကုန်သည်/မျိုးစေ့ဆိုင် စာချုပ်ချုပ်ပြီး； စစ်ဆေးဆဲ/ပယ်ချ မပါ； အမျိုးအစား အလွတ်＝နှစ်မျိုးလုံး တွက်သည်)။ ဖောက်သည်အသစ်တွင် 「လယ်သမား」 ဖြည့်ပါက နှိုင်းယှဉ်၊ စံပြ၊ ပုံမှန် အရေအတွက် ထပ်ခွဲပြမည်။</span></p>${goalRulesHtml()}`;
  }
  /* ───── 任務：主管、總經理派給業務（每條跟著一位農民）；總經理另外派給主管（可以不指定客戶）（2026-11-12）─────
     業務在手機打勾；主管在這裡「我的任務」按「完成了」 */
  const isGM = () => state.data.role === '總經理';
  /** 同一件事，總經理和主管能做的不一樣（試算表、資料管理只有總經理打得開）：照登入的人挑一句 */
  const byRole = (gmText, bossText) => (isGM() ? gmText : bossText);
  // 總經理BUG(2號)中2：主管看過的回覆時間記在這台電腦（不加試算表欄位）；回覆時間變了＝有新回覆。換電腦第一次會全部標新回覆
  function seenKey() { return 'farm-brief-seen-' + String((state.data && state.data.account) || ''); }
  // 讀不到瀏覽器儲存（無痕模式、被擋）回 null：記不住看過沒，就不標新回覆（不然每次打開都一直亮紅點）
  function seenReplies() { try { if (typeof localStorage === 'undefined') return null; return JSON.parse(localStorage.getItem(seenKey()) || '{}') || {}; } catch (e) { return null; } }
  const seenNow = {}; // 瀏覽器空間滿、存不進去時，至少這次開著記得：不然打開那份會一直重畫停不下來（第30任，抓BUG第30輪）
  function markReplySeen(b) { seenNow[seenKey() + b.id] = String(b.replyAt || ''); const s = seenReplies(); if (!s) return; s[b.id] = String(b.replyAt || ''); try { localStorage.setItem(seenKey(), JSON.stringify(s)); } catch (e) { /* 無痕模式存不了 */ } }
  function newReply(b) {
    if (!(b && b.reply && b.replyAt && state.data && state.data.role !== '總經理')) return false;
    if (seenNow[seenKey() + b.id] === String(b.replyAt)) return false;
    const s = seenReplies(); return !!s && s[b.id] !== String(b.replyAt);
  }
  // 0.4.24：客戶已結案、任務還沒做 → 標出來，主管看得到該取消；0.4.25 主管「我的任務」也標（第5任獨立審查 低4）
  const ENDED_PILL = '<span class="pill p-red">客戶已結案<span class="my">ဖောက်သည် စာရင်းပိတ်ပြီး</span></span>';
  const closedPill = t => (t.status === '待辦' && t.cid && (state.data.customers || []).some(c => c.id === t.cid && c.status === '已結束') ? ENDED_PILL + ' ' : '');
  function taskLine(t, cancel) {
    const who = t.cid ? `<b><a href="javascript:void 0" data-go="${esc(t.cid)}">${esc(t.name)}</a></b>：` : '';
    // 0.4.24：客戶已結案、任務還沒做 → 標出來，主管看得到該取消（業務手機上這條也沒有「去拜訪」了）
    return `<li>${who}${closedPill(t)}${t.by === '系統建議' ? '<span class="pill p-yel">系統</span> ' : ''}${biHtml(t.text, taskMy(t))}
        <span class="sub">${wordHtml(t.by || '')} ${esc(String(t.at).slice(5, 16))} 派／ပေး</span>${cancel ? ` <button class="btn" type="button" data-taskcancel="${esc(t.id)}">取消</button>` : ''}</li>`;
  }
  function renderTasks() {
    const d = state.data;
    const tasks = d.tasks || [];
    const max = d.maxTasks || 10;
    const staff = d.staffList || []; // [{ account, name }]：用帳號派，同名也分得出來（R4-04）
    const bosses = isGM() ? (d.bossList || []) : [];
    const isBossAcct = acct => bosses.some(b => b.account === acct);
    const taskCusts = d.customers.filter(c => c.status !== '已結束').sort((a, b) => String(a.name).localeCompare(String(b.name))); // 農民、盤商、種子商都能派
    const allCust = d.customers.slice().sort((a, b) => String(a.name).localeCompare(String(b.name)));
    // 原本一打開就選好名單第一位，忘了改就派給別人。兩位以上要自己選；只有一位照舊先選好。
    //   別頁帶過來、打到一半放回來的人照樣先選好；那個人已經不在名單（停用）就當成還沒選（第29任，人性化 A8）
    const people = staff.concat(bosses), mustPick = people.length >= 2;
    const f = state.tf || (state.tf = { staff: '', cid: '', text: '' });
    if (!people.some(person => person.account === f.staff)) f.staff = people.length === 1 ? people[0].account : '';
    dropGoneTaskCust();
    const toBoss = isBossAcct(f.staff);
    const openOf = acct => tasks.filter(t => t.status === '待辦' && t.account === acct);
    // 主管自己的任務（總經理派的）：放最上面，按「完成了」
    const mine = d.role === '主管' ? openOf(d.account) : [];
    const myBox = d.role === '主管' ? `<h3>我的任務 <span class="sub">（總經理派給你的）<span class="my">（အထွေထွေမန်နေဂျာက သင့်ထံ ပေးထားသည်）</span></span></h3><ul class="mytasks">${mine.map(t => `<li><span>${t.cid ? `<b><a href="javascript:void 0" data-go="${esc(t.cid)}`
      + `">${esc(t.name)}</a></b>：` : ''}`
      + `${closedPill(t)}${biHtml(t.text, taskMy(t))}
        <span class="sub">${esc(t.by || '')} ${esc(String(t.at).slice(5, 16))} 派／ပေး</span></span><button class="btn" type="button" data-mytaskdone="${esc(t.id)}">完成了</button></li>`).join('') || '<li class="empty">沒有任務</li>'}</ul>` : '';
    const opt = s => `<option value="${esc(s.account)}"${f.staff === s.account ? ' selected' : ''}>${esc(s.name)}（${esc(s.account)}）</option>`;
    const custSel = mustPick && !f.staff
      ? '<select id="tFarmer" aria-label="哪一位客戶（可以不選）／ဘယ်ဖောက်သည်လဲ (မရွေးလည်း ရသည်)" disabled><option value="">先選派給誰／တာဝန်ပေးမယ့်သူကို အရင်ရွေးပါ</option></select>'
      : toBoss
      ? `<select id="tFarmer" aria-label="哪一位客戶（可以不選）／ဘယ်ဖောက်သည်လဲ (မရွေးလည်း ရသည်)"><option value="">— 不指定客戶／ဖောက်သည် မရွေး —</option>${allCust.map(c => `<option value="${esc(c.id)}"${f.cid === c.id ? ' selected' : ''}`
        + `>${esc(c.name)}${esc(sameNameNo(c))}｜${esc(kindBi(c.kind || c.type || '農民'))}${c.area ? '｜' + esc(regionBi(c.area)) : ''}</option>`).join('')}</select>`
      : (() => {
        const selName = ((staff.find(s => s.account === f.staff) || {}).name) || '';
        const fo = c => `<option value="${esc(c.id)}"${f.cid === c.id ? ' selected' : ''}>${esc(c.name)}${esc(sameNameNo(c))}${c.area ? '｜' + esc(regionBi(c.area)) : ''}${c.staff ? '（' + staffTag(c.staff) + '）' : ''}</option>`;
        // 第24任 第七批設計版 J：選了業務後只列他負責的客戶（原本其他人的也列在後面，名單太長）
        const own = selName ? taskCusts.filter(c => c.staff === selName) : taskCusts.slice();
        const pre = f.cid && !own.some(c => c.id === f.cid) ? taskCusts.find(c => c.id === f.cid) : null; if (pre) own.push(pre); // 第26任 低風險修正3①：從可疑拜訪「派任務追問」帶過來的客戶不是這位業務負責的 → 也列進選單（原本選單空白、派不出去）
        const group = type => { // 盤商、種子商另外一組，跟農民同名也不會選錯
          const list = own.filter(c => (c.type || '農民') === type);
          return list.length ? `<optgroup label="${esc(kindBi(type))}">${list.map(fo).join('')}</optgroup>` : '';
        };
        return `<select id="tFarmer" aria-label="哪一位客戶（可以不選）／ဘယ်ဖောက်သည်လဲ (မရွေးလည်း ရသည်)"><option value="">${own.length ? '— 不指定客戶（一般任務）—／— ဖောက်သည် မသတ်မှတ်ပါ (သာမန် လုပ်ငန်း) —' : '（這位業務沒有負責的客戶）／(ဤဝန်ထမ်းတွင် တာဝန်ယူသော ဖောက်သည် မရှိပါ)'}</option>`
          + ['農民', '盤商', '種子商'].map(group).join('') + '</select>';
      })();
    const pickFirst = mustPick ? `<option value=""${f.staff ? '' : ' selected'}>請選擇派給誰／တာဝန်ပေးမယ့်သူ ရွေးပါ</option>` : '';
    const form = staff.length || bosses.length ? `<h3>派出任務</h3>${leftHtml()}<form class="taskform" id="taskForm">
        ${draftBackHtml('task', '任務內容')}
        <select id="tStaff" aria-label="派給誰／ဘယ်သူ့ကို တာဝန်ပေးမလဲ">${pickFirst}${bosses.length ? `<optgroup label="業務／ဝန်ထမ်း">${staff.map(opt).join('')}</optgroup>`
          + `<optgroup label="主管／မန်နေဂျာ">${bosses.map(opt).join('')}</optgroup>` : staff.map(opt).join('')}`
          + `</select>
        ${custSel}
        <input id="tText" maxlength="200" placeholder="${toBoss ? '任務內容，例如：這週整理 A 區價格、陪新業務跑一趟／လုပ်ငန်း အကြောင်းအရာ၊ ဥပမာ - ဤအပတ် A ဒေသ ဈေးစုရန်၊ ဝန်ထမ်းသစ်နှင့် လိုက်သွားရန်' : '任務內容，例如：送肥料樣品、量株高／လုပ်ငန်း အကြောင်းအရာ၊ ဥပမာ - မြေဩဇာ နမူနာ ပို့ရန်၊ အပင်အမြင့် တိုင်းရန်'}`
          + `" value="${esc(f.text)}">
        <button class="btn" type="submit" id="tAdd">${toBoss ? '派給主管' : '派給業務'}</button>
        <span class="${msgClass(state.taskMsg)}" id="tMsg" aria-live="polite">${esc(state.taskMsg || '')}</span></form>`
      : '<p class="empty">還沒有啟用的業務帳號，先在「更多 → 業務帳號」開通。<span class="my">ဖွင့်ထားသော ဝန်ထမ်း အကောင့် မရှိသေးပါ၊ 「နောက်ထပ် → ဝန်ထမ်း အကောင့်」 တွင် အရင်ဖွင့်ပါ။</span></p>';
    const block = (s, canCancel) => {
      const list = openOf(s.account);
      if (!list.length) return ''; // 第24任 第七批設計版 J：沒任務的人合成一行（見 noTask）
      return `<h3>${esc(s.name)}（${esc(s.account)}）　<span class="sub">還有 ${list.length} 件沒做完（每人最多 ${max} 件）<span class="my">မပြီးသေး ${list.length} ခု ကျန်（တစ်ဦး အများဆုံး ${max}`
        + ` ခု）</span></span></h3><ol class="tasks">${list.map(t => taskLine(t, canCancel)).join('')}</ol>`;
    };
    // 收任務的帳號查不到（被改名、刪掉）：只有總經理看得到、能取消（R8-07）
    // 主管BUG#5（1號 0.4.63）：帳號停用的人不在 staffList／bossList，他沒做完的任務原本整條消失、取消不了，卻還佔 10 條上限
    // → 不在名單裡的待辦都列出來：總經理看全部；主管看派給業務的（後台 taskCancel_ 本來就允許主管取消業務的任務）
    const listed = new Set(staff.concat(bosses).map(s => String(s.account)));
    const orphan = tasks.filter(t => t.status === '待辦' && !listed.has(String(t.account)) && (isGM() || t.role === '業務'));
    const noTask = arr => { const z = arr.filter(s => !openOf(s.account).length); return z.length ? `<p class="sub notask">沒有任務／လုပ်ငန်း မရှိ：${z.map(s => esc(s.name)).join('、')}</p>` : ''; };
    const open = staff.map(s => block(s, true)).join('') + noTask(staff) + (bosses.length ? '<h3>派給主管的任務</h3>' + bosses.map(s => block(s, true)).join('') + noTask(bosses) : '')
      + (orphan.length ? `<h3>帳號停用或查不到的人沒做完的任務<span class="my">အကောင့် ပိတ်ထားသူ သို့မဟုတ် ရှာမတွေ့သူ၏ မပြီးသေးသော လုပ်ငန်းများ</span> <span class="sub">（帳號停用、改名或刪掉；可以按取消，免得佔掉 10 條上限）<span class="my">（အကောင့် ပိတ်ထားခြင်း၊ နာမည်ပြောင်းခြင်း သို့မဟုတ် ဖျက်လိုက်ခြင်း ဖြစ်နိုင်သည်၊ ၁၀ ခု ကန့်သတ်ချက် မပြည့်စေရန် ပယ်ဖျက်နိုင်သည်）</span></span></h3><ol class="tasks">${orphan.map(t => taskLine(t, true).replace('</li>', ` <span class="sub">｜${staffTag(t.staff)}`
        + `（${esc(t.account)}）</span></li>`)).join('')}</ol>` : '');
    // 完成清單：主管看不到總經理派給別的主管的任務
    const done = tasks.filter(t => t.status !== '待辦' && (t.role !== '主管' || isGM() || t.account === d.account)).sort((a, b) => String(b.doneAt).localeCompare(String(a.doneAt)));
    return myBox + form + open + `<h3>最近 30 天完成或取消的</h3><ul class="donetasks">${done.map(t => `<li>${t.status === '已完成' ? '<span class="pill p-grn">完成</span>' : '<span class="pill">取消</span>'}
      ${t.noVisit ? '<span class="pill p-yel">沒有拜訪紀錄<span class="my">သွားရောက် မှတ်တမ်း မရှိပါ</span></span> ' : ''}${t.cid ? `<b>${esc(t.name)}</b>：` : ''}${t.by === '系統建議' ? '<span class="pill p-yel">系統</span> ' : ''}${biHtml(t.text, taskMy(t))}<span class="sub">｜${staffTag(t.staff)}`
        + `${t.role === '主管' ? '（主管／မန်နေဂျာ）' : ''}｜${esc(String(t.doneAt).slice(5, 16))}${t.doneBy === '系統（已拜訪）' ? '（去拜訪後自動完成／သွားရောက်ပြီးနောက် အလိုအလျောက် ပြီးဆုံးမည်）' : ''}${t.noVisit ? '（業務自己打勾，打勾那天還沒有打卡／ဝန်ထမ်း ကိုယ်တိုင် အမှန်ခြစ်ထားသည်၊ အမှန်ခြစ်သည့်နေ့တွင် သွားရောက် မှတ်တမ်းတင်ထားခြင်း မရှိသေးပါ）' : ''}`
        + `${t.status === '取消' ? '（' + esc(t.doneBy) + ' 取消／' + esc(wordMy(t.doneBy) || t.doneBy) + ' ပယ်ဖျက်）' : ''}</span></li>`).join('') || '<li class="empty">還沒有</li>'}</ul>`;
  }
  const TASK_OFFLINE_TEXT = '連不上伺服器，請再按一次（不會派成兩條）／ဆာဗာနှင့် ချိတ်မရပါ၊ ထပ်နှိပ်ပါ（နှစ်ခု ဖြစ်မသွားပါ）';
  function bindTasks() {
    const leftOf = rid => leftTasks().find(one => one.rid === rid);
    const againBtn = rid => Array.from($('panel').querySelectorAll('[data-taskagain]')).find(btn => btn.dataset.taskagain === rid);
    const form = $('taskForm');
    if (form) {
      // 0.4.85 高2（第11任 0.4.84 清單）：keep() 原本整個換掉 state.tf，送出時第一步就呼叫 → rid、ridKey 被清，斷線後再按每次都是新代號（後台認不出、派成兩條）
      // → 只更新三個欄位，送出代號和追問的那幾格都留著（內容改了，stampRid 會換新代號）
      const keep = () => {
        state.tf = Object.assign({}, state.tf, { staff: $('tStaff').value, cid: $('tFarmer').value, text: $('tText').value, lastSent: false });
        keepTaskDraft();
      };
      // 「示範甲已結案，不能再派」講的是上一位：改選別人就收掉，不然會看成新選的這位不能派
      $('tFarmer').addEventListener('input', () => { if (state.taskGone && state.taskMsg === state.taskGone) $('tMsg').textContent = state.taskMsg = state.taskGone = ''; });
      ['tFarmer', 'tText'].forEach(id => $(id).addEventListener('input', keep));
      // 換對象（業務 ↔ 主管）時客戶選單不一樣，重畫；原本選的客戶清掉
      $('tStaff').addEventListener('change', () => { keep(); state.tf.cid = ''; keepTaskDraft(); state.taskMsg = ''; render(); });
      form.addEventListener('submit', async ev => {
        ev.preventDefault();
        keep();
        if (!state.tf.staff) { warnForm($('tMsg'), '還沒選派給誰，請先選一位業務／တာဝန်ပေးမယ့်သူ မရွေးရသေးပါ၊ ဝန်ထမ်း တစ်ဦး အရင်ရွေးပါ', $('tStaff')); return; }
        const toBoss = isGM() && (state.data.bossList || []).some(b => b.account === state.tf.staff);
        // 第28任 2026-11-19 董事長：派給業務也可以不選客戶（一般任務）
        if (!state.tf.text.trim()) { warnForm($('tMsg'), '請填任務內容／လုပ်ငန်း အကြောင်းအရာ ဖြည့်ပါ', $('tText')); return; }
        const person = (state.data.staffList || []).concat(state.data.bossList || []).find(one => one.account === state.tf.staff) || {};
        const sentTo = person.name ? '已派出給 ' + person.name : '已派出'; // 寫出派給誰，派錯人當場看得出來
        $('tMsg').className = 'sub';
        $('tMsg').textContent = '送出中…／ပို့နေသည်';
        // 0.4.66 主管BUG(2號)#4：同一個內容（同人、同農民、同字）重按用同一個送出代號，斷線後再按不會派兩條；內容改了就換新代號
        stampRid(state.tf, taskContent(state.tf));
        markAsked(state.tf);
        keepTaskDraft(); // 送出代號先記下：斷線後重新整理再派一次，也不會變兩條
        let r;
        // 第26任 老闆裁定「只給現任負責人看」：綁了客戶的任務只能派給負責業務；審核卡帶過來的追問（seenVid）帶 ask，後台准派給拜訪的那位業務
        // 抓BUG第3輪 主管組1：追問帶到任務頁後主管換了業務／農民（改派別的事），原本照樣帶 ask、還把那筆可疑拜訪標「看過」
        //   → 業務和農民都還是追問帶來的那一組才算追問
        const sent = Object.assign({}, state.tf); // 送出的這一條：等的時候主管可能已經在打下一條，結果回來只能動這一條的東西（第30任 整批審查）
        const isAsk = !!(sent.seenVid && sent.staff === sent.askStaff && sent.cid === sent.askCid);
        const payload = { action: 'taskAdd', staff: sent.staff, cid: sent.cid, text: sent.text.trim(), rid: sent.rid, ask: isAsk, vid: isAsk ? sent.seenVid : '' };
        if (isAsk) payload.swaps = sent.askSwaps; // 寫追問的時候業務又換了照片：任務照派，那筆不算看過
        state.taskSending = true;
        try { r = await withBusy($('tAdd'), '正在派出…', () => api(payload)); } catch (e) { r = { ok: false, message: TASK_OFFLINE_TEXT }; }
        finally { state.taskSending = false; }
        if (r.ok) {
          setData({ tasks: r.tasks });
          finishDraft('task', sent);
          if (taskContent(state.tf) === sent.ridKey) Object.assign(state.tf, { text: '', rid: '', ridKey: '', lastSent: true }); // 框裡還是它才清，打好的下一條留著（抓BUG第26輪 主管8，第29任）
          forgetTaskRid(sent.rid);
          if (leftOf(sent.rid)) settleLeftTask(sent, r); // 上面「還沒派成」那一條就是它（在框裡又打了一次一樣的）
          state.taskMsg = toBoss ? sentTo + '（主管打開主管網頁「任務」就會看到）／' + (person.name || sent.staff) + ' ကို တာဝန်ပေးပြီးပါပြီ (မန်နေဂျာသည် မန်နေဂျာ ဝဘ် 「လုပ်ငန်း」 ကို ဖွင့်လျှင် မြင်ရမည်)'
            : sentTo + '（業務手機下次同步就會看到）／' + (person.name || sent.staff) + ' ကို တာဝန်ပေးပြီးပါပြီ (ဝန်ထမ်းဖုန်း နောက်တစ်ကြိမ် စင့်ခ်လုပ်လျှင် မြင်ရမည်)';
        }
        if (r.ok && r.seen) applySeen(r.seen); // 後台派任務時一起標的
        if (r.ok && isAsk && state.tf.seenVid === sent.seenVid) Object.assign(state.tf, { seenVid: '', askStaff: '', askCid: '' }); // 第26任 低風險修正3①：追問的任務真的派出去，那筆可疑拜訪才標「看過」
        // 第26任 抓BUG第2輪 主管組1（高）：原本 else 接在上一行「成功且是追問」後面 → 一般派任務成功也被蓋成「⚠ 派發失敗」，主管重按就派出兩條。改成只有真的失敗才寫失敗
        if (!r.ok) state.taskMsg = '⚠ ' + (r.message || '派發失敗／တာဝန်ပေးမှု မအောင်မြင်ပါ');
        if (!r.ok && taskContent(state.tf) !== sent.ridKey) { // 框裡已經是下一條：不能叫人「再按一次」，會送錯條
          settleLeftTask(Object.assign({}, payload, { to: person.name || '', seenVid: isAsk ? sent.seenVid : '' }), r);
          state.taskMsg = `⚠ 剛才的「${payload.text}」還沒派成，已經放在表單上面，請按「再派一次」（不會派成兩條）／စောစောက လုပ်ငန်း ပေးမှု မအောင်မြင်သေး၍ ဖောင်အပေါ်တွင် ထားပေးပါသည်၊ 「လုပ်ငန်း ထပ်ပေး」 ကို နှိပ်ပါ (နှစ်ခု ဖြစ်မသွားပါ)`;
        }
        keepTaskDraft();
        render();
        showTip(state.taskMsg, { again: againBtn(sent.rid) || $('tAdd') });
      });
    }
    $('panel').querySelectorAll('[data-taskagain]').forEach(b => b.addEventListener('click', async () => {
      const one = leftOf(b.dataset.taskagain);
      if (!one) return;
      const payload = { action: 'taskAdd', staff: one.staff, cid: one.cid, text: one.text, rid: one.rid, ask: !!one.ask, vid: one.ask ? one.seenVid : '', swaps: one.swaps };
      let r;
      sendingLeft.add(one.rid);
      Array.from($('panel').querySelectorAll('[data-taskdrop]')).filter(btn => btn.dataset.taskdrop === one.rid).forEach(btn => { btn.disabled = true; });
      try { r = await withBusy(b, '正在派出…', () => api(payload)); } catch (e) { r = { ok: false, message: TASK_OFFLINE_TEXT }; }
      finally { sendingLeft.delete(one.rid); }
      if (r.ok) setData({ tasks: r.tasks });
      if (r.ok && r.seen) applySeen(r.seen);
      settleLeftTask(one, r);
      state.taskMsg = r.ok ? `已派出給 ${one.to}：「${one.text}」／${one.to || one.staff} ကို တာဝန်ပေးပြီးပါပြီ` : '⚠ ' + (r.message || '派發失敗／တာဝန်ပေးမှု မအောင်မြင်ပါ');
      render();
      showTip(state.taskMsg, { again: b });
    }));
    $('panel').querySelectorAll('[data-taskdrop]').forEach(b => b.addEventListener('click', () => {
      const one = leftOf(b.dataset.taskdrop);
      if (!one || sendingLeft.has(one.rid) || !confirm(biText(`「${one.text}」不派了嗎？會從這裡拿掉，不能復原。
（如果剛才其實有送到，對方會看到，要到下面的清單取消。）`, `ဤလုပ်ငန်းကို မပေးတော့ဘူးလား။ ဤနေရာမှ ဖယ်ရှားမည်ဖြစ်ပြီး ပြန်ယူ၍ မရပါ။ (စောစောက အမှန်တကယ် ရောက်သွားပြီးဖြစ်လျှင် သူ မြင်နေရပါမည်၊ အောက်ပါ လုပ်ငန်းစာရင်းတွင် 「ပယ်ဖျက်」 ကို နှိပ်ရပါမည်)`))) return;
      settleLeftTask(one, { ok: true });
      state.taskMsg = '';
      render();
    }));
    $('panel').querySelectorAll('[data-taskcancel]').forEach(b => b.addEventListener('click', async () => {
      if (!confirm(biText('確定取消這條任務？對方畫面上會消失。', 'ဤလုပ်ငန်းကို ပယ်ဖျက်မလား။ တစ်ဖက်လူ၏ မျက်နှာပြင်မှ ပျောက်သွားမည်'))) return;
      let r;
      try { r = await withBusy(b, '正在取消任務…', () => api({ action: 'taskCancel', id: b.dataset.taskcancel })); } catch (e) {
        r = { ok: false, message: '連不上伺服器，不確定有沒有取消。請按「重新整理」看這條還在不在，還在就再按一次／ဆာဗာနှင့် ချိတ်ဆက်၍ မရပါ၊ ပယ်ဖျက်ပြီး မပြီး မသေချာပါ။ 「ပြန်လည်ဖော်ပြ」 ကို နှိပ်ပြီး ဤလုပ်ငန်း ရှိနေသေးလား ကြည့်ပါ၊ ရှိနေသေးလျှင် ထပ်ပယ်ဖျက်ပါ။' };
      }
      if (r.ok) { setData({ tasks: r.tasks }); state.taskMsg = '已取消／ပယ်ဖျက်ပြီး'; }
      else { if (r.tasks) setData({ tasks: r.tasks }); state.taskMsg = '⚠ ' + (r.message || '取消失敗／ပယ်ဖျက်မှု မအောင်မြင်'); } // 0.4.75（1號主管清單低6）：已經完成的照實說，清單也換成最新的
      render();
      showTip(state.taskMsg, { again: b });
    }));
    // 主管完成自己的任務：用跟業務手機打勾同一個動作（只能完成自己的）
    $('panel').querySelectorAll('[data-mytaskdone]').forEach(b => b.addEventListener('click', async () => {
      let r;
      const done = [{ id: b.dataset.mytaskdone, at: Date.now() }];
      try { r = await withBusy(b, '正在送出…', () => api({ action: 'taskDone', done })); } catch (e) { r = { ok: false, message: '連不上伺服器，不確定有沒有記到。請再按一次「完成了」，不會重複記／ဆာဗာ ချိတ်ဆက်မရပါ၊ မှတ်တမ်း ဝင် မဝင် မသေချာပါ။ 「ပြီးပြီ」 ကို နောက်တစ်ကြိမ် ထပ်နှိပ်ပါ၊ နှစ်ခါ ထပ်မမှတ်ပါ' }; }
      if (r.ok && (r.done || []).indexOf(b.dataset.mytaskdone) >= 0) {
        // 主管BUG(2號)#10：先在畫面上標完成、重畫（按鈕不會卡灰），再整份重讀；重讀失敗也看得到「已完成」
        // 0.5.18（抓BUG C6）：後台說這條其實已被取消（或別的狀態）→ 照實寫，不說「已完成」（舊後台沒有 states 照舊）
        const real = r.states && r.states[b.dataset.mytaskdone];
        const fin = real && real !== '已完成' ? real : '已完成';
        const t = (state.data.tasks || []).find(x => x.id === b.dataset.mytaskdone); if (t) { t.status = '已完成'; if (fin !== '已完成') t.status = fin; state.dataGen++; }
        state.taskMsg = fin === '取消' ? '這條任務已經被取消了，不用再做／ဤလုပ်ငန်းကို ပယ်ဖျက်ပြီးပါပြီ၊ လုပ်စရာ မလိုတော့ပါ' : fin === '已完成' ? '已完成／ပြီးပါပြီ' : '這條任務已經是「' + fin + '」／ဤလုပ်ငန်းသည် 「' + (wordMy(fin) || fin) + '」 ဖြစ်ပြီးသားပါ';
        render();
        showTip(state.taskMsg);
        load();
        return;
      }
      state.taskMsg = '⚠ ' + (r.message || '沒有完成，請再按一次／မပြီးသေးပါ၊ ထပ်နှိပ်ပါ');
      render();
      showTip(state.taskMsg, { again: b });
    }));
  }

  /* ───── 主管匯報（2026-11-12）：主管寫給總經理，系統附上這段期間的數字；總經理看、回覆 ───── */
  /** 0.4.94（第11任第五輪 4）：確認框、提示框「中文＋空一行＋緬文」（緬文示意，待校對） */
  const biText = (zh, mm) => zh + (mm ? '\n\n' + mm : '');
  function newRid() { const a = new Uint8Array(12); crypto.getRandomValues(a); return Array.from(a, x => x.toString(16).padStart(2, '0')).join(''); }
  /** 匯報內容：有中文翻譯就「中文翻譯」＋「緬文原文」都列（0.4.34 董事長：主管打緬文，總經理要看到緬文跟中文） */
  function briefTexts(b) {
    const orig = `<div class="pre">${esc(b.text)}</div>`;
    if (b.zh) return `<div class="zh-box"><b>中文翻譯<span class="my">တရုတ် ဘာသာပြန်</span></b><div class="pre">${esc(b.zh)}</div></div><div class="orig-box"><b>緬文原文<span class="my">မြန်မာ မူရင်းစာ</span></b>${orig}</div>`;
    if (b.zhState === '待翻譯') return `${orig}<p class="sub">中文翻譯處理中（翻譯額度恢復後自動補上）<span class="my">တရုတ် ဘာသာပြန် လုပ်နေဆဲ（ခွဲတမ်း ပြန်ရလျှင် အလိုအလျောက် ဖြည့်ပေးမည်）</span></p>`;
    if (b.zhState === '翻譯失敗') return `${orig}<p class="sub">${byRole('⚠ 中文翻譯失敗，請到試算表「主管匯報」把翻譯狀態改回「待翻譯」重試<span class="my">တရုတ်ဘာသာပြန် မအောင်မြင်ပါ၊ Sheet ထဲက 「主管匯報（မန်နေဂျာ အစီရင်ခံစာ）」 စာမျက်နှာမှာ 「翻譯狀態（ဘာသာပြန် အခြေအနေ）」 ကော်လံကို တရုတ်စာလုံး 「待翻譯」（ဘာသာပြန်ရန်ကျန်） လို့ ပြန်ပြောင်းပြီး ထပ်ကြိုးစားပါ', '⚠ 中文翻譯失敗，請總經理重新處理。你寫的原文總經理看得到<span class="my">⚠ တရုတ် ဘာသာပြန် မအောင်မြင်ပါ၊ ပြန်လုပ်ဆောင်ပေးရန် အထွေထွေမန်နေဂျာကို ပြောပါ။ သင်ရေးထားသော မူရင်းစာကို အထွေထွေမန်နေဂျာ မြင်ရပါသည်')}</span></p>`;
    return orig;
  }
  function briefItem(b, gm) {
    const unread = gm && !b.read;
    const fresh = !gm && newReply(b); // 總經理BUG(2號)中2：主管看得到「新回覆」
    return `<details class="brief" data-brief="${esc(b.id)}"${unread ? ' data-unread="1"' : ''}${fresh ? ' data-newreply="1"' : ''}${state.briefOpen === b.id ? ' open' : ''}>
      <summary>${unread ? '<span class="pill p-red">未讀</span>' : ''}${fresh ? '<span class="pill p-red">新回覆<span class="my">ပြန်စာ အသစ်</span></span>' : ''}${b.reply ? '<span class="pill p-grn">已回覆</span>' : ''}`
        + `<b>${esc(b.boss)}</b>
        <span class="sub">${esc(b.from)} ～ ${esc(b.to)}・${esc(String(b.date).slice(5, 16))} 送出／ပို့ပြီး</span></summary>
      <div class="body">${briefTexts(b)}
        <div class="stats-box"><b>系統附上的數字</b><div class="pre">${biHtml(b.stats, statsMy(b.stats))}</div></div>
        ${b.reply ? `<div class="answer"><b>總經理回覆</b><span class="sub">（${esc(b.replyBy)} ${esc(String(b.replyAt).slice(5, 16))}）</span><div class="pre">${esc(b.reply).replace(/ 補充）——/g, ' 補充／ထပ်ဖြည့်ချက်）——')}</div></div>` : ''}
        ${gm ? `<form class="reply" data-replyform="${esc(b.id)}">${draftBackHtml('reply:' + b.id, '回覆')}`
          + `<textarea maxlength="1000" placeholder="${b.reply
            ? '補充回覆給 ' + esc(b.boss) + '（會接在上一則回覆後面，不會蓋掉）／' + esc(b.boss) + ' ထံ ဖြည့်စွက် ပြန်စာ（ယခင် ပြန်စာ နောက်တွင် ဆက်တွဲမည်၊ ဖုံးမသွားပါ）'
            : '回覆給 ' + esc(b.boss) + '（例如：好，下週先處理 A 區）／' + esc(b.boss) + ' ထံ ပြန်စာ（ဥပမာ - ဟုတ်ကဲ့၊ နောက်အပတ် A ဒေသ အရင်လုပ်ပါမည်）'}`
          + `" aria-label="回覆／ပြန်စာ">${esc((state.replyDraft || {})[b.id] || '')}</textarea>
          <button class="btn" type="submit" data-replysend="${esc(b.id)}">送出回覆</button>${reloginBtn()}</form>` : ''}
      </div></details>`;
  }
  function renderBriefs() {
    const d = state.data, gm = isGM();
    const list = d.briefs || [];
    if (!d.briefReady) return '<p class="err">試算表還沒有「主管匯報」分頁，請管理員在試算表按「農業CRM → 第一次安裝／升級」一次。<span class="my">Sheet တွင် 「မန်နေဂျာ အစီရင်ခံစာ」 စာမျက်နှာ မရှိသေးပါ၊ စီမံသူကို Sheet တွင် 「စိုက်ပျိုးရေးCRM → ပထမအကြိမ် တပ်ဆင်／အပ်ဒိတ်」 တစ်ကြိမ် နှိပ်ခိုင်းပါ။</span></p>';
    const said = state.briefMsg === fixedWarn ? '' : state.briefMsg;
    const msg = (said ? `<p class="${msgClass(said)}" role="status">${esc(said)}</p>` : '') + (gm ? '' : reloginBtn());
    if (gm) return msg + `<h3>全部匯報 <span class="sub">（${list.filter(b => !b.read).length} 份未讀；打開就算看過）<span class="my">（${list.filter(b => !b.read).length} ခု မဖတ်ရသေး၊ ဖွင့်ကြည့်လျှင် ဖတ်ပြီးဟု မှတ်မည်）</span></span></h3>`
      + (list.map(b => briefItem(b, true)).join('') || '<p class="empty">還沒有</p>');
    const bf = state.bf || (state.bf = { text: '', rid: '', sentText: '' });
    // 送出後沒收到確認（sentText 有值）：內容鎖住不能改，只能用同一個送出代號再送一次確認；
    // 要改內容就按「放棄確認、改成新的一份」（舊的那份可能已經送到）（GPT-6.1 R8-05）
    const pending = !!bf.sentText;
    const unsure = pending && !state.briefSending; // 送出途中換分頁再回來：還在等後台，不說「沒有收到確認」（第29任，人性化 A5）
    return `<h3>寫匯報給總經理</h3><form class="briefform" id="briefForm">
        <p class="sub">寫這段期間做了什麼、遇到什麼問題、需要總經理什麼支援。系統會自動附上數字（拜訪次數、試作成功／失敗、任務、逾期回訪），期間從你上一份匯報送出的那一刻算到現在（第一次＝最近 7 天；上一份是 30 天以前的＝最近 31 天）；上一份以前去的、這次才傳上來的，另外寫「補傳」。送出後會寄通知信給總經理。<span class="my">ဤကာလအတွင်း လုပ်ခဲ့သည်များ၊ ကြုံရသည့် ပြဿနာများနှင့် အထွေထွေမန်နေဂျာထံမှ လိုအပ်သည့် အကူအညီများ ရေးပါ။ စနစ်က ကိန်းဂဏန်းများ（သွားရောက်မှု အကြိမ်၊ နှိုင်းယှဉ် အောင်မြင်／မအောင်မြင်၊ လုပ်ငန်း၊ ရက်ကျော် ပြန်သွားရန်）ကို အလိုအလျောက် ထည့်ပေးမည်၊ ကာလမှာ သင် ယခင် အစီရင်ခံစာကို ပို့ခဲ့သည့် အချိန်မှစ၍ ယခုအချိန်အထိ ဖြစ်သည်（ပထမအကြိမ်＝နောက်ဆုံး 7 ရက်； ယခင် အစီရင်ခံစာ ပို့ပြီး ရက် 30 ကျော်လျှင်＝နောက်ဆုံး 31 ရက်）； ယခင် အစီရင်ခံစာ မပို့မီက ဝန်ထမ်းများ သွားခဲ့သော်လည်း ယခုမှ တင်သည်များကို စနစ်က 「နောက်ကျမှ တင်သော သွားရောက်မှု」 ဟု သီးခြား ရေးပေးမည်။ ပို့ပြီးလျှင် အထွေထွေမန်နေဂျာထံ အကြောင်းကြားစာ ပို့မည်။</span></p>
        ${pending ? '' : draftBackHtml('brief', '匯報')}
        ${unsure ? '<p class="err" role="status">上一次送出沒有收到確認，內容先鎖住；請按「再送一次確認」（不會變成兩份）。'
          + '<span class="my">ယခင်တစ်ကြိမ် ပို့မှု အတည်ပြုချက် မရသေး၍ စာကို သော့ခတ်ထားသည်၊ 「ထပ်ပို့ပြီး အတည်ပြုပါ」 ကို နှိပ်ပါ（နှစ်စောင် ဖြစ်မသွားပါ）။</span></p>' : ''}`
          + `
        <textarea id="bText" maxlength="2000" placeholder="例如：這週 A 區拜訪 12 次，U Myo Min 試作成功；B 區兩位農民缺肥料，需要總經理同意先送樣品。／ဥပမာ: ယခုအပတ် A ဒေသ 12 ကြိမ် သွားပြီး U Myo Min နှိုင်းယှဉ် အောင်မြင်။ B ဒေသ လယ်သမား 2 ဦး မြေဩဇာ လိုနေ၍ နမူနာ အရင်ပေးရန် အထွေထွေမန်နေဂျာ ခွင့်ပြုချက် လိုသည်" aria-label="匯報內容／အစီရင်ခံစာ အကြောင်းအရာ"${pending ? ' readonly' : ''}`
          + `>${esc(pending ? bf.sentText : bf.text)}</textarea>
        <button class="btn primary" type="submit" id="bSend">${unsure ? '再送一次確認' : '送出匯報'}</button>
        ${unsure ? '<button class="btn" type="button" id="bNew">放棄確認、改成新的一份</button>' : ''}</form>` + msg +
      `<h3>我送出的匯報</h3>` + (list.map(b => briefItem(b, false)).join('') || '<p class="empty">還沒有</p>');
  }
  /** 標已讀／回覆後的未讀數：後台有回 briefUnread 就用；舊後台沒回就用清單自己算（清單已含 100 份以外的舊未讀） */
  const briefUnreadOf = r => (r && r.briefUnread != null ? Number(r.briefUnread) || 0 : (r && r.briefs || []).filter(b => !b.read).length);
  // 第26任 2026-11-18 老闆「拆冗長函式」：bindBriefs 68 行拆成送匯報表單、展開標已讀、回覆表單三段（只搬位置）
  function bindBriefs() {
    const form = $('briefForm');
    if (form) bindBriefForm(form);
    bindBriefToggles();
    bindReplyForms();
    $('panel').querySelectorAll('[data-relogin]').forEach(b => b.addEventListener('click', relogin));
  }
  /** 沒寫內容就按送出：紅字寫在匯報那一行和底部提示條，開始打字就收起來 */
  function warnBrief(why) {
    state.briefMsg = why;
    fixedWarn = '';
    render();
    warnForm(Array.from($('panel').querySelectorAll('p[role="status"]')).pop(), why);
  }
  /** 匯報、回覆送完：重畫、寫結果。失敗時要再按的那顆（pressed）不能被紅字蓋住；匯報多一顆「放棄確認」在它下面，一起看得到 */
  function tellBrief(r, pressed) {
    const expired = r.code === 'BAD_LOGIN';
    if (expired) state.loginExpired = true;
    render();
    showTip(state.briefMsg, { my: wordMy(state.briefMsg), relogin: expired, again: pressed && pressed.id === 'bSend' && $('bNew') ? $('bNew') : pressed });
  }
  function bindBriefForm(form) {
      $('bText').addEventListener('input', () => { if (!state.bf.sentText) state.bf.text = $('bText').value; keepBriefDraft(); });
      if ($('bNew')) $('bNew').addEventListener('click', () => {
        if (!confirm(biText('上一份可能已經送到總經理那邊。確定要改成新的一份？（之後送出會是另一份匯報）', 'ယခင်တစ်စောင်သည် အထွေထွေမန်နေဂျာထံ ရောက်သွားပြီး ဖြစ်နိုင်ပါသည်။ အသစ်တစ်စောင် ပြောင်းရေးမှာ သေချာပါသလား။ (နောက်ပိုင်း ပို့လျှင် နောက်ထပ် အစီရင်ခံစာ တစ်စောင် ဖြစ်သွားပါမည်)'))) return;
        state.bf = { text: state.bf.sentText, rid: '', sentText: '' }; state.briefMsg = ''; keepBriefDraft(); render();
      });
      form.addEventListener('submit', async ev => {
        ev.preventDefault();
        const text = (state.bf.sentText || $('bText').value).trim();
        if (!text) { warnBrief('請先寫匯報內容／အစီရင်ခံစာ ရေးပါ'); return; }
        const wasUnsure = !!state.bf.sentText; // 這次是「再送一次確認」：上一次可能已經送到了
        // 同一份內容重送用同一個送出代號，網路斷掉再按一次也不會變成兩份；送出時把內容一起記住（鎖住不能改）
        if (!state.bf.rid) state.bf.rid = nextBriefRid(state.bf, text);
        state.bf.sentText = text;
        const sent = { rid: state.bf.rid, text };
        keepBriefDraft(); // 送出代號先記下：送到一半重新整理、登出，回來再送也是同一份（第29任，人性化 A9）
        state.briefSending = true;
        $('bText').readOnly = true; // 等的時候再打的字存不進這一份，先鎖住
        if ($('bNew')) $('bNew').disabled = true; // 「改成新的一份」也先不能按：按了再打的字，會被晚到的「已送出」清掉
        let r;
        try { r = await withBusy($('bSend'), '正在送出…', () => api({ action: 'briefAdd', text: text, rid: sent.rid })); } catch (e) {
          r = { ok: false, message: '連不上伺服器，請按「再送一次確認」（不會變成兩份）／ဆာဗာနှင့် ချိတ်မရပါ၊ 「ထပ်ပို့ပြီး အတည်ပြုပါ」 ကို နှိပ်ပါ（နှစ်စောင် ဖြစ်မသွားပါ）' };
        } finally { state.briefSending = false; }
        if (r.ok || r.code === 'RID_CONFLICT') finishDraft('brief', sent); // 撞號＝這個代號後台早就收過一份
        if (r.ok) {
          setData({ briefs: r.briefs }); state.bf = { text: '', rid: '', sentText: '' };
          // 只有確定寄出才說「已通知」；沒寄出、或重送時伺服器也不知道寄了沒，都照實說（R8-06）
          state.briefMsg = r.mailed === true ? '已送出，已通知總經理／ပို့ပြီးပါပြီ၊ အထွေထွေမန်နေဂျာထံ အကြောင်းကြားပြီး' : r.mailed === false ? '已送出（通知信沒寄出去，總經理打開主管網頁仍看得到）／ပို့ပြီးပါပြီ（အကြောင်းကြားစာ မပို့နိုင်သော်လည်း အထွေထွေမန်နေဂျာ ဝဘ်တွင် မြင်ရမည်）' : '已送出（匯報已存，通知狀態未確認；總經理打開主管網頁看得到）／ပို့ပြီးပါပြီ（အစီရင်ခံစာ သိမ်းပြီး၊ အကြောင်းကြားမှု အတည်မပြုရသေး၊ အထွေထွေမန်နေဂျာ ဝဘ်တွင် မြင်ရမည်）';
        } else if (r.code === 'RID_CONFLICT') {
          // 舊的那份其實已經送到（內容是修改前的）：解開，讓他決定要不要把修改後的另送一份
          if (r.briefs) setData({ briefs: r.briefs });
          state.bf = { text: text, rid: '', sentText: '' };
          state.briefMsg = '⚠ ' + r.message;
        } else {
          // 明確沒處理（忙碌、內容不對、還沒升級）：解開可以改；其他（斷線、伺服器出錯）可能已經存了：維持鎖住
          // 「再送一次確認」時後台說忙碌、登入過期：只代表這一次沒處理，上一次可能已經存了 → 照樣鎖住、留著送出代號，
          //   不然解開後再送就是新的一份，總經理會收到兩份一樣的（第29任，人性化 A9）
          if (!wasUnsure && ['BUSY', 'BAD_BRIEF', 'NOT_READY', 'BAD_LOGIN', 'NOT_ALLOWED'].indexOf(r.code) >= 0) {
            // 代號留著給同一段字用：另一個分頁可能也放回了這一份，換了代號兩邊各送一次就變兩份（第30任，Neon 第1輪 1）
            state.bf = { text: text, rid: '', sentText: '', next: { rid: state.bf.rid, ridKey: text } };
          }
          state.briefMsg = r.code === 'BAD_LOGIN' ? loginExpiredText() : '⚠ ' + (r.message || '沒有送出／မပို့ရသေးပါ');
        }
        if (r.code !== 'BAD_LOGIN') keepBriefDraft(); // 登入過期的，loginExpiredText 已經存好，再存會把半份排到別頁的整份前面
        tellBrief(r, $('bSend'));
      });
  }
  /** 總經理正在這一份的回覆框打字：整頁重畫會把游標弄丟、手機鍵盤收起來 */
  const isTypingReply = el => !!(el.isConnected && document.activeElement && el.contains(document.activeElement) && document.activeElement.closest('[data-replyform]'));
  /** 不重畫整頁，只把「未讀」和紅點拿掉（第30任，抓BUG第29輪） */
  function markBriefRead(el) {
    el.removeAttribute('data-unread');
    const pill = el.querySelector('summary .p-red');
    if (pill) pill.remove();
    const unread = briefUnreadCount();
    $('briefBadge').hidden = !unread;
    $('briefBadge').textContent = unread ? String(unread) : '';
    paintNav7();
  }
  function bindBriefToggles() {
    $('panel').querySelectorAll('details.brief').forEach(el => el.addEventListener('toggle', async () => {
      if (!el.open) { if (state.briefOpen === el.dataset.brief) state.briefOpen = ''; return; }
      // 重畫時本來就開著的那一份也會觸發 toggle：只有「這次才打開」才算看過。
      //   例外：開著的時候總經理回覆了，新回覆已經攤在眼前，也算看過，不然紅點消不掉（第30任，抓BUG第29輪）
      const replyShown = el.dataset.newreply === '1' && !isGM();
      if (state.briefOpen === el.dataset.brief && !replyShown) return;
      state.briefOpen = el.dataset.brief;
      if (replyShown) { // 總經理BUG(2號)中2：主管打開＝看過這次回覆
        const b = (state.data.briefs || []).find(x => x.id === el.dataset.brief); if (b) { markReplySeen(b); render(); } return;
      }
      if (el.dataset.unread !== '1' || !isGM()) return;
      el.dataset.unread = '0';
      let r;
      try { r = await api({ action: 'briefRead', id: el.dataset.brief }); } catch (e) { r = { ok: false }; }
      if (r.ok) {
        setData({ briefs: r.briefs, briefUnread: briefUnreadOf(r) });
        if (isTypingReply($('panel'))) markBriefRead(el); else render(); // 在哪一份打字都算：重畫會把那一份收起來
      } // 0.4.75（1號主管清單中1）：紅點跟著減
      else el.dataset.unread = '1'; // 沒成功：改回未讀，收起再打開會再標一次（自行審查 S7）
    }));
  }
  function bindReplyForms() {
    $('panel').querySelectorAll('[data-replyform]').forEach(f => {
      const id = f.dataset.replyform, ta = f.querySelector('textarea');
      ta.addEventListener('input', () => { (state.replyDraft || (state.replyDraft = {}))[id] = ta.value; keepReplyDraft(id); });
      f.addEventListener('submit', async ev => {
        ev.preventDefault();
        if (!ta.value.trim()) { warnBrief('請先寫回覆內容／ပြန်စာ အကြောင်းအရာ အရင်ရေးပါ'); return; }
        // 0.4.88 中1：重送判斷改用送出代號 rid（同匯報、派任務）。同一段內容重按用同一個 rid（網路斷掉再按不會變兩段）；內容改了就換新 rid。
        // 原本後台用「跟上一則最後一行一樣」判斷重送，總經理補一句一樣的話會被吞掉、畫面卻寫已回覆
        const text = ta.value.trim(), box = replyBox(id);
        stampRid(box, text);
        markAsked(box);
        keepReplyDraft(id); // 送出代號一起記下（第29任，人性化 A9）
        let r;
        try { r = await withBusy(f.querySelector('button'), '正在送出…', () => api({ action: 'briefReply', id: id, text: text, rid: box.asked.rid })); } catch (e) {
          r = { ok: false, message: '連不上伺服器，請再試一次（不會變成兩段）／ဆာဗာနှင့် ချိတ်မရပါ၊ ထပ်ကြိုးစားပါ（နှစ်ပိုင်း ဖြစ်မသွားပါ）' };
        }
        if (r.ok) {
          setData({ briefs: r.briefs, briefUnread: briefUnreadOf(r) });
          finishDraft('reply:' + id, { rid: box.asked.rid, text });
          // 等的時候又接著打的字留著，但已經送出去的那一段要拿掉，不然再按一次會重複送（第30任，抓BUG第32輪）
          const typed = String((state.replyDraft || {})[id] || '').trim();
          const rest = typed.startsWith(text) ? typed.slice(text.length).trim() : typed;
          if (rest) state.replyDraft[id] = rest; else delete (state.replyDraft || {})[id];
          delete state.replyRid[id];
          state.briefMsg = '已回覆';
        } else state.briefMsg = r.code === 'BAD_LOGIN' ? loginExpiredText() : '⚠ ' + (r.message || '回覆失敗／ပြန်စာ ပို့မရပါ');
        if (r.code !== 'BAD_LOGIN') keepReplyDraft(id); // 同匯報：登入過期的已經存好了
        tellBrief(r, f.querySelector('button'));
      });
    });
  }

  /* ───── 第24任 必改第二批⑦：錯誤紀錄（更多 → 錯誤紀錄）：最新 100 筆，可勾「已處理」，可只看沒處理的、只看某個環境 ───── */
  /* ───── 第28任 2026-11-20 老闆「主管那邊要有個功能可以改緬甸錯字」：「更多 → 緬文對照」 ─────
     畫面上固定的緬文（按鈕、標題、提示）翻錯時在這裡改。清單是把手機、主管頁的程式檔讀下來，
     找出每一段緬文和它前面的中文（例：「送出／…」→ 中文「送出」配那段緬文），主管打中文關鍵字找到那句就能改。
     改好的字存在後台設定「緬文修正」，web/myfix.js 在手機和主管頁的畫面上換掉；程式裡的緬文不動。
     清單裡「原本」「改成」那兩格掛 data-nomyfix：要看得到程式原本的字，才知道改了什麼。後台回的訊息（錯誤提示等）不在清單裡。
     抓BUG第17輪 主管3：原本整頁都掛 data-nomyfix，這頁自己的標題、按鈕緬文列在清單上卻改了也換不掉 → 只掛在那兩格（改緬文的框是 textarea，換字本來就不碰） */
  const MY_FILES = [['index.html', '手機'], ['app.js', '手機'], ['core.js', '手機'], ['unlock.js', '手機'], ['voice.js', '手機'], ['swap.js', '手機'], ['inapp.js', '手機'],
    ['boss.html', '主管頁'], ['boss.js', '主管頁'], ['words.js', '手機、主管頁']];
  const MY_LIST_MAX = 100;
  async function loadMyList() {
    if (state.myListLoading || !window.FarmMyFix) return;
    state.myListLoading = true;
    const items = new Map();
    try {
      for (const [file, where] of MY_FILES) {
        const res = await fetch(file, { cache: 'no-store' });
        if (!res.ok) throw new Error(file + ' ' + res.status);
        window.FarmMyFix.scan(await res.text()).forEach(found => addMyItem(items, found, where));
      }
      const sorted = Array.from(items.values()).sort((a, b) => (a.zh[0] || '～').localeCompare(b.zh[0] || '～'));
      state.myList = { ok: true, items: sorted };
    } catch (e) {
      state.myList = { ok: false, message: '讀不到畫面的程式檔（' + String((e && e.message) || e).slice(0, 80) + '），請按重新讀取／စာမျက်နှာ၏ ပရိုဂရမ်ဖိုင် ရယူမရပါ၊ 「ပြန်လည်ရယူ」 ကို နှိပ်ပါ' };
    }
    state.myListLoading = false;
    if (state.tab === 'myfix') render();
  }
  /** 同一段緬文出現在好幾個地方：合成一筆，中文最多記 3 種說法 */
  function addMyItem(items, found, where) {
    const it = items.get(found.my) || { my: found.my, zh: [], where: [] };
    if (found.zh && it.zh.indexOf(found.zh) < 0 && it.zh.length < 3) it.zh.push(found.zh);
    where.split('、').forEach(place => { if (it.where.indexOf(place) < 0) it.where.push(place); });
    items.set(found.my, it);
  }
  function myFixMatches() {
    const f = state.mf || (state.mf = { q: '', fixed: false, msg: '' });
    const fixes = window.FarmMyFix ? window.FarmMyFix.get() : {};
    const q = f.q.trim().toLowerCase();
    // 修正表裡有、程式檔裡已經找不到的句子（例：之後照譯稿回填改了那句）也要列，不然看不到、還原不了（抓BUG第16輪 主管3）
    const known = new Set(state.myList.items.map(x => x.my));
    const orphans = Object.keys(fixes).filter(k => !known.has(k)).map(k => ({ my: k, zh: ['（程式裡已經找不到這句，可以按還原）／（ပရိုဂရမ်ထဲတွင် ဤစာကြောင်း ရှာမတွေ့တော့ပါ၊ 「မူရင်းပြန်ထား」 ကို နှိပ်နိုင်ပါသည်）'], where: [] }));
    const hit = orphans.concat(state.myList.items).filter(x => (!f.fixed || x.my in fixes)
      && (!q || x.my.toLowerCase().includes(q) || x.zh.some(z => z.toLowerCase().includes(q)) || String(fixes[x.my] || '').toLowerCase().includes(q))); // 抓BUG第28輪 主管B5：畫面上看到的是改好的字，也要搜得到
    return { hit, fixes };
  }
  function renderMyFixRows() {
    const { hit, fixes } = myFixMatches();
    state.mfShown = hit.slice(0, MY_LIST_MAX);
    const count = `<p class="sub">找到 ${hit.length} 句${hit.length > MY_LIST_MAX ? `（只列前 ${MY_LIST_MAX} 句，請多打幾個字縮小範圍）` : ''}<span class="my">${hit.length > MY_LIST_MAX ? `စာကြောင်း ${hit.length} ကြောင်း တွေ့သည် (ရှေ့ဆုံး ${MY_LIST_MAX} ကြောင်းသာ ပြထားသည်၊ စာလုံး ပိုထည့်ရိုက်ပြီး ရှာပါ)` : `${hit.length} ကြောင်း တွေ့သည်`}</span></p>`;
    const rows = state.mfShown.map((x, i) => {
      const now = fixes[x.my];
      return `<li data-mfrow="${i}"><b>${esc(x.zh.join('｜') || '（找不到旁邊的中文）／（သက်ဆိုင်ရာ တရုတ်စာ ရှာမတွေ့ပါ）')}</b> <span class="sub">${x.where.map(place => wordHtml(place)).join('、')}</span>`
        + `<div class="sub">原本（မူရင်း）：<span lang="my" data-nomyfix>${esc(x.my)}</span></div>`
        + `${now ? `<div>改成（ပြင်ဆင်ချက်）：<b lang="my" data-nomyfix>${esc(now)}</b> <button class="btn" type="button" data-mfundo="${esc(x.my)}">還原<span class="my">မူရင်းပြန်ထား</span></button></div>` : ''}`
        + `<details class="stfix"><summary>✎ 改緬文<span class="my">မြန်မာစာ ပြင်</span></summary><textarea data-mfin lang="my" rows="2" maxlength="300" aria-label="改好的緬文／ပြင်ပြီးသား မြန်မာစာ">${esc(now || x.my)}</textarea>`
        + ` <button class="btn" type="button" data-mfsave="${esc(x.my)}">存<span class="my">သိမ်းမည်</span></button> <span class="sub" data-mfmsg></span></details></li>`;
    }).join('');
    return count + `<ul class="list">${rows || '<li class="empty">沒有符合的句子<span class="my">ကိုက်ညီသော စာကြောင်း မရှိပါ</span></li>'}</ul>`;
  }
  function renderMyFix() {
    const L = state.myList;
    if (!L) { loadMyList(); return '<p class="sub">讀取畫面上的緬文中…<span class="my">စာမျက်နှာပေါ်ရှိ မြန်မာစာများ ဖတ်နေပါသည်၊ ခဏစောင့်ပါ…</span></p>'; }
    if (!L.ok) return `<p class="empty">${esc(L.message)}</p><button class="btn" type="button" id="mfReload">重新讀取<span class="my">ပြန်လည်ရယူ</span></button>`;
    const f = state.mf || (state.mf = { q: '', fixed: false, msg: '' });
    // 緬文照董事長譯稿 F21
    return `<section><h3 class="longsub">緬文對照<span class="my">မြန်မာစာ တိုက်ဆိုင်ချက်</span> <span class="sub">畫面上固定的緬文翻錯了，在這裡改；手機下次同步、主管頁重新整理後就換成新的字`
      + `<span class="my">စာမျက်နှာပေါ်ရှိ ပုံသေ မြန်မာစာ ဘာသာပြန် မှားနေပါက ဤနေရာတွင် ပြင်ပါ၊ ဖုန်း နောက်တစ်ကြိမ် စင့်ခ်လုပ်ပြီး မန်နေဂျာ စာမျက်နှာ ပြန်လည်ဖော်ပြပြီးနောက် စာသားအသစ်သို့ ပြောင်းသွားမည်</span></span></h3>
      <p class="sub"><input type="search" id="mfQ" value="${esc(f.q)}" placeholder="打中文或緬文找句子，例如：送出／တရုတ် သို့မဟုတ် မြန်မာစာ ရိုက်၍ ဝါကျရှာပါ၊ ဥပမာ - ပို့မည်" aria-label="找句子／စာကြောင်း ရှာရန်">
      <label><input type="checkbox" id="mfFixed"${f.fixed ? ' checked' : ''}> 只看改過的<span class="my">ပြင်ထားသည်များသာ ကြည့်မည်</span></label></p>
      <p class="sub" id="mfMsg" aria-live="polite">${esc(f.msg || '')}</p><div id="mfList">${renderMyFixRows()}</div></section>`;
  }
  /* 按鈕上記的是那一句緬文，不是第幾列：存檔途中搜尋，列的順序會變，「正在存檔」才不會跑到別句上（第30任 整批審查） */
  function bindMyFixRows(root) {
    const rowOf = btn => Number(btn.closest('[data-mfrow]').dataset.mfrow);
    root.querySelectorAll('[data-mfsave]').forEach(btn => btn.addEventListener('click', () => saveMyFix(rowOf(btn), false)));
    root.querySelectorAll('[data-mfundo]').forEach(btn => btn.addEventListener('click', () => saveMyFix(rowOf(btn), true)));
  }
  function redrawMyFixRows() {
    const list = $('mfList'), keep = openFixBoxes(list);
    list.innerHTML = renderMyFixRows();
    bindMyFixRows(list);
    restoreFixBoxes(list, keep);
    repaintBusy();
  }
  function bindMyFix() {
    const rl = $('mfReload'); if (rl) rl.addEventListener('click', () => { state.myList = null; render(); });
    const q = $('mfQ'), fx = $('mfFixed'), list = $('mfList');
    if (q) q.addEventListener('input', () => { state.mf.q = q.value; redrawMyFixRows(); });
    if (fx) fx.addEventListener('change', () => { state.mf.fixed = fx.checked; redrawMyFixRows(); });
    if (list) bindMyFixRows(list);
  }
  /* 存檔失敗：除了那一列，也寫在上方的提示列。等後台回來的時候主管可能在搜尋框打字、清單重畫過，
     那一列已經不在畫面上，只寫那裡會看不到（抓BUG第16輪 主管4） */
  function showMyFixFail(rowMsg, text, pressed) {
    if (rowMsg) rowMsg.textContent = text;
    // 原因本身是「中文／緬文」：緬文那半的前面也補「沒有存成功」，兩邊都是完整的一句
    const failMy = 'သိမ်းဆည်းမှု မအောင်မြင်ပါ';
    state.mf.msg = '沒有存成功：' + (text.indexOf('／') >= 0 ? text.replace('／', '／' + failMy + '：') : text + '／' + failMy);
    const top = $('mfMsg'); if (top) top.textContent = state.mf.msg;
    showTip(state.mf.msg, { bad: true, again: pressed });
  }
  async function saveMyFix(i, undo) {
    const it = (state.mfShown || [])[i], row = document.querySelector(`[data-mfrow="${i}"]`);
    if (!it || !row) return;
    const ta = row.querySelector('[data-mfin]'), msg = row.querySelector('[data-mfmsg]');
    const to = undo ? '' : String(ta ? ta.value : '').trim();
    if (!undo && !to) { if (msg) msg.textContent = '內容不能空白（要改回原本的字請按「還原」）／အကြောင်းအရာ အလွတ်ထား၍ မရပါ (မူရင်းစာသားသို့ ပြန်ပြောင်းလိုလျှင် 「မူရင်းပြန်ထား」 ကို နှိပ်ပါ)'; return; }
    row.querySelectorAll('button').forEach(b => { b.disabled = true; });
    const pressed = row.querySelector(undo ? '[data-mfundo]' : '[data-mfsave]');
    let r;
    try { r = await withBusy(pressed, undo ? '正在還原原本的字…' : '正在存檔，請稍候…', () => api({ action: 'myFixSet', from: it.my, to })); } catch (e) {
      r = { ok: false, message: '連不上伺服器，請再按一次（重複按沒有關係）／ဆာဗာ ချိတ်ဆက်မရပါ၊ နောက်တစ်ကြိမ် ထပ်နှိပ်ပါ (ထပ်နှိပ်လည်း ပြဿနာ မရှိပါ)' };
    }
    row.querySelectorAll('button').forEach(b => { b.disabled = false; });
    if (!r || !r.ok) { showMyFixFail(msg, (r && r.message) || fixMsg('沒有存成功，請再試一次'), pressed); return; }
    setData({ myFixes: r.myFixes }); // 走 setData：資料版本加一，存檔前就發出的重讀晚到時會被擋掉、不蓋回舊字（抓BUG第25輪 主管5，第29任）
    if (window.FarmMyFix) window.FarmMyFix.set(r.myFixes, true);
    state.mf.msg = undo ? '已還原成原本的字／မူရင်းစာသားအတိုင်း ပြန်ထားပြီးပါပြီ'
      : '已存好；手機下次同步後也會換成新的字／သိမ်းပြီးပြီ၊ ဖုန်း နောက်တစ်ကြိမ် စင့်ခ်လုပ်ပြီးနောက် စာသားအသစ်သို့ ပြောင်းသွားမည်';
    state.mf.saved = it.my; // 剛存好的這一句收起來，其他打到一半的留著
    render();
    state.mf.saved = '';
    showTip(state.mf.msg);
  }
  /*
   * AI 診斷（第28任 2026-11-21 董事長：「加入 Claude 跟 OpenAI API KEY 功能，讓網頁可以自己除錯」，選「AI 診斷助手」、預設 Claude、每月上限 10 美元）。
   * 總經理按右上角「AI 診斷」→ 這一頁：看本月花了多少、選 Claude 或 OpenAI、按「開始診斷」→ 後台把最近 7 天錯誤紀錄（拿掉個資）送去，
   * 回來的白話診斷顯示在下面，也存在試算表「AI診斷」分頁。不會改任何程式。新字只有中文，緬文待譯（只有總經理用）。
   */
  function aiState() { return state.ai || (state.ai = { st: null, loading: false, busy: false, msg: '', result: null, provider: 'Claude' }); }
  async function loadAiStatus() {
    const a = aiState();
    if (a.loading) return;
    a.loading = true;
    let r; try { r = await api({ action: 'aiDiag', op: 'status' }); } catch (e) { r = null; }
    a.loading = false;
    a.st = r && r.ok ? r : { ok: false, message: (r && r.message) || '讀不到 AI 診斷的狀態，請按重新整理／AI စစ်ဆေးမှု အခြေအနေကို ဖတ်၍မရပါ၊ 「ပြန်လည်ဖော်ပြ」 ကို နှိပ်ပါ' };
    if (a.st.ok && !a.st.hasKey[a.provider]) { const other = Object.keys(a.st.hasKey).find(k => a.st.hasKey[k]); if (other) a.provider = other; }
    if (state.tab === 'aidiag') render();
  }
  function aiHistoryHtml(list) {
    if (!list.length) return '<p class="sub">還沒有診斷紀錄<span class="my">စစ်ဆေးမှု မှတ်တမ်း မရှိသေးပါ</span></p>';
    return '<ul class="list">' + list.map(h => `<li><details><summary>${esc(h.time)}・${esc(h.provider)}・${h.count} 筆錯誤・${h.cost.toFixed(3)} 美元<span class="my">အမှား ${h.count} ခု၊ ${h.cost.toFixed(3)} ဒေါ်လာ</span></summary>`
      + `<div class="pre" data-nomyfix>${esc(h.text)}</div></details></li>`).join('') + '</ul>';
  }
  function renderAiDiag() {
    if (!isGM()) return '<p class="empty">只有總經理能用 AI 診斷<span class="my">အထွေထွေမန်နေဂျာသာ AI စစ်ဆေးမှုကို အသုံးပြုနိုင်ပါသည်</span></p>';
    const a = aiState(), st = a.st;
    if (!st) { loadAiStatus(); return '<p class="sub">讀取中…<span class="my">ဖတ်နေသည်…</span></p>'; }
    // 讀不到狀態：給「重試」（原本叫人按重新整理，但重新整理不會重讀這頁；抓BUG第24輪 主管5，第29任）
    if (!st.ok) return `<p class="err">${esc(st.message)}</p><button class="btn" type="button" id="aiRetry">重試<span class="my">ထပ်မံကြိုးစားရန်</span></button>${a.result ? `<div class="pre aires" data-nomyfix>${esc(a.result.text)}</div>` : ''}`;
    const opts = Object.keys(st.hasKey).map(k => `<option value="${k}"${k === a.provider ? ' selected' : ''}>${k}${st.hasKey[k] ? '' : '（還沒放金鑰）（ကီး မထည့်ရသေးပါ）'}</option>`).join('');
    const noKey = !st.hasKey[a.provider];
    const keyName = a.provider === 'OpenAI' ? 'OPENAI_API_KEY' : 'ANTHROPIC_API_KEY';
    const res = a.result ? `<h4>這次的診斷（${esc(a.result.provider)}・${a.result.count} 筆錯誤・花 ${Number(a.result.costUsd || 0).toFixed(3)} 美元）`
      + `<span class="my">ယခုတစ်ကြိမ် စစ်ဆေးမှု（${esc(a.result.provider)}・အမှား ${a.result.count} ခု・ကုန်ကျငွေ ${Number(a.result.costUsd || 0).toFixed(3)} ဒေါ်လာ）</span></h4>`
      + `<div class="pre aires" data-nomyfix>${esc(a.result.text)}</div>` : '';
    const spentZh = Object.keys(st.spent || {}).map(k => `${k} <b>${Number(st.spent[k] || 0).toFixed(2)}</b> 美元`).join('、');
    const spentMy = Object.keys(st.spent || {}).map(k => `${k} ${Number(st.spent[k] || 0).toFixed(2)} ဒေါ်လာ`).join('၊ ');
    // 第29任 2026-11-25：緬文照 Gemini 譯稿 J1 回填（_翻譯/Gemini譯稿_J1-J18_H1-H58_第29任_20261125.md）
    return `<section class="aidiag"><h3>AI 診斷<span class="my">AI စစ်ဆေးမှု</span></h3>
      <p class="sub">把最近 7 天的錯誤紀錄（先拿掉農民名字、電話）送給 AI，用白話說哪裡出錯、可能原因、建議怎麼修。只會給建議，不會改程式；要修的請交給工程師。<span class="my">ပြီးခဲ့သော ၇ ရက်အတွင်း အမှားမှတ်တမ်းများ（လယ်သမားအမည်နှင့် ဖုန်းနံပါတ်များ ဖယ်ရှားပြီး）ကို AI ထံ ပေးပို့ကာ မည်သည့်နေရာတွင် မှားယွင်းကြောင်း၊ ဖြစ်နိုင်ခြေရှိသော အကြောင်းရင်းနှင့် ပြင်ဆင်ရန် အကြံပြုချက်များကို ရိုးရှင်းစွာ ရှင်းပြပေးပါမည်။ အကြံပြုချက်သာ ပေးမည်ဖြစ်ပြီး ပရိုဂရမ်ကို ပြင်ဆင်မည်မဟုတ်ပါ；ပြင်ဆင်ရန် လိုအပ်ပါက အင်ဂျင်နီယာထံ ပေးပို့ပါ။</span></p>
      <p id="aiSpent">本月（${esc(st.month)}）已花：${spentZh}（兩家各自上限 ${st.capUsd} 美元）<span class="my">ယခုလ（${esc(st.month)}）ကုန်ကျငွေ - ${spentMy}（တစ်ခုစီ၏ အများဆုံးကန့်သတ်ချက် ${st.capUsd} ဒေါ်လာ）</span></p>
      <p><label>用哪一家<span class="my">မည်သည့်ဝန်ဆောင်မှုကို သုံးမည်နည်း</span> <select id="aiProv">${opts}</select></label>
        <button class="btn" type="button" id="aiRun"${a.busy || noKey ? ' disabled' : ''}>${a.busy ? '診斷中…（大約 1 分鐘）<span class="my">စစ်ဆေးနေပါသည်…（ခန့်မှန်းခြေ ၁ မိနစ်）</span>' : '開始診斷<span class="my">စစ်ဆေးမှု စတင်ရန်</span>'}</button></p>
      ${noKey ? `<p class="err">${esc(a.provider)} 還沒放金鑰：請董事長到 Apps Script「專案設定 → 指令碼屬性」貼上 ${keyName}<span class="my">${esc(a.provider)} ကီး မထည့်ရသေးပါ - ဥက္ကဋ္ဌအနေဖြင့် Apps Script「ပရောဂျက် ဆက်တင် → Script Properties」တွင် ${keyName} ကို ထည့်သွင်းပေးပါ</span></p>` : ''}
      <p class="sub" id="aiMsg" aria-live="polite">${esc(a.msg)}</p>${res}
      <h4>最近 5 次<span class="my">နောက်ဆုံး ၅ ကြိမ်</span></h4>${aiHistoryHtml(st.history || [])}</section>`;
  }
  function bindAiDiag() {
    const sel = $('aiProv'), btn = $('aiRun');
    if (sel) sel.addEventListener('change', () => { aiState().provider = sel.value; render(); });
    if (btn) btn.addEventListener('click', runAiDiag);
    const retry = $('aiRetry');
    if (retry) retry.addEventListener('click', () => { aiState().st = null; render(); });
  }
  async function runAiDiag() {
    const a = aiState();
    if (a.busy) return;
    a.busy = true; a.msg = ''; render();
    let r; try { r = await api({ action: 'aiDiag', op: 'run', provider: a.provider }); } catch (e) { r = null; }
    a.busy = false;
    if (r && r.ok) { a.result = r; a.msg = ''; a.st = null; } // 重讀狀態（本月花費、最近 5 次）
    else if (r) a.msg = r.message || '沒有診斷成功，請再試一次（沒有花錢）／စစ်ဆေးမှု မအောင်မြင်ပါ၊ ထပ်မံကြိုးစားပါ（ငွေကုန်ကျမှု မရှိပါ）';
    else {
      // 逾時或斷線：後台可能照樣跑完（AI 已收費、結果已存），不能說「沒有花錢」叫人再按一次（抓BUG第24輪 主管4，第29任；新字待譯 J15）
      a.msg = '沒有等到結果：後台可能還在跑、可能已經花錢。請 1～2 分鐘後看下面「最近 5 次」，先不要再按／ရလဒ်မရရှိသေးပါ - စနစ်နောက်ကွယ်တွင် လုပ်ဆောင်နေဆဲဖြစ်နိုင်ပြီး ငွေကုန်ကျပြီးဖြစ်နိုင်ပါသည်။ ၁～၂ မိနစ်ခန့်အကြာတွင် အောက်ပါ「နောက်ဆုံး ၅ ကြိမ်」ကို ကြည့်ပါ၊ ထပ်မနှိပ်ပါနှင့်ဦး';
      a.st = null; // 重讀本月花費、最近 5 次
      // 90 秒後自動再讀一次（後台通常那時已跑完），提示說的「看最近 5 次」才看得到（第25輪 主管7）
      setTimeout(() => { if (!a.busy) { a.st = null; if (state.tab === 'aidiag') render(); } }, 90000);
    }
    if (state.tab === 'aidiag') render();
  }
  /*
   * 資料管理（第28任 2026-11-20 董事長：「做一個後台，可以刪改業務、農民、盤商，可修改日期、改錯字、刪改種植作物、日期、拜訪日期」）。
   * 只有總經理看得到（董事長選）。刪除都是標記刪除，下面「已刪除」清單可以還原。
   * 畫面：上面搜尋客戶 → 點開一位：改類型、負責業務、作物、品種、種植日期、推廣／對照紀錄、他的每一筆拜訪（改日期、刪除）、刪除這位；
   *       再來是業務、主管（改名字、刪除）；最後是已刪除的客戶、拜訪、帳號（還原）。
   * 每個按鈕都寫 data-admop（後台動作）＋ data-admarg（帶哪位）＋ data-admval（要讀哪個輸入框），bindAdmin 統一處理。
   */
  const ADM_MAX = 30;
  const ADM_FARMER_KINDS = [['一般農民', '一般農民'], ['試作農民', '對照農民'], ['推廣農民', '推廣農民']];
  const ADM_DEALER_KINDS = [['盤商', '盤商'], ['種子商', '種子商']];
  /** 基本資料欄：[主管頁資料的鍵（也是後台 field）, 畫面名稱, 最多幾字] */
  const ADM_INFO_FIELDS = [['name', '名字', 60], ['phone', '電話', 30], ['area', '地區', 60], ['town', '鎮', 60], ['village', '村', 60], ['owner', '老闆名字', 60], ['address', '地址', 200]];
  /*
   * 資料管理畫面的緬文：照董事長在 Antigravity 譯好的 _翻譯/資料管理_待譯_第28任_20261120.md 回填（G1～G75）。
   * 中文後面接一個緬文小字 <span class="my">；按鈕裡的緬文自己一行（CSS），不跟中文黏在一起被拆字。
   * ADM_MY 是欄位名稱（G12～G25），「存電話」這種按鈕就用「欄位緬文＋သိမ်းမည်」（G26）。
   */
  const ADM_MY = { 名字: 'နာမည်', 電話: 'ဖုန်း', 地區: 'ဒေသ', 鎮: 'မြို့နယ်', 村: 'ကျေးရွာ', 老闆名字: 'ဆိုင်ရှင် နာမည်', 地址: 'လိပ်စာ',
    類型: 'အမျိုးအစား', 負責業務: 'တာဝန်ခံ ဝန်ထမ်း', 作物: 'သီးနှံ', 品種: 'မျိုး', 種植日期: 'စိုက်ရက်', 品項: 'ပစ္စည်း', 開始日: 'စတင်ရက်' };
  const admMy = (zh, my) => `${zh}<span class="my">${my}</span>`;
  const admLabel = label => admMy(label, ADM_MY[label]);
  const admSave = label => admMy('存' + label, ADM_MY[label] + ' သိမ်းမည်');
  /** 類別的緬文：對照農民是新字（G6），其他四類主管頁原本就有 */
  const admKindMy = kind => (kind === '對照農民' ? 'နှိုင်းယှဉ် လယ်သမား' : BI[kind] || '');
  const admState = () => state.adm || (state.adm = { q: '', open: '', list: null, hist: {}, msg: '', msgMy: '' });
  async function loadAdminList(afterChange) {
    const a = admState(), asked = a.msg;
    let r; try { r = await api({ action: 'admin', op: 'list' }); } catch (e) { r = null; }
    // 已經讀好的名單，背景重讀失敗就保留舊的（不整段換成「名單讀取失敗」；抓BUG第26輪 主管4，第29任）。
    // 剛存檔、刪除、還原之後那次重讀（afterChange）失敗時，舊名單確定不是最新，要標明＋給重試（獨立審查抓到；新字待譯 J16）
    if (r && r.ok) {
      a.list = r;
      a.listNote = '';
      admCheckGone(a);
      if (asksReload(asked) && a.msg === asked) admReloaded(a);
    }
    else if (!(a.list && a.list.ok)) a.list = { ok: false, message: (r && r.message) || '讀取失敗，請按重新整理／ဖတ်ရှုမှု မအောင်မြင်ပါ၊ 「ပြန်လည်ဖော်ပြ」ကို နှိပ်ပါ' };
    else if (afterChange) a.listNote = (r && r.message) || '讀取失敗／ဖတ်ရှုမှု မအောင်မြင်';
    if (state.tab === 'admin') render();
  }
  /** 紅字叫人按「重新整理」看結果，名單重讀到了 → 等打開那位的拜訪也讀到，就把紅字換掉（第29任，人性化 A4） */
  async function admReloaded(a) {
    const told = a.msg;
    if (await a.histWait === false || a.msg !== told) return; // 拜訪沒讀到：還不能說「已重新讀取」
    a.msg = '';
    a.msgMy = '';
    if (state.tab !== 'admin') return;
    admShowMsg(a);
    showTip(RELOADED);
  }
  async function loadAdminHistory(cid, force) {
    const a = admState();
    // 同一位客戶同時只讀一次（原本存一欄後一次發 3 個；抓BUG第25輪 主管6，第29任）。
    // 存檔、重新整理要重讀時（force）照發，比它早發出去的那次回來就作廢——不然存之前就發出的讀取帶回舊清單（第26輪 主管1）
    a.histReq = a.histReq || {};
    a.histSeq = a.histSeq || {};
    if (a.histReq[cid] && !force) return;
    const seq = (a.histSeq[cid] || 0) + 1;
    a.histSeq[cid] = seq;
    a.histReq[cid] = true;
    let r; try { r = await api({ action: 'history', cid }); } catch (e) { r = null; }
    if (a.histSeq[cid] !== seq) return; // 後面又發了一次，這次的結果作廢
    delete a.histReq[cid];
    // 讀失敗另外記（原本存成空陣列，畫面寫「沒有拜訪紀錄」；第24輪 主管3）；已經讀到的，晚到的失敗不蓋掉
    a.histFail = a.histFail || {};
    if (r && r.ok) { a.hist[cid] = r.visits || []; delete a.histFail[cid]; } else if (!a.hist[cid]) a.histFail[cid] = (r && r.message) || '讀取失敗／ဖတ်ရှုမှု မအောင်မြင်';
    if (state.tab === 'admin' && a.open === cid) render();
    return !!(r && r.ok);
  }
  /** 一顆會送到後台的按鈕 */
  function admBtn(op, arg, label, valId, danger) {
    return `<button type="button" class="btn${danger ? ' ghost' : ''}" data-admop="${op}" data-admarg="${esc(JSON.stringify(arg))}"${valId ? ` data-admval="${valId}"` : ''}>${label}</button>`;
  }
  /* 負責業務下拉的選項：名單只有在職的業務，客戶現在的負責人不在名單裡（沒人負責、已停用或已刪除）時，
     瀏覽器會自動選第一位業務——畫面看起來像負責人是他，順手按「存」就真的改給他了。
     → 沒人負責放一個空白選項、不在名單的人照名字放一個選項（後面註明停用、沒有帳號、主管），預設選中現在的負責人（抓BUG第22輪 主管1，第29任；新字待譯 J12） */
  const STAFF_OFF_TEXT = '（已停用／ပိတ်ထားပြီး）', NO_ACCT_TEXT = '（沒有帳號／အကောင့် မရှိ）';
  const admPerson = name => ((admState().list || {}).people || []).find(one => String(one.name).trim() === name);
  /** 名字後面的註明：停用、查不到帳號、升了主管的講一句，在職的業務和自己回空的 */
  function admPersonNote(name) {
    const person = admPerson(name);
    if (name === state.data.name || ((admState().list || {}).sales || []).indexOf(name) >= 0) return '';
    if (!person) return NO_ACCT_TEXT;
    return person.active ? '（主管／မန်နေဂျာ）' : STAFF_OFF_TEXT;
  }
  /** 這個人還登得進來：任務做得了，手機上也可能還有沒傳完的 */
  const admWorking = name => name === state.data.name || !!(admPerson(name) || {}).active;
  function admStaffPairs(sales, cur, listOk) {
    const pairs = sales.map(name => [name, name]);
    if (!cur) return [['', '— 沒有負責業務 — — တာဝန်ခံဝန်ထမ်း မရှိပါ —']].concat(pairs);
    if (!listOk) return [[cur, cur]]; // 名單還沒讀到（讀取中或讀失敗）：只放現在的負責人，不能說他不在名單（第24輪 主管3）
    if (sales.indexOf(cur) < 0) return [[cur, cur + admPersonNote(cur)]].concat(pairs);
    return pairs;
  }
  const admOptions = (pairs, cur) => pairs.map(([v, n]) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(n)}</option>`).join('');
  /** 類別下拉：選項裡放不了小字，緬文直接接在中文後面（跟 biDom 補選項的寫法一樣） */
  const admKindOptions = (pairs, cur) => admOptions(pairs.map(([v, n]) => [v, admKindMy(n) ? n + '／' + admKindMy(n) : n]), cur);
  function admKindLabel(c) {
    const kind = c.kind || c.type || '農民';
    return kind === '試作農民' ? '對照農民' : kind;
  }
  /* ───── 改負責業務時，主管派的任務要不要一起轉（F12）─────
     例：主管叫小林帶新樣品去吳大叔那裡，總經理把吳大叔改給小陳 → 後台先不改、回 TASKS_ASK，這裡開小框問。
     哪幾條要問由後台 tasksToMove_ 決定，這裡不自己算。原來那位已經登不進來的，不給「任務先不動」：留著沒有人做 */
  function admTaskAskHtml(cid) {
    const ask = admState().ask;
    if (!ask || ask.cid !== cid) return '';
    // 送出後沒收到回答：說不定已經改了，只留剛才按的那一顆。按另一顆會說「已存好」，任務其實已經照第一次的走了
    const pick = (tasks, zh, my) => (ask.unsure && ask.unsure !== tasks ? '' : admBtn('custStaff', { cid, value: ask.to, tasks }, admMy(zh, my), 'admS_' + cid));
    const keep = ask.tasks.some(task => admWorking(task.staff)) ? pick('keep', '任務先不動，只換負責業務', 'လုပ်ငန်းများ မလွှဲသေးဘဲ တာဝန်ခံ ဝန်ထမ်းသာ ပြောင်းမည်') : '';
    return `<fieldset class="rejpanel" id="admAskBox" tabindex="-1"${ask.sending ? ' disabled' : ''}>
      <legend>${admMy(`這位還有 ${ask.tasks.length} 條主管派的任務沒做完`, `ဤဖောက်သည်အတွက် မန်နေဂျာက ပေးထားသော လုပ်ငန်း ${ask.tasks.length} ခု မပြီးသေးပါ`)}</legend>
      <ul>${ask.tasks.map(admTaskLine).join('')}</ul>
      <p>${admMy(`負責業務要換成${esc(ask.to)}，這些任務要一起轉過去嗎？`, `တာဝန်ခံ ဝန်ထမ်းအသစ်မှာ ${esc(ask.to)} ဖြစ်မည်၊ ဤလုပ်ငန်းများကိုလည်း သူ့ထံ တစ်ပါတည်း လွှဲပေးမလား။`)}</p>
      ${ask.full ? `<p>${admMy(...admFullText(esc(ask.to), ask.full))}</p>` : ''}
      <div class="rbtns">${pick('move', `一起轉給${esc(ask.to)}`, `${esc(ask.to)} ထံ တစ်ပါတည်း လွှဲပေးမည်`)}${keep}${ask.unsure ? '' : admNoBtn('ask')}</div></fieldset>`;
  }
  /** 接手的人會滿每人的上限：不能再派新的給他、系統提醒也會停。單獨換人、整批交接都先講 [中文, 緬文] */
  function admFullText(to, full) {
    const maxTasks = state.data.maxTasks || 10;
    return [`${to}手上會變成 ${full} 條任務（每人最多 ${maxTasks} 條）。做到少於 ${maxTasks} 條以前，不能再派新的給他，系統也不會提醒他哪些客戶太久沒去`,
      `${to} တွင် မပြီးသေးသော လုပ်ငန်း စုစုပေါင်း ${full} ခု ရှိသွားမည် (တစ်ဦး အများဆုံး ${maxTasks} ခု)။ သူ လုပ်ပြီး၍ ${maxTasks} ခုအောက်သို့ မလျော့မချင်း သူ့ကို လုပ်ငန်းအသစ် ထပ်ပေး၍ မရပါ၊ မသွားဖြစ်သည်မှာ ကြာပြီဖြစ်သော ဖောက်သည်များထံ သွားရန်လည်း စနစ်က သူ့ကို သတိပေးမည် မဟုတ်ပါ`];
  }
  const admTaskLine = task => `<li>${biHtml(task.text, taskMy(task))} <span class="sub">${staffTag(task.staff)}・${esc(String(task.at).slice(5, 16))} 派／ပေး</span></li>`;
  /** 小框裡的「先不改」，兩個小框一起用。送出後沒收到回答（unsure）就不放：說不定已經改了，不能讓人以為沒改 */
  const admNoBtn = which => `<button type="button" class="btn" data-admno="${which}">${admMy('先不改', 'မပြောင်းသေးဘဲ ထားမည်')}</button>`;
  /** 小框剛打開：捲到看得見。游標放在框本身，不放第一顆按鈕：鍵盤連按兩次 Enter 才不會直接選下去 */
  function admShowBox(id) {
    const box = $(id);
    if (!box || !box.scrollIntoView) return;
    box.scrollIntoView({ block: 'center' });
    box.focus({ preventScroll: true });
  }
  /** 送出中：整框停用，重畫後也是（看 box.sending）；回來再打開 */
  function admLock(box, id, on) {
    if (!box) return;
    box.sending = on;
    if ($(id)) $(id).disabled = on;
  }
  /** 後台說「先問任務」：什麼都還沒改。畫面還停在這一位、下拉也還是那個人才開小框；已經點開別位或改選別人，就講清楚是哪一位沒改 */
  function admAskTasks(adm, cid, answer) {
    // 後台說他現在是誰的：上一次其實有存、回應不見時，網頁上還是舊的那一位，「先不改」要放回真的這一位
    const him = ((state.data && state.data.customers) || []).find(one => one.id === cid);
    if (him && answer.staff) him.staff = answer.staff;
    if (state.tab !== 'admin' || adm.open !== cid || ($('admS_' + cid) || {}).value !== answer.to) {
      const name = (((state.data && state.data.customers) || []).find(one => one.id === cid) || {}).name || cid;
      showTip(`⚠ 「${name}」的負責業務還沒改：他還有 ${answer.tasks.length} 條主管派的任務沒做完。請點開他，再選一次新的業務，按「存負責業務」`,
        { my: `⚠ 「${name}」 ၏ တာဝန်ခံ ဝန်ထမ်းကို မပြောင်းရသေးပါ - ထိုဖောက်သည်အတွက် မန်နေဂျာက ပေးထားသော လုပ်ငန်း ${answer.tasks.length} ခု မပြီးသေးပါ။ ထိုဖောက်သည်ကို နှိပ်ဖွင့်ပြီး တာဝန်ခံ ဝန်ထမ်းအသစ်ကို နောက်တစ်ကြိမ် ပြန်ရွေးကာ 「တာဝန်ခံ ဝန်ထမ်း သိမ်းမည်」 ကို နှိပ်ပါ`, bad: true });
      return;
    }
    // 剛才沒收到回答，他改按上面那顆「存負責業務」：照樣只留按過的那一顆，紅字也留著
    const before = adm.ask && adm.ask.cid === cid && adm.ask.to === answer.to ? adm.ask : {};
    adm.ask = { cid, to: answer.to, tasks: answer.tasks, full: answer.full, unsure: before.unsure };
    if (!before.unsure) adm.msg = adm.msgMy = '';
    render();
    admShowBox('admAskBox');
  }
  /** 收小框，不整頁重畫：資料還沒重讀，重畫會把下拉換回改之前的人 */
  function admCloseAsk(adm) {
    adm.ask = null;
    if ($('admAskBox')) $('admAskBox').remove();
  }
  /** 沒有改成：這一格換回原本的，不然看起來像已經改了 */
  function admPutBack(id) {
    const adm = admState();
    if (adm.edits) delete adm.edits[id];
    render();
  }
  /** 「先不改」 */
  function admKeepStaff(adm) {
    const id = 'admS_' + adm.ask.cid;
    adm.ask = null;
    admPutBack(id);
    if ($(id)) $(id).focus();
  }

  /* ───── 把某人的客戶全部交給另一位業務（F13）─────
     按「下一步」先請後台算幾位客戶、幾條任務（什麼都還沒改），看清楚再按。任務一定跟著走：離職的人登不進來，留給他沒有人做。
     後台一次做 10 位就放手，這裡一批一批叫到沒有為止；中間斷線，再按一次從還沒交接的接著做 */
  function admHandFrom() { // 名下有客戶的人和幾位；停用、已刪除的也在，客戶還掛在他名下
    const count = {};
    ((state.data && state.data.customers) || []).map(one => one.staff).filter(Boolean).forEach(name => { count[name] = (count[name] || 0) + 1; });
    return Object.keys(count).sort((one, two) => one.localeCompare(two))
      .map(name => [name, `${name}（${count[name]} 位／${count[name]} ဦး）${admPersonNote(name)}`]);
  }
  function admHandoverHtml() {
    const { list, hand } = admState();
    if (!list || !list.ok) return '';
    const none = [['', '—']], takers = (list.sales || []).filter(name => state.showTest || !isTestStaff(name)); // 整批交給測試帳號，客戶會一起從日報消失
    return `<h4>${admMy('把某人的客戶全部交給另一位業務', 'ဝန်ထမ်းတစ်ဦး၏ ဖောက်သည်အားလုံးကို အခြားဝန်ထမ်းတစ်ဦးထံ လွှဲပေးရန်')}</h4>
      <fieldset class="handbox" id="admHandBox"${hand && hand.sending ? ' disabled' : ''}>
        <div class="admrow"><label>${admMy('原來的業務', 'မူလ ဝန်ထမ်း')} <select id="admHf">${admOptions(none.concat(admHandFrom()), '')}</select></label>
          <label>${admMy('交給', 'လွှဲယူမည့် ဝန်ထမ်း')} <select id="admHt">${admOptions(none.concat(takers.map(name => [name, name])), '')}</select></label>
          ${admBtn('staffHandover', {}, admMy('下一步', BI['下一步']))}</div>
        ${hand ? admHandPlanHtml(hand) : ''}</fieldset>`;
  }
  function admHandPlanHtml(hand) {
    const from = esc(hand.from), to = esc(hand.to);
    const facts = [
      hand.ended ? [`客戶 ${hand.total} 位，其中 ${hand.ended} 位已結案`, `ဖောက်သည် ${hand.total} ဦး၊ ထိုအထဲမှ ${hand.ended} ဦးသည် စာရင်းပိတ်ပြီး ဖြစ်သည်`]
        : [`客戶 ${hand.total} 位`, `ဖောက်သည် ${hand.total} ဦး`],
      hand.tasks && [`主管派的、還沒做完的任務 ${hand.tasks} 條，也一起轉過去`,
        `မန်နေဂျာက ပေးထားသော မပြီးသေးသည့် လုပ်ငန်း ${hand.tasks} ခုကိုလည်း တစ်ပါတည်း လွှဲပေးမည်`],
      hand.stay && [`${from}手上另外 ${hand.stay} 條任務不會轉，請到「任務」分頁看`,
        `${from} ထံရှိ အခြားလုပ်ငန်း ${hand.stay} ခုကိုတော့ လွှဲပေးမည် မဟုတ်ပါ၊ 「လုပ်ငန်း」 စာမျက်နှာတွင် ကြည့်ပါ`],
      hand.full && admFullText(to, hand.full),
      [`這些客戶的歷史成就、還在等主管確認的對照、推廣結案，都會改算在${to}名下（已經確認做完的對照、推廣除外）`,
        `ဤဖောက်သည်များနှင့် ပတ်သက်၍ ဝန်ထမ်း၏ အောင်မြင်မှု မှတ်တမ်းကိုရော၊ မန်နေဂျာက အတည်မပြုရသေးသော နှိုင်းယှဉ်မှု၊ စံပြမှုများ၏ စာရင်းပိတ်မှုများကိုပါ စနစ်က ${to} ၏ အမည်ဖြင့် ပြောင်းတွက်မည် (ပြီးဆုံးကြောင်း မန်နေဂျာက အတည်ပြုပြီးသော နှိုင်းယှဉ်မှု၊ စံပြမှုများကိုတော့ မူလ ဝန်ထမ်း၏ အမည်ဖြင့်သာ ဆက်တွက်မည်)`],
      admWorking(hand.from) && [`先請${from}把手機上的資料傳完再交接。換人以後才傳到的，只收拜訪和照片；`
        + '結案、對照、開始下一季、改過的電話、作物、種植日期都不收，也不會留底',
        `${from} အား ဖုန်းထဲရှိ မတင်ရသေးသော ဒေတာအားလုံးကို အရင် တင်ခိုင်းပြီးမှ လွှဲပေးပါ။ လွှဲပေးပြီးမှ ရောက်လာသော ဒေတာများထဲမှ သွားရောက်မှုနှင့် ဓာတ်ပုံများကိုသာ စနစ်က လက်ခံမည်။ စာရင်းပိတ်မှု၊ နှိုင်းယှဉ်မှု၊ နောက်စိုက်ရာသီ စတင်ခြင်း၊ ပြင်ထားသော ဖုန်းနံပါတ်၊ သီးနှံ၊ စိုက်သည့်ရက်တို့ကို စနစ်က လက်ခံမည် မဟုတ်ပါ၊ မိတ္တူလည်း သိမ်းထားမည် မဟုတ်ပါ`],
      ['交接以後沒有一鍵復原，要換回來得一位一位改', 'လွှဲပေးပြီးနောက် တစ်ချက်နှိပ်ရုံဖြင့် အားလုံးကို မူလအတိုင်း ပြန်ထား၍ မရပါ၊ ပြန်ပြောင်းလိုလျှင် ဖောက်သည် တစ်ဦးချင်းစီကို လိုက်ပြောင်းရမည်']
    ].filter(Boolean);
    return `<div class="rejpanel" id="admHandPlan" tabindex="-1"><b>${admMy(`把${from}的客戶全部交給${to}`, `${from} ၏ ဖောက်သည်အားလုံးကို ${to} ထံ လွှဲပေးမည်`)}</b>
      <ul>${facts.map(([zh, my]) => `<li>${admMy(zh, my)}</li>`).join('')}</ul>
      <p id="admHandMsg" role="status" aria-live="polite">${admHandProgress(hand)}</p>
      <div class="rbtns">${admBtn('staffHandover', { go: true }, admMy(`全部交給${to}`, `အားလုံးကို ${to} ထံ လွှဲပေးမည်`))}${hand.moved || hand.unsure ? '' : admNoBtn('hand')}</div></div>`; // 已經交接了幾位，也不能說「先不改」
  }
  const admHandProgress = hand => (hand.moved ? admMy(`已交接 ${hand.moved}／${hand.total} 位，全部做完以前請不要關掉這一頁`,
    `ဖောက်သည် ${hand.moved} / ${hand.total} ဦး လွှဲပေးပြီးပြီ၊ အားလုံး မပြီးမချင်း ဤစာမျက်နှာကို မပိတ်ပါနှင့်`) : '');
  const admHandPicked = () => ({ from: ($('admHf') || {}).value, to: ($('admHt') || {}).value });
  async function admPlanHandover(btn) {
    const { from, to } = admHandPicked();
    if (!from || !to || from === to) { showTip('⚠ 請選原來的業務和接手的業務，兩位不能是同一個人',
      { my: '⚠ မူလ ဝန်ထမ်းနှင့် လွှဲယူမည့် ဝန်ထမ်းကို ရွေးပါ၊ နှစ်နေရာစလုံးတွင် လူတစ်ဦးတည်းကို ရွေး၍ မရပါ', bad: true, again: btn }); return; }
    let answer = null;
    try { answer = await withBusy(btn, '讀取中…', () => api({ action: 'admin', op: 'staffHandover', from, to })); } catch (e) { /* 斷線：下面照「沒有回答」說 */ }
    const now = admHandPicked();
    if (now.from !== from || now.to !== to) return; // 等的時候改選別人，或離開這一頁了
    if (!answer || !answer.ok) { showTip('⚠ ' + ((answer && answer.message) || '連不上伺服器，請再按一次（重複按沒有關係）／ဆာဗာ ချိတ်ဆက်မရပါ၊ နောက်တစ်ကြိမ် ထပ်နှိပ်ပါ (ထပ်နှိပ်လည်း ပြဿနာ မရှိပါ)'), { bad: true, again: btn }); return; }
    if (!answer.customers) { showTip('⚠ （這位業務沒有負責的客戶）／(ဤဝန်ထမ်းတွင် တာဝန်ယူသော ဖောက်သည် မရှိပါ)', { bad: true }); return; }
    admState().hand = { from, to, total: answer.customers, ended: answer.ended, tasks: answer.tasks, stay: answer.stay, full: answer.full, moved: 0 };
    render();
    admShowBox('admHandPlan');
  }
  async function admRunHandover(btn) {
    const { hand } = admState(), key = state.key;
    if (!hand) return;
    admLock(hand, 'admHandBox', true);
    let answer = null;
    try {
      await withBusy(btn, admBusyText('staffHandover'), async () => {
        do {
          answer = admAnswer(await api({ action: 'admin', op: 'staffHandover', from: hand.from, to: hand.to, go: true }));
          if (answer && answer.ok) admHandStep(hand, answer);
        } while (answer && answer.ok && answer.left > 0 && answer.moved > 0 && state.key === key);
      });
    } catch (e) { answer = null; } // 這一批斷線了，不能拿上一批的回答當結果
    if (admMaybeDone(answer)) hand.unsure = true;
    admLock(hand, 'admHandBox', false);
    if (state.key === key) admHandEnd(hand, answer, btn);
  }
  /** 一批做完：記進度。回應不見過的那一批也要算進來，所以用「全部減剩下」和「一批一批加」取大的 */
  function admHandStep(hand, answer) {
    hand.moved = Math.max(hand.moved + answer.moved, hand.total - answer.left);
    hand.total = Math.max(hand.total, hand.moved + answer.left);
    if ($('admHandMsg')) $('admHandMsg').innerHTML = admHandProgress(hand);
  }
  /** 整批交接做完的說法。只說他名下沒有客戶了：斷過線、別人同時也在改的時候，幾位、交給誰都不一定準 [中文, 緬文] */
  const admHandedText = hand => [`交接好了：${hand.from}名下沒有客戶了（業務手機下次同步就會看到）`, `လွှဲပေးပြီးပြီ - ${hand.from} တွင် တာဝန်ယူသော ဖောက်သည် မရှိတော့ပါ (ဝန်ထမ်းဖုန်း နောက်တစ်ကြိမ် စင့်ခ်လုပ်လျှင် မြင်ရမည်)`];
  /** 全部做完或停下來：講結果 */
  function admHandEnd(hand, answer, btn) {
    const adm = admState(), done = !!answer && answer.ok && !answer.left;
    [adm.msg, adm.msgMy] = !done ? admFailText('staffHandover', answer)
      : admHandedText(hand);
    if (done) admCloseHand(adm, true);
    if (state.tab === 'admin') render();
    showTip(adm.msg, { my: adm.msgMy, bad: !done, again: done ? null : btn });
    if (answer && (done || hand.moved || hand.unsure)) load();
  }
  /** 收整批交接的小框。全部做完（reset）連兩個下拉也換回沒選 */
  function admCloseHand(adm, reset) {
    adm.hand = null;
    if (reset && adm.edits) ['admHf', 'admHt'].forEach(id => { delete adm.edits[id]; });
    if ($('admHandPlan')) $('admHandPlan').remove();
  }
  /** 上次沒收到回答（或後台寫到一半）的三件事：重讀回來照真的結果講，做完了就不能再叫他按一次 */
  function admSettle(adm) {
    const { msg } = adm, customers = (state.data && state.data.customers) || [];
    const settled = [settleAsk, settleHand, settleReopen].filter(settle => settle(adm, customers));
    if (settled.length && tipIsRed() && $('tipText').textContent === msg) showTip(adm.msg, { my: adm.msgMy, bad: false });
  }
  /** 換人的小框：已經是新的人了 → 收起來、改說已存好 */
  function settleAsk(adm, customers) {
    const { ask } = adm;
    if (!ask || !ask.unsure || !customers.some(one => one.id === ask.cid && one.staff === ask.to)) return false;
    admCloseAsk(adm);
    if (adm.edits) delete adm.edits['admS_' + ask.cid];
    [adm.msg, adm.msgMy] = admDoneMsg('custStaff');
    return true;
  }
  /** 整批交接：他名下沒有客戶了 → 收起來、說交接好了；還有的，進度照真的剩幾位寫，不然下拉寫剩 2 位、框裡還寫「已交接 3／8 位」 */
  function settleHand(adm, customers) {
    const { hand } = adm;
    if (!hand || !hand.unsure || hand.sending) return false;
    const left = customers.filter(one => one.staff === hand.from).length;
    if (left) { admHandStep(hand, { moved: 0, left }); return false; }
    admCloseHand(adm, true);
    [adm.msg, adm.msgMy] = admHandedText(hand);
    return true;
  }
  /** 重新打開：真的打開了 → 講是哪一位、去哪裡退回。不講的話，那顆按鈕不見了，他不知道還有一步，業務手機不會收到 */
  function settleReopen(adm, customers) {
    const him = customers.find(one => one.id === adm.reopening);
    if (!him || isEndedFarmer(him)) return false;
    adm.reopening = '';
    const waiting = (state.data.closings || []).some(one => one.cid === him.id && one.reopened);
    [adm.msg, adm.msgMy] = reopenedText({ waiting }, admIdTitle(him.name, him.id));
    return true;
  }
  /** 沒有存成功的說法，回 [中文, 緬文]。answer 是 null＝斷線 */
  function admFailText(op, answer) {
    if (!answer) return admOfflineText(op);
    // 後台的原因本身已經是「中文／緬文」，緬文小字只補「沒有存成功」；沒有原因時兩邊都寫「請再試一次」
    return ['沒有存成功：' + (answer.message || '請再試一次'), 'သိမ်းဆည်းမှု မအောင်မြင်ပါ' + (answer.message ? '' : '：ထပ်ကြိုးစားပါ')];
  }

  /** 一位客戶點開後的內容 */
  function admCustomerBody(c) {
    const a = admState(), id = c.id, sales = (a.list && a.list.sales) || [];
    const dealer = c.type === '盤商' || c.type === '種子商';
    const kinds = dealer ? ADM_DEALER_KINDS : ADM_FARMER_KINDS;
    const curKind = dealer ? c.type : (c.kind || '一般農民');
    const staffOpts = admOptions(admStaffPairs(sales, c.staff, !!(a.list && a.list.ok)), c.staff || '');
    const trials = ((state.data && state.data.trials) || []).filter(t => t.cid === id && t.status === '進行中');
    const visits = a.hist[id], visitFail = (a.histFail || {})[id];
    if (!visits && !visitFail) loadAdminHistory(id);
    const trialTag = t => (t.cat === '推廣' ? admMy('推廣', 'စံပြ') : admMy('對照', 'နှိုင်းယှဉ်'));
    const trialHtml = trials.map(t => `<div class="admrow"><b>${trialTag(t)} ${esc(t.id)}</b>
      <label>${admLabel('品項')} <input id="admTi_${esc(t.id)}" value="${esc(t.item || '')}" maxlength="60"></label>${admBtn('trialFix', { tid: t.id, field: 'item' }, admSave('品項'), 'admTi_' + t.id)}
      <label>${admLabel('開始日')} <input type="date" id="admTs_${esc(t.id)}" value="${esc(t.start || '')}"></label>${admBtn('trialFix', { tid: t.id, field: 'start' }, admSave('開始日'), 'admTs_' + t.id)}</div>`).join('');
    const visitHtml = visitFail ? `<p class="err">拜訪讀取失敗：${esc(visitFail)}<span class="my">သွားရောက်မှု ဖတ်၍မရပါ</span></p><button type="button" class="btn" data-admretry="hist" data-cid="${esc(id)}">重試<span class="my">ထပ်မံကြိုးစားရန်</span></button>`
      : !visits ? `<p class="sub">${admMy('拜訪讀取中…', 'သွားရောက်မှု ဖတ်နေသည်…')}</p>`
      : !visits.length ? `<p class="sub">${admMy('沒有拜訪紀錄', 'သွားရောက်မှု မှတ်တမ်း မရှိပါ')}</p>`
      : visits.slice().reverse().map(v => `<div class="admrow admitem"><span>${esc(v.time || '')}・${esc(v.staff || '')}・${wordHtml(v.cat || '')}</span>
        <input type="date" id="admVd_${esc(v.id)}" value="${esc(String(v.time || '').slice(0, 10))}" aria-label="拜訪日期／သွားရောက်သည့် ရက်စွဲ">${admBtn('visitDate', { vid: v.id }, admMy('改日期', 'ရက်စွဲ ပြင်မည်'), 'admVd_' + v.id)}
        ${admBtn('visitDelete', { vid: v.id }, admMy('刪除這筆拜訪', 'ဤသွားရောက်မှု ဖျက်မည်'), '', true)}</div>`).join('');
    // 基本資料：一欄一個框＋存（第28任 董事長「資料管理裡面農民的資料可以刪除跟更改」）
    const infoHtml = ADM_INFO_FIELDS.map(([field, label, max]) => `<label>${admLabel(label)} <input id="admI_${field}_${esc(id)}" value="${esc(c[field] || '')}" maxlength="${max}"></label>`
      + admBtn('custInfo', { cid: id, field }, admSave(label), `admI_${field}_${id}`)).join('');
    const endedHtml = isEndedFarmer(c) ? `<div class="admrow">${ENDED_PILL}${admBtn('custReopen', { cid: id }, admMy('重新打開', 'စာရင်းပိတ်ထားသည်ကို ပြန်ဖွင့်မည်'))}</div>` : '';
    return `<div class="admbody">
      ${endedHtml}<div class="admrow">${infoHtml}</div>
      <div class="admrow"><label>${admLabel('類型')} <select id="admK_${esc(id)}">${admKindOptions(kinds, curKind)}</select></label>${admBtn('custType', { cid: id }, admSave('類型'), 'admK_' + id)}
        <label>${admLabel('負責業務')} <select id="admS_${esc(id)}">${staffOpts}</select></label>${admBtn('custStaff', { cid: id }, admSave('負責業務'), 'admS_' + id)}</div>
      ${admTaskAskHtml(id)}
      <div class="admrow"><label>${admLabel('作物')} <input id="admC_${esc(id)}" value="${esc(c.crop || '')}" maxlength="60"></label>${admBtn('custCrop', { cid: id, field: 'crop' }, admSave('作物'), 'admC_' + id)}
        <label>${admLabel('品種')} <input id="admV_${esc(id)}" value="${esc(c.variety || '')}" maxlength="60"></label>${admBtn('custCrop', { cid: id, field: 'variety' }, admSave('品種'), 'admV_' + id)}
        <div><label>${admLabel('種植日期')} <input type="date" id="admP_${esc(id)}" value="${esc(c.plantDate || '')}" aria-describedby="admPHint_${esc(id)}"></label>
          ${plantDateHintHtml('admPHint_' + esc(id))}</div>
        ${admBtn('plantDate', { cid: id }, admSave('種植日期'), 'admP_' + id)}</div>
      ${trialHtml}
      <h4>${admMy('拜訪', 'သွားရောက်မှု')}</h4>${visitHtml}
      <div class="admrow admitem">${admBtn('custDelete', { cid: id }, admMy('刪除這位客戶（可以還原）', 'ဤဖောက်သည် ဖျက်မည်（ပြန်ယူနိုင်သည်）'), '', true)}</div>
    </div>`;
  }
  /*
   * 先選類別再列客戶（第28任 2026-11-20 董事長：「一次把所有的農民、盤商、種子商拉出來太亂了，要改成下拉選單，
   * 分成一般農民、對照農民、推廣農民、種子商、盤商」）。沒選類別就不列；選了再用搜尋框在那一類裡找。
   * 舊資料只寫「農民」沒有分類的，算一般農民。
   */
  const ADM_KIND_OPTIONS = [['一般農民', '一般農民'], ['試作農民', '對照農民'], ['推廣農民', '推廣農民'], ['種子商', '種子商'], ['盤商', '盤商']];
  function admKindOf(c) {
    if (c.type === '盤商' || c.type === '種子商') return c.type;
    return c.kind || '一般農民';
  }
  /** 客戶那一行後面的緬文：類別；沒有負責業務時也寫出來（G6、G11） */
  function admSummaryMy(c) {
    const parts = [admKindMy(admKindLabel(c))];
    if (!c.staff) parts.push('တာဝန်ခံ ဝန်ထမ်း မရှိပါ');
    const text = parts.filter(Boolean).join('・');
    return text ? `<span class="my">${text}</span>` : '';
  }
  function admCustomers() {
    const a = admState(), q = searchText(a.q);
    if (!a.kind) {
      return `<p class="sub">${admMy('請先在上面選一類（一般農民、對照農民、推廣農民、種子商、盤商）',
        'အပေါ်တွင် အမျိုးအစား တစ်ခု အရင်ရွေးပါ（ပုံမှန် လယ်သမား၊ နှိုင်းယှဉ် လယ်သမား၊ စံပြ လယ်သမား၊ မျိုးစေ့ဆိုင်၊ ကုန်သည်）')}</p>`;
    }
    const all = ((state.data && state.data.customers) || []).filter(c => admKindOf(c) === a.kind)
      .filter(c => !q || custMatches(c, q) || searchText(c.staff).includes(q));
    const rows = all.slice(0, ADM_MAX).map(c => `<details class="admcust" data-admcust="${esc(c.id)}"${a.open === c.id ? ' open' : ''}>
      <summary><b data-nomyfix>${esc(c.name || '')}</b>（${esc(c.id)}・${esc(admKindLabel(c))}・${esc(c.staff || '沒有負責業務')}）${admSummaryMy(c)}</summary>
      ${a.open === c.id ? admCustomerBody(c) : ''}</details>`).join('');
    const more = all.length > ADM_MAX;
    const foundZh = `找到 ${all.length} 位${more ? `，先列前 ${ADM_MAX} 位，請打更多字縮小範圍` : ''}`;
    const foundMy = `${all.length} ဦး တွေ့သည်${more ? `၊ ပထမ ${ADM_MAX} ဦးသာ ပြထားသည်၊ စာပိုရိုက်ပြီး ရှာပါ` : ''}`;
    return `<p class="sub">${admMy(foundZh, foundMy)}</p>${rows}`;
  }
  /** 名單讀失敗：照實說、給重試（原本寫「沒有可以管理的帳號」、已刪除整段空白；抓BUG第24輪 主管3，第29任；新字待譯 J15） */
  const admListFailHtml = l => `<p class="err">名單讀取失敗：${esc(l.message || '')}<span class="my">စာရင်းဖတ်၍မရပါ</span></p><button type="button" class="btn" data-admretry="list">重試<span class="my">ထပ်မံကြိုးစားရန်</span></button>`;
  /** 「已刪除」欄存的是「時間 名字 刪除」，畫面上在最後補緬文小字。存的字會拿來比對（admCheckGone），所以只在顯示時補、不改值 */
  const admMarkHtml = mark => esc(mark) + (/刪除$/.test(mark || '') ? '<span class="my">ဖျက်ခဲ့သည်</span>' : '');
  /** 名單是舊的（剛存檔後重讀失敗）：標明＋重試 */
  const admListNoteHtml = () => (admState().listNote ? `<p class="err">名單讀取失敗，下面可能不是最新的，請按重試（${esc(admState().listNote)}）<span class="my">စာရင်း ဖတ်ရှုမှု မအောင်မြင်ပါ၊ အောက်ပါ စာရင်းသည် နောက်ဆုံးရ မဟုတ်နိုင်ပါ၊ 「ထပ်မံကြိုးစားရန်」ကို နှိပ်ပါ</span></p><button type="button" class="btn" data-admretry="list">重試<span class="my">ထပ်မံကြိုးစားရန်</span></button>` : '');
  function admPeople() {
    const l = admState().list;
    if (l && !l.ok) return admListFailHtml(l);
    if (admState().listNote) return admListNoteHtml() + admPeopleRows(l);
    return admPeopleRows(l);
  }
  function admPeopleRows(l) {
    const people = (l && l.people) || [];
    if (!people.length) return `<p class="sub">${admMy('沒有可以管理的帳號', 'စီမံနိုင်သော အကောင့် မရှိပါ')}</p>`;
    return people.map(p => `<div class="admrow admitem"><span>${esc(p.name)}（${esc(p.account)}・${wordHtml(p.role)}${p.active ? '' : '・' + wordHtml('停用')}）</span>
      <input id="admN_${esc(p.account)}" value="${esc(p.name)}" maxlength="40" aria-label="新名字／နာမည်အသစ်">${admBtn('staffRename', { account: p.account }, admMy('改名字', 'နာမည် ပြင်မည်'), 'admN_' + p.account)}
      ${admBtn('staffDelete', { account: p.account }, admMy('刪除帳號', 'အကောင့် ဖျက်မည်'), '', true)}</div>`).join('');
  }
  function admDeleted() {
    const l = admState().list;
    if (l && !l.ok) return admListFailHtml(l);
    if (!l) return '';
    // 每一筆：還原、確定刪除（董事長「這邊要多一個確定刪除的按鈕，按下去就確定刪除了」）
    const restore = admMy('還原', 'ပြန်ယူမည်'), purge = admMy('確定刪除', 'အပြီးဖျက်မည်');
    const c = l.customers.map(x => `<div class="admrow admitem"><span>${admMy('客戶', 'ဖောက်သည်')} ${esc(x.name)}（${esc(x.cid)}・${wordHtml(x.type)}・${esc(x.staff)}）<small>${admMarkHtml(x.mark)}</small></span>`
      + `${admBtn('custRestore', { cid: x.cid }, restore)}${admBtn('custPurge', { cid: x.cid }, purge, '', true)}</div>`);
    const v = l.visits.map(x => `<div class="admrow admitem"><span>${admMy('拜訪', 'သွားရောက်မှု')} ${esc(x.at)}・${esc(x.name)}・${esc(x.staff)}<small>${admMarkHtml(x.mark)}</small></span>`
      + `${admBtn('visitRestore', { vid: x.vid }, restore)}${admBtn('visitPurge', { vid: x.vid }, purge, '', true)}</div>`);
    const s = l.staff.map(x => `<div class="admrow admitem"><span>${admMy('帳號', 'အကောင့်')} ${esc(x.name)}（${esc(x.account)}）<small>${admMarkHtml(x.mark)}</small></span>`
      + `${admBtn('staffRestore', { account: x.account }, restore)}${admBtn('staffPurge', { account: x.account }, purge, '', true)}</div>`);
    const all = c.concat(v, s);
    return all.length ? all.join('') : `<p class="sub">${admMy('沒有刪除的資料', 'ဖျက်ထားသော ဒေတာ မရှိပါ')}</p>`;
  }
  function renderAdmin() {
    if (!isGM()) return `<p class="empty">${admMy('只有總經理能用資料管理', 'အထွေထွေမန်နေဂျာသာ ဒေတာ စီမံခန့်ခွဲမှု သုံးနိုင်သည်')}</p>`;
    const a = admState();
    if (!a.list || a.listStale) { a.listStale = false; loadAdminList(); }
    const loading = `<p class="sub">${admMy('讀取中…', 'ဖတ်နေသည်…')}</p>`;
    const msgMy = a.msgMy ? `<span class="my">${esc(a.msgMy)}</span>` : '';
    return `<section class="admin"><h3 class="longsub">${admMy('資料管理', 'ဒေတာ စီမံခန့်ခွဲမှု')} <span class="sub">${admMy('只有總經理看得到；刪除的資料可以在最下面還原', 'အထွေထွေမန်နေဂျာသာ မြင်ရသည်၊ ဖျက်ထားသော ဒေတာများကို အောက်ဆုံးတွင် ပြန်ယူနိုင်သည်')}</span></h3>
      <p id="admMsg" class="sub" role="status" aria-live="polite">${esc(a.msg)}${msgMy}</p>
      <h4>${admMy('客戶（農民、盤商、種子商）', 'ဖောက်သည်（လယ်သမား၊ ကုန်သည်၊ မျိုးစေ့ဆိုင်）')}</h4>
      <div class="admrow"><select id="admKind" aria-label="選客戶類別／ဖောက်သည် အမျိုးအစား ရွေးရန်"><option value="">— 請選類別 —／— အမျိုးအစား ရွေးပါ —</option>${admKindOptions(ADM_KIND_OPTIONS, a.kind || '')}</select>
      <input type="search" id="admQ" value="${esc(a.q)}" placeholder="在這一類裡打名字、編號、業務、作物找／ဤအမျိုးအစားထဲတွင် နာမည်၊ နံပါတ်၊ ဝန်ထမ်း၊ သီးနှံ ရိုက်၍ ရှာပါ" aria-label="找客戶／ဖောက်သည် ရှာရန်"></div>
      <div id="admCustList">${admCustomers()}</div>
      ${admHandoverHtml()}
      <h4>${admMy('業務、主管', 'ဝန်ထမ်း၊ မန်နေဂျာ')}</h4>${a.list ? admPeople() : loading}
      <h4>${admMy('已刪除（可以還原）', 'ဖျက်ထားသည်များ（ပြန်ယူနိုင်သည်）')}</h4>${a.list ? admDeleted() : loading}
    </section>`;
  }
  /** 刪除前一定再問一次；改名字也問（那個人的手機會登出） */
  const ADM_ASK = {
    custDelete: biText('確定要刪除這位客戶？手機、主管頁、報表都會看不到他和他的拜訪（可以在「已刪除」還原）。',
      'ဤဖောက်သည်ကို ဖျက်ရန် သေချာပါသလား။ ဖုန်း၊ မန်နေဂျာ စာမျက်နှာ၊ အစီရင်ခံစာတို့တွင် ၎င်းနှင့် ၎င်း၏ သွားရောက်မှုများကို မြင်ရတော့မည် မဟုတ်ပါ（「ဖျက်ထားသည်များ」 တွင် ပြန်ယူနိုင်သည်）။'),
    visitDelete: biText('確定要刪除這筆拜訪？（可以在「已刪除」還原）',
      'ဤသွားရောက်မှုကို ဖျက်ရန် သေချာပါသလား（「ဖျက်ထားသည်များ」 တွင် ပြန်ယူနိုင်သည်）'),
    custReopen: biText('確定要重新打開？', 'စာရင်းပိတ်ထားသည်ကို ပြန်ဖွင့်ရန် သေချာပါသလား။'),
    staffDelete: biText('確定要刪除這個帳號？他會馬上被登出、不能再登入；名下的客戶請另外改負責業務（可以在「已刪除」還原）。',
      'ဤအကောင့်ကို ဖျက်ရန် သေချာပါသလား။ ချက်ချင်း အကောင့်ထွက်သွားပြီး ပြန်ဝင်နိုင်တော့မည် မဟုတ်ပါ၊ ၎င်းတာဝန်ယူထားသော ဖောက်သည်များအတွက် တာဝန်ခံ ဝန်ထမ်း သီးခြား ပြောင်းပေးပါ（「ဖျက်ထားသည်များ」 တွင် ပြန်ယူနိုင်သည်）။'),
    custPurge: biText('確定刪除後，這位客戶和他的拜訪、推廣對照、任務都會從資料表拿掉，不能在這裡還原（整列內容會留在試算表「刪除封存」分頁）。確定？',
      'အပြီးဖျက်ပြီးနောက် ဤဖောက်သည်နှင့် ၎င်း၏ သွားရောက်မှု၊ စံပြမှု၊ နှိုင်းယှဉ်မှု၊ လုပ်ငန်းများအားလုံး ဒေတာဇယားမှ ဖယ်ရှားသွားမည်ဖြစ်ပြီး ဤနေရာတွင် ပြန်ယူ၍ မရတော့ပါ（အချက်အလက်အားလုံး Sheet ၏ 「ဖျက်သိမ်းမှတ်တမ်း」 စာမျက်နှာတွင် ကျန်ရှိနေမည်）။ သေချာပါသလား။'),
    visitPurge: biText('確定刪除後，這筆拜訪會從資料表拿掉，不能在這裡還原（內容會留在試算表「刪除封存」分頁）。確定？',
      'အပြီးဖျက်ပြီးနောက် ဤသွားရောက်မှုသည် ဒေတာဇယားမှ ဖယ်ရှားသွားမည်ဖြစ်ပြီး ဤနေရာတွင် ပြန်ယူ၍ မရတော့ပါ（အချက်အလက်များ Sheet ၏ 「ဖျက်သိမ်းမှတ်တမ်း」 စာမျက်နှာတွင် ကျန်ရှိနေမည်）။ သေချာပါသလား။'),
    staffPurge: biText('確定刪除後，這個帳號會從資料表拿掉，不能在這裡還原（內容會留在試算表「刪除封存」分頁）。確定？',
      'အပြီးဖျက်ပြီးနောက် ဤအကောင့်သည် ဒေတာဇယားမှ ဖယ်ရှားသွားမည်ဖြစ်ပြီး ဤနေရာတွင် ပြန်ယူ၍ မရတော့ပါ（အချက်အလက်များ Sheet ၏ 「ဖျက်သိမ်းမှတ်တမ်း」 စာမျက်နှာတွင် ကျန်ရှိနေမည်）။ သေချာပါသလား။'),
    staffRename: biText('改名字後，這個人名下的客戶、拜訪會一起換成新名字，他的手機會登出、要重新登入。確定？',
      'နာမည် ပြင်ပြီးနောက် ၎င်းတာဝန်ယူထားသော ဖောက်သည်နှင့် သွားရောက်မှုများအားလုံး နာမည်အသစ်သို့ အတူတူ ပြောင်းသွားမည်ဖြစ်ပြီး ၎င်း၏ ဖုန်းမှ အကောင့်ထွက်သွားကာ ပြန်ဝင်ရမည်။ သေချာပါသလား။'),
  };
  /* 刪除的確認視窗寫清楚是誰（第29任，人性化 A6）：名單一長很容易按到隔壁那位，原本只寫「這位客戶」「這筆拜訪」，看不出按錯。
     第一行【名字（編號或帳號）】或【名字｜時間 拜訪】，第二行寫會一起不見的東西，再來才是原本那段。中文整段在前、空一行、緬文照同樣順序整段在後；標題和第二行都回 [中文, 緬文] */
  const admVisitTitle = (name, at) => [`${name || '客戶'}｜${String(at || '').slice(0, 16)} 拜訪`, `${name || wordMy('客戶')}｜${String(at || '').slice(0, 16)} သွားရောက်မှု`];
  const openTrialsOf = cid => ((state.data && state.data.trials) || []).filter(trial => trial.cid === cid && trial.status === '進行中');
  /** 改作物、改類型以前先問：打錯更正按「確定」照存；又種新的一季按「取消」，什麼都不存。lines：幾行 [中文, 緬文] */
  function askSeasonChange(cust, lines) {
    const all = lines.filter(Boolean).concat([isEndedFarmer(cust) ? NEXT_SEASON_ENDED : NEXT_SEASON_HOW]);
    return confirm(biText(...joinLines(all).map(half => half.trim())));
  }
  function askCropChange(cid, typed) {
    const cust = custOf(cid), tidy = text => String(text || '').replace(/\s+/g, ' ').trim(), before = tidy(cust.crop), after = tidy(typed);
    if ((cust.type || '農民') !== '農民' || !before || !after || before === after) return true;
    const follows = openTrialsOf(cid).some(trial => trial.crop === cust.crop);
    return askSeasonChange(cust, [
      [`作物要從「${before}」改成「${after}」。`, `သီးနှံကို 「${cropMyOr(before)}」 မှ 「${cropMyOr(after)}」 သို့ ပြောင်းမည်။`], // 作物名也換成緬文，不然緬文句子會夾中文
      ['\n只是更正打錯的作物，按「確定」。' + (follows ? '進行中的對照、推廣也會一起改（品項要另外存）。' : ''),
        '\nမှားရိုက်ထားသော သီးနှံကို ပြင်ရုံသာဆိုလျှင် 「OK」 ကို နှိပ်ပါ။' + (follows ? ' လုပ်ဆောင်ဆဲ နှိုင်းယှဉ်မှု၊ စံပြမှုများ၏ သီးနှံကိုလည်း စနစ်က တစ်ပါတည်း ပြောင်းပေးမည် (「ပစ္စည်း」 အကွက်ကိုတော့ ကိုယ်တိုင် သီးခြား သိမ်းရမည်)။' : '')],
    ]);
  }
  /** 改類型以前先問。可以改就回「一起處理的那幾件」編號（沒有是空的），按取消回 null */
  function askKindChange(cid, kind) {
    const cust = custOf(cid), open = openTrialsOf(cid).filter(trial => (trial.cat || '試作') + '農民' !== kind);
    if ((cust.type || '農民') !== '農民' || (!open.length && (!isEndedFarmer(cust) || admKindOf(cust) === kind))) return [];
    const what = open.map(trial => `${trial.cat === '推廣' ? '推廣' : '對照'}（${trial.item || trial.id}，${trial.start} 開始）`).join('、');
    const whatMy = open.map(trial => `${wordMy(trial.cat || '試作')} (${trial.item || trial.id}၊ ${trial.start} တွင် စတင်ခဲ့သည်)`).join('၊ ');
    const [then, thenMy] = !open.length ? ['手機「歷史成就」會照新的類型重算。', 'ဝန်ထမ်းဖုန်းရှိ 「အောင်မြင်မှု မှတ်တမ်း」 ကို စနစ်က အမျိုးအစားအသစ်အတိုင်း ပြန်တွက်ပေးမည်။']
      : kind === '一般農民' ? ['類型改成一般農民；上面列的對照、推廣不算進歷史成就，結案時照樣要填結果。',
        'ဤလယ်သမား၏ အမျိုးအစားကို စနစ်က ပုံမှန် လယ်သမားသို့ ပြောင်းပေးမည်၊ အပေါ်တွင် ပြထားသော နှိုင်းယှဉ်မှု သို့မဟုတ် စံပြမှုကို ဝန်ထမ်း၏ အောင်မြင်မှု မှတ်တမ်းတွင် ထည့်တွက်မည် မဟုတ်ပါ၊ သို့သော် စာရင်းပိတ်သည့်အခါ ၎င်း၏ ရလဒ်ကို ဝန်ထမ်းက ဖြည့်ရဦးမည်။']
      : [`上面列的對照、推廣會一起改成${kind === '推廣農民' ? '推廣' : '對照'}，以前的拜訪、照片都留著。`,
        `အပေါ်တွင် ပြထားသော နှိုင်းယှဉ်မှု သို့မဟုတ် စံပြမှုကိုလည်း စနစ်က တစ်ပါတည်း ${wordMy(kind === '推廣農民' ? '推廣' : '試作')} အမျိုးအစားသို့ ပြောင်းပေးမည်၊ ယခင် သွားရောက်မှုနှင့် ဓာတ်ပုံများ အားလုံး ဆက်ရှိနေမည်။`];
    const ok = askSeasonChange(cust, [
      open.length && [`他還有進行中的${what}。`, `ဤလယ်သမားတွင် လုပ်ဆောင်ဆဲ ${whatMy} ရှိသေးသည်။`],
      ['\n只是當初選錯類型，按「確定」：' + then, '\nအစက မှားရွေးထားသော အမျိုးအစားကို ပြင်ရုံသာဆိုလျှင် 「OK」 ကို နှိပ်ပါ - ' + thenMy],
    ]);
    return ok ? open.map(trial => trial.id) : null;
  }
  const admIdTitle = (name, id) => [`${name || '（沒有名字）'}（${id}）`, name ? '' : `（အမည် မရှိ）（${id}）`];
  const admFind = (rows, key, value) => (rows || []).find(row => row[key] === value) || {};
  function admTargetTitle(op, arg) {
    const a = admState(), list = a.list || {};
    if (op === 'visitDelete') return admVisitTitle(custOf(a.open).name, admFind(a.hist[a.open], 'id', arg.vid).time);
    if (op === 'visitPurge') { const visit = admFind(list.visits, 'vid', arg.vid); return admVisitTitle(visit.name, visit.at); }
    if (op === 'custDelete' || op === 'custReopen') return admIdTitle(custOf(arg.cid).name, arg.cid);
    if (op === 'custPurge') return admIdTitle(admFind(list.customers, 'cid', arg.cid).name, arg.cid);
    const people = op === 'staffPurge' ? list.staff : list.people;
    return admIdTitle(admFind(people, 'account', arg.account).name, arg.account);
  }
  /** 刪掉這筆會不會連那一季一起取消：種過兩季、這筆是現在這一季唯一的拜訪（後台 cancelSeason_ 同一條）。會就回第幾季，不會回 0 */
  function seasonGoneWith(vid) {
    // 頁面先開著、業務後來才開始下一季：客戶資料還是舊的，拜訪清單是剛讀的，第幾季取大的那個
    const a = admState(), all = a.hist[a.open] || [];
    const no = Math.max(custOf(a.open).season || 0, ...all.map(v => v.season || 0));
    const visits = all.filter(v => v.season === no);
    return no > 1 && visits.length === 1 && visits[0].id === vid ? no : 0;
  }
  /** 那一季會一起取消的說明，回 [中文, 緬文] */
  function seasonGoneText(season) {
    return [`這是他第 ${season} 季唯一的一筆拜訪：刪掉以後第 ${season} 季會一起取消，回到第 ${season - 1} 季已結案的樣子；第 ${season} 季開始的對照、推廣也會拿掉。刪掉後不能還原，真的要種第 ${season} 季，請業務重新按「開始下一季」。`,
      `ဤသည်မှာ ဤလယ်သမား၏ စိုက်ရာသီ ${season} တွင် တစ်ခုတည်းသော သွားရောက်မှု ဖြစ်သည်။ ဖျက်လျှင် စိုက်ရာသီ ${season} ကိုပါ ပယ်ဖျက်ပြီး စိုက်ရာသီ ${season - 1} စာရင်းပိတ်ထားသည့် အခြေအနေသို့ ပြန်သွားမည်၊ စိုက်ရာသီ ${season} တွင် စတင်ခဲ့သော နှိုင်းယှဉ်မှု၊ စံပြမှုများကိုလည်း ဖယ်ရှားမည်။ ဖျက်ပြီးလျှင် ပြန်ယူ၍ မရပါ၊ စိုက်ရာသီ ${season} တကယ် စိုက်မည်ဆိုလျှင် ဝန်ထမ်းအား 「နောက်စိုက်ရာသီ စတင်ရန်」 ကို ထပ်နှိပ်ခိုင်းပါ။`];
  }
  const joinLines = lines => [0, 1].map(half => lines.map(line => line[half]).filter(Boolean).join('\n')); // 幾行 [中文, 緬文] 合成一段 [中文, 緬文]
  const CALENDAR_KEPT = ['日曆上的行程不會一起刪，不要的請自己到 Google 日曆「農戶拜訪」刪。',
    'ပြက္ခဒိန်ထဲရှိ အစီအစဉ်ကို စနစ်က တစ်ပါတည်း ဖျက်ပေးမည် မဟုတ်ပါ၊ မလိုတော့လျှင် Google ပြက္ခဒိန် 「農戶拜訪」 (လယ်သမား သွားရောက်မှု) တွင် ကိုယ်တိုင် ဖျက်ပါ။'];
  const REOPEN_MEANS = [
    ['重新打開以後，他會回到業務手機的負責名單，結案時一起結束的對照、推廣也會改回「進行中」。',
      'စာရင်းပိတ်ထားသည်ကို ပြန်ဖွင့်ပြီးနောက် ဤလယ်သမားသည် ဝန်ထမ်းဖုန်းရှိ 「ကျွန်ုပ် တာဝန်ယူသော ဖောက်သည်」 တွင် ပြန်ပေါ်လာမည်၊ စာရင်းပိတ်စဉ်က တစ်ပါတည်း ပြီးဆုံးခဲ့သော နှိုင်းယှဉ်မှု၊ စံပြမှုများကိုလည်း စနစ်က 「လုပ်ဆောင်ဆဲ」 သို့ ပြန်ပြောင်းပေးမည်။'],
    ['按下去會直接翻到他那張結案：請寫原因、按「送出退回」，業務手機才會知道。',
      'နှိပ်လိုက်သည်နှင့် ဤလယ်သမား၏ စာရင်းပိတ်မှု ကတ်သို့ တိုက်ရိုက် ရောက်သွားမည် - ထိုနေရာတွင် ပယ်ချသည့် အကြောင်းရင်း ရေးပြီး 「ပယ်ချမှု ပေးပို့」 ကို နှိပ်ပါ၊ သို့မှသာ ဝန်ထမ်းက ဖုန်းတွင် သိနိုင်မည်။'],
    ['按錯了：在那一張按「確認結案」就好。', 'မှားနှိပ်မိလျှင် ထိုကတ်တွင် 「စာရင်းပိတ် အတည်ပြု」 ကို နှိပ်လိုက်ရုံဖြင့် ရပါသည်။'],
    ['結案時取消的任務不會回來。', 'စာရင်းပိတ်ချိန်တွင် စနစ်က ပယ်ဖျက်ခဲ့သော လုပ်ငန်းများ ပြန်မရတော့ပါ။'],
  ];
  /** 刪掉這筆拜訪以後「不會跟著不見」的東西、要去哪裡處理；一樣一行，沒有的不寫 */
  function visitLeftovers(vid) {
    const a = admState(), all = a.hist[a.open] || [], visit = admFind(all, 'id', vid);
    const onlyOne = all.length === 1 ? ['這是他唯一的一筆拜訪，刪掉以後他還在客戶名單裡；送錯才新增的，請再按「刪除這位客戶」。',
      'ဤသည်မှာ ဤဖောက်သည်၏ တစ်ခုတည်းသော သွားရောက်မှု ဖြစ်သည်၊ ဖျက်ပြီးနောက်လည်း သူသည် ဖောက်သည် စာရင်းတွင် ဆက်ရှိနေမည်။ ဝန်ထမ်းက မှားပို့မိ၍ အသစ်တိုးလာသော ဖောက်သည်ဖြစ်လျှင် 「ဤဖောက်သည် ဖျက်မည်」 ကိုပါ နှိပ်ပါ။'] : null;
    return joinLines([closingLeftText(visit, custOf(a.open)), onlyOne, trialLeftText(visit, all), CALENDAR_KEPT].filter(Boolean));
  }
  /** 這筆是結案：等確認的那張還在審核清單；確認過的，農民不會自己打開。盤商、種子商結案後照樣往來，確認過的不用講 */
  function closingLeftText(visit, customer) {
    if (!visit.closing || visit.closeRejected) return null;
    if (visit.closePending) return ['這筆結案還在等確認：刪掉以後，「待確認結案」那張還在，請到那裡按「退回」。',
      'ဤစာရင်းပိတ်မှုသည် မန်နေဂျာ အတည်ပြုချက် စောင့်နေဆဲ ဖြစ်သည် - ဤသွားရောက်မှုကို ဖျက်ပြီးနောက်လည်း 「အတည်ပြုစောင့်ဆဲ စာရင်းပိတ်မှု」 ထဲတွင် ၎င်း၏ ကတ် ကျန်နေဦးမည်၊ ထိုနေရာသို့ သွားပြီး 「ပယ်ချ」 ကို နှိပ်ပါ။'];
    const thisSeason = (visit.season || 0) === (customer.season || 0);
    return isEndedFarmer(customer) && thisSeason
      ? ['這筆是結案：刪掉以後他還是「已結案」，結案時結束的對照、推廣也不會自己打開。要讓他繼續種，刪完請按他卡片最上面的「重新打開」。',
        'ဤသွားရောက်မှုသည် စာရင်းပိတ်သည့် မှတ်တမ်း ဖြစ်သည် - ဖျက်ပြီးနောက်လည်း ဤလယ်သမားသည် 「စာရင်းပိတ်ပြီး」 အတိုင်း ဆက်ရှိနေမည်၊ စာရင်းပိတ်စဉ်က ပြီးဆုံးခဲ့သော နှိုင်းယှဉ်မှု၊ စံပြမှုများကိုလည်း စနစ်က အလိုအလျောက် ပြန်ဖွင့်ပေးမည် မဟုတ်ပါ။ ဤလယ်သမား ဆက်စိုက်မည်ဆိုလျှင် ဖျက်ပြီးနောက် သူ၏ ကတ် အပေါ်ဆုံးရှိ 「စာရင်းပိတ်ထားသည်ကို ပြန်ဖွင့်မည်」 ကို နှိပ်ပါ။'] : null;
  }
  /** 對照、推廣是從這筆拜訪開始的（掛這一件的拜訪裡，它最早）：主管頁沒有刪對照的地方，要到試算表改 */
  function trialLeftText(visit, all) {
    const trial = admFind(state.data.trials || [], 'id', visit.trialId || '-');
    if (/^(成功|失敗)$/.test(trial.status || '')) return trialEndedText(visit, all, trial);
    if (trial.status !== '進行中') return null;
    const earliest = all.filter(one => one.trialId === trial.id).map(one => one.time).sort()[0];
    if (!trial.id || visit.time !== earliest) return null;
    const [lead, leadMy] = all.length === 1 ? ['客戶要留著的話，', 'ဤဖောက်သည်ကို ဆက်ထားလိုလျှင် သတိပြုပါ - '] : ['', '']; // 只有這一筆：上一句已經說可以刪掉客戶，不要讓人以為兩件都要做
    return [`${lead}${trial.cat === '推廣' ? '推廣' : '對照'} ${trial.id} 是從這筆開始的，不會一起刪。不要這一件的話，請到試算表「試作」分頁，把它的「狀態」改成「結束」。`,
      `${leadMy}ဤသွားရောက်မှုမှ စတင်ခဲ့သော ${wordMy(trial.cat || '試作')} ${trial.id} ကို စနစ်က တစ်ပါတည်း ဖျက်ပေးမည် မဟုတ်ပါ။ ထိုတစ်ခုကို မလိုတော့လျှင် Sheet 「試作」 (နှိုင်းယှဉ်) စာမျက်နှာသို့ သွား၍ ၎င်း၏ 「狀態」 (အခြေအနေ) ကို 「ပြီးဆုံး」 သို့ ပြောင်းပါ။`];
  }
  /** 對照、推廣的結果是這筆填的（結束那天掛這一件的最後一筆）：刪掉以後結果還在 */
  function trialEndedText(visit, all, trial) {
    const last = all.filter(one => one.trialId === trial.id && one.time.slice(0, 10) === trial.end).map(one => one.time).sort().pop();
    if (visit.closing || visit.time !== last) return null;
    return [`${trial.cat === '推廣' ? '推廣' : '對照'} ${trial.id} 的結果「${trial.status}」是這筆填的，刪掉以後不會自己改回「進行中」。還要繼續做的話，請到試算表「試作」分頁，把它的「狀態」改成「進行中」、「結束日」清空。`,
      `${wordMy(trial.cat || '試作')} ${trial.id} ၏ ရလဒ် 「${wordMy(trial.status)}」 ကို ဤသွားရောက်မှုတွင် ဖြည့်ထားခြင်း ဖြစ်သည်၊ ဖျက်ပြီးနောက် 「လုပ်ဆောင်ဆဲ」 သို့ အလိုအလျောက် ပြန်ပြောင်းသွားမည် မဟုတ်ပါ။ ဆက်လုပ်လိုလျှင် Sheet 「試作」 (နှိုင်းယှဉ်) စာမျက်နှာသို့ သွား၍ ၎င်း၏ 「狀態」 (အခြေအနေ) ကို 「လုပ်ဆောင်ဆဲ」 သို့ ပြောင်းပြီး 「結束日」 (ပြီးဆုံးသည့်ရက်) အကွက်ထဲရှိ ရက်စွဲကို ဖျက်၍ အလွတ်ထားပါ။`];
  }
  /** 會一起不見的東西，回 [中文, 緬文]。後台刪客戶時把他還沒做的任務改成取消，還原客戶只還原客戶和拜訪（Code.gs adminCustDelete_、adminCustRestore_） */
  function admTargetMore(op, arg) {
    const a = admState();
    if (op === 'custDelete') {
      const visits = a.hist[arg.cid];
      const tasks = (state.data.tasks || []).filter(task => task.status === '待辦' && task.cid === arg.cid).length;
      const zh = (visits ? `他的 ${visits.length} 筆拜訪會一起看不到；` : '他的拜訪會一起看不到；')
        + `還沒完成的任務${tasks ? ' ' + tasks + ' 條' : ''}也會一起取消，之後還原客戶，任務不會回來。`;
      if (visits) return [zh, tasks ? `သူ၏ သွားရောက်မှု ${visits.length} ခုကိုလည်း တစ်ပါတည်း မမြင်ရတော့ပါ။ မပြီးသေးသော လုပ်ငန်း ${tasks} ခုကိုလည်း တစ်ပါတည်း ပယ်ဖျက်မည်၊ နောက်မှ ဖောက်သည်ကို ပြန်ယူလျှင်လည်း လုပ်ငန်းများ ပြန်မရတော့ပါ။` : `သူ၏ သွားရောက်မှု ${visits.length} ခုကိုလည်း တစ်ပါတည်း မမြင်ရတော့ပါ။ မပြီးသေးသော လုပ်ငန်းများကိုလည်း တစ်ပါတည်း ပယ်ဖျက်မည်၊ နောက်မှ ဖောက်သည်ကို ပြန်ယူလျှင်လည်း လုပ်ငန်းများ ပြန်မရတော့ပါ။`];
      return [zh, tasks ? `သူ၏ သွားရောက်မှုများကိုလည်း တစ်ပါတည်း မမြင်ရတော့ပါ။ မပြီးသေးသော လုပ်ငန်း ${tasks} ခုကိုလည်း တစ်ပါတည်း ပယ်ဖျက်မည်၊ နောက်မှ ဖောက်သည်ကို ပြန်ယူလျှင်လည်း လုပ်ငန်းများ ပြန်မရတော့ပါ။` : `သူ၏ သွားရောက်မှုများကိုလည်း တစ်ပါတည်း မမြင်ရတော့ပါ။ မပြီးသေးသော လုပ်ငန်းများကိုလည်း တစ်ပါတည်း ပယ်ဖျက်မည်၊ နောက်မှ ဖောက်သည်ကို ပြန်ယူလျှင်လည်း လုပ်ငန်းများ ပြန်မရတော့ပါ။`];
    }
    if (op === 'custPurge') {
      // 後台會把他的拜訪全部拿掉，連之前單獨刪除、還能還原的也一起。已刪除的客戶後台不給筆數 →
      //   刪客戶時看到的（goneVisits）＋名單裡單獨刪除的；寫「至少」，因為之後手機可能還有補傳
      const gone = (a.goneVisits || {})[arg.cid], alone = ((a.list || {}).visits || []).filter(visit => visit.cid === arg.cid).length;
      if (!gone) return joinLines([['他全部的拜訪會一起刪掉，不能還原（這裡看不到有幾筆，想先看內容請先按「還原」）。', `သူ၏ သွားရောက်မှု အားလုံးကို တစ်ပါတည်း ဖျက်ပစ်မည်၊ ပြန်ယူ၍ မရပါ (ဤနေရာတွင် ဘယ်နှခု ရှိမှန်း မမြင်ရပါ၊ အကြောင်းအရာ အရင်ကြည့်လိုလျှင် 「ပြန်ယူမည်」ကို အရင်နှိပ်ပါ)။`], CALENDAR_KEPT]);
      const before = alone ? `，其中 ${alone} 筆是之前單獨刪除的` : '';
      const zh = `他全部的拜訪會一起刪掉，不能還原（至少 ${gone.count + alone} 筆拜訪${before}）。`;
      return joinLines([[zh, alone ? `သူ၏ သွားရောက်မှု အားလုံးကို တစ်ပါတည်း ဖျက်ပစ်မည်၊ ပြန်ယူ၍ မရပါ (အနည်းဆုံး သွားရောက်မှု ${gone.count + alone} ခု၊ ထိုအထဲမှ ${alone} ခုသည် ယခင်က သီးသန့် ဖျက်ထားခြင်း ဖြစ်သည်)။` : `သူ၏ သွားရောက်မှု အားလုံးကို တစ်ပါတည်း ဖျက်ပစ်မည်၊ ပြန်ယူ၍ မရပါ (အနည်းဆုံး သွားရောက်မှု ${gone.count + alone} ခု)။`], CALENDAR_KEPT]);
    }
    const season = op === 'visitDelete' ? seasonGoneWith(arg.vid) : 0;
    if (season) return seasonGoneText(season);
    if (op === 'visitDelete') return visitLeftovers(arg.vid);
    if (op === 'custReopen') return joinLines(REOPEN_MEANS);
    if (op === 'visitPurge') return joinLines([['只刪這 1 筆拜訪，刪掉不能還原。', 'ဤသွားရောက်မှု 1 ခုကိုသာ ဖျက်မည်၊ ဖျက်ပြီးလျှင် ပြန်ယူ၍ မရပါ။'], CALENDAR_KEPT]);
    if (op === 'staffPurge') return ['只刪這 1 個帳號，刪掉不能還原。', 'ဤအကောင့် 1 ခုကိုသာ ဖျက်မည်၊ ဖျက်ပြီးလျှင် ပြန်ယူ၍ မရပါ။'];
    return ['', ''];
  }
  /** 刪客戶時記下的拜訪筆數：之後被還原過，或在別的裝置又刪了一次（刪除記號不一樣），就不算數 */
  function admCheckGone(a) {
    Object.keys(a.goneVisits || {}).forEach(cid => {
      const gone = a.goneVisits[cid], mark = admFind(a.list.customers, 'cid', cid).mark;
      if (!mark || (gone.mark && gone.mark !== mark)) delete a.goneVisits[cid];
      else gone.mark = mark;
    });
  }
  const ADM_SAY_WHO = /Delete|Purge|Reopen/; // 確認視窗第一行要寫是哪一位、哪一筆的動作
  /** 這個動作要不要先問、問什麼；不用問回空字串。heading：標題要寫的那一位，沒給就照現在打開的那一位 */
  function admAskText(op, arg, heading) {
    if (!ADM_ASK[op] || !ADM_SAY_WHO.test(op)) return ADM_ASK[op] || '';
    const seasonGone = op === 'visitDelete' ? arg.seasonOk || seasonGoneWith(arg.vid) : 0;
    const title = heading || admTargetTitle(op, arg), more = seasonGone ? seasonGoneText(seasonGone) : admTargetMore(op, arg);
    let ask = ADM_ASK[op].split('\n\n'); // biText 中間空一行，拆回中文、緬文兩半
    if (seasonGone) ask = ask.map(half => half.replace(/（[^（）]*）\s*$/, '')); // 這種刪掉不能還原，後面那句「可以還原」拿掉
    const part = half => [title[half] && `【${title[half]}】`, more[half], ask[half]].filter(Boolean).join('\n');
    return biText(part(0), part(1));
  }
  /** Google 回錯誤網頁跟斷線一樣：後台說不定已經做完了，當成沒收到回答，不可以說「沒有存成功」 */
  const admAnswer = answer => (answer && answer.code === 'BAD_RESPONSE' ? null : answer);
  /** 沒收到回答、或後台寫到一半出錯（SERVER）：說不定已經改了一部分，不可以再給「先不改」 */
  const admMaybeDone = answer => !answer || answer.code === 'SERVER';
  /** 按下去之後按鈕上的字 */
  function admBusyText(op) {
    if (/Delete|Purge/.test(op)) return '正在刪除，請稍候…';
    return /Restore/.test(op) ? '正在還原…' : '正在存檔，請稍候…';
  }
  /** 斷線：後台可能已經做完了，不能一口咬定「沒有存成功」。存檔、還原再做一次結果一樣；刪除先看還在不在。回 [中文, 緬文] */
  function admOfflineText(op) {
    if (/Delete|Purge/.test(op)) return ['⚠ 連不上伺服器，不確定有沒有刪掉。請按最上面的「重新整理」看還在不在，還在就再按一次', 'ဆာဗာနှင့် ချိတ်ဆက်၍ မရပါ၊ ဖျက်ပြီးပြီလား မသေချာပါ။ အပေါ်ဆုံးက 「ပြန်လည်ဖော်ပြ」ကို နှိပ်ပြီး ရှိနေသေးလား ကြည့်ပါ၊ ရှိနေသေးလျှင် ထပ်နှိပ်ပါ။'];
    if (op === 'custReopen') return ['⚠ 連不上伺服器，不確定有沒有重新打開。請按最上面的「重新整理」，看他那一格：還有「重新打開」就再按一次；沒有了就是已經打開，請再看「今天」的「待確認結案」，有他那一張的話，寫原因、按「送出退回」，業務手機才會知道', 'ဆာဗာနှင့် ချိတ်ဆက်၍ မရပါ၊ စာရင်းပိတ်ထားသည်ကို ပြန်ဖွင့်ပြီးပြီလား မသေချာပါ။ အပေါ်ဆုံးက 「ပြန်လည်ဖော်ပြ」 ကို နှိပ်ပြီး ဤလယ်သမား၏ ကတ်ကို ကြည့်ပါ - 「စာရင်းပိတ်ထားသည်ကို ပြန်ဖွင့်မည်」 ခလုတ် ရှိနေသေးလျှင် ထပ်နှိပ်ပါ။ ထိုခလုတ် မရှိတော့လျှင် ပြန်ဖွင့်ပြီးသား ဖြစ်သည်၊ ထို့နောက် 「ယနေ့」 စာမျက်နှာရှိ 「အတည်ပြုစောင့်ဆဲ စာရင်းပိတ်မှု」 ကို သွားကြည့်ပါ။ ထိုနေရာတွင် သူ၏ စာရင်းပိတ်မှု ကတ် ရှိလျှင် ပယ်ချသည့် အကြောင်းရင်း ရေးပြီး 「ပယ်ချမှု ပေးပို့」 ကို နှိပ်ပါ၊ သို့မှသာ ဝန်ထမ်းက ဖုန်းတွင် သိနိုင်မည်'];
    if (/Restore/.test(op)) return ['⚠ 連不上伺服器，不確定有沒有還原。請按最上面的「重新整理」看還在不在「已刪除」裡，還在就再按一次', 'ဆာဗာနှင့် ချိတ်ဆက်၍ မရပါ၊ ပြန်ယူပြီးပြီလား မသေချာပါ။ အပေါ်ဆုံးက 「ပြန်လည်ဖော်ပြ」ကို နှိပ်ပြီး 「ဖျက်ထားသည်များ」ထဲတွင် ရှိနေသေးလား ကြည့်ပါ၊ ရှိနေသေးလျှင် ထပ်နှိပ်ပါ။'];
    return SAVE_AGAIN_TEXT;
  }
  /** 做完之後上面那行提示：[中文, 緬文]（G58～G61） */
  function admDoneMsg(op) {
    if (op.indexOf('Purge') >= 0) return ['已確定刪除', 'အပြီးဖျက်ပြီးပြီ'];
    if (op.indexOf('Delete') >= 0) return ['已刪除（可以在最下面「已刪除」還原）', 'ဖျက်ပြီးပြီ（အောက်ဆုံးရှိ 「ဖျက်ထားသည်များ」 တွင် ပြန်ယူနိုင်သည်）'];
    if (op.indexOf('Restore') >= 0) return ['已還原', 'ပြန်ယူပြီးပြီ'];
    return ['已存好', 'သိမ်းပြီးပြီ'];
  }
  /** 重新打開做完以後的提示：接下來要去哪裡按什麼。away＝等的時候已經換到別的分頁、不會直接翻到他那張：要寫是哪一位 [中文, 緬文]、去哪裡退回 */
  function reopenedText(reply, away) {
    const [kind, kindMy] = reply.kind ? [`。他的類型也改回「${reply.kind}」，跟打開的那件一樣`, `။ ပြန်ဖွင့်လိုက်သော နှိုင်းယှဉ်မှု သို့မဟုတ် စံပြမှုနှင့် ကိုက်ညီစေရန် ဤလယ်သမား၏ အမျိုးအစားကိုလည်း စနစ်က 「${wordMy(reply.kind)}」 သို့ ပြန်ပြောင်းပေးထားသည်`] : ['', ''];
    if (reply.waiting && away) return [`${away[0]}已重新打開。請到「今天」的「待確認結案」，在他那一張寫原因、按「送出退回」，業務手機才會知道` + kind,
      `${away[1] || away[0]} ၏ စာရင်းပိတ်ထားသည်ကို ပြန်ဖွင့်ပြီးပြီ။ 「ယနေ့」 စာမျက်နှာရှိ 「အတည်ပြုစောင့်ဆဲ စာရင်းပိတ်မှု」 သို့ သွား၍ သူ၏ ကတ်တွင် ပယ်ချသည့် အကြောင်းရင်း ရေးပြီး 「ပယ်ချမှု ပေးပို့」 ကို နှိပ်ပါ၊ သို့မှသာ ဝန်ထမ်းက ဖုန်းတွင် သိနိုင်မည်` + kindMy];
    if (reply.waiting) return ['已重新打開。請寫原因、按「送出退回」，業務手機才會知道' + kind, 'စာရင်းပိတ်ထားသည်ကို ပြန်ဖွင့်ပြီးပြီ။ ပယ်ချသည့် အကြောင်းရင်း ရေးပြီး 「ပယ်ချမှု ပေးပို့」 ကို နှိပ်ပါ၊ သို့မှသာ ဝန်ထမ်းက ဖုန်းတွင် သိနိုင်မည်' + kindMy];
    return reply.already ? ['他現在就不是已結案，沒有動任何資料', 'ဤလယ်သမားသည် ယခု စာရင်းပိတ်ထားသည့် အခြေအနေတွင် မရှိပါ၊ စနစ်က မည်သည့် ဒေတာကိုမျှ မပြောင်းထားပါ']
      : ['已重新打開' + kind, 'စာရင်းပိတ်ထားသည်ကို ပြန်ဖွင့်ပြီးပြီ' + kindMy];
  }
  /** 重新打開以後直接翻到他那張結案、退回原因先打開：不退回的話，業務手機會一直停在「等主管確認」 */
  function openReopened(cid, closings, text) {
    if (closings) setData({ closings });
    const mine = (state.data.closings || []).filter(one => one.cid === cid), first = mine.find(one => one.reopened);
    if (!first) { showTip(text); return; }
    state.review = { kind: 'close', ids: mine.map(one => one.visitId), i: mine.indexOf(first), rej: first.visitId, keep: first.visitId };
    state.tab = 'review';
    state.closeMsgSeq = state.loadSeq + 1; // 緊接著的重讀不清掉這句
    tellClose(text); // 寫在按鈕上面那一行：底部提示條會蓋住「送出退回」
    showRejectAgain(); // 剛才在客戶卡片，畫面可能捲在很下面：把退回面板捲到眼前
  }
  async function runAdmin(btn) {
    const a = admState(), op = btn.dataset.admop;
    let arg = {}; try { arg = JSON.parse(btn.dataset.admarg || '{}'); } catch (e) { return; }
    if (op === 'staffHandover') return arg.go ? admRunHandover(btn) : admPlanHandover(btn);
    // 按下去的時候就記住是誰：等後台的幾秒裡可能已經點開下一位，第二次問的視窗不能寫成別人
    const heading = ADM_SAY_WHO.test(op) ? admTargetTitle(op, arg) : null;
    const ask = admAskText(op, arg, heading);
    if (ask && !confirm(ask)) return;
    if (op === 'visitDelete' && !arg.seasonOk) arg.seasonOk = seasonGoneWith(arg.vid) || undefined; // 剛才的確認視窗已經講過那一季會一起取消
    const input = btn.dataset.admval ? document.getElementById(btn.dataset.admval) : null;
    const value = input ? input.value : '';
    if (op === 'plantDate' && !askPlantDateMove(arg.cid, value)) return;
    if (op === 'custCrop' && arg.field === 'crop' && !askCropChange(arg.cid, value)) return;
    if (op === 'custType') {
      arg.trialsOk = askKindChange(arg.cid, value);
      if (!arg.trialsOk) { admPutBack(btn.dataset.admval); return; }
    }
    // 種植日期照舊走主管原本的 custFix（主管頁客戶履歷也是這個）
    const payload = op === 'plantDate' ? { action: 'custFix', cid: arg.cid, what: 'plantDate', value } : Object.assign({ action: 'admin', op, value }, arg);
    const box = op === 'custStaff' && arg.tasks ? a.ask : null;
    if (op === 'custStaff' && !arg.tasks) payload.tasks = 'ask'; // 還有主管派的任務：後台先問，不會直接改
    let r = null;
    admLock(box, 'admAskBox', true);
    try { r = admAnswer(await withBusy(btn, admBusyText(op), () => api(payload))); } catch (e) { /* 斷線：r 是 null */ }
    admLock(box, 'admAskBox', false);
    if (r && r.code === 'TASKS_ASK') { admAskTasks(a, arg.cid, r); return; }
    if (r && r.code === 'SEASON_LAST' && r.season !== arg.seasonOk) { // 頁面開很久、不知道他有下一季：照最新的再問一次
      if (!confirm(admAskText(op, Object.assign({}, arg, { seasonOk: r.season }), heading))) return;
      payload.seasonOk = arg.seasonOk = r.season;
      r = null;
      try { r = admAnswer(await withBusy(btn, admBusyText(op), () => api(payload))); } catch (e) { /* 斷線：r 是 null */ }
    }
    if (op === 'custReopen') a.reopening = admMaybeDone(r) ? arg.cid : ''; // 說不定已經打開了：重讀回來才知道（settleReopen）
    if (!r || !r.ok) {
      if (box && admMaybeDone(r)) box.unsure = arg.tasks; // 說不定已經改了，記下按的是哪一顆
      [a.msg, a.msgMy] = admFailText(op, r);
      render();
      showTip(a.msg, { my: a.msgMy, bad: true, again: btn });
      return;
    }
    if (op === 'custDelete' && a.hist[arg.cid]) (a.goneVisits = a.goneVisits || {})[arg.cid] = { count: a.hist[arg.cid].length }; // 之後「確定刪除」的確認視窗要寫筆數
    // 刪掉的那位、那筆，打到一半的字不留：刪客戶清整位，刪拜訪、刪帳號只清那一列（原本刪一筆拜訪，同一位客戶所有沒存的字都不見；抓BUG第25輪 主管2，第29任）
    if (/Delete|Purge/.test(op)) admDropEdits(/^cust/.test(op) ? btn.closest('details') : (btn.closest('.admrow') || btn.closest('details')));
    if (op === 'custStaff' && a.ask && a.ask.cid === arg.cid) admCloseAsk(a); // 問完了
    const done = admDoneMsg(op);
    a.msg = done[0];
    a.msgMy = done[1];
    if (r.tasksMoved) {
      a.msg += `；${r.tasksMoved} 條任務一起轉給${r.value}了（業務手機下次同步就會看到）`;
      a.msgMy += `၊ လုပ်ငန်း ${r.tasksMoved} ခုကိုလည်း ${r.value} ထံ တစ်ပါတည်း လွှဲပေးပြီးပြီ (ဝန်ထမ်းဖုန်း နောက်တစ်ကြိမ် စင့်ခ်လုပ်လျှင် မြင်ရမည်)`;
    }
    if (r.seasonCancelled) { // 刪的是那一季唯一的拜訪：後台把那一季一起取消了
      const no = r.seasonCancelled;
      a.msg = `已刪除，第 ${no} 季已取消，回到第 ${no - 1} 季已結案`;
      a.msgMy = `ဖျက်ပြီးပြီ၊ စိုက်ရာသီ ${no} ကို ပယ်ဖျက်ပြီး စိုက်ရာသီ ${no - 1} စာရင်းပိတ်ထားသည့် အခြေအနေသို့ ပြန်ထားပြီ`;
    }
    const stillHere = state.tab === 'admin' && a.open === arg.cid; // 等後台的時候沒有換到別頁、也沒有點開別位
    if (op === 'custReopen') [a.msg, a.msgMy] = reopenedText(r, stillHere ? null : admTargetTitle(op, arg));
    if (op === 'staffDelete' && r.customersLeft) {
      a.msg += `；他名下還有 ${r.customersLeft} 位客戶，請改負責業務`;
      a.msgMy += `၊ ၎င်းတာဝန်ယူထားသော ဖောက်သည် ${r.customersLeft} ဦး ကျန်သေးသည်၊ တာဝန်ခံ ဝန်ထမ်း ပြောင်းပေးပါ`;
    }
    const newKind = op === 'custType' ? value : op === 'custReopen' ? r.kind : '';
    if (newKind) admSetKindLocal(arg.cid, newKind);
    if (newKind && a.open === arg.cid) a.kind = newKind; // 換了類型：上面的下拉跟著換到新的那一類，這位照樣開著。等的時候已經點開別位就留在原地，不然正在打的字會不見
    // 拜訪改日期、刪拜訪、刪客戶：先在畫面的資料套用這次的改動再畫（不然重讀回來前畫的是舊清單：框跳回舊日期再按就改回去、
    //   刪掉的那筆／那位還在畫面上可以再按一次；抓BUG第26輪 主管1、9，第29任）
    const changedLocal = admApplyLocal(a, op, arg, r);
    admRefreshHist(a);
    // 其他動作：先讓上方提示寫「已存好」，但不整頁重畫：資料還是舊的，重畫會把框變回改之前的值，總經理再按一次就存回舊值
    //   （第24輪 主管6 的修法造成；第25輪 主管1）。剛存的那一欄打的字留著，等重讀成功才換成後台真正存的值
    if (changedLocal && state.tab === 'admin') render(); else admShowMsg(a);
    if (op === 'custReopen' && r.waiting && stillHere) openReopened(arg.cid, r.closings, a.msgMy ? a.msg + '／' + a.msgMy : a.msg);
    else showTip(a.msg, { my: a.msgMy, bad: false });
    // 名單重讀時舊的先留著，新的回來再換（第24輪 主管2）
    const relist = loadAdminList(true);
    const loadedBefore = state.loadedAt;
    await load(); // 主管頁全部資料重讀（清單、拜訪、試作跟著更新）
    await relist;
    if (state.loadedAt === loadedBefore || !btn.dataset.admval || !a.edits) return; // 重讀沒成功：打的字照留（畫面跟剛存的一樣）
    // 那格還是剛送出的值才清：等重讀時接著改的字不能被清回剛存的值（抓BUG第26輪 主管2，第29任）
    if (a.edits[btn.dataset.admval] !== value) return;
    delete a.edits[btn.dataset.admval];
    if (state.tab === 'admin') render(); // 換成後台真正存的值（會整理空白、電話只留數字；第23輪 主管1）
  }
  /* 拜訪清單重讀：打開那位的舊清單先留著顯示、背景重讀（成功才換、失敗照留），其他位清掉下次打開再讀。
     原本整個清空才重讀，重讀那次剛好失敗，畫面就只剩「讀取失敗」（抓BUG第25輪 主管6，第29任） */
  function admRefreshHist(a, onlyIfIdle) {
    const keep = a.open && a.hist[a.open];
    a.histWait = null;
    a.hist = {};
    if (!keep) return;
    a.hist[a.open] = keep;
    // 整份重讀時（onlyIfIdle）：存檔後剛發出的重讀還在路上就不再多讀一次（第26輪修主管1 時造成重複讀，第25輪 主管6 的測試抓到）
    if (onlyIfIdle && (a.histReq || {})[a.open]) return;
    a.histWait = loadAdminHistory(a.open, true);
  }
  /* 存類型成功：畫面資料裡這位的類型先跟著改。上面的類別下拉已經換到新的那一類，名單在背景重讀回來會重畫，
     那時主管頁資料還沒重讀完（或重讀失敗），這位客戶就不在新的那一類、變成「找到 0 位」（抓BUG第25輪 主管1④，第29任） */
  function admSetKindLocal(cid, kind) {
    const c = ((state.data && state.data.customers) || []).find(x => x.id === cid);
    if (!c) return;
    if (kind === '盤商' || kind === '種子商') c.type = kind; else c.kind = kind;
  }
  /** 存好後先套用到畫面的資料：拜訪改日期（後台回新時間）、刪拜訪、刪客戶。有改回 true */
  function admApplyLocal(a, op, arg, r) {
    const visits = a.open && a.hist[a.open];
    if (op === 'visitDate' && visits) {
      const v = visits.find(x => x.id === arg.vid);
      if (v && r.value) { v.time = String(r.value); return true; }
    }
    if (op === 'custReopen' && custOf(arg.cid).id) { custOf(arg.cid).status = r.status; return true; } // 牌子和按鈕馬上收掉，不會再按一次
    if (op === 'visitDelete' && visits) { a.hist[a.open] = visits.filter(x => x.id !== arg.vid); return true; }
    if (op === 'custDelete' && state.data && state.data.customers) {
      state.data.customers = state.data.customers.filter(c => c.id !== arg.cid);
      if (a.open === arg.cid) a.open = '';
      return true;
    }
    return false;
  }
  /** 只更新資料管理上方那行提示（不整頁重畫） */
  function admShowMsg(a) {
    const box = document.getElementById('admMsg');
    if (!box) return;
    box.textContent = a.msg || '';
    if (a.msgMy) { const my = document.createElement('span'); my.className = 'my'; my.textContent = a.msgMy; box.appendChild(my); }
  }
  /* 資料管理裡改過、還沒存的框，記在 a.edits（{ 框的 id: 值 }）。存檔、重讀都會整頁重畫，輸入框照試算表的資料重新產生 →
     存失敗時剛打的字不見、別欄改到一半沒存的也被蓋回舊的，沒有任何提示（抓BUG第22輪 主管3，第29任）。
     - render 重畫前把畫面上的框記進 a.edits（改回原值的拿掉），重畫後照 id 放回去；
     - 記在 a.edits 而不是只活一次重畫：拜訪清單還在讀取時日期框不在畫面上，等讀完再畫出來也放得回去（第23輪 主管2）；
     - 範圍是整個資料管理頁（含業務、主管改名字框），搜尋框、類別下拉不算；
     - 存成功的那一欄從 a.edits 拿掉，畫面顯示後台真正存進去的值（後台會整理空白、電話只留數字；第23輪 主管1） */
  /* 第24輪 主管1、2（第29任）：改成「打字當下」就記（input／change 事件），改回原值就拿掉。
     原本只在整頁重畫、而且人在資料管理頁時才記：換分頁回來、收起再打開客戶，放棄的字會又冒出來。
     收起客戶、搜尋、換類別、刪除時，那位客戶的框一起清掉（admDropEdits）。下拉只在有那個選項時才放回去（不然會變空白） */
  const ADM_NOT_EDITS = ['admQ', 'admKind'];
  function admNoteEdit(el) {
    if (!el || !el.id || ADM_NOT_EDITS.indexOf(el.id) >= 0 || !/^(INPUT|SELECT)$/.test(el.tagName)) return;
    if (!el.closest || !el.closest('.admin')) return;
    const a = admState();
    a.edits = a.edits || {};
    const edited = el.tagName === 'SELECT' ? !(el.options[el.selectedIndex] || {}).defaultSelected : el.value !== el.defaultValue;
    if (edited) a.edits[el.id] = el.value; else delete a.edits[el.id];
    if (a.ask && !a.ask.sending && el.id === 'admS_' + a.ask.cid) admCloseAsk(a); // 改選別人：小框裡寫的還是上一位，要重新問
    if (a.hand && !a.hand.sending && (el.id === 'admHf' || el.id === 'admHt')) admCloseHand(a);
  }
  /** 一塊畫面裡的框都不記了（收起客戶、刪除那一列） */
  function admDropEdits(scope) {
    const a = admState();
    if (!scope || !a.edits) return;
    scope.querySelectorAll('input[id], select[id]').forEach(el => { delete a.edits[el.id]; });
  }
  /** 現在打開的那位客戶收起來（搜尋、換類別、點別位） */
  function admDropOpen() {
    const a = admState();
    a.ask = null;
    if (a.open) admDropEdits(document.querySelector(`details.admcust[data-admcust="${CSS.escape(a.open)}"]`));
  }
  function admRestoreInputs(a) {
    Object.keys(a.edits || {}).forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      if (el.tagName === 'SELECT' && ![...el.options].some(opt => opt.value === a.edits[id])) return;
      el.value = a.edits[id];
    });
  }
  /** 讀取失敗的「重試」：名單整份重讀、拜訪重讀那位客戶 */
  function admRetry(btn) {
    const a = admState();
    if (btn.dataset.admretry === 'list') { a.list = null; a.listNote = ''; render(); return; }
    if (a.histFail) delete a.histFail[btn.dataset.cid];
    admDrawCustomers();
  }
  /** 只重畫客戶清單（搜尋、換類別、點開一位）。正在等後台的按鈕，新畫出來的那顆也要停用，不然又能再按一次（第29任，人性化 A5） */
  function admDrawCustomers() {
    $('admCustList').innerHTML = admCustomers();
    repaintBusy();
  }
  function bindAdmin() {
    const a = admState();
    const q = $('admQ');
    if (q) q.addEventListener('input', () => { a.q = q.value; admDropOpen(); a.open = ''; admDrawCustomers(); });
    const kind = $('admKind');
    if (kind) kind.addEventListener('change', () => { a.kind = kind.value; admDropOpen(); a.open = ''; admDrawCustomers(); });
    const panel = $('panel');
    if (panel.dataset.admBound) return;
    panel.dataset.admBound = '1';
    const noteEdit = e => { if (state.tab === 'admin') admNoteEdit(e.target); };
    panel.addEventListener('input', noteEdit);
    panel.addEventListener('change', noteEdit);
    panel.addEventListener('click', e => {
      if (state.tab !== 'admin') return;
      const a = admState(); // 點擊當下才取：登出再登入後狀態整個換新，掛監聽時記住的是舊的（抓BUG第25輪 主管3，第29任）
      const btn = e.target.closest && e.target.closest('[data-admop]');
      if (btn) { runAdmin(btn); return; }
      const no = e.target.closest && e.target.closest('[data-admno]');
      if (no) { if (no.dataset.admno === 'ask') admKeepStaff(a); else admCloseHand(a); return; }
      const retry = e.target.closest && e.target.closest('[data-admretry]');
      if (retry) { admRetry(retry); return; }
      const sum = e.target.closest && e.target.closest('details.admcust > summary');
      if (!sum) return;
      e.preventDefault();
      const id = sum.parentNode.dataset.admcust;
      admDropOpen(); // 收起（或換到別位）時，原本打開那位打到一半的字不留（打開時本來就照試算表的值）
      a.open = a.open === id ? '' : id;
      admDrawCustomers(); // 每次重畫後清單是新的元素，要當下再找
    });
  }
  const NOT_SAVED = '沒有存成功，請再試一次／မသိမ်းနိုင်ပါ၊ ထပ်စမ်းပါ';
  /** 正在存「已處理」的：試算表列號 → 要改成打勾還是沒打勾。清單中途重畫，這幾筆照樣停在他按的樣子 */
  const savingErrors = new Map();
  /** 手上這份清單不能用了：丟掉，下一次畫面就重讀。正在路上的那一份也不要（turn 對不上） */
  function dropErrorList() {
    Object.assign(state, { errs: null, errsLoading: false, errMsg: '', errTurn: (state.errTurn || 0) + 1 });
  }
  /**
   * 手上這份清單舊了：打開以後又發生新的、別的主管勾掉或取消了哪一筆（幾天前的都算）、自己勾的那筆其實存到了只是回答沒收到。
   * 後台把全部還沒處理的錯誤算成一個檢查碼（errSum，像對帳的總和）。清單記著讀到當時的那一個，自己勾好一筆就跟著加減（ownTick）；
   * 兩邊不一樣就是舊了。舊後台不帶檢查碼：照原本的，不自己換清單
   */
  function errorListBehind() {
    return state.errs.errSum !== undefined && state.errs.errSum !== (Number(state.data.errSum) || 0);
  }
  /** 自己勾好（或取消）一筆：清單上那一筆改成新的樣子，手上的檢查碼減掉（或加回）它的記號，才不會把自己剛做的事當成別人改的 */
  function ownTick(item, done) {
    if (item.done === done) return; // 清單是存好以後才讀的，已經是新的樣子
    item.done = done;
    if (state.errs.errSum !== undefined) state.errs.errSum = (state.errs.errSum + (done ? -item.mark : item.mark)) >>> 0;
  }
  function renderErrors() {
    const e = state.errs, openErrors = state.errOpen || {};
    if (!e) { if (!state.errsLoading) loadErrors(); return '<p class="sub">讀取中…<span class="my">ဖတ်နေသည်</span></p>'; }
    if (!e.ok) return `<p class="empty">${esc(e.message || '讀取失敗／ဖတ်ရှုမှု မအောင်မြင်')}</p><button class="btn" type="button" id="errReload">重新讀取<span class="my">ပြန်လည်ရယူ</span></button>`;
    const f = state.ef || (state.ef = { open: true, env: '' });
    const list = e.errors.filter(x => (!f.open || !x.done) && (!f.env || x.env === f.env));
    const head = `<section><h3><span class="pill p-red">錯誤紀錄<span class="my">အမှား မှတ်တမ်း</span></span> <span class="sub">最新 ${e.errors.length} 筆；處理好就勾「已處理」<span class="my">နောက်ဆုံး ${e.errors.length}`
      + ` ခု၊ ဖြေရှင်းပြီးလျှင် 「ဖြေရှင်းပြီး」 ခြစ်ပါ</span></span></h3>
      <p class="sub"><label><input type="checkbox" id="errOpen"${f.open ? ' checked' : ''}> 只看還沒處理的<span class="my">မဖြေရှင်းရသေးသည်သာ ကြည့်</span></label>
      ${e.hasEnv ? `　<label>環境／ပတ်ဝန်းကျင် <select id="errEnv"><option value="">全部／အားလုံး</option><option value="正式"${f.env === '正式' ? ' selected' : ''}>正式／တရားဝင်</option><option value="測試"${f.env === '測試' ? ' selected' : ''}`
        + `>測試／စမ်းသပ်</option></select></label>` : '　<span class="sub">（試算表還沒有「環境」欄，按一次「第一次安裝／升級」就會補上）<span class="my">（Sheet တွင် 「ပတ်ဝန်းကျင်」 ကော်လံ မရှိသေးပါ၊ 「ပထမအကြိမ် တပ်ဆင်／အပ်ဒိတ်」 တစ်ကြိမ် နှိပ်လျှင် ဖြည့်ပေးမည်）</span></span>'}`
        + `
      　<button class="btn" type="button" id="errReload">重新讀取<span class="my">ပြန်လည်ရယူ</span></button></p>
      <p class="${msgClass(state.errMsg)}" aria-live="polite">${esc(state.errMsg || '')}</p>`;
    const ticked = x => (savingErrors.has(x.row) ? savingErrors.get(x.row) : x.done);
    const openId = x => x.row + '|' + x.key; // 內容完全一樣的兩筆 key 也一樣：只用 key 認，點開一筆會兩筆一起打開
    const rows = list.map(x => `<li><label class="errchk"><input type="checkbox" data-errdone="${x.row}" data-key="${esc(x.key)}"${ticked(x) ? ' checked' : ''}${e.hasDone && !savingErrors.has(x.row) ? '' : ' disabled'}`
      + `> 已處理<span class="my">ဖြေရှင်းပြီး</span></label>
      <b>${x.job ? wordHtml(x.job) : esc('（沒寫工作）／（လုပ်ငန်း မရေးထားပါ）')}</b>｜${esc(String(x.time).slice(0, 16))}${x.env ? ' <span class="pill' + (x.env === '測試' ? '' : ' p-yel') + '">' + wordHtml(x.env) + '</span>' : ''}`
        + `${x.target ? '｜<span class="sub">' + esc(x.target) + '</span>' : ''}
      <details class="errdet" data-errkey="${esc(openId(x))}"${openErrors[openId(x)] ? ' open' : ''}><summary>${esc(x.msg.slice(0, 60))}${x.msg.length > 60 ? '…' : ''}</summary><span class="sub pre">${esc(x.msg)}</span></details></li>`).join('');
    return head + `<ul class="list">${rows || '<li class="empty">沒有符合的錯誤紀錄<span class="my">ကိုက်ညီသော အမှား မှတ်တမ်း မရှိပါ</span></li>'}</ul></section>`;
  }
  async function loadErrors() {
    state.errsLoading = true;
    const turn = state.errTurn || 0;
    let r;
    try { r = await api({ action: 'errors', limit: 100 }); } catch (e) { r = { ok: false, message: '連不上伺服器，請按重新讀取／ဆာဗာနှင့် ချိတ်မရပါ၊ 「ပြန်လည်ရယူ」 ကို နှိပ်ပါ' }; }
    if ((state.errTurn || 0) !== turn) return; // 已經改成重讀、或登出換人了
    state.errsLoading = false;
    // 登入過期：原本什麼都不做，畫面一直停在「讀取中…」→ 跟工作進度一樣回登入頁、說明原因（第29任，人性化 A9）
    if (r && (r.code === 'BAD_LOGIN' || r.code === 'NOT_BOSS')) { logout(); showLogin(r.message || '登入過期了，請重新登入／ဝင်ရောက်မှု သက်တမ်းကုန်ပြီ၊ ပြန်ဝင်ပါ'); return; }
    if (r && r.ok && r.at < state.errCountAt) { loadErrors(); return; } // 讀的時候剛好存好一筆「已處理」：這份是存以前的，再讀一次
    takeErrorCount(r);
    state.errs = r && r.ok ? r : { ok: false, message: (r && r.message) || '讀取失敗／ဖတ်ရှုမှု မအောင်မြင်' };
    if (state.tab === 'errors') render();
  }
  function bindErrors() {
    const rl = $('errReload'); if (rl) rl.addEventListener('click', () => { dropErrorList(); render(); });
    $('panel').querySelectorAll('[data-errkey]').forEach(box => box.addEventListener('toggle', () => { state.errOpen = Object.assign({}, state.errOpen, { [box.dataset.errkey]: box.open }); })); // 打開看的那筆，重畫以後照樣打開
    const op = $('errOpen'); if (op) op.addEventListener('change', () => { state.ef.open = op.checked; render(); });
    const ev = $('errEnv'); if (ev) ev.addEventListener('change', () => { state.ef.env = ev.value; render(); });
    $('panel').querySelectorAll('[data-errdone]').forEach(cb => cb.addEventListener('change', async () => {
      const row = Number(cb.dataset.errdone), done = cb.checked;
      cb.disabled = true;
      savingErrors.set(row, done);
      let r;
      try { r = await api({ action: 'errorDone', row, key: cb.dataset.key, done }); } catch (e) { r = { ok: false, message: '連不上伺服器，不確定有沒有存到。請再勾一次，重複勾沒有關係／ဆာဗာနှင့် ချိတ်ဆက်၍ မရပါ၊ သိမ်းပြီးပြီလား မသေချာပါ။ နောက်တစ်ကြိမ် အမှန်ခြစ် ထပ်ခြစ်ပါ၊ ထပ်ခြစ်မိလည်း ကိစ္စမရှိပါ။' }; }
      savingErrors.delete(row);
      takeErrorCount(r);
      const it = state.errs && state.errs.errors && state.errs.errors.find(x => x.row === row && x.key === cb.dataset.key);
      if (r && r.ok) { if (it) ownTick(it, done); state.errMsg = done ? '已標「已處理」／「ဖြေရှင်းပြီး」 ဟု မှတ်ပြီး' : '已取消「已處理」／「ဖြေရှင်းပြီး」 ပယ်ဖျက်ပြီး'; }
      else if (r && r.code === 'CHANGED') { state.errs = null; state.errMsg = '⚠ ' + NOT_SAVED; } // 清單馬上自己重讀，不必叫他按「重新整理」，看著新清單再勾一次就好
      else { state.errMsg = '⚠ ' + ((r && r.message) || NOT_SAVED); }
      const said = state.errMsg, env = (state.ef || {}).env;
      // 眼前（照選的環境）都勾完、存好了，清單舊了、或紅點算到的還有放不下的（more），就再拿一次
      if (state.errs && state.errs.ok && !savingErrors.size && (errorListBehind() || state.errs.more) && !state.errs.errors.some(x => !x.done && (!env || x.env === env))) { dropErrorList(); state.errMsg = said; }
      if (state.tab === 'errors' || state.tab === 'moremenu') render(); // 人已經去別頁：不要重畫，他可能正在打字
      showTip(said);
    }));
  }

  /* ───── 帳號：主管開業務帳號、重設業務密碼；總經理另外能開／重設主管帳號（2026-11-12） ───── */
  function renderAccounts() {
    const gm = isGM();
    const list = state.data.salesAccounts || [];
    const f = state.af || (state.af = { account: '', name: '', region: '', password: '', role: '業務' });
    // 業務、主管都只能用上面的人給的密碼（董事長 2026-11-12）：密碼是自己打的，這裡不再顯示密碼
    const pw = state.newPw; // { account, reset, disabled }
    const box = pw ? `<div class="pwbox" role="status"><b>${pw.reset ? '已重設密碼<span class="my">စကားဝှက် ပြန်သတ်မှတ်ပြီး</span>' : '已開通帳號<span class="my">အကောင့် ဖွင့်ပြီး</span>'}`
      + `</b>${pw.disabled ? '<br><span class="err">⚠ 這個帳號目前是停用的，要在下面清單按「啟用」，本人才登入得了。<span class="my">ဤအကောင့်သည် လက်ရှိ ပိတ်ထားသည်၊ အောက်ပါ စာရင်းတွင် 「ဖွင့်」 နှိပ်ပြီးမှ သူ ဝင်နိုင်မည်။</span></span>' : ''}`
      + `
        <div>帳號／အကောင့်：<code>${esc(pw.account)}</code></div>
        <p class="sub">密碼就是你剛剛打的那一組，請當面或私訊告訴本人。本人只能用這組密碼，不能自己改；要換密碼請在下面按「重設密碼」。<span class="my">စကားဝှက်မှာ သင် ယခုရိုက်ထည့်လိုက်သော စကားဝှက် ဖြစ်သည်၊ လူကိုယ်တိုင် သို့မဟုတ် မက်ဆေ့ချ်ဖြင့် ပြောပြပါ။ သူ ဤစကားဝှက်သာ သုံးနိုင်ပြီး ကိုယ်တိုင် မပြောင်းနိုင်ပါ၊ ပြောင်းလိုလျှင် အောက်တွင် 「စကားဝှက် ပြန်သတ်မှတ်」 နှိပ်ပါ။</span></p>
        <button class="btn" type="button" id="pwDone">知道了</button></div>` : '';
    const roleSel = gm ? `<select id="aRole" aria-label="角色／ရာထူး"><option value="業務"${f.role !== '主管' ? ' selected' : ''}>業務（用手機）／ဝန်ထမ်း（ဖုန်းဖြင့် သုံး）</option><option value="主管"${f.role === '主管' ? ' selected' : ''}`
      + `>主管（用主管網頁）／မန်နေဂျာ（မန်နေဂျာ ဝဘ် သုံး）</option></select>` : '';
    const form = `<h3>${gm ? '開通新帳號' : '開通新的業務帳號'}</h3><form class="taskform" id="acctForm" autocomplete="off">
        ${roleSel}
        <input id="aAcct" maxlength="30" placeholder="帳號（英文小寫或數字，例如 tom）／အကောင့် (အင်္ဂလိပ် a-z၊ 0-9၊ ဥပမာ tom)" value="${esc(f.account)}" autocapitalize="none" spellcheck="false" aria-label="帳號／အကောင့်">
        <input id="aName" maxlength="40" placeholder="姓名（顯示在拜訪紀錄上）／အမည် (သွားရောက်မှု မှတ်တမ်းတွင် ပြမည်)" value="${esc(f.name)}" aria-label="姓名／အမည်">
        <input id="aRegion" maxlength="40" placeholder="負責地區（可以留空）／တာဝန်ခံ ဒေသ (မဖြည့်လည်း ရသည်)" value="${esc(f.region)}" aria-label="負責地區／တာဝန်ခံ ဒေသ">
        <input id="aPw" maxlength="64" placeholder="密碼（6 個字以上，由你給他）／စကားဝှက် (6 လုံးအထက်၊ သင်က ပေးရန်)" value="${esc(f.password)}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="密碼／စကားဝှက်">
        <button class="btn" type="submit" id="aAdd">${gm ? '開通帳號' : '開通業務帳號'}</button>
        <span class="${msgClass(state.acctMsg)}" id="aMsg" aria-live="polite">${esc(state.acctMsg || '')}</span></form>
        <p class="sub">${gm ? '總經理帳號請在試算表「農業CRM → 開帳號／重設密碼」開。<span class="my">အထွေထွေမန်နေဂျာ အကောင့်ကို Sheet 「စိုက်ပျိုးရေးCRM → အကောင့် ဖွင့်／စကားဝှက် ပြန်သတ်မှတ်」 တွင် ဖွင့်ပါ။</span>' : '主管帳號由總經理開。<span class="my">မန်နေဂျာ အကောင့်ကို အထွေထွေမန်နေဂျာက ဖွင့်ပေးရမည်။</span>'}</p>`;
    const rows = list.map(a => `<li><b>${esc(a.name)}</b>${a.role === '主管' ? ' <span class="pill p-yel">主管</span>' : ''}<span class="sub">${esc(a.account)}${a.region ? '｜' + esc(a.region) : ''}</span>
        ${a.active ? '' : '<span class="pill">停用</span>'}
        <span class="sub">${a.lastLogin ? '最後登入／နောက်ဆုံး ဝင်ချိန် ' + esc(String(a.lastLogin).slice(5, 16)) : '還沒登入過<span class="my">မဝင်ဖူးသေးပါ</span>'}</span>
        <span class="sub" data-ver>${a.lastVer ? '手機版本／ဖုန်း ဗားရှင်း ' + esc(a.lastVer) + (a.lastVerAt ? '（' + esc(String(a.lastVerAt).slice(5, 16)) + '）' : '') : '還沒回報版本<span class="my">ဗားရှင်း မပို့ရသေးပါ</span>'}`
          + `</span>
        <button class="btn" type="button" data-acctreset="${esc(a.account)}" data-name="${esc(a.name)}">重設密碼</button>
        ${a.role === '主管' ? '' : `<button class="btn" type="button" data-unlockreset="${esc(a.account)}" data-name="${esc(a.name)}">重設解鎖方式<span class="my">သော့ဖွင့်နည်း ပြန်သတ်မှတ်</span></button>` /* 主管頁沒有解鎖，按了只會把他登出（第30任，抓BUG第30輪） */}<!-- 第24任 必改第四批⑤ -->
        <button class="btn" type="button" data-acctactive="${a.active ? 'off' : 'on'}" data-acct="${esc(a.account)}" data-name="${esc(a.name)}">${a.active ? '停用' : '啟用'}`
          + `</button>${a.role === '主管' ? '' : colorPickHtml(a)}</li>`).join(''); // 主管BUG(2號)#12
    const listTitle = gm ? '業務、主管帳號' : '業務帳號'; // 後面多了「（幾個）」，biDom 認不得，緬文自己接
    return box + form + `<h3>${listTitle}（${list.length}）<span class="my">${BI[listTitle]}（${list.length}）</span></h3><ul class="acctlist">${rows || '<li class="empty">還沒有帳號<span class="my">အကောင့် မရှိသေးပါ</span></li>'}</ul>`;
  }
  /** 第27任：帳號頁每位業務一排色票（點了就存）；「自動」＝拿掉自己選的，由系統配色 */
  function colorPickHtml(a) {
    const acct = String(a.account || '').toLowerCase(), set = (state.data.staffColors || {})[acct] || '', cur = staffColorMap()['@' + acct] || ''; // 抓BUG第7輪 主管組3：用帳號查
    const pal = state.data.colorChoices && state.data.colorChoices.length ? state.data.colorChoices : STAFF_COLORS_DEF;
    const taken = c => Object.keys(state.data.staffColors || {}).some(k => k !== acct && state.data.staffColors[k] === c);
    // 緬文照董事長譯稿 E8（顏色：、自動、顏色 N、（別人選了）、某某的顏色）
    const takenText = c => (taken(c) ? '（別人選了）（အခြားသူ ရွေးထားပြီး）' : '');
    return `<div class="cpick" role="group" aria-label="${esc(a.name)} 的顏色 ${esc(a.name)} ၏ အရောင်"><span class="sub">顏色：<span class="my">အရောင်：</span></span>`
      + `${pal.map((c, i) => `<button type="button" class="sw${c === cur ? ' on' : ''}`
      + `" style="--sc:${c}" data-scolor="${esc(acct)}" data-c="${c}" aria-pressed="${c === cur}" aria-label="顏色 ${i + 1} အရောင် ${i + 1}${takenText(c)}" title="${takenText(c)}"></button>`).join('')}`
      + `<button type="button" class="btn sauto" data-scolor="${esc(acct)}" data-c="" aria-pressed="${!set}">自動<span class="my">အလိုအလျောက်</span></button> <span class="sub" data-scmsg="${esc(acct)}"></span></div>`;
  }
  async function saveStaffColor(btn) {
    const acct = btn.dataset.scolor, c = btn.dataset.c || '', box = btn.closest('.cpick'), msg = box && box.querySelector('[data-scmsg]');
    box.querySelectorAll('button').forEach(b => { b.disabled = true; }); if (msg) msg.textContent = fixMsg('存檔中…');
    let r; try { r = await api({ action: 'staffColor', account: acct, color: c }); } catch (e) { r = null; }
    box.querySelectorAll('button').forEach(b => { b.disabled = false; });
    if (showSaveFailed(r, msg)) return;
    // 抓BUG第7輪 主管組2：連續替兩位選色、回應先後顛倒時，原本整包換掉 → 晚到的舊整包把第二位蓋掉。只改自己這位
    const sc = Object.assign({}, state.data.staffColors || {}); if (c) sc[acct] = c; else delete sc[acct];
    setData({ staffColors: sc });
    render();
  }
  function bindAccounts() {
    const done = $('pwDone');
    if (done) done.addEventListener('click', () => { state.newPw = null; render(); });
    document.querySelectorAll('[data-scolor]').forEach(b => b.addEventListener('click', () => saveStaffColor(b))); // 第27任：業務顏色
    const form = $('acctForm');
    const keep = () => { state.af = { account: $('aAcct').value, name: $('aName').value, region: $('aRegion').value, password: $('aPw').value, role: $('aRole') ? $('aRole').value : '業務' }; };
    ['aAcct', 'aName', 'aRegion', 'aPw', 'aRole'].forEach(id => { if ($(id)) $(id).addEventListener('input', keep); });
    const after = (r, pressed) => {
      if (r.ok) {
        state.newPw = { account: r.account, reset: r.reset, disabled: !!r.disabled };
        setData({ salesAccounts: r.accounts });
        state.acctMsg = '';
        load(); // 重新讀一次：任務的派給誰選單也會出現新帳號
      } else state.acctMsg = '⚠ ' + (r.message || '沒有完成／မပြီးပါ');
      render();
      showTip(state.acctMsg, { again: pressed });
      if (r.ok) showPwBox();
    };
    const warnAcct = (why, field) => warnForm($('aMsg'), why, field);
    form.addEventListener('submit', async ev => {
      ev.preventDefault(); keep();
      const a = state.af.account.trim().toLowerCase();
      if (!/^[a-z0-9._-]{2,30}$/.test(a)) { warnAcct('帳號只能用英文小寫、數字、點、底線、減號，2～30 字／အကောင့်တွင် အင်္ဂလိပ် အသေး၊ ဂဏန်း၊ အစက်၊ _၊ - သာ သုံးနိုင်သည်၊ ၂～၃၀ လုံး', $('aAcct')); return; }
      if (!state.af.name.trim()) { warnAcct('請填姓名／အမည် ဖြည့်ပါ', $('aName')); return; }
      if (state.af.password.trim().length < 6) { warnAcct('請幫他設定密碼（6 個字以上）／စကားဝှက် ၆ လုံးအထက် သတ်မှတ်ပါ', $('aPw')); return; }
      $('aMsg').className = 'sub';
      $('aMsg').textContent = '開通中…／ဖွင့်နေသည်…';
      let r;
      const payload = { action: 'accountAdd', account: a, name: state.af.name.trim(), region: state.af.region.trim(), password: state.af.password, role: state.af.role };
      try { r = await withBusy($('aAdd'), '正在開通…', () => api(payload)); } catch (e) {
        r = { ok: false, message: '連不上伺服器，不確定有沒有開成。請按「重新整理」看下面清單有沒有這個帳號，沒有就再按一次／ဆာဗာနှင့် ချိတ်ဆက်၍ မရပါ၊ အကောင့် ဖွင့်ပြီးပြီလား မသေချာပါ။ 「ပြန်လည်ဖော်ပြ」ကို နှိပ်ပြီး အောက်က စာရင်းထဲတွင် ဤအကောင့် ရှိမရှိ ကြည့်ပါ၊ မရှိလျှင် ထပ်နှိပ်ပါ။' };
      }
      // 等回應時已經在打下一位的，不清掉（第30任，抓BUG第30輪）
      if (r.ok && state.af.account.trim().toLowerCase() === a) state.af = { account: '', name: '', region: '', password: '', role: '業務' }; // 開好就把密碼從畫面清掉
      after(r, $('aAdd'));
    });
    $('panel').querySelectorAll('[data-acctreset]').forEach(b => b.addEventListener('click', async () => {
      const np0 = prompt(biText('幫「' + b.dataset.name + '」設定新密碼（6 個字以上）。\n他已登入的手機或電腦會全部登出，要用這組新密碼重新登入。', '「' + b.dataset.name + '」အတွက် စကားဝှက်အသစ် သတ်မှတ်ပါ (6 လုံးအထက်)။\nသူ ဝင်ထားသော ဖုန်း သို့မဟုတ် ကွန်ပျူတာ အားလုံးမှ အကောင့် ထွက်သွားမည်၊ ဤစကားဝှက်အသစ်ဖြင့် ပြန်ဝင်ရမည်။'));
      const np = np0 == null ? null : np0.trim(); // 0.4.94：去前後空白（後台也會整理）
      if (np === null) return;
      if (np.length < 6) { state.acctMsg = '⚠ 新密碼要 6 個字以上／စကားဝှက်အသစ် ၆ လုံးအထက် ရှိရမည်'; render(); showTip(state.acctMsg); return; }
      let r;
      try { r = await withBusy(b, '正在重設密碼…', () => api({ action: 'accountReset', account: b.dataset.acctreset, password: np })); } catch (e) {
        r = { ok: false, message: '連不上伺服器，不確定新密碼有沒有生效。請再按一次「重設密碼」，打同一組新密碼／ဆာဗာနှင့် ချိတ်ဆက်၍ မရပါ၊ စကားဝှက်အသစ် အတည်ဖြစ်ပြီလား မသေချာပါ။ 「စကားဝှက် ပြန်သတ်မှတ်」ကို ထပ်နှိပ်ပြီး ထိုစကားဝှက်အသစ် အတိုင်း ထပ်ရိုက်ပါ။' };
      }
      after(r, b);
    }));
    // 主管BUG(2號)#12：停用／啟用（離職的業務要能關掉；停用後他的手機全部登出，資料都留著）
    // 第24任 必改第四批⑤：手機遺失時重設解鎖方式（停用這個人所有手機的登入，要用密碼重新登入；密碼不變、沒上傳的資料留在手機）
    $('panel').querySelectorAll('[data-unlockreset]').forEach(b => b.addEventListener('click', async () => {
      if (!confirm('要重設「' + b.dataset.name + '」的解鎖方式嗎？\n他所有的手機都要用密碼重新登入，再重新設定人臉／指紋或九宮格。密碼不變；手機裡還沒上傳的資料不會不見。' + '\n\n' + 'ပြန်သတ်မှတ်မည်လား 「' + b.dataset.name
        + '」 ၏ သော့ဖွင့်နည်းကို ပြန်သတ်မှတ်မလား။ သူ၏ ဖုန်းအားလုံး စကားဝှက်ဖြင့် ပြန်ဝင်ပြီး မျက်နှာ／လက်ဗွေ သို့မဟုတ် ပုံစံကွက် ပြန်သတ်မှတ်ရမည်။ စကားဝှက် မပြောင်းပါ၊ မတင်ရသေးသော ဒေတာ မပျောက်ပါ။')) return;
      let r;
      try { r = await withBusy(b, '正在重設…', () => api({ action: 'unlockReset', account: b.dataset.unlockreset })); } catch (e) {
        r = { ok: false, message: '連不上伺服器，不確定有沒有重設到。請再按一次，重複按沒有關係／ဆာဗာနှင့် ချိတ်ဆက်၍ မရပါ၊ ပြန်သတ်မှတ်ပြီးပြီလား မသေချာပါ။ နောက်တစ်ကြိမ် ထပ်နှိပ်ပါ၊ ထပ်နှိပ်မိလည်း ကိစ္စမရှိပါ။' };
      }
      if (r.ok) {
        setData({ salesAccounts: r.accounts });
        state.acctMsg = '已重設解鎖方式：' + r.account + '（' + r.devices + ' 支手機要重新登入）／သော့ဖွင့်နည်း ပြန်သတ်မှတ်ပြီး：' + r.account + '（ဖုန်း ' + r.devices + ' လုံး ပြန်ဝင်ရမည်）';
      }
      else state.acctMsg = '⚠ ' + (r.message || '沒有完成／မပြီးပါ');
      render();
      showTip(state.acctMsg, { again: b });
    }));
    $('panel').querySelectorAll('[data-acctactive]').forEach(b => b.addEventListener('click', async () => {
      const on = b.dataset.acctactive === 'on';
      if (!confirm(on ? biText('要重新啟用「' + b.dataset.name + '」嗎？', '「' + b.dataset.name + '」ကို ပြန်ဖွင့်လိုပါသလား။') : biText('要停用「' + b.dataset.name + '」嗎？\n停用後他的手機或電腦會全部登出、不能再登入；拜訪紀錄和客戶都會留著，之後可以再啟用。', '「' + b.dataset.name + '」ကို ပိတ်ထားလိုပါသလား။\nပိတ်ထားပြီးနောက် သူ၏ ဖုန်း သို့မဟုတ် ကွန်ပျူတာ အားလုံးမှ အကောင့် ထွက်သွားမည်၊ ပြန်ဝင်၍ မရတော့ပါ။ သွားရောက်မှု မှတ်တမ်းနှင့် ဖောက်သည်များ အားလုံး ကျန်ရှိနေမည်၊ နောက်မှ ပြန်ဖွင့်နိုင်ပါသည်။'))) return;
      let r;
      try { r = await withBusy(b, on ? '正在啟用…' : '正在停用…', () => api({ action: 'accountActive', account: b.dataset.acct, active: on })); } catch (e) {
        r = { ok: false, message: '連不上伺服器，不確定有沒有改到。請按「重新整理」看，還沒改就再按一次／ဆာဗာနှင့် ချိတ်ဆက်၍ မရပါ၊ ပြောင်းသွားပြီလား မသေချာပါ။ 「ပြန်လည်ဖော်ပြ」ကို နှိပ်ပြီး ကြည့်ပါ၊ မပြောင်းသေးလျှင် ထပ်နှိပ်ပါ။' };
      }
      if (r.ok) { setData({ salesAccounts: r.accounts }); state.acctMsg = (on ? '已啟用／ဖွင့်ပြီး ' : '已停用／ပိတ်ပြီး ') + r.account; load(); }
      else state.acctMsg = '⚠ ' + (r.message || '沒有完成／မပြီးပါ');
      render();
      showTip(state.acctMsg, { again: b });
    }));
  }
  /** 開好帳號、重設好密碼：要告訴本人的那個框在頁面最上面，按的人在下面的清單 → 捲過去給他看（第29任，人性化 A4） */
  function showPwBox() {
    const box = document.querySelector('.pwbox');
    if (box && box.scrollIntoView) box.scrollIntoView({ block: 'center' });
  }

  /** 讀某個月的工作進度：「工作進度明細」看選的月份，「總覽」業務卡片看本月；讀到了，正在看的那頁才重畫 */
  const PROG_RETRY_MS = 30000; // 0.4.88 低2：讀失敗的月份，過 30 秒再畫面時重讀（不是永遠失敗；也不會失敗就一直狂打）
  async function loadProgress(m) {
    const old = state.prog[m];
    if (!m || state.progReq[m] || (old && !(old.failedAt && Date.now() - old.failedAt > PROG_RETRY_MS))) return;
    const gen = state.cacheGen, req = state.progReq; // 0.5.24：同 loadHistory，重讀前發出的晚到就丟掉
    req[m] = true;
    const key = state.key;
    let r;
    try { r = await api({ action: 'progress', month: m }); } catch (e) { r = { ok: false, message: e && e.timeout ? '讀進度超過 30 秒沒回應，等一下會再試／တိုးတက်မှု ဖတ်ချိန် စက္ကန့် ၃၀ ကျော် အဖြေ မရပါ၊ ခဏနေမှ ထပ်စမ်းမည်' : '連不上伺服器，等一下會再試／ဆာဗာနှင့် ချိတ်မရပါ၊ ခဏနေမှ ထပ်စမ်းမည်' }; } finally { delete req[m]; }
    if (key !== state.key || gen !== state.cacheGen) return;
    // 0.4.88 低2：登入失效、不是主管 → 回登入頁（原本只在進度那格寫錯誤，畫面其他地方照用舊資料）
    if (r && (r.code === 'BAD_LOGIN' || r.code === 'NOT_BOSS')) { logout(); showLogin(r.message || '登入已失效，請重新登入／ဝင်ရောက်မှု သက်တမ်းကုန်ပြီ၊ ပြန်ဝင်ပါ'); return; }
    state.prog[m] = r && r.ok ? r : Object.assign({}, r, { ok: false, failedAt: Date.now() });
    // 畫面寫「等一下會再試」，就真的再試一次（第30任，抓BUG第30輪）
    if (!state.prog[m].ok) setTimeout(() => { if (state.tab === 'progress' && key === state.key) loadProgress(m); }, PROG_RETRY_MS + 1000);
    if (state.tab === 'progress' && (state.pm === m || monthsBack(1)[0] === m)) render(); // 第25任①：第七批把業務卡片（用本月）搬到工作進度；選過去月份時本月的回來也要重畫（原本只看「今天」分頁）
  }

  const VISIT_TABLE_MAX = 500; // 後台 bossData_ 的 visits 只回最近 500 筆（Code.gs slice(-500)），兩邊要一起改
  function renderTable() {
    const rows = (typeof hideTest === 'function' ? hideTest(state.data.visits) : state.data.visits).filter(v => !state.vstaff || v.staff === state.vstaff).sort((a, b) => b.time.localeCompare(a.time)); // 第24任 第七批 E：測試帳號預設不列；剛才點了哪位業務就只列他的
    const chip = vstaffChip();
    return visitCapNote() + (chip ? `<div class="vtools">${chip}</div>` : '') + `<div class="tbl"><table><thead><tr><th>拜訪時間</th><th>客戶</th><th>業務</th><th>作物狀況</th><th>問題</th><th>下一步</th><th>狀態</th></tr></thead><tbody>
      ${rows.map(v => `<tr><td data-label="拜訪時間／သွားရောက်သည့်အချိန်">${esc(v.time)}</td><td data-label="客戶／ဖောက်သည်"><a href="javascript:void 0" data-go="${esc(v.cid)}`
        + `">${esc(v.name)}</a></td><td data-label="業務／ဝန်ထမ်း">${staffTag(v.staff)}</td><td data-label="作物狀況／သီးနှံ အခြေအနေ">${esc(v.crop || v.summary || '—')}</td><td data-label="問題／ပြဿနာ">${esc(v.issue || '—')}`
        + `</td><td data-label="下一步／နောက်တစ်ဆင့်">${esc(v.next || '—')}</td><td data-label="狀態／အခြေအနေ"><span>${wordHtml(v.status)}</span></td></tr>`).join('') || '<tr><td colspan="7" class="empty">還沒有拜訪紀錄<span class="my">မှတ်တမ်း မရှိသေး</span></td></tr>'}
      </tbody></table></div>`;
  }

  // 換到 AI 診斷分頁時重讀狀態（本月花費、最近 5 次；第25輪 主管7）
  const freshAiOnTab = tab => { if (tab === 'aidiag' && state.ai && !state.ai.busy) state.ai.st = null; };
  document.querySelectorAll('.tab[data-tab]').forEach(t => t.addEventListener('click', () => { freshAiOnTab(t.dataset.tab); state.tab = t.dataset.tab; state.newPw = null; state.moreOpen = false; render(); })); // 換分頁就把開通結果收起來
  $('moreBtn').addEventListener('click', () => {
    // 正在看「更多」裡的分頁時按「更多」不收起來（收起來就看不出現在在哪一頁）
    if (MORE_TABS.indexOf(state.tab) >= 0) return;
    state.moreOpen = !state.moreOpen;
    if (state.data) render(); else $('moreTabs').hidden = !state.moreOpen;
  });
  $('reload').addEventListener('click', load);
  if (typeof window.addEventListener === 'function') window.addEventListener('popstate', onStepBack);
  // 第28任 2026-11-21：右上角「AI 診斷」（只有總經理看得到，見 onLogin）
  { const aiBtn = document.getElementById('aiBtn'); if (aiBtn) aiBtn.addEventListener('click', () => { freshAiOnTab('aidiag'); state.tab = 'aidiag'; state.moreOpen = false; render(); }); }
  // 第24任 第七批：手機底部導覽（今天｜拜訪｜客戶｜更多）；記住拜訪、客戶上次看的是哪一種顯示方式
  const lastOf = { visits: 'latest', customers: 'trial' };
  document.querySelectorAll('#bnav [data-bnav]').forEach(b => b.addEventListener('click', () => {
    const g = b.dataset.bnav;
    const cur = navGroup(state.tab);
    if (cur === 'visits' || cur === 'customers') lastOf[cur] = state.tab;
    state.tab = g === 'today' ? 'today' : g === 'more' ? 'moremenu' : lastOf[g];
    state.review = null;
    if (state.data) { render(); window.scrollTo(0, 0); }
  }));
  if ($('showTest')) $('showTest').addEventListener('click', () => { state.showTest = !state.showTest; if (state.data) render(); });
  $('logout').addEventListener('click', onLogoutClick);
  bindTip();
  // 0.4.88 中4：開頁自動讀取失敗時的「重試」「改用帳號登入」
  if ($('bootRetry')) $('bootRetry').addEventListener('click', load);
  if ($('bootLogin')) $('bootLogin').addEventListener('click', () => { hideBoot(); logout(); });
  // 0.4.88 低8：頁面開著過了緬甸午夜、或離開超過 10 分鐘再切回來 → 重讀（「今天」、逾期才會對）
  const STALE_MS = 10 * 60000;
  if (typeof document.addEventListener === 'function') document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !state.key || !state.data) return;
    if (Date.now() - (state.loadedAt || 0) > STALE_MS || state.data.today !== mmToday()) load();
  });
  $('loginForm').addEventListener('submit', onLogin);
  document.querySelectorAll('.pweye').forEach(b => b.addEventListener('click', () => {
    const i = $(b.dataset.for);
    if (!i) return;
    const show = i.type === 'password';
    i.type = show ? 'text' : 'password';
    b.setAttribute('aria-pressed', String(show));
    b.textContent = show ? '🙈 隱藏／ဖျောက်ရန်' : '👁 顯示／ပြရန်';
  })); // 第24任 第七批 L
  // 總經理BUG(2號)低6：帳號欄改成別人＝不是剛剛被要求改密碼的那位，收起改密碼欄
  $('acct').addEventListener('input', () => { if (state.mustChange && $('acct').value.trim().toLowerCase() !== state.mustChangeAcct) clearMustChange(); });
  biDom(document.body); // 登入頁、標題列、分頁名稱補緬文
  renderMirrors();
  state.key = keyStore.get();
  if (state.key) load(); else showLogin();

  /* 第27任 2026-11-18 董事長「試作農民改叫對照農民，主管頁、日報、Word 也一起改」：程式和資料裡照舊叫「試作」（類別值、分頁名稱都不動），
     只把畫面上看得到的字換成「對照」：畫面每次畫完（MutationObserver），把文字節點和 placeholder／aria-label／title／data-label 裡的「試作」換掉。
     打字欄（textarea、input）裡業務自己打的內容不動；「測試作物」「嘗試作法」這種跨詞的不換。沒有 MutationObserver 的環境就不換。
     抓BUG第8輪 主管組1：字串沒變也寫回 → 觀察器又被叫醒、無限循環整頁卡死。改成：換到不再變為止（處理「試作試作」），真的有變才寫回 */
  const RELABEL_RE = /(^|[^測嘗])試作/g;
  function relabelStr(s) { let t = String(s), prev; do { prev = t; t = t.replace(RELABEL_RE, (m, q) => q + '對照'); } while (t !== prev); return t; }
  const RELABEL_ATTRS = ['placeholder', 'aria-label', 'title', 'data-label'];
  function relabelTrial(root) {
    if (!root || typeof document === 'undefined' || !document.createTreeWalker) return;
    const skip = n => { for (let p = n.parentNode; p; p = p.parentNode) { if (p.nodeType === 1 && /^(TEXTAREA|SCRIPT|STYLE|INPUT)$/.test(p.tagName)) return true; } return false; };
    const fixText = n => { if (n.nodeValue.indexOf('試作') < 0 || skip(n)) return; const nv = relabelStr(n.nodeValue); if (nv !== n.nodeValue) n.nodeValue = nv; };
    const fixAttrs = e => RELABEL_ATTRS.forEach(a => {
      const v = e.getAttribute && e.getAttribute(a);
      if (v && v.indexOf('試作') >= 0) { const nv = relabelStr(v); if (nv !== v) e.setAttribute(a, nv); }
    });
    if (root.nodeType === 3) { fixText(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 9) return;
    const w = document.createTreeWalker(root, 4);
    const list = []; for (let n = w.nextNode(); n; n = w.nextNode()) if (n.nodeValue.indexOf('試作') >= 0) list.push(n);
    list.forEach(fixText);
    const sel = RELABEL_ATTRS.map(a => '[' + a + ']').join(',');
    (root.nodeType === 1 ? [root] : []).concat(Array.from(root.querySelectorAll(sel))).forEach(fixAttrs);
  }
  function startRelabel() {
    if (typeof MutationObserver !== 'function' || typeof document === 'undefined' || !document.body) return;
    relabelTrial(document.body);
    if (document.title && document.title.indexOf('試作') >= 0) document.title = relabelStr(document.title);
    // 抓BUG第8輪 手機組6：程式事後改的 placeholder（打字範例）也要換 → 也看屬性變動
    new MutationObserver(ms => ms.forEach(m => { if (m.type === 'characterData') relabelTrial(m.target); else if (m.type === 'attributes') relabelTrial(m.target); else m.addedNodes.forEach(n => relabelTrial(n)); }))
      .observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: RELABEL_ATTRS });
  }
  startRelabel();
  window.__bossTest = { state, startReview, flagsOf, render, load, logout, quietText, weekCompare, syncPlayer, stopAudio, mmToday, noSummaryText, planParts }; // 本機測試用（0.4.88 多開幾個給測試；第26任：多給 noSummaryText、planParts，測試整份載入呼叫，不再切原始碼）
})();
