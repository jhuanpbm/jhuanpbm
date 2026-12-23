import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Download } from 'lucide-react';
import { dateInputToIsoEnd, dateInputToIsoStart, formatDateBR, getMonthRange, getSaoPauloDateString, getWeekRange, isWithinPeriod } from '../lib/date';
import { downloadCsv } from '../lib/exportCsv';
import { addMoney, formatCurrency, moneyToUnits, multiplyMoneyByQuantity, subtractMoney, unitsToDecimal } from '../lib/money';
import type { PageProps } from './pageTypes';
import { completed, memberName, productName } from './pageTypes';

type ReportMode = 'daily' | 'weekly' | 'monthly' | 'custom';

export function ReportsPage({ data }: PageProps) {
  const today = getSaoPauloDateString();
  const [mode, setMode] = useState<ReportMode>('daily');
  const [baseDate, setBaseDate] = useState(today);
  const [customStart, setCustomStart] = useState(today);
  const [customEnd, setCustomEnd] = useState(today);

  const range = useMemo(() => {
    if (mode === 'weekly') return getWeekRange(baseDate);
    if (mode === 'monthly') return getMonthRange(baseDate);
    if (mode === 'custom') return { start: customStart, end: customEnd };
    return { start: baseDate, end: baseDate };
  }, [baseDate, customEnd, customStart, mode]);

  const report = useMemo(() => {
    const transactions = completed(data.transactions).filter((transaction) => isWithinPeriod(transaction.occurred_at, range.start, range.end));
    const saleTransactions = transactions.filter((transaction) => transaction.type === 'sale');
    const purchaseTransactions = transactions.filter((transaction) => transaction.type === 'purchase');
    const organicTransactions = transactions.filter((transaction) => transaction.type === 'organic_stock');
    const adjustmentTransactions = transactions.filter((transaction) => transaction.type === 'stock_adjustment');
    const settlementTransactions = transactions.filter((transaction) => transaction.type === 'settlement');
    const saleIds = new Set(saleTransactions.map((transaction) => transaction.id));
    const purchaseIds = new Set(purchaseTransactions.map((transaction) => transaction.id));
    const saleItems = data.transactionItems.filter((item) => saleIds.has(item.transaction_id));
    const purchaseItems = data.transactionItems.filter((item) => purchaseIds.has(item.transaction_id));
    const totalSold = addMoney(saleTransactions.map((transaction) => transaction.total_amount));
    const totalPurchased = addMoney(purchaseTransactions.map((transaction) => transaction.total_amount));
    const financialResult = subtractMoney(totalSold, totalPurchased);
    const grossProfit = saleItems.reduce((total, item) => subtractMoney(addMoney([total, item.subtotal]), multiplyMoneyByQuantity(item.unit_cost_snapshot, item.quantity)), '0.0000');
    const unitsSold = saleItems.reduce((sum, item) => sum + item.quantity, 0);
    const unitsPurchased = purchaseItems.reduce((sum, item) => sum + item.quantity, 0);
    const averageTicket = saleTransactions.length === 0 ? '0.0000' : unitsToDecimal(moneyToUnits(totalSold) / BigInt(saleTransactions.length));

    const byDay = new Map<string, { data: string; vendas: number; compras: number; resultado: number }>();
    transactions.forEach((transaction) => {
      const label = formatDateBR(transaction.occurred_at);
      const current = byDay.get(label) ?? { data: label, vendas: 0, compras: 0, resultado: 0 };
      const amount = Number(transaction.total_amount);
      if (transaction.type === 'sale') current.vendas += amount;
      if (transaction.type === 'purchase') current.compras += amount;
      current.resultado = current.vendas - current.compras;
      byDay.set(label, current);
    });

    const productMap = new Map<string, { produto: string; unidades: number; faturamento: string; lucro: string }>();
    saleItems.forEach((item) => {
      const current = productMap.get(item.product_id ?? '') ?? { produto: productName(data.products, item.product_id), unidades: 0, faturamento: '0.0000', lucro: '0.0000' };
      current.unidades += item.quantity;
      current.faturamento = addMoney([current.faturamento, item.subtotal]);
      current.lucro = subtractMoney(addMoney([current.lucro, item.subtotal]), multiplyMoneyByQuantity(item.unit_cost_snapshot, item.quantity));
      productMap.set(item.product_id ?? '', current);
    });
    const products = [...productMap.values()];
    const bestSeller = [...products].sort((a, b) => b.unidades - a.unidades)[0];
    const revenueProducts = [...products].sort((a, b) => Number(b.faturamento) - Number(a.faturamento));
    const profitProducts = [...products].sort((a, b) => Number(b.lucro) - Number(a.lucro));

    const sellerMap = new Map<string, { vendedor: string; vendas: number; total: string }>();
    saleTransactions.forEach((transaction) => {
      const key = transaction.seller_id ?? 'sem-vendedor';
      const current = sellerMap.get(key) ?? { vendedor: memberName(data.members, transaction.seller_id), vendas: 0, total: '0.0000' };
      current.vendas += 1;
      current.total = addMoney([current.total, transaction.total_amount]);
      sellerMap.set(key, current);
    });

    return {
      transactions,
      sales: saleTransactions.length,
      purchases: purchaseTransactions.length,
      totalSold,
      totalPurchased,
      financialResult,
      grossProfit,
      unitsSold,
      unitsPurchased,
      averageTicket,
      organicCount: organicTransactions.length,
      adjustmentCount: adjustmentTransactions.length,
      settlementCount: settlementTransactions.length,
      bestSeller,
      byDay: [...byDay.values()],
      products,
      revenueProducts,
      profitProducts,
      sellers: [...sellerMap.values()],
      lowStock: data.products.filter((product) => product.active && product.stock_quantity <= product.minimum_stock),
      stockAvailable: data.products.reduce((sum, product) => sum + product.stock_quantity, 0)
    };
  }, [data, range.end, range.start]);

  const exportReport = () => {
    downloadCsv('relatorio-partilha-' + range.start + '-' + range.end + '.csv', [
      { indicador: 'Total vendido', valor: report.totalSold },
      { indicador: 'Total comprado', valor: report.totalPurchased },
      { indicador: 'Resultado financeiro', valor: report.financialResult },
      { indicador: 'Lucro bruto estimado', valor: report.grossProfit },
      { indicador: 'Quantidade de vendas', valor: report.sales },
      { indicador: 'Quantidade de compras', valor: report.purchases },
      { indicador: 'Unidades vendidas', valor: report.unitsSold },
      { indicador: 'Unidades compradas', valor: report.unitsPurchased },
      { indicador: 'Ticket médio', valor: report.averageTicket },
      { indicador: 'Produto mais vendido', valor: report.bestSeller?.produto ?? '' },
      ...report.products.map((product) => ({ indicador: 'Produto', valor: product.produto + ' · un. ' + product.unidades + ' · faturamento ' + product.faturamento + ' · lucro ' + product.lucro }))
    ]);
  };

  return (
    <section className="page-stack">
      <header className="page-header">
        <div><h1>Relatórios</h1><p>Vendas por vendedor são informativas e não alteram a divisão financeira.</p></div>
        <button className="primary-button" onClick={exportReport}><Download size={18} /> Exportar CSV</button>
      </header>
      <section className="panel form-stack">
        <div className="toolbar-grid">
          <label>Tipo<select value={mode} onChange={(event) => setMode(event.target.value as ReportMode)}><option value="daily">Diário</option><option value="weekly">Semanal</option><option value="monthly">Mensal</option><option value="custom">Período personalizado</option></select></label>
          {mode !== 'custom' && <label>Data base<input type="date" value={baseDate} onChange={(event) => setBaseDate(event.target.value)} /></label>}
          {mode === 'custom' && <label>Data inicial<input type="date" value={customStart} onChange={(event) => setCustomStart(event.target.value)} /></label>}
          {mode === 'custom' && <label>Data final<input type="date" value={customEnd} onChange={(event) => setCustomEnd(event.target.value)} /></label>}
        </div>
        <div className="confirmation-box"><span>{new Date(dateInputToIsoStart(range.start)).toLocaleDateString('pt-BR')} até {new Date(dateInputToIsoEnd(range.end)).toLocaleDateString('pt-BR')}</span></div>
      </section>

      <div className="metric-grid">
        <article className="metric-card"><span>Total vendido</span><strong>{formatCurrency(report.totalSold)}</strong><small>{report.sales} vendas</small></article>
        <article className="metric-card"><span>Total comprado</span><strong>{formatCurrency(report.totalPurchased)}</strong><small>{report.purchases} compras</small></article>
        <article className="metric-card"><span>Resultado financeiro</span><strong>{formatCurrency(report.financialResult)}</strong><small>Vendas menos compras</small></article>
        <article className="metric-card"><span>Lucro bruto estimado</span><strong>{formatCurrency(report.grossProfit)}</strong><small>Custo médio da venda</small></article>
        <article className="metric-card"><span>Unidades vendidas</span><strong>{report.unitsSold}</strong><small>Ticket médio {formatCurrency(report.averageTicket)}</small></article>
        <article className="metric-card"><span>Unidades compradas</span><strong>{report.unitsPurchased}</strong><small>Entradas de compra</small></article>
        <article className="metric-card"><span>Estoque disponível</span><strong>{report.stockAvailable}</strong><small>{report.lowStock.length} produtos baixos</small></article>
        <article className="metric-card"><span>Pagamentos</span><strong>{report.settlementCount}</strong><small>Regularizações no período</small></article>
      </div>

      <div className="chart-grid">
        <section className="panel chart-panel"><h2>Vendas, compras e resultado</h2><ResponsiveContainer width="100%" height={260}><LineChart data={report.byDay}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="data" /><YAxis /><Tooltip formatter={(value) => formatCurrency(String(value))} /><Legend /><Line type="monotone" dataKey="vendas" stroke="#176b5d" /><Line type="monotone" dataKey="compras" stroke="#b45309" /><Line type="monotone" dataKey="resultado" stroke="#6d28d9" /></LineChart></ResponsiveContainer></section>
        <section className="panel chart-panel"><h2>Vendas por produto</h2><ResponsiveContainer width="100%" height={260}><BarChart data={report.products}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="produto" /><YAxis /><Tooltip /><Bar dataKey="unidades" fill="#176b5d" /></BarChart></ResponsiveContainer></section>
        <section className="panel chart-panel"><h2>Vendas por vendedor</h2><ResponsiveContainer width="100%" height={260}><BarChart data={report.sellers}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="vendedor" /><YAxis /><Tooltip /><Bar dataKey="vendas" fill="#8a4b16" /></BarChart></ResponsiveContainer></section>
      </div>

      <div className="two-columns">
        <section className="panel"><h2>Destaques</h2><div className="list-row"><strong>Produto mais vendido</strong><span>{report.bestSeller ? report.bestSeller.produto + ' · ' + report.bestSeller.unidades + ' un.' : 'Sem vendas'}</span></div><div className="list-row"><strong>Maior faturamento</strong><span>{report.revenueProducts[0]?.produto ?? 'Sem vendas'} · {formatCurrency(report.revenueProducts[0]?.faturamento ?? '0')}</span></div><div className="list-row"><strong>Maior lucro estimado</strong><span>{report.profitProducts[0]?.produto ?? 'Sem vendas'} · {formatCurrency(report.profitProducts[0]?.lucro ?? '0')}</span></div></section>
        <section className="panel"><h2>Outras movimentações</h2><div className="list-row"><strong>Entradas orgânicas</strong><span>{report.organicCount}</span></div><div className="list-row"><strong>Ajustes de estoque</strong><span>{report.adjustmentCount}</span></div><div className="list-row"><strong>Saldos atuais</strong><span>{data.balances.map((balance) => balance.member_name + ': ' + formatCurrency(balance.balance)).join(' · ')}</span></div></section>
      </div>
    </section>
  );
}
