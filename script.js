const fmt = n => '₹' + Math.round(n || 0).toLocaleString('en-IN');

function calcTax(gross) {
    if (!gross) return 0;
    let taxable = Math.max(0, (gross * 12) - 75000);
    let tax = 0;
    const slabs = [400000, 800000, 1200000, 1600000, 2000000, 2400000];
    const rates = [0, 0.05, 0.10, 0.15, 0.20, 0.25, 0.30];
    let prev = 0;
    for(let i=0; i<slabs.length; i++){
        if(taxable > prev) tax += (Math.min(taxable, slabs[i]) - prev) * rates[i];
        prev = slabs[i];
    }
    if(taxable > 2400000) tax += (taxable - 2400000) * 0.30;
    return (taxable <= 1200000) ? 0 : (tax * 1.04) / 12;
}

function runLogic() {
    const gross = parseFloat(document.getElementById('grossPay').value) || 0;
    document.getElementById('monthlyTax').value = Math.round(calcTax(gross));
}

function addDynamic(id) {
    const div = document.createElement('div');
    div.className = 'list-item';
    div.innerHTML = `
        <input type="text" placeholder="Others">
        <input type="number" class="val" placeholder="0" oninput="runLogic()">
        <button style="color:red;background:none;border:none;cursor:pointer;font-weight:bold;font-size:18px" onclick="this.parentElement.remove();runLogic()">×</button>
    `;
    document.getElementById(id).appendChild(div);
}

function getItems(id) {
    return [...document.querySelectorAll(`#${id} .list-item`)].map(row => ({
        label: row.querySelector('input[type="text"]').value.trim() || "Others",
        amount: parseFloat(row.querySelector('.val').value) || 0
    }));
}

function gatherData() {
    const gross = parseFloat(document.getElementById('grossPay').value) || 0;
    const otherIncs = getItems('otherIncList');
    const totalInc = gross + otherIncs.reduce((a,b)=>a+b.amount,0);
    
    const mTax = calcTax(gross);
    const pf = parseFloat(document.getElementById('pf').value) || 0;
    const pt = parseFloat(document.getElementById('pt').value) || 0;
    const otherDeds = getItems('deductList');
    const totalDed = mTax + pf + pt + otherDeds.reduce((a,b)=>a+b.amount,0);
    
    const netInc = totalInc - totalDed;
    const foir = parseFloat(document.getElementById('foirPct').value) || 0;
    const foirAmt = netInc * (foir/100);
    
    const emiItems = getItems('emiList');
    const existingEmis = emiItems.reduce((a,b)=>a+b.amount,0);
    const eligibleEmi = Math.max(0, foirAmt - existingEmis);
    
    const roi = parseFloat(document.getElementById('roi').value) || 0;
    const tenure = parseInt(document.getElementById('tenure').value) || 0;
    const r = (roi/12)/100;
    const n = tenure * 12;
    const maxLoan = (r > 0 && n > 0) ? (eligibleEmi * (1 - Math.pow(1 + r, -n)) / r) : 0;
    const totalInt = (eligibleEmi * n) - maxLoan;
    
    return { 
        gross, otherIncs, totalInc, mTax, pf, pt, otherDeds, totalDed, 
        netInc, foir, foirAmt, emiItems, eligibleEmi, maxLoan, 
        tenure, roi, totalInt, totalPayable: maxLoan + totalInt, 
        takeHome: (netInc - eligibleEmi - existingEmis) 
    };
}

