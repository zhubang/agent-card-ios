/* ui.js —— DOM 小工具 / 弹窗 / 抽屉 / 下拉 / 剪贴板 / 长按 */
(function (global) {
  'use strict';

  var A = global.A;

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function clear(node) {
    while (node && node.firstChild) node.removeChild(node.firstChild);
  }

  var toastTimer = null;

  function toast(msg) {
    var host = document.getElementById('toast');
    if (!host) return;
    clear(host);
    var box = el('div', 't', msg === null || msg === undefined ? '' : msg);
    host.appendChild(box);
    host.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      host.classList.add('hidden');
      clear(host);
    }, 2200);
  }

  function overlay() {
    return document.getElementById('overlay');
  }

  function closeOverlay() {
    var o = overlay();
    if (!o) return;
    o.classList.add('hidden');
    o.classList.remove('sheet-wrap');
    o.onclick = null;
    clear(o);
  }

  /* ---------------- 居中对话框 ---------------- */

  function dialog(opts) {
    var o = overlay();
    o.classList.remove('sheet-wrap');
    o.classList.remove('hidden');
    clear(o);

    var box = el('div', 'dialog' + (opts.cls ? ' ' + opts.cls : ''));
    if (opts.width) box.style.maxWidth = opts.width;

    if (opts.title) {
      var hd = el('div', 'hd');
      hd.appendChild(el('span', '', opts.title));
      if (opts.closable !== false) {
        var x = el('div', 'x', '✕');
        x.onclick = function () { closeOverlay(); if (opts.onClose) opts.onClose(); };
        hd.appendChild(x);
      }
      box.appendChild(hd);
      box.appendChild(el('div', 'line'));
    }

    if (opts.body) {
      var bd = el('div', 'bd');
      if (opts.bodyPad !== false) bd.style.paddingTop = '6px';
      if (Array.isArray(opts.body)) {
        opts.body.forEach(function (n) { bd.appendChild(n); });
      } else {
        bd.appendChild(opts.body);
      }
      box.appendChild(bd);
    }

    var btns = opts.buttons || [];
    if (btns.length) {
      var ft = el('div', 'ft');
      btns.forEach(function (b, i) {
        if (i > 0) ft.appendChild(el('div', 'gap'));
        var btn = el('button', 'btn ' + (b.primary ? 'primary' : 'ghost'), b.label);
        btn.onclick = function () {
          if (b.keepOpen) {
            if (b.onClick) b.onClick();
            return;
          }
          closeOverlay();
          if (b.onClick) b.onClick();
        };
        ft.appendChild(btn);
      });
      box.appendChild(ft);
    }

    o.appendChild(box);
    o.onclick = function (ev) {
      if (ev.target === o && opts.closable !== false) {
        closeOverlay();
        if (opts.onClose) opts.onClose();
      }
    };
    return box;
  }

  /* ---------------- 底部抽屉 ---------------- */

  function sheet(opts) {
    var o = overlay();
    o.classList.add('sheet-wrap');
    o.classList.remove('hidden');
    clear(o);

    var box = el('div', 'sheet');
    var grab = el('div', 'grab');
    grab.appendChild(el('i'));
    box.appendChild(grab);

    if (opts.title) {
      var hd = el('div', 'hd');
      hd.style.cssText = 'height:38px;display:flex;align-items:center;position:relative;padding-left:18px;';
      var t = el('span', '', opts.title);
      t.style.cssText = 'font-size:16px;color:#1b1f26;';
      hd.appendChild(t);
      if (opts.closable !== false) {
        var x = el('div', 'x', '✕');
        x.style.cssText = 'position:absolute;right:6px;top:-2px;width:42px;height:42px;display:flex;' +
          'align-items:center;justify-content:center;color:#9ca3af;font-size:15px;';
        x.onclick = function () { closeOverlay(); if (opts.onClose) opts.onClose(); };
        hd.appendChild(x);
      }
      box.appendChild(hd);
      var line = el('div', 'line');
      line.style.cssText = 'height:1px;background:#edeff3;';
      box.appendChild(line);
    }

    if (opts.body) box.appendChild(opts.body);

    var btns = opts.buttons || [];
    if (btns.length) {
      var ft = el('div');
      ft.style.cssText = 'display:flex;justify-content:flex-end;align-items:center;padding:10px 18px 6px;';
      btns.forEach(function (b, i) {
        var btn = el('button', 'btn ' + (b.primary ? 'primary' : 'ghost'), b.label);
        btn.style.cssText = 'height:40px;min-width:' + (b.primary ? 96 : 86) + 'px;' +
          (i > 0 ? 'margin-left:10px;' : '');
        btn.onclick = function () {
          if (b.keepOpen) {
            if (b.onClick) b.onClick();
            return;
          }
          closeOverlay();
          if (b.onClick) b.onClick();
        };
        ft.appendChild(btn);
      });
      box.appendChild(ft);
    }

    o.appendChild(box);
    o.onclick = function (ev) {
      if (ev.target === o && opts.closable !== false) {
        closeOverlay();
        if (opts.onClose) opts.onClose();
      }
    };
    return box;
  }

  /* ---------------- 确认框 ---------------- */

  function confirmBox(title, msg) {
    return new Promise(function (resolve) {
      var body = el('div');
      body.appendChild(el('div', 'dlg-title', title));
      var m = el('div', 'dlg-msg', msg || '');
      body.appendChild(m);
      dialog({
        body: body,
        bodyPad: false,
        cls: 'confirmbox',
        closable: false,
        buttons: [
          { label: '取消', onClick: function () { resolve(false); } },
          { label: '确定', primary: true, onClick: function () { resolve(true); } }
        ]
      });
    });
  }

  /* ---------------- 多字段输入框 ---------------- */

  function inputDialog(title, fields, opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      var body = el('div');
      var inputs = [];
      fields.forEach(function (f, i) {
        var lab = el('div', 'f-label', f.label);
        if (i === 0) lab.style.marginTop = '4px';
        if (f.note) {
          var note = el('span', 'f-def', f.note);
          lab.appendChild(note);
        }
        body.appendChild(lab);
        var inp = el('input', 'boxed f-input');
        inp.value = f.value === undefined || f.value === null ? '' : String(f.value);
        if (f.password) inp.type = 'password';
        if (f.numeric) { inp.inputMode = 'decimal'; inp.setAttribute('inputmode', 'decimal'); }
        if (f.hint) inp.placeholder = f.hint;
        body.appendChild(inp);
        inputs.push(inp);
      });

      dialog({
        title: title,
        body: body,
        bodyPad: false,
        closable: true,
        buttons: [
          { label: '取消', onClick: function () { resolve(null); } },
          {
            label: opts.okLabel || '保存',
            primary: true,
            onClick: function () {
              resolve(inputs.map(function (x) { return x.value.trim(); }));
            }
          }
        ],
        onClose: function () { resolve(null); }
      });

      if (inputs.length) {
        setTimeout(function () { try { inputs[0].focus(); } catch (e) { /* ignore */ } }, 60);
      }
    });
  }

  /* ---------------- 选择列表（下拉/动作面板） ---------------- */

  function pick(title, items, current) {
    return new Promise(function (resolve) {
      var body = el('div', 'actions');
      var done = false;
      items.forEach(function (it, i) {
        var row = el('div', 'it' + (i === current ? ' on' : ''), it);
        row.onclick = function () {
          done = true;
          closeOverlay();
          resolve(i);
        };
        body.appendChild(row);
      });
      sheet({
        title: title,
        body: body,
        closable: true,
        onClose: function () { if (!done) resolve(-1); }
      });
    });
  }

  /* ---------------- 剪贴板 ---------------- */

  async function copy(text) {
    if (!text) return false;
    var r = await A.Bridge.post('copy', { text: text });
    return !!(r && r.ok);
  }

  async function paste() {
    var r = await A.Bridge.post('paste', {});
    return (r && r.text) || '';
  }

  /* ---------------- 长按 ---------------- */

  function longPress(node, cb) {
    var timer = null;
    var start = null;
    function cancel() {
      if (timer) { clearTimeout(timer); timer = null; }
      start = null;
    }
    node.addEventListener('touchstart', function (ev) {
      if (ev.touches.length !== 1) return;
      start = { x: ev.touches[0].clientX, y: ev.touches[0].clientY };
      if (timer) clearTimeout(timer);
      timer = setTimeout(function () {
        timer = null;
        if (global.navigator && navigator.vibrate) { try { navigator.vibrate(10); } catch (e) { /* ignore */ } }
        cb();
      }, 550);
    }, { passive: true });
    node.addEventListener('touchmove', function (ev) {
      if (!start || !ev.touches.length) return;
      var dx = Math.abs(ev.touches[0].clientX - start.x);
      var dy = Math.abs(ev.touches[0].clientY - start.y);
      if (dx > 12 || dy > 12) cancel();
    }, { passive: true });
    node.addEventListener('touchend', cancel, { passive: true });
    node.addEventListener('touchcancel', cancel, { passive: true });
    // 电脑上调试用
    node.addEventListener('mousedown', function () {
      timer = setTimeout(function () { timer = null; cb(); }, 550);
    });
    node.addEventListener('mouseup', cancel);
    node.addEventListener('mouseleave', cancel);
  }

  /* 输入框获得焦点时把它滚到可见区域（键盘弹起遮挡的补救） */
  document.addEventListener('focusin', function (ev) {
    var t = ev.target;
    if (!t || (t.tagName !== 'INPUT' && t.tagName !== 'TEXTAREA')) return;
    setTimeout(function () {
      try { t.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { /* ignore */ }
    }, 320);
  });

  global.UI = {
    el: el,
    clear: clear,
    toast: toast,
    dialog: dialog,
    sheet: sheet,
    closeOverlay: closeOverlay,
    confirm: confirmBox,
    inputs: inputDialog,
    pick: pick,
    copy: copy,
    paste: paste,
    longPress: longPress
  };
})(window);
