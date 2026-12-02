/* cards.js —— 卡密页（筛选 / 搜索 / 分页 / 解绑 / 禁用启用 / 统计浮层 / 单卡详情） */
(function (global) {
  'use strict';

  var A = global.A;
  var UI = global.UI;
  A.screens = A.screens || {};

  var USE_NAME = ['全部', '未使用', '已使用'];
  var USE_VAL = ['', '0', '1'];
  var EXP_NAME = ['全部', '未到期', '已到期'];
  var EXP_VAL = ['', 'no', 'yes'];
  var DIS_NAME = ['全部', '未禁用', '已禁用'];
  var DIS_VAL = ['', '0', '1'];

  var COLOR = {
    brand: '#2f6bff', ok: '#16a34a', danger: '#e5484d', low: '#9ca3af',
    mid: '#6b7280', ink: '#1b1f26', amber: '#f59e0b'
  };

  A.screens.cards = function () {
    var host = UI.el('div');
    host.style.cssText = 'height:100%;display:flex;flex-direction:column;';

    /* ---------- 筛选 ---------- */
    var filters = UI.el('div', 'filters');
    var fUse = chip();
    var fExp = chip();
    var fDis = chip();
    filters.appendChild(fUse);
    filters.appendChild(fExp);
    filters.appendChild(fDis);
    host.appendChild(filters);

    function chip() {
      var c = UI.el('div', 'chip');
      var t = UI.el('span');
      c.appendChild(t);
      c.appendChild(UI.el('span', 'tri', '▾'));
      c.__text = t;
      return c;
    }

    var info = UI.el('div', 'listinfo');
    host.appendChild(info);

    var list = UI.el('div', 'list');
    list.style.cssText = 'flex:1 1 auto;overflow-y:auto;-webkit-overflow-scrolling:touch;min-height:0;';
    host.appendChild(list);

    /* ---------- 底部搜索 ---------- */
    var bar = UI.el('div', 'searchbar');
    var wrapbox = UI.el('div', 'wrapbox');
    var kw = UI.el('input');
    kw.placeholder = '搜卡号';
    wrapbox.appendChild(kw);
    var btnPaste = UI.el('div', 'chip paste', '粘贴');
    wrapbox.appendChild(btnPaste);
    bar.appendChild(wrapbox);
    var btnSearch = UI.el('div', 'chip search', '搜索');
    bar.appendChild(btnSearch);

    /* ---------- 底部把手（统计） ---------- */
    var handle = UI.el('div', 'handle');
    handle.setAttribute('data-t', 'stats-handle');
    var handleBar = UI.el('div', 'bar');
    handle.appendChild(handleBar);

    // 安卓 SwipeUpArea：搜索条 + 灰条这一整块，任意位置往上滑都弹统计
    var bottomZone = UI.el('div', 'bottomzone');
    bottomZone.appendChild(bar);
    bottomZone.appendChild(handle);
    host.appendChild(bottomZone);

    (function () {
      var sy = 0;
      var sx = 0;
      var fired = false;
      function onStart(ev) {
        var t = ev.touches ? ev.touches[0] : ev;
        sy = t.clientY;
        sx = t.clientX;
        fired = false;
      }
      function onMove(ev) {
        if (fired) return;
        var t = ev.touches ? ev.touches[0] : ev;
        var dy = sy - t.clientY;              // 上滑为正
        var dx = Math.abs(t.clientX - sx);
        if (dy > 16 && dy > dx) {
          fired = true;
          showStats();
        }
      }
      bottomZone.addEventListener('touchstart', onStart, { passive: true });
      bottomZone.addEventListener('touchmove', onMove, { passive: true });
      bottomZone.addEventListener('mousedown', onStart);
      bottomZone.addEventListener('mousemove', onMove);
    })();

    /* ---------- 状态 ---------- */
    var iUse = 0;
    var iExp = 0;
    var iDis = 0;
    var page = 1;
    var pages = 1;
    var items = [];
    var loading = false;
    var keyword = '';
    var detailMode = false;

    updateChips();

    function updateChips() {
      fUse.__text.textContent = '使用：' + USE_NAME[iUse];
      fExp.__text.textContent = '到期：' + EXP_NAME[iExp];
      fDis.__text.textContent = '禁用：' + DIS_NAME[iDis];
    }

    fUse.setAttribute('data-t', 'f-use');
    fExp.setAttribute('data-t', 'f-exp');
    fDis.setAttribute('data-t', 'f-dis');
    kw.setAttribute('data-t', 'kw');
    btnSearch.setAttribute('data-t', 'search');
    btnPaste.setAttribute('data-t', 'paste');

    // 跟制卡页数量/时长一样：下拉贴在胶囊下沿展开（不是屏幕底部的选择器）
    fUse.onclick = function () {
      UI.dropdown(fUse, USE_NAME, iUse, function (i) {
        if (i === iUse) return;
        iUse = i;
        updateChips();
        load(true);
      });
    };
    fExp.onclick = function () {
      UI.dropdown(fExp, EXP_NAME, iExp, function (i) {
        if (i === iExp) return;
        iExp = i;
        updateChips();
        load(true);
      });
    };
    fDis.onclick = function () {
      UI.dropdown(fDis, DIS_NAME, iDis, function (i) {
        if (i === iDis) return;
        iDis = i;
        updateChips();
        load(true);
      });
    };

    /* ---------- 载入 ---------- */

    async function load(reset) {
      if (loading) return;
      var appid = A.Ses.curApp();
      if (!appid) {
        info.textContent = '还没有选应用，去「我的」页选一个应用';
        items = [];
        render();
        return;
      }
      if (reset) page = 1;
      loading = true;
      keyword = kw.value.trim();

      var st = USE_VAL[iUse];
      var ex = EXP_VAL[iExp];
      var dis = DIS_VAL[iDis];
      var curPage = page;

      var r;
      try {
        r = await A.repo.cards(appid, curPage, 20, keyword, st, ex, dis);
      } catch (e) {
        r = A.mkResp(-1, '加载失败：' + e);
      }
      loading = false;

      if (!r.ok()) {
        items = [];
        render();
        info.textContent = r.msg || '加载失败';
        return;
      }

      pages = r.pages(1);
      if (!pages || pages < 1) pages = 1;
      var rows = r.rows();
      var total = r.count(0);
      if (total <= 0) total = rows.length;

      var kept = [];
      rows.forEach(function (row) {
        var off = A.isOff(row);
        if (dis === '1' && !off) return;
        if (dis === '0' && off) return;
        kept.push(row);
      });

      items = reset ? kept : items.concat(kept);
      detailMode = items.length === 1 && keyword.length === 13;

      render();
      if (!items.length) {
        info.textContent = '没有数据';
      } else {
        info.textContent = '共 ' + total + ' 条　已加载 ' + items.length + ' 条　第 ' + curPage + '/' + pages + ' 页';
      }
    }

    /* ---------- 列表渲染 ---------- */

    function cardTypeName(row) {
      var t = A.toInt(A.J(row, 'time_type'), -1);
      if (t < 0) return '';
      var s = A.Kinds.label(t);
      return s.length === 1 ? s + '卡' : s;
    }

    function bindText(row) {
      var raw = A.J3(row, 'machine_code', 'machineCode', 'machine_codes');
      if (!raw) {
        var num = A.J3(row, 'machine_code_num', 'bind_num', 'equipment_num');
        if (!num) return '—';
        return num === '0' ? '未绑定设备' : ('已绑定 ' + num + ' 台');
      }
      var n = 0;
      var t = raw.trim();
      if (t.charAt(0) === '[') {
        try {
          var arr = JSON.parse(t);
          n = Array.isArray(arr) ? arr.length : 0;
        } catch (e) { n = 0; }
      } else if (t && t !== 'null' && t !== '0') {
        t.split(',').forEach(function (seg) { if (seg.trim()) n++; });
      }
      return n === 0 ? '未绑定设备' : ('已绑定 ' + n + ' 台');
    }

    function render() {
      UI.clear(list);
      if (detailMode && items.length === 1) {
        list.appendChild(detailCard(items[0]));
        return;
      }
      items.forEach(function (row) {
        list.appendChild(itemCard(row));
      });
    }

    function itemCard(row) {
      var card = A.J(row, 'card');
      var off = A.isOff(row);
      var endRaw = A.J3(row, 'expire_time', 'endtime', 'end_time');
      var never = !endRaw || endRaw === '0';
      var expired = !never && A.fmt.past(endRaw);
      var createRaw = A.J3(row, 'addtime', 'create_time', 'createtime');

      var actRaw = A.J3(row, 'acttime', 'active_time', 'activeTime');
      if (!actRaw || actRaw === '0') actRaw = A.J(row, 'usetime');
      if (!actRaw || actRaw === '0') actRaw = A.J(row, 'begin_time');
      if ((!actRaw || actRaw === '0') && !never) actRaw = createRaw;

      var forever = A.J(row, 'time_type') === '6';

      var wrap = UI.el('div', 'card item');
      var body = UI.el('div', 'body');
      var left = UI.el('div', 'col grow');
      left.style.minWidth = '0';

      var top = UI.el('div', 'top');
      var num = UI.el('span', 'num', card || '—');
      top.appendChild(num);
      var kind = cardTypeName(row);
      if (kind) top.appendChild(UI.el('span', 'tag kind', kind));
      top.appendChild(UI.el('span', 'born', '生成 ' + A.fmt.shortTime(createRaw)));
      left.appendChild(top);

      var cols = UI.el('div', 'cols');
      var c1 = UI.el('div');
      c1.appendChild(UI.el('div', 'lb', '激活'));
      var v1 = UI.el('div', 'vl', A.fmt.time(actRaw));
      if (never) v1.style.color = COLOR.low;
      c1.appendChild(v1);
      var st1 = UI.el('div', 'st', never ? '未使用' : (expired ? '已到期' : '使用中'));
      st1.style.color = never ? COLOR.brand : (expired ? COLOR.danger : COLOR.ok);
      c1.appendChild(st1);
      cols.appendChild(c1);

      var c2 = UI.el('div');
      c2.appendChild(UI.el('div', 'lb', '到期'));
      var v2 = UI.el('div', 'vl', never ? '—' : (forever ? '9999-12-30 00:00' : A.fmt.time(endRaw)));
      v2.style.color = expired ? COLOR.danger : (never ? COLOR.low : COLOR.ok);
      c2.appendChild(v2);
      var st2 = UI.el('div', 'st', off ? '已禁用' : '未禁用');
      st2.style.color = off ? COLOR.danger : COLOR.ok;
      c2.appendChild(st2);
      cols.appendChild(c2);
      left.appendChild(cols);

      var remarks = A.J(row, 'remarks');
      if (remarks) left.appendChild(UI.el('div', 'remark', remarks));

      body.appendChild(left);

      var acts = UI.el('div', 'acts');
      var btnToggle = UI.el('div', 'chip', off ? '启用' : '禁用');
      var btnUnbind = UI.el('div', 'chip', '解绑');
      if (never) btnUnbind.style.color = COLOR.low;
      acts.appendChild(btnToggle);
      acts.appendChild(btnUnbind);
      body.appendChild(acts);
      wrap.appendChild(body);

      btnToggle.onclick = function (ev) {
        ev.stopPropagation();
        confirmToggle(row);
      };
      btnUnbind.onclick = function (ev) {
        ev.stopPropagation();
        if (never) {
          UI.toast('这张卡还没使用（客户端没用过），不需要解绑');
          return;
        }
        confirmUnbind(row);
      };
      UI.longPress(wrap, async function () {
        if (!card) return;
        var ok = await UI.copy(card);
        UI.toast(ok ? '已复制卡密：' + card : '复制失败');
      });
      return wrap;
    }

    function detailCard(row) {
      var card = A.J(row, 'card');
      var off = A.isOff(row);
      var endRaw = A.J3(row, 'expire_time', 'endtime', 'end_time');
      var never = !endRaw || endRaw === '0';
      var expired = !never && A.fmt.past(endRaw);
      var permanent = A.J(row, 'time_type') === '6';

      var wrap = UI.el('div', 'card item detail');
      var box = UI.el('div');
      box.style.padding = '14px';

      var top = UI.el('div', 'dtop');
      top.appendChild(UI.el('div', 'dnum', card || '—'));
      var kind = cardTypeName(row);
      if (kind) top.appendChild(UI.el('span', 'tag', kind));
      box.appendChild(top);
      box.appendChild(UI.el('div', 'hr'));

      function kv(k, v, color) {
        var rowEl = UI.el('div', 'kv');
        rowEl.appendChild(UI.el('div', 'k', k));
        var val = UI.el('div', 'v', v === '' || v === null || v === undefined ? '—' : v);
        if (color) val.style.color = color;
        rowEl.appendChild(val);
        box.appendChild(rowEl);
        return val;
      }

      kv('使用状态', never ? '未使用' : (expired ? '已到期' : '使用中'),
        expired ? COLOR.danger : (never ? COLOR.brand : COLOR.ok));
      kv('禁用状态', off ? '已禁用' : '未禁用', off ? COLOR.danger : COLOR.ok);
      var bindV = kv('设备绑定', bindText(row));
      var createRaw = A.J3(row, 'addtime', 'create_time', 'createtime');
      var useRaw = A.J3(row, 'usetime', 'use_time', 'begin_time');
      var unRaw = A.J3(row, 'last_unbinding_time', 'unbinding_time', 'self_service_unbinding_time');
      kv('生成时间', A.fmt.time(createRaw));
      kv('激活时间', A.fmt.time(useRaw));
      kv('到期时间', permanent ? '9999-12-30 00:00' : A.fmt.time(endRaw));
      var unWrap = kv('上次解绑', (!unRaw || unRaw === '0') ? '从未解绑' : A.fmt.time(unRaw));

      var acts = UI.el('div', 'dacts');
      var btnToggle = UI.el('button', 'btn ghost', off ? '启用' : '禁用');
      var btnUnbind = UI.el('button', 'btn ghost', '解绑');
      acts.appendChild(btnToggle);
      acts.appendChild(btnUnbind);
      box.appendChild(acts);
      wrap.appendChild(box);

      // 安卓：详情页（搜索到的单卡）点了直接执行，不弹确认框；列表卡片才弹
      btnToggle.onclick = function () {
        runOp(function () { return A.repo.toggleDisable(card, A.J(row, 'id'), !off); });
      };
      btnUnbind.onclick = function () {
        if (never) {
          UI.toast('这张卡还没使用（客户端没用过），不需要解绑');
          return;
        }
        runOp(function () { return A.repo.unbind(card, A.J(row, 'id')); });
      };

      /* 单卡详情：再拉一次，补齐设备绑定 / 上次解绑 */
      (async function () {
        var appid = A.Ses.curApp();
        var id = A.J(row, 'id');
        if (!appid || !id) return;
        var r = await A.repo.cardInfo(appid, id);
        var d = r.ok() ? r.data() : null;
        if (!d) return;
        var bind = bindText(d);
        if (bind && bind !== '—') bindV.textContent = bind;
        var un = A.J3(d, 'last_unbinding_time', 'unbinding_time', 'self_service_unbinding_time');
        unWrap.textContent = (!un || un === '0') ? '从未解绑' : A.fmt.time(un);
      })();

      UI.longPress(wrap, async function () {
        if (!card) return;
        var ok = await UI.copy(card);
        UI.toast(ok ? '已复制卡密：' + card : '复制失败');
      });
      return wrap;
    }

    /* ---------- 操作 ---------- */

    async function runOp(fn) {
      var r;
      try {
        r = await fn();
      } catch (e) {
        r = A.mkResp(-1, '操作失败：' + e);
      }
      var msg = r.msg || (r.ok() ? '操作成功' : '操作失败');
      UI.toast(msg);
      if (r.ok()) load(true);
    }

    async function confirmUnbind(row) {
      var card = A.J(row, 'card');
      var endRaw = A.J3(row, 'expire_time', 'endtime', 'end_time');
      if (!endRaw || endRaw === '0') {
        UI.toast('未使用的卡不需要解绑');
        return;
      }
      var yes = await UI.confirm('解绑这张卡？', card);
      if (!yes) return;
      runOp(function () { return A.repo.unbind(card, A.J(row, 'id')); });
    }

    async function confirmToggle(row) {
      var card = A.J(row, 'card');
      var off = A.isOff(row);
      var yes = await UI.confirm((off ? '启用' : '禁用') + ' 这张卡？', card);
      if (!yes) return;
      runOp(function () { return A.repo.toggleDisable(card, A.J(row, 'id'), !off); });
    }

    /* ---------- 统计浮层 ---------- */

    /* ---------------- 统计浮层（带缓存，安卓 stats_<appid>） ---------------- */

    function statsKey(appid) { return 'stats_' + appid; }

    function readStats(appid) {
      try {
        var raw = A.Prefs.get(statsKey(appid), '');
        if (!raw) return null;
        return typeof raw === 'string' ? JSON.parse(raw) : raw;
      } catch (e) {
        return null;
      }
    }

    function writeStats(appid, payload) {
      try {
        A.Prefs.set(statsKey(appid), JSON.stringify(payload));
      } catch (e) { /* ignore */ }
    }

    async function showStats() {
      var appid = A.Ses.curApp();
      if (!appid) { UI.toast('还没选应用'); return; }

      var body = UI.el('div');
      var rangeLine = UI.el('div', 'stats-range', '统计中…');
      body.appendChild(rangeLine);

      var row = UI.el('div', 'stats-row');
      function statBox(label, color) {
        var b = UI.el('div');
        var n = UI.el('div', 'n', '—');
        n.style.color = color;
        b.appendChild(n);
        b.appendChild(UI.el('div', 't', label));
        row.appendChild(b);
        return n;
      }
      var nUsed = statBox('已使用', COLOR.ok);
      var nAlive = statBox('未到期', COLOR.brand);
      var nExp = statBox('已到期', COLOR.amber);
      body.appendChild(row);

      var table = UI.el('div', 'stats-table');
      var th = UI.el('div', 'th');
      ['卡密类型', '未到期', '已到期', '总数量'].forEach(function (t) {
        th.appendChild(UI.el('span', '', t));
      });
      table.appendChild(th);
      var rowsBox = UI.el('div', 'body');       // sheet_stats 里 ScrollView 固定 250dp
      table.appendChild(rowsBox);
      body.appendChild(table);

      var appLine = UI.el('div', 'stats-app');
      body.appendChild(appLine);

      /** 把一份统计结果铺到浮层上（缓存的和最新的都走这里） */
      function fill(p, refreshing) {
        if (!p) return;
        var n = p.total || 0;
        rangeLine.textContent = refreshing ? '更新中…' : ('更新完成，共 ' + n + ' 条');
        nUsed.textContent = String(p.used || 0);
        nAlive.textContent = String(Math.max(0, n - (p.exp || 0)));
        nExp.textContent = String(p.exp || 0);
        appLine.textContent = '应用：' + (p.app || '通用');

        UI.clear(rowsBox);
        A.Kinds.TYPES.forEach(function (t) {
          if (A.hiddenFlag(p.hide, t)) return;
          var tot = (p.t && p.t[t]) || 0;
          var exp = (p.x && p.x[t]) || 0;
          if (!tot) return;
          var tr = UI.el('div', 'tr');
          tr.appendChild(UI.el('span', '', A.Kinds.label(t)));
          var s1 = UI.el('span', '', String(Math.max(0, tot - exp)));
          s1.style.color = COLOR.ok;
          tr.appendChild(s1);
          var s2 = UI.el('span', '', String(exp));
          s2.style.color = COLOR.danger;
          tr.appendChild(s2);
          var s3 = UI.el('span', '', String(tot));
          s3.style.color = COLOR.brand;
          tr.appendChild(s3);
          rowsBox.appendChild(tr);
        });
      }

      // 先拿上次的缓存铺满，标题写「更新中…」（安卓 statsCacheGet）
      var cached = readStats(appid);
      if (cached) fill(cached, true);

      // 安卓 sheet_stats 只有标题 + ✕，没有底部按钮，这里保持一致
      UI.sheet({
        title: '全部数据',
        body: body
      });

      var all = [];
      var total = 0;
      try {
        var r = await A.repo.cardPage(appid, 1, -1);
        all = r.rows();
        total = r.count(all.length);
        if (!all.length) {
          var r2 = await A.repo.cardPage(appid, 1, 500);
          all = r2.rows();
          total = r2.count(all.length);
        }
      } catch (e) {
        all = [];
      }

      var nowSec = Math.floor(Date.now() / 1000);
      var used = 0;
      var expired = 0;
      var typeTotal = {};
      var typeUsed = {};
      var typeExp = {};

      all.forEach(function (o) {
        var t = A.toInt(A.J(o, 'time_type'), -1);
        var isUsed = A.J(o, 'status') === '1';
        var end = Number(A.J3(o, 'expire_time', 'endtime', 'end_time'));
        var isExp = isUsed && isFinite(end) && end > 0 && end < nowSec;
        if (isUsed) used++;
        if (isExp) expired++;
        if (t >= 0) {
          typeTotal[t] = (typeTotal[t] || 0) + 1;
          if (isUsed) typeUsed[t] = (typeUsed[t] || 0) + 1;
          if (isExp) typeExp[t] = (typeExp[t] || 0) + 1;
        }
      });

      var hide = null;
      var appName = '通用';
      try {
        var cfg = await A.repo.appData(appid);
        var d = cfg.data();
        hide = d && d.agent_config ? d.agent_config.hide_show_config : null;
        var nm = A.store.appName(appid);
        if (nm) appName = nm;
      } catch (e) { /* ignore */ }

      var payload = {
        total: total > 0 ? total : all.length,
        used: used,
        exp: expired,
        app: appName,
        t: typeTotal,
        u: typeUsed,
        x: typeExp,
        hide: hide
      };
      fill(payload, false);        // 更新完成，共 N 条
      writeStats(appid, payload);  // 写回缓存
    }

    handle.onclick = function () { showStats(); };

    var touchY = 0;
    handle.addEventListener('touchstart', function (ev) {
      touchY = ev.touches.length ? ev.touches[0].clientY : 0;
    }, { passive: true });
    handle.addEventListener('touchend', function (ev) {
      var y = ev.changedTouches && ev.changedTouches.length ? ev.changedTouches[0].clientY : touchY;
      if (touchY - y > 8) showStats();
    }, { passive: true });

    /* ---------- 搜索 / 粘贴 ---------- */

    var searchTimer = null;
    kw.addEventListener('input', function () {
      if (searchTimer) clearTimeout(searchTimer);
      searchTimer = setTimeout(function () {
        if (loading) return;
        load(true);
      }, 700);
    });

    btnSearch.onclick = function () { load(true); };

    btnPaste.onclick = async function () {
      var text = await UI.paste();
      if (!text) { UI.toast('剪贴板是空的'); return; }
      kw.value = text.trim();
      load(true);
    };

    /* ---------- 翻页 ---------- */

    list.addEventListener('scroll', function () {
      if (loading || page >= pages) return;
      var rest = list.scrollHeight - list.scrollTop - list.clientHeight;
      if (rest < 80) {
        page = page + 1;
        load(false);
      }
    });

    async function onShow() {
      await load(true);
    }

    return { el: host, onShow: onShow };
  };
})(window);
