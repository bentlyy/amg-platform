const entries = [
  ["vitaria", "Vitaria", "Sistema de gestión clínica.", "VITARIA_URL", 3063, "Salud"],
  ["taller", "TallerPro", "Clientes, vehículos, órdenes de reparación y repuestos.", "TALLER_URL", 3043, "Operaciones"],
  ["agrobot", "AgroBot Alert", "Telemetría, sensores y alertas agrícolas.", "AGROBOT_URL", 3053, "IoT"],
  ["citas", "Citas", "Agenda y reservas de servicios.", "SAAS_CITAS_URL", 3100, "Suite"],
  ["espacios", "Espacios", "Reserva de salas, canchas y recursos.", "SAAS_ESPACIOS_URL", 3101, "Suite"],
  ["solicitudes", "Solicitudes", "Órdenes de trabajo y seguimiento.", "SAAS_SOLICITUDES_URL", 3102, "Suite"],
  ["inventario", "Inventario", "Existencias, movimientos y stock.", "SAAS_INVENTARIO_URL", 3103, "Suite"],
  ["cotizaciones", "Cotizaciones", "Presupuestos y documentos comerciales.", "SAAS_COTIZACIONES_URL", 3104, "Suite"],
  ["crm", "CRM", "Clientes y seguimiento comercial.", "SAAS_CRM_URL", 3105, "Suite"],
  ["activos", "Activos", "Registro y control de activos.", "SAAS_ACTIVOS_URL", 3106, "Suite"],
  ["checklists", "Checklists", "Inspecciones y listas de verificación.", "SAAS_CHECKLISTS_URL", 3107, "Suite"],
  ["pagos", "Pagos", "Registro y seguimiento de pagos.", "SAAS_PAGOS_URL", 3109, "Suite"],
] as const;

export function products() {
  return entries.map(([id, name, description, key, port, category]) => {
    let url = process.env[key] || (process.env.NODE_ENV === "production" ? "" : `http://localhost:${port}`);
    try {
      const parsed = new URL(url);
      if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password ||
          (process.env.NODE_ENV === "production" && parsed.protocol !== "https:")) url = "";
    } catch { url = ""; }
    return { id, name, description, category, url };
  });
}

// Los proyectos Taller y AgroBot con SPA pública tienen su entrada SSO en /api/auth/login.
// Vitaria y las nueve herramientas de AMG Suite ya protegen / desde el backend.
export function launchUrl(product: ReturnType<typeof products>[number]) {
  if (!product.url) return "";
  return product.id === "taller" || product.id === "agrobot"
    ? new URL("/api/auth/login", product.url).toString()
    : product.url;
}
