// Pakistan CRM & ERP — Reports (all live data from the tenant DB, never dummy)
// Filters: today, yesterday, week, month, prev_month, year, custom range,
// plus branch, employee (user), product, customer, supplier.
const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');

function dateRange(f) {
  const today = new Date();
  const iso = d => d.toISOString().slice(0, 10);
  const startOfWeek = new Date(today); startOfWeek.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  switch (f.range) {
    case 'today': return [iso(today), iso(today)];
    case 'yesterday': { const y = new Date(today); y.setDate(y.getDate() - 1); return [iso(y), iso(y)]; }
    case 'week': return [iso(startOfWeek), iso(today)];
    case 'month': return [iso(today).slice(0, 7) + '-01', iso(today)];
    case 'prev_month': { const m = new Date(today.getFullYear(), today.getMonth() - 1, 1); const e = new Date(today.getFullYear(), today.getMonth(), 0); return [iso(m), iso(e)]; }
    case 'year': return [today.getFullYear() + '-01-01', iso(today)];
    case 'custom': return [f.from || '2000-01-01', f.to || iso(today)];
    default: return ['2000-01-01', iso(today)];
  }
}

// Builds WHERE fragments for a date column + optional filters. Returns {sql, params}.
function buildFilters(f, dateCol, alias) {
  const [from, to] = dateRange(f);
  const conds = [`date(${alias}.${dateCol}) BETWEEN ? AND ?`];
  const params = [from, to];
  if (f.branch_id) { conds.push(`${alias}.branch_id = ?`); params.push(f.branch_id); }
  if (f.user_id) { conds.push(`${alias}.user_id = ?`); params.push(f.user_id); }
  if (f.customer_id) { conds.push(`${alias}.customer_id = ?`); params.push(f.customer_id); }
  if (f.supplier_id) { conds.push(`${alias}.supplier_id = ?`); params.push(f.supplier_id); }
  return { where: conds.join(' AND '), params };
}

