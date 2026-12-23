import { useEffect } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const TABLES = ['products', 'transactions', 'transaction_items', 'stock_movements', 'ledger_entries', 'settlements', 'profiles', 'member_payment_settings'];

export function useRealtimeRefresh(enabled: boolean, onChange: () => void) {
  useEffect(() => {
    if (!enabled || !isSupabaseConfigured) return;
    const channel = supabase.channel('sistema-pstory-realtime');
    TABLES.forEach((table) => {
      channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => onChange());
    });
    channel.subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [enabled, onChange]);
}
