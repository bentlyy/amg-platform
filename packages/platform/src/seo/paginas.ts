export interface PaginaSeo {
  tipo: 'guia' | 'blog';
  ruta: string;
  titulo: string;
  descripcion: string;
  h1: string;
  intro: string;
  fecha?: string;
  secciones: Array<{ titulo: string; texto: string }>;
  faq: Array<{ pregunta: string; respuesta: string }>;
  productos: string[];
}

export const PAGINAS_SEO: PaginaSeo[] = [
  {
    tipo: 'guia',
    ruta: '/software-taller-mecanico-chile',
    titulo: 'Software para taller mecánico en Chile: guía para elegir | AMG',
    descripcion:
      'Qué registrar en un software para taller mecánico en Chile: órdenes, vehículos, piezas, facturación y cobro. Guía práctica antes de contratar.',
    h1: 'Cómo elegir un software para taller mecánico en Chile',
    intro:
      'Un taller no necesita “un sistema para hacer todo”. Necesita que la orden de trabajo, el vehículo, las piezas y el cobro estén relacionados. Esta guía recorre lo que conviene revisar antes de decidir, con foco en talleres chilenos que atienden todos los días y no tienen tiempo de cargar dos veces la misma información.',
    secciones: [
      {
        titulo: 'Empieza por la orden de trabajo',
        texto:
          'La orden es el corazón del taller: entra el vehículo, se diagnostica, se aprueba un trabajo, se ejecuta y se entrega. Si el estado de esa orden no es visible para recepción, mecánicos y caja, cada cambio se resuelve con una llamada. Un buen sistema permite ver en qué paso está cada trabajo sin preguntar por WhatsApp.',
      },
      {
        titulo: 'El historial por vehículo ahorra diagnósticos',
        texto:
          'Cuando un auto vuelve con el mismo síntoma, saber qué se le hizo la última vez cambia la conversación. La ficha por patente con reparaciones, piezas y fecha convierte la experiencia del taller en información que cualquier mecánico puede consultar. Es el detalle que más se usa después del primer mes.',
      },
      {
        titulo: 'Piezas y stock: que la orden cuente lo que se usó',
        texto:
          'Registrar las piezas dentro de la orden evita dos errores frecuentes: olvidar cobrarlas y no reponerlas a tiempo. Si además el inventario avisa cuando el stock baja del mínimo, el taller deja de descubrir la falta justo cuando el vehículo ya está en la rampa.',
      },
      {
        titulo: 'Facturación y cobro sin perder el hilo',
        texto:
          'La orden debería cerrarse con su factura y su pago registrado. Si la factura se hace en un programa y el cobro se anota en otro, al final del mes hay que reconciliar a mano. Mantener ambos extremos unidos reduce el trabajo administrativo y deja claro qué trabajo ya está pagado.',
      },
      {
        titulo: 'Qué preguntar antes de contratar',
        texto:
          'Pregunta si soporta varias sucursales, si los datos quedan aislados por organización, si puedes probar con datos de ejemplo y si el acceso es único para todo el equipo. También conviene confirmar que no haya que instalar nada en cada computador y que el soporte sea en español. Un sistema que no responde esas preguntas termina generando más trabajo del que ahorra.',
      },
    ],
    faq: [
      {
        pregunta: '¿Qué debería incluir un software para taller mecánico?',
        respuesta:
          'Como mínimo: clientes, vehículos, órdenes con estados, piezas usadas, facturación y registro de pagos. Si tienes más de una sucursal, también ubicaciones y una vista que las unifique.',
      },
      {
        pregunta: '¿Puedo probar el sistema antes de pagar?',
        respuesta:
          'Sí. En AMG las demos funcionan con datos independientes y puedes pedir una demostración por WhatsApp antes de contratar; no se solicita tarjeta de crédito para crear cuenta.',
      },
      {
        pregunta: '¿Sirve para un taller con una sola sucursal?',
        respuesta:
          'Sí. El modelo multi-sucursal no obliga a tener varias: un taller pequeño usa la misma herramienta y puede agregar ubicaciones cuando crezca.',
      },
      {
        pregunta: '¿Los datos de mi taller se mezclan con los de otros clientes?',
        respuesta:
          'No. Cada organización tiene su propia base de datos y su propio subdominio con SSL, además de un acceso único con la cuenta AMG.',
      },
    ],
    productos: ['taller', 'solicitudes', 'inventario'],
  },
  {
    tipo: 'guia',
    ruta: '/sistema-reservas-canchas',
    titulo: 'Sistema de reservas de canchas: cómo evitar dobles turnos | AMG',
    descripcion:
      'Guía para implementar un sistema de reservas de canchas por franjas horarias: disponibilidad, solapamientos, cobros y comunicación con los jugadores.',
    h1: 'Sistema de reservas de canchas: cómo ordenar tus horarios',
    intro:
      'La agenda de un club de pádel o tenis parece simple hasta que dos personas reservan la misma cancha. Esta guía explica cómo pasar de un calendario compartido a un sistema donde cada cancha tiene su disponibilidad real, cada reserva tiene un valor y nadie necesita llamar para confirmar si la hora está libre.',
    secciones: [
      {
        titulo: 'Diseña las franjas antes de vender',
        texto:
          'Define duración de cada bloque, horarios de apertura y cierre, y los periodos que no se venden. Eso permite que la disponibilidad que ve el cliente sea la misma que ve la recepción, sin excepciones escritas en un papel.',
      },
      {
        titulo: 'Bloquea los solapamientos',
        texto:
          'La validación de solapamiento es la función que más evita problemas: si una cancha ya está comprometida, el sistema rechaza la nueva reserva. No depende de que el recepcionista recuerde lo que anotó otro turno.',
      },
      {
        titulo: 'Cada bloque tiene un cobro',
        texto:
          'Asociar un valor a cada bloque permite revisar al final del día qué se vendió y qué queda por cobrar. Si manejas tarifa normal y hora punta, la diferencia queda en la reserva y no en la memoria de quien atendió.',
      },
      {
        titulo: 'Comunica sin mensajes uno por uno',
        texto:
          'Los recordatorios automáticos reducen las ausencias y liberan horas que antes se perdían. Si además el club usa una ficha de cliente, cada reserva queda ligada a quien jugó y a su historial.',
      },
      {
        titulo: 'Mide lo que importa',
        texto:
          'Con varios meses de reservas es fácil ver qué horarios se llenan y cuáles quedan vacíos. Esa información sirve para ajustar tarifas o abrir nuevos bloques sin adivinar.',
      },
    ],
    faq: [
      {
        pregunta: '¿Cómo evito dobles reservas?',
        respuesta:
          'Configurando cada cancha como un espacio independiente y validando la franja al guardar. Reserva de Espacios de AMG bloquea los solapamientos automáticamente.',
      },
      {
        pregunta: '¿Puedo cobrar distinto según el horario?',
        respuesta:
          'Sí. Cada bloque se registra con su valor, lo que permite manejar tarifas de hora normal y hora punta.',
      },
      {
        pregunta: '¿Necesito una app para los jugadores?',
        respuesta:
          'No. El sistema se usa desde el navegador y los recordatorios se envían por correo y WhatsApp según la configuración del club.',
      },
      {
        pregunta: '¿Sirve para salas de reuniones o coworking?',
        respuesta:
          'Sí. El modelo de espacios por franja sirve igual para canchas, salas, cabinas y salones de eventos.',
      },
    ],
    productos: ['espacios', 'pagos', 'citas'],
  },
  {
    tipo: 'guia',
    ruta: '/software-para-clinicas',
    titulo: 'Software para clínicas en Chile: agenda, fichas y facturación | AMG',
    descripcion:
      'Cómo ordenar la agenda médica, la ficha clínica, las recetas y la facturación en una clínica o consultorio chileno con Vitaria.',
    h1: 'Software para clínicas: qué necesita una operación que atiende todos los días',
    intro:
      'En una clínica, la agenda y la ficha clínica no pueden vivir separadas. Si el profesional abre la cita y no ve la historia del paciente, la atención empieza desde cero. Esta guía describe los pasos para ordenar esa operación sin agregar sistemas que nadie usa.',
    secciones: [
      {
        titulo: 'Agenda por profesional y por servicio',
        texto:
          'Cada consulta tiene duración distinta. Una agenda que solo muestra horas no sirve para coordinar a varios profesionales. Configura profesionales, servicios y bloqueos, y revisa que la disponibilidad de cada uno se vea en una sola vista.',
      },
      {
        titulo: 'Una ficha que se abre desde la cita',
        texto:
          'La ficha del paciente debe contener evolución, recetas y resultados, y debe abrirse desde el turno correspondiente. Si hay que buscar el nombre en otro programa, el registro se pierde y la información se dispersa.',
      },
      {
        titulo: 'Recetas y laboratorio ligados a la atención',
        texto:
          'Una receta escrita a mano o un resultado que llega por correo se extravía. Al quedar asociados a la ficha, se encuentran cuando el paciente vuelve o cuando otro profesional necesita el contexto.',
      },
      {
        titulo: 'Facturación al cierre de la atención',
        texto:
          'Cerrar la consulta con su factura y su registro clínico evita la reconciliación de fin de mes. Si el cobro se sigue por separado, conviene que el identificador de la atención esté presente en ambos lados.',
      },
      {
        titulo: 'Seguridad y acceso único',
        texto:
          'En salud, preguntar quién vio qué no es opcional. Un acceso único con roles, base aislada por organización y registro de la actividad ayuda a cumplir con las expectativas de confidencialidad del paciente.',
      },
    ],
    faq: [
      {
        pregunta: '¿Vitaria sirve para consultorios pequeños?',
        respuesta:
          'Sí. Puedes empezar con un profesional y agregar otros cuando la clínica crezca, sin cambiar de herramienta.',
      },
      {
        pregunta: '¿Incluye agenda y ficha en el mismo flujo?',
        respuesta:
          'Sí. Desde la cita se abre la ficha del paciente, se registra la evolución y se dejan recetas y resultados de laboratorio.',
      },
      {
        pregunta: '¿Los datos están separados de otras clínicas?',
        respuesta:
          'Sí. Vitaria corre en su propio stack y base de datos por organización, y usa el acceso único de AMG.',
      },
      {
        pregunta: '¿Puedo ver una demo antes de decidir?',
        respuesta:
          'Sí. Solicita una demostración por WhatsApp: se recorren agenda, ficha, recetas y facturación con datos de ejemplo.',
      },
    ],
    productos: ['vitaria', 'citas', 'pagos'],
  },
  {
    tipo: 'guia',
    ruta: '/agenda-peluqueria-chile',
    titulo: 'Agenda de citas para peluquería en Chile: cómo ordenar los turnos | AMG',
    descripcion:
      'Guía para ordenar una agenda de peluquería o barbería: duración real por servicio, turnos por profesional, bloqueos y recordatorios.',
    h1: 'Agenda de citas para peluquería: cómo dejar de perder turnos',
    intro:
      'En una peluquería, la agenda es el negocio. Un corte de 30 minutos y un color de dos horas no pueden ocupar el mismo espacio, y un turno olvidado es una hora que no se recupera. Esta guía explica cómo configurar una agenda que respete la duración real de cada servicio y avise al cliente antes de la cita.',
    secciones: [
      {
        titulo: 'Duración real por servicio',
        texto:
          'El primer paso es definir cuánto dura cada servicio. Sin ese dato, cualquier calendario termina lleno de huecos o de atrasos. Una vez configurado, el sistema solo ofrece horarios donde el servicio cabe de verdad.',
      },
      {
        titulo: 'Un calendario por profesional',
        texto:
          'Con varias sillas, cada profesional necesita ver su día y la recepción necesita ver el equipo completo. Los bloqueos sirven para comida, reuniones o licencia y evitan que se venda un horario que nadie atenderá.',
      },
      {
        titulo: 'Recordatorios que llegan solos',
        texto:
          'Enviar mensajes uno por uno consume tiempo y se olvida justo en los días ocupados. Los recordatorios por correo y WhatsApp reducen las ausencias sin depender de la memoria del equipo.',
      },
      {
        titulo: 'El historial también vende',
        texto:
          'Cuando el cliente vuelve, saber qué servicio pidió la última vez permite ofrecerle lo que necesita. Si usas Gestión de Clientes, cada cita queda en su ficha junto a notas y pendientes.',
      },
      {
        titulo: 'Cómo empezar sin complicarse',
        texto:
          'Carga profesionales y servicios, define los bloqueos y empieza a anotar turnos. No hace falta migrar años de historia: con unas semanas de agenda ordenada ya se ve el cambio en los horarios vacíos y las ausencias.',
      },
    ],
    faq: [
      {
        pregunta: '¿Puedo tener varias sillas o profesionales?',
        respuesta:
          'Sí. Cada profesional tiene su agenda y todas se pueden ver juntas desde la recepción.',
      },
      {
        pregunta: '¿Qué pasa si un servicio se demora más?',
        respuesta:
          'Puedes ajustar su duración en la configuración y los horarios ofrecidos se recalculan con el nuevo tiempo.',
      },
      {
        pregunta: '¿Los clientes reciben recordatorios?',
        respuesta:
          'Sí. Reserva de Citas envía avisos por correo y WhatsApp antes del turno.',
      },
      {
        pregunta: '¿Puedo probarlo con datos de ejemplo?',
        respuesta:
          'Sí. Las demos de AMG usan datos independientes y se pueden pedir por WhatsApp sin compromiso.',
      },
    ],
    productos: ['citas', 'espacios', 'crm'],
  },
  {
    tipo: 'blog',
    ruta: '/blog/como-ordenar-citas-peluqueria',
    titulo: 'Cómo ordenar las citas de una peluquería sin perder horas | Blog AMG',
    descripcion:
      'Pasos prácticos para configurar la agenda de una peluquería: servicios con duración real, profesionales, bloqueos y recordatorios.',
    h1: 'Cómo ordenar las citas de una peluquería sin perder horas',
    intro:
      'Una agenda desordenada no se nota hasta que faltan horas en el día. Este artículo resume los cambios que más impacto tienen en una peluquería o barbería que atiende con turnos.',
    fecha: '2026-11-10',
    secciones: [
      {
        titulo: '1. Mide cada servicio',
        texto:
          'Antes de tocar la agenda, anota cuánto demora cada servicio incluyendo el tiempo de preparación. Sin ese número, cualquier herramienta va a proponer horarios que no se cumplen.',
      },
      {
        titulo: '2. Separa la agenda por profesional',
        texto:
          'Cada silla tiene su propio ritmo. Tener una vista por profesional permite detectar quién tiene huecos y quién sale atrasado, sin mirar el día completo.',
      },
      {
        titulo: '3. Usa bloqueos para lo que no es atención',
        texto:
          'Comida, capacitación y reuniones también ocupan tiempo. Marcarlos como bloqueos evita que se venda un turno que después hay que mover.',
      },
      {
        titulo: '4. Deja que el sistema recuerde',
        texto:
          'Los recordatorios automáticos por correo y WhatsApp hacen el trabajo que antes hacia un mensaje manual enviado a último momento.',
      },
    ],
    faq: [
      {
        pregunta: '¿Con cuántos profesionales funciona?',
        respuesta: 'Con uno o con muchos: la configuración es la misma, solo cambia la cantidad de agendas.',
      },
      {
        pregunta: '¿Se puede reprogramar una cita?',
        respuesta: 'Sí, y el recordatorio sigue al nuevo horario.',
      },
    ],
    productos: ['citas', 'crm'],
  },
  {
    tipo: 'blog',
    ruta: '/blog/checklist-apertura-local',
    titulo: 'Checklist de apertura y cierre para locales con turnos | Blog AMG',
    descripcion:
      'Cómo armar una checklist de apertura y cierre que deje responsable, evidencia y bitácora en cada turno del local.',
    h1: 'Checklist de apertura y cierre: lo que un local debería revisar cada turno',
    intro:
      'La lista de papel funciona hasta que alguien pregunta quién marcó cada ítem. Una checklist digital convierte ese hábito en un registro con responsable y fecha, útil para el turno siguiente y para revisar incidencias.',
    fecha: '2026-11-18',
    secciones: [
      {
        titulo: 'Separa apertura de cierre',
        texto:
          'No es la misma lista. Apertura revisa que el local esté listo para atender; cierre revisa que quede seguro para el otro turno. Dos listas cortas se cumplen mejor que una larga.',
      },
      {
        titulo: 'Responsable por tarea',
        texto:
          'Si un ítem no tiene nombre, se asume que lo hizo otro. Asignar responsable por tarea permite saber con quién quedó cada pendiente.',
      },
      {
        titulo: 'Evidencia cuando aplica',
        texto:
          'No todas las tareas necesitan foto, pero las críticas sí. Adjuntar evidencia a la lista evita discusiones al cambiar de turno.',
      },
      {
        titulo: 'Bitácora para revisar',
        texto:
          'Las listas completadas quedan por fecha. Si hay una incidencia, se puede revisar qué se marcó y qué quedó sin hacer sin reconstruir la conversación.',
      },
    ],
    faq: [
      {
        pregunta: '¿Sirve para más de un local?',
        respuesta: 'Sí, cada organización puede tener sus propias listas y su bitácora.',
      },
      {
        pregunta: '¿Se puede usar en el celular?',
        respuesta: 'Sí, es una herramienta web que se abre desde el navegador.',
      },
    ],
    productos: ['checklists', 'activos'],
  },
  {
    tipo: 'blog',
    ruta: '/blog/presupuestos-que-se-aceptan',
    titulo: 'Presupuestos que el cliente acepta sin idas y vueltas | Blog AMG',
    descripcion:
      'Cómo armar cotizaciones claras con líneas, impuestos y versiones, y dejar constancia de lo que el cliente aceptó.',
    h1: 'Presupuestos que el cliente acepta sin idas y vueltas',
    intro:
      'El problema de muchos presupuestos no es el precio: es la confusión sobre qué versión está vigente. Este artículo explica cómo ordenar las cotizaciones para que el cliente sepa qué está aprobando.',
    fecha: '2026-11-25',
    secciones: [
      {
        titulo: 'Líneas claras antes que un total',
        texto:
          'Un número final sin detalle invita a preguntar. Desglosar servicios, cantidades y precios permite que el cliente entienda qué está comprando y reduzca las negociaciones largas.',
      },
      {
        titulo: 'Impuestos y total calculados',
        texto:
          'Calcular impuestos a mano es una fuente de errores. El total debe salir de las líneas, no de una suma escrita al final del documento.',
      },
      {
        titulo: 'Versiones, no sobrescrituras',
        texto:
          'Si cambia el alcance, conviene generar una nueva versión y conservar la anterior. Así se puede responder qué se ofreció originalmente y qué se ajustó después.',
      },
      {
        titulo: 'Cerrar el ciclo con el cobro',
        texto:
          'Una cotización aceptada debería pasar al seguimiento de pagos sin volver a escribir el monto. Ese es el punto donde el presupuesto deja de ser un documento y se convierte en una venta.',
      },
    ],
    faq: [
      {
        pregunta: '¿Puedo enviar la cotización al cliente?',
        respuesta: 'Sí, y conservar cada versión para saber cuál fue aceptada.',
      },
      {
        pregunta: '¿Se puede pasar a un cobro?',
        respuesta: 'Sí, el valor aceptado se sigue con Control de Pagos.',
      },
    ],
    productos: ['cotizaciones', 'pagos'],
  },
];