function runReport(db, name, f) {
  switch (name) {
    case 'sales': {
      const { where, params } = buildFilters(f, 'date', 's');
      const rows = db.prepare(`SELECT s.invoice_no AS "Invoice", date(s.date) AS "Date", COALESCE(c.name,'Walk-in') AS "Customer", s.payment_method AS "Payment", s.status AS "Status", s.subtotal AS "Subtotal", s.discount AS "Discount", s.tax AS "Tax", s.total AS "Total", s.paid AS "Paid" FROM sales s LEFT JOIN customers c ON c.id=s.customer_id WHERE ${where} ORDER BY s.date DESC`).all(...params);
      const tot = db.prepare(`SELECT COUNT(*) n, COALESCE(SUM(total),0) total, COALESCE(SUM(paid),0) paid FROM sales s WHERE ${where}`).get(...params);
      return { title: 'Sales Report', columns: Object.keys(rows[0] || { Invoice: '', Date: '', Customer: '', Payment: '', Status: '', Subtotal: 0, Discount: 0, Tax: 0, Total: 0, Paid: 0 }), rows, totals: { Invoices: tot.n, 'Total Sales (PKR)': tot.total, 'Received (PKR)': tot.paid } };
    }
    case 'purchases': {
      const { where, params } = buildFilters(f, 'date', 'p');
      const rows = db.prepare(`SELECT p.invoice_no AS "Invoice", date(p.date) AS "Date", COALESCE(s.name,'-') AS "Supplier", p.payment_method AS "Payment", p.status AS "Status", p.total AS "Total", p.paid AS "Paid" FROM purchases p LEFT JOIN suppliers s ON s.id=p.supplier_id WHERE ${where} ORDER BY p.date DESC`).all(...params);
      const tot = db.prepare(`SELECT COUNT(*) n, COALESCE(SUM(total),0) total FROM purchases p WHERE ${where}`).get(...params);
      return { title: 'Purchase Report', columns: Object.keys(rows[0] || { Invoice: '', Date: '', Supplier: '', Payment: '', Status: '', Total: 0, Paid: 0 }), rows, totals: { Purchases: tot.n, 'Total (PKR)': tot.total } };
    }
    case 'profit_loss': {
      const { where: sw, params: sp } = buildFilters(f, 'date', 's');
      const { where: pw, params: pp } = buildFilters(f, 'date', 'p');
      const sales = db.prepare(`SELECT COALESCE(SUM(s.total),0) t, COALESCE(SUM(s.discount),0) d FROM sales s WHERE ${sw}`).get(...sp);
      const cogs = db.prepare(`SELECT COALESCE(SUM(si.qty * COALESCE(pr.cost,0)),0) c FROM sale_items si JOIN sales s ON s.id=si.sale_id LEFT JOIN products pr ON pr.id=si.product_id WHERE ${sw}`).get(...sp);
      const purch = db.prepare(`SELECT COALESCE(SUM(total),0) t FROM purchases p WHERE ${pw}`).get(...pp);
      const exp = db.prepare(`SELECT COALESCE(SUM(amount),0) t FROM expenses WHERE date(date) BETWEEN ? AND ?`).get(...dateRange(f));
      const gross = sales.t - cogs.c;
      const net = gross - exp.t;
      const rows = [
        { 'Item': 'Total Sales', 'Amount (PKR)': sales.t },
        { 'Item': 'Discount Given', 'Amount (PKR)': -sales.d },
        { 'Item': 'Cost of Goods Sold', 'Amount (PKR)': -cogs.c },
        { 'Item': 'Gross Profit', 'Amount (PKR)': gross },
        { 'Item': 'Operating Expenses', 'Amount (PKR)': -exp.t },
        { 'Item': 'Net Profit', 'Amount (PKR)': net },
      ];
      return { title: 'Profit & Loss', columns: ['Item', 'Amount (PKR)'], rows, totals: { 'Net Profit (PKR)': net, 'Gross Profit (PKR)': gross, 'Purchases (PKR)': purch.t } };
    }
    case 'cash_flow': {
      const [from, to] = dateRange(f);
      const rows = db.prepare(`SELECT date(date) AS "Date", type AS "Type", direction AS "Direction", method AS "Method", amount AS "Amount (PKR)", ref AS "Reference" FROM payments WHERE date(date) BETWEEN ? AND ? ORDER BY date DESC`).all(from, to);
      const sums = db.prepare(`SELECT COALESCE(SUM(CASE WHEN direction='in' THEN amount ELSE 0 END),0) inn, COALESCE(SUM(CASE WHEN direction='out' THEN amount ELSE 0 END),0) out FROM payments WHERE date(date) BETWEEN ? AND ?`).get(from, to);
      return { title: 'Cash Flow', columns: ['Date', 'Type', 'Direction', 'Method', 'Amount (PKR)', 'Reference'], rows, totals: { 'Cash In (PKR)': sums.inn, 'Cash Out (PKR)': sums.out, 'Net (PKR)': sums.inn - sums.out } };
    }
    case 'income_expense': {
      const [from, to] = dateRange(f);
      const rows = db.prepare(`SELECT date(date) AS "Date", title AS "Title", category AS "Category", amount AS "Amount (PKR)", note AS "Note" FROM expenses WHERE date(date) BETWEEN ? AND ? ORDER BY date DESC`).all(from, to);
      const tot = db.prepare(`SELECT COALESCE(SUM(amount),0) t FROM expenses WHERE date(date) BETWEEN ? AND ?`).get(from, to);
      return { title: 'Income & Expense', columns: ['Date', 'Title', 'Category', 'Amount (PKR)', 'Note'], rows, totals: { 'Total Expenses (PKR)': tot.t } };
    }
    case 'customer_ledger': {
      const cid = f.customer_id;
      const cust = cid ? db.prepare('SELECT * FROM customers WHERE id=?').get(cid) : null;
      const [from, to] = dateRange(f);
      const rows = db.prepare(`SELECT date(s.date) AS "Date", s.invoice_no AS "Invoice", s.total AS "Billed (PKR)", s.paid AS "Paid (PKR)", (s.total - s.paid) AS "Balance (PKR)" FROM sales s WHERE date(s.date) BETWEEN ? AND ? ${cid ? 'AND s.customer_id=?' : ''} ORDER BY s.date`).all(from, to, ...(cid ? [cid] : []));
      const tot = db.prepare(`SELECT COALESCE(SUM(total),0) t, COALESCE(SUM(paid),0) p FROM sales WHERE date(date) BETWEEN ? AND ? ${cid ? 'AND customer_id=?' : ''}`).get(from, to, ...(cid ? [cid] : []));
      return { title: 'Customer Ledger' + (cust ? ' — ' + cust.name : ''), columns: ['Date', 'Invoice', 'Billed (PKR)', 'Paid (PKR)', 'Balance (PKR)'], rows, totals: { 'Billed (PKR)': tot.t, 'Paid (PKR)': tot.p, 'Outstanding (PKR)': tot.t - tot.p } };
    }
    case 'supplier_ledger': {
      const sid = f.supplier_id;
      const sup = sid ? db.prepare('SELECT * FROM suppliers WHERE id=?').get(sid) : null;
      const [from, to] = dateRange(f);
      const rows = db.prepare(`SELECT date(p.date) AS "Date", p.invoice_no AS "Invoice", p.total AS "Billed (PKR)", p.paid AS "Paid (PKR)", (p.total - p.paid) AS "Balance (PKR)" FROM purchases p WHERE date(p.date) BETWEEN ? AND ? ${sid ? 'AND p.supplier_id=?' : ''} ORDER BY p.date`).all(from, to, ...(sid ? [sid] : []));
      const tot = db.prepare(`SELECT COALESCE(SUM(total),0) t, COALESCE(SUM(paid),0) p FROM purchases WHERE date(date) BETWEEN ? AND ? ${sid ? 'AND supplier_id=?' : ''}`).get(from, to, ...(sid ? [sid] : []));
      return { title: 'Supplier Ledger' + (sup ? ' — ' + sup.name : ''), columns: ['Date', 'Invoice', 'Billed (PKR)', 'Paid (PKR)', 'Balance (PKR)'], rows, totals: { 'Billed (PKR)': tot.t, 'Paid (PKR)': tot.p, 'Payable (PKR)': tot.t - tot.p } };
    }
    case 'outstanding': {
      const rows = db.prepare(`SELECT name AS "Customer", phone AS "Phone", city AS "City", balance AS "Outstanding (PKR)" FROM customers WHERE balance > 0 ORDER BY balance DESC`).all();
      const tot = db.prepare(`SELECT COALESCE(SUM(balance),0) t FROM customers WHERE balance > 0`).get();
      const rows2 = db.prepare(`SELECT name AS "Supplier", phone AS "Phone", balance AS "Payable (PKR)" FROM suppliers WHERE balance > 0 ORDER BY balance DESC`).all();
      const tot2 = db.prepare(`SELECT COALESCE(SUM(balance),0) t FROM suppliers WHERE balance > 0`).get();
      return { title: 'Outstanding / Receivables & Payables', columns: ['Customer', 'Phone', 'City', 'Outstanding (PKR)'], rows, totals: { 'Receivables (PKR)': tot.t, 'Payables (PKR)': tot2.t }, extra: { title: 'Suppliers Payable', columns: ['Supplier', 'Phone', 'Payable (PKR)'], rows: rows2 } };
    }
    case 'tax': {
      const { where, params } = buildFilters(f, 'date', 's');
      const rows = db.prepare(`SELECT date(s.date) AS "Date", s.invoice_no AS "Invoice", s.subtotal AS "Subtotal (PKR)", s.tax AS "Tax (PKR)", s.total AS "Total (PKR)" FROM sales s WHERE ${where} ORDER BY s.date DESC`).all(...params);
      const tot = db.prepare(`SELECT COALESCE(SUM(tax),0) t, COALESCE(SUM(total),0) g FROM sales s WHERE ${where}`).get(...params);
      return { title: 'Tax Report (Sales Tax collected)', columns: ['Date', 'Invoice', 'Subtotal (PKR)', 'Tax (PKR)', 'Total (PKR)'], rows, totals: { 'Tax Collected (PKR)': tot.t, 'Gross Sales (PKR)': tot.g } };
    }
    case 'inventory': {
      const rows = db.prepare(`SELECT name AS "Product", sku AS "SKU", barcode AS "Barcode", category AS "Category", stock AS "Stock", low_stock AS "Low Stock At", cost AS "Cost (PKR)", price AS "Price (PKR)", (stock*cost) AS "Stock Value (PKR)", batch_no AS "Batch", expiry_date AS "Expiry" FROM products ORDER BY name`).all();
      const tot = db.prepare(`SELECT COUNT(*) n, COALESCE(SUM(stock*cost),0) v, COALESCE(SUM(stock*price),0) r FROM products`).get();
      return { title: 'Inventory Report', columns: ['Product', 'SKU', 'Barcode', 'Category', 'Stock', 'Low Stock At', 'Cost (PKR)', 'Price (PKR)', 'Stock Value (PKR)', 'Batch', 'Expiry'], rows, totals: { Products: tot.n, 'Stock Value (PKR)': tot.v, 'Retail Value (PKR)': tot.r } };
    }
    case 'employee_performance': {
      const { where, params } = buildFilters(f, 'date', 's');
      const rows = db.prepare(`SELECT COALESCE(u.name,'-') AS "Employee", COUNT(s.id) AS "Sales", COALESCE(SUM(s.total),0) AS "Total Sales (PKR)", COALESCE(SUM(s.paid),0) AS "Collected (PKR)" FROM sales s LEFT JOIN users u ON u.id=s.user_id WHERE ${where} GROUP BY s.user_id ORDER BY "Total Sales (PKR)" DESC`).all(...params);
      return { title: 'Employee Performance', columns: ['Employee', 'Sales', 'Total Sales (PKR)', 'Collected (PKR)'], rows, totals: {} };
    }
    case 'audit': {
      const [from, to] = dateRange(f);
      const rows = db.prepare(`SELECT datetime(created_at) AS "When", actor AS "User", action AS "Action", target AS "Target", details AS "Details" FROM audit_log WHERE date(created_at) BETWEEN ? AND ? ORDER BY id DESC LIMIT 500`).all(from, to);
      return { title: 'Audit Report', columns: ['When', 'User', 'Action', 'Target', 'Details'], rows, totals: {} };
    }
    case 'daily': {
      const { where, params } = buildFilters({ ...f, range: f.range || 'today' }, 'date', 's');
      const s = db.prepare(`SELECT COUNT(*) n, COALESCE(SUM(total),0) t, COALESCE(SUM(paid),0) p FROM sales s WHERE ${where}`).get(...params);
      const p = db.prepare(`SELECT COUNT(*) n, COALESCE(SUM(total),0) t FROM purchases WHERE date(date) BETWEEN ? AND ?`).get(...dateRange({ ...f, range: f.range || 'today' }));
      const e = db.prepare(`SELECT COALESCE(SUM(amount),0) t FROM expenses WHERE date(date) BETWEEN ? AND ?`).get(...dateRange({ ...f, range: f.range || 'today' }));
      const rows = [
        { 'Metric': 'Sales Invoices', 'Value': s.n },
        { 'Metric': 'Sales Total (PKR)', 'Value': s.t },
        { 'Metric': 'Cash Collected (PKR)', 'Value': s.p },
        { 'Metric': 'Purchase Invoices', 'Value': p.n },
        { 'Metric': 'Purchases Total (PKR)', 'Value': p.t },
        { 'Metric': 'Expenses (PKR)', 'Value': e.t },
        { 'Metric': 'Net Cash (PKR)', 'Value': s.p - p.t - e.t },
      ];
      return { title: 'Daily Business Report', columns: ['Metric', 'Value'], rows, totals: {} };
    }
    default:
      return null;
  }
}

