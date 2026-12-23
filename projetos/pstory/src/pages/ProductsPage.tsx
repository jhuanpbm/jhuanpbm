import { FormEvent, useMemo, useState } from 'react';
import { Archive, History, RotateCcw, Save } from 'lucide-react';
import { useToast } from '../components/Toast';
import { formatDateTimeBR } from '../lib/date';
import { formatCurrency, normalizeMoney } from '../lib/money';
import { supabase } from '../lib/supabase';
import type { Product } from '../types';
import type { PageProps } from './pageTypes';
import { productName } from './pageTypes';

interface ProductForm {
  name: string;
  sku: string;
  description: string;
  default_sale_price: string;
  minimum_stock: number;
}

const emptyForm: ProductForm = {
  name: '',
  sku: '',
  description: '',
  default_sale_price: '0,00',
  minimum_stock: 0
};

function getErrorMessage(error: unknown, fallback: string): string {
  if (typeof error === 'object' && error && 'message' in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === 'string' && message.trim()) return message;
  }
  return fallback;
}

export function ProductsPage({ data, online, refresh }: PageProps) {
  const toast = useToast();
  const [form, setForm] = useState<ProductForm>(emptyForm);
  const [editing, setEditing] = useState<Product | null>(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'active' | 'archived' | 'all'>('active');
  const [order, setOrder] = useState<'name' | 'quantity' | 'value'>('name');
  const [historyProductId, setHistoryProductId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return [...data.products]
      .filter((product) => status === 'all' || (status === 'active' ? product.active : !product.active))
      .filter((product) => !term || product.name.toLowerCase().includes(term) || (product.sku ?? '').toLowerCase().includes(term))
      .sort((a, b) => {
        if (order === 'quantity') return a.stock_quantity - b.stock_quantity;
        if (order === 'value') return Number(b.default_sale_price) - Number(a.default_sale_price);
        return a.name.localeCompare(b.name, 'pt-BR');
      });
  }, [data.products, order, search, status]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!online) return toast.error('Sem conexão. O produto não foi salvo.');
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        sku: form.sku.trim() || null,
        description: form.description.trim() || null,
        default_sale_price: normalizeMoney(form.default_sale_price),
        minimum_stock: Number(form.minimum_stock || 0)
      };
      if (!payload.name) throw new Error('Informe o nome do produto.');
      if (payload.minimum_stock < 0) throw new Error('O estoque mínimo não pode ser negativo.');
      if (editing) {
        const { error } = await supabase.rpc('update_product', {
          p_product_id: editing.id,
          p_name: payload.name,
          p_sku: payload.sku,
          p_description: payload.description,
          p_default_sale_price: payload.default_sale_price,
          p_minimum_stock: payload.minimum_stock
        });
        if (error) throw error;
        toast.success('Produto atualizado.');
      } else {
        const { error } = await supabase.rpc('create_product', {
          p_name: payload.name,
          p_sku: payload.sku,
          p_description: payload.description,
          p_default_sale_price: payload.default_sale_price,
          p_minimum_stock: payload.minimum_stock
        });
        if (error) throw error;
        toast.success('Produto cadastrado.');
      }
      setForm(emptyForm);
      setEditing(null);
      await refresh();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Não foi possível salvar o produto.'));
    } finally {
      setSaving(false);
    }
  };

  const edit = (product: Product) => {
    setEditing(product);
    setForm({
      name: product.name,
      sku: product.sku ?? '',
      description: product.description ?? '',
      default_sale_price: product.default_sale_price,
      minimum_stock: product.minimum_stock
    });
  };

  const setActive = async (product: Product, active: boolean) => {
    if (!online) return toast.error('Sem conexão. A alteração foi bloqueada.');
    const ok = window.confirm((active ? 'Restaurar ' : 'Arquivar ') + product.name + '?');
    if (!ok) return;
    const { error } = await supabase.rpc('set_product_active', { p_product_id: product.id, p_active: active });
    if (error) return toast.error(getErrorMessage(error, 'Não foi possível alterar o status do produto.'));
    toast.success(active ? 'Produto restaurado.' : 'Produto arquivado.');
    await refresh();
  };

  const history = historyProductId ? data.stockMovements.filter((movement) => movement.product_id === historyProductId) : [];

  return (
    <section className="page-stack">
      <header className="page-header"><div><h1>Produtos</h1><p>Produtos com movimentação são preservados por arquivamento.</p></div></header>
      <form className="panel form-stack" onSubmit={submit}>
        <div className="form-grid">
          <label>Nome<input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required /></label>
          <label>SKU<input value={form.sku} onChange={(event) => setForm({ ...form, sku: event.target.value })} /></label>
          <label>Preço padrão de venda<input value={form.default_sale_price} onChange={(event) => setForm({ ...form, default_sale_price: event.target.value })} required /></label>
          <label>Estoque mínimo<input type="number" min="0" step="1" value={form.minimum_stock} onChange={(event) => setForm({ ...form, minimum_stock: Number(event.target.value) })} /></label>
        </div>
        <label>Descrição<textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} rows={2} /></label>
        <div className="form-actions">
          <button className="primary-button" disabled={!online || saving} type="submit"><Save size={18} /> {editing ? 'Salvar alterações' : 'Cadastrar produto'}</button>
          {editing && <button type="button" className="ghost-button" onClick={() => { setEditing(null); setForm(emptyForm); }}>Cancelar edição</button>}
        </div>
      </form>

      <section className="panel form-stack">
        <div className="toolbar-grid">
          <label>Pesquisar<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nome ou SKU" /></label>
          <label>Status<select value={status} onChange={(event) => setStatus(event.target.value as 'active' | 'archived' | 'all')}><option value="active">Ativos</option><option value="archived">Arquivados</option><option value="all">Todos</option></select></label>
          <label>Ordenar<select value={order} onChange={(event) => setOrder(event.target.value as 'name' | 'quantity' | 'value')}><option value="name">Nome</option><option value="quantity">Quantidade</option><option value="value">Valor</option></select></label>
        </div>
        <div className="responsive-table">
          <table>
            <thead><tr><th>Produto</th><th>Preço</th><th>Custo médio</th><th>Estoque</th><th>Status</th><th>Ações</th></tr></thead>
            <tbody>
              {filtered.map((product) => {
                const low = product.stock_quantity <= product.minimum_stock;
                return (
                  <tr key={product.id} className={low ? 'low-stock-row' : ''}>
                    <td><strong>{product.name}</strong><span>{product.sku ?? 'Sem SKU'}</span></td>
                    <td>{formatCurrency(product.default_sale_price)}</td>
                    <td>{formatCurrency(product.average_cost)}</td>
                    <td>{product.stock_quantity} un. {low && <small>Estoque baixo</small>}</td>
                    <td>{product.active ? 'Ativo' : 'Arquivado'}</td>
                    <td className="table-actions">
                      <button type="button" onClick={() => edit(product)}>Editar</button>
                      <button type="button" onClick={() => setHistoryProductId(historyProductId === product.id ? null : product.id)}><History size={16} /> Histórico</button>
                      {product.active ? <button type="button" onClick={() => void setActive(product, false)}><Archive size={16} /> Arquivar</button> : <button type="button" onClick={() => void setActive(product, true)}><RotateCcw size={16} /> Restaurar</button>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && <p className="empty-state">Nenhum produto encontrado.</p>}
      </section>

      {historyProductId && (
        <section className="panel">
          <h2>Histórico de {productName(data.products, historyProductId)}</h2>
          {history.length === 0 ? <p className="empty-state">Nenhuma movimentação para este produto.</p> : history.map((movement) => (
            <div className="list-row" key={movement.id}>
              <div className="type-pill">{movement.movement_type}</div>
              <div><strong>{movement.quantity_change > 0 ? '+' : ''}{movement.quantity_change} unidades</strong><span>{movement.quantity_before} → {movement.quantity_after} · {formatDateTimeBR(movement.created_at)}</span><small>{movement.reason}</small></div>
            </div>
          ))}
        </section>
      )}
    </section>
  );
}
