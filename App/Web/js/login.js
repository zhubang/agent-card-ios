/* login.js —— 登录页（站点地址 / 账号 / 密码 / 验证码 / 记住密码 / 自动登录） */
(function (global) {
  'use strict';

  var A = global.A;
  var UI = global.UI;
  A.screens = A.screens || {};

  var autoTried = false;

  A.screens.login = function (tipText) {
    var root = document.getElementById('root');
    UI.clear(root);
    UI.closeOverlay();

    var page = UI.el('div', 'screen');
    var box = UI.el('div', 'login');
    page.appendChild(box);

    /* 顶部品牌 */
    var brand = UI.el('div', 'brand');
    var logo = UI.el('img');
    logo.src = 'img/logo.png';
    brand.appendChild(logo);
    brand.appendChild(UI.el('h1', '', '代理登录'));
    box.appendChild(brand);
    box.appendChild(UI.el('div', 'sub', '卡密 / 子代 / 余额，手机上也一样管'));

    /* 表单 */
    var form = UI.el('div', 'card form');

    function label(text, cls) {
      var l = UI.el('div', 'lbl' + (cls ? ' ' + cls : ''), text);
      form.appendChild(l);
      return l;
    }

    label('站点地址');
    var etSrv = UI.el('input', 'boxed');
    etSrv.placeholder = '站点地址（IP:端口 或 https://域名）';
    etSrv.value = A.Ses.srv();
    etSrv.setAttribute('data-t', 'srv');
    etSrv.autocapitalize = 'off';
    etSrv.autocorrect = 'off';
    etSrv.spellcheck = false;
    form.appendChild(etSrv);

    label('账号', 'mid');
    var etAcc = UI.el('input', 'boxed');
    etAcc.placeholder = '账号';
    etAcc.value = A.Ses.acc();
    etAcc.setAttribute('data-t', 'acc');
    etAcc.autocapitalize = 'off';
    etAcc.autocorrect = 'off';
    form.appendChild(etAcc);

    label('密码', 'mid');
    var etPwd = UI.el('input', 'boxed');
    etPwd.type = 'password';
    etPwd.placeholder = '密码';
    if (A.Ses.remember()) etPwd.value = A.Ses.pwd();
    etPwd.setAttribute('data-t', 'pwd');
    form.appendChild(etPwd);

    var cap = UI.el('div', 'cap hidden');
    var etCode = UI.el('input', 'boxed');
    etCode.placeholder = '验证码';
    etCode.autocapitalize = 'off';
    var capImg = UI.el('img');
    capImg.alt = '验证码';
    cap.appendChild(etCode);
    cap.appendChild(capImg);
    form.appendChild(cap);

    box.appendChild(form);

    /* 勾选项 */
    var opts = UI.el('div', 'opts');
    var lbRem = UI.el('label');
    var cbRem = UI.el('input');
    cbRem.type = 'checkbox';
    cbRem.checked = A.Ses.remember();
    lbRem.appendChild(cbRem);
    lbRem.appendChild(document.createTextNode('记住密码'));
    var lbAuto = UI.el('label');
    var cbAuto = UI.el('input');
    cbAuto.type = 'checkbox';
    cbAuto.checked = A.Ses.autoLogin();
    lbAuto.appendChild(cbAuto);
    lbAuto.appendChild(document.createTextNode('自动登录'));
    opts.appendChild(lbRem);
    opts.appendChild(UI.el('div', 'grow'));
    opts.appendChild(lbAuto);
    box.appendChild(opts);

    /* 登录按钮 + 提示 */
    var btn = UI.el('button', 'btn primary wide', '登 录');
    btn.style.marginTop = '12px';
    btn.style.height = '46px';
    btn.style.fontSize = '15px';
    btn.setAttribute('data-t', 'login');
    box.appendChild(btn);

    var tip = UI.el('div', 'tip', tipText || '');
    box.appendChild(tip);

    root.appendChild(page);

    function showTip(msg) {
      tip.textContent = msg || '';
    }

    cbAuto.onclick = function () {
      if (cbAuto.checked) cbRem.checked = true;
    };

    async function loadCaptcha() {
      var b64 = await A.repo.captcha();
      if (!b64) {
        capImg.removeAttribute('src');
        return;
      }
      capImg.src = 'data:image/png;base64,' + b64;
    }

    capImg.onclick = function () { loadCaptcha(); };

    var busy = false;

    async function doLogin() {
      if (busy) return;
      var srv = etSrv.value.trim();
      if (!srv) { showTip('请填站点地址'); return; }
      var acc = etAcc.value.trim();
      var pwd = etPwd.value;
      if (!acc || !pwd) { showTip('账号和密码都要填'); return; }
      var code = etCode.value.trim();
      var remember = !!cbRem.checked;
      var auto = !!cbAuto.checked;

      busy = true;
      showTip('登录中…');
      btn.disabled = true;
      btn.style.opacity = '.6';

      var r;
      try {
        r = await A.repo.login(srv, acc, pwd, code);
      } catch (e) {
        r = A.mkResp(-1, '登录失败：' + e);
      }

      busy = false;
      btn.disabled = false;
      btn.style.opacity = '1';

      if (!r.ok()) {
        var msg = r.msg || '登录失败';
        showTip(msg);
        if (msg.indexOf('验证') >= 0) {
          cap.classList.remove('hidden');
          loadCaptcha();
        }
        return;
      }

      var d = r.data();
      var token = d ? A.J(d, 'token') : '';
      var agentId = d ? A.J(d, 'id') : '';
      var account = d ? A.J(d, 'account') : '';
      if (!account) account = acc;
      if (!token) {
        showTip('站点没返回 token，登录失败');
        return;
      }
      A.Ses.saveLogin(srv, token, agentId, account, remember, pwd, auto);
      if (global.App && global.App.showMain) global.App.showMain();
    }

    btn.onclick = doLogin;
    etPwd.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') doLogin();
    });

    /* 自动登录：勾了自动登录且存了密码就自己登 */
    if (!autoTried) {
      autoTried = true;
      if (A.Ses.autoLogin() && A.Ses.acc() && A.Ses.pwd()) {
        setTimeout(doLogin, 120);
      }
    }

    return { el: page, onShow: function () {} };
  };

  global.App = global.App || {};
  global.App.resetLoginAutoTry = function () { autoTried = false; };
})(window);
