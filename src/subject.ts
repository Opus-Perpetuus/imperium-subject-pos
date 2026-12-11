import { define_subject } from "@opus-perpetuus/imperium-core-kit";
import pkg from "../package.json" with { type: "json" };
import { pos_session_module } from "./modules/pos-session/pos-session.routes.ts";
import { pos_module } from "./modules/pos/pos.routes.ts";
import { pos_order_module } from "./modules/pos-order/pos-order.routes.ts";
import { pos_tickets_module } from "./modules/pos-tickets/pos-tickets.routes.ts";
import { pos_credit_module } from "./modules/pos-credit/pos-credit.routes.ts";
import { pos_promotion_module } from "./modules/pos-promotion/pos-promotion.routes.ts";
import { seed_demo } from "./seed.ts";

export const SUBJECT = define_subject({
  id: "SUBJECT-pos",
  name: "POS",
  version: pkg.version,
  image: `ghcr.io/opus-perpetuus/subject-pos:${pkg.version}`,
  compat: { nox: ">=13.83.0", kit: "^13.0.0" },
  requires: { core: "13.83.0", front: "13.83.0" },
  // 2: columnas pago/crédito/descuento en pos_tickets. El kit las agrega con ADD COLUMN IF NOT EXISTS.
  schema_version: 2,
  // Lo que el POS lee de otras apps: productos y existencias (almacén),
  // cajeros (rh) y sucursales del formulario de sesión (configuración).
  // Los cobros con tarjeta/devoluciones de la tienda en línea viven en
  // subject-tienda; el POS no depende de ella ni de subject-pagos.
  dependsOn: ["subject-almacen", "subject-rh", "subject-configuracion"],
  menu_root: {
    id: "pos.root",
    label: "POS",
    order: 0,
  },
  modules: [
    pos_session_module,
    pos_module,
    pos_order_module,
    pos_tickets_module,
    pos_credit_module,
    pos_promotion_module,
  ],
  seed: seed_demo,
});

export const KIRLET = SUBJECT;
