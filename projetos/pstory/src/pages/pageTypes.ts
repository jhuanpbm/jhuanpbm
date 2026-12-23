import type { AppData, Member, Product, Profile, Transaction } from '../types';
import type { PageKey } from '../App';

export interface PageProps {
  data: AppData;
  online: boolean;
  refresh(): Promise<void>;
  setPage(page: PageKey): void;
}

export function productName(products: Product[], productId: string | null): string {
  return products.find((product) => product.id === productId)?.name ?? 'Produto removido';
}

export function memberName(members: Member[], memberId: string | null): string {
  return members.find((member) => member.id === memberId)?.member_name ?? 'Não informado';
}

export function profileName(profiles: Profile[], userId: string | null): string {
  return profiles.find((profile) => profile.id === userId)?.member_name ?? 'Usuário não vinculado';
}

export function completed(transactions: Transaction[]): Transaction[] {
  return transactions.filter((transaction) => transaction.status === 'completed');
}
