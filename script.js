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

function handleBonusPathChange() {
    const path = document.getElementById('manualBonusPath').value;
    const prevInput = document.getElementById('prevBonus');
    if (path !== 'auto') {
        prevInput.value = 0;
        prevInput.disabled = true;
    } else {
        prevInput.disabled = false;
    }
    runLogic();
}

function runLogic() {
    const gross = parseFloat(document.getElementById('grossPay').value) || 0;
    document.getElementById('monthlyTax').value = Math.round(calcTax(gross));
}

function addDynamic(id, placeholder = "Others") {
    const div = document.createElement('div');
    div.className = 'list-item';
    div.innerHTML = `<input type="text" placeholder="${placeholder}"><input type="number" class="val" placeholder="0" oninput="runLogic()"><button style="color:red;background:none;border:none;cursor:pointer;font-weight:bold" onclick="this.parentElement.remove();runLogic()">×</button>`;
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
    
    // Rental logic (80% considered)
    const rents = getItems('rentList');
    const totalRentRaw = rents.reduce((a, b) => a + b.amount, 0);
    const consideredRent = totalRentRaw * 0.8;

    // Bonus Logic - Refined 2026 Federal Bank Algorithm
    const latestB = parseFloat(document.getElementById('latestBonus').value) || 0;
    const prevB = parseFloat(document.getElementById('prevBonus').value) || 0;
    const freq = parseInt(document.getElementById('bonusFreq').value);
    const path = document.getElementById('manualBonusPath').value;
    
    let bonusFactor = 0;
    let pathUsed = "";

    if (path === 'path1') { 
        bonusFactor = 0.75; 
        pathUsed = "Manual Path I (75%)"; 
    } else if (path === 'path2') { 
        bonusFactor = 0.50; 
        pathUsed = "Manual Path II (50%)"; 
    } else if (path === 'path3') { 
        bonusFactor = 0; 
        pathUsed = "Manual Path III (0%)"; 
    } else {
        // Automatic Path based on comparison
        // Using (Latest - Prev) / Prev to find percentage change
        const diffPct = prevB > 0 ? ((latestB - prevB) / prevB) : (latestB > 0 ? 1 : 0);

        if (diffPct >= 0.25) {
            bonusFactor = 0.75; // Growth >= 25%
            pathUsed = "Auto: Growth >=25% (75%)";
        } else if (diffPct >= 0 && diffPct < 0.25) {
            bonusFactor = 0.50; // Growth 0% to < 25%
            pathUsed = "Auto: Marginal Growth (50%)";
        } else if (diffPct >= -0.25) {
            bonusFactor = 0.50; // Drop up to 25%
            pathUsed = "Auto: Stable/Minor Drop (50%)";
        } else {
            bonusFactor = 0; // Drop > 25%
            pathUsed = "Auto: Deteriorated >25% (0%)";
        }
    }
    
    const monthlyBonus = (latestB * bonusFactor) / freq;

    // Income Summation
    const totalInc = gross + otherIncs.reduce((a, b) => a + b.amount, 0) + consideredRent + monthlyBonus;
    
    // Deductions
    const mTax = calcTax(gross);
    const pf = parseFloat(document.getElementById('pf').value) || 0;
    const pt = parseFloat(document.getElementById('pt').value) || 0;
    const otherDeds = getItems('deductList');
    const totalDed = mTax + pf + pt + otherDeds.reduce((a, b) => a + b.amount, 0);
    
    // Final Calculation Logic
    const netInc = totalInc - totalDed;
    const foir = parseFloat(document.getElementById('foirPct').value) || 0;
    const foirAmt = netInc * (foir / 100);
    
    const emiItems = getItems('emiList');
    const existingEmis = emiItems.reduce((a, b) => a + b.amount, 0);
    const eligibleEmi = Math.max(0, foirAmt - existingEmis);
    
    const roi = parseFloat(document.getElementById('roi').value) || 0;
    const tenure = parseInt(document.getElementById('tenure').value) || 0;
    const r = (roi / 12) / 100;
    const n = tenure * 12;
    const maxLoan = (r > 0 && n > 0) ? (eligibleEmi * (1 - Math.pow(1 + r, -n)) / r) : 0;
    const totalInt = (eligibleEmi * n) - maxLoan;
    
    return { 
        gross, otherIncs, consideredRent, monthlyBonus, bonusPath: pathUsed, 
        totalInc, mTax, pf, pt, otherDeds, totalDed, netInc, 
        foir, foirAmt, emiItems, eligibleEmi, maxLoan, tenure, roi, 
        totalInt, totalPayable: maxLoan + totalInt, 
        takeHome: (netInc - eligibleEmi - existingEmis) 
    };
}

