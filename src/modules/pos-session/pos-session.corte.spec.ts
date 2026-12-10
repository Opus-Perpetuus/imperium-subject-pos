import { afterEach, describe, expect, test } from "bun:test";
import { create_kirlet_test_context } from "@opus-perpetuus/imperium-core-kit";
import { SUBJECT } from "../../subject.ts";
import { set_almacen_call } from "../pos-tickets/pos-tickets.stock.ts";
import { pos_session_pages } from "./pos-session.pages.ts";
import { corte_mensaje, summarize_corte } from "./pos-session.corte.ts";

/**
 * Transferencia en caja de punta a punta (#465): se registra en el ticket con
 * su referencia, no entra al efectivo esperado y el corte la separa por forma
 * de pago y la lista para cuadrarla con el banco. Entradas y retiros de
 * efectivo mueven la caja esperada.
 */

afterEach(() => set_almacen_call(null));

const json = { "content-type": "application/json" };
type Server = ReturnType<typeof create_kirlet_test_context>;

async function post(server: Server, path: string, body: unknown) {
  const res = await server.fetch(new Request(`http://t${path}`, { method: "POST", headers: json, body: JSON.stringify(body) }));
  const out = (await res.json()) as Record<string, unknown>;
  if (res.status !== 200 && res.status !== 201) throw new Error(`${path} → ${res.status} ${JSON.stringify(out)}`);
  return out;
}

describe("corte de la sesión con transferencias", () => {
  test("registrar en el ticket → corte por forma de pago y efectivo esperado", async () => {
    set_almacen_call(async () => ({}) as never);
    const server = create_kirlet_test_context(SUBJECT);
    try {
      const session = (await post(server, "/pos-session", {
        name: "Caja 1 · 10-dic",
        status: "abierta",
        cash_register_opening_money: 500,
      })).data as { id: string };
      const ticket = (body: Record<string, unknown>) =>
        post(server, "/pos-tickets", { pos_session: session.id, ...body });

      // Registrar: venta pagada por transferencia (la caja manda `subtotal`).
      const transfer = (await ticket({
        name: "V-1",
        ticket_sequence: "V-1",
        ticket_type: "VENTA",
        subtotal: 400,
        payments: [{ method: "transferencia", amount: 400, reference: "SPEI-123" }],
      })).data as Record<string, unknown>;
      expect(transfer.payment_method).toBe("transferencia");
      expect(transfer.transfer_amount).toBe(400);
      expect(transfer.payment_reference).toBe("SPEI-123");
      expect(transfer.change).toBe(0);

      await ticket({ name: "V-2", ticket_sequence: "V-2", ticket_type: "VENTA", total: 100, payments: [{ method: "efectivo", amount: 150 }] });
      await ticket({
        name: "V-3",
        ticket_sequence: "V-3",
        ticket_type: "VENTA",
        total: 300,
        payments: [
          { method: "efectivo", amount: 100 },
          { method: "transferencia", amount: 150, reference: "SPEI-456" },
          { method: "tarjeta", amount: 50 },
        ],
      });
      await ticket({ name: "E-1", ticket_sequence: "E-1", ticket_type: "ENTRADA_EFECTIVO", cash_in_amount: 200, cash_in_reason: "Cambio" });
      await ticket({ name: "R-1", ticket_sequence: "R-1", ticket_type: "RETIRO_MANUAL_CAJA", withdrawal_amount: 120, withdrawal_reason: "Depósito al banco" });
      await ticket({ name: "C-1", ticket_sequence: "C-1", ticket_type: "COTIZACION", total: 999 });
      await ticket({ name: "X-1", ticket_sequence: "X-1", ticket_type: "VENTA", total: 70, state: "cancelado", payments: [{ method: "transferencia", amount: 70 }] });

      const corte = ((await (await server.fetch(new Request(`http://t/pos-session/${session.id}/corte`))).json()) as {
        data: ReturnType<typeof summarize_corte>;
      }).data;
      expect(corte.apertura).toBe(500);
      expect(corte.ventas).toEqual({ efectivo: 200, tarjeta: 50, transferencia: 550, otro: 0, total: 800 });
      expect(corte.entradas).toBe(200);
      expect(corte.retiros).toBe(120);
      // 500 fondo + 100 (V-2) + 100 (V-3 efectivo) + 200 entrada − 120 retiro. Las transferencias no.
      expect(corte.efectivo_esperado).toBe(780);
      expect(corte.transferencias.map((t) => [t.folio, t.amount, t.reference])).toEqual([
        ["V-1", 400, "SPEI-123"],
        ["V-3", 150, "SPEI-456"],
      ]);
      expect(corte.tickets).toBe(6);

      // El botón «Ver corte» (POST) responde el aviso con el efectivo esperado.
      const boton = await post(server, `/pos-session/${session.id}/corte`, {});
      expect(String(boton.mensaje)).toContain("efectivo esperado en caja $780.00");
      expect(String(boton.mensaje)).toContain("transferencia $550.00");
      expect(String(boton.mensaje)).toContain("2 transferencia(s) por cuadrar");

      const missing = await server.fetch(new Request("http://t/pos-session/no-existe/corte"));
      expect(missing.status).toBe(404);
    } finally {
      server.stop();
    }
  });
});

describe("reglas del corte", () => {
  test("sin pagos desglosados todo es efectivo; apartado suma el anticipo", () => {
    const corte = summarize_corte({ id: "s", cash_register_opening_money: 0 }, [
      { ticket_type: "VENTA", subtotal: 50 },
      { ticket_type: "APARTADO", total: 1000, total_paid: 200, payments: [{ method: "transferencia", amount: 200 }] },
      { ticket_type: "ENTRADA_EFECTIVO", payload: JSON.stringify({ cash_in_amount: 30 }) },
      { ticket_type: "VENTA", subtotal: 10, is_active: false },
    ]);
    expect(corte.ventas.efectivo).toBe(50);
    expect(corte.efectivo_esperado).toBe(80);
    expect(corte.transferencias).toHaveLength(1);
    expect(corte_mensaje(corte)).not.toContain("otras");
  });

  test("la sesión trae el botón «Ver corte»", () => {
    const page = pos_session_pages[0]!.build({} as never) as unknown as {
      page: { props: { headerActions: { detail: Array<{ id: string; anchor?: string; invoke: { action: string } }> } } };
    };
    const action = page.page.props.headerActions.detail.find((a) => a.id === "corte");
    expect(action?.anchor).toBe("pos-sesion-corte");
    expect(action?.invoke.action).toContain("/pos-session/:id/corte");
  });
});
