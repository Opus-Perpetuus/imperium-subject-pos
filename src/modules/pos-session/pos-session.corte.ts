/**
 * Corte de una sesión de caja con los tickets de esta app.
 *
 * Mismas reglas que el corte del núcleo (modular/core pos-session-flow):
 * a la caja solo entra el efectivo; tarjeta y transferencia se cuentan aparte
 * por forma de pago; las entradas de efectivo suman, los retiros restan, una
 * cotización no mueve dinero. Las transferencias salen en lista con su
 * referencia para cuadrarlas contra el estado de cuenta.
 */

type Row = Record<string, unknown>;

export const TICKET_VENTA = "VENTA";
export const TICKET_DEVOLUCION = "DEVOLUCION";
export const TICKET_RETIRO = "RETIRO_MANUAL_CAJA";
export const TICKET_ENTRADA = "ENTRADA_EFECTIVO";
export const TICKET_COTIZACION = "COTIZACION";
const PAID_TYPES = new Set([TICKET_VENTA, "ABONO_CREDITO", "APARTADO", "ABONO_APARTADO"]);
const CANCELED = new Set(["cancelado", "canceled", "cancelled"]);

export type CorteTransferencia = { ticket_id: string; folio: string; amount: number; reference: string | null };

export type CorteSesion = {
  session_id: string;
  session_name: string;
  apertura: number;
  ventas: { efectivo: number; tarjeta: number; transferencia: number; otro: number; total: number };
  entradas: number;
  retiros: number;
  efectivo_esperado: number;
  transferencias: CorteTransferencia[];
  tickets: number;
};

function money(n: unknown): number {
  const v = Number(n ?? 0);
  return Number.isFinite(v) ? Math.round((v + Number.EPSILON) * 100) / 100 : 0;
}

function text(v: unknown): string {
  return v == null ? "" : String(v).trim();
}

type Line = { method: string; amount: number; reference: string };

function read_lines(raw: unknown): Line[] {
  let value = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(value)) return [];
  return value
    .filter((p): p is Row => !!p && typeof p === "object" && !Array.isArray(p))
    .map((p) => ({ method: text(p.method).toLowerCase(), amount: money(p.amount), reference: text(p.reference) }))
    .filter((p) => p.method && p.amount > 0);
}

/** Lo cobrado: `subtotal` como el núcleo; los tickets del formulario traen `total`. */
function charged_of(ticket: Row): number {
  return money(ticket.subtotal ?? ticket.total);
}

/** Campo del ticket o, si se guardó como extra, del `payload`. */
function field(ticket: Row, key: string): unknown {
  if (ticket[key] != null && ticket[key] !== "") return ticket[key];
  let payload = ticket.payload;
  if (typeof payload === "string") {
    try {
      payload = JSON.parse(payload);
    } catch {
      return undefined;
    }
  }
  return payload && typeof payload === "object" ? (payload as Row)[key] : undefined;
}

function counts(ticket: Row): boolean {
  if (ticket.is_active === false || ticket.is_active === 0) return false;
  return !CANCELED.has(text(ticket.state).toLowerCase());
}

export function summarize_corte(session: Row, tickets: Row[]): CorteSesion {
  const apertura = money(session.cash_register_opening_money);
  const ventas = { efectivo: 0, tarjeta: 0, transferencia: 0, otro: 0, total: 0 };
  const transferencias: CorteTransferencia[] = [];
  let entradas = 0;
  let retiros = 0;
  let movimientos = 0;
  let contados = 0;

  for (const ticket of tickets) {
    if (!counts(ticket)) continue;
    contados += 1;
    const type = text(ticket.ticket_type).toUpperCase() || TICKET_VENTA;
    const lines = read_lines(ticket.payments);
    const non_cash = money(lines.filter((l) => l.method !== "efectivo").reduce((s, l) => s + l.amount, 0));

    if (type === TICKET_RETIRO) {
      const amount = money(field(ticket, "withdrawal_amount")) || charged_of(ticket);
      retiros = money(retiros + amount);
      movimientos = money(movimientos - amount);
      continue;
    }
    if (type === TICKET_ENTRADA) {
      const amount = money(field(ticket, "cash_in_amount"));
      entradas = money(entradas + amount);
      movimientos = money(movimientos + amount);
      continue;
    }
    if (type === TICKET_COTIZACION) continue;

    // Del apartado entra el anticipo, no el total.
    const charged = type === "APARTADO" ? money(ticket.total_paid) : charged_of(ticket);
    if (PAID_TYPES.has(type)) {
      movimientos = money(movimientos + charged - non_cash);
      for (const line of lines) {
        if (line.method !== "transferencia") continue;
        transferencias.push({
          ticket_id: text(ticket.id),
          folio: text(ticket.ticket_sequence) || text(ticket.name),
          amount: line.amount,
          reference: line.reference || text(ticket.payment_reference) || null,
        });
      }
    } else if (type === TICKET_DEVOLUCION && non_cash > 0) {
      movimientos = money(movimientos + charged + non_cash);
    } else {
      movimientos = money(movimientos + charged);
    }

    if (type === TICKET_VENTA) {
      let rest = charged;
      for (const line of lines) {
        if (line.method === "efectivo") continue;
        const key = line.method === "tarjeta" || line.method === "transferencia" ? line.method : "otro";
        ventas[key] = money(ventas[key] + line.amount);
        rest = money(rest - line.amount);
      }
      ventas.efectivo = money(ventas.efectivo + rest);
      ventas.total = money(ventas.total + charged);
    }
  }

  return {
    session_id: text(session.id),
    session_name: text(session.name),
    apertura,
    ventas,
    entradas,
    retiros,
    efectivo_esperado: money(apertura + movimientos),
    transferencias,
    tickets: contados,
  };
}

function pesos(n: number): string {
  return `$${n.toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Resumen corto para el aviso del botón «Ver corte». */
export function corte_mensaje(c: CorteSesion): string {
  const ventas = [
    `efectivo ${pesos(c.ventas.efectivo)}`,
    `tarjeta ${pesos(c.ventas.tarjeta)}`,
    `transferencia ${pesos(c.ventas.transferencia)}`,
    ...(c.ventas.otro ? [`otras ${pesos(c.ventas.otro)}`] : []),
  ].join(", ");
  const por_cuadrar = c.transferencias.length
    ? ` ${c.transferencias.length} transferencia(s) por cuadrar con el banco.`
    : "";
  return (
    `Corte ${c.session_name || c.session_id}: fondo ${pesos(c.apertura)}, ventas ${pesos(c.ventas.total)} (${ventas}); ` +
    `entradas ${pesos(c.entradas)}, retiros ${pesos(c.retiros)}; efectivo esperado en caja ${pesos(c.efectivo_esperado)}.` +
    por_cuadrar
  );
}
