import { useEffect, useMemo, useState } from 'react';
import { Banknote, CheckCircle2, KeyRound, MinusCircle, PlusCircle, Save } from 'lucide-react';
import { useToast } from '../components/Toast';
import { absoluteMoney, addMoney, compareMoney, formatCurrency } from '../lib/money';
import { formatDateTimeBR } from '../lib/date';
import { supabase } from '../lib/supabase';
import type { Settlement } from '../types';
import type { PageProps } from './pageTypes';
import { memberName, profileName } from './pageTypes';

function settlementFlow(settlement: Settlement, targetName: string) {
  const previous = Number(settlement.previous_balance);
  if (previous > 0) {
    return { payer: 'Equipe Pstory', receiver: targetName, label: 'Pago ao integrante' };
  }
  if (previous < 0) {
    return { payer: targetName, receiver: 'Equipe Pstory', label: 'Reposto pelo integrante' };
  }
  return { payer: 'Sem valor em aberto', receiver: targetName, label: 'Registro sem valor' };
}

export function BalancesPage({ data, online, refresh }: PageProps) {
  const toast = useToast();
  const total = addMoney(data.balances.map((balance) => balance.balance));
  const hasOpenBalance = data.balances.some((balance) => compareMoney(balance.balance, '0') !== 0);
  const [pixDrafts, setPixDrafts] = useState<Record<string, string>>({});
  const [savingPix, setSavingPix] = useState<string | null>(null);
  const [processingPayment, setProcessingPayment] = useState<string | null>(null);
  const [processingAll, setProcessingAll] = useState(false);

  useEffect(() => {
    const next: Record<string, string> = {};
    data.members.forEach((member) => {
      next[member.id] = data.paymentSettings.find((setting) => setting.member_id === member.id)?.pix_key ?? '';
    });
    setPixDrafts(next);
  }, [data.members, data.paymentSettings]);

  const paymentHistory = useMemo(() => {
    return [...data.settlements].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [data.settlements]);

  const settleOne = async (memberId: string) => {
    if (!online) return toast.error('Sem conexão. O pagamento foi bloqueado.');
    const balance = data.balances.find((entry) => entry.member_id === memberId);
    if (!balance) return;
    if (compareMoney(balance.balance, '0') === 0) {
      toast.error('Este integrante já está com saldo zerado. Nenhum pagamento foi registrado.');
      return;
    }
    const positive = Number(balance.balance) >= 0;
    const ok = window.confirm('Confirmar pagamento de ' + balance.member_name + '?\nSaldo atual: ' + formatCurrency(balance.balance) + '\n' + (positive ? 'Valor a ser pago ao integrante' : 'Valor que o integrante precisa repor') + ': ' + formatCurrency(absoluteMoney(balance.balance)) + '.');
    if (!ok) return;

    setProcessingPayment(memberId);
    try {
      const { data: result, error } = await supabase.rpc('register_member_payment', { p_member_id: memberId, p_notes: null });
      if (error) throw error;
      const paymentResult = result as { after_balance?: unknown } | null;
      const afterBalance = paymentResult?.after_balance === undefined ? '0' : String(paymentResult.after_balance);
      toast.success('Pagamento registrado. Saldo atual: ' + formatCurrency(afterBalance) + '.');
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível registrar o pagamento.');
      console.error('Erro ao registrar pagamento:', error);
    } finally {
      setProcessingPayment(null);
    }
  };

  const settleAll = async () => {
    if (!online) return toast.error('Sem conexão. O pagamento foi bloqueado.');
    if (!hasOpenBalance) {
      toast.error('Todos os saldos já estão zerados. Nenhum pagamento foi registrado.');
      return;
    }
    const lines = data.balances.filter((balance) => compareMoney(balance.balance, '0') !== 0).map((balance) => balance.member_name + ': ' + formatCurrency(balance.balance)).join('\n');
    const ok = window.confirm('Confirmar pagamento de todos?\n' + lines + '\nO histórico financeiro será preservado.');
    if (!ok) return;

    setProcessingAll(true);
    try {
      const { error } = await supabase.rpc('register_all_payments', { p_notes: null });
      if (error) throw error;
      toast.success('Pagamentos registrados e saldos zerados.');
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível registrar os pagamentos.');
      console.error('Erro ao registrar pagamentos de todos:', error);
    } finally {
      setProcessingAll(false);
    }
  };

  const savePixKey = async (memberId: string) => {
    if (!online) return toast.error('Sem conexão. A chave Pix não foi salva.');
    setSavingPix(memberId);
    try {
      const { error } = await supabase.rpc('set_member_pix_key', {
        p_member_id: memberId,
        p_pix_key: pixDrafts[memberId]?.trim() || null
      });
      if (error) throw error;
      toast.success('Chave Pix salva.');
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível salvar a chave Pix.');
    } finally {
      setSavingPix(null);
    }
  };

  return (
    <section className="page-stack">
      <header className="page-header">
        <div><h1>Saldos</h1><p>Cada pagamento zera o saldo do integrante e fica registrado nesta página.</p></div>
        <button className="primary-button" onClick={() => void settleAll()} disabled={!online || processingAll || !hasOpenBalance}><Banknote size={18} /> {processingAll ? 'Registrando...' : 'Registrar pagamento de todos'}</button>
      </header>
      <div className="balance-grid">
        {data.balances.map((balance) => {
          const positive = Number(balance.balance) >= 0;
          const zeroBalance = compareMoney(balance.balance, '0') === 0;
          const pixKey = data.paymentSettings.find((setting) => setting.member_id === balance.member_id)?.pix_key ?? '';
          return (
            <article className={'member-card ' + (positive ? 'positive' : 'negative')} key={balance.member_id}>
              <div className="member-card-head">
                <h2>{balance.member_name}</h2>
                {positive ? <PlusCircle size={24} /> : <MinusCircle size={24} />}
              </div>
              <strong>{formatCurrency(balance.balance)}</strong>
              <p>{zeroBalance ? 'Saldo zerado' : positive ? 'Valor a ser pago ao integrante' : 'Valor que o integrante precisa repor'}</p>
              <button className="primary-button" onClick={() => void settleOne(balance.member_id)} disabled={!online || zeroBalance || processingPayment === balance.member_id}><CheckCircle2 size={18} /> {zeroBalance ? 'Saldo zerado' : processingPayment === balance.member_id ? 'Registrando...' : 'Registrar pagamento'}</button>
              <details className="pix-details">
                <summary><KeyRound size={16} /> Chave Pix</summary>
                {pixKey && <span className="pix-current">Atual: {pixKey}</span>}
                <label>
                  Chave Pix de {balance.member_name}
                  <input value={pixDrafts[balance.member_id] ?? ''} onChange={(event) => setPixDrafts((current) => ({ ...current, [balance.member_id]: event.target.value }))} placeholder="CPF, e-mail, telefone ou chave aleatória" />
                </label>
                <button className="ghost-button" type="button" onClick={() => void savePixKey(balance.member_id)} disabled={!online || savingPix === balance.member_id}><Save size={16} /> {savingPix === balance.member_id ? 'Salvando...' : 'Salvar chave Pix'}</button>
              </details>
            </article>
          );
        })}
      </div>
      <section className="panel"><h2>Resumo</h2><div className="confirmation-box"><strong>Saldo total acumulado: {formatCurrency(total)}</strong><span>O valor distribuído das vendas é igual para todos.</span></div></section>
      <section className="panel payment-history-panel">
        <h2>Histórico de pagamentos registrados</h2>
        {paymentHistory.length === 0 ? <p className="empty-state">Nenhum pagamento registrado ainda.</p> : paymentHistory.map((settlement) => {
          const targetName = memberName(data.members, settlement.member_id);
          const flow = settlementFlow(settlement, targetName);
          return (
            <article className="payment-history-row" key={settlement.id}>
              <div>
                <strong>{flow.label}</strong>
                <span>{formatDateTimeBR(settlement.created_at)}</span>
              </div>
              <div><small>Quem pagou</small><span>{flow.payer}</span></div>
              <div><small>Para quem</small><span>{flow.receiver}</span></div>
              <div><small>Valor regularizado</small><span>{formatCurrency(absoluteMoney(settlement.previous_balance))}</span></div>
              <div><small>Registrado por</small><span>{profileName(data.profiles, settlement.created_by)}</span></div>
              {settlement.notes && <p>{settlement.notes}</p>}
            </article>
          );
        })}
      </section>
    </section>
  );
}
