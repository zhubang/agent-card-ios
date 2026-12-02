/* me.js —— 我的（当前应用 / 资料 / 余额 / 流水 / 改资料 / 改密码 / 下级代理 / 退出 / 引导） */
(function (global) {
  'use strict';

  var A = global.A;
  var UI = global.UI;
  A.screens = A.screens || {};

  var VERSION = '4.9.39';

  /* ---------- 新手引导（安卓 IntroDialog：进主界面自动弹一次，我的页也能再打开） ---------- */

  function buildIntro(onDone) {
    var host = UI.el('div', 'intro');
    host.style.cssText = 'position:fixed;inset:0;z-index:70;';

    var skipWrap = UI.el('div', 'skip');
    var skip = UI.el('div', 'chip', '跳过');
    skip.style.cssText = 'height:34px;padding:0 16px;';
    skipWrap.appendChild(skip);
    host.appendChild(skipWrap);

    var pages = UI.el('div', 'pages');
    host.appendChild(pages);

    var dots = UI.el('div', 'dots');
    var dotEls = [];
    var TOTAL = 3;
    for (var di = 0; di < TOTAL; di++) {
      var dEl = UI.el('i');
      dots.appendChild(dEl);
      dotEls.push(dEl);
    }
    host.appendChild(dots);

    var next = UI.el('button', 'btn primary', '下一步');
    next.style.cssText = 'margin:18px 32px calc(28px + env(safe-area-inset-bottom));height:48px;';
    host.appendChild(next);

    var step = 0;

    /* 第 1 页：长按复制教程地址（intro.xml 第 1 页） */
    function pageNotice() {
      var pg = UI.el('div', 'pg');
      var demo = UI.el('div', 'demo');
      demo.style.textAlign = 'center';
      var t = UI.el('div', '', '使用教程及下载地址');
      t.style.cssText = 'font-size:13px;color:#1b1f26;';
      demo.appendChild(t);
      var link = UI.el('div', '', 'https://ai.feishu.cn/wiki/…');
      link.style.cssText = 'font-size:12px;color:#6b7280;margin-top:4px;word-break:break-all;';
      demo.appendChild(link);
      pg.appendChild(demo);
      var tip = UI.el('div', '', '👆 长按这一组');
      tip.style.cssText = 'font-size:13px;color:#6b7280;margin-top:18px;';
      pg.appendChild(tip);
      pg.appendChild(UI.el('h2', '', '长按复制教程地址'));
      pg.appendChild(UI.el('p', '',
        '在「制卡」页的应用公告里长按任意一组「名称 + 地址」，\n标题和链接会一起复制到剪贴板。'));
      return pg;
    }

    /* 第 2 页：长按复制卡密（intro.xml 第 2 页） */
    function pageCard() {
      var pg = UI.el('div', 'pg');
      var demo = UI.el('div', 'demo');
      var r1 = UI.el('div', 'r1');
      r1.appendChild(UI.el('div', 'n', 'B213A0103E668'));
      r1.appendChild(UI.el('span', 'tag', '月卡'));
      demo.appendChild(r1);
      var line = UI.el('div');
      line.style.cssText = 'height:1px;background:#edeff3;margin:10px 0 8px;';
      demo.appendChild(line);
      var st = UI.el('div', '', '使用中　·　未禁用');
      st.style.cssText = 'font-size:12px;color:#16a34a;';
      demo.appendChild(st);
      var tip = UI.el('div', 'tipline', '👆 长按这一行');
      demo.appendChild(tip);
      pg.appendChild(demo);
      pg.appendChild(UI.el('h2', '', '长按复制卡密'));
      pg.appendChild(UI.el('p', '',
        '在「卡密」列表里长按任意一张卡，\n卡密会立刻复制到剪贴板，直接去粘贴就行。'));
      return pg;
    }

    /* 第 3 页：上滑看全部数据（intro.xml 第 3 页） */
    function pageSlide() {
      var pg = UI.el('div', 'pg');
      var demo = UI.el('div', 'demo');
      demo.style.textAlign = 'center';
      var arrow = UI.el('div', '', '↑');
      arrow.style.cssText = 'font-size:30px;color:#2f6bff;';
      demo.appendChild(arrow);
      var bar = UI.el('div');
      bar.style.cssText = 'width:90px;height:6px;border-radius:3px;background:#d5dae3;margin:8px auto 0;';
      demo.appendChild(bar);
      var tip = UI.el('div', 'tipline', '从灰色横条往上滑');
      demo.appendChild(tip);
      pg.appendChild(demo);
      pg.appendChild(UI.el('h2', '', '上滑看全部数据'));
      pg.appendChild(UI.el('p', '',
        '在「卡密」页底部搜索区往上滑，\n弹出全部数据浮层：各卡种未到期 / 已到期 / 总量一目了然。'));
      return pg;
    }

    var builders = [pageNotice, pageCard, pageSlide];

    function render() {
      UI.clear(pages);
      pages.appendChild(builders[step]());
      dotEls.forEach(function (el2, i) {
        el2.className = 'i' + (i === step ? ' on' : '');
      });
      next.textContent = step === TOTAL - 1 ? '开始使用' : '下一步';
    }

    function finish() {
      A.Ses.setIntroDone(true);
      A.Ses.setIntroAutoDone(true);
      // 注意：这里不能写 setIntroBtnUsed(true)。
      // 安卓 IntroDialog.finishIt() 只置 introDone，自动引导看完后「查看新手引导」按钮仍然在；
      // 只有从「我的」点那个按钮时（showIntro 前面）才置 introBtnUsed 并隐藏。
      if (typeof onDone === 'function') onDone();
      if (host.parentNode) host.parentNode.removeChild(host);
    }

    skip.onclick = finish;
    next.onclick = function () {
      if (step < TOTAL - 1) { step += 1; render(); return; }
      finish();
    };

    document.getElementById('root').appendChild(host);
    render();
  }

  A.showIntro = function () { buildIntro(null); };

  A.screens.me = function () {
    var el = UI.el('div', 'screen pad');

    /* ---------- 当前应用：me.xml boxApp（CardBox padding 14） ---------- */
    var boxApp = UI.el('div', 'card me-app');
    boxApp.setAttribute('data-t', 'app');
    boxApp.appendChild(UI.el('div', 'lbl2', '当前应用'));
    var tvApp = UI.el('div', 'val2', '—');
    boxApp.appendChild(tvApp);
    boxApp.appendChild(UI.el('div', 'chev', '›'));
    el.appendChild(boxApp);

    /* ---------- 个人资料：marginTop 10 padding 14 ---------- */
    var head = UI.el('div', 'card me-head me-card');
    var avatar = UI.el('img');
    avatar.src = 'img/avatar.png';
    head.appendChild(avatar);
    var who = UI.el('div', 'who grow');
    var tvName = UI.el('div', 'n', '—');
    var tvAccount = UI.el('div', 'a', '账号：—');
    var tvQq = UI.el('div', 'q', '未绑定 QQ');
    who.appendChild(tvName);
    who.appendChild(tvAccount);
    who.appendChild(tvQq);
    head.appendChild(who);
    el.appendChild(head);

    /* ---------- 余额 ---------- */
    var balance = UI.el('div', 'card balance');
    var bl = UI.el('div', 'l');
    bl.appendChild(UI.el('div', 'k', '余额'));
    var tvMoney = UI.el('div', 'v', '¥ 0.00');
    bl.appendChild(tvMoney);
    balance.appendChild(bl);
    var btnLogs = UI.el('div', 'chip', '余额流水');
    btnLogs.setAttribute('data-t', 'logs');
    balance.appendChild(btnLogs);
    el.appendChild(balance);

    /* ---------- 操作行：me.xml 四个 MiniBtn 铺满（h44、marginTop 12/10） ---------- */
    function actionRow(text, danger, key) {
      var row = UI.el('div', 'me-act' + (danger ? ' danger' : ''), text);
      if (key) row.setAttribute('data-t', key);
      el.appendChild(row);
      return row;
    }
    var btnEditInfo = actionRow('修改资料', false, 'act-info');
    btnEditInfo.classList.add('first');
    var btnChangePwd = actionRow('修改密码', false, 'act-pwd');
    var btnSubs = actionRow('下级代理', false, 'act-subs');
    var btnLogout = actionRow('退出登录', true, 'act-logout');

    el.appendChild(UI.el('div', 'version', '代理客户端 iOS v' + VERSION + ' · r14'));

    var reintroWrap = UI.el('div', 'reintro');
    var btnReintro = UI.el('div', 'chip', '查看新手引导');
    btnReintro.setAttribute('data-t', 'reintro');
    reintroWrap.appendChild(btnReintro);
    el.appendChild(reintroWrap);

    /* ---------- 状态 ---------- */
    var name = '';
    var qq = '';
    var account = '';
    var appIds = [];
    var appNames = [];

    /* ---------- 当前应用 ---------- */

    async function loadApps() {
      var list = await A.store.loadApps(true);
      appIds = list.map(function (x) { return x.id; });
      appNames = list.map(function (x) { return x.name; });
      if (!appIds.length) {
        tvApp.textContent = '无可用应用';
        return;
      }
      var cur = A.Ses.curApp();
      if (!cur || appIds.indexOf(cur) < 0) A.Ses.setCurApp(appIds[0]);
      showAppName();
      cacheApps();                 // 安卓 cacheApps()
    }

    /* ---------- 缓存：上次的「我」和「应用列表」（安卓 me_self / me_apps） ---------- */

    function cacheApps() {
      try {
        var arr = [];
        for (var i = 0; i < appIds.length; i++) arr.push({ id: appIds[i], name: appNames[i] });
        A.Prefs.set('me_apps', JSON.stringify(arr));
      } catch (e) { /* ignore */ }
    }

    function cacheSelf(d) {
      try {
        A.Prefs.set('me_self', JSON.stringify(d || {}));
      } catch (e) { /* ignore */ }
    }

    /** 把一份 self 数据铺到界面上（缓存的和最新的都走这里） */
    function applySelf(d) {
      if (!d) return;
      account = A.J(d, 'account') || A.Ses.acc() || '';
      name = A.J(d, 'name') || '';
      qq = A.J(d, 'qq') || '';
      var money = A.J(d, 'money');
      tvName.textContent = name || account || '—';
      tvAccount.textContent = '账号：' + (account || '—');
      tvQq.textContent = qq ? ('QQ：' + qq) : '未绑定 QQ';
      tvMoney.textContent = '¥ ' + A.fmt.money(money);
      loadAvatar();
    }

    /** 打开「我的」：先用上次的数据把界面填满，网络回来再覆盖 */
    function prefillFromCache() {
      try {
        var rawSelf = A.Prefs.get('me_self', '');
        if (rawSelf) applySelf(typeof rawSelf === 'string' ? JSON.parse(rawSelf) : rawSelf);
      } catch (e) { /* ignore */ }
      try {
        var rawApps = A.Prefs.get('me_apps', '');
        if (!rawApps) return;
        var arr = typeof rawApps === 'string' ? JSON.parse(rawApps) : rawApps;
        if (!arr || !arr.length) return;
        appIds = arr.map(function (o) { return A.J(o, 'id'); }).filter(function (v) { return !!v; });
        appNames = arr.map(function (o) {
          var id = A.J(o, 'id');
          var nm = A.J(o, 'name');
          return nm || ('应用 ' + id);
        });
        if (appIds.length) showAppName();
      } catch (e) { /* ignore */ }
    }

    function showAppName() {
      var cur = A.Ses.curApp();
      var idx = appIds.indexOf(cur);
      tvApp.textContent = idx >= 0 ? appNames[idx] : '未选择';
    }

    boxApp.onclick = async function () {
      if (!appIds.length) { UI.toast('还没有可用应用'); return; }
      var cur = A.Ses.curApp();
      var sel = appIds.indexOf(cur);
      if (sel < 0) sel = 0;
      var i = await UI.pick('选择应用', appNames, sel);
      if (i < 0) return;
      A.Ses.setCurApp(appIds[i]);
      showAppName();
      UI.toast('已切到 ' + appNames[i]);
      loadSelf();
    };

    /* ---------- 本人信息 ---------- */

    async function loadSelf() {
      var r;
      try {
        r = await A.repo.self();
      } catch (e) {
        r = A.mkResp(-1, '读取失败：' + e);
      }
      if (!r.ok()) {
        if (!A.Prefs.get('me_self', '')) {     // 没缓存才显示失败，别冲掉上次的数据
          tvName.textContent = '（读取失败）';
          tvAccount.textContent = r.msg || '';
        }
        return;
      }
      var d = r.data();
      applySelf(d);
      cacheSelf(d);                // 安卓 cacheSelf()
    }

    function loadAvatar() {
      var digits = qq.length > 0 && /^\d+$/.test(qq);
      if (!digits) {
        avatar.src = 'img/avatar.png';
        return;
      }
      avatar.src = 'https://q1.qlogo.cn/g?b=qq&nk=' + qq + '&s=100';
      avatar.onerror = function () { avatar.src = 'img/avatar.png'; };
    }

    /* ---------- 修改资料 ---------- */

    async function editInfo() {
      var vals = await UI.inputs('修改资料', [
        { label: '账号', value: account },
        { label: '昵称', value: name },
        { label: 'QQ', value: qq }
      ]);
      if (!vals) return;
      var newAccount = vals[0];
      var newName = vals[1];
      var newQq = vals[2];
      if (!newName && !newQq && !newAccount) {
        UI.toast('没有要修改的内容');
        return;
      }
      var r;
      try {
        r = await A.repo.updateMyInfo(newName, newQq, newAccount);
      } catch (e) {
        r = A.mkResp(-1, '保存失败：' + e);
      }
      UI.toast(r.msg || (r.ok() ? '保存成功' : '保存失败'));
      if (r.ok()) {
        if (newAccount && newAccount !== account) A.Ses.setAcc(newAccount);
        loadSelf();
      }
    }

    /* ---------- 修改密码 ---------- */

    async function changePassword() {
      var vals = await UI.inputs('修改密码', [
        { label: '原密码', value: '', password: true },
        { label: '新密码', value: '', password: true },
        { label: '确认新密码', value: '', password: true }
      ]);
      if (!vals) return;
      var oldPwd = vals[0];
      var newPwd = vals[1];
      var confirm = vals[2];
      if (!oldPwd || !newPwd) { UI.toast('原密码和新密码都要填'); return; }
      if (confirm && confirm !== newPwd) { UI.toast('两次输入的新密码不一致'); return; }

      var r;
      try {
        r = await A.repo.changePassword(oldPwd, newPwd, confirm);
      } catch (e) {
        r = A.mkResp(-1, '修改失败：' + e);
      }
      UI.toast(r.msg || (r.ok() ? '修改成功' : '修改失败'));
      if (r.ok()) {
        A.Ses.logout();
        A.Ses.setPwd('');
        global.App.showLogin('密码已修改，请重新登录');
      }
    }

    /* ---------- 余额流水 ---------- */

    var moneyPage = 1;
    var moneyPages = 1;

    function showMoneyLog(page) {
      // 结构照 dialog_money_log.xml：标题条(左对齐 16sp) / 分隔线 / 提示 / 列表 / 分页 / 关闭按钮
      var body = UI.el('div', 'ml-body');
      var info = UI.el('div', 'ml-info', '加载中…');
      body.appendChild(info);

      var listBox = UI.el('div', 'ml-list');
      body.appendChild(listBox);

      var pager = UI.el('div', 'ml-pager');
      var prev = UI.el('div', 'chip', '上一页');
      var pageText = UI.el('div', 'pg', page + ' / —');
      var next = UI.el('div', 'chip', '下一页');
      pager.appendChild(prev);
      pager.appendChild(pageText);
      pager.appendChild(next);
      body.appendChild(UI.el('div', 'ml-hr'));
      body.appendChild(pager);

      var closeBtn = UI.el('div', 'ml-close', '关闭');
      body.appendChild(closeBtn);

      // 安卓：屏宽 78%（≤320），高度 72% 屏高
      UI.dialog({
        title: '余额流水',
        body: body,
        bodyPad: false,
        bdPad: false,
        hdLeft: true,
        width: UI.fitWidth(0.78, 320),
        height: UI.fitHeight(0.72)
      });
      closeBtn.onclick = function () { UI.closeOverlay(); };

      prev.onclick = function () {
        if (moneyPage > 1) { UI.closeOverlay(); showMoneyLog(moneyPage - 1); }
      };
      next.onclick = function () {
        if (moneyPage < moneyPages) { UI.closeOverlay(); showMoneyLog(moneyPage + 1); }
      };

      (async function () {
        var r;
        try {
          r = await A.repo.moneyLogs(page);
        } catch (e) {
          r = A.mkResp(-1, '读取失败：' + e);
        }
        if (!r.ok()) {
          info.textContent = r.msg || '读取失败';
          return;
        }
        moneyPage = page;
        moneyPages = r.pages(1);
        if (!moneyPages || moneyPages < 1) moneyPages = 1;
        var rows = r.rows();
        info.textContent = rows.length ? ('共 ' + r.count(rows.length) + ' 条') : '还没有流水记录';
        pageText.textContent = page + ' / ' + moneyPages;
        prev.style.opacity = page > 1 ? '1' : '.45';
        next.style.opacity = page < moneyPages ? '1' : '.45';

        UI.clear(listBox);
        rows.forEach(function (o) {
          var time = A.fmt.time(A.J3(o, 'time', 'addtime', 'createtime'));
          var ago = A.J(o, 'ago');
          var after = A.J(o, 'after');
          var dv = Number(after) - Number(ago);
          if (!isFinite(dv)) dv = 0;

          var item = UI.el('div', 'logitem');
          var l1 = UI.el('div', 'l1');
          l1.appendChild(UI.el('div', 'tm', time));
          var delta = UI.el('div', 'dl', (dv > 0 ? '+ ' : (dv < 0 ? '- ' : '')) + Math.abs(dv).toFixed(2));
          delta.style.color = dv > 0 ? '#16a34a' : (dv < 0 ? '#e5484d' : '#6b7280');
          l1.appendChild(delta);
          item.appendChild(l1);

          var l2 = UI.el('div', 'l2');
          l2.appendChild(UI.el('span', '', '之前'));
          var before = UI.el('b', '', A.fmt.money(ago));
          l2.appendChild(before);
          item.appendChild(l2);

          var l3 = UI.el('div', 'l3');
          l3.appendChild(UI.el('span', '', '之后'));
          var aft = UI.el('b', '', A.fmt.money(after));
          l3.appendChild(aft);
          item.appendChild(l3);

          var rm = A.J(o, 'remarks')
            .replace(/[,，]?\s*应用\s*ID\s*[:：]?\s*\d+/g, '')
            .replace(/^[,，]\s*/, '');
          var l4 = UI.el('div', 'l4');
          l4.appendChild(UI.el('span', '', '备注'));
          var rmv = UI.el('span', '', rm || '—');
          l4.appendChild(rmv);
          item.appendChild(l4);

          listBox.appendChild(item);
        });
      })();
    }

    /* ---------- 新手引导：内容挪到模块级 buildIntro，这里只做「从我的页打开」 ---------- */

    function showIntro() {
      buildIntro(function () {
        A.Ses.setIntroBtnUsed(true);
        if (reintroWrap) reintroWrap.classList.add('hidden');
      });
    }

    btnReintro.onclick = function () {
      A.Ses.setIntroBtnUsed(true);
      reintroWrap.classList.add('hidden');
      showIntro();
    };

    /* ---------- 绑定 ---------- */

    btnLogs.onclick = function () { showMoneyLog(1); };
    btnEditInfo.onclick = editInfo;
    btnChangePwd.onclick = changePassword;
    btnSubs.onclick = function () {
      if (global.App && global.App.showSubs) global.App.showSubs();
    };
    btnLogout.onclick = async function () {
      var yes = await UI.confirm('退出登录', '确定要退出当前账号吗？');
      if (!yes) return;
      A.Ses.logout();
      global.App.showLogin('');
    };

    /* ---------- 生命周期 ---------- */

    var inited = false;

    async function onShow() {
      if (!inited) {
        inited = true;
        if (A.Ses.introBtnUsed()) reintroWrap.classList.add('hidden');
      }
      prefillFromCache();          // 安卓 prefillFromCache()：先填满，再刷新
      await loadApps();
      await loadSelf();
    }

    return { el: el, onShow: onShow };
  };
})(window);
