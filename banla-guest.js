(() => {
  const active = ['banlaboutiquedalat.com','www.banlaboutiquedalat.com'].includes(location.hostname);
  if (!active) return;
  const url = 'https://ipjunkptyloqufbirgep.supabase.co/rest/v1/rpc/banla_guest';
  async function api(op,d) {
    const r = await fetch(url,{method:'POST',headers:{apikey:'sb_publishable_0o0dcUIXDMyfICK0NY8hSw_IBW9LLBY','Content-Type':'application/json'},
      body:JSON.stringify({op,d}),credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(25000)});
    if (!r.ok) throw Error('Banla '+r.status);
    return r.json();
  }
  const keys = new Map();
  function ticket(code) {
    try {return keys.get(code)||localStorage.getItem('banla-ticket-'+code)} catch {return keys.get(code)}
  }
  async function request(data,option,due) {
    const token=crypto.randomUUID();
    const row=await api('request',{...data,option,ticket:token});
    if (!/^BL[A-Z0-9]{6}$/.test(row.code)||row.due!==due) throw Error('Price mismatch');
    keys.set(row.code,token);
    try {localStorage.setItem('banla-ticket-'+row.code,token)} catch {}
    return row.code;
  }
  async function encode(file) {
    if (!file||!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>10*1024*1024) throw Error('format');
    const img=await createImageBitmap(file);
    try {
      if (img.width*img.height>40000000) throw Error('format');
      const c=document.createElement('canvas');
      for (const size of [1800,1440,1200,960]) {
        const scale=Math.min(1,size/Math.max(img.width,img.height));
        c.width=Math.round(img.width*scale);c.height=Math.round(img.height*scale);
        const ctx=c.getContext('2d');
        ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);
        const jpeg=c.toDataURL('image/jpeg',.84).split(',')[1];
        if (jpeg.length<=600000) return jpeg;
      }
      throw Error('format');
    } finally {img.close()}
  }
  const status=code=>api('status',{code,ticket:ticket(code)});
  function attach(box,code) {
    if (!box||!ticket(code)) return;
    box.innerHTML='<strong>Biên lai chuyển khoản</strong><p>Chọn ảnh JPG, PNG hoặc WebP tối đa 10 MB. Che thông tin không liên quan. Giữ rõ mã giao dịch, số tiền và nội dung chuyển khoản.</p><input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Ảnh biên lai" style="max-width:100%"><button class="banla-gold-btn" type="button" style="padding:10px;margin:8px 0">Gửi ảnh biên lai</button><div role="status"></div>';
    const field=box.querySelector('input'),send=box.querySelector('button'),note=box.querySelector('[role=status]');
    function show(proof) {
      if (!box.isConnected) return;
      field.hidden=send.hidden=proof==='waiting'||proof==='approved';
      note.textContent=({waiting:'Đã nhận ảnh. Lễ tân đang đối chiếu giao dịch.',rejected:'Ảnh chưa khớp. Vui lòng kiểm tra và gửi lại.',approved:'Đã xác nhận thanh toán.'})[proof]||'Ảnh biên lai không tự xác nhận thanh toán.';
    }
    box.updateProof=show;
    show(null);
    status(code).then(r=>show(r.proof)).catch(()=>{});
    send.onclick=async()=>{
      if(!field.files.length){note.textContent='Vui lòng chọn ảnh.';return}
      send.disabled=true;note.textContent='Đang gửi…';
      try {
        const jpeg=await encode(field.files[0]);
        await api('send',{code,ticket:ticket(code),jpeg});
        field.value='';show('waiting');
      } catch(e) {note.textContent=e.message==='format'?'Chọn ảnh JPG, PNG hoặc WebP tối đa 10 MB.':'Chưa xác nhận được ảnh. Tải lại phiếu để kiểm tra hoặc liên hệ lễ tân.'}
      finally {send.disabled=false}
    };
  }
  window.BanlaGuest={request,status,attach,ticket,lookup:(code,contact)=>api('lookup',{code,contact})};
})();
