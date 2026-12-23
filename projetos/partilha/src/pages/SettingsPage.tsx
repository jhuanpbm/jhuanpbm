import { Download, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { downloadCsv } from '../lib/exportCsv';
import { supabaseUrl } from '../lib/supabase';
import type { PageProps } from './pageTypes';

export function SettingsPage({ data }: PageProps) {
  const { profile, user, signOut } = useAuth();

  return (
    <section className="page-stack">
      <header className="page-header"><div><h1>Configurações</h1><p>Conta, vínculo do integrante e exportação de backup.</p></div></header>
      <div className="two-columns">
        <section className="panel form-stack">
          <h2><ShieldCheck size={20} /> Acesso</h2>
          <div className="list-row"><strong>Integrante</strong><span>{profile?.member_name}</span></div>
          <div className="list-row"><strong>E-mail</strong><span>{user?.email}</span></div>
          <div className="list-row"><strong>Projeto Supabase</strong><span>{supabaseUrl}</span></div>
          <button className="ghost-button" onClick={() => void signOut()}><LogOut size={18} /> Sair</button>
        </section>
        <section className="panel form-stack">
          <h2><Download size={20} /> Backup CSV</h2>
          <button className="primary-button" onClick={() => downloadCsv('produtos-partilha.csv', data.products)}>Exportar produtos</button>
          <button className="primary-button" onClick={() => downloadCsv('transacoes-partilha.csv', data.transactions)}>Exportar transações</button>
          <button className="primary-button" onClick={() => downloadCsv('itens-partilha.csv', data.transactionItems)}>Exportar itens</button>
          <button className="primary-button" onClick={() => downloadCsv('livro-financeiro-partilha.csv', data.ledgerEntries)}>Exportar livro financeiro</button>
        </section>
      </div>
    </section>
  );
}
