/* 業務自己換拍錯的照片（董事長 2026-12-24「業務還沒結案上傳給主管時，拍錯照片可以自行更改」，第30任）。
   一次打開一筆拜訪：每張照片下面一顆「換這張」→ 拍照或從相簿選 → 原本的、新的並排看 → 按「換上去」才真的換。
   - 還沒上傳的：直接換手機裡那一張，之後照常上傳。
   - 已經上傳的：要有網路，跟後台換（photoSwap）。能不能換、為什麼不能換，一律照後台說的，手機不另外算一套。
   - 同一次「換上去」用同一個送出代號：沒收到回答再按一次，後台不會換兩次。重新選照片就換新的代號。
   app.js 用到的：FarmSwap.open(拜訪編號, 工具)、isOpen()、unsaved()、leave()、reset()；工具有哪些，看 app.js 的 swapTools */
/* global self, document, navigator, URL, confirm */
(function (g) {
  'use strict';
  /* 畫面上的字：[中文, 緬文]。{no} 會換成第幾張。緬文只能照審過的譯稿填，還沒有譯稿的先留空 */
  const TEXT = {
    title: ['換照片', 'ဓာတ်ပုံ အစားထိုးရန်'],
    close: ['關閉', 'ပိတ်ရန်'],
    loading: ['讀取中…', 'ဖတ်နေသည်'],
    again: ['再讀一次', 'ပြန်လည်ရယူ'],
    photo: ['照片 {no}', 'ဓာတ်ပုံ {no}'],
    rulePhone: ['這筆還沒上傳，換好以後傳的是新的這張。主管看得到這張換過。', 'ဤမှတ်တမ်းကို မတင်ရသေးပါ၊ အစားထိုးပြီးလျှင် မူလပုံအစား ပုံသစ်ကို တင်ပေးပါမည်။ ဤပုံကို အစားထိုးထားကြောင်း မန်နေဂျာ မြင်ရပါမည်။'],
    ruleServer: ['拍錯的照片可以在這裡換。原本那張會留著，主管看得到。', 'ရိုက်မှားသော ဓာတ်ပုံကို ဤနေရာတွင် အစားထိုးနိုင်ပါသည်။ မူလပုံကို ဆက်သိမ်းထားမည်ဖြစ်ပြီး မန်နေဂျာ ကြည့်နိုင်ပါသည်။'],
    pick: ['換這張', 'ဤပုံကို အစားထိုးရန်'],
    camera: ['拍照', 'ဓာတ်ပုံရိုက်'],
    album: ['從相簿選', 'ဓာတ်ပုံအယ်လ်ဘမ်မှ ရွေးရန်'],
    cancel: ['不換了', 'အစားမထိုးတော့ပါ'],
    working: ['照片處理中，請稍候…', 'ဓာတ်ပုံကို လုပ်ဆောင်နေသည်၊ ခဏစောင့်ပါ…'],
    was: ['原本的', 'မူလပုံ'],
    fresh: ['新的', 'ပုံသစ်'],
    put: ['換上去', 'ပုံသစ်ဖြင့် အစားထိုးမည်'],
    putting: ['正在換，請稍候…', 'အစားထိုးနေသည်၊ ခဏစောင့်ပါ…'],
    donePhone: ['換好了，連上網路會自動上傳。', 'အစားထိုးပြီးပါပြီ၊ အင်တာနက် ချိတ်ပြီးလျှင် အလိုအလျောက် တင်ပေးပါမည်။'],
    doneServer: ['換好了。原本那張還留著，主管看得到這張換過。', 'အစားထိုးပြီးပါပြီ။ မူလပုံကို ဆက်သိမ်းထားပါသည်၊ ဤပုံကို အစားထိုးထားကြောင်း မန်နေဂျာ မြင်ရပါမည်။'],
    otherDay: ['這張不是拜訪那天拍的，換上去以後主管會再看一次。', 'ဤပုံသစ်သည် သွားရောက်သည့်နေ့က ရိုက်ထားသော ပုံ မဟုတ်ပါ၊ အစားထိုးပြီးလျှင် မန်နေဂျာက နောက်တစ်ကြိမ် ပြန်စစ်ကြည့်ပါမည်။'],
    noDay: ['這張看不出是哪天拍的，換上去以後主管會再看一次。', 'ဤပုံသစ်ကို ဘယ်နေ့က ရိုက်ထားမှန်း မသိနိုင်ပါ၊ အစားထိုးပြီးလျှင် မန်နေဂျာက နောက်တစ်ကြိမ် ပြန်စစ်ကြည့်ပါမည်။'],
    offline: ['現在沒有網路，還沒有換。選好的照片還在，連上網路再按一次「換上去」。', 'ယခု အင်တာနက် မရှိပါ၊ ပုံကို အစားမထိုးရသေးပါ။ ရွေးထားသော ပုံသစ် ရှိနေပါသေးသည်၊ အင်တာနက် ချိတ်ပြီး 「ပုံသစ်ဖြင့် အစားထိုးမည်」 ကို ထပ်နှိပ်ပါ။'],
    offlinePick: ['現在沒有網路。請先用手機的相機拍好，有網路時再從相簿選。', 'ယခု အင်တာနက် မရှိပါ။ ဖုန်း၏ ကင်မရာ App ဖြင့် အရင် ရိုက်ထားပါ၊ အင်တာနက် ရသည့်အခါ ဓာတ်ပုံအယ်လ်ဘမ်မှ ရွေးပါ။'],
    offlineLook: ['已經上傳的拜訪，要有網路才能換照片。連上網路再按「再讀一次」。', 'တင်ပြီးသား သွားရောက်မှု၏ ဓာတ်ပုံကို အစားထိုးရန် အင်တာနက် လိုပါသည်။ အင်တာနက် ချိတ်ပြီးမှ 「ပြန်လည်ရယူ」 ကို နှိပ်ပါ၊ ဓာတ်ပုံများ ပေါ်လာပါမည်။'],
    lost: ['沒有收到回答，可能已經換好了。請再按一次「換上去」，不會換兩次。', 'စနစ်မှ အဖြေ မရသေးပါ၊ အစားထိုးပြီးသား ဖြစ်နေနိုင်ပါသည်။ 「ပုံသစ်ဖြင့် အစားထိုးမည်」 ကို ထပ်နှိပ်ပါ၊ နှစ်ကြိမ် အစားထိုးမိမည် မဟုတ်ပါ။'],
    lostLook: ['沒有讀到，請按「再讀一次」。', 'ဓာတ်ပုံများကို မရယူနိုင်သေးပါ၊ 「ပြန်လည်ရယူ」 ကို နှိပ်ပါ။'],
    busy: ['系統正在忙，還沒有換。請過一下再按一次「換上去」。', 'စနစ် အလုပ်များနေသည်၊ ပုံကို အစားမထိုးရသေးပါ။ ခဏနေမှ 「ပုံသစ်ဖြင့် အစားထိုးမည်」 ကို ထပ်နှိပ်ပါ။'],
    updating: ['系統正在更新，現在還不能換照片，請過幾分鐘再試。', 'စနစ်ကို အပ်ဒိတ်လုပ်နေသည်၊ ယခု ဓာတ်ပုံ အစားထိုး၍ မရသေးပါ၊ မိနစ်အနည်းငယ် စောင့်ပြီးမှ ထပ်စမ်းပါ။'],
    full: ['手機空間不足，沒有換成，原本那張還在。請清出空間再按一次。', 'ဖုန်းသိုလှောင်မှု မလုံလောက်၍ ပုံကို အစားမထိုးနိုင်ခဲ့ပါ၊ မူလပုံ ရှိနေပါသေးသည်။ ဖုန်းထဲတွင် နေရာလွတ် လုပ်ပြီး ထပ်နှိပ်ပါ။'],
    badFile: ['這張照片讀不了，請改拍或換一張。', 'ရွေးထားသော ဓာတ်ပုံကို ဖွင့်မရပါ၊ ပြန်ရိုက်ပါ သို့မဟုတ် အခြားပုံ ရွေးပါ။'],
    gone: ['照片 {no} 當時沒有傳上來，不能在這裡補，請重新打卡補拍。', 'ဓာတ်ပုံ {no} သည် တင်စဉ်က စနစ်သို့ မရောက်ခဲ့ပါ၊ ဤနေရာတွင် ထပ်ထည့်၍ မရပါ၊ ဤသွားရောက်မှုကို ပြန်လည် မှတ်တမ်းတင်ပြီး ဓာတ်ပုံရိုက်ပါ။'],
    closeLeft: ['這位的結案還沒有重新送，請按首頁最上面的紅框。', 'ဤဖောက်သည်၏ စာရင်းပိတ်မှုကို မန်နေဂျာထံ ထပ်မပို့ရသေးပါ၊ ပင်မစာမျက်နှာ အပေါ်ဆုံးရှိ အနီရောင် အကွက်ကို နှိပ်ပါ။'],
    leave: ['選好的照片還沒有換上去，關掉就不見了。確定要關嗎？', 'ရွေးထားသော ပုံသစ်ဖြင့် အစားမထိုးရသေးပါ၊ ပိတ်လိုက်လျှင် ထိုပုံသစ် ပျောက်သွားပါမည်။ ပိတ်မှာ သေချာပါသလား။'],
    leaveMaybe: ['剛才那張可能已經換好了，也可能沒有換成。關掉以後請再打開看一次。確定要關嗎？', 'စောစောက ရွေးထားသော ပုံသစ်ဖြင့် အစားထိုးပြီးသား ဖြစ်နိုင်သလို၊ အစားမထိုးနိုင်ခဲ့ခြင်းလည်း ဖြစ်နိုင်ပါသည်။ ပိတ်လိုက်လျှင် 「ဓာတ်ပုံ အစားထိုးရန်」 ကို ပြန်ဖွင့်ပြီး ပုံသစ် ဖြစ်နေပြီလား စစ်ကြည့်ပါ။ ပိတ်မှာ သေချာပါသလား။'],
    wait: ['正在換，請等它換好再關（最多等 2 分鐘）。', 'ပုံကို အစားထိုးနေသည်၊ အစားထိုးပြီးမှ ပိတ်ပါ（အများဆုံး 2 မိနစ် စောင့်ရပါမည်）။']
  };
  /** 後台說這幾種，就是這筆真的不能換了；其他的（沒網路、系統忙）選好的照片留著，可以再按一次 */
  const REFUSED = ['CLOSED', 'NOT_ALLOWED', 'NOT_FOUND', 'TOO_MANY'];
  /** 這幾句寫著「還沒有換」 */
  const SAYS_NOT_YET = ['offline', 'busy'];

  let box = null; // 視窗。第一次打開才放進網頁
  let tools = null;
  /* 打開的那一筆；沒有打開是 null。
     where 'phone' 還沒上傳／'server' 已經上傳；photos [{ no 第幾張, id 後台的檔, url 圖, failed 讀不到的原因, notes 換好以後的說明 }]；
     pick 正在換的那一張 { no, photo 選好的照片, url, rid 送出代號, picked 幾點選好的, at 幾點按「換上去」的, working, sending, note, maybe 沒收到回答、可能已經換好了 }；
     block 不能換的原因 */
  let view = null;

  const fill = (text, no) => text.replace(/\{no\}/g, no);
  /** 一句話：中文，緬文自己一行 */
  const twoLines = (zh, my) => tools.esc(zh) + (my ? `<span class="my">${tools.esc(my)}</span>` : '');
  const say = (key, no) => twoLines(...TEXT[key].map(text => fill(text, no)));
  /** 不能放標籤的地方（圖的替代文字）：中文／緬文 */
  const plain = (key, no) => TEXT[key].filter(Boolean).map(text => fill(text, no)).join('／');
  /** 說明可能是上面那張表的名字，也可能是後台回的整句話（中文／緬文） */
  function words(note) {
    if (TEXT[note]) return say(note);
    const [zh, ...my] = note.split('／');
    return twoLines(zh, my.join('／'));
  }
  const line = (note, kind) => (note ? `<p class="sub ${kind || ''}" role="status">${words(note)}</p>` : '');

  /* ───── 畫面 ───── */
  function ensureBox() {
    if (box) return;
    box = document.createElement('div');
    box.id = 'swapBox';
    box.className = 'swapbox';
    box.hidden = true;
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-labelledby', 'swapTitle');
    box.addEventListener('click', onClick);
    box.addEventListener('change', onPicked);
    document.body.appendChild(box);
  }
  function paint() {
    const mine = view;
    box.innerHTML = `<div class="swaphead"><h2 id="swapTitle">${say('title')}</h2>`
      + `<button type="button" class="btn2 small" data-act="leave">${say('close')}</button></div>`
      + (mine.name ? `<p class="swapwho"><b>${tools.esc(mine.name)}</b>　${tools.esc(mine.time)}</p>` : '')
      + bodyHtml(mine);
    bindZoom(box);
    const now = box.querySelector('[data-now]');
    if (now) now.scrollIntoView({ block: 'nearest' }); // 換最下面那張時，內容忽長忽短，「換上去」「換好了」會跑到畫面外面
  }
  function bodyHtml(mine) {
    if (mine.loading) return `<p class="sub">${say('loading')}</p>`;
    if (mine.block) return line(mine.block, 'err') + (mine.retry ? button('retry', 'again') : '');
    const last = mine.photos.reduce((most, photo) => Math.max(most, photo.no), 0);
    let list = '';
    for (let no = 1; no <= last; no++) list += itemHtml(mine, mine.photos.find(photo => photo.no === no), no);
    return line(mine.where === 'phone' ? 'rulePhone' : 'ruleServer') + list;
  }
  const button = (act, key, kind) => `<button type="button" class="${kind || 'btn2'}" data-act="${act}">${say(key)}</button>`;
  /** 「照片 3（對照組：西批）」：對照農民寫出是哪一邊的，才不會換錯邊 */
  function headHtml(mine, no) {
    const side = mine.sides[no] || ['', ''], beside = words => (words ? `（${words}）` : '');
    const [zh, my] = TEXT.photo.map((text, at) => tools.esc(fill(text, no) + beside(side[at])));
    return `<h3>${zh}<span class="my">${my}</span></h3>`;
  }
  function itemHtml(mine, photo, no) {
    const head = headHtml(mine, no);
    if (!photo) return `<section class="swapitem">${head}<p class="sub">${say('gone', no)}</p></section>`;
    const pick = mine.pick && mine.pick.no === no ? mine.pick : null;
    const canPick = !(mine.pick && (mine.pick.photo || mine.pick.working)); // 一次換一張：別張選好了還沒換上去，這裡先不給按
    const isNow = pick || (photo.notes || []).length; // 正在換的、剛換好的那一張：重畫以後要看得到它（paint）
    const body = pick ? pickHtml(mine, photo, pick)
      : pictureBox(photo) + (photo.notes || []).map(note => line(note, note === 'closeLeft' ? 'err' : 'swapok')).join('')
        + (canPick ? `<button type="button" class="btn2" data-act="pick" data-pick="${no}">${say('pick')}</button>` : '');
    return `<section class="swapitem"${isNow ? ' data-now' : ''}>${head}${body}</section>`;
  }
  const pictureBox = photo => `<div data-pic="${photo.no}">${pictureHtml(photo)}</div>`;
  function pictureHtml(photo) {
    if (photo.url) return `<img class="swappic hphoto" data-no="${photo.no}" src="${tools.esc(photo.url)}" alt="${tools.esc(plain('photo', photo.no))}">`;
    if (!photo.failed) return `<p class="swappic sub">${say('loading')}</p>`;
    return `<p class="swappic sub">${words(photo.failed)}</p><button type="button" class="btn2 small" data-act="reload" data-pick="${photo.no}">${say('again')}</button>`;
  }
  /** 只換這一張圖。不可以整塊重畫：業務可能正開著相機，檔案框被換掉，拍回來的照片就收不到 */
  function paintPicture(photo) {
    const spot = box.querySelector(`[data-pic="${photo.no}"]`);
    if (!spot) return;
    spot.innerHTML = pictureHtml(photo);
    bindZoom(spot);
  }
  const bindZoom = part => part.querySelectorAll('img[data-no]').forEach(img => tools.zoom(img, '照片 ' + img.dataset.no));
  /** 正在換的那一張：還沒選 → 拍照、從相簿選；選好了 → 原本的、新的並排，按「換上去」 */
  function pickHtml(mine, photo, pick) {
    const note = line(pick.note, 'err');
    if (pick.working) return pictureBox(photo) + `<p class="sub" role="status">${say('working')}</p>`;
    if (!pick.photo) {
      const offline = mine.where === 'server' && navigator.onLine === false;
      return pictureBox(photo) + note + (offline ? line('offlinePick', 'err') : '')
        + `<div class="swapbtns">${chooser('camera', '📷', '相機', ' capture="environment"')}${chooser('album', '🖼', '相簿', '')}</div>${button('cancel', 'cancel')}`;
    }
    return `<div class="swappair"><figure><figcaption>${say('was')}</figcaption>${pictureBox(photo)}</figure>`
      + `<figure><figcaption>${say('fresh')}</figcaption><img class="swappic" src="${tools.esc(pick.url)}" alt="${tools.esc(plain('fresh'))}"></figure></div>`
      + line(doubtOf(pick.photo.check), 'err') + note
      + (pick.sending ? `<button type="button" class="save" disabled>${say('putting')}</button>` : button('put', 'put', 'save') + button('cancel', 'cancel'));
  }
  const chooser = (key, icon, source, more) => `<label class="btn2">${icon} ${say(key)}<input type="file" accept="image/*"${more} data-from="${source}"></label>`;
  /** 換上去以後主管會再看一次的，先講 */
  const doubtOf = check => (/非當下拍攝/.test(check) ? 'otherDay' : /無法確認/.test(check) ? 'noDay' : '');

  /* ───── 讀這一筆的照片 ───── */
  /** 還在手機裡等上傳、照片也都還在（只剩換過的那幾張在補送的不算，那種要看後台的） */
  const isWaiting = visit => !!visit && visit.status === 'pending' && (visit.photos || []).length > 0 && Array.from(visit.photos).every(photo => photo && photo.blob);
  function urlOf(mine, blob) {
    const url = URL.createObjectURL(blob);
    mine.urls.push(url);
    return url;
  }
  async function open(id, given) {
    tools = given;
    ensureBox();
    reset();
    const mine = view = { id: String(id), where: '', cid: '', name: '', time: '', at: 0, photos: [], sides: {}, pick: null, block: '', retry: false, changed: false, loading: true, urls: [] };
    paint();
    box.hidden = false;
    try {
      mine.login = await tools.config();
      await read(mine);
    } catch (e) { cannotRead(mine, e); }
  }
  /** 手機資料庫讀不到：講得出來、可以再按一次，不要停在「讀取中」 */
  function cannotRead(mine, e) {
    tools.noteErr('換照片', e);
    if (view !== mine) return;
    Object.assign(mine, { loading: false, block: 'lostLook', retry: true });
    paint();
  }
  async function read(mine) {
    // 打開時要先讀登入設定，讀回來以前視窗可能已經關掉、或換成另一筆了（手機很慢的那一下，還在「讀取中」就按了關閉）：那就不要再畫。
    // 不然會去畫已經收掉的視窗，記下一筆假的程式錯誤，同步以後主管頁「更多」裡「錯誤紀錄」旁邊的數字多 1
    if (view !== mine) return;
    Object.assign(mine, { loading: true, block: '', retry: false });
    paint();
    const visit = await tools.store.getVisit(mine.id);
    if (view !== mine) return;
    if (isWaiting(visit)) readPhone(mine, visit);
    else await readServer(mine);
    if (view !== mine) return;
    mine.loading = false;
    paint();
    loadPictures(mine);
  }
  function readPhone(mine, visit) {
    const name = String(visit.farmerLabel || '').replace(/^【[^】]*】/, ''); // 「【一般拜訪】示範農民」只留名字，跟已經上傳的一樣
    Object.assign(mine, { where: 'phone', name, at: tools.timeOf(visit), sides: tools.sides(visit.text), cid: String(visit.farmerId || '') });
    mine.time = tools.showTime(mine.at);
    mine.photos = visit.photos.map((photo, at) => ({ no: at + 1, blob: photo && photo.blob })).filter(photo => photo.blob)
      .map(photo => ({ no: photo.no, url: urlOf(mine, photo.blob) }));
  }
  async function readServer(mine) {
    const answer = await ask(mine, { op: 'look' });
    if (answer.ok) await sawServer(mine, answer.photos);
    if (view !== mine) return;
    if (!answer.ok) {
      mine.block = reasonOf(answer, true);
      mine.retry = REFUSED.indexOf(answer.code) < 0;
      if (!mine.retry) mine.pick = null; // 真的不能換了：選好的那張一起放掉
      return;
    }
    Object.assign(mine, { where: 'server', name: answer.name, time: answer.time, at: tools.parseTime(answer.time), sides: tools.sides(answer.text), cid: answer.cid });
    takeServerPhotos(mine, answer.photos);
  }
  /** 換成後台現在的那幾張。同一張的圖不用重新下載；剛從手機傳上去的（還沒有檔案編號）也是同一張 */
  function takeServerPhotos(mine, photos) {
    const before = mine.photos;
    mine.photos = photos.map(photo => {
      const old = before.find(one => one.no === photo.no && (!one.id || one.id === photo.id));
      return { no: photo.no, id: photo.id, url: old ? old.url : '', notes: old ? old.notes : [] };
    });
  }
  /** 已經上傳的，照片一張一張下載。關掉視窗、清單換成新的一份就停 */
  async function loadPictures(mine) {
    const list = mine.photos;
    for (const photo of list) {
      if (!photo.id || photo.url || photo.failed) continue;
      const got = await tools.picture(mine.id, photo.id, mine.login);
      if (view !== mine || mine.photos !== list) return;
      if (photo.url) continue; // 下載的時候，這張已經換成新的了
      Object.assign(photo, { url: got.url || '', failed: got.url ? '' : got.err });
      paintPicture(photo);
    }
  }
  /** 問後台。沒有收到回答的回 { lost: true }：後台可能已經做完了，不能說沒有換成 */
  async function ask(mine, body) {
    try {
      return (await tools.ask(Object.assign({ action: 'photoSwap', visitId: mine.id }, body), mine.login)) || { lost: true };
    } catch (e) { return { lost: true }; }
  }
  /** 沒有成功的原因：上面那張表的名字，或後台回的話。looking：是打開時在讀，不是按「換上去」 */
  function reasonOf(answer, looking) {
    if (answer.offline) return looking ? 'offlineLook' : 'offline';
    if (answer.code === 'BUSY') return 'busy';
    if (answer.code === 'BAD_ACTION') return 'updating';
    if (answer.lost || answer.timeout || answer.code === 'SERVER' || !answer.message) return looking ? 'lostLook' : 'lost';
    return answer.message;
  }

  /* ───── 選照片、換上去 ───── */
  async function onPicked(ev) {
    const input = ev.target, mine = view, pick = mine && mine.pick, file = input.files && input.files[0];
    if (!pick || pick.working || !file) return;
    const source = input.dataset.from;
    Object.assign(pick, { working: true, note: '' });
    paint();
    let photo = null;
    try { photo = await tools.process(file, source, mine.at); } catch (e) { /* 讀不了的照片（例如 HEIC）：下面會請他換一張 */ }
    if (view !== mine || mine.pick !== pick) return;
    pick.working = false;
    if (!photo) pick.note = 'badFile';
    else {
      const { blob, check } = photo; // 只留要存的：手機資料庫存不了函式
      Object.assign(pick, { photo: { blob, check, source }, url: urlOf(mine, blob), rid: tools.newId(), picked: tools.clock() });
    }
    paint();
  }
  /** 按「換上去」。按下去那顆馬上變成不能按的「正在換」，不會送兩次 */
  async function put() {
    const mine = view, pick = mine.pick;
    Object.assign(pick, { sending: true, note: '', at: tools.clock() }); // 沒有網路時會先選好、過幾個小時才按成功：主管看到的是真的換上去的時間
    paint();
    let inPhone = true; // 出錯時要講對原因：改手機裡那一份改不成是空間不足；跟後台換沒有回答是另一回事
    try {
      inPhone = await putInPhone(mine, pick);
      if (!inPhone) await putOnServer(mine, pick);
    } catch (e) {
      tools.noteErr('換照片', e);
      pick.note = inPhone ? 'full' : 'lost';
    }
    pick.sending = false;
    if (pick.note === 'wait') pick.note = ''; // 等的時候按過關閉；現在沒有在換了
    if (pick.note === 'lost') pick.maybe = true;
    if (view === mine) paint();
  }
  /**
   * 這一張在手機裡還有一份沒送到的（回那一份，沒有回 null）。兩種：整筆還在等上傳；
   * 或剛上線那幾天舊版程式把照片清掉了，換過的那一份另外留著等補送（swapKeep，core.js 的 swapLost）
   */
  function unsentOf(visit, no) {
    if (isWaiting(visit)) return visit.photos[no - 1] || null;
    const resending = !!visit && (visit.status === 'pending' || visit.status === 'uploaded');
    return (resending && (visit.swapKeep || []).find(one => one.no === no)) || null;
  }
  /**
   * 這一張在手機裡還有沒送到的，就直接換手機裡那一份，回 true；沒有就回 false，改成跟後台換（背景剛好把這筆傳上去了也是）。
   * 留著等補送的那一份也要走這裡：如果改成跟後台換，留著的那份之後才補送到，手機的鐘快幾秒，後台會以為它比較晚按，
   * 先換的就蓋掉後換的。例：先換成黃（被舊版程式清掉、等補送），9 秒後再換成紫，主管看到的要是紫
   */
  async function putInPhone(mine, pick) {
    let done = false;
    await tools.store.updateVisit(mine.id, visit => {
      const before = unsentOf(visit, pick.no);
      if (!before) return null;
      const last = before.swap;
      // 手機校正時間會忽快忽慢，馬上連換兩次時，後按的可能反而比較早。一定要比上一次晚，後台才知道哪一張是最後換的
      const at = last ? Math.max(pick.at, last.at + 1) : pick.at;
      const photo = Object.assign({}, before, pick.photo, { no: pick.no, swap: { rid: pick.rid, at, picked: pick.picked } });
      // 照片已經被清掉的（標成已上傳了）不用放：同步時會照留的那一份放回「等上傳」
      const photos = visit.status === 'pending' ? visit.photos.map((one, place) => (place === pick.no - 1 ? photo : one)) : visit.photos;
      const swapKeep = (visit.swapKeep || []).filter(one => one.no !== pick.no).concat(photo); // 另外留一份，舊版程式清掉時才補得回來（core.js 的 putBackSwaps）
      done = true;
      return Object.assign({}, visit, { photos, swapKeep, nextTry: 0, readFails: 0, readError: '' }); // 上次傳失敗在等時間的，換好就馬上再傳
    });
    if (done) await finish(mine, pick, 'donePhone');
    return done;
  }
  async function putOnServer(mine, pick) {
    if (mine.where === 'phone') await readServer(mine);
    if (view !== mine || mine.where !== 'server') return;
    const now = mine.photos.find(photo => photo.no === pick.no);
    if (!now) { mine.pick = null; return; } // 那張第一次就沒有傳到，清單上已經寫請重新打卡補拍
    const { blob, check, source } = pick.photo;
    const photo = { data: await tools.toBase64(blob), check, source };
    await noteUnsure(mine.id, { no: pick.no, from: now.id }); // 送出去以前就先記著：回答不見、網頁被手機收掉，之後才對得出來其實換好了沒
    const answer = await ask(mine, { op: 'put', no: pick.no, from: now.id, photo, swap: { rid: pick.rid, at: pick.at, picked: pick.picked } });
    if (view !== mine) return;
    if (!answer.ok) { refused(mine, pick, answer); return; }
    now.id = answer.id;
    tools.keep(answer.id, photo.data);
    await finish(mine, pick, 'doneServer');
  }
  function refused(mine, pick, answer) {
    if (REFUSED.indexOf(answer.code) >= 0) {
      Object.assign(mine, { block: answer.message, pick: null });
      return;
    }
    pick.note = reasonOf(answer);
    if (pick.maybe && SAYS_NOT_YET.indexOf(pick.note) >= 0) pick.note = 'lost'; // 上一次沒有收到回答，可能已經換好了
    if (!answer.photos) return;
    takeServerPhotos(mine, answer.photos); // 別支手機剛換過：先給他看最新的那張，選好的留著
    mine.changed = true; // 過往紀錄上的也是舊的，關掉時重讀
    // 再按就是新的一次換，不是上一次的重送。差一秒，後台才會另外存一個檔（檔名用選好的時間，同名又一樣大會當成同一個）
    Object.assign(pick, { rid: tools.newId(), picked: pick.picked + 1000, maybe: false });
    loadPictures(mine);
  }
  async function finish(mine, pick, note) {
    const photo = mine.photos.find(one => one.no === pick.no);
    Object.assign(photo, { url: pick.url, failed: '', notes: [note] });
    // changed：後台那邊換過了，關掉時過往紀錄要重讀。還在手機裡等上傳的，傳上去以後才讀（app.js 的 swapUploaded）
    Object.assign(mine, { pick: null, changed: mine.changed || note === 'doneServer' });
    if (await tools.closeLeft(mine.cid)) photo.notes.push('closeLeft');
    tools.done(note === 'donePhone' ? 'phone' : 'server', mine.id, pick.no); // 視窗看的是後台那幾張時，也可能換的是手機裡留著的那一份
  }

  /* ───── 按鈕、關閉 ───── */
  function onClick(ev) {
    const target = ev.target.closest('[data-act]'), mine = view;
    if (ev.target.dataset && ev.target.dataset.from === '相機') tools.aim(); // 開相機的同時抓一次位置，浮水印才不會印到別塊田
    if (!target || !mine) return;
    const act = target.dataset.act, no = Number(target.dataset.pick);
    if (act === 'leave') leave();
    if (act === 'put') put();
    if (act === 'retry') readAgain(mine);
    if (act === 'pick' && !(mine.pick && mine.pick.sending)) { dropPick(mine); mine.pick = { no }; paint(); }
    if (act === 'cancel') cancel(mine);
    if (act === 'reload') reload(mine, mine.photos.find(photo => photo.no === no));
  }
  const readAgain = mine => read(mine).catch(e => cannotRead(mine, e));
  /** 按「不換了」。剛才沒有收到回答的，可能已經換好了：重讀一次，手機上看到的才跟主管看到的一樣 */
  function cancel(mine) {
    const pick = mine.pick;
    dropPick(mine);
    if (!pick.maybe) { paint(); return; }
    // 先記成「過往紀錄要重讀」：回答會不見多半是訊號斷了，下面這一次常常也讀不到。記著的話，關掉以後連上網路，過往紀錄會自己重讀
    mine.changed = true;
    readAgain(mine);
  }
  /* 跟後台換的每一次，送出去以前先記在手機那一筆上（第幾張、按以前是哪個檔）。回答不見、按下去以後網頁被手機收掉，後台都可能已經換好了：
     之後任何一次讀到這筆的照片就對一次，檔案已經不是按以前的那個＝換好了，上傳清單「沒有收」的紅字要收掉、記號拿掉。
     記在手機裡，關掉網頁再開、重新登入以後也還對得到 */
  const unsureOf = visit => (visit && visit.swapUnsure) || [];
  async function noteUnsure(id, mark) {
    const add = visit => (visit ? Object.assign({}, visit, { swapUnsure: unsureOf(visit).filter(one => one.no !== mark.no).concat(mark) }) : null);
    try { await tools.store.updateVisit(id, add); } catch (e) { tools.noteErr('換照片', e); }
  }
  /** 讀到這筆現在的照片了（photos）：上面記的那幾次，檔案換了的就是換好了，把紅字收掉、記號拿掉；還是原本那個檔的先留著 */
  async function settleUnsure(id, photos) {
    const landed = mark => (photos || []).some(photo => photo.no === mark.no && photo.id !== mark.from);
    let done = [];
    try {
      await tools.store.updateVisit(id, visit => {
        done = unsureOf(visit).filter(landed);
        return done.length ? Object.assign({}, visit, { swapUnsure: unsureOf(visit).filter(mark => !landed(mark)) }) : null;
      });
    } catch (e) { tools.noteErr('換照片', e); }
    done.forEach(mark => tools.done('server', id, mark.no));
  }
  /**
   * 讀到後台現在的那幾張了（photos）。上次沒收到回答的先對一次（收紅字）；再看過往紀錄：上面列的不是這幾個檔就是舊的，要重讀。
   * 例：上次按「換上去」沒收到回答、後來其實換好了；別支手機換過。不等它比完，視窗先畫
   */
  async function sawServer(mine, photos) {
    await settleUnsure(mine.id, photos);
    tools.behind(mine.id, photos).then(behind => { if (behind) stale(mine); }).catch(e => tools.noteErr('換照片', e));
  }
  /** 過往紀錄上這一筆是舊的。視窗還開著就先記著，關掉時重讀；已經關掉了（關閉以後另外問的那一次、讀到一半就關掉的）現在就讀 */
  function stale(mine) {
    mine.changed = true;
    if (view !== mine) tools.closed(true, mine.id);
  }
  /** 沒收到回答就關掉視窗：關掉以後再問一次。後台這時已經換好了，就把紅字收掉、過往紀錄重讀 */
  async function lookAfterLeaving(mine) {
    const answer = await ask(mine, { op: 'look' });
    if (answer.ok) await sawServer(mine, answer.photos);
  }
  /** 這張剛才沒下載到，再讀一次 */
  function reload(mine, photo) {
    photo.failed = '';
    paintPicture(photo);
    loadPictures(mine);
  }
  /** 放掉正在換的那張；上一次「換好了」的說明也收掉，免得跟這次的混在一起 */
  function dropPick(mine) {
    mine.pick = null;
    mine.photos.forEach(photo => { photo.notes = []; });
  }
  /** 選好了（或正在處理）、還沒換上去 */
  const picked = () => !!(view && view.pick && (view.pick.photo || view.pick.working));
  /** 按關閉、按手機返回鍵。正在送的等它送完；選好還沒換的先問 */
  function leave() {
    const mine = view, pick = mine && mine.pick;
    if (!mine) return;
    if (pick && pick.sending) { pick.note = 'wait'; paint(); return; }
    const maybe = !!(pick && pick.maybe);
    if (picked() && !confirm(TEXT[maybe ? 'leaveMaybe' : 'leave'].filter(Boolean).join('\n'))) return;
    reset();
    // maybe：不知道換成了沒有，一律當成換過，過往紀錄重讀（這時沒有網路、讀不到就先記著，連上以後自己讀）；下面再另外問一次
    tools.closed(mine.changed || maybe, mine.id);
    if (maybe) lookAfterLeaving(mine).catch(e => tools.noteErr('換照片', e));
  }
  /** 直接收掉、不問：登出、登入過期、換人登入 */
  function reset() {
    if (!view) return;
    view.urls.forEach(url => URL.revokeObjectURL(url));
    view = null;
    box.hidden = true;
    box.innerHTML = '';
  }
  g.FarmSwap = {
    open, leave, reset,
    isOpen: () => !!view,
    /** 選好還沒換上去、正在換：這時重新整理或登出，那張就不見了 */
    unsaved: picked,
    /** 按過「換上去」、沒有收到回答（還在等的也算）：可能已經換好了 */
    maybeDone: () => picked() && !!(view.pick.maybe || view.pick.sending),
    /** 「換上去」這一次後台回答了、沒有收（登入失效）：不是還在等 */
    answered() { if (view && view.pick) view.pick.sending = false; },
    /** 同步的時候順便看：別的分頁重新登入過。同一個人就換成新的登入接著用；換人了就收掉，不留給下一位 */
    loginNow(login) {
      const before = view && view.login;
      if (!before || before.deviceKey === login.deviceKey) return;
      if (before.account === login.account) view.login = login;
      else reset();
    }
  };
})(typeof self !== 'undefined' ? self : this);
