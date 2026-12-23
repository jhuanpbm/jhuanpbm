import { FormEvent, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useToast } from '../components/Toast';
import { getSaoPauloDateTimeInput, localDateTimeToIso } from '../lib/date';
import { addMoney, divideMoneyEqually, formatCurrency, multiplyMoneyByQuantity, normalizeMoney } from '../lib/money';
import { supabase } from '../lib/supabase';
import type { PageProps } from './pageTypes';

interface PurchaseRow {
  product_id: string;
  quantity: number;
  unit_price: string;
}

const emptyRow: PurchaseRow = { product_id: '', quantity: 1, unit_price: '0,00' };

export function PurchasesPage({ data, online, refresh }: PageProps) {
  const toast = useToast();
  const products = data.products.filter((product) => product.active);
  const [items, setItems] = useState<PurchaseRow[]>([{ ...emptyRow }]);
  const [supplier, setSupplier] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [occurredAt, setOccurredAt] = useState(getSaoPauloDateTimeInput());
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const total = useMemo(() => addMoney(items.map((item) => multiplyMoneyByQuantity(item.unit_price || '0', Number(item.quantity || 0)))), [items]);
  const shares = divideMoneyEqually(total, 4);

  const updateRow = (index: number, patch: Partial<PurchaseRow>) => {
    setItems((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!online) return toast.error('Sem conexão. A compra não foi registrada.');
    const payload = items.filter((item) => item.product_id).map((item) => ({ product_id: item.product_id, quantity: Number(item.quantity), unit_price: normalizeMoney(item.unit_price) }));
    if (payload.length === 0) return toast.error('Adicione pelo menos um produto.');
    if (payload.some((item) => item.quantity <= 0)) return toast.error('As quantidades precisam ser maiores que zero.');
    const ok = window.confirm('Confirmar compra de ' + formatCurrency(total) + '?\nSerá descontado ' + formatCurrency(shares[0]) + ' de cada integrante.');
    if (!ok) return;

    setSaving(true);
    try {
      const { error } = await supabase.rpc('finalize_purchase', {
        p_items: payload,
        p_supplier: supplier || null,
        p_payment_method: paymentMethod || null,
        p_notes: notes || null,
        p_occurred_at: localDateTimeToIso(occurredAt)
      });
      if (error) throw error;
      toast.success('Compra registrada.');
      setItems([{ ...emptyRow }]);
      setSupplier('');
      setPaymentMethod('');
      setNotes('');
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível registrar a compra.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="page-stack">
      <header className="page-header"><div><h1>Compras</h1><p>O custo é dividido em quatro partes iguais e pode deixar saldo negativo.</p></div></header>
      <form className="panel form-stack" onSubmit={submit}>
        <div className="form-grid">
          <label>Fornecedor<input value={supplier} onChange={(event) => setSupplier(event.target.value)} /></label>
          <label>Forma de pagamento<input value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)} /></label>
          <label>Data da compra<input type="datetime-local" value={occurredAt} onChange={(event) => setOccurredAt(event.target.value)} required /></label>
        </div>
        <div className="items-table">
          {items.map((item, index) => {
            const product = products.find((entry) => entry.id === item.product_id);
            return (
              <div className="item-row" key={index}>
                <label>Produto<select value={item.product_id} onChange={(event) => updateRow(index, { product_id: event.target.value })} required><option value="">Selecione</option>{products.map((productOption) => <option key={productOption.id} value={productOption.id}>{productOption.name}</option>)}</select></label>
                <label>Quantidade<input type="number" min="1" step="1" value={item.quantity} onChange={(event) => updateRow(index, { quantity: Number(event.target.value) })} required /></label>
                <label>Valor unitário<input value={item.unit_price} onChange={(event) => updateRow(index, { unit_price: event.target.value })} required /></label>
                <div className="row-summary"><strong>{formatCurrency(multiplyMoneyByQuantity(item.unit_price || '0', item.quantity || 0))}</strong><span>Após compra: {product ? product.stock_quantity + Number(item.quantity || 0) : 0}</span></div>
                <button type="button" className="icon-button danger" onClick={() => setItems((current) => current.filter((_, itemIndex) => itemIndex !== index))} disabled={items.length === 1} aria-label="Remover item"><Trash2 size={18} /></button>
              </div>
            );
          })}
        </div>
        <button type="button" className="ghost-button" onClick={() => setItems((current) => [...current, { ...emptyRow }])}><Plus size={18} /> Adicionar produto</button>
        <label>Observação<textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={3} /></label>
        <div className="confirmation-box"><strong>Total: {formatCurrency(total)}</strong><span>Desconto de cada integrante: {formatCurrency(shares[0])}</span></div>
        <button className="primary-button" type="submit" disabled={!online || saving}>{saving ? 'Registrando...' : 'Finalizar compra'}</button>
      </form>
    </section>
  );
}
