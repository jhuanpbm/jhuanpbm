import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Layout } from './components/Layout';
import { useToast } from './components/Toast';
import { useAuth } from './context/AuthContext';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useRealtimeRefresh } from './hooks/useRealtimeRefresh';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import type { AppData, LedgerEntry, Member, MemberBalance, MemberPaymentSetting, Product, Profile, Settlement, StockMovement, Transaction, TransactionItem } from './types';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { SalesPage } from './pages/SalesPage';
import { PurchasesPage } from './pages/PurchasesPage';
import { ProductsPage } from './pages/ProductsPage';
import { InventoryPage } from './pages/InventoryPage';
import { BalancesPage } from './pages/BalancesPage';
import { ReportsPage } from './pages/ReportsPage';
import { HistoryPage } from './pages/HistoryPage';
import { SettingsPage } from './pages/SettingsPage';

export type PageKey = 'dashboard' | 'sales' | 'purchases' | 'products' | 'inventory' | 'balances' | 'reports' | 'history' | 'settings';

const emptyData: AppData = {
  members: [],
  profiles: [],
  products: [],
  balances: [],
  transactions: [],
  transactionItems: [],
  stockMovements: [],
  ledgerEntries: [],
  settlements: [],
  paymentSettings: []
};

function throwTableError(tableLabel: string, response: { error: { message: string } | null }) {
  if (response.error) {
    throw new Error(tableLabel + ': ' + response.error.message);
  }
}

async function fetchAppData(): Promise<AppData> {
  const [members, profiles, products, balances, transactions, transactionItems, stockMovements, ledgerEntries, settlements] = await Promise.all([
    supabase.from('members').select('*').order('sort_order'),
    supabase.from('profiles').select('*').order('member_name'),
    supabase.from('products').select('*').order('name'),
    supabase.from('member_balances').select('*').order('member_name'),
    supabase.from('transactions').select('*').order('occurred_at', { ascending: false }).limit(5000),
    supabase.from('transaction_items').select('*').limit(10000),
    supabase.from('stock_movements').select('*').order('created_at', { ascending: false }).limit(10000),
    supabase.from('ledger_entries').select('*').order('created_at', { ascending: false }).limit(10000),
    supabase.from('settlements').select('*').order('created_at', { ascending: false }).limit(5000)
  ]);

  throwTableError('Integrantes', members);
  throwTableError('Perfis', profiles);
  throwTableError('Produtos', products);
  throwTableError('Saldos', balances);
  throwTableError('Transações', transactions);
  throwTableError('Itens das transações', transactionItems);
  throwTableError('Movimentações de estoque', stockMovements);
  throwTableError('Livro financeiro', ledgerEntries);
  throwTableError('Pagamentos registrados', settlements);

  const paymentSettings = await supabase.from('member_payment_settings').select('*').order('updated_at', { ascending: false });
  if (paymentSettings.error) {
    const message = paymentSettings.error.message.toLowerCase();
    const optionalMissingTable = message.includes('member_payment_settings') || message.includes('does not exist') || message.includes('schema cache');
    if (!optionalMissingTable) {
      throw new Error('Chaves Pix: ' + paymentSettings.error.message);
    }
  }

  return {
    members: (members.data ?? []) as Member[],
    profiles: (profiles.data ?? []) as Profile[],
    products: (products.data ?? []) as Product[],
    balances: (balances.data ?? []) as MemberBalance[],
    transactions: (transactions.data ?? []) as Transaction[],
    transactionItems: (transactionItems.data ?? []) as TransactionItem[],
    stockMovements: (stockMovements.data ?? []) as StockMovement[],
    ledgerEntries: (ledgerEntries.data ?? []) as LedgerEntry[],
    settlements: (settlements.data ?? []) as Settlement[],
    paymentSettings: (paymentSettings.data ?? []) as MemberPaymentSetting[]
  };
}

function LoadingScreen({ text }: { text: string }) {
  return (
    <div className="center-screen">
      <Loader2 className="spin" size={28} />
      <span>{text}</span>
    </div>
  );
}

function MissingEnvScreen() {
  return (
    <div className="center-screen config-missing">
      <img src="/icon.svg" alt="Sistema Pstory" width="72" height="72" />
      <h1>Configuração necessária</h1>
      <p>Preencha o arquivo .env com VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY, depois execute o projeto novamente.</p>
    </div>
  );
}

export default function App() {
  const { user, profile, loading: authLoading, signOut } = useAuth();
  const toast = useToast();
  const online = useOnlineStatus();
  const [page, setPage] = useState<PageKey>('dashboard');
  const [data, setData] = useState<AppData>(emptyData);
  const [loadingData, setLoadingData] = useState(false);

  const refresh = useCallback(async () => {
    if (!user || !profile) return;
    setLoadingData(true);
    try {
      setData(await fetchAppData());
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível carregar os dados.');
      console.error('Erro ao carregar dados do Sistema Pstory:', error);
    } finally {
      setLoadingData(false);
    }
  }, [profile, toast, user]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useRealtimeRefresh(Boolean(user && profile), refresh);

  if (!isSupabaseConfigured) return <MissingEnvScreen />;
  if (authLoading) return <LoadingScreen text="Verificando acesso" />;
  if (!user) return <LoginPage />;
  if (!profile) {
    return (
      <div className="center-screen config-missing">
        <img src="/icon.svg" alt="Sistema Pstory" width="72" height="72" />
        <h1>Conta sem vínculo</h1>
        <p>Este e-mail precisa estar vinculado a Luna, Atlas, Orion ou Vega na tabela profiles.</p>
        <button className="primary-button" onClick={() => void signOut()}>Sair</button>
      </div>
    );
  }

  const common = { data, online, refresh, setPage };

  return (
    <Layout page={page} setPage={setPage} online={online}>
      {loadingData && <div className="top-loading"><Loader2 className="spin" size={16} /> Sincronizando</div>}
      {page === 'dashboard' && <DashboardPage {...common} />}
      {page === 'sales' && <SalesPage {...common} />}
      {page === 'purchases' && <PurchasesPage {...common} />}
      {page === 'products' && <ProductsPage {...common} />}
      {page === 'inventory' && <InventoryPage {...common} />}
      {page === 'balances' && <BalancesPage {...common} />}
      {page === 'reports' && <ReportsPage {...common} />}
      {page === 'history' && <HistoryPage {...common} />}
      {page === 'settings' && <SettingsPage {...common} />}
    </Layout>
  );
}
