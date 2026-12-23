import { BarChart3, Boxes, ClipboardList, Home, LogOut, Package, Receipt, Settings, ShoppingCart, WalletCards } from 'lucide-react';
import { ReactNode } from 'react';
import { useAuth } from '../context/AuthContext';
import type { PageKey } from '../App';

const navItems: Array<{ key: PageKey; label: string; icon: typeof Home }> = [
  { key: 'dashboard', label: 'Dashboard', icon: Home },
  { key: 'sales', label: 'Vendas', icon: ShoppingCart },
  { key: 'purchases', label: 'Compras', icon: Receipt },
  { key: 'products', label: 'Produtos', icon: Package },
  { key: 'inventory', label: 'Estoque', icon: Boxes },
  { key: 'balances', label: 'Saldos', icon: WalletCards },
  { key: 'reports', label: 'Relatórios', icon: BarChart3 },
  { key: 'history', label: 'Histórico', icon: ClipboardList },
  { key: 'settings', label: 'Configurações', icon: Settings }
];

export function Layout({ page, setPage, online, children }: { page: PageKey; setPage: (page: PageKey) => void; online: boolean; children: ReactNode }) {
  const { profile, signOut } = useAuth();

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">P</div>
          <div>
            <strong>Sistema Pstory</strong>
            <span>{profile?.member_name ?? 'Equipe'}</span>
          </div>
        </div>
        <nav className="side-nav" aria-label="Navegação principal">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button key={item.key} className={page === item.key ? 'active' : ''} onClick={() => setPage(item.key)}>
                <Icon size={18} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
        <button className="ghost-button sidebar-logout" onClick={() => void signOut()}>
          <LogOut size={18} />
          <span>Sair</span>
        </button>
      </aside>
      <div className="main-area">
        {!online && (
          <div className="offline-banner" role="alert">
            Sem conexão. Novas compras, vendas, pagamentos e alterações ficam bloqueados até a internet voltar.
          </div>
        )}
        <main>{children}</main>
      </div>
      <nav className="mobile-nav" aria-label="Navegação no celular">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <button key={item.key} className={page === item.key ? 'active' : ''} onClick={() => setPage(item.key)} aria-label={item.label}>
              <Icon size={20} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
