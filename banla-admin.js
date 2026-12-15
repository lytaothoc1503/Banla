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
  const desk=(op,d={})=>post('/rest/v1/rpc/banla_desk',{op,d},token);
  let setup=false,review=null;
  const modal=el('review');
  function clearReview() {
    review=null;
    modal.close();
    el('proof').removeAttribute('src');
    el('decision').reset();
    el('feedback').textContent='';
  }
  modal.oncancel=clearReview;
  el('dismiss').onclick=clearReview;
  async function openProof(o) {
    const current=version;
    el('notice').textContent='Đang tải ảnh…';
    try {
      const result=await desk('view',{code:o.booking_code});
      if (current!==version) return;
      review={code:o.booking_code,version:result.version};
      el('proof').src='data:image/jpeg;base64,'+result.jpeg;
      el('receiptTitle').textContent=o.booking_code+' · '+o.guest_name;
      el('expected').textContent=(o.payment_option==='deposit_50'?'Cọc 50%':'Trả đủ sau ưu đãi')+' · '+currency.format(o.amount_due);
      el('decision').hidden=o.proof!=='waiting';
      el('notice').textContent='';
      modal.showModal();
    } catch {if(current===version) el('notice').textContent='Không đọc được ảnh. Hãy làm mới hoặc đăng nhập lại.'}
  }
  async function decide(op) {
    if(!review||!confirm(op==='approve'?'Đã đối chiếu sao kê và có phòng cho đơn '+review.code+'? Xác nhận khoản thu và đặt phòng.':'Từ chối ảnh của '+review.code+' và yêu cầu khách gửi lại?'))return;
    const current=version;
    el('approve').disabled=el('reject').disabled=true;
    try {
      await desk(op,{...review,amount:el('amount').value,reference:el('reference').value.trim()});
      if(current!==version)return;
      clearReview();await refresh();
    } catch {el('feedback').textContent='Chưa duyệt được. Kiểm tra số tiền, mã giao dịch trùng và tải lại trạng thái trước khi thử lại.'}
    finally {el('approve').disabled=el('reject').disabled=false}
  }
  el('decision').onsubmit=e=>{e.preventDefault();decide('approve')};
  el('reject').onclick=()=>decide('reject');
  el('back').onclick=()=>logout();
  el('unlock').onsubmit=async e=>{
    e.preventDefault();
    const current=version,pin=el('pin').value;
    if(setup&&pin!==el('again').value){el('notice').textContent='Hai lần nhập PIN chưa khớp.';return}
    el('unlock').reset();el('continue').disabled=true;
    try {
      const result=await desk(setup?'setup':'login',{pin});
      if(current!==version)return;
      if(result!=='ok'){el('notice').textContent=result==='blocked'?'Đã khóa PIN tạm thời. Thử lại sau 15 phút.':'PIN chưa đúng. Sau 5 lần sai, tài khoản sẽ khóa PIN 15 phút.';return}
      el('unlock').hidden=true;await refresh();
    }catch{if(current===version)logout('Vui lòng đăng nhập lại để kiểm tra PIN.')}
    finally{el('continue').disabled=false}
  };


  function logout(message = '') {
    ++version;
    clearReview();
    el('unlock').reset();
    el('unlock').hidden=true;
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
        currency.format(o.total_amount),currency.format(o.paid_amount),o.payment_status==='paid'&&o.payment_option==='deposit_50'?'Đã cọc 50%':payments[o.payment_status],states[o.booking_status]]) {
        tr.insertCell().textContent = v;
      }
      const cell=tr.insertCell();
      if(o.proof==='waiting'||o.proof==='approved'){
        const button=document.createElement('button');
        button.textContent=o.proof==='waiting'?'Xem và duyệt':'Xem ảnh';
        button.onclick=()=>openProof(o);
        cell.append(button);
      }else cell.textContent=o.proof==='rejected'?'Chờ gửi lại':'Chưa có ảnh';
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
        const page = await desk('list',{offset});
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
      const mode=await desk('mode');
      if(current!==version)return;
      setup=mode.setup;
      el('pinTitle').textContent=setup?'Đặt PIN quản trị':'Nhập PIN quản trị';
      el('repeat').hidden=!setup;el('again').required=setup;
      el('login').hidden=true;el('unlock').hidden=false;
      el('notice').textContent='';el('pin').focus();
    } catch (e) {
      if (current === version) logout(e.message==='403'?'Tài khoản chưa được cấp quyền.':e.message==='400'?'Kiểm tra lại email và mật khẩu.':'Không thể đăng nhập. Vui lòng thử lại.');
    }
  };
  el('search').oninput = el('status').onchange = render;
  el('refresh').onclick = refresh;
  el('logout').onclick = ()=>logout();
  window.addEventListener('pagehide',()=>logout());
})();
