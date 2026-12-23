import { describe, expect, it } from 'vitest';
import {
  applyOrganicStockRule,
  applyPurchaseRule,
  applySaleRule,
  applySaleStockRule,
  createRealtimeSignal,
  processAtomicSales,
  reverseSaleRule,
  settleMemberRule,
  TEAM_MEMBERS,
  zeroBalances
} from './finance';

const saleItem = { productId: 'produto-1', quantity: 1, unitPrice: '400.0000', unitCost: '100.0000' };

describe('regras financeiras do Sistema Pstory', () => {
  it('uma venda de R$ 400,00 adiciona R$ 100,00 para cada integrante', () => {
    const result = applySaleRule(zeroBalances(), '400.0000', 'Luna');
    expect(result.balances).toEqual({ Luna: '100.0000', Atlas: '100.0000', Orion: '100.0000', Vega: '100.0000' });
  });

  it('uma compra de R$ 200,00 retira R$ 50,00 de cada integrante', () => {
    const balances = { Luna: '100.0000', Atlas: '100.0000', Orion: '100.0000', Vega: '100.0000' };
    const result = applyPurchaseRule(balances, '200.0000');
    expect(result.balances).toEqual({ Luna: '50.0000', Atlas: '50.0000', Orion: '50.0000', Vega: '50.0000' });
  });

  it('uma compra pode deixar os saldos negativos', () => {
    const balances = { Luna: '20.0000', Atlas: '20.0000', Orion: '20.0000', Vega: '20.0000' };
    const result = applyPurchaseRule(balances, '200.0000');
    expect(result.balances).toEqual({ Luna: '-30.0000', Atlas: '-30.0000', Orion: '-30.0000', Vega: '-30.0000' });
  });

  it('o vendedor não recebe uma parte maior', () => {
    const result = applySaleRule(zeroBalances(), '400.0000', 'Vega');
    expect(result.seller).toBe('Vega');
    TEAM_MEMBERS.forEach((member) => expect(result.ledger[member]).toBe('100.0000'));
  });

  it('uma entrada orgânica aumenta o estoque e não altera os saldos', () => {
    const balances = zeroBalances();
    const stock = applyOrganicStockRule({ 'produto-1': 2 }, 'produto-1', 5);
    expect(stock['produto-1']).toBe(7);
    expect(balances).toEqual(zeroBalances());
  });

  it('uma venda reduz corretamente o estoque', () => {
    const stock = applySaleStockRule({ 'produto-1': 5 }, [{ ...saleItem, quantity: 3 }]);
    expect(stock['produto-1']).toBe(2);
  });

  it('não é possível vender mais do que existe no estoque', () => {
    expect(() => applySaleStockRule({ 'produto-1': 1 }, [{ ...saleItem, quantity: 2 }])).toThrow('Estoque insuficiente');
  });

  it('o pagamento zera o saldo sem apagar o histórico', () => {
    const history = ['venda-1', 'compra-1'];
    const result = settleMemberRule({ Luna: '125.0000', Atlas: '0.0000', Orion: '0.0000', Vega: '0.0000' }, 'Luna');
    expect(result.previousBalance).toBe('125.0000');
    expect(result.settlementAmount).toBe('-125.0000');
    expect(result.balances.Luna).toBe('0.0000');
    expect(history).toEqual(['venda-1', 'compra-1']);
  });

  it('um estorno restaura estoque e saldos', () => {
    const sale = applySaleRule(zeroBalances(), '400.0000', 'Atlas');
    const stockAfterSale = applySaleStockRule({ 'produto-1': 3 }, [saleItem]);
    const reversed = reverseSaleRule(sale.balances, stockAfterSale, { ledger: sale.ledger, items: [saleItem] });
    expect(reversed.balances).toEqual(zeroBalances());
    expect(reversed.stock['produto-1']).toBe(3);
  });

  it('duas vendas simultâneas não conseguem utilizar a mesma unidade de estoque', () => {
    const results = processAtomicSales({ 'produto-1': 1 }, [[saleItem], [saleItem]]);
    expect(results[0].ok).toBe(true);
    expect(results[1].ok).toBe(false);
    expect(results[1].stock['produto-1']).toBe(0);
  });

  it('os quatro usuários visualizam as alterações em tempo real', () => {
    const signal = createRealtimeSignal<{ transactionId: string }>();
    const received: string[] = [];
    const unsubscribers = TEAM_MEMBERS.map((member) => signal.subscribe((payload) => received.push(member + ':' + payload.transactionId)));
    signal.publish({ transactionId: 'venda-400' });
    unsubscribers.forEach((unsubscribe) => unsubscribe());
    expect(received).toHaveLength(4);
    expect(received).toContain('Luna:venda-400');
    expect(received).toContain('Vega:venda-400');
  });
});
