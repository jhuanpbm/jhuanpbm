import { AlertTriangle, ArrowDownCircle, ArrowUpCircle, Boxes, ClipboardList, PlusCircle, Receipt, ShoppingCart } from 'lucide-react';
import { addMoney, formatCurrency, multiplyMoneyByQuantity, subtractMoney } from '../lib/money';
import { formatDateTimeBR, getSaoPauloDateString, isWithinPeriod } from '../lib/date';
import type { PageProps } from './pageTypes';
import { completed, memberName, productName } from './pageTypes';

export function DashboardPage({ data, setPage }: PageProps) {
  const today = getSaoPauloDateString();
  const transactions = completed(data.transactions);
  const todayTransactions = transactions.filter((transaction) => isWithinPeriod(transaction.occurred_at, today, today));
  const todaySales = addMoney(todayTransactions.filter((transaction) => transaction.type === 'sale').map((transaction) => transaction.total_amount));
  const todayPurchases = addMoney(todayTransactions.filter((transaction) => transaction.type === 'purchase').map((transaction) => transaction.total_amount));
  const todayResult = subtractMoney(todaySales, todayPurchases);
  const saleIds = new Set(transactions.filter((transaction) => transaction.type === 'sale').map((transaction) => transaction.id));
  const grossProfit = data.transactionItems
    .filter((item) => saleIds.has(item.transaction_id))
    .reduce((total, item) => subtractMoney(addMoney([total, item.subtotal]), multiplyMoneyByQuantity(item.unit_cost_snapshot, item.quantity)), '0.0000');
  const totalBalance = addMoney(data.balances.map((balance) => balance.balance));
  const lowStock = data.products.filter((product) => product.active && product.stock_quantity <= product.minimum_stock);
  const latest = data.transactions.slice(0, 6);

  return (
    <section className="page-stack">
      <header className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p>Valores distribuídos igualmente entre Luna, Atlas, Orion e Vega.</p>
        </div>
      </header>

      <div className="quick-actions">
        <button onClick={() => setPage('sales')}><ShoppingCart size={18} /> Nova venda</button>
        <button onClick={() => setPage('purchases')}><Receipt size={18} /> Nova compra</button>
        <button onClick={() => setPage('inventory')}><Boxes size={18} /> Estoque orgânico</button>
        <button onClick={() => setPage('products')}><PlusCircle size={18} /> Novo produto</button>
        <button onClick={() => setPage('reports')}><ClipboardList size={18} /> Relatórios</button>
      </div>

      <div className="balance-grid">
        {data.balances.map((balance) => {
          const positive = Number(balance.balance) >= 0;
          return (
            <article className={'metric-card ' + (positive ? 'positive' : 'negative')} key={balance.member_id}>
              <span>{balance.member_name}</span>
              <strong>{formatCurrency(balance.balance)}</strong>
              <small>{positive ? 'A receber' : 'Precisa repor'}</small>
            </article>
          );
        })}
        <article className="metric-card neutral">
          <span>Saldo total</span>
          <strong>{formatCurrency(totalBalance)}</strong>
          <small>Soma dos quatro saldos</small>
        </article>
      </div>

      <div className="metric-grid">
        <article className="metric-card"><span>Vendas do dia</span><strong>{formatCurrency(todaySales)}</strong><small><ArrowUpCircle size={14} /> Receitas</small></article>
        <article className="metric-card"><span>Compras do dia</span><strong>{formatCurrency(todayPurchases)}</strong><small><ArrowDownCircle size={14} /> Custos</small></article>
        <article className="metric-card"><span>Resultado financeiro</span><strong>{formatCurrency(todayResult)}</strong><small>Vendas menos compras</small></article>
        <article className="metric-card"><span>Lucro bruto estimado</span><strong>{formatCurrency(grossProfit)}</strong><small>Receita menos custo vendido</small></article>
      </div>

      <div className="two-columns">
        <section className="panel">
          <h2>Estoque baixo</h2>
          {lowStock.length === 0 ? <p className="empty-state">Nenhum produto em nível baixo.</p> : lowStock.map((product) => (
            <div className="list-row warning-row" key={product.id}>
              <AlertTriangle size={18} />
              <div><strong>{product.name}</strong><span>{product.stock_quantity} unidades; mínimo {product.minimum_stock}</span></div>
            </div>
          ))}
        </section>
        <section className="panel">
          <h2>Últimas movimentações</h2>
          {latest.length === 0 ? <p className="empty-state">Nenhuma movimentação registrada.</p> : latest.map((transaction) => {
            const items = data.transactionItems.filter((item) => item.transaction_id === transaction.id);
            return (
              <div className="list-row" key={transaction.id}>
                <div className="type-pill">{transaction.type}</div>
                <div>
                  <strong>{formatCurrency(transaction.total_amount)}</strong>
                  <span>{formatDateTimeBR(transaction.occurred_at)} · {memberName(data.members, transaction.seller_id)}</span>
                  <small>{items.map((item) => productName(data.products, item.product_id)).join(', ')}</small>
                </div>
              </div>
            );
          })}
        </section>
      </div>
    </section>
  );
}
