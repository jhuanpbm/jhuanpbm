import { FormEvent, useState } from 'react';
import { Boxes, SlidersHorizontal } from 'lucide-react';
import { useToast } from '../components/Toast';
import { getSaoPauloDateTimeInput, localDateTimeToIso } from '../lib/date';
import { supabase } from '../lib/supabase';
import type { PageProps } from './pageTypes';

export function InventoryPage({ data, online, refresh }: PageProps) {
  const toast = useToast();
  const products = data.products.filter((product) => product.active);
  const [organicProduct, setOrganicProduct] = useState('');
  const [organicQuantity, setOrganicQuantity] = useState(1);
  const [organicReason, setOrganicReason] = useState('');
  const [organicNotes, setOrganicNotes] = useState('');
  const [organicDate, setOrganicDate] = useState(getSaoPauloDateTimeInput());
  const [adjustProduct, setAdjustProduct] = useState('');
  const [newQuantity, setNewQuantity] = useState(0);
  const [adjustReason, setAdjustReason] = useState('');
  const [adjustNotes, setAdjustNotes] = useState('');
  const [adjustDate, setAdjustDate] = useState(getSaoPauloDateTimeInput());
  const [saving, setSaving] = useState(false);

  const selectedAdjustProduct = products.find((product) => product.id === adjustProduct);

  const submitOrganic = async (event: FormEvent) => {
    event.preventDefault();
    if (!online) return toast.error('Sem conexão. A entrada foi bloqueada.');
    if (organicQuantity <= 0) return toast.error('A quantidade precisa ser maior que zero.');
    setSaving(true);
    try {
      const { error } = await supabase.rpc('add_organic_stock', {
        p_product_id: organicProduct,
        p_quantity: organicQuantity,
        p_reason: organicReason,
        p_notes: organicNotes || null,
        p_occurred_at: localDateTimeToIso(organicDate)
      });
      if (error) throw error;
      toast.success('Entrada orgânica registrada.');
      setOrganicProduct('');
      setOrganicQuantity(1);
      setOrganicReason('');
      setOrganicNotes('');
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível registrar a entrada.');
    } finally {
      setSaving(false);
    }
  };

  const submitAdjustment = async (event: FormEvent) => {
    event.preventDefault();
    if (!online) return toast.error('Sem conexão. O ajuste foi bloqueado.');
    if (!adjustReason.trim()) return toast.error('Informe o motivo do ajuste.');
    if (newQuantity < 0) return toast.error('A nova quantidade não pode ser negativa.');
    const ok = window.confirm('Confirmar ajuste de estoque para ' + selectedAdjustProduct?.name + '?\nQuantidade anterior: ' + selectedAdjustProduct?.stock_quantity + '\nNova quantidade: ' + newQuantity + '.');
    if (!ok) return;
    setSaving(true);
    try {
      const { error } = await supabase.rpc('adjust_stock', {
        p_product_id: adjustProduct,
        p_new_quantity: newQuantity,
        p_reason: adjustReason,
        p_notes: adjustNotes || null,
        p_occurred_at: localDateTimeToIso(adjustDate)
      });
      if (error) throw error;
      toast.success('Ajuste registrado.');
      setAdjustProduct('');
      setNewQuantity(0);
      setAdjustReason('');
      setAdjustNotes('');
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível ajustar o estoque.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="page-stack">
      <header className="page-header"><div><h1>Estoque</h1><p>Entradas e ajustes não alteram os saldos financeiros.</p></div></header>
      <div className="two-columns">
        <form className="panel form-stack" onSubmit={submitOrganic}>
          <h2><Boxes size={20} /> Adicionar estoque sem compra</h2>
          <label>Produto<select value={organicProduct} onChange={(event) => setOrganicProduct(event.target.value)} required><option value="">Selecione</option>{products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}</select></label>
          <label>Quantidade<input type="number" min="1" step="1" value={organicQuantity} onChange={(event) => setOrganicQuantity(Number(event.target.value))} required /></label>
          <label>Origem ou motivo<input value={organicReason} onChange={(event) => setOrganicReason(event.target.value)} required /></label>
          <label>Data<input type="datetime-local" value={organicDate} onChange={(event) => setOrganicDate(event.target.value)} required /></label>
          <label>Observação<textarea rows={3} value={organicNotes} onChange={(event) => setOrganicNotes(event.target.value)} /></label>
          <button className="primary-button" disabled={!online || saving}>Registrar entrada</button>
        </form>

        <form className="panel form-stack" onSubmit={submitAdjustment}>
          <h2><SlidersHorizontal size={20} /> Ajuste manual</h2>
          <label>Produto<select value={adjustProduct} onChange={(event) => { setAdjustProduct(event.target.value); const product = products.find((entry) => entry.id === event.target.value); setNewQuantity(product?.stock_quantity ?? 0); }} required><option value="">Selecione</option>{products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}</select></label>
          <div className="confirmation-box"><span>Quantidade anterior: {selectedAdjustProduct?.stock_quantity ?? 0}</span></div>
          <label>Nova quantidade<input type="number" min="0" step="1" value={newQuantity} onChange={(event) => setNewQuantity(Number(event.target.value))} required /></label>
          <label>Motivo obrigatório<input value={adjustReason} onChange={(event) => setAdjustReason(event.target.value)} required /></label>
          <label>Data<input type="datetime-local" value={adjustDate} onChange={(event) => setAdjustDate(event.target.value)} required /></label>
          <label>Observação<textarea rows={3} value={adjustNotes} onChange={(event) => setAdjustNotes(event.target.value)} /></label>
          <button className="primary-button" disabled={!online || saving}>Registrar ajuste</button>
        </form>
      </div>
    </section>
  );
}
