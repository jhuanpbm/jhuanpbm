import { addMoney, divideMoneyEqually, moneyToUnits, multiplyMoneyByQuantity, subtractMoney, unitsToDecimal } from './money';
import type { MemberName } from '../types';

export const TEAM_MEMBERS: MemberName[] = ['Luna', 'Atlas', 'Orion', 'Vega'];

export type BalanceMap = Record<MemberName, string>;
export type StockMap = Record<string, number>;

export interface SaleItemRule {
  productId: string;
  quantity: number;
  unitPrice: string;
  unitCost: string;
}

export function zeroBalances(): BalanceMap {
  return { Luna: '0.0000', Atlas: '0.0000', Orion: '0.0000', Vega: '0.0000' };
}

export function applySaleRule(balances: BalanceMap, total: string, seller: MemberName): { balances: BalanceMap; ledger: BalanceMap; seller: MemberName } {
  const shares = divideMoneyEqually(total, TEAM_MEMBERS.length);
  const next = { ...balances };
  const ledger = zeroBalances();
  TEAM_MEMBERS.forEach((member, index) => {
    next[member] = addMoney([next[member], shares[index]]);
    ledger[member] = shares[index];
  });
  return { balances: next, ledger, seller };
}

export function applyPurchaseRule(balances: BalanceMap, total: string): { balances: BalanceMap; ledger: BalanceMap } {
  const shares = divideMoneyEqually(total, TEAM_MEMBERS.length);
  const next = { ...balances };
  const ledger = zeroBalances();
  TEAM_MEMBERS.forEach((member, index) => {
    const negativeShare = unitsToDecimal(-moneyToUnits(shares[index]));
    next[member] = addMoney([next[member], negativeShare]);
    ledger[member] = negativeShare;
  });
  return { balances: next, ledger };
}

export function applyOrganicStockRule(stock: StockMap, productId: string, quantity: number): StockMap {
  return { ...stock, [productId]: (stock[productId] ?? 0) + quantity };
}

export function applySaleStockRule(stock: StockMap, items: SaleItemRule[]): StockMap {
  const next = { ...stock };
  for (const item of items) {
    const available = next[item.productId] ?? 0;
    if (item.quantity > available) {
      throw new Error('Estoque insuficiente para ' + item.productId + '. Solicitado: ' + item.quantity + ', disponível: ' + available + '.');
    }
    next[item.productId] = available - item.quantity;
  }
  return next;
}

export function saleTotal(items: SaleItemRule[]): string {
  return addMoney(items.map((item) => multiplyMoneyByQuantity(item.unitPrice, item.quantity)));
}

export function grossProfit(items: SaleItemRule[]): string {
  return items.reduce((total, item) => {
    const revenue = moneyToUnits(multiplyMoneyByQuantity(item.unitPrice, item.quantity));
    const cost = moneyToUnits(multiplyMoneyByQuantity(item.unitCost, item.quantity));
    return unitsToDecimal(moneyToUnits(total) + revenue - cost);
  }, '0.0000');
}

export function settleMemberRule(balances: BalanceMap, member: MemberName): { balances: BalanceMap; settlementAmount: string; previousBalance: string } {
  const previousBalance = balances[member];
  return {
    balances: { ...balances, [member]: '0.0000' },
    settlementAmount: unitsToDecimal(-moneyToUnits(previousBalance)),
    previousBalance
  };
}

export function reverseSaleRule(balances: BalanceMap, stock: StockMap, sale: { ledger: BalanceMap; items: SaleItemRule[] }): { balances: BalanceMap; stock: StockMap } {
  const nextBalances = { ...balances };
  const nextStock = { ...stock };
  TEAM_MEMBERS.forEach((member) => {
    nextBalances[member] = subtractMoney(nextBalances[member], sale.ledger[member]);
  });
  sale.items.forEach((item) => {
    nextStock[item.productId] = (nextStock[item.productId] ?? 0) + item.quantity;
  });
  return { balances: nextBalances, stock: nextStock };
}

export function processAtomicSales(initialStock: StockMap, requests: SaleItemRule[][]): Array<{ ok: boolean; stock: StockMap; error?: string }> {
  let stock = { ...initialStock };
  return requests.map((items) => {
    try {
      stock = applySaleStockRule(stock, items);
      return { ok: true, stock: { ...stock } };
    } catch (error) {
      return { ok: false, stock: { ...stock }, error: error instanceof Error ? error.message : 'Erro desconhecido' };
    }
  });
}

export function createRealtimeSignal<T>() {
  const listeners = new Set<(payload: T) => void>();
  return {
    subscribe(listener: (payload: T) => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    publish(payload: T) {
      listeners.forEach((listener) => listener(payload));
    },
    size() {
      return listeners.size;
    }
  };
}
