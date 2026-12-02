/* gen.js —— 制卡页（应用公告 / 快捷制卡 / 类型 / 单价 / 备注 / 提交 / 价格卡） */
(function (global) {
  'use strict';

  var A = global.A;
  var UI = global.UI;
  A.screens = A.screens || {};

  A.screens.gen = function () {
    var Kinds = A.Kinds;

    var el = UI.el('div', 'screen white');

    el.appendChild(UI.el('div', 'section-title', '应用公告'));
    // 公告：站点的 notice 是「标题 + 链接」成对出现的，跟安卓一样做成一张卡里的若干组
    var noticeCard = UI.el('div', 'notice-card');
    var noticePlain = UI.el('div', 'notice-empty');
    el.appendChild(noticeCard);
    el.appendChild(noticePlain);

    el.appendChild(UI.el('div', 'section-title slim', '快捷制卡'));
    var appsub = UI.el('div', 'appsub', '当前应用：（未选择）');
    el.appendChild(appsub);

    /* 数量：左边 56dp 手输，右边空白/箭头点开下拉 */
    var rowNum = UI.el('div', 'field');
    rowNum.appendChild(UI.el('label', '', '数量'));
    var boxNum = UI.el('div', 'box num');
    boxNum.setAttribute('data-t', 'num');
    var etNum = UI.el('input', 'numin');
    etNum.value = '1';
    etNum.setAttribute('inputmode', 'numeric');
    etNum.setAttribute('maxlength', '6');
    boxNum.appendChild(etNum);
    boxNum.appendChild(UI.el('div', 'sep'));
    var tapNum = UI.el('div', 'tap');
    boxNum.appendChild(tapNum);
    boxNum.appendChild(UI.el('div', 'chev', '▾'));
    rowNum.appendChild(boxNum);
    el.appendChild(rowNum);
    el.appendChild(UI.el('div', 'divider'));

    /* 时长 + 单位：结构跟数量格一样 */
    var rowVal = UI.el('div', 'field');
    rowVal.appendChild(UI.el('label', '', '时长'));
    var boxVal = UI.el('div', 'box num');
    boxVal.setAttribute('data-t', 'val');
    var etVal = UI.el('input', 'numin');
    etVal.value = '1';
    etVal.setAttribute('inputmode', 'numeric');
    etVal.setAttribute('maxlength', '6');
    boxVal.appendChild(etVal);
    boxVal.appendChild(UI.el('div', 'sep'));
    var tapVal = UI.el('div', 'tap');
    boxVal.appendChild(tapVal);
    boxVal.appendChild(UI.el('div', 'chev', '▾'));
    rowVal.appendChild(boxVal);

    var boxUnit = UI.el('div', 'box unit');
    boxUnit.setAttribute('data-t', 'unit');
    var tvUnit = UI.el('span', 'tvunit', '小时');
    boxUnit.appendChild(tvUnit);
    boxUnit.appendChild(UI.el('div', 'sep'));
    var tapUnit = UI.el('div', 'tap');
    boxUnit.appendChild(tapUnit);
    boxUnit.appendChild(UI.el('div', 'chev', '▾'));
    rowVal.appendChild(boxUnit);
    el.appendChild(rowVal);
    el.appendChild(UI.el('div', 'divider'));

    /* 类型（gen.xml：padding 16/16/8/2，label 与单选块顶部对齐） */
    var rowType = UI.el('div', 'field');
    rowType.style.cssText = 'align-items:flex-start;padding:8px 16px 2px;';
    var labType = UI.el('label', '', '类型');
    labType.style.paddingTop = '3px';
    rowType.appendChild(labType);
    var types = UI.el('div', 'types');
    rowType.appendChild(types);
    el.appendChild(rowType);
    el.appendChild(UI.el('div', 'divider'));

    var priceLine = UI.el('div', 'price-line', '单价：—');
    el.appendChild(priceLine);

    /* 备注 */
    var rowRemark = UI.el('div', 'field');
    rowRemark.appendChild(UI.el('label', '', '备注'));
    var remark = UI.el('input', 'boxed');
    remark.setAttribute('data-t', 'remark');
    remark.placeholder = '输入本次生成的卡密批次备注(选填)';
    remark.style.height = '40px';
    rowRemark.appendChild(remark);
    el.appendChild(rowRemark);
    el.appendChild(UI.el('div', 'divider'));

    /* 提交 */
    var submit = UI.el('div', 'submit', '提交生成');
    submit.setAttribute('data-t', 'issue');
    el.appendChild(submit);
    el.appendChild(UI.el('div', 'gen-hint', '生成的卡密会弹窗展示，可一键复制'));
    var genTip = UI.el('div', 'gen-tip');
    el.appendChild(genTip);

    /* 价格卡 */
    var priceCard = UI.el('div', 'card pricecard hidden');
    var pcHd = UI.el('div', 'hd');
    pcHd.appendChild(UI.el('b', '', '我的卡密价格'));
    var pcApp = UI.el('span');
    pcHd.appendChild(pcApp);
    priceCard.appendChild(pcHd);
    var pcRows = UI.el('div');
    priceCard.appendChild(pcRows);
    el.appendChild(priceCard);

    /* ---------------- 状态 ---------------- */

    var appIds = [];
    var appNames = [];
    var visible = [];
    var priceMap = {};
    var selType = 1;
    var started = false;
    var issuing = false;

    function moneyShort(v) { return A.fmt.moneyShort(v); }

    function setTip(msg) { genTip.textContent = msg || ''; }

    function typeLabel(type) {
      var s = Kinds.label(type);
      return s.length === 1 ? s + '卡' : s;
    }

    /* ---------------- 渲染 ---------------- */

    /** 还没数据时先摆个骨架（安卓 showSkeleton：公告卡和类型区各一行「加载中…」） */
    function showSkeleton() {
      UI.clear(noticeCard);
      UI.clear(noticePlain);
      noticePlain.classList.add('hidden');
      noticeCard.classList.remove('hidden');
      var t = UI.el('div', '', '加载中…');
      t.style.cssText = 'font-size:13px;color:#6b7280;text-align:center;padding:14px 0;';
      noticeCard.appendChild(t);

      UI.clear(types);
      var t2 = UI.el('div', '', '加载中…');
      t2.style.cssText = 'font-size:13px;color:#6b7280;text-align:center;padding:14px 0;flex:1 1 auto;';
      types.appendChild(t2);
      priceLine.textContent = '单价：—';
    }

    /** 冷启动第一帧：有缓存就先渲染，没有就骨架屏（不等网络） */
    function boot() {
      A.store.seed();
      updateAppSub();
      var cur = A.Ses.curApp();
      if (cur) {
        var cached = readCache(cur);
        if (cached) { applyData(cached); return; }
      }
      showSkeleton();
    }

    function renderTypes() {
      UI.clear(types);
      visible.forEach(function (type) {
        var cell = UI.el('div', 't' + (type === selType ? ' on' : ''));
        cell.appendChild(UI.el('i'));
        cell.appendChild(UI.el('span', '', Kinds.label(type)));
        cell.onclick = function () {
          if (type === selType) return;
          applyType(type);
        };
        types.appendChild(cell);
      });
      tvUnit.textContent = Kinds.label(selType);
      showPrice();
    }

    function showPrice() {
      var p = priceMap[String(selType)];
      if (p === undefined || p === null || String(p).length === 0) {
        priceLine.textContent = '单价：—';
      } else {
        priceLine.textContent = '单价：¥' + A.fmt.money(p) + ' / ' + Kinds.label(selType);
      }
    }

    function renderPriceCard() {
      UI.clear(pcRows);
      var cur = A.Ses.curApp();
      var nm = '';
      var idx = appIds.indexOf(cur);
      if (idx >= 0) nm = appNames[idx];
      pcApp.textContent = nm;

      if (!visible.length) {
        priceCard.classList.add('hidden');
        return;
      }
      priceCard.classList.remove('hidden');

      var max = 0;
      visible.forEach(function (t) {
        var v = Number(priceMap[String(t)]);
        if (isFinite(v) && v > max) max = v;
      });

      visible.forEach(function (t) {
        var raw = priceMap[String(t)];
        var has = raw !== undefined && raw !== null && String(raw).length > 0;
        var val = Number(raw);
        var line = UI.el('div', 'line');
        line.appendChild(UI.el('div', 'nm', typeLabel(t)));
        var track = UI.el('div', 'track');
        var fill = UI.el('div', 'fill');
        var pct = 0;
        if (has && isFinite(val) && max > 0) {
          pct = val / max;
          if (pct < 0.02) pct = 0.02;
          if (pct > 1) pct = 1;
        }
        fill.style.width = (pct * 100).toFixed(1) + '%';
        track.appendChild(fill);
        line.appendChild(track);
        line.appendChild(UI.el('div', 'val', has && isFinite(val) ? ('¥ ' + moneyShort(val)) : '—'));
        pcRows.appendChild(line);
      });
    }

    function applyType(type) {
      selType = type;
      renderTypes();
      tvUnit.textContent = Kinds.label(type);
      etVal.value = '1';
    }

    function updateAppSub() {
      var cur = A.Ses.curApp();
      var idx = appIds.indexOf(cur);
      var nm = idx >= 0 ? appNames[idx] : A.store.appName(cur);
      appsub.textContent = '当前应用：' + (nm ? nm : '（未选择）') + '  #' + (cur || '-');
    }

    /* ---------------- 数据 ---------------- */

    async function loadApps() {
      setTip('');
      var list = await A.store.loadApps(true);
      appIds = list.map(function (x) { return x.id; });
      appNames = list.map(function (x) { return x.name; });
      if (!appIds.length) {
        setTip('这个账号还没有可用应用');
        return;
      }
      var cur = A.Ses.curApp();
      if (!cur || appIds.indexOf(cur) < 0) A.Ses.setCurApp(appIds[0]);
      updateAppSub();
      await loadAppData(A.Ses.curApp());
    }

    /** 把一份 appdata 渲染出来（网络拿到的、或上次缓存的，都走这里） */
    function applyData(d) {
      priceMap = {};
      visible = [];
      var cfg = d && d.agent_config ? d.agent_config : null;
      var my = d && d.my_authority_config ? d.my_authority_config : null;

      if (d) {
        renderNotice(A.J(cfg, 'notice'));

        putPrices(cfg ? cfg.price : null);
        putPrices(d.price);
        putPrices(my ? my.price : null);

        if (priceMap['6'] === undefined || priceMap['6'] === '') {
          var p6 = A.J(my, 'price_permanent');
          if (!p6) p6 = A.J(cfg, 'price_permanent');
          if (!p6) p6 = A.J(d, 'permanent_price');
          if (p6) priceMap['6'] = p6;
        }

        var acHide = cfg && cfg.hide_show_config ? cfg.hide_show_config : null;
        var mcHide = my && my.hide_show_config ? my.hide_show_config : null;
        Kinds.TYPES.forEach(function (t) {
          if (A.hiddenFlag(acHide, t)) return;
          if (A.hiddenFlag(mcHide, t)) return;
          visible.push(t);
        });
      }
      if (!visible.length) visible = Kinds.TYPES.slice(0);
      if (visible.indexOf(selType) < 0) selType = visible[0];

      renderTypes();
      renderPriceCard();
    }

    function cacheKey(appid) { return 'appdata_' + appid; }

    function readCache(appid) {
      try {
        var raw = A.Prefs.get(cacheKey(appid), '');
        if (!raw) return null;
        return typeof raw === 'string' ? JSON.parse(raw) : raw;
      } catch (e) {
        return null;
      }
    }

    async function loadAppData(appid) {
      updateAppSub();
      // 安卓 cacheGet：冷启动先用上次的数据把页面填满，再后台刷新
      var cached = readCache(appid);
      if (cached) applyData(cached);

      var r = await A.repo.appData(appid);
      if (r.ok() && r.data()) {
        applyData(r.data());
        try {
          A.Prefs.set(cacheKey(appid), JSON.stringify(r.data()));
        } catch (e) { /* ignore */ }
      } else if (!cached) {
        applyData(null);
      }
    }

    function putPrices(src) {
      if (!src || typeof src !== 'object') return;
      for (var k in src) {
        if (!Object.prototype.hasOwnProperty.call(src, k)) continue;
        var v = A.J(src, k);
        if (v) priceMap[k] = v;
      }
    }

    /* ---------------- 应用公告 ----------------
     * 站点的 notice 一般长这样（文字 + 链接成对出现）：
     *   Muv使用教程及下载地址
     *   https://ai.feishu.cn/wiki/xxx
     * 大白守护使用教程及下载地址
     *   https://ai.feishu.cn/wiki/yyy
     * 处理跟安卓一致：
     *   - 一张圆角卡里，每组「标题 + 链接」上下居中，组间一条细杠
     *   - 点一下 → 复制「标题 + 换行 + 链接」，提示「Muv已复制」这种
     *   - 长按   → 只复制链接，提示「链接已复制」
     *   - 没有配对的链接就整段原样显示
     */

    function isLinkLine(s) {
      s = String(s || '');
      return s.indexOf('http://') === 0 || s.indexOf('https://') === 0 || s.indexOf('www.') === 0;
    }

    /** 「Muv使用教程及下载地址」→「Muv」 */
    function noticeName(title) {
      var t = String(title || '').trim();
      var cut = t.indexOf('使用教程');
      if (cut <= 0) cut = t.indexOf('教程');
      if (cut <= 0) cut = t.indexOf('使用说明');
      if (cut <= 0) cut = t.indexOf('地址');
      var name = cut > 0 ? t.substring(0, cut) : t;
      return name.replace(/[：:]/g, '').trim();
    }

    function renderNotice(raw) {
      var text = String(raw || '').trim();
      UI.clear(noticeCard);
      UI.clear(noticePlain);
      noticeCard.classList.add('hidden');
      noticePlain.classList.add('hidden');
      if (!text) return;

      // 拆行 → 配成「标题 + 链接」
      var lines = text.split(/\r?\n/);
      var titles = [];
      var links = [];
      var pending = null;
      lines.forEach(function (raw2) {
        var ln = raw2.trim();
        if (!ln) return;
        if (isLinkLine(ln)) {
          titles.push(pending === null ? '' : pending);
          links.push(ln);
          pending = null;
        } else {
          if (pending !== null) {
            titles.push(pending);
            links.push('');
          }
          pending = ln;
        }
      });
      if (pending !== null) {
        titles.push(pending);
        links.push('');
      }

      var paired = false;
      for (var i = 0; i < links.length; i++) {
        if (links[i]) { paired = true; break; }
      }
      if (!paired) {
        noticePlain.textContent = text;
        noticePlain.classList.remove('hidden');
        return;
      }

      noticeCard.classList.remove('hidden');
      for (var k = 0; k < titles.length; k++) {
        buildNoticeRow(titles[k], links[k]);
        if (k < titles.length - 1) noticeCard.appendChild(UI.el('div', 'notice-hr'));
      }
    }

    function buildNoticeRow(title, link) {
      var row = UI.el('div', 'notice-row');
      if (title) row.appendChild(UI.el('div', 'nt', title));
      if (link) row.appendChild(UI.el('div', 'nl', link));

      var combo = (title ? title + '\n' : '') + link;
      var name = noticeName(title);

      // 对齐安卓 4.9.38 ScreenGen.renderNotice：
      // 单击 / 双击都不复制（用户明确不要），只有长按才复制「标题 + 换行 + 链接」整组。
      // UI.longPress 已经把长按之后浏览器补的那个 click 吞掉了，不会弹两次 toast。
      UI.longPress(row, async function () {
        var ok = await UI.copy(combo);
        if (!ok) { UI.toast('复制失败'); return; }
        UI.toast(name ? name + '已复制' : '已复制');
      });
      noticeCard.appendChild(row);
    }

    /* ---------------- 下拉 ---------------- */

    /* ---------------- 数量/时长：手输 + 贴控件下拉（照 4.9.38） ---------------- */

    var NUM_PRESETS = [1, 2, 3, 4, 5];

    function sanitizeDigits(str) {
      return String(str || '').replace(/[^0-9]/g, '');
    }

    function clampCount(str, max) {
      var v = parseInt(sanitizeDigits(str), 10);
      if (!isFinite(v) || v <= 0) return '1';
      if (max && v > max) return String(max);
      return String(v);
    }

    /** 手输的值排第一项，其余按前缀过滤 */
    function filteredNums(typed) {
      var list = [];
      var t = typed.trim();
      if (t.length > 0) {
        var isPreset = false;
        NUM_PRESETS.forEach(function (p) { if (String(p) === t) isPreset = true; });
        if (!isPreset) list.push(t);
      }
      NUM_PRESETS.forEach(function (p) {
        var v = String(p);
        if (t.length === 0 || v.indexOf(t) === 0 || v === t) list.push(v);
      });
      if (!list.length) {
        NUM_PRESETS.forEach(function (p) { list.push(String(p)); });
      }
      return list;
    }

    function showNumDropdown(box, input, max, showAll) {
      var typed = showAll ? '' : input.value.trim();
      var items = filteredNums(typed);
      var sel = items.indexOf(typed);
      if (sel < 0) sel = 0;
      UI.dropdown(box, items, sel, function (i) {
        input.value = items[i];
      });
    }

    function showUnitDropdown() {
      var types = visible.length ? visible : Kinds.TYPES.slice(0);
      var items = types.map(function (t) { return Kinds.label(t); });
      var sel = types.indexOf(selType);
      if (sel < 0) sel = 0;
      UI.dropdown(boxUnit, items, sel, function (i) {
        if (types[i] !== selType) applyType(types[i]);
      });
    }

    function bindNum(box, input, max) {
      input.addEventListener('focus', function () {
        setTimeout(function () {
          input.value = '';
          showNumDropdown(box, input, max);
        }, 0);
      });
      input.addEventListener('input', function () {
        var d = sanitizeDigits(input.value);
        if (max && d && parseInt(d, 10) > max) d = String(max);
        if (d !== input.value) input.value = d;
        showNumDropdown(box, input, max);
      });
      input.addEventListener('blur', function () {
        input.value = clampCount(input.value, max);
      });
      function openFromBox(ev) {
        if (ev.target === input) return;
        UI.closeDropdown();
        try { input.blur(); } catch (e) { /* ignore */ }
        showNumDropdown(box, input, max, true);
      }
      tapNum && box === boxNum ? (tapNum.onclick = openFromBox) : (tapVal.onclick = openFromBox);
      box.addEventListener('click', openFromBox);
    }

    bindNum(boxNum, etNum, 10);
    bindNum(boxVal, etVal, 0);
    [tapUnit, boxUnit].forEach(function (n) {
      if (!n) return;
      n.addEventListener('click', function (ev) {
        ev.stopPropagation();
        UI.closeDropdown();
        showUnitDropdown();
      });
    });

    /* ---------------- 提交 ---------------- */

    function resultDialog(qtyText, remarkText, batch, codes) {
      var body = UI.el('div');
      body.style.cssText = 'padding:10px 12px 0;';
      function line(k, v) {
        var row = UI.el('div', 'kvline');
        var kk = UI.el('div', 'k', k);
        kk.style.cssText = 'width:44px;flex:0 0 44px;';
        row.appendChild(kk);
        row.appendChild(UI.el('div', 'v', v === '' || v === null || v === undefined ? '—' : v));
        body.appendChild(row);
      }
      line('数量', qtyText);
      line('备注', remarkText);
      line('批次', batch);

      var codesRow = UI.el('div');
      codesRow.style.cssText = 'display:flex;margin-top:12px;';
      var lab = UI.el('div', '', '卡密');
      lab.style.cssText = 'width:44px;flex:0 0 44px;font-size:12px;color:#6b7280;padding-top:10px;';
      codesRow.appendChild(lab);
      var codeBox = UI.el('div', 'codes grow', codes || '—');
      codesRow.appendChild(codeBox);
      body.appendChild(codesRow);

      // 宽度跟安卓 Dlg.result 一致：屏宽 72%，最大 320
      UI.dialog({
        title: '卡密生成结果',
        body: body,
        bodyPad: false,
        width: UI.fitWidth(0.78, 320),
        ftPad: '14px 18px 18px',
        ftClass: 'gap10',
        buttons: [
          { label: '确定', cls: 'narrow' },
          {
            label: '一键复制卡密',
            primary: true,
            onClick: async function () {
              if (!codes) { UI.toast('没有卡密可复制'); return; }
              var ok = await UI.copy(codes);
              UI.closeOverlay();          // 跟安卓/PC 一样：复制完自动关
              UI.toast(ok ? '已复制 ' + codes.split('\n').length + ' 张卡密' : '复制失败');
            }
          }
        ]
      });
    }

    async function issue() {
      if (issuing) return;
      var appid = A.Ses.curApp();
      if (!appid) { setTip('还没有选应用'); return; }

      var num = parseInt(sanitizeDigits(etNum.value), 10);
      if (!isFinite(num) || num <= 0) { setTip('数量要填正整数'); return; }
      if (num > 10) { setTip('数量最多 10'); etNum.value = '10'; return; }
      var value = parseInt(sanitizeDigits(etVal.value), 10);
      if (!isFinite(value) || value <= 0) value = 1;

      var remarks = remark.value.trim();
      var type = selType;
      var key = Kinds.name(type);

      issuing = true;
      setTip('提交中…');
      submit.style.opacity = '.6';

      var r;
      try {
        r = await A.repo.addCard(appid, num, type, key, value, remarks);
      } catch (e) {
        r = A.mkResp(-1, '生成失败：' + e);
      }
      issuing = false;
      submit.style.opacity = '1';

      if (!r.ok()) {
        setTip(r.msg || '生成失败');
        return;
      }
      setTip('');

      var d = r.data();
      var arr = d && Array.isArray(d.cards) ? d.cards : A.deepArray(d);
      var codes = [];
      if (arr) {
        arr.forEach(function (o) {
          var card = '';
          if (o && typeof o === 'object') card = A.J(o, 'card');
          else if (o !== null && o !== undefined) card = String(o);
          if (card && card !== 'null') codes.push(card);
        });
      }
      var batch = A.J(d && d.batch ? d.batch : null, 'number');
      resultDialog(num + ' 张（' + value + ' ' + typeLabel(type) + '）', remarks, batch, codes.join('\n'));
    }

    submit.onclick = issue;
    UI.longPress(submit, function () {
      resultDialog('3 张（1 天卡）', '长按预览用的假备注', 'PREVIEW-6B0D465B2E8BE',
        'AAAA1111BBBB\nCCCC2222DDDD\nEEEE3333FFFF');
    });

    /* ---------------- 生命周期 ---------------- */

    async function onShow() {
      if (!started) {
        started = true;
        boot();                 // 先出缓存/骨架，再走网络
        await loadApps();
        return;
      }
      var id = A.Ses.curApp();
      if (id) await loadAppData(id);
    }

    return { el: el, onShow: onShow };
  };
})(window);
