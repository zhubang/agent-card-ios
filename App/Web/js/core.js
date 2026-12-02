/* core.js —— 会话 / 桥 / 容错 JSON / 格式化 / 接口层
 * 逐条对齐安卓端 Api.java + Json.java + Resp.java + Repo.java
 * 原生那边只做三件事：发 HTTP、读写剪贴板、存偏好（UserDefaults）。
 */
(function (global) {
  'use strict';

  /* ================= 桥 ================= */

  var Bridge = (function () {
    var seq = 0;
    var wait = {};
    var isNative = !!(global.webkit && global.webkit.messageHandlers && global.webkit.messageHandlers.bridge);

    function post(op, data) {
      return new Promise(function (resolve) {
        var msg = { op: op };
        if (data) {
          for (var k in data) {
            if (Object.prototype.hasOwnProperty.call(data, k)) msg[k] = data[k];
          }
        }
        if (!isNative) {
          var mock = global.Mock ? global.Mock.handle(op, msg) : { error: '没有原生桥（页面需要在 App 里跑）' };
          setTimeout(function () { resolve(mock); }, 30);
          return;
        }
        var id = ++seq;
        wait[id] = resolve;
        msg.id = id;
        try {
          global.webkit.messageHandlers.bridge.postMessage(msg);
        } catch (e) {
          delete wait[id];
          resolve({ error: '桥调用失败：' + e });
        }
      });
    }

    global.__brReply = function (id, payload) {
      var cb = wait[id];
      if (!cb) return;
      delete wait[id];
      cb(payload || {});
    };

    return { post: post, isNative: isNative };
  })();

  /* ================= 偏好（原生 UserDefaults） ================= */

  var Prefs = (function () {
    var cache = {};
    var seed = global.__PREFS || {};
    for (var k in seed) {
      if (Object.prototype.hasOwnProperty.call(seed, k)) cache[k] = seed[k];
    }

    function get(key, dflt) {
      var v = cache[key];
      if (v === undefined || v === null) return dflt;
      return v;
    }

    function set(key, value) {
      cache[key] = value;
      Bridge.post('prefs', { key: key, value: value });
    }

    function del(key) {
      delete cache[key];
      Bridge.post('prefs', { key: key, value: null });
    }

    return { get: get, set: set, del: del, all: cache };
  })();

  /* ================= 会话 ================= */

  var DEF_SRV = 'http://210.16.166.160:7847';

  function norm(raw) {
    var v = raw === null || raw === undefined ? '' : String(raw).trim();
    if (!v) return '';
    while (v.length && v.charAt(v.length - 1) === '/') v = v.substring(0, v.length - 1);
    if (v.indexOf('://') < 0) v = 'http://' + v;
    return v;
  }

  var Ses = {
    srv: function () {
      var v = String(Prefs.get('srv', DEF_SRV) || '');
      return norm(v || DEF_SRV);
    },
    setSrv: function (v) { Prefs.set('srv', norm(v)); },
    acc: function () { return String(Prefs.get('acc', '') || ''); },
    setAcc: function (v) { Prefs.set('acc', v || ''); },
    pwd: function () { return String(Prefs.get('pwd', '') || ''); },
    setPwd: function (v) { Prefs.set('pwd', v || ''); },
    remember: function () { return !!Prefs.get('remember', true); },
    setRemember: function (v) { Prefs.set('remember', !!v); },
    autoLogin: function () { return !!Prefs.get('autoLogin', false); },
    setAutoLogin: function (v) { Prefs.set('autoLogin', !!v); },
    token: function () { return String(Prefs.get('token', '') || ''); },
    setToken: function (v) { Prefs.set('token', v || ''); },
    agentId: function () { return String(Prefs.get('agentId', '') || ''); },
    setAgentId: function (v) { Prefs.set('agentId', v || ''); },
    curApp: function () { return String(Prefs.get('curAppId', '') || ''); },
    setCurApp: function (v) { Prefs.set('curAppId', v || ''); },
    introDone: function () { return !!Prefs.get('introDone', false); },
    setIntroDone: function (v) { Prefs.set('introDone', !!v); },
    introAutoDone: function () { return !!Prefs.get('introAutoDone', false); },
    setIntroAutoDone: function (v) { Prefs.set('introAutoDone', !!v); },
    introBtnUsed: function () { return !!Prefs.get('introBtnUsed', false); },
    setIntroBtnUsed: function (v) { Prefs.set('introBtnUsed', !!v); },
    saveLogin: function (base, token, agentId, account, remember, pwd, auto) {
      Prefs.set('srv', norm(base));
      Prefs.set('token', token || '');
      Prefs.set('agentId', agentId || '');
      Prefs.set('acc', account || '');
      Prefs.set('remember', !!remember);
      Prefs.set('pwd', remember ? (pwd || '') : '');
      Prefs.set('autoLogin', !!auto && !!remember);
    },
    logout: function () {
      Prefs.set('token', '');
      Prefs.set('agentId', '');
      Prefs.set('pwd', '');
    }
  };

  /* ================= 容错 JSON（对齐 Json.java） ================= */

  function J(obj, key) {
    if (!obj || typeof obj !== 'object') return '';
    var v = obj[key];
    if (v === undefined || v === null) return '';
    var t = String(v);
    if (t === 'null') return '';
    return t.trim();
  }

  function J2(obj, a, b) {
    var v = J(obj, a);
    return v ? v : J(obj, b);
  }

  function J3(obj, a, b, c) {
    var v = J2(obj, a, b);
    return v ? v : J(obj, c);
  }

  function toInt(v, dflt) {
    var s = v === null || v === undefined ? '' : String(v).trim();
    if (!s) return dflt;
    var n = Number(s);
    if (!isFinite(n)) return dflt;
    return Math.trunc(n);
  }

  function deepArray(node, depth) {
    if (depth === undefined) depth = 0;
    if (node === null || node === undefined || depth > 4) return null;
    if (Array.isArray(node)) return node;
    if (typeof node === 'object') {
      var pref = ['list', 'data', 'rows', 'items', 'result', 'records'];
      for (var i = 0; i < pref.length; i++) {
        if (Object.prototype.hasOwnProperty.call(node, pref[i]) && node[pref[i]] !== null) {
          var hit = deepArray(node[pref[i]], depth + 1);
          if (hit) return hit;
        }
      }
      for (var k in node) {
        if (!Object.prototype.hasOwnProperty.call(node, k)) continue;
        var h2 = deepArray(node[k], depth + 1);
        if (h2) return h2;
      }
    }
    return null;
  }

  function deepInt(node, keys, dflt, depth) {
    if (depth === undefined) depth = 0;
    if (node === null || node === undefined || depth > 4) return dflt;
    if (typeof node === 'object' && !Array.isArray(node)) {
      for (var i = 0; i < keys.length; i++) {
        if (Object.prototype.hasOwnProperty.call(node, keys[i]) && node[keys[i]] !== null) {
          var n = Number(String(node[keys[i]]).trim());
          if (isFinite(n)) return Math.trunc(n);
        }
      }
      for (var k in node) {
        if (!Object.prototype.hasOwnProperty.call(node, k)) continue;
        var r = deepInt(node[k], keys, null, depth + 1);
        if (r !== null) return r;
      }
    }
    return dflt;
  }

  /* ================= 一次接口调用的结果 ================= */

  function Wrap(json) {
    var code = json ? toInt(json.code, -1) : -1;
    return {
      code: code,
      msg: json ? J(json, 'msg') : '',
      json: json || null,
      ok: function () { return this.code === 1; },
      data: function () {
        if (!json || typeof json.data !== 'object' || json.data === null) return null;
        return json.data;
      },
      rows: function () {
        var out = [];
        var arr = deepArray(json);
        if (!arr) return out;
        for (var i = 0; i < arr.length; i++) {
          if (arr[i] && typeof arr[i] === 'object') out.push(arr[i]);
        }
        return out;
      },
      pages: function (d) { return deepInt(json, ['pages', 'last_page', 'pageCount', 'total_page'], d); },
      count: function (d) { return deepInt(json, ['count', 'total', 'totalCount'], d); }
    };
  }

  function mkResp(code, msg) {
    return Wrap({ code: code, msg: msg });
  }

  var lastLostAt = 0;

  function isSessionLost(r) {
    if (!r || !Ses.token()) return false;
    if (r.code === -3) return true;
    var m = r.msg || '';
    var keys = ['请先登录', '请重新登录', '登录失效', '登录已失效', '登录过期', '登录已过期',
      'token失效', 'token 失效', 'token已失效', '未登录'];
    for (var i = 0; i < keys.length; i++) if (m.indexOf(keys[i]) >= 0) return true;
    return false;
  }

  function fireSessionLost() {
    var now = Date.now();
    if (now - lastLostAt < 3000) return;
    lastLostAt = now;
    Ses.setToken('');
    Ses.setAgentId('');
    if (global.App && global.App.onSessionLost) global.App.onSessionLost();
  }

  /* ================= HTTP 封装 ================= */

  async function request(method, path, body) {
    var base = Ses.srv();
    if (!base) return mkResp(-1, '还没有填站点地址');
    var res = await Bridge.post('http', {
      base: base,
      method: method,
      path: path,
      body: body || null,
      token: Ses.token(),
      agentId: Ses.agentId()
    });
    if (res && res.error) return mkResp(-1, '请求失败：' + res.error);
    var text = (res && res.text) || '';
    var json = null;
    if (text.trim()) {
      try { json = JSON.parse(text); } catch (e) { json = null; }
    }
    if (!json) {
      return mkResp(-1, '返回不是 JSON（HTTP ' + ((res && res.status) || 0) + '）');
    }
    var out = Wrap(json);
    if (isSessionLost(out)) fireSessionLost();
    return out;
  }

  function get(path) { return request('GET', path, null); }
  function post(path, body) { return request('POST', path, body || {}); }

  function enc(v) { return encodeURIComponent(v === null || v === undefined ? '' : String(v)); }

  /* ================= 接口（对齐 Repo.java） ================= */

  async function captcha() {
    var base = Ses.srv();
    if (!base) return '';
    var res = await Bridge.post('raw', { base: base, method: 'GET', path: '/agent/account/code?t=' + Date.now() });
    return (res && res.b64) || '';
  }

  function login(base, account, password, code) {
    Ses.setSrv(base);
    Ses.setToken('');
    Ses.setAgentId('');
    return post('/agent/account/login', {
      baseUrl: Ses.srv(),
      account: account,
      password: password,
      code: code || ''
    });
  }

  function apps() { return get('/agent/index/get_app_list?cid=0'); }
  function self() { return get('/agent/index/get_self_info'); }
  function appData(appid) { return get('/agent/index/get_app_data?appid=' + enc(appid)); }

  function addCard(appid, num, timeType, timeKey, value, remarks) {
    return post('/agent/card_app/add_card', {
      appid: appid,
      num: String(num),
      type: 0,
      time_type: timeType,
      time_type_key: timeKey,
      value: value,
      batch_remarks: remarks || '',
      time_value: timeType === 6 ? 1 : value
    });
  }

  function cards(appid, page, limit, keyword, status, expire, disable) {
    var p = '/agent/card_app/get_card_list?appid=' + enc(appid) + '&page=' + page + '&limit=' + limit;
    if (keyword) p += '&card=' + enc(keyword);
    if (status) p += '&status=' + status;
    if (expire) p += '&expire=' + expire;
    if (disable) p += '&disable=' + disable;
    return get(p);
  }

  function cardInfo(appid, id) {
    return get('/agent/card_app/get_card_info?appid=' + enc(appid) + '&id=' + enc(id));
  }

  function cardPage(appid, page, limit) {
    return get('/agent/card_app/get_card_list?appid=' + enc(appid) + '&page=' + page + '&limit=' + limit);
  }

  async function tryPaths(paths, body) {
    var last = mkResp(-1, '请求失败');
    for (var i = 0; i < paths.length; i++) {
      var r = await post(paths[i], body);
      last = r;
      if (r.ok()) return r;
      if (r.msg.indexOf('404') < 0 && r.msg.indexOf('不是 JSON') < 0) return r;
    }
    return last;
  }

  function unbind(card, id) {
    var body = {};
    var appid = Ses.curApp();
    if (appid) body.appid = appid;
    body.card = card;
    if (id) body.id = id;
    return tryPaths([
      '/agent/card_app/unbinding_card',
      '/agent/card_app/unbind_card',
      '/agent/card_app/card_unbinding'
    ], body);
  }

  function toggleDisable(card, id, disable) {
    var body = {};
    var appid = Ses.curApp();
    if (appid) body.appid = appid;
    body.card = card;
    body.disable = disable ? 1 : 0;
    if (id) body.id = id;
    return tryPaths([
      '/agent/card_app/disable_enable_card',
      '/agent/card_app/disable_card',
      '/agent/card_app/card_disable'
    ], body);
  }

  async function subs(page, limit, keyword, appid) {
    var p = '/agent/agent/get_subordinate_list?page=' + page + '&limit=' + limit;
    if (keyword) p += '&keyword=' + enc(keyword);
    var first = await get(p);
    if (!first.ok() && appid) {
      return get('/agent/agent/get_app_subordinate_list?appid=' + enc(appid) + '&page=' + page + '&limit=' + limit);
    }
    return first;
  }

  function appSubs(appid, page, limit) {
    return get('/agent/agent/get_app_subordinate_list?appid=' + enc(appid) + '&page=' + page + '&limit=' + limit);
  }

  function subPriceDefault(appid) {
    return get('/agent/agent/get_subordinate_price_default?appid=' + enc(appid));
  }

  function subRows(r) {
    return r.rows();
  }

  function accOf(row) {
    if (!row) return '';
    var a = J(row, 'account');
    return a ? a : J(row.agent_info, 'account');
  }

  function nameOf(row) {
    if (!row) return '';
    var a = J(row, 'name');
    return a ? a : J(row.agent_info, 'name');
  }

  function subId(row) {
    if (!row) return '';
    var id = J(row, 'id');
    if (id) return id;
    return J(row.agent_info, 'id');
  }

  async function addSub(account, password, name, qq) {
    var r = await post('/agent/agent/add_subordinate', {
      account: account,
      name: name,
      password: password,
      qq: qq || '',
      add_subordinate_authority: 0,
      divide_subordinate_add_subordinate_authority: 0
    });
    if (!r.ok()) return r;
    var list = await subs(1, 200, '', Ses.curApp());
    var rows = list.rows();
    for (var i = 0; i < rows.length; i++) {
      if (J(rows[i], 'account') === account) {
        return mkResp(1, r.msg || '添加成功');
      }
    }
    return mkResp(-1, '站点没建成：接口没报错但列表里没有这个账号（站点 add_subordinate 的毛病）');
  }

  function subBody(id, account, name, qq, password) {
    var b = {
      id: id,
      account: account,
      name: name,
      qq: qq || '',
      add_subordinate_authority: 0,
      divide_subordinate_add_subordinate_authority: 0
    };
    if (password) b.password = password;
    return b;
  }

  async function subChanged(id, account, name, qq) {
    if (!id) return false;
    var r = await subs(1, 200, '', Ses.curApp());
    var rows = r.rows();
    for (var i = 0; i < rows.length; i++) {
      var o = rows[i];
      if (J(o, 'id') !== id) continue;
      var accOk = !account || J(o, 'account') === account;
      var nameOk = !name || J(o, 'name') === name;
      var qqOk = !qq || J(o, 'qq') === qq;
      return accOk && nameOk && qqOk;
    }
    return false;
  }

  async function editSub(id, account, name, qq, password) {
    var r = await post('/agent/agent/edit_subordinate', subBody(id, account, name, qq, password));
    if (await subChanged(id, account, name, qq)) {
      return mkResp(1, r.msg || '编辑成功');
    }
    return mkResp(-1, '站点没保存：当前服务器跑的是旧版 AgentService.php，改资料只认权限位，昵称/账号/QQ/密码都没写库（升级服务器源码后才生效）');
  }

  async function subPriceMatched(agentId, appid, want) {
    var list = await appSubs(appid, 1, 200);
    var rows = list.rows();
    for (var i = 0; i < rows.length; i++) {
      var o = rows[i];
      if (J(o, 'agent_id') !== agentId) continue;
      var got = o.authority_config && o.authority_config.price ? o.authority_config.price : null;
      var matched = true;
      for (var key in want) {
        if (!Object.prototype.hasOwnProperty.call(want, key)) continue;
        var w = String(want[key] || '');
        var g = got ? String(got[key] === undefined ? '' : got[key]) : '';
        if (!w && !g) continue;
        if (!w || !g) { matched = false; break; }
        var nw = Number(w);
        var ng = Number(g);
        if (!isFinite(nw) || !isFinite(ng) || Math.abs(nw - ng) > 0.0001) { matched = false; break; }
      }
      return matched;
    }
    return false;
  }

  async function setSubPrice(agentId, appid, price) {
    var r = await post('/agent/agent/set_subordinate_authority', {
      agent_id: agentId,
      appid: appid,
      authority_config: { price: price }
    });
    if (r.ok() && await subPriceMatched(agentId, appid, price)) {
      return mkResp(1, r.msg || '设置成功');
    }
    if (!r.ok()) return r;
    return mkResp(-1, '站点没保存价格：接口返回成功但价格没变（旧版 AgentService 的毛病）');
  }

  async function subMoney(id) {
    var r = await subs(1, 200, '', Ses.curApp());
    var rows = r.rows();
    for (var i = 0; i < rows.length; i++) {
      if (J(rows[i], 'id') === id) return J(rows[i], 'money');
    }
    return '';
  }

  async function recharge(id, number, remarks) {
    var before = await subMoney(id);
    var r = await post('/agent/agent/subordinate_recharge', {
      id: id,
      number: number,
      remarks: remarks || ''
    });
    if (!r.ok()) return r;
    var after = await subMoney(id);
    var nb = Number(before);
    var na = Number(after);
    if (before && after && isFinite(nb) && isFinite(na) && na > nb) {
      return mkResp(1, r.msg || '充值成功');
    }
    return mkResp(-1, '站点没到账：接口返回成功但余额没变（请核对金额/站点版本）');
  }

  function moneyLogs(page) {
    return get('/agent/money/get_log_list?page=' + page + '&limit=20');
  }

  function changePassword(password, newPassword, confirm) {
    return post('/agent/account/change_password', {
      password: password,
      new_password: newPassword,
      confirm_password: confirm
    });
  }

  function updateMyInfo(name, qq, account) {
    var b = {};
    if (name) b.name = name;
    if (qq) b.qq = qq;
    if (account) b.account = account;
    return post('/agent/account/update_my_info', b);
  }

  /* ================= 格式化（对齐 Fmt.java） ================= */

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function ymd(d) {
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function ymdhm(d) {
    return ymd(d) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  function moneyText(v) {
    var s = v === null || v === undefined ? '' : String(v).trim();
    if (!s) return '0.00';
    var n = Number(s);
    if (!isFinite(n)) return s;
    var neg = n < 0;
    var fixed = Math.abs(n).toFixed(2);
    var seg = fixed.split('.');
    var ip = seg[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + ip + '.' + seg[1];
  }

  function moneyShort(v) {
    var n = Number(v);
    if (!isFinite(n)) return '0';
    if (Math.abs(n - Math.round(n)) < 1e-9) return String(Math.round(n));
    return n.toFixed(2);
  }

  function parseDate(raw) {
    var m = String(raw).match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/);
    if (!m) return null;
    var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]),
      m[4] ? Number(m[4]) : 0, m[5] ? Number(m[5]) : 0, m[6] ? Number(m[6]) : 0);
    return d.getTime();
  }

  function timeText(v) {
    if (v === null || v === undefined) return '—';
    var raw = String(v).trim();
    if (!raw || raw === '0') return '—';
    if (/^\d+$/.test(raw)) {
      var n = Number(raw);
      if (n > 1e9) {
        var ms = n > 1e12 ? n : n * 1000;
        return ymdhm(new Date(ms));
      }
    }
    if (raw.length > 16 && raw.indexOf('-') >= 0 && raw.indexOf(':') >= 0) return raw.substring(0, 16);
    return raw;
  }

  function shortTime(v) {
    if (v === null || v === undefined) return '—';
    var raw = String(v).trim();
    if (!raw || raw === '0') return '—';
    if (/^\d+$/.test(raw)) {
      var n = Number(raw);
      if (n > 1e9) {
        var d = new Date(n > 1e12 ? n : n * 1000);
        return pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
      }
    }
    var full = timeText(raw);
    if (full.length >= 16) return full.substring(5, 16);
    return full;
  }

  function past(v) {
    if (v === null || v === undefined) return false;
    var raw = String(v).trim();
    if (!raw || raw === '0') return false;
    if (/^\d+$/.test(raw)) {
      var n = Number(raw);
      var sec = n > 1e12 ? Math.floor(n / 1000) : n;
      return sec * 1000 < Date.now();
    }
    var t = parseDate(raw);
    if (t === null) return false;
    return t < Date.now();
  }

  function isOff(row) {
    var d = J(row, 'disable');
    return d === '1' || d.toLowerCase() === 'true';
  }

  function hiddenFlag(hide, type) {
    if (!hide) return false;
    var v = String(hide[String(type)] === undefined ? '' : hide[String(type)]).trim().toLowerCase();
    if (!v || v === '0' || v === 'false' || v === 'null') return false;
    return true;
  }

  /* ================= 卡类型（对齐 Kinds.java） ================= */

  var Kinds = {
    NAMES: ['分钟', '小时', '天', '周', '月', '季', '半年', '年', '永久'],
    LABELS: ['分钟', '小时', '天卡', '周卡', '月卡', '季卡', '半年', '年卡', '永久'],
    TYPES: [0, 1, 2, 3, 4, 7, 8, 5, 6],
    name: function (type) {
      for (var i = 0; i < Kinds.TYPES.length; i++) if (Kinds.TYPES[i] === type) return Kinds.NAMES[i];
      return '天';
    },
    label: function (type) {
      for (var i = 0; i < Kinds.TYPES.length; i++) if (Kinds.TYPES[i] === type) return Kinds.LABELS[i];
      return '天卡';
    },
    label2: function (type) {   // 界面上统一两个字
      var s = Kinds.label(type);
      return s.length === 1 ? s + '卡' : s;
    }
  };

  global.A = {
    Bridge: Bridge,
    Prefs: Prefs,
    Ses: Ses,
    Wrap: Wrap,
    mkResp: mkResp,
    norm: norm,
    request: request,
    get: get,
    post: post,
    enc: enc,
    J: J,
    J2: J2,
    J3: J3,
    toInt: toInt,
    deepArray: deepArray,
    deepInt: deepInt,
    fmt: {
      money: moneyText,
      moneyShort: moneyShort,
      time: timeText,
      shortTime: shortTime,
      past: past
    },
    Kinds: Kinds,
    isOff: isOff,
    hiddenFlag: hiddenFlag,
    repo: {
      captcha: captcha,
      login: login,
      apps: apps,
      self: self,
      appData: appData,
      addCard: addCard,
      cards: cards,
      cardInfo: cardInfo,
      cardPage: cardPage,
      unbind: unbind,
      toggleDisable: toggleDisable,
      subs: subs,
      appSubs: appSubs,
      subPriceDefault: subPriceDefault,
      subRows: subRows,
      accOf: accOf,
      nameOf: nameOf,
      subId: subId,
      addSub: addSub,
      editSub: editSub,
      setSubPrice: setSubPrice,
      recharge: recharge,
      moneyLogs: moneyLogs,
      changePassword: changePassword,
      updateMyInfo: updateMyInfo
    }
  };
})(window);
