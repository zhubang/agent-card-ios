/* app.js —— 外壳：登录/主界面三页签/下级代理页/换账号时的会话失效处理 */
(function (global) {
  'use strict';

  var A = global.A;
  var UI = global.UI;
  var root = document.getElementById('root');

  var screens = {};
  var shell = null;
  var subsHost = null;
  var curTab = '';

  /* ---------------- 共享的应用列表 ---------------- */

  var store = {
    apps: null,
    list: function () { return store.apps || []; },
    async loadApps(force) {
      if (store.apps && !force) return store.apps;
      var r = await A.repo.apps();
      var rows = r.rows();
      var out = [];
      rows.forEach(function (row) {
        var id = A.J(row, 'id');
        if (!id) return;
        var nm = A.J(row, 'name');
        out.push({ id: id, name: nm ? nm : ('应用 ' + id) });
      });
      store.apps = out;
      try {
        A.Prefs.set('apps_cache', JSON.stringify(out));
      } catch (e) { /* ignore */ }
      if (out.length) {
        var cur = A.Ses.curApp();
        var found = false;
        for (var i = 0; i < out.length; i++) {
          if (out[i].id === cur) { found = true; break; }
        }
        if (!cur || !found) A.Ses.setCurApp(out[0].id);
      }
      return out;
    },
    /** 冷启动：先用上次缓存的应用列表把「当前应用」名字填上（安卓把 appNames 复用同理） */
    seed: function () {
      if (store.apps) return store.apps;
      try {
        var raw = A.Prefs.get('apps_cache', '');
        if (!raw) return [];
        var arr = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (arr && arr.length) store.apps = arr;
        return store.apps || [];
      } catch (e) {
        return [];
      }
    },
    appName(id) {
      var list = store.list();
      for (var i = 0; i < list.length; i++) {
        if (list[i].id === id) return list[i].name;
      }
      return '';
    },
    reset: function () { store.apps = null; }
  };
  A.store = store;

  /* ---------------- 登录页 ---------------- */

  function showLogin(tip) {
    closeSubs();
    UI.closeOverlay();
    screens = {};
    shell = null;
    curTab = '';
    if (global.App && global.App.resetLoginAutoTry) global.App.resetLoginAutoTry();
    A.screens.login(tip || '');
  }

  /* ---------------- 主界面 ---------------- */

  function showMain() {
    closeSubs();
    UI.closeOverlay();
    screens = {};
    store.reset();

    var app = UI.el('div', 'app');
    var host = UI.el('div');
    host.style.cssText = 'flex:1 1 auto;min-height:0;display:flex;';
    app.appendChild(host);

    var bar = UI.el('div', 'tabbar');
    var tabs = [['gen', '制卡'], ['cards', '卡密'], ['me', '我的']];
    var tabEls = {};
    tabs.forEach(function (t) {
      var d = UI.el('div', 'tab', t[1]);
      d.setAttribute('data-t', 'tab-' + t[0]);
      d.onclick = function () { selectTab(t[0]); };
      bar.appendChild(d);
      tabEls[t[0]] = d;
    });
    app.appendChild(bar);

    UI.clear(root);
    root.appendChild(app);
    shell = { app: app, host: host, tabs: tabEls };

    selectTab('gen');

    // 安卓 MainActivity.maybeShowIntro：进主界面若没自动看过，弹一次
    // 标记在引导「看完/跳过」时由 buildIntro.finish() 落地（安卓也是 onDone 才置 autoDone）
    if (A.Ses && !A.Ses.introAutoDone() && A.showIntro) {
      setTimeout(function () { A.showIntro(); }, 260);
    }
  }

  function selectTab(key) {
    if (!shell) return;
    if (!A.screens[key]) return;
    if (!screens[key]) screens[key] = A.screens[key]();

    Object.keys(shell.tabs).forEach(function (k) {
      if (k === key) shell.tabs[k].classList.add('on');
      else shell.tabs[k].classList.remove('on');
    });

    UI.clear(shell.host);
    var sc = screens[key];
    // 外层是 flex 行，子元素必须显式撑满，否则会缩成内容宽（卡密页右侧就会留白）
    sc.el.style.flex = '1 1 auto';
    sc.el.style.minWidth = '0';
    sc.el.style.width = '100%';
    shell.host.appendChild(sc.el);
    curTab = key;
    if (sc.onShow) {
      try {
        var p = sc.onShow();
        if (p && p.catch) p.catch(function (e) { UI.toast('页面加载出错：' + e); });
      } catch (e) {
        UI.toast('页面加载出错：' + e);
      }
    }
  }

  /* ---------------- 下级代理（整页盖上来，跟安卓的 SubsActivity 一样） ---------------- */

  function showSubs() {
    if (subsHost) return;
    if (!A.screens.subs) return;
    var sc = A.screens.subs(function close() { closeSubs(); });

    var box = UI.el('div');
    box.style.cssText = 'position:fixed;inset:0;z-index:40;display:flex;flex-direction:column;' +
      'padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom);background:#f4f6fb;';
    box.appendChild(sc.el);
    document.body.appendChild(box);
    subsHost = box;

    try {
      var p = sc.onShow();
      if (p && p.catch) p.catch(function (e) { UI.toast('加载出错：' + e); });
    } catch (e) {
      UI.toast('加载出错：' + e);
    }
  }

  function closeSubs() {
    if (subsHost && subsHost.parentNode) subsHost.parentNode.removeChild(subsHost);
    subsHost = null;
  }

  /* ---------------- 会话失效 ---------------- */

  function onSessionLost() {
    UI.toast('登录已过期，请重新登录');
    setTimeout(function () { showLogin('登录已过期，请重新登录'); }, 60);
  }

  /* ---------------- 对外 ---------------- */

  global.App = Object.assign(global.App || {}, {
    showLogin: showLogin,
    showMain: showMain,
    showSubs: showSubs,
    onSessionLost: onSessionLost,
    currentTab: function () { return curTab; }
  });

  /* ---------------- 启动 ---------------- */

  if (A.Ses.token()) {
    showMain();
  } else {
    showLogin('');
  }
})(window);
