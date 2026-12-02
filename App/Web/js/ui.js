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

  function hardHide(o) {
    o.classList.add('hidden');
    o.classList.remove('sheet-wrap');
    o.onclick = null;
    o.style.transition = '';
    o.style.opacity = '';
    clear(o);
  }

  function closeOverlay() {
    var o = overlay();
    if (!o) return;
    var box = o.querySelector ? o.querySelector('.sheet') : null;
    // 底部浮层：先播 180ms 滑出动画再收（安卓 closeSheet）
    if (box && box.__anim && !box.__closing) {
      box.__closing = true;
      var h = box.offsetHeight || 400;
      box.style.transition = 'transform 180ms ease-in';
      box.style.transform = 'translateY(' + (h + 80) + 'px)';
      o.style.transition = 'opacity 180ms';
      o.style.opacity = '0';
      setTimeout(function () { hardHide(o); }, 190);
      return;
    }
    if (box && box.__closing) return;
    hardHide(o);
  }

  /* ---------------- 居中对话框 ---------------- */

  function dialog(opts) {
    var o = overlay();
    o.classList.remove('sheet-wrap');
    o.classList.remove('hidden');
    clear(o);

    var box = el('div', 'dialog' + (opts.cls ? ' ' + opts.cls : ''));
    if (opts.width) {
      var wpx = typeof opts.width === 'number' ? opts.width : parseFloat(opts.width);
      box.style.width = wpx + 'px';
      box.style.maxWidth = wpx + 'px';
    }
    if (opts.height) {
      var hpx = typeof opts.height === 'number' ? opts.height : parseFloat(opts.height);
      box.style.height = hpx + 'px';
    }

    if (opts.title) {
      var hd = el('div', 'hd');
      if (opts.hdLeft) hd.classList.add('left');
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
      if (opts.bdPad === false) bd.classList.add('nopad');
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
      var ft = el('div', 'ft' + (opts.ftClass ? ' ' + opts.ftClass : ''));
      if (opts.ftPad) ft.style.padding = opts.ftPad;
      btns.forEach(function (b, i) {
        if (b.spacer) { ft.appendChild(el('div', 'gap')); return; }
        if (i > 0 && !b.noGap) ft.appendChild(el('div', 'gap'));
        var btn = el('button', 'btn ' + (b.primary ? 'primary' : 'ghost') + (b.cls ? ' ' + b.cls : ''), b.label);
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
      var hd = el('div', 'hd', opts.title);
      if (opts.closable !== false) {
        var x = el('div', 'x', '✕');
        x.onclick = function () { closeOverlay(); if (opts.onClose) opts.onClose(); };
        hd.appendChild(x);
      }
      box.appendChild(hd);
      box.appendChild(el('div', 'line'));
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

    // ---- 入场动画：从底部滑上来 + 背景淡入（安卓 translationY(h+80) → 0 / 220ms） ----
    box.__anim = true;
    var openH = box.offsetHeight || 400;
    o.style.transition = 'none';
    o.style.opacity = '0';
    box.style.transition = 'none';
    box.style.transform = 'translateY(' + (openH + 80) + 'px)';
    requestAnimationFrame(function () {
      if (box.__closing) return;
      o.style.transition = 'opacity 200ms';
      o.style.opacity = '1';
      box.style.transition = 'transform 220ms ease-out';
      box.style.transform = 'translateY(0)';
    });

    // ---- 任意位置下滑关闭，跟手位移（安卓 SwipeDownSheet） ----
    var sy = 0;
    var sx = 0;
    var dragging = false;
    function tstart(ev) {
      if (box.__closing) return;
      var t = ev.touches ? ev.touches[0] : ev;
      sy = t.clientY;
      sx = t.clientX;
      dragging = false;
      box.style.transition = 'none';
    }
    function tmove(ev) {
      if (box.__closing) return;
      var t = ev.touches ? ev.touches[0] : ev;
      var dy = t.clientY - sy;
      var dx = Math.abs(t.clientX - sx);
      if (!dragging) {
        if (dy > 8 && dy > dx) dragging = true;
        else return;
      }
      if (dy > 0) {
        if (ev.cancelable) ev.preventDefault();
        box.style.transform = 'translateY(' + dy + 'px)';
      }
    }
    function tend(ev) {
      if (box.__closing) return;
      var t = (ev.changedTouches && ev.changedTouches[0]) || (ev.touches && ev.touches[0]) || ev;
      if (!dragging) { box.style.transition = ''; return; }
      dragging = false;
      var dy = t.clientY - sy;
      var h = box.offsetHeight || 400;
      if (dy > h * 0.18 || dy > 140) { closeOverlay(); return; }
      box.style.transition = 'transform 160ms ease-out';
      box.style.transform = 'translateY(0)';
    }
    box.addEventListener('touchstart', tstart, { passive: true });
    box.addEventListener('touchmove', tmove, { passive: false });
    box.addEventListener('touchend', tend);
    box.addEventListener('touchcancel', tend);
    return box;
  }

  /* ---------------- 确认框 ---------------- */

  /** 跟安卓一致的弹窗宽度：屏宽比例 + 上限（安卓 Dlg.java 里那段 setLayout） */
  function fitWidth(ratio, cap) {
    var vw = global.innerWidth || 390;
    return Math.round(Math.min(vw * ratio, cap));
  }

  function fitHeight(ratio) {
    var vh = global.innerHeight || 800;
    return Math.round(vh * ratio);
  }

  function confirmBox(title, msg) {
    return new Promise(function (resolve) {
      var body = el('div');
      body.appendChild(el('div', 'dlg-title', title));
      var m = el('div', 'dlg-msg', msg || '');
      body.appendChild(m);
      dialog({
        body: body,
        bodyPad: false,
        bdPad: false,
        cls: 'confirmbox',
        closable: false,
        width: fitWidth(0.78, 320),
        ftPad: '16px 18px 18px',
        ftClass: 'center gap16',
        buttons: [
          { label: '取消', cls: 'w110', onClick: function () { resolve(false); } },
          { label: '确定', primary: true, cls: 'w110', onClick: function () { resolve(true); } }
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
        bdPad: false,
        closable: true,
        width: fitWidth(0.82, 360),
        ftPad: '10px 18px 14px',
        buttons: [
          { label: '取消', onClick: function () { resolve(null); } },
          { spacer: true },
          {
            label: opts.okLabel || '保存',
            primary: true,
            noGap: true,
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
    var firedAt = 0;
    function fire() {
      firedAt = Date.now();
      if (global.navigator && navigator.vibrate) { try { navigator.vibrate(10); } catch (e) { /* ignore */ } }
      cb();
    }
    function cancel() {
      if (timer) { clearTimeout(timer); timer = null; }
      start = null;
    }
    node.addEventListener('touchstart', function (ev) {
      if (ev.touches.length !== 1) return;
      start = { x: ev.touches[0].clientX, y: ev.touches[0].clientY };
      if (timer) clearTimeout(timer);
      timer = setTimeout(function () { timer = null; fire(); }, 550);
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
      timer = setTimeout(function () { timer = null; fire(); }, 550);
    });
    node.addEventListener('mouseup', cancel);
    node.addEventListener('mouseleave', cancel);
    // 长按触发后浏览器还会补一个 click：吞掉它，避免一次长按弹两个 toast
    node.addEventListener('click', function (ev) {
      if (firedAt && Date.now() - firedAt < 900) {
        firedAt = 0;
        ev.stopImmediatePropagation();
        ev.preventDefault();
      }
    }, true);
  }


  /* ---------------- 贴控件下沿的下拉（安卓 Ui.dropdown） ---------------- */

  var curDrop = null;

  function closeDropdown() {
    if (curDrop && curDrop.parentNode) curDrop.parentNode.removeChild(curDrop);
    curDrop = null;
  }

  function dropdown(anchor, items, selected, onPick) {
    // 点同一个锚点：收起（再点一次开关的效果）
    if (curDrop && curDrop.__anchor === anchor) { closeDropdown(); return null; }
    closeDropdown();
    if (!anchor || !items || !items.length) return;
    var r = anchor.getBoundingClientRect();
    var box = el('div', 'dropdown');
    box.style.left = r.left + 'px';
    box.style.top = (r.bottom + 2) + 'px';
    box.style.width = r.width + 'px';
    box.style.maxHeight = '262px';
    box.__anchor = anchor;

    items.forEach(function (txt, i) {
      var row = el('div', 'row' + (i === selected ? ' on' : ''), txt);
      var picked = false;
      function pick(ev) {
        if (ev) { ev.preventDefault(); ev.stopPropagation(); }
        if (picked) return;
        picked = true;
        closeDropdown();
        if (onPick) onPick(i);
      }
      row.addEventListener('touchstart', pick, { passive: false });
      row.onclick = pick;
      box.appendChild(row);
    });

    document.body.appendChild(box);
    var rect = box.getBoundingClientRect();
    if (rect.bottom > (global.innerHeight || 800) - 8) {
      var upTop = r.top - 2 - Math.min(rect.height, 262);
      box.style.top = Math.max(8, upTop) + 'px';
    }
    curDrop = box;
    return box;
  }

  document.addEventListener('touchstart', function (ev) {
    if (curDrop && !curDrop.contains(ev.target)) closeDropdown();
  }, { passive: true });
  document.addEventListener('mousedown', function (ev) {
    if (curDrop && !curDrop.contains(ev.target)) closeDropdown();
  });
  global.addEventListener('scroll', closeDropdown, true);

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
    longPress: longPress,
    dropdown: dropdown,
    closeDropdown: closeDropdown,
    fitWidth: fitWidth,
    fitHeight: fitHeight
  };
})(window);
