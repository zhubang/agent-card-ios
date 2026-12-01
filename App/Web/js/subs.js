/* subs.js —— 子代页（列表 / 添加或修改 / 设置出卡价格 / 卡密充值） */
(function (global) {
  'use strict';

  var A = global.A;
  var UI = global.UI;
  A.screens = A.screens || {};

  A.screens.subs = function (onBack) {
    var Kinds = A.Kinds;

    var host = UI.el('div');
    host.style.cssText = 'height:100%;display:flex;flex-direction:column;background:#f4f6fb;';

    /* 顶部标题栏 */
    var head = UI.el('div', 'subhead');
    var back = UI.el('div', 'back', '‹');
    head.appendChild(back);
    head.appendChild(UI.el('b', '', '下级代理'));
    head.appendChild(UI.el('div', 'grow'));
    host.appendChild(head);

    /* 搜索 + 添加：subs.xml（paddingLeft/Right 10、paddingTop 10；输入框 h38、按钮 MiniBtn 68×32） */
    var searchRow = UI.el('div', 'sub-search');
    var kw = UI.el('input', '');
    kw.placeholder = '搜账号 / 昵称';
    kw.setAttribute('data-t', 'sub-kw');
    searchRow.appendChild(kw);
    var btnSearch = UI.el('div', 'chip', '搜索');
    btnSearch.setAttribute('data-t', 'sub-search');
    searchRow.appendChild(btnSearch);
    var btnAdd = UI.el('div', 'chip', '添加');
    btnAdd.setAttribute('data-t', 'sub-add');
    searchRow.appendChild(btnAdd);
    host.appendChild(searchRow);

    var info = UI.el('div', 'listinfo');
    host.appendChild(info);

    var list = UI.el('div', 'sub-list');
    list.style.cssText = 'flex:1 1 auto;overflow-y:auto;-webkit-overflow-scrolling:touch;min-height:0;';
    host.appendChild(list);

    /* 状态 */
    var appNames = [];
    var items = [];
    var page = 1;
    var pages = 1;
    var loading = false;
    var priceCache = {};
    var defPrice = null;
    var hideCfg = null;
    var cfgLoaded = false;

    back.onclick = function () { if (onBack) onBack(); };

    /* ---------------- 载入 ---------------- */

    async function loadAppNames() {
      if (appNames.length) return;
      var listRes = await A.store.loadApps();
      appNames = (listRes || []).map(function (x) { return x.name; });
    }

    function appText(count) {
      if (count === null || count === undefined || count === '') return '—';
      if (appNames.length === 1) return appNames[0];
      return count + ' 个';
    }

    async function load(reset) {
      if (loading) return;
      if (reset) page = 1;
      loading = true;
      var keyword = kw.value.trim();
      var appid = A.Ses.curApp();
      var curPage = page;

      var r;
      try {
        r = await A.repo.subs(curPage, 20, keyword, appid);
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

      items = reset ? rows : items.concat(rows);
      render();
      info.textContent = items.length
        ? ('共 ' + total + ' 条　已加载 ' + items.length + ' 条　第 ' + curPage + ' / ' + pages + ' 页')
        : '还没有子代';
    }

    /* ---------------- 价格预取 ---------------- */

    async function preloadPrice() {
      var appid = A.Ses.curApp();
      if (!appid) return;
      try {
        var c = await A.repo.appData(appid);
        var d = c.data();
        hideCfg = d && d.agent_config && d.agent_config.hide_show_config
          ? d.agent_config.hide_show_config : null;
        var def = null;
        var dr = await A.repo.subPriceDefault(appid);
        var dd = dr.data();
        if (dd && dd.price) def = dd.price;
        if ((!def || !Object.keys(def).length) && d) {
          var cfgPrice = d.agent_config ? d.agent_config.price : null;
          if (cfgPrice) def = cfgPrice;
          else if (d.price) def = d.price;
        }
        defPrice = def || {};
        var l = await A.repo.appSubs(appid, 1, 200);
        var rows = l.rows();
        priceCache = {};
        rows.forEach(function (o) {
          var ac = o.authority_config;
          var pr = ac && ac.price ? ac.price : null;
          if (pr) priceCache[A.J(o, 'agent_id')] = pr;
        });
        cfgLoaded = true;
      } catch (e) { /* ignore */ }
    }

    /* ---------------- 列表渲染 ---------------- */

    function render() {
      UI.clear(list);
      items.forEach(function (row) { list.appendChild(subItem(row)); });
    }

    function subItem(row) {
      var ai = row.agent_info || null;
      var account = A.J(row, 'account') || A.J(ai, 'account');
      var name = A.J(row, 'name') || A.J(ai, 'name');
      var qq = A.J(row, 'qq') || A.J(ai, 'qq');
      var money = A.J(row, 'money') || A.J(ai, 'money');
      var apps = A.J(row, 'app_binding_count');

      var cardEl = UI.el('div', 'card sub-item');
      var l1 = UI.el('div', 'l1');
      l1.appendChild(UI.el('div', 'nm', '昵称：' + (name || '—')));
      l1.appendChild(UI.el('div', 'money', money ? ('¥ ' + A.fmt.money(money)) : '¥ 0.00'));
      cardEl.appendChild(l1);

      var l2 = UI.el('div', 'l2');
      l2.appendChild(UI.el('span', '', '账号：' + (account || '—')));
      l2.appendChild(UI.el('span', '', 'QQ：' + (qq || '—')));
      var appsSpan = UI.el('span', 'r', '应用：' + appText(apps));
      l2.appendChild(appsSpan);
      cardEl.appendChild(l2);

      var l3 = UI.el('div', 'l3');
      var bEdit = UI.el('div', 'chip', '设置');
      var bPrice = UI.el('div', 'chip', '价格');
      var bRecharge = UI.el('div', 'chip', '充值');
      bEdit.setAttribute('data-t', 'sub-edit');
      bPrice.setAttribute('data-t', 'sub-price');
      bRecharge.setAttribute('data-t', 'sub-recharge');
      l3.appendChild(bEdit);
      l3.appendChild(bPrice);
      l3.appendChild(bRecharge);
      cardEl.appendChild(l3);

      bEdit.onclick = function () { editDialog(row); };
      bPrice.onclick = function () { priceDialog(row); };
      bRecharge.onclick = function () { rechargeDialog(row); };
      return cardEl;
    }

    /* ---------------- 添加 / 修改 ---------------- */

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

    async function editDialog(row) {
      var isNew = !row;
      var acc = A.repo.accOf(row);
      var name = A.repo.nameOf(row);
      var qq = row ? A.J(row, 'qq') : '';
      var title = isNew ? '添加子代' : ('修改子代（' + acc + '）');

      var vals = await UI.inputs(title, [
        { label: '账号', value: acc },
        { label: '昵称', value: name },
        { label: 'QQ', value: qq },
        { label: isNew ? '密码' : '密码（不改留空）', value: '', password: true }
      ]);
      if (!vals) return;

      var account = vals[0];
      var nm = vals[1];
      var q = vals[2];
      var pwd = vals[3];
      if (!account) { UI.toast('账号不能为空'); return; }
      if (!nm) { UI.toast('昵称不能为空'); return; }
      if (isNew && !pwd) { UI.toast('密码不能为空'); return; }

      if (isNew) {
        runOp(function () { return A.repo.addSub(account, pwd, nm, q); });
      } else {
        var id = A.repo.subId(row);
        runOp(function () { return A.repo.editSub(id, account, nm, q, pwd); });
      }
    }

    /* ---------------- 设置出卡价格 ---------------- */

    function priceLabel(type) {
      var lab = Kinds.label(type);
      return lab.indexOf('卡') >= 0 ? (lab + '价格') : (lab + '卡价格');
    }

    function priceVisible() {
      var out = [];
      Kinds.TYPES.forEach(function (t) {
        if (A.hiddenFlag(hideCfg, t)) return;
        out.push(t);
      });
      if (!out.length) out = Kinds.TYPES.slice(0);
      return out;
    }

    async function priceDialog(row) {
      var appid = A.Ses.curApp();
      if (!appid) { UI.toast('还没选应用，去「我的」页选一个'); return; }
      if (!cfgLoaded) {
        UI.toast('正在读价格…');
        await preloadPrice();
      }
      var subId = A.repo.subId(row);
      var acc = A.repo.accOf(row);
      var cur = priceCache[subId] || null;
      var visible = priceVisible();

      var defs = {};
      visible.forEach(function (t) {
        var d = defPrice ? defPrice[String(t)] : '';
        defs[t] = d === undefined || d === null ? '' : String(d);
      });

      var body = UI.el('div');
      var desc = UI.el('div', 'dlg-desc',
        '给子代「' + (acc || '?') + '」设置 ' + (A.store.appName(appid) || '通用') +
        ' 的出卡价格（灰字是默认价，填写才生效）');
      body.appendChild(desc);

      // 照 ScreenSubs 里的拼法：字段容器 padding 16/16/6，每块 marginTop 10，
      // 标题 12sp ink + 默认价 11sp low(ml8)，输入框 h38 marginTop 5 padding 10
      var fields = UI.el('div');
      fields.style.cssText = 'padding:6px 16px 0;';
      var inputs = [];
      visible.forEach(function (t, i) {
        var wrap = UI.el('div');
        if (i > 0) wrap.style.marginTop = '10px';
        var head = UI.el('div');
        head.style.cssText = 'display:flex;align-items:center;';
        var lab = UI.el('span', '', priceLabel(t));
        lab.style.cssText = 'font-size:12px;color:#1b1f26;';
        head.appendChild(lab);
        var note = UI.el('span', '', defs[t] ? defs[t] : '无默认价');
        note.style.cssText = 'font-size:11px;color:#9ca3af;margin-left:8px;';
        head.appendChild(note);
        wrap.appendChild(head);

        var inp = UI.el('input', 'boxed');
        inp.inputMode = 'decimal';
        inp.setAttribute('inputmode', 'decimal');
        inp.style.cssText = 'margin-top:5px;height:38px;padding:0 10px;';
        inp.placeholder = defs[t] || '';
        inp.value = cur && cur[String(t)] !== undefined ? String(cur[String(t)]) : '';
        wrap.appendChild(inp);
        inputs.push({ type: t, inp: inp, def: defs[t] });
        fields.appendChild(wrap);
      });
      body.appendChild(fields);

      UI.dialog({
        title: '设置出卡价格',
        hdLeft: true,
        body: body,
        bodyPad: false,
        bdPad: false,
        closable: true,
        width: UI.fitWidth(0.86, 380),
        ftPad: '10px 16px 14px',
        buttons: [
          {
            label: '按默认价补全',
            cls: 'text',
            keepOpen: true,
            onClick: function () {
              inputs.forEach(function (x) { x.inp.value = x.def || ''; });
              UI.toast('已按默认价补全');
            }
          },
          {
            label: '取消',
            cls: 'w76',
            onClick: function () { /* 关闭由 dialog 处理 */ }
          },
          {
            label: '保存',
            primary: true,
            cls: 'w86',
            onClick: function () {
              var price = {};
              var bad = null;
              inputs.forEach(function (x) {
                var v = x.inp.value.trim();
                if (!v) return;
                if (!isFinite(Number(v))) { if (!bad) bad = x; return; }
                price[String(x.type)] = v;
              });
              if (bad) {
                UI.toast(priceLabel(bad.type) + ' 不是数字：' + bad.inp.value.trim());
                return;
              }
              if (!Object.keys(price).length) { UI.toast('没填价格'); return; }
              runOp(async function () {
                var r = await A.repo.setSubPrice(subId, appid, price);
                if (r.ok()) priceCache[subId] = price;
                return r;
              });
            }
          }
        ]
      });
    }

    /* ---------------- 充值 ---------------- */

    function rechargeDialog(row) {
      var subId = A.repo.subId(row);
      var acc = A.repo.accOf(row);

      var body = UI.el('div');
      var sub = UI.el('div', 'dlg-sub', '给 ' + (acc || '?') + ' 充值');
      body.appendChild(sub);

      var l1 = UI.el('div');
      l1.style.cssText = 'display:flex;align-items:baseline;padding:12px 16px 0;';
      l1.appendChild(UI.el('span', '', '金额')).style.cssText = 'font-size:12px;color:#1b1f26;';
      var e1 = UI.el('span', '', '例如 100');
      e1.style.cssText = 'font-size:11px;color:#9ca3af;margin-left:10px;';
      l1.appendChild(e1);
      body.appendChild(l1);

      var amount = UI.el('input', 'boxed');
      amount.placeholder = '请输入金额';
      amount.inputMode = 'decimal';
      amount.setAttribute('inputmode', 'decimal');
      amount.style.cssText = 'margin:6px 16px 0;height:42px;width:calc(100% - 32px);padding:0 12px;font-size:13px;';
      body.appendChild(amount);

      var l2 = UI.el('div');
      l2.style.cssText = 'display:flex;align-items:baseline;padding:12px 16px 0;';
      l2.appendChild(UI.el('span', '', '备注')).style.cssText = 'font-size:12px;color:#1b1f26;';
      var e2 = UI.el('span', '', '选填');
      e2.style.cssText = 'font-size:11px;color:#9ca3af;margin-left:10px;';
      l2.appendChild(e2);
      body.appendChild(l2);

      var remark = UI.el('input', 'boxed');
      remark.placeholder = '不填默认记「上级充值」';
      remark.style.cssText = 'margin:6px 16px 0;height:42px;width:calc(100% - 32px);padding:0 12px;font-size:13px;';
      body.appendChild(remark);

      UI.dialog({
        title: '子代充值',
        hdLeft: true,
        body: body,
        bodyPad: false,
        bdPad: false,
        width: UI.fitWidth(0.86, 380),
        ftPad: '14px 16px 14px',
        ftClass: 'right',
        buttons: [
          { label: '取消', cls: 'w76' },
          {
            label: '确认充值',
            primary: true,
            cls: 'w104',
            onClick: function () {
              var v = amount.value.trim();
              if (!v) { UI.toast('请输入金额'); return; }
              var n = Number(v);
              if (!isFinite(n)) { UI.toast('金额不是数字'); return; }
              if (n < 0.01) { UI.toast('金额最少 0.01'); return; }
              var rm = remark.value.trim() || '上级充值';
              runOp(function () { return A.repo.recharge(subId, v, rm); });
            }
          }
        ]
      });
    }

    /* ---------------- 交互 ---------------- */

    btnSearch.onclick = function () { load(true); };
    kw.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') load(true);
    });
    btnAdd.onclick = function () { editDialog(null); };

    list.addEventListener('scroll', function () {
      if (loading || page >= pages) return;
      var rest = list.scrollHeight - list.scrollTop - list.clientHeight;
      if (rest < 80) {
        page = page + 1;
        load(false);
      }
    });

    async function onShow() {
      await loadAppNames();
      preloadPrice();
      load(true);
    }

    return { el: host, onShow: onShow };
  };
})(window);