function runLogic() {
    const gross = parseFloat(document.getElementById('grossPay').value) || 0;
    document.getElementById('monthlyTax').value = Math.round(calcTax(gross));

    // Update real-time Rental display
    const rents = getItems('rentList');
    const totalRentRaw = rents.reduce((a, b) => a + b.amount, 0);
    const considered = totalRentRaw * 0.8;
    document.getElementById('realtime-rent-val').innerText = fmt(considered);
}

function showResults() {
    const data = gatherData();
    document.getElementById('curDate').innerText = new Date().toLocaleDateString('en-GB');
    
    // Updated Table 1 Logic: Shows Actual vs Considered
    const rents = getItems('rentList');
    const totalRentRaw = rents.reduce((a, b) => a + b.amount, 0);

    let incHtml = `<tr><td>Gross Pay</td><td>${fmt(data.gross)}</td></tr>`;
    
    if (totalRentRaw > 0) {
        incHtml += `<tr style="color: var(--text-sub); font-size: 11px;"><td>Actual Rent Entered</td><td>${fmt(totalRentRaw)}</td></tr>`;
        incHtml += `<tr><td>Considered Rent (80%)</td><td>${fmt(data.consideredRent)}</td></tr>`;
    }
    
    if (data.monthlyBonus > 0) {
        incHtml += `<tr><td>Bonus (${data.bonusPath})</td><td>${fmt(data.monthlyBonus)}</td></tr>`;
    }
    
    incHtml += data.otherIncs.map(i => `<tr><td>${i.label}</td><td>${fmt(i.amount)}</td></tr>`).join('');
    incHtml += `<tr class="highlight-row"><td>Total Income</td><td>${fmt(data.totalInc)}</td></tr>`;
    
    document.getElementById('t1').innerHTML = incHtml;

    // ... (rest of the existing showResults logic for t2, t3, t4, t5)
    document.getElementById('t2').innerHTML = `<tr><td>Monthly Tax</td><td>${fmt(data.mTax)}</td></tr><tr><td>Provident Fund (PF)</td><td>${fmt(data.pf)}</td></tr><tr><td>Professional Tax</td><td>${fmt(data.pt)}</td></tr>${data.otherDeds.map(i => `<tr><td>${i.label}</td><td>${fmt(i.amount)}</td></tr>`).join('')}<tr class="highlight-row"><td>Total Deductions</td><td>${fmt(data.totalDed)}</td></tr>`;
    document.getElementById('t3_val').innerText = fmt(data.netInc);
    document.getElementById('t4').innerHTML = `<tr><td>FOIR Ratio Applied</td><td>${data.foir}%</td></tr><tr><td>Max EMI</td><td>${fmt(data.foirAmt)}</td></tr>${data.emiItems.map(i => `<tr><td>EMI: ${i.label}</td><td>-${fmt(i.amount)}</td></tr>`).join('')}<tr class="highlight-row"><td>ELIGIBLE NEW EMI</td><td>${fmt(data.eligibleEmi)}</td></tr><tr><td>Post-EMI Take Home</td><td>${fmt(data.takeHome)}</td></tr>`;
    document.getElementById('t5').innerHTML = `<tr><td>Loan Tenure</td><td>${data.tenure} Years</td></tr><tr><td>Max EMI Capacity</td><td>${fmt(data.eligibleEmi)}</td></tr><tr class="highlight-row"><td>MAX ELIGIBLE LOAN</td><td>${fmt(data.maxLoan)}</td></tr><tr><td>Total Interest</td><td>${fmt(data.totalInt)}</td></tr><tr class="highlight-row"><td>TOTAL REPAYMENT</td><td>${fmt(data.totalPayable)}</td></tr>`;

    toggleScreen();
}
function toggleScreen() {
    document.getElementById('input-screen').classList.toggle('hide');
    document.getElementById('output-screen').classList.toggle('hide');
    inputScreen.classList.toggle('hide');
    outputScreen.classList.toggle('hide');

    // Check if we just switched back to the input screen
    if (!inputScreen.classList.contains('hide')) {
        // Scroll to the absolute bottom of the page
        window.scrollTo({
            top: document.body.scrollHeight,
            behavior: 'smooth' // 'smooth' for a nice transition, or 'instant' for immediate
        });
    } else {
        // Scroll to the top when viewing the report
        window.scrollTo(0, 0);
    }
}

