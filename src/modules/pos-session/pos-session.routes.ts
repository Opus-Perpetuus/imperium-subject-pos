import {
  define_crud,
  define_module,
  define_routes,
  KirletHttpError,
  type KirletCtx,
} from "@opus-perpetuus/imperium-core-kit";
import { corte_mensaje, summarize_corte } from "./pos-session.corte.ts";
import { pos_session_pages } from "./pos-session.pages.ts";
import { pos_session_tables } from "./pos-session.tables.ts";

export const pos_session_module = define_module({
  resource: "pos-session",
  labels: {
    singular: "Sesiones POS",
    plural: "Sesiones POS",
    read: "Ver Sesiones POS",
    write: "Editar Sesiones POS",
  },
  routes: [
    ...define_routes({
      "GET /pos-session/:id/corte": async (ctx) => ({ data: await corte_de(ctx) }),
      // Botón «Ver corte» del detalle: los botones del lanzador mandan POST y
      // muestran `mensaje`. No escribe nada.
      "POST /pos-session/:id/corte": async (ctx) => {
        const corte = await corte_de(ctx);
        return { data: corte, mensaje: corte_mensaje(corte) };
      },
    }),
    ...define_crud({
    resource: "pos-session",
    table: "pos_session",
    soft_delete: true,
    soft_delete_field: "is_active",
    history: true,
    default_sort: "name:asc",
    id_prefix: "pos-sess",
    fields: {
      name: { type: "string", required: true, search: true },
      description: { type: "string", search: true },
      is_active: { type: "boolean" },
      state: { type: "string" },
      ref: { type: "string", search: true },
      search_field: { type: "string", search: true },
      created_by: { type: "string" },
      custom_data: { type: "json" },
      payload: { type: "json" },
      consecutivo: { type: "number" },
      diferencia_de_ultimo_cierre: { type: "number" },
      razon_de_diferencia_con_ultimo_cierre: { type: "string", search: true },
      opening_date: { type: "string", search: true },
      cashier: { type: "string", search: true },
      branch_office: { type: "string", search: true },
      status: { type: "string", search: true },
      closing_date: { type: "string", search: true },
      cash_register_opening_money: { type: "number" },
      on_use: { type: "boolean" },
      usage_history: { type: "json" },
      runtime_state: { type: "json" },
    },
    options_map: { value: "id", label: "name" },
  }),
  ],
  tables: pos_session_tables,
  pages: pos_session_pages,
  menu: [
    {
      id: "pos.pos-session",
      label: "Sesiones POS",
      order: 0,
      pageId: "pos.pos-session",
      path: "pos-session",
      permission: "subject.pos.pos-session.read",
      icon: "document",
    },
    {
      id: "pos.pos",
      label: "Estación POS",
      order: 0,
      pageId: "pos.pos",
      path: "pos",
      permission: "subject.pos.pos.read",
      icon: "document",
    },
    {
      id: "pos.pos-tickets",
      label: "Tickets",
      order: 0,
      pageId: "pos.pos-tickets",
      path: "pos-tickets",
      permission: "subject.pos.pos-tickets.read",
      icon: "document",
    },
    {
      id: "pos.pos-order",
      label: "Ordenes",
      order: 1,
      pageId: "pos.pos-order",
      path: "pos-order",
      permission: "subject.pos.pos-order.read",
      icon: "document",
    }
    ],
});

async function corte_de(ctx: KirletCtx) {
  const session = await ctx.data.findOne("pos_session", { id: ctx.params.id });
  if (!session) throw new KirletHttpError(404, "not_found", "Sesión POS");
  const tickets = await ctx.data.findMany("pos_tickets", {
    where: { pos_session: ctx.params.id },
    limit: 10_000,
  });
  return summarize_corte(session, tickets);
}
