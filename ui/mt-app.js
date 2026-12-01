(function () {
  'use strict';

  var STORAGE_KEY = 'mt_dy_orders_v1';
  var timerId = null;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function showToast(msg) {
    var el = $('#mt-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-show');
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove('is-show'); }, 2600);
  }

  function loadOrders() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) { return []; }
  }

  function saveOrder(rec) {
    try {
      var list = loadOrders();
      list.unshift(rec);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, 50)));
    } catch (e) {}
  }

  function openModal(id) {
    var bd = document.getElementById(id);
    if (bd) bd.classList.add('is-open');
  }

  function closeAllModals() {
    $$('.mt-backdrop.is-open').forEach(function (el) { el.classList.remove('is-open'); });
    if (timerId) { clearInterval(timerId); timerId = null; }
  }

  // Mobile Menu
  var menuBtn = $('#mt-menu-btn');
  var drawer = $('#mt-mob-drawer');
  if (menuBtn && drawer) {
    menuBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = drawer.classList.toggle('is-open');
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    drawer.addEventListener('click', function (e) {
      if (e.target.tagName === 'A' || e.target.tagName === 'BUTTON') {
        drawer.classList.remove('is-open');
        menuBtn.setAttribute('aria-expanded', 'false');
      }
    });
  }

  // Global outside click & Escape dismissal
  document.addEventListener('click', function (e) {
    if (drawer && drawer.classList.contains('is-open') && !drawer.contains(e.target) && e.target !== menuBtn) {
      drawer.classList.remove('is-open');
      if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
    }
    if (e.target.classList && e.target.classList.contains('mt-backdrop')) {
      closeAllModals();
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (drawer) drawer.classList.remove('is-open');
      closeAllModals();
    }
  });

  $$('[data-close-modal]').forEach(function (btn) {
    btn.addEventListener('click', closeAllModals);
  });

  // Top tool buttons
  $$('[data-open-lookup]').forEach(function (btn) {
    btn.addEventListener('click', function () { openModal('mt-lookup-modal'); });
  });
  $$('[data-open-ticket]').forEach(function (btn) {
    btn.addEventListener('click', function () { openModal('mt-ticket-modal'); });
  });

  // Homepage 6-category JS filter
  var filterBtns = $$('.mt-fbtn');
  var cards = $$('.mt-card');
  if (filterBtns.length && cards.length) {
    filterBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var cat = btn.getAttribute('data-cat');
        filterBtns.forEach(function (b) { b.classList.remove('is-active'); });
        btn.classList.add('is-active');
        cards.forEach(function (c) {
          var show = (cat === '全部' || c.getAttribute('data-cat') === cat);
          c.classList.toggle('is-hidden', !show);
        });
      });
    });
  }

  // Order lookup form (localStorage verification)
  var lookupForm = $('#mt-lookup-form');
  if (lookupForm) {
    lookupForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = ($('#mt-lu-email').value || '').trim().toLowerCase();
      var oid = ($('#mt-lu-oid').value || '').trim().toUpperCase();
      var box = $('#mt-lookup-res');
      if (!email || email.indexOf('@') < 1) {
        showToast('请输入有效的下单电子邮箱');
        return;
      }
      var list = loadOrders();
      var matches = list.filter(function (r) {
        if ((r.email || '').toLowerCase() !== email) return false;
        if (oid && (r.orderId || '').toUpperCase() !== oid) return false;
        return true;
      });
      box.classList.add('is-show');
      if (!matches.length) {
        box.innerHTML = '<strong>未查询到匹配订单</strong><p style="margin:6px 0 0;color:#475569;">请核对下单邮箱与订单号是否一致，或确认是否已在当前浏览器提交订单。</p>';
        return;
      }
      var r = matches[0];
      box.innerHTML =
        '<div class="mt-order-row"><span>订单编号</span><strong>' + r.orderId + '</strong></div>' +
        '<div class="mt-order-row"><span>商品名称</span><strong>' + r.productName + '</strong></div>' +
        '<div class="mt-order-row"><span>采购数量</span><strong>' + r.qty + ' 个</strong></div>' +
        '<div class="mt-order-row"><span>收件邮箱</span><strong>' + r.email + '</strong></div>' +
        '<div class="mt-order-row"><span>订单总额</span><strong>$' + r.total + ' USD</strong></div>' +
        '<div class="mt-order-row"><span>当前状态</span><strong style="color:#E11D48;">待完成支付（支付后1–5分钟自动发卡）</strong></div>';
    });
  }

  // After-sales ticket form
  var ticketForm = $('#mt-ticket-form');
  if (ticketForm) {
    ticketForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var em = ($('#mt-tk-email').value || '').trim();
      var oid = ($('#mt-tk-oid').value || '').trim();
      var desc = ($('#mt-tk-desc').value || '').trim();
      if (!em || em.indexOf('@') < 1) { showToast('请填写正确的联系邮箱'); return; }
      if (!oid) { showToast('请填写订单编号'); return; }
      if (desc.length < 6) { showToast('请简要描述首登遇到的异常情况'); return; }
      ticketForm.reset();
      closeAllModals();
      showToast('售后工单已登记，核查结果将发送至您的邮箱');
    });
  }

  // Detail page checkout
  var coRoot = $('#mt-checkout');
  if (coRoot && window.MT_PAY_CFG) {
    var cfg = window.MT_PAY_CFG;
    var unitPrice = parseFloat(coRoot.getAttribute('data-price') || '0');
    var productName = coRoot.getAttribute('data-name') || '';
    var selectedNet = cfg.networks[0];

    var chainsWrap = $('#mt-chains');
    if (chainsWrap) {
      chainsWrap.innerHTML = '';
      cfg.networks.forEach(function (net, idx) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'mt-chain-opt' + (idx === 0 ? ' is-selected' : '');
        btn.innerHTML = '<img src="' + net.icon + '" width="34" height="34" alt="" decoding="async">' +
                        '<span class="mt-chain-name">' + net.label + '</span>';
        btn.addEventListener('click', function () {
          $$('.mt-chain-opt', chainsWrap).forEach(function (b) { b.classList.remove('is-selected'); });
          btn.classList.add('is-selected');
          selectedNet = net;
        });
        chainsWrap.appendChild(btn);
      });
    }

    var qtyInput = $('#mt-qty');
    var totalEl = $('#mt-total-val');
    function updateTotal() {
      var q = parseInt(qtyInput.value, 10);
      if (isNaN(q) || q < 1) q = 1;
      if (q > 99) q = 99;
      qtyInput.value = q;
      totalEl.textContent = '$' + (unitPrice * q).toFixed(2) + ' USD';
    }
    $('#mt-qty-dec').addEventListener('click', function () {
      qtyInput.value = Math.max(1, (parseInt(qtyInput.value, 10) || 1) - 1);
      updateTotal();
    });
    $('#mt-qty-inc').addEventListener('click', function () {
      qtyInput.value = Math.min(99, (parseInt(qtyInput.value, 10) || 1) + 1);
      updateTotal();
    });
    qtyInput.addEventListener('change', updateTotal);

    var buyBtn = $('#mt-buy-btn');
    buyBtn.addEventListener('click', function () {
      var email = ($('#mt-email').value || '').trim();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        showToast('请先输入正确的收货电子邮箱');
        $('#mt-email').focus();
        return;
      }
      var qty = Math.max(1, parseInt(qtyInput.value, 10) || 1);
      var totalStr = (unitPrice * qty).toFixed(2);
      var oid = 'DY' + String(Math.floor(100000 + Math.random() * 900000)) + String(Date.now()).slice(-4);

      buyBtn.disabled = true;
      buyBtn.textContent = '正在生成订单...';
      setTimeout(function () {
        buyBtn.textContent = '订单已生成，正在调起支付...';
        saveOrder({
          orderId: oid,
          productName: productName,
          qty: qty,
          email: email,
          network: selectedNet.label,
          total: totalStr
        });
        setTimeout(function () {
          buyBtn.disabled = false;
          buyBtn.textContent = '立即购买';
          openPayModal(oid, productName, qty, email, totalStr, selectedNet);
        }, 420);
      }, 650);
    });

    function openPayModal(oid, itemTitle, qty, email, totalStr, net) {
      $('#mt-pm-oid').textContent = oid;
      $('#mt-pm-title').textContent = itemTitle;
      $('#mt-pm-qty').textContent = qty + ' 个';
      $('#mt-pm-email').textContent = email;
      $('#mt-pm-net').textContent = net.label;
      $('#mt-pm-total').textContent = '$' + totalStr + ' USD';
      $('#mt-pm-addr').textContent = net.address;
      var qrImg = $('#mt-pm-qr');
      qrImg.src = net.qr;
      qrImg.width = cfg.qrSize || 176;
      qrImg.height = cfg.qrSize || 176;

      var copyBtn = $('#mt-copy-addr');
      copyBtn.onclick = function () {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(net.address).then(function () {
            showToast('收款地址已复制，请核对网络后转账');
          });
        } else {
          showToast('请长按地址手动复制');
        }
      };

      var secs = (cfg.countdownMinutes || 25) * 60;
      var cdEl = $('#mt-pm-timer');
      function renderCd() {
        var m = Math.floor(secs / 60);
        var s = secs % 60;
        cdEl.textContent = '请在规定时间内完成支付 ' + (m < 10 ? '0' + m : m) + ':' + (s < 10 ? '0' + s : s);
        if (secs <= 0) {
          clearInterval(timerId);
          cdEl.textContent = '倒计时已结束，请重新下单';
        }
        secs--;
      }
      if (timerId) clearInterval(timerId);
      renderCd();
      timerId = setInterval(renderCd, 1000);
      openModal('mt-pay-modal');
    }
  }
})();