function downloadExcel() {
    const d = gatherData();
    const rows = [
        ["FOIR ANALYTICAL ASSESSMENT REPORT"],
        ["Assessment Date", new Date().toLocaleDateString('en-GB')],
        [],
        ["TABLE 1: MONTHLY INCOME"],
        ["Gross Pay", d.gross],
        ["Rental (80% Considered)", d.consideredRent],
        ["Monthly Bonus Considered", d.monthlyBonus],
        ["Bonus Pathway Used", d.bonusPath],
        ...d.otherIncs.map(i => [i.label, i.amount]),
        ["TOTAL INCOME", d.totalInc],
        [],
        ["TABLE 2: MONTHLY DEDUCTIONS"],
        ["Monthly Tax", d.mTax],
        ["PF Contribution", d.pf],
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
        [],
        ["TABLE 5: FINAL LOAN ELIGIBILITY"],
        ["Tenure (Years)", d.tenure],
        ["Interest Rate (%)", d.roi],
        ["MAX ELIGIBLE LOAN AMOUNT", d.maxLoan]
    ];

    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [{ wch: 40 }, { wch: 20 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Assessment");
    XLSX.writeFile(wb, "FOIR_Report.xlsx");
}
// Variable to keep track of solver results for Excel
let lastSolverResult = { p: 0, r: 0, n: 0, e: 0, foir: 0 };

function updateSolverUI() {
    const solveFor = document.querySelector('input[name="solveFor"]:checked').value;
    const inputs = { p: 'solvP', r: 'solvR', n: 'solvN', e: 'solvE' };
    
    Object.keys(inputs).forEach(key => {
        document.getElementById(inputs[key]).disabled = (key === solveFor);
        if (key === solveFor) document.getElementById(inputs[key]).style.background = "#fff9db";
        else document.getElementById(inputs[key]).style.background = "#ffffff";
    });
    solveEMI();
}

function solveEMI() {
    const solveFor = document.querySelector('input[name="solveFor"]:checked').value;
    let p = parseFloat(document.getElementById('solvP').value) || 0;
    let r = (parseFloat(document.getElementById('solvR').value) || 0) / 1200;
    let n = parseFloat(document.getElementById('solvN').value) || 0;
    let e = parseFloat(document.getElementById('solvE').value) || 0;

    const data = gatherData(); // Access net income and existing EMIs

    try {
        if (solveFor === 'e') {
            if (p > 0 && r > 0 && n > 0) e = p * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1);
            document.getElementById('solvE').value = Math.round(e);
        } else if (solveFor === 'p') {
            if (e > 0 && r > 0 && n > 0) p = e * (Math.pow(1 + r, n) - 1) / (r * Math.pow(1 + r, n));
            document.getElementById('solvP').value = Math.round(p);
        } else if (solveFor === 'n') {
            if (e > 0 && r > 0 && p > 0) n = Math.log(e / (e - p * r)) / Math.log(1 + r);
            document.getElementById('solvN').value = Math.round(n);
        } else if (solveFor === 'r') {
            // Rate solver uses approximation
            if (e > 0 && p > 0 && n > 0) {
                let low = 0, high = 1;
                for(let i=0; i<20; i++) {
                    let mid = (low + high) / 2;
                    let testE = p * mid * Math.pow(1 + mid, n) / (Math.pow(1 + mid, n) - 1);
                    if (testE < e) low = mid; else high = mid;
                }
                document.getElementById('solvR').value = (high * 1200).toFixed(2);
            }
        }

        // Calculate Resulting FOIR
        const totalCommitment = (data.emiItems.reduce((a,b)=>a+b.amount,0)) + e;
        const foir = data.netInc > 0 ? (totalCommitment / data.netInc) * 100 : 0;
        const finalTakeHome=data.netInc-totalCommitment;

        document.getElementById('solvFOIR').innerText = foir.toFixed(2) + '%';
        document.getElementById('solvTakeHome').innerText= fmt(finalTakeHome)
        lastSolverResult = { p, r: (parseFloat(document.getElementById('solvR').value)||0), n, e, foir: foir.toFixed(2),takeHome: finalTakeHome };
    } catch (err) { /* Handle math errors */ }
}

function clearTable6() {
    ['solvP', 'solvR', 'solvN', 'solvE'].forEach(id => document.getElementById(id).value = '');
    document.getElementById('solvFOIR').innerText = '0%';
    document.getElementById('solvTakeHome').innerText = '₹0';
}

// Update downloadExcel to handle the checkbox
function downloadExcel() {
    const d = gatherData();
    let rows = [
        ["FOIR ANALYTICAL ASSESSMENT REPORT"],
        ["Assessment Date", new Date().toLocaleDateString('en-GB')],
        [],
        ["TABLE 1: MONTHLY INCOME"],
        ["Gross Pay", d.gross],
        ["Rental (80% Considered)", d.consideredRent],
        ["Monthly Bonus Considered", d.monthlyBonus],
        ["Bonus Pathway Used", d.bonusPath],
        ...d.otherIncs.map(i => [i.label, i.amount]),
        ["TOTAL INCOME", d.totalInc],
        [],
        ["TABLE 2: MONTHLY DEDUCTIONS"],
        ["Monthly Tax", d.mTax],
        ["PF Contribution", d.pf],
        ["Professional Tax", d.pt],
        ...d.otherDeds.map(i => [i.label, i.amount]),
        ["TOTAL DEDUCTIONS", d.totalDed],
        [],
        ["TABLE 3: CONSIDERED NET INCOME", d.netInc],
        [],
        ["TABLE 4: FOIR & EMI ALLOCATION"],
        ["FOIR Ratio Applied (%)", d.foir],
        ["Max EMI Allowance", d.foirAmt],
        ...d.emiItems.map(i => ["Existing EMI: " + i.label, -i.amount]),
        ["ELIGIBLE NEW EMI", d.eligibleEmi],
        [],
        ["TABLE 5: FINAL LOAN ELIGIBILITY"],
        ["Tenure (Years)", d.tenure],
        ["Interest Rate (%)", d.roi],
        ["MAX ELIGIBLE LOAN AMOUNT", d.maxLoan]
    ];

    if (document.getElementById('includeTable6').checked) {
        rows.push([], ["TABLE 6: Requested Loan/EMI Calculation RESULTS"]);
        rows.push(["Calculated Loan Amount", lastSolverResult.p]);
        rows.push(["Interest Rate (% p.a.)", lastSolverResult.r]);
        rows.push(["Tenure (Months)", lastSolverResult.n]);
        rows.push(["Calculated EMI", lastSolverResult.e]);
        rows.push(["Total Resulting FOIR (%)", lastSolverResult.foir + "%"]);
    }

    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [{ wch: 40 }, { wch: 20 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Assessment");
    XLSX.writeFile(wb, "FOIR_Report.xlsx");
}