import {
  build_feature_shell_page,
  type KirletPageDecl,
} from "@opus-perpetuus/imperium-core-kit";

const API = "api://m/subject-pos";

export const pos_tickets_pages: KirletPageDecl[] = [
  {
    id: "pos.pos-tickets",
    path: "pos-tickets",
    permission: "subject.pos.pos-tickets.read",
    leaf: {
      "kind": "crud",
      "appBase": "pos-tickets",
      "icon": "ticket-perforated",
      "listHeaders": {
        "es": {
          "name": "Nombre",
          "state": "Estado",
          "is_active": "Activa"
        }
      }
    },
    build: () =>
      build_feature_shell_page({
        id: "pos.pos-tickets",
        owner: "subject-pos",
        title: "Tickets",
        props: {
          basePath: "pos-tickets",
          idKey: "id",
          nameKey: "name",
          view: {
            title: "Tickets",
            subtitle: "Submenú de pos",
            pluralLabel: "tickets",
            singularLabel: "tickets",
            emptyTitle: "Sin registros",
            emptyDescription: "Migra desde Mongo o crea el primero",
          },
          data: {
            list: `${API}/pos-tickets`,
            record: `${API}/pos-tickets/:id`,
            create: { method: "POST", action: `${API}/pos-tickets` },
            update: { method: "PATCH", action: `${API}/pos-tickets/:id` },
            delete: { method: "DELETE", action: `${API}/pos-tickets/:id` },
          },
          table: {
            columns: [
              { key: "name", label: "Nombre", sortable: true, priority: 1 },
              { key: "is_active", label: "Activo", sortable: true, priority: 2 },
              { key: "ref", label: "Ref", sortable: true, priority: 3 },
              { key: "ticket_sequence", label: "ticket sequence", sortable: true, priority: 3 },
              { key: "ticket_type", label: "ticket type", sortable: true, priority: 3 },
              { key: "pos_session", label: "pos session", sortable: true, priority: 3 },
              { key: "subtotal", label: "subtotal", sortable: true, priority: 3 },
              { key: "discount_total", label: "descuento", sortable: true, priority: 3 },
              { key: "total_paid", label: "total paid", sortable: true, priority: 3 },
              { key: "change", label: "change", sortable: true, priority: 3 },
              { key: "payment_method", label: "Forma de pago", sortable: true, priority: 2 },
              { key: "payments", label: "Pagos", sortable: false, priority: 3 },
              { key: "cash_amount", label: "Efectivo", sortable: true, priority: 3 },
              { key: "card_amount", label: "Tarjeta", sortable: true, priority: 3 },
              { key: "transfer_amount", label: "Transferencia", sortable: true, priority: 3 },
              { key: "payment_reference", label: "Referencia de pago", sortable: true, priority: 3 },
              { key: "is_credit", label: "Crédito", sortable: true, priority: 2 },
              { key: "credit_amount", label: "Monto a crédito", sortable: true, priority: 2 },
            ],
            fillHeight: true,
            serverQuery: true,
          },
          form: {
            fields: [
              { name: "name", component: "input-text", label: "Nombre", required: true },
              // Opciones: status-option-control (pos-tickets.state; seed en status-seeds.ts).
              { name: "state", component: "input-status", label: "Estado" },
              { name: "description", component: "input-textarea", label: "Descripción" },
              { name: "ref", component: "input-text", label: "Referencia (_ref)" },
              { name: "ticket_sequence", component: "input-text", label: "ticket sequence" },
              { name: "ticket_type", component: "input-text", label: "ticket type" },
              { name: "pos_session", component: "input-datalist", label: "pos session", optionsSource: "api://m/subject-pos/pos-session?as=options&limite=1000" },
              { name: "subtotal", component: "input-money", label: "subtotal" },
              { name: "discount_total", component: "input-money", label: "descuento" },
              { name: "total_paid", component: "input-money", label: "total paid" },
              { name: "change", component: "input-money", label: "change" },
              {
                name: "payment_method",
                component: "input-menu",
                label: "Forma de pago",
                options: [
                  { value: "efectivo", label: "Efectivo" },
                  { value: "tarjeta", label: "Tarjeta" },
                  { value: "transferencia", label: "Transferencia" },
                  { value: "mixto", label: "Mixto" },
                ],
              },
              { name: "payments", component: "input-json", label: "Pagos" },
              { name: "cash_amount", component: "input-money", label: "Efectivo" },
              { name: "card_amount", component: "input-money", label: "Tarjeta" },
              { name: "transfer_amount", component: "input-money", label: "Transferencia" },
              { name: "payment_reference", component: "input-text", label: "Referencia de pago" },
              { name: "client_id", component: "input-text", label: "client id" },
              { name: "client_name", component: "input-text", label: "client name" },
              { name: "client_lastname", component: "input-text", label: "client lastname" },
              { name: "client_home", component: "input-text", label: "client home" },
              { name: "is_credit", component: "input-checkbox", label: "Venta a crédito" },
              { name: "credit_amount", component: "input-money", label: "Monto a crédito" },
              { name: "items", component: "input-text", label: "items" },
              { name: "item_id", component: "input-datalist", label: "item id", optionsSource: "api://m/subject-almacen/products?as=options&limite=1000" },
              { name: "quantity", component: "input-number", label: "quantity" },
              { name: "total", component: "input-money", label: "total" },
              { name: "unit_price", component: "input-money", label: "unit price" },
              { name: "price_origin", component: "input-text", label: "price origin" },
              { name: "withdrawal_amount", component: "input-money", label: "withdrawal amount" },
              { name: "withdrawal_reason", component: "input-textarea", label: "withdrawal reason" },
              { name: "withdrawal_signature", component: "input-signature", label: "withdrawal signature" },
            ],
          },
        },
      }),
  },
];