function toCSV(report) {
  const esc = v => (v === null || v === undefined) ? '' : String(v).includes(',') || String(v).includes('"') ? '"' + String(v).replace(/"/g, '""') + '"' : String(v);
  let out = report.title + '\n';
  out += report.columns.map(esc).join(',') + '\n';
  for (const r of report.rows) out += report.columns.map(c => esc(r[c])).join(',') + '\n';
  if (report.totals) for (const [k, v] of Object.entries(report.totals)) out += esc(k) + ',' + esc(v) + '\n';
  return out;
}

async function toXLSX(report) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Report');
  ws.addRow([report.title]);
  ws.addRow(report.columns);
  for (const r of report.rows) ws.addRow(report.columns.map(c => r[c]));
  if (report.totals) { ws.addRow([]); for (const [k, v] of Object.entries(report.totals)) ws.addRow([k, v]); }
  ws.columns.forEach(c => { c.width = 20; });
  return wb.xlsx.writeBuffer();
}

function toPDF(report, companyName) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40, size: 'A4', layout: 'landscape' });
    const chunks = [];
    doc.on('data', c => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.fontSize(16).fillColor('#0b2a4a').text(companyName || 'Pakistan CRM & ERP', { align: 'left' });
    doc.fontSize(13).fillColor('#0891b2').text(report.title);
    doc.moveDown(0.5);
    const colW = Math.min(150, (doc.page.width - 80) / report.columns.length);
    const y0 = doc.y;
    doc.fontSize(9).fillColor('#ffffff');
    report.columns.forEach((c, i) => doc.rect(40 + i * colW, y0, colW, 18).fill('#0b2a4a'));
    doc.fillColor('#ffffff');
    report.columns.forEach((c, i) => doc.text(c, 42 + i * colW, y0 + 4, { width: colW - 4 }));
    let y = y0 + 18;
    doc.fillColor('#111111');
    for (const r of report.rows.slice(0, 200)) {
      if (y > doc.page.height - 60) { doc.addPage(); y = 40; }
      report.columns.forEach((c, i) => doc.text(String(r[c] ?? ''), 42 + i * colW, y + 3, { width: colW - 4 }));
      y += 16;
    }
    if (report.totals) {
      y += 8;
      doc.fontSize(11).fillColor('#0b2a4a');
      for (const [k, v] of Object.entries(report.totals)) { doc.text(`${k}: ${v}`, 40, y); y += 16; }
    }
    doc.end();
  });
}

module.exports = { runReport, toCSV, toXLSX, toPDF, dateRange };
