'use strict';
(() => {
  const el = id => document.getElementById(id);
  const base = 'https://ipjunkptyloqufbirgep.supabase.co';
  const apikey = 'sb_publishable_0o0dcUIXDMyfICK0NY8hSw_IBW9LLBY';
  const currency = new Intl.NumberFormat('vi-VN',{style:'currency',currency:'VND'});
  const states = {pending:'Chờ xác nhận', confirmed:'Đã xác nhận', completed:'Hoàn thành', cancelled:'Đã hủy'};
  const payments = {pending:'Chờ thanh toán', paid:'Đã thanh toán', refunded:'Đã hoàn tiền'};
  let token, timer, orders = [], version = 0;
  async function post(path, data, jwt) {
    const headers = {apikey, 'Content-Type':'application/json'};
    if (jwt) headers.Authorization = 'Bearer ' + jwt;
    const res = await fetch(base + path, {method:'POST', headers, body:JSON.stringify(data),
      cache:'no-store', credentials:'omit', redirect:'error', signal:AbortSignal.timeout(15000)});
    if (!res.ok) throw new Error(String(res.status));
    return res.status === 204 ? null : res.json();
  }
  function logout(message = '') {
    ++version;
    if (token) post('/auth/v1/logout?scope=local', {}, token).catch(()=>{});
    token = null;
    clearTimeout(timer);
    orders = [];
    el('panel').hidden = true;
    el('login').hidden = false;
    el('submit').disabled = false;
    el('login').reset();
    el('search').value = el('status').value = '';
    render();
    el('notice').textContent = message;
  }
  function render() {
    const query = el('search').value.trim().toLowerCase();
    const status = el('status').value;
    el('total').textContent = orders.length;
    el('pending').textContent = orders.filter(o=>o.payment_status==='pending' && o.booking_status!=='cancelled').length;
    el('confirmed').textContent = orders.filter(o=>o.booking_status==='confirmed').length;
    el('paid').textContent = currency.format(orders.reduce((sum,o)=>sum+(o.payment_status==='refunded'?0:o.paid_amount),0));
    const rows = el('rows');
    rows.replaceChildren();
    for (const o of orders) {
      if (status && o.booking_status !== status) continue;
      if (![o.booking_code,o.guest_name,o.guest_phone].some(v=>v.toLowerCase().includes(query))) continue;
      const tr = rows.insertRow();
      for (const v of [o.booking_code,o.guest_name+' · '+o.guest_phone,o.room_code,o.check_in+' → '+o.check_out,
        currency.format(o.total_amount),currency.format(o.paid_amount),payments[o.payment_status],states[o.booking_status]]) {
        tr.insertCell().textContent = v;
      }
    }
    el('empty').hidden = rows.children.length > 0;
    el('empty').textContent = orders.length ? 'Không tìm thấy đơn phù hợp.' : 'Chưa có đơn trong Supabase Banla.';
  }
  async function refresh() {
    const current = version;
    el('refresh').disabled = true;
    try {
      const data = new Map();
      for (let offset=0; ;offset+=100) {
        const page = await post('/rest/v1/rpc/banla_admin_orders',{page_offset:offset},token);
        if (current !== version) return;
        if (!Array.isArray(page)) throw new Error();
        for (const order of page) data.set(order.booking_code,order);
        if (page.length < 100) break;
      }
      orders = [...data.values()];
      render();
      el('login').hidden = true;
      el('panel').hidden = false;
      el('notice').textContent = '';
    } catch (e) {
      if (current === version) logout(e.message==='403'?'Tài khoản chưa được cấp quyền quản trị.':'Không tải được đơn. Vui lòng đăng nhập lại.');
    } finally { el('refresh').disabled = false; }
  }
  el('login').onsubmit = async event => {
    event.preventDefault();
    const current = ++version;
    el('submit').disabled = true;
    el('notice').textContent = 'Đang kết nối…';
    try {
      const auth = await post('/auth/v1/token?grant_type=password',{email:el('email').value.trim(),password:el('password').value});
      if (current !== version) return;
      if (!auth.access_token) throw new Error();
      token = auth.access_token;
      el('password').value = '';
      timer = setTimeout(()=>logout('Phiên đã hết hạn.'),Math.min(auth.expires_in,1800)*1000);
      await refresh();
    } catch (e) {
      if (current === version) logout(e.message==='400'?'Kiểm tra lại email và mật khẩu.':'Không thể đăng nhập. Vui lòng thử lại.');
    }
  };
  el('search').oninput = el('status').onchange = render;
  el('refresh').onclick = refresh;
  el('logout').onclick = ()=>logout();
  window.addEventListener('pagehide',()=>logout());
})();