function showResults() {
    const data = gatherData();
    document.getElementById('curDate').innerText = new Date().toLocaleDateString('en-GB');
    
    document.getElementById('t1').innerHTML = `
        <tr><td>Gross Pay</td><td>${fmt(data.gross)}</td></tr>
        ${data.otherIncs.map(i => `<tr><td>${i.label}</td><td>${fmt(i.amount)}</td></tr>`).join('')}
        <tr class="highlight-row"><td>Total Income</td><td>${fmt(data.totalInc)}</td></tr>
    `;

    document.getElementById('t2').innerHTML = `
        <tr><td>Monthly Tax</td><td>${fmt(data.mTax)}</td></tr>
        <tr><td>Provident Fund (PF) contribution</td><td>${fmt(data.pf)}</td></tr>
        <tr><td>Professional Tax</td><td>${fmt(data.pt)}</td></tr>
        ${data.otherDeds.map(i => `<tr><td>${i.label}</td><td>${fmt(i.amount)}</td></tr>`).join('')}
        <tr class="highlight-row"><td>Total Deductions</td><td>${fmt(data.totalDed)}</td></tr>
    `;

    document.getElementById('t3_val').innerText = fmt(data.netInc);

    document.getElementById('t4').innerHTML = `
        <tr><td>FOIR Ratio Applied</td><td>${data.foir}%</td></tr>
        <tr><td>Max EMI</td><td>${fmt(data.foirAmt)}</td></tr>
        ${data.emiItems.map(i => `<tr><td>EMI: ${i.label}</td><td>-${fmt(i.amount)}</td></tr>`).join('')}
        <tr class="highlight-row"><td>ELIGIBLE NEW EMI</td><td>${fmt(data.eligibleEmi)}</td></tr>
        <tr><td>Post-EMI Take Home</td><td>${fmt(data.takeHome)}</td></tr>
    `;

    document.getElementById('t5').innerHTML = `
        <tr><td>Loan Tenure</td><td>${data.tenure} Years</td></tr>
        <tr><td>Max EMI Capacity</td><td>${fmt(data.eligibleEmi)}</td></tr>
        <tr class="highlight-row"><td>MAX ELIGIBLE LOAN</td><td>${fmt(data.maxLoan)}</td></tr>
        <tr><td>Total Interest Payable</td><td>${fmt(data.totalInt)}</td></tr>
        <tr class="highlight-row"><td>TOTAL AMOUNT PAID (P+I)</td><td>${fmt(data.totalPayable)}</td></tr>
    `;

    toggleScreen();
}

function toggleScreen() {
    document.getElementById('input-screen').classList.toggle('hide');
    document.getElementById('output-screen').classList.toggle('hide');
}

function downloadExcel() {
    const d = gatherData();
    const rows = [
        ["FOIR ANALYTICAL ASSESSMENT REPORT"],
        ["Assessment Date", new Date().toLocaleDateString('en-GB')],
        [],
        ["TABLE 1: MONTHLY INCOME"],
        ["Gross Pay", d.gross],
        ...d.otherIncs.map(i => [i.label, i.amount]),
        ["TOTAL INCOME", d.totalInc],
        [],
        ["TABLE 2: MONTHLY DEDUCTIONS"],
        ["Monthly Tax", d.mTax],
        ["Provident Fund (PF) contribution", d.pf],
        ["Professional Tax", d.pt],
        ...d.otherDeds.map(i => [i.label, i.amount]),
        ["TOTAL DEDUCTIONS", d.totalDed],
        [],
        ["TABLE 3: CONSIDERED NET INCOME", d.netInc],
        [],
        ["TABLE 4: FOIR & EMI ALLOCATION"],
        ["FOIR Ratio Applied (%)", d.foir],
        ["Max EMI", d.foirAmt],
        ...d.emiItems.map(i => ["Existing EMI: " + i.label, -i.amount]),
        ["ELIGIBLE NEW EMI", d.eligibleEmi],
        ["Post-EMI Take Home", d.takeHome],
        [],
        ["TABLE 5: FINAL LOAN ELIGIBILITY"],
        ["Loan Tenure (Years)", d.tenure],
        ["Interest Rate (%)", d.roi],
        ["Max EMI Capacity", d.eligibleEmi],
        ["MAX ELIGIBLE LOAN AMOUNT", d.maxLoan],
        ["Total Interest Payable", d.totalInt],
        ["TOTAL AMOUNT PAID (P+I)", d.totalPayable]
    ];

    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [{ wch: 40 }, { wch: 20 }];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Assessment Report");
    XLSX.writeFile(wb, "FOIR_Assessment_Full_Report.xlsx");
}