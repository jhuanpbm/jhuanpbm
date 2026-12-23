import { useMemo, useState } from 'react';
import { formatDateTimeBR, isWithinPeriod } from '../lib/date';
import { formatCurrency } from '../lib/money';
import type { TransactionType } from '../types';
import type { PageProps } from './pageTypes';
import { memberName, productName, profileName } from './pageTypes';

const types: Array<{ value: TransactionType | 'all'; label: string }> = [
  { value: 'all', label: 'Todos' },
  { value: 'purchase', label: 'Compra' },
  { value: 'sale', label: 'Venda' },
  { value: 'organic_stock', label: 'Entrada orgânica' },
  { value: 'stock_adjustment', label: 'Ajuste de estoque' },
  { value: 'settlement', label: 'Pagamento' }
];

export function HistoryPage({ data }: PageProps) {
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [type, setType] = useState<TransactionType | 'all'>('all');
  const [productId, setProductId] = useState('');
  const [sellerId, setSellerId] = useState('');
  const [userId, setUserId] = useState('');

  const filtered = useMemo(() => data.transactions.filter((transaction) => {
    if (transaction.type === 'reversal') return false;
    if (start && end && !isWithinPeriod(transaction.occurred_at, start, end)) return false;
    if (type !== 'all' && transaction.type !== type) return false;
    if (sellerId && transaction.seller_id !== sellerId) return false;
    if (userId && transaction.responsible_user_id !== userId) return false;
    if (productId) {
      const itemMatch = data.transactionItems.some((item) => item.transaction_id === transaction.id && item.product_id === productId);
      const movementMatch = data.stockMovements.some((movement) => movement.transaction_id === transaction.id && movement.product_id === productId);
      if (!itemMatch && !movementMatch) return false;
    }
    return true;
  }), [data, end, productId, sellerId, start, type, userId]);

  return (
    <section className="page-stack">
      <header className="page-header"><div><h1>Histórico</h1><p>Consulta geral de compras, vendas, estoque e pagamentos registrados.</p></div></header>
      <section className="panel form-stack">
        <div className="toolbar-grid">
          <label>Data inicial<input type="date" value={start} onChange={(event) => setStart(event.target.value)} /></label>
          <label>Data final<input type="date" value={end} onChange={(event) => setEnd(event.target.value)} /></label>
          <label>Tipo<select value={type} onChange={(event) => setType(event.target.value as TransactionType | 'all')}>{types.map((entry) => <option key={entry.value} value={entry.value}>{entry.label}</option>)}</select></label>
          <label>Produto<select value={productId} onChange={(event) => setProductId(event.target.value)}><option value="">Todos</option>{data.products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}</select></label>
          <label>Vendedor<select value={sellerId} onChange={(event) => setSellerId(event.target.value)}><option value="">Todos</option>{data.members.map((member) => <option key={member.id} value={member.id}>{member.member_name}</option>)}</select></label>
          <label>Usuário<select value={userId} onChange={(event) => setUserId(event.target.value)}><option value="">Todos</option>{data.profiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.member_name}</option>)}</select></label>
        </div>
      </section>

      <section className="panel history-list">
        {filtered.length === 0 && <p className="empty-state">Nenhum registro encontrado.</p>}
        {filtered.map((transaction) => {
          const items = data.transactionItems.filter((item) => item.transaction_id === transaction.id);
          const stock = data.stockMovements.filter((movement) => movement.transaction_id === transaction.id);
          const ledger = data.ledgerEntries.filter((entry) => entry.transaction_id === transaction.id);
          return (
            <article className="history-card" key={transaction.id}>
              <div className="history-head">
                <div><span className="type-pill">{types.find((entry) => entry.value === transaction.type)?.label ?? transaction.type}</span><h2>{formatCurrency(transaction.total_amount)}</h2><p>{formatDateTimeBR(transaction.occurred_at)} · {profileName(data.profiles, transaction.responsible_user_id)}</p></div>
              </div>
              <div className="history-grid">
                <div><strong>Produtos</strong>{items.length === 0 ? <span>Nenhum item</span> : items.map((item) => <span key={item.id}>{productName(data.products, item.product_id)} · {item.quantity} un. · {formatCurrency(item.subtotal)}</span>)}</div>
                <div><strong>Estoque</strong>{stock.length === 0 ? <span>Sem impacto</span> : stock.map((movement) => <span key={movement.id}>{productName(data.products, movement.product_id)} · {movement.quantity_before} → {movement.quantity_after}</span>)}</div>
                <div><strong>Saldos</strong>{ledger.length === 0 ? <span>Sem impacto financeiro</span> : ledger.map((entry) => <span key={entry.id}>{memberName(data.members, entry.member_id)} · {formatCurrency(entry.amount)} · saldo {formatCurrency(entry.balance_after)}</span>)}</div>
                <div><strong>Detalhes</strong><span>Vendedor: {memberName(data.members, transaction.seller_id)}</span><span>Pagamento: {transaction.payment_method ?? 'Não informado'}</span><span>Fornecedor: {transaction.supplier ?? 'Não informado'}</span><span>Status: {transaction.status}</span><span>{transaction.notes ?? 'Sem observação'}</span></div>
              </div>
            </article>
          );
        })}
      </section>
    </section>
  );
}
