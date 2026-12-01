/* mock.js —— 只在浏览器里调试页面时用（App 里根本不会调用）。
 * 打开方式：index.html?mock=1    假登录态；index.html?mock=1&login=1  停留在登录页
 */
(function (global) {
  'use strict';

  var qs = String(global.location && global.location.search || '');
  var active = qs.indexOf('mock') >= 0;
  var stayLogin = qs.indexOf('login=1') >= 0;

  if (active && !stayLogin) {
    global.__PREFS = {
      srv: 'http://210.16.166.160:7847',
      acc: 'zhubang',
      pwd: '123456',
      remember: true,
      autoLogin: false,
      token: 'MOCK-TOKEN',
      agentId: '12',
      curAppId: '3'
    };
  }

  function now() { return Math.floor(Date.now() / 1000); }

  function card(over) {
    var base = {
      card: 'X000000000000',
      id: '1',
      disable: '0',
      status: '0',
      time_type: 2,
      addtime: now() - 3600,
      acttime: 0,
      usetime: 0,
      expire_time: '0',
      endtime: '0',
      remarks: '',
      machine_code_num: '0'
    };
    for (var k in over) {
      if (Object.prototype.hasOwnProperty.call(over, k)) base[k] = over[k];
    }
    return base;
  }

  var CARDS = [
    card({
      card: 'B213A0103E668', id: '101', status: '1', time_type: 4, remarks: '客户A 续费',
      addtime: now() - 20 * 86400, acttime: now() - 20 * 86400, usetime: now() - 20 * 86400,
      expire_time: String(now() + 10 * 86400), endtime: String(now() + 10 * 86400),
      machine_code_num: '1'
    }),
    card({ card: 'C44D2B77A1F05', id: '102', time_type: 2, addtime: now() - 86400 }),
    card({
      card: 'D90E6C21B4A88', id: '103', status: '1', time_type: 6, remarks: '永久卡',
      addtime: now() - 60 * 86400, acttime: now() - 60 * 86400,
      expire_time: '253370736000', endtime: '253370736000'
    }),
    card({
      card: 'E11A2F39C7B46', id: '104', status: '1', time_type: 2, disable: '1',
      addtime: now() - 40 * 86400, acttime: now() - 40 * 86400,
      expire_time: String(now() - 5 * 86400), endtime: String(now() - 5 * 86400)
    }),
    card({
      card: 'F55B7A02D3C91', id: '105', status: '1', time_type: 1, remarks: '小时卡测试',
      addtime: now() - 2 * 86400, acttime: now() - 2 * 86400,
      expire_time: String(now() + 3 * 3600), endtime: String(now() + 3 * 3600)
    }),
    card({ card: 'A33C9E81B2D74', id: '106', time_type: 3, disable: '1', addtime: now() - 5 * 86400 })
  ];

  var PRICES = { '0': '0.10', '1': '0.50', '2': '1.50', '3': '8', '4': '25', '5': '260', '6': '880', '7': '80', '8': '480' };

  var SUBS = [
    {
      id: '8', agent_id: '8', account: 'sub01', name: '小明', qq: '88888', money: '128.50',
      app_binding_count: '1', authority_config: { price: { '2': '2.00', '4': '30' } }
    },
    {
      id: '9', agent_id: '9', account: 'sub02', name: '阿强', qq: '', money: '0',
      app_binding_count: '2'
    },
    {
      agent_info: { id: '10', account: 'sub03', name: '大熊', qq: '66666', money: '52.00' },
      agent_id: '10', app_binding_count: '1', authority_config: { price: { '6': '990' } }
    }
  ];

  var LOGS = [
    { addtime: now() - 3600, ago: '970700.00', after: '970702.82', remarks: '子代充值,应用ID 3' },
    { addtime: now() - 86400, ago: '970730.00', after: '970700.00', remarks: '制卡扣费,应用ID 3' },
    { addtime: now() - 3 * 86400, ago: '970000.00', after: '970730.00', remarks: '上级充值' }
  ];

  function ok(data, msg) {
    return JSON.stringify({ code: 1, msg: msg || 'ok', data: data });
  }

  function handle(op, msg) {
    if (!active) return { error: '没有原生桥（页面需要在 App 里跑）' };

    if (op === 'copy') return { ok: true };
    if (op === 'paste') return { text: 'B213A0103E668' };
    if (op === 'prefs') return { ok: true };
    if (op === 'log') return { ok: true };
    if (op === 'raw') return { b64: '', status: 200 };

    var path = String(msg.path || '');
    var text = '';

    if (path.indexOf('/agent/account/login') === 0) {
      text = ok({ token: 'MOCK-TOKEN', id: '12', account: 'zhubang' });
    } else if (path.indexOf('/agent/index/get_app_list') === 0) {
      text = ok({ list: [{ id: '3', name: '代理客户端' }, { id: '5', name: '测试应用' }] });
    } else if (path.indexOf('/agent/index/get_self_info') === 0) {
      text = ok({
        account: 'zhubang', name: '老板', qq: '10001', money: '970702.82',
        divide_subordinate_add_subordinate_authority: '1'
      });
    } else if (path.indexOf('/agent/index/get_app_data') === 0) {
      text = ok({
        agent_config: {
          notice: 'Muv使用教程及下载地址\nhttps://ai.feishu.cn/wiki/Vr1lLwTSaxilcKkhVyMC014unFc\n'
            + '大白守护使用教程及下载地址\nhttps://ai.feishu.cn/wiki/Uh9xKq4mTp2sVn7bLw3dRf6yJc1aZ',
          hide_show_config: {},
          price: PRICES
        },
        my_authority_config: { price: PRICES, hide_show_config: {} }
      });
    } else if (path.indexOf('/agent/card_app/add_card') === 0) {
      text = ok({
        cards: [{ card: 'AAAA1111BBBB' }, { card: 'CCCC2222DDDD' }, { card: 'EEEE3333FFFF' }],
        batch: { number: '2026120112345678' }
      });
    } else if (path.indexOf('/agent/card_app/get_card_info') === 0) {
      text = ok(card({ card: 'B213A0103E668', id: '101', machine_code: '["A1","B2"]', last_unbinding_time: String(now() - 86400) }));
    } else if (path.indexOf('/agent/card_app/get_card_list') === 0) {
      var lim = /limit=(-?\d+)/.exec(path);
      var limit = lim ? Number(lim[1]) : 20;
      var list = limit === -1 || limit > 100 ? CARDS : CARDS.slice(0, Math.max(0, limit));
      text = ok({ list: list, count: CARDS.length, pages: 1 });
    } else if (path.indexOf('/agent/card_app/unbinding_card') === 0 ||
      path.indexOf('/agent/card_app/disable_enable_card') === 0) {
      text = ok({}, '操作成功');
    } else if (path.indexOf('/agent/agent/get_subordinate_list') === 0) {
      text = ok({ list: SUBS, count: SUBS.length, pages: 1 });
    } else if (path.indexOf('/agent/agent/get_app_subordinate_list') === 0) {
      text = ok({ list: SUBS, count: SUBS.length, pages: 1 });
    } else if (path.indexOf('/agent/agent/get_subordinate_price_default') === 0) {
      text = ok({ price: PRICES });
    } else if (path.indexOf('/agent/agent/add_subordinate') === 0 ||
      path.indexOf('/agent/agent/edit_subordinate') === 0 ||
      path.indexOf('/agent/agent/set_subordinate_authority') === 0 ||
      path.indexOf('/agent/agent/subordinate_recharge') === 0 ||
      path.indexOf('/agent/account/change_password') === 0 ||
      path.indexOf('/agent/account/update_my_info') === 0) {
      text = ok({}, '操作成功');
    } else if (path.indexOf('/agent/money/get_log_list') === 0) {
      text = ok({ list: LOGS, count: LOGS.length, pages: 3 });
    } else {
      text = ok({});
    }

    return { status: 200, text: text };
  }

  global.Mock = { handle: handle, active: active };
})(window);
