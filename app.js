/* T & D House — 앱 로직
 * TEST 모드: 이 폰(localStorage)에서만 동작하는 데모
 * LIVE 모드: Supabase Realtime + Web Push
 */
(function () {
  'use strict';

  var CFG = window.TD_CONFIG || {};
  var KEY_SETTINGS = 'td.settings.v1';
  var KEY_DEMO = 'td.demo.v1';
  var KEY_ROULETTE = 'td.roulette.v1';
  var KEY_DECOR = 'td.decor.v1';
  var NAMES = ['태훈', '대경'];
  var WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
  var DAY = 86400000;

  var STATUS_OPTIONS = [
    { key: 'going', emoji: '🚗', label: '가는 중' },
    { key: 'work', emoji: '💼', label: '일하는 중' },
    { key: 'game', emoji: '🎮', label: '게임 중' },
    { key: 'rest', emoji: '🥤', label: '쉬는 중' },
    { key: 'sleep', emoji: '💤', label: '자는 중' },
    { key: 'home', emoji: '🏠', label: '집에 있음' }
  ];

  var CHEERS = {
    endure: { emoji: '💪', label: '오늘도 참았다', msg: '오늘도 잘 참았어요. 내일도 같이 힘내요!' },
    shake: { emoji: '🥤', label: '쉐이크 화이팅', msg: '쉐이크 한 잔의 하루, 내가 응원하고 있어요!' },
    miss: { emoji: '🫂', label: '보고싶다', msg: '지금 많이 보고 싶어요. 얼른 안아줄게요.' }
  };

  var DECOR = [
    { n: 1, emoji: '☕', name: '커플 머그' },
    { n: 5, emoji: '🕯️', name: '무드 캔들' },
    { n: 15, emoji: '🎄', name: '겨울 트리' },
    { n: 30, emoji: '🧸', name: '미니 토끼 인형' }
  ];

  var DEFAULT_ROULETTE = ['PC방 풀코스', '차 안 영화 데이트', '청라 편백찜', '포케·샐러드', '노래타운', '드라이브 야경'];

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  /* ---------------- 상태 ---------------- */
  var settings = loadSettings();
  var state = {
    mode: 'test',
    sb: null,
    pings: [],
    notes: [],
    statuses: {},
    total: 0,
    roulette: [],
    reelIndex: 0,
    spinning: false,
    spinResult: 0,
    decor: {},
    channels: [],
    lastLoad: 0
  };

  function partnerName() {
    if (!settings.me) return '상대';
    return settings.me === '태훈' ? '대경' : '태훈';
  }

  function loadSettings() {
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(KEY_SETTINGS) || '{}') || {}; } catch (e) { saved = {}; }
    return {
      me: saved.me || '',
      startDate: saved.startDate || CFG.START_DATE || '2025-06-27',
      supabaseUrl: saved.supabaseUrl !== undefined ? saved.supabaseUrl : (CFG.SUPABASE_URL || ''),
      supabaseKey: saved.supabaseKey !== undefined ? saved.supabaseKey : (CFG.SUPABASE_ANON_KEY || ''),
      vapidKey: saved.vapidKey !== undefined ? saved.vapidKey : (CFG.VAPID_PUBLIC_KEY || '')
    };
  }

  function persistSettings() {
    localStorage.setItem(KEY_SETTINGS, JSON.stringify(settings));
  }

  /* ---------------- 날짜 유틸 ---------------- */
  function parseDay(str) {
    var p = String(str || '').split('-').map(Number);
    return new Date(p[0], (p[1] || 1) - 1, p[2] || 1);
  }
  function startOfDay(d) { var x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
  function addDays(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function addYears(d, n) { var x = new Date(d); x.setFullYear(x.getFullYear() + n); return x; }
  function dayNumber(dateStr) {
    var start = startOfDay(parseDay(dateStr));
    return Math.floor((startOfDay(new Date()) - start) / DAY) + 1;
  }
  function dayIndexOf(date) {
    var start = startOfDay(parseDay(settings.startDate));
    return Math.floor((startOfDay(date) - start) / DAY) + 1;
  }
  function diffDays(target) {
    return Math.round((startOfDay(target) - startOfDay(new Date())) / DAY);
  }
  function dLabel(date) {
    var diff = diffDays(date);
    if (diff === 0) return '오늘';
    return diff > 0 ? 'D-' + diff : 'D+' + Math.abs(diff);
  }
  function isoDay(d) {
    var m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' + m : m) + '-' + (day < 10 ? '0' + day : day);
  }
  function todayKey(iso) {
    var d = iso ? new Date(iso) : new Date();
    if (isNaN(d)) return '';
    return isoDay(d);
  }
  function fullDate(d) {
    return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + WEEKDAYS[d.getDay()] + ')';
  }
  function relTime(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return '-';
    var sec = (Date.now() - d.getTime()) / 1000;
    if (sec < 45) return '방금 전';
    if (sec < 3600) return Math.max(1, Math.floor(sec / 60)) + '분 전';
    if (sec < 86400 && d.toDateString() === new Date().toDateString()) {
      var h = d.getHours(), m = String(d.getMinutes()).padStart(2, '0');
      var ap = h < 12 ? '오전' : '오후';
      return ap + ' ' + ((h % 12) || 12) + ':' + m;
    }
    var hh = d.getHours(), mm = String(d.getMinutes()).padStart(2, '0');
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + ((hh % 12) || 12) + ':' + mm;
  }

  /* ---------------- 테스트(로컬) 저장소 ---------------- */
  function seedDemo() {
    var now = Date.now();
    return {
      pings: [],
      statuses: {},
      notes: [
        {
          id: 'demo-1', sender: '대경',
          content: '우리 집 같아서 좋다 🐰 오늘도 고마워!',
          at: new Date(now - 1000 * 60 * 95).toISOString(), demo: true
        },
        {
          id: 'demo-2', sender: '태훈',
          content: '쪽지 기능 만들었어 ㅋㅋ 여기로 말 걸어줘',
          at: new Date(now - 1000 * 60 * 40).toISOString(), demo: true
        }
      ]
    };
  }
  function demoState() {
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem(KEY_DEMO) || 'null'); } catch (e) { saved = null; }
    if (!saved || !Array.isArray(saved.pings) || !Array.isArray(saved.notes)) {
      saved = seedDemo();
      localStorage.setItem(KEY_DEMO, JSON.stringify(saved));
    }
    if (!saved.statuses) saved.statuses = {};
    return saved;
  }
  function demoSave(s) { localStorage.setItem(KEY_DEMO, JSON.stringify(s)); }

  function loadRoulette() {
    try {
      var v = JSON.parse(localStorage.getItem(KEY_ROULETTE) || 'null');
      if (Array.isArray(v) && v.length) return v.slice(0, 12);
    } catch (e) { /* noop */ }
    return DEFAULT_ROULETTE.slice();
  }
  function saveRoulette() {
    try { localStorage.setItem(KEY_ROULETTE, JSON.stringify(state.roulette)); } catch (e) { /* noop */ }
  }
  function loadDecorPrefs() {
    try { return JSON.parse(localStorage.getItem(KEY_DECOR) || '{}') || {}; } catch (e) { return {}; }
  }
  function saveDecorPrefs() {
    try { localStorage.setItem(KEY_DECOR, JSON.stringify(state.decor)); } catch (e) { /* noop */ }
  }

  /* ---------------- 모드 ---------------- */
  function setMode(mode) {
    state.mode = mode;
    var badge = $('#modeBadge');
    badge.setAttribute('data-mode', mode);
    $('#modeText').textContent = mode === 'live' ? 'LIVE' : mode === 'connecting' ? '…' : 'TEST';
    var mini = $('#supaMode');
    mini.setAttribute('data-mode', mode);
    mini.textContent = mode === 'live' ? 'LIVE' : 'TEST';
    var note = $('#modeNote');
    if (note) note.classList.toggle('is-hidden', mode === 'live');
  }

  async function initRemote(userAction) {
    var url = (settings.supabaseUrl || '').trim().replace(/\/$/, '');
    var key = (settings.supabaseKey || '').trim();
    if (!url || !key) {
      setMode('test');
      state.sb = null;
      await loadLocal();
      if (userAction) toast('키가 비어 있어 테스트 모드로 동작해요');
      return false;
    }
    setMode('connecting');
    $('#supaState').textContent = '연결 확인 중…';
    try {
      var mod = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
      var sb = mod.createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
      var probe = await sb.from('love_pings').select('id').limit(1);
      if (probe.error) throw new Error(probe.error.message);
      state.sb = sb;
      setMode('live');
      unsubscribeAll();
      await Promise.all([loadRemoteToday(), loadRemoteNotes(), loadStatuses(), loadTotal()]);
      subscribeRealtime();
      $('#supaState').textContent = '연결됐어요. 이제 두 폰이 실시간으로 이어져요.';
      renderAll();
      if (userAction) toast('LIVE 모드로 연결됐어요 💚');
      return true;
    } catch (err) {
      console.error('[T&D] live init failed', err);
      state.sb = null;
      setMode('test');
      await loadLocal();
      $('#supaState').textContent = '연결 실패: ' + (err && err.message ? err.message : 'URL·키를 확인해 주세요');
      renderAll();
      if (userAction) toast('연결에 실패해 테스트 모드로 동작해요');
      return false;
    }
  }

  function unsubscribeAll() {
    state.channels.forEach(function (ch) {
      try { state.sb && state.sb.removeChannel(ch); } catch (e) { /* noop */ }
    });
    state.channels = [];
  }

  async function loadLocal() {
    var demo = demoState();
    state.pings = demo.pings.slice();
    state.notes = demo.notes.slice();
    state.statuses = demo.statuses ? JSON.parse(JSON.stringify(demo.statuses)) : {};
    state.total = demo.pings.length;
    state.roulette = loadRoulette();
    state.decor = loadDecorPrefs();
    renderAll();
  }

  async function loadRemoteToday() {
    if (!state.sb) return;
    var from = startOfDay(new Date()).toISOString();
    var res = await state.sb.from('love_pings').select('*')
      .gte('created_at', from).order('created_at', { ascending: true });
    if (!res.error && res.data) state.pings = res.data.map(normalizePing);
  }

  async function loadRemoteNotes() {
    if (!state.sb) return;
    var res = await state.sb.from('couple_notes').select('*').order('created_at', { ascending: false }).limit(60);
    if (!res.error && res.data) {
      state.notes = res.data.map(function (n) {
        return { id: n.id, sender: n.sender, content: n.content, at: n.created_at };
      });
    }
  }

  async function loadStatuses() {
    if (!state.sb) return;
    var res = await state.sb.from('couple_status').select('*');
    if (!res.error && res.data) {
      var map = {};
      res.data.forEach(function (r) {
        map[r.user_name] = { key: r.status_key, emoji: r.emoji, label: r.label, at: r.updated_at };
      });
      state.statuses = map;
    }
  }

  async function loadTotal() {
    if (state.sb) {
      var res = await state.sb.from('love_pings').select('id', { count: 'exact', head: true });
      if (!res.error && typeof res.count === 'number') state.total = res.count;
    } else {
      state.total = demoState().pings.length;
    }
    renderMileage();
  }

  function normalizePing(p) {
    return {
      id: p.id, sender: p.sender, receiver: p.receiver,
      at: p.created_at, message: p.message, kind: p.kind || 'love'
    };
  }

  function subscribeRealtime() {
    if (!state.sb) return;
    var love = state.sb.channel('td-love-' + Date.now())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'love_pings' }, function (payload) {
        var p = normalizePing(payload.new);
        state.pings.push(p);
        state.total += 1;
        renderHome();
        renderMileage();
        if (p.sender !== settings.me && p.receiver === settings.me) incoming(p);
      })
      .subscribe();

    var notes = state.sb.channel('td-notes-' + Date.now())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'couple_notes' }, function (payload) {
        var n = payload.new;
        state.notes.unshift({ id: n.id, sender: n.sender, content: n.content, at: n.created_at });
        renderNotes();
        if (n.sender !== settings.me) toast(n.sender + '님이 쪽지를 남겼어요 ✉️');
      })
      .subscribe();

    var status = state.sb.channel('td-status-' + Date.now())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'couple_status' }, function (payload) {
        var r = payload.new || {};
        if (!r.user_name) return;
        state.statuses[r.user_name] = { key: r.status_key, emoji: r.emoji, label: r.label, at: r.updated_at };
        renderStatus();
        if (r.user_name !== settings.me) {
          toast(r.user_name + '님은 지금 ' + r.emoji + ' ' + r.label);
        }
      })
      .subscribe();

    state.channels.push(love, notes, status);
  }

  /* ---------------- 화면 ---------------- */
  function renderAll() {
    renderHeader();
    renderStatus();
    renderHome();
    renderNotes();
    renderAnniv();
    renderMileage();
    renderRoulette();
    renderSettings();
  }

  function renderHeader() {
    var n = dayNumber(settings.startDate);
    $$('[data-dday]').forEach(function (el) { el.textContent = 'D+' + n; });
    var days = $('#loveDays');
    if (days) days.textContent = n + '일째';
  }

  function todayPings() {
    var key = todayKey();
    return state.pings.filter(function (p) { return todayKey(p.at) === key; });
  }

  function anniversaries() {
    var start = parseDay(settings.startDate);
    var tilt = [];
    for (var n = 600; n <= 1300; n += 100) {
      tilt.push({ key: 'd' + n, badge: n + '일', title: n + '일 기념일', date: addDays(start, n - 1), type: 'milestone' });
    }
    for (var y = 1; y <= 4; y++) {
      tilt.push({ key: 'y' + y, badge: y + '주년', title: y + '주년', date: addYears(start, y), type: 'milestone' });
    }
    var b = CFG.BIRTHDAYS || {};
    Object.keys(b).forEach(function (who) {
      var md = String(b[who]).split('-').map(Number);
      var now = new Date();
      var d = new Date(now.getFullYear(), md[0] - 1, md[1]);
      if (diffDays(d) < 0) d = new Date(now.getFullYear() + 1, md[0] - 1, md[1]);
      tilt.push({ key: 'b-' + who, badge: '생일', title: who + '님 생일', date: d, type: 'birthday' });
    });
    tilt = tilt.filter(function (a) { return diffDays(a.date) >= 0; });
    tilt.sort(function (a, b2) { return a.date - b2.date; });
    return tilt;
  }

  function renderStatus() {
    var partner = partnerName();
    var mine = settings.me ? state.statuses[settings.me] : null;
    var theirs = state.statuses[partner];

    var pm = $('#statusMine');
    if (pm) {
      pm.querySelector('.sp-emoji').textContent = mine ? mine.emoji : '🐰';
      pm.querySelector('.sp-text').textContent = '나 · ' + (mine ? mine.label : '상태 고르기');
      pm.classList.toggle('has-status', !!mine);
    }
    var pt = $('#statusTheirs');
    if (pt) {
      pt.querySelector('.sp-emoji').textContent = theirs ? theirs.emoji : '🐰';
      pt.querySelector('.sp-text').textContent = partner + '님 · ' + (theirs ? theirs.label : '아직 몰라요');
      pt.classList.toggle('has-status', !!theirs);
    }
  }

  function openStatusSheet() {
    if (!settings.me) { openWho(); return; }
    var mine = state.statuses[settings.me];
    $('#statusGrid').innerHTML = STATUS_OPTIONS.map(function (s) {
      var on = mine && mine.key === s.key;
      return '<button class="status-opt' + (on ? ' on' : '') + '" data-status="' + s.key + '">' +
        '<span class="so-emoji">' + s.emoji + '</span><span class="so-label">' + s.label + '</span></button>';
    }).join('');
    openOverlay('statusModal');
  }

  async function chooseStatus(key) {
    var opt = STATUS_OPTIONS.filter(function (s) { return s.key === key; })[0];
    if (!opt || !settings.me) return;
    var entry = { key: opt.key, emoji: opt.emoji, label: opt.label, at: new Date().toISOString() };
    if (state.mode === 'live' && state.sb) {
      try {
        var res = await state.sb.from('couple_status').upsert({
          user_name: settings.me, status_key: opt.key, emoji: opt.emoji,
          label: opt.label, updated_at: new Date().toISOString()
        }, { onConflict: 'user_name' });
        if (res.error) throw new Error(res.error.message);
      } catch (err) {
        toast('상태를 바꾸지 못했어요: ' + (err.message || '연결 확인'));
        return;
      }
    } else {
      var demo = demoState();
      demo.statuses[settings.me] = entry;
      demoSave(demo);
    }
    state.statuses[settings.me] = entry;
    closeOverlay('statusModal');
    renderStatus();
    toast('지금은 ' + opt.emoji + ' ' + opt.label + ' 으로 알렸어요');
    if (navigator.vibrate) { try { navigator.vibrate(20); } catch (e) { /* noop */ } }
  }

  function renderHome() {
    var me = settings.me || '나';
    var partner = partnerName();
    var list = todayPings();
    var mine = list.filter(function (p) { return p.sender === me; }).length;
    var theirs = list.filter(function (p) { return p.sender !== me && p.receiver === me; }).length;
    var cheers = list.filter(function (p) { return p.kind && p.kind.indexOf('cheer:') === 0; }).length;

    $('#greeting').textContent = '오늘도 ' + partner + '님 생각 중 🐰';
    $('#heroTitle').innerHTML = partner + '님에게<br />사랑을 보내볼까요?';
    $('#heroSub').textContent = partner + '님이 앱을 열어 두면 팝업이, 꺼져 있으면 알림이 도착해요.';
    $('#ddayPill').textContent = 'D+' + dayNumber(settings.startDate);
    $('#todayPill').textContent = '오늘 ' + list.length + '번';

    $('#fromMe').textContent = settings.me || '나';
    $('#toYou').textContent = partner;
    $('#fromYou').textContent = partner;
    $('#toMe').textContent = settings.me || '나';
    $('#statMine').textContent = mine;
    $('#statTheirs').textContent = theirs;

    var cheerLine = $('#cheerLine');
    if (cheerLine) {
      cheerLine.classList.toggle('is-hidden', cheers === 0);
      cheerLine.textContent = '💪 오늘 응원 스탬프 ' + cheers + '개';
    }

    var last = list.length ? list[list.length - 1] : null;
    $('#lastLove').textContent = last ? '마지막 ' + relTime(last.at) : '아직 없어요';

    var next = anniversaries().filter(function (a) { return a.type === 'milestone'; })[0];
    if (next) {
      var cur = dayNumber(settings.startDate);
      var target = dayIndexOf(next.date);
      var pct = Math.max(3, Math.min(100, Math.round((cur / target) * 100)));
      $('#nextAnniv').textContent = next.title.replace(' 기념일', '') + ' · ' + dLabel(next.date);
      $('#nextAnnivTitle').textContent = next.title;
      $('#nextAnnivDate').textContent = fullDate(next.date);
      $('#annivBar').style.width = pct + '%';
      $('#progressFrom').textContent = 'D+' + cur;
      $('#progressTo').textContent = 'D+' + target + '까지';
    }

    $('#noteTo').textContent = partner + '님에게';
    renderPreview();

    var note = $('#modeNote');
    if (note && state.mode !== 'live') {
      note.innerHTML = '지금은 <b>테스트 모드</b>예요. 기록이 이 폰에만 남고, 설정에서 Supabase를 연결하면 ' +
        partner + '님 폰과 실시간으로 이어져요. <button class="link" data-goto="settings">연결하기</button>';
    }
  }

  function renderNotes() {
    var wrap = $('#noteList');
    var notes = state.notes.slice().sort(function (a, b) { return new Date(b.at) - new Date(a.at); });
    $('#noteCount').textContent = notes.length + '장';
    renderPreview(notes);
    if (!notes.length) {
      wrap.innerHTML = '<div class="note-empty">아직 쪽지가 없어요.<br />첫 쪽지를 남겨보세요 💌</div>';
      return;
    }
    wrap.innerHTML = notes.map(function (n) {
      var mine = n.sender === settings.me;
      var initial = n.sender ? n.sender.slice(0, 1) : '?';
      return '<div class="note' + (mine ? ' mine' : '') + '">' +
        '<div class="note-top">' +
        '<span class="avatar">' + esc(initial) + '</span>' +
        '<span class="note-who">' + esc(n.sender || '쪽지') + '</span>' +
        (n.demo ? '<span class="demo-tag">예시</span>' : '') +
        '<span class="note-time">' + esc(relTime(n.at)) + '</span>' +
        '</div>' +
        '<div class="note-text">' + esc(n.content) + '</div>' +
        '</div>';
    }).join('');
  }

  function renderPreview(list) {
    var el = $('#notePreview');
    if (!el) return;
    var notes = (list || state.notes).slice().sort(function (a, b) { return new Date(b.at) - new Date(a.at); });
    if (!notes.length) {
      el.className = 'preview-empty';
      el.textContent = '아직 쪽지가 없어요. 첫 마음을 남겨보세요 💌';
      return;
    }
    var n = notes[0];
    el.className = 'preview-note';
    el.innerHTML = '<span class="avatar">' + esc((n.sender || '?').slice(0, 1)) + '</span>' +
      '<span class="preview-copy">' +
      '<span class="preview-who">' + esc(n.sender || '쪽지') + ' · ' + esc(relTime(n.at)) + '</span>' +
      '<span class="preview-text">' + esc(n.content) + '</span>' +
      '</span>';
  }

  function renderAnniv() {
    var n = dayNumber(settings.startDate);
    $('#annivDays').textContent = n;
    var start = parseDay(settings.startDate);
    $('#startLabel').textContent = start.getFullYear() + '년 ' + (start.getMonth() + 1) + '월 ' + start.getDate() + '일';

    var wrap = $('#annivList');
    var list = anniversaries().slice(0, 8);
    if (!list.length) {
      wrap.innerHTML = '<div class="card"><p class="section-sub">다가오는 기념일이 없어요.</p></div>';
      return;
    }
    wrap.innerHTML = list.map(function (a, i) {
      return '<div class="anniv-item' + (i === 0 ? ' next' : '') + '">' +
        '<span class="anniv-badge">' + esc(a.badge) + '</span>' +
        '<span class="anniv-copy"><strong>' + esc(a.title) + '</strong><span>' + fullDate(a.date) + '</span></span>' +
        '<span class="anniv-dday">' + dLabel(a.date) + '</span>' +
        '</div>';
    }).join('');
  }

  /* ---------------- 마일리지 방 꾸미기 ---------------- */
  function renderMileage() {
    var countEl = $('#mileCount');
    if (!countEl) return;
    countEl.textContent = state.total + '번째 마음';

    var next = DECOR.filter(function (d) { return state.total < d.n; })[0];
    var prevUnlocked = DECOR.filter(function (d) { return state.total >= d.n; }).slice(-1)[0];
    var from = prevUnlocked ? prevUnlocked.n : 0;

    if (next) {
      $('#mileNext').textContent = next.emoji + ' ' + next.name + '까지 ' + (next.n - state.total) + '번 남았어요';
      var span = next.n - from;
      var done = state.total - from;
      var pct = Math.max(3, Math.min(100, Math.round((done / span) * 100)));
      $('#mileBar').style.width = pct + '%';
    } else {
      $('#mileNext').textContent = '모든 소품을 모았어요! 우리 방이 가득 찼어요 🎉';
      $('#mileBar').style.width = '100%';
    }

    var grid = $('#decorGrid');
    if (grid) {
      grid.innerHTML = DECOR.map(function (d) {
        var unlocked = state.total >= d.n;
        var on = unlocked && state.decor[d.n] !== false;
        return '<button class="decor-item' + (unlocked ? (on ? ' on' : '') : ' locked') + '" data-decor-item="' + d.n + '">' +
          '<span class="di-emoji">' + d.emoji + '</span>' +
          '<span class="di-name">' + esc(d.name) + '</span>' +
          '<span class="di-state">' + (unlocked ? (on ? '방에 있음' : '숨김') : d.n + '번째 해금') + '</span>' +
          '</button>';
      }).join('');
    }
    renderDecorBadges();
  }

  function renderDecorBadges() {
    $$('[data-decor]').forEach(function (el) {
      var n = Number(el.dataset.decor);
      var item = DECOR.filter(function (d) { return d.n === n; })[0];
      var unlocked = item && state.total >= item.n;
      var on = unlocked && state.decor[n] !== false;
      el.classList.toggle('is-on', !!on);
      el.setAttribute('aria-hidden', on ? 'false' : 'true');
    });
  }

  function toggleDecor(n) {
    var item = DECOR.filter(function (d) { return d.n === n; })[0];
    if (!item) return;
    if (state.total < item.n) {
      toast(item.emoji + ' ' + item.name + '은 ' + item.n + '번째 마음에 열려요');
      return;
    }
    var nowOn = state.decor[n] === false;
    state.decor[n] = nowOn ? true : false;
    saveDecorPrefs();
    renderMileage();
    toast(nowOn ? item.emoji + ' ' + item.name + ' 방에 놓았어요' : item.name + '을 살짝 숨겼어요');
    if (nowOn) burstHearts(document.body, 5, 0.45, ['✨', '💗', item.emoji]);
  }

  /* ---------------- 데이트 뽑기 ---------------- */
  function setReel(i) {
    var list = state.roulette;
    if (!list.length) return;
    var n = list.length;
    $('#reelPrev').textContent = list[(i - 1 + n) % n];
    $('#reelNow').textContent = list[i % n];
    $('#reelNext').textContent = list[(i + 1) % n];
  }

  function renderRoulette() {
    if (!$('#rouletteCount')) return;
    $('#rouletteCount').textContent = state.roulette.length + '개';
    setReel(state.reelIndex);
    $('#rouletteList').innerHTML = state.roulette.map(function (item, i) {
      return '<span class="rchip">' + esc(item) +
        '<button class="rchip-del" data-del="' + i + '" aria-label="' + esc(item) + ' 삭제">×</button></span>';
    }).join('');
  }

  function spinRoulette() {
    if (state.spinning) return;
    if (state.roulette.length < 2) { toast('데이트 코스를 2개 이상 넣어 주세요'); return; }
    state.spinning = true;
    var btn = $('#spinBtn');
    btn.disabled = true;
    btn.textContent = '돌리는 중…';
    var start = Date.now();
    var dur = 1700;
    state.spinResult = Math.floor(Math.random() * state.roulette.length);

    function step() {
      var t = Math.min(1, (Date.now() - start) / dur);
      state.reelIndex = (state.reelIndex + 1) % state.roulette.length;
      setReel(state.reelIndex);
      if (t < 1) {
        setTimeout(step, 45 + 240 * Math.pow(t, 3));
      } else {
        finishSpin();
      }
    }
    step();
  }

  function finishSpin() {
    state.spinning = false;
    var btn = $('#spinBtn');
    btn.disabled = false;
    btn.textContent = '한 번 더 돌리기';
    state.reelIndex = state.spinResult;
    setReel(state.reelIndex);
    $('#spinResult').textContent = state.roulette[state.reelIndex];
    openOverlay('spinModal');
    burstHearts($('#spinHearts'), 18, 0.95, ['💗', '🎉', '✨', '💕']);
    if (navigator.vibrate) { try { navigator.vibrate([60, 40, 120]); } catch (e) { /* noop */ } }
  }

  function addRouletteItem() {
    var input = $('#rouletteInput');
    var v = (input.value || '').trim();
    if (!v) { toast('코스를 적어 주세요'); input.focus(); return; }
    if (v.length > 24) { toast('24자까지 넣을 수 있어요'); return; }
    if (state.roulette.indexOf(v) !== -1) { toast('이미 있는 코스예요'); return; }
    if (state.roulette.length >= 12) { toast('코스는 12개까지 넣을 수 있어요'); return; }
    state.roulette.push(v);
    saveRoulette();
    input.value = '';
    renderRoulette();
    toast('데이트 코스를 추가했어요');
  }

  function removeRouletteItem(i) {
    if (state.roulette.length <= 2) { toast('코스는 2개 이상 있어야 해요'); return; }
    state.roulette.splice(i, 1);
    saveRoulette();
    if (state.reelIndex >= state.roulette.length) state.reelIndex = 0;
    renderRoulette();
  }

  function renderSettings() {
    $$('#whoSeg button').forEach(function (b) {
      b.classList.toggle('on', b.dataset.who === settings.me);
    });
    $('#startDateInput').value = settings.startDate;
    $('#supaUrl').value = settings.supabaseUrl || '';
    $('#supaKey').value = settings.supabaseKey || '';
    $('#vapidKey').value = settings.vapidKey || '';
    updatePushState();
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* ---------------- 마음 보내기 ---------------- */
  async function sendPing(opts) {
    if (!settings.me) { openWho(); return false; }
    var me = settings.me, partner = partnerName();
    var kind = opts.kind || 'love';
    var message = opts.message || '사랑해 ❤️';

    if (state.mode === 'live' && state.sb) {
      try {
        var res = await state.sb.from('love_pings')
          .insert({ sender: me, receiver: partner, message: message, kind: kind })
          .select().single();
        if (res.error) throw new Error(res.error.message);
        state.pings.push(normalizePing(res.data));
        state.total += 1;
        triggerPush(partner, me, message, opts.pushTitle, opts.pushBody);
        toast(opts.toast || (partner + '님에게 사랑해를 보냈어요 💗'));
      } catch (err) {
        console.error('[T&D] send failed', err);
        toast('보내지 못했어요: ' + (err.message || '연결을 확인해 주세요'));
        return false;
      }
    } else {
      var demo = demoState();
      demo.pings.push({
        sender: me, receiver: partner, at: new Date().toISOString(),
        message: message, kind: kind, demo: true
      });
      demoSave(demo);
      state.pings = demo.pings.slice();
      state.total = demo.pings.length;
      toast((opts.toast || (partner + '님에게 사랑해를 보냈어요 💗')) + ' · 테스트');
    }

    if (navigator.vibrate) { try { navigator.vibrate(28); } catch (e) { /* noop */ } }
    burstHearts(document.body, 8, 0.55);
    renderHome();
    renderMileage();
    return true;
  }

  async function sendLove(opts) {
    opts = opts || {};
    var ok = await sendPing({ kind: 'love', message: '사랑해 ❤️', toast: partnerName() + '님에게 사랑해를 보냈어요 💗' });
    if (ok && opts.closePopup) closeOverlay('loveModal');
  }

  async function sendCheer(key) {
    var c = CHEERS[key];
    if (!c) return;
    var me = settings.me;
    var ok = await sendPing({
      kind: 'cheer:' + key,
      message: c.label,
      toast: partnerName() + '님에게 ' + c.label + ' 응원을 보냈어요 ' + c.emoji,
      pushTitle: me + '님이 ' + c.emoji + ' ' + c.label + ' 응원을 보냈어요!',
      pushBody: c.msg
    });
    if (ok) showCheerPopup(c, partnerName(), true);
  }

  function triggerPush(receiver, sender, message, title, body) {
    if (!state.sb) return;
    var url = (settings.supabaseUrl || '').trim().replace(/\/$/, '') + '/functions/v1/send-push';
    fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + (settings.supabaseKey || ''),
        'apikey': settings.supabaseKey || ''
      },
      body: JSON.stringify({
        receiver: receiver, sender: sender, message: message || '사랑해 ❤️',
        title: title || null, body: body || null
      })
    }).catch(function () { /* 푸시 실패해도 실시간 전달은 됨 */ });
  }

  function incoming(p) {
    var sender = p && p.sender ? p.sender : partnerName();
    var isCheer = p.kind && p.kind.indexOf('cheer:') === 0;
    if (isCheer) {
      var c = CHEERS[p.kind.split(':')[1]];
      if (c) {
        showCheerPopup(c, sender, false);
        notify(sender + '님이 ' + c.emoji + ' ' + c.label + ' 응원을 보냈어요!', c.msg);
        return;
      }
    }
    showLovePopup(sender, p && p.message);
    notify('💗 ' + sender + '님이 사랑해를 보냈어요!', '지금 앱을 열어 마음을 확인해 보세요.');
  }

  function notify(title, body) {
    if (!document.hidden) return;
    if (!('Notification' in window) || Notification.permission !== 'granted' || !navigator.serviceWorker) return;
    navigator.serviceWorker.ready.then(function (reg) {
      reg.showNotification(title, {
        body: body,
        icon: 'assets/icon-192.png',
        badge: 'assets/icon-192.png',
        tag: 'td-love',
        vibrate: [120, 60, 120, 60, 200],
        data: { url: './' }
      });
    }).catch(function () { /* noop */ });
  }

  function showLovePopup(sender, message) {
    $('#popupTitle').textContent = sender + '님이 사랑해를 보냈어요 💗';
    $('#popupBody').textContent = message && message !== '사랑해 ❤️'
      ? message
      : '우리 집에 마음이 도착했어요.';
    openOverlay('loveModal');
    burstHearts($('#heartLayer'), 22, 1);
    if (navigator.vibrate) { try { navigator.vibrate([90, 50, 140]); } catch (e) { /* noop */ } }
  }

  function showCheerPopup(c, sender, sent) {
    $('#cheerEmoji').textContent = c.emoji;
    $('#cheerTitle').textContent = sent
      ? c.emoji + ' ' + c.label + ' 응원을 보냈어요'
      : sender + '님이 ' + c.emoji + ' ' + c.label;
    $('#cheerBody').textContent = sent
      ? sender + '님이 힘낼 수 있게 마음을 전했어요. ' + c.msg
      : c.msg;
    openOverlay('cheerModal');
    burstHearts($('#cheerHearts'), 18, 0.95, [c.emoji, '💗', '✨']);
    if (navigator.vibrate) { try { navigator.vibrate([70, 40, 110]); } catch (e) { /* noop */ } }
  }

  function burstHearts(host, count, scale, emojis) {
    if (!host) return;
    var layer = document.createElement('div');
    layer.className = host === document.body ? 'hearts hearts-fixed' : 'hearts';
    var list = emojis && emojis.length ? emojis : ['💗', '💖', '❤️', '💕', '🤍'];
    for (var i = 0; i < count; i++) {
      var s = document.createElement('span');
      s.className = 'heart';
      s.textContent = list[i % list.length];
      s.style.left = (8 + Math.random() * 84) + '%';
      s.style.fontSize = ((14 + Math.random() * 20) * (scale || 1)) + 'px';
      s.style.animationDelay = (Math.random() * 0.5).toFixed(2) + 's';
      s.style.animationDuration = (2 + Math.random() * 0.9).toFixed(2) + 's';
      layer.appendChild(s);
    }
    host.appendChild(layer);
    setTimeout(function () { if (layer.parentNode) layer.parentNode.removeChild(layer); }, 3200);
  }

  /* ---------------- 쪽지 ---------------- */
  async function sendNote() {
    var input = $('#noteInput');
    var text = (input.value || '').trim();
    if (!text) { toast('남길 말을 적어 주세요'); input.focus(); return; }
    if (!settings.me) { openWho(); return; }
    var partner = partnerName();

    if (state.mode === 'live' && state.sb) {
      try {
        var res = await state.sb.from('couple_notes').insert({ sender: settings.me, content: text }).select().single();
        if (res.error) throw new Error(res.error.message);
        state.notes = state.notes || [];
        state.notes.unshift({ id: res.data.id, sender: res.data.sender, content: res.data.content, at: res.data.created_at });
        renderNotes();
      } catch (err) {
        toast('쪽지를 보내지 못했어요: ' + (err.message || '연결 확인'));
        return;
      }
    } else {
      var demo = demoState();
      demo.notes.unshift({ id: 'n' + Date.now(), sender: settings.me, content: text, at: new Date().toISOString() });
      demoSave(demo);
      state.notes = demo.notes.slice();
      renderNotes();
    }
    input.value = '';
    updateNoteHint();
    toast(partner + '님에게 쪽지를 남겼어요 ✉️');
    if (navigator.vibrate) { try { navigator.vibrate(20); } catch (e) { /* noop */ } }
  }

  function updateNoteHint() {
    var v = $('#noteInput').value || '';
    $('#noteHint').textContent = v.length + ' / 300';
  }

  /* ---------------- 알림 (Web Push) ---------------- */
  function updatePushState() {
    var el = $('#pushState');
    if (!el) return;
    if (!('Notification' in window)) { el.textContent = '이 브라우저는 알림을 지원하지 않아요'; return; }
    var perm = Notification.permission;
    if (perm === 'denied') { el.textContent = '알림이 차단돼 있어요. 브라우저 설정에서 허용해 주세요.'; return; }
    if (perm !== 'granted') { el.textContent = '알림 권한이 꺼져 있어요.'; return; }
    if (!state.sb) { el.textContent = '알림 권한 켜짐 · LIVE 연결 후 이 기기가 등록돼요.'; return; }
    navigator.serviceWorker.ready.then(function (reg) {
      return reg.pushManager.getSubscription();
    }).then(function (sub) {
      el.textContent = sub ? '알림 켜짐 · 이 폰으로 사랑해 알림이 도착해요.' : '권한은 켜졌지만 기기 등록이 안 됐어요. 다시 눌러 주세요.';
    }).catch(function () {
      el.textContent = '알림 상태를 확인하지 못했어요.';
    });
  }

  function urlBase64ToUint8Array(base64String) {
    var padding = '='.repeat((4 - base64String.length % 4) % 4);
    var base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    var raw = atob(base64);
    var out = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; ++i) out[i] = raw.charCodeAt(i);
    return out;
  }

  async function enablePush() {
    if (!('Notification' in window) || !('serviceWorker' in navigator)) {
      toast('이 브라우저는 알림을 지원하지 않아요');
      return;
    }
    var perm = await Notification.requestPermission();
    updatePushState();
    if (perm !== 'granted') { toast('알림 권한이 꺼져 있어요'); return; }
    if (!settings.me) { openWho(); return; }

    if (state.mode !== 'live' || !state.sb) {
      toast('권한은 켜졌어요. LIVE 연결 후 이 기기가 등록돼요');
      return;
    }
    if (!settings.vapidKey) { toast('VAPID 공개키를 먼저 넣어 주세요'); return; }
    try {
      var reg = await navigator.serviceWorker.ready;
      var sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(settings.vapidKey.trim())
        });
      }
      var res = await state.sb.from('push_subscriptions').upsert({
        user_name: settings.me,
        subscription: sub.toJSON(),
        updated_at: new Date().toISOString()
      }, { onConflict: 'user_name' });
      if (res.error) throw new Error(res.error.message);
      toast('이 폰에서 사랑해 알림을 받을 준비가 됐어요');
      updatePushState();
    } catch (err) {
      console.error('[T&D] push subscribe failed', err);
      toast('알림 등록 실패: ' + (err.message || '설정을 확인해 주세요'));
    }
  }

  /* ---------------- 오버레이 ---------------- */
  function openOverlay(id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.classList.add('open');
    el.setAttribute('aria-hidden', 'false');
  }
  function closeOverlay(id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.classList.remove('open');
    el.setAttribute('aria-hidden', 'true');
  }

  function openWho() {
    openOverlay('whoModal');
  }

  var toastTimer = null;
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2600);
  }

  /* ---------------- 탭 / 핀 ---------------- */
  function switchTab(name) {
    $$('.tab').forEach(function (t) { t.classList.toggle('is-active', t.dataset.tab === name); });
    $$('.panel').forEach(function (p) { p.classList.toggle('is-active', p.id === 'panel-' + name); });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handlePin(pin) {
    if (pin === 'love') { sendLove(); return; }
    if (pin === 'notes') { switchTab('notes'); $('#noteInput').focus(); return; }
    if (pin === 'anniv') { switchTab('anniv'); return; }
    if (pin === 'lounge') { openLounge(); return; }
  }

  function openLounge() {
    var list = todayPings();
    var line = list.length
      ? '오늘 사랑해 ' + list.length + '번 · 쪽지 ' + state.notes.length + '장이 우리 집에 있어요.'
      : '오늘은 아직 마음이 오가지 않았어요. 먼저 보내볼까요?';
    $('#loungeLine').textContent = line;
    openOverlay('loungeModal');
  }

  async function shareApp() {
    var url = location.origin + location.pathname;
    var data = { title: 'T ♥ D House', text: '우리 둘만의 작은 집 🐰', url: url };
    try {
      if (navigator.share) { await navigator.share(data); return; }
      await navigator.clipboard.writeText(url);
      toast('링크를 복사했어요');
    } catch (e) {
      toast(url);
    }
  }

  /* ---------------- 설정 동작 ---------------- */
  function chooseWho(name) {
    if (NAMES.indexOf(name) === -1) return;
    settings.me = name;
    persistSettings();
    closeOverlay('whoModal');
    renderAll();
    toast(name + '님으로 설정했어요');
  }

  async function saveSupabaseSettings() {
    settings.supabaseUrl = $('#supaUrl').value.trim();
    settings.supabaseKey = $('#supaKey').value.trim();
    settings.vapidKey = $('#vapidKey').value.trim();
    persistSettings();
    await initRemote(true);
  }

  function resetLocal() {
    localStorage.removeItem(KEY_DEMO);
    if (state.mode === 'live') {
      toast('LIVE 모드에서는 서버 기록이 그대로예요');
      return;
    }
    state.pings = [];
    state.notes = [];
    state.total = 0;
    state.statuses = {};
    renderAll();
    toast('이 폰의 기록을 지웠어요');
  }

  /* ---------------- 시작 ---------------- */
  function bind() {
    $('#tabs').addEventListener('click', function (e) {
      var t = e.target.closest('.tab');
      if (t) switchTab(t.dataset.tab);
    });

    $('#sendLoveBtn').addEventListener('click', function () { sendLove(); });
    $('#statusMine').addEventListener('click', openStatusSheet);
    $('#statusGrid').addEventListener('click', function (e) {
      var b = e.target.closest('[data-status]');
      if (b) chooseStatus(b.dataset.status);
    });

    $$('.cheer').forEach(function (b) {
      b.addEventListener('click', function () { sendCheer(b.dataset.cheer); });
    });

    $$('.decor').forEach(function (b) {
      b.addEventListener('click', function () { toggleDecor(Number(b.dataset.decor)); });
    });
    $('#decorGrid').addEventListener('click', function (e) {
      var b = e.target.closest('[data-decor-item]');
      if (b) toggleDecor(Number(b.dataset.decorItem));
    });

    $('#spinBtn').addEventListener('click', spinRoulette);
    $('#spinAgainBtn').addEventListener('click', function () {
      closeOverlay('spinModal');
      setTimeout(spinRoulette, 220);
    });
    $('#rouletteAdd').addEventListener('click', addRouletteItem);
    $('#rouletteInput').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); addRouletteItem(); }
    });
    $('#rouletteList').addEventListener('click', function (e) {
      var b = e.target.closest('[data-del]');
      if (b) removeRouletteItem(Number(b.dataset.del));
    });

    $$('.pin').forEach(function (p) {
      p.addEventListener('click', function () { handlePin(p.dataset.pin); });
    });

    $('#noteInput').addEventListener('input', updateNoteHint);
    $('#sendNoteBtn').addEventListener('click', sendNote);

    $('#enablePushBtn').addEventListener('click', enablePush);
    $('#previewBtn').addEventListener('click', function () {
      if (!settings.me) { openWho(); return; }
      var keys = Object.keys(CHEERS);
      if (Math.random() < 0.4) {
        showCheerPopup(CHEERS[keys[Math.floor(Math.random() * keys.length)]], partnerName(), false);
      } else {
        showLovePopup(partnerName(), '테스트 팝업이에요. 실제로는 상대가 보낸 순간 이렇게 떠요.');
      }
    });

    $('#whoSeg').addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (b) chooseWho(b.dataset.who);
    });
    $$('#whoModal [data-who]').forEach(function (b) {
      b.addEventListener('click', function () { chooseWho(b.dataset.who); });
    });

    $('#startDateInput').addEventListener('change', function () {
      var v = this.value;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return;
      settings.startDate = v;
      persistSettings();
      renderAll();
      toast('시작일을 ' + v.replace(/-/g, '.') + '로 바꿨어요');
    });

    $('#saveSupabaseBtn').addEventListener('click', saveSupabaseSettings);
    document.addEventListener('click', function (e) {
      var go = e.target.closest('[data-goto]');
      if (go) switchTab(go.dataset.goto);
    });
    $('#resetBtn').addEventListener('click', resetLocal);
    $('#shareBtn').addEventListener('click', shareApp);
    $('#replyBtn').addEventListener('click', function () { sendLove({ closePopup: true }); });
    $('#cheerMoreBtn').addEventListener('click', function () {
      closeOverlay('cheerModal');
      sendLove();
    });

    $$('[data-close]').forEach(function (b) {
      b.addEventListener('click', function () { closeOverlay(b.dataset.close); });
    });
    $$('.overlay').forEach(function (o) {
      o.addEventListener('click', function (e) {
        if (e.target === o && o.id !== 'whoModal') closeOverlay(o.id);
      });
    });
    $$('.lounge-item').forEach(function (b) {
      b.addEventListener('click', function () {
        var act = b.dataset.lounge;
        closeOverlay('loungeModal');
        if (act === 'love') sendLove();
        else if (act === 'notes') { switchTab('notes'); setTimeout(function () { $('#noteInput').focus(); }, 260); }
        else if (act === 'anniv') switchTab('anniv');
        else if (act === 'share') shareApp();
      });
    });

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && state.mode === 'live' && Date.now() - state.lastLoad > 60000) {
        state.lastLoad = Date.now();
        loadRemoteToday().then(function () { renderHome(); });
      }
    });

    setInterval(function () { renderHome(); }, 30000);
  }

  async function boot() {
    bind();
    renderAll();
    setMode('test');

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js?v=8').catch(function (e) { console.warn('SW 등록 실패', e); });
    }

    if (!settings.me) openWho();

    // 먼저 이 폰의 기록으로 바로 그려 두고, LIVE 연결은 뒤에서 시도한다.
    await loadLocal();
    state.lastLoad = Date.now();
    if (settings.supabaseUrl && settings.supabaseKey) {
      initRemote(false);
    }
  }

  boot();
})();
