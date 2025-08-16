(function(){
  const $ = (id) => document.getElementById(id);
  const fmtINR = (n) => new Intl.NumberFormat('en-IN', { style:'currency', currency:'INR', maximumFractionDigits:2 }).format(n||0);
  const fmtPct = (x) => (x*100).toFixed(2).replace(/\.00$/,'') + ' %';

  // Monthly rate derived from annual nominal compounded m times (m=12 here)
  function monthlyRateFrom(annualRate){
    const m = 12;
    return Math.pow(1 + annualRate / m, m / 12) - 1;
  }

  function addMonths(d, m){
    const x = new Date(d);
    x.setMonth(x.getMonth() + m);
    return x;
  }

  function generateSchedule({ months, monthlyAmount, monthlyRate, due=false }){
    let value = 0;
    const rows = [];
    let total = 0;
    for(let i=1;i<=months;i++){
      if(due){ value += monthlyAmount; value *= (1+monthlyRate); }
      else   { value *= (1+monthlyRate); value += monthlyAmount; }
      total += monthlyAmount;
      rows.push({ month:i, contribution:total, value });
    }
    return { rows, totalContribution: total, maturityValue: value };
  }

  // XIRR for dated cashflows
  function xirr(cashflows, { maxIterations=120, guess=0.12 } = {}){
    if(!cashflows || cashflows.length < 2) return null;
    const t0 = cashflows[0].date.getTime();
    const days = (d) => (d.getTime() - t0) / (1000*60*60*24);
    const f = (r) => cashflows.reduce((acc, {amount, date}) => acc + amount / Math.pow(1+r, days(date)/365), 0);
    const df= (r) => cashflows.reduce((acc, {amount, date}) => acc + (-amount*(days(date)/365)) / Math.pow(1+r, 1 + days(date)/365), 0);

    let rate = guess;
    for(let i=0;i<maxIterations;i++){
      const y = f(rate), yprime = df(rate);
      if(!Number.isFinite(y) || !Number.isFinite(yprime) || Math.abs(yprime) < 1e-12) break;
      const next = rate - y / yprime;
      if(Math.abs(next - rate) < 1e-10) return next;
      rate = next;
    }
    // Fallback bracket + bisection
    let lo=-0.9999, hi=10, flo=f(lo), fhi=f(hi);
    if(isNaN(flo) || isNaN(fhi)) return null;
    if(flo*fhi>0){
      for(let h=10; h<=1000; h*=2){
        hi = h; fhi = f(hi);
        if(flo*fhi<=0) break;
      }
      if(flo*fhi>0) return null;
    }
    for(let i=0;i<200;i++){
      const mid=(lo+hi)/2, fm=f(mid);
      if(Math.abs(fm) < 1e-10) return mid;
      if(flo*fm <= 0){ hi=mid; fhi=fm; } else { lo=mid; flo=fm; }
    }
    return (lo+hi)/2;
  }

  function drawChart(canvas, data){
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0,0,W,H);
    // axes
    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = 1;
    for(let y=H-30; y>20; y-=40){ ctx.beginPath(); ctx.moveTo(40,y); ctx.lineTo(W-10,y); ctx.stroke(); }
    // bounds
    const maxV = Math.max(...data.map(d=>Math.max(d.value, d.contribution)), 1);
    const n = data.length;
    const x = (i)=> 40 + (i/(n-1)) * (W-60);
    const y = (v)=> (H-30) - (v/maxV) * (H-60);

    // Contributions (gray)
    ctx.strokeStyle = '#9ca3af';
    ctx.lineWidth = 2;
    ctx.beginPath();
    data.forEach((d,i)=>{ const X=x(i), Y=y(d.contribution); i?ctx.lineTo(X,Y):ctx.moveTo(X,Y); });
    ctx.stroke();

    // Value (blue)
    ctx.strokeStyle = '#4f46e5';
    ctx.lineWidth = 3;
    ctx.beginPath();
    data.forEach((d,i)=>{ const X=x(i), Y=y(d.value); i?ctx.lineTo(X,Y):ctx.moveTo(X,Y); });
    ctx.stroke();

    // x-axis labels
    ctx.fillStyle = '#6b7280';
    ctx.font = '12px system-ui, sans-serif';
    const marks = 6;
    for(let i=0;i<marks;i++){
      const idx = Math.round(i*(n-1)/(marks-1));
      const tx = String(idx+1);
      ctx.fillText(tx, x(idx)-3, H-10);
    }
  }

  function toCSV(rows){
    const header = 'month,contribution,value';
    const body = rows.map(r => `${r.month},${r.contribution.toFixed(2)},${r.value.toFixed(2)}`).join('\n');
    return header + '\n' + body;
  }

  function download(filename, text){
    const blob = new Blob([text], { type:'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.click();
    URL.revokeObjectURL(url);
  }

  function calculate(){
    const A = Number($('monthly').value || 0);
    const r = Number($('rate').value || 0) / 100;
    const y = Number($('years').value || 0);
    const extraM = Number($('months').value || 0);
    const due = $('timing').value === 'begin';
    const startDateStr = $('startDate').value;

    const months = Math.max(1, Math.round(y*12 + extraM));
    const i = monthlyRateFrom(r);
    const { rows, totalContribution, maturityValue } = generateSchedule({ months, monthlyAmount: A, monthlyRate: i, due });

    // XIRR flows
    let irr = null;
    if(startDateStr){
      const start = new Date(startDateStr);
      const flows = [];
      for(let k=0;k<months;k++){ flows.push({ amount: -A, date: new Date(start.getFullYear(), start.getMonth()+k, start.getDate())}); }
      flows.push({ amount: maturityValue, date: new Date(start.getFullYear(), start.getMonth()+months, start.getDate()) });
      irr = xirr(flows);
    }

    // Update UI
    $('totalInvested').textContent = fmtINR(totalContribution);
    $('maturityValue').textContent = fmtINR(maturityValue);
    $('totalGain').textContent = fmtINR(maturityValue - totalContribution);
    $('xirr').textContent = irr==null ? '—' : (fmtPct(irr));
    $('nmonths').textContent = String(months);
    $('im').textContent = fmtPct(i);

    // Chart
    drawChart($('chart'), rows);

    // Bind CSV
    $('csvBtn').onclick = () => download('sip_schedule.csv', toCSV(rows));
  }

  $('calcBtn').addEventListener('click', calculate);
  $('resetBtn').addEventListener('click', () => {
    $('monthly').value = 5000;
    $('rate').value = 12;
    $('years').value = 10;
    $('months').value = 0;
    $('timing').value = 'end';
    $('startDate').value = '';
    $('totalInvested').textContent = '—';
    $('maturityValue').textContent = '—';
    $('totalGain').textContent = '—';
    $('xirr').textContent = '—';
    $('nmonths').textContent = '—';
    $('im').textContent = '—';
    const ctx = $('chart').getContext('2d'); ctx.clearRect(0,0,$('chart').width,$('chart').height);
  });

  document.getElementById('year').textContent = new Date().getFullYear().toString();
  // Run once at load
  const todayISO = new Date().toISOString().slice(0,10);
  $('startDate').value = todayISO;
  calculate();
})();
