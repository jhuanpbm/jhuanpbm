import { FormEvent, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useToast } from '../components/Toast';
import { getSaoPauloDateTimeInput, localDateTimeToIso } from '../lib/date';
import { addMoney, divideMoneyEqually, formatCurrency, multiplyMoneyByQuantity, normalizeMoney } from '../lib/money';
import { supabase } from '../lib/supabase';
import type { PageProps } from './pageTypes';

interface SaleRow {
  product_id: string;
  quantity: number;
  unit_price: string;
}

const emptyRow: SaleRow = { product_id: '', quantity: 1, unit_price: '0,00' };

export function SalesPage({ data, online, refresh }: PageProps) {
  const toast = useToast();
  const activeProducts = data.products.filter((product) => product.active);
  const [items, setItems] = useState<SaleRow[]>([{ ...emptyRow }]);
  const [sellerId, setSellerId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [occurredAt, setOccurredAt] = useState(getSaoPauloDateTimeInput());
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const total = useMemo(() => addMoney(items.map((item) => multiplyMoneyByQuantity(item.unit_price || '0', Number(item.quantity || 0)))), [items]);
  const shares = divideMoneyEqually(total, 4);

  const updateRow = (index: number, patch: Partial<SaleRow>) => {
    setItems((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item));
  };

  const chooseProduct = (index: number, productId: string) => {
    const product = activeProducts.find((entry) => entry.id === productId);
    updateRow(index, { product_id: productId, unit_price: product?.default_sale_price ?? '0.0000' });
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!online) return toast.error('Sem conexão. A venda não foi registrada.');
    if (!sellerId) return toast.error('Selecione o vendedor.');
    const payload = items.filter((item) => item.product_id).map((item) => ({ product_id: item.product_id, quantity: Number(item.quantity), unit_price: normalizeMoney(item.unit_price) }));
    if (payload.length === 0) return toast.error('Adicione pelo menos um produto.');

    for (const item of payload) {
      const product = activeProducts.find((entry) => entry.id === item.product_id);
      if (!product) return toast.error('Produto inválido na venda.');
      if (item.quantity <= 0) return toast.error('A quantidade precisa ser maior que zero.');
      if (item.quantity > product.stock_quantity) {
        return toast.error('Estoque insuficiente para ' + product.name + '. Solicitado: ' + item.quantity + ', disponível: ' + product.stock_quantity + '.');
      }
    }

    const seller = data.members.find((member) => member.id === sellerId)?.member_name ?? 'Não informado';
    const ok = window.confirm('Confirmar venda de ' + formatCurrency(total) + '?\nCada integrante receberá ' + formatCurrency(shares[0]) + '.\nVendedor: ' + seller + '.');
    if (!ok) return;

    setSaving(true);
    try {
      const { error } = await supabase.rpc('finalize_sale', {
        p_items: payload,
        p_seller_id: sellerId,
        p_payment_method: paymentMethod || null,
        p_notes: notes || null,
        p_occurred_at: localDateTimeToIso(occurredAt)
      });
      if (error) throw error;
      toast.success('Venda registrada.');
      setItems([{ ...emptyRow }]);
      setSellerId('');
      setPaymentMethod('');
      setNotes('');
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível registrar a venda.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="page-stack">
      <header className="page-header"><div><h1>Vendas</h1><p>O vendedor fica registrado; a divisão permanece igual para todos.</p></div></header>
      <form className="panel form-stack" onSubmit={submit}>
        <div className="form-grid">
          <label>Vendedor<select value={sellerId} onChange={(event) => setSellerId(event.target.value)} required><option value="">Selecione</option>{data.members.map((member) => <option key={member.id} value={member.id}>{member.member_name}</option>)}</select></label>
          <label>Forma de pagamento<input value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)} placeholder="Pix, dinheiro, cartão" /></label>
          <label>Data da venda<input type="datetime-local" value={occurredAt} onChange={(event) => setOccurredAt(event.target.value)} required /></label>
        </div>
        <div className="items-table">
          {items.map((item, index) => {
            const product = activeProducts.find((entry) => entry.id === item.product_id);
            return (
              <div className="item-row" key={index}>
                <label>Produto<select value={item.product_id} onChange={(event) => chooseProduct(index, event.target.value)} required><option value="">Selecione</option>{activeProducts.map((productOption) => <option key={productOption.id} value={productOption.id}>{productOption.name} · {productOption.stock_quantity} un.</option>)}</select></label>
                <label>Quantidade<input type="number" min="1" step="1" value={item.quantity} onChange={(event) => updateRow(index, { quantity: Number(event.target.value) })} required /></label>
                <label>Valor unitário<input value={item.unit_price} onChange={(event) => updateRow(index, { unit_price: event.target.value })} required /></label>
                <div className="row-summary"><strong>{formatCurrency(multiplyMoneyByQuantity(item.unit_price || '0', item.quantity || 0))}</strong><span>Restará {product ? product.stock_quantity - Number(item.quantity || 0) : 0}</span></div>
                <button type="button" className="icon-button danger" onClick={() => setItems((current) => current.filter((_, itemIndex) => itemIndex !== index))} disabled={items.length === 1} aria-label="Remover item"><Trash2 size={18} /></button>
              </div>
            );
          })}
        </div>
        <button type="button" className="ghost-button" onClick={() => setItems((current) => [...current, { ...emptyRow }])}><Plus size={18} /> Adicionar produto</button>
        <label>Observação<textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={3} /></label>
        <div className="confirmation-box"><strong>Total: {formatCurrency(total)}</strong><span>Parte de cada integrante: {formatCurrency(shares[0])}</span></div>
        <button className="primary-button" type="submit" disabled={!online || saving}>{saving ? 'Registrando...' : 'Finalizar venda'}</button>
      </form>
    </section>
  );
}
