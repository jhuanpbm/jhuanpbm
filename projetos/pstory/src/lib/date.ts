const TIME_ZONE = 'America/Sao_Paulo';

export function formatDateBR(value: string | Date): string {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: TIME_ZONE }).format(new Date(value));
}

export function formatDateTimeBR(value: string | Date): string {
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: TIME_ZONE
  }).format(new Date(value));
}

export function getSaoPauloDateString(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('pt-BR', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date);
  const day = parts.find((part) => part.type === 'day')?.value ?? '01';
  const month = parts.find((part) => part.type === 'month')?.value ?? '01';
  const year = parts.find((part) => part.type === 'year')?.value ?? '1970';
  return year + '-' + month + '-' + day;
}

export function getSaoPauloDateTimeInput(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('pt-BR', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(date);
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? '00';
  return pick('year') + '-' + pick('month') + '-' + pick('day') + 'T' + pick('hour') + ':' + pick('minute');
}

export function dateInputToIsoStart(date: string): string {
  return date + 'T00:00:00-03:00';
}

export function dateInputToIsoEnd(date: string): string {
  return date + 'T23:59:59.999-03:00';
}

export function localDateTimeToIso(value: string): string {
  return value ? value + ':00-03:00' : new Date().toISOString();
}

export function getWeekRange(dateString: string): { start: string; end: string } {
  const date = new Date(dateString + 'T12:00:00-03:00');
  const day = date.getUTCDay();
  const offsetToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(date);
  monday.setUTCDate(date.getUTCDate() + offsetToMonday);
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);
  return {
    start: getSaoPauloDateString(monday),
    end: getSaoPauloDateString(sunday)
  };
}

export function getMonthRange(dateString: string): { start: string; end: string } {
  const parts = dateString.split('-').map(Number);
  const year = parts[0];
  const month = parts[1];
  const start = String(year) + '-' + String(month).padStart(2, '0') + '-01';
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { start, end: String(year) + '-' + String(month).padStart(2, '0') + '-' + String(lastDay).padStart(2, '0') };
}

export function isWithinPeriod(value: string, start: string, end: string): boolean {
  const timestamp = new Date(value).getTime();
  return timestamp >= new Date(dateInputToIsoStart(start)).getTime() && timestamp <= new Date(dateInputToIsoEnd(end)).getTime();
}
