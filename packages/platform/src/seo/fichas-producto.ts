export interface FichaProducto {
  titulo: string;
  descripcion: string;
  resumen: string;
  publico: string;
  problemas: Array<{ titulo: string; texto: string }>;
  funcionamiento: Array<{ titulo: string; texto: string }>;
  caso: string;
  faq: Array<{ pregunta: string; respuesta: string }>;
  relacionados: string[];
}

export const FICHAS_PRODUCTO: Record<string, FichaProducto> = {
  espacios: {
    titulo: 'Sistema de reservas de canchas y salas por hora | AMG',
    descripcion:
      'Reserva espacios por franjas horarias con disponibilidad real, bloqueo de solapamientos y cobro por bloque. Para canchas, salones, cabinas y coworkings en Chile.',
    resumen:
      'Reserva de Espacios es la herramienta de AMG para vender horas de un recinto sin pelear con el calendario. Cada cancha, sala o cabina tiene su propia disponibilidad, los solapamientos se bloquean y cada bloque queda asociado a su cobro. Funciona en su propio subdominio con SSL y base de datos aislada.',
    publico:
      'Clubes de pádel y tenis, peluquerías con varias sillas, salas de reuniones, coworkings, estudios de fotografía y centros de eventos que arriendan por hora o por bloque.',
    problemas: [
      {
        titulo: 'Dobles reservas y horas perdidas',
        texto:
          'Cuando la agenda vive en un grupo de WhatsApp o en una planilla compartida, dos personas pueden comprometer el mismo espacio. El sistema valida la franja antes de confirmar y no deja que un bloque se pise con otro.',
      },
      {
        titulo: 'Disponibilidad que no coincide con la real',
        texto:
          'Un cliente llama para las 18:00 y nadie recuerda que hay un evento privado. Al tener la disponibilidad por espacio y por franja, lo que se ve es lo que realmente está libre, incluyendo bloqueos por mantención o cierre.',
      },
      {
        titulo: 'Cobros que se escapan entre el calendario y la caja',
        texto:
          'Cada reserva queda ligada a un bloque y a un valor, para que al cierre del día se pueda revisar qué se vendió y qué queda por cobrar, sin reconstruir la jornada desde cero.',
      },
    ],
    funcionamiento: [
      {
        titulo: 'Configuras tus espacios',
        texto:
          'Creas cada cancha, sala o cabina con su horario y tarifa por bloque. No hace falta instalar nada: abres el subdominio de Reserva de Espacios con tu cuenta AMG y empiezas a cargar la disponibilidad.',
      },
      {
        titulo: 'Confirmas una reserva',
        texto:
          'Eliges el espacio, la fecha y la franja. Si otro trabajo ya ocupa ese horario, el sistema lo bloquea. La reserva guarda quién reservó, qué se reservó y por cuánto.',
      },
      {
        titulo: 'Revisas la agenda y el cobro',
        texto:
          'La vista de agenda muestra todos los espacios en paralelo y permite mover o cancelar una reserva. El detalle de cada bloque sirve para generar el cobro correspondiente y dejar constancia del acuerdo.',
      },
    ],
    caso:
      'Un club de pádel con tres canchas en Santiago puede publicar sus horarios, vender bloques de una hora y evitar que dos recepcionistas comprometan la misma cancha. Si además usa Gestión de Clientes, cada reserva queda en la ficha del jugador.',
    faq: [
      {
        pregunta: '¿Puedo manejar varias canchas o salas a la vez?',
        respuesta:
          'Sí. Cada espacio tiene su propia agenda y se visualizan en paralelo, para ver en un vistazo qué está libre en cada uno.',
      },
      {
        pregunta: '¿El sistema impide reservar el mismo horario dos veces?',
        respuesta:
          'Sí. Al guardar una reserva se valida la franja del espacio elegido y los solapamientos se rechazan.',
      },
      {
        pregunta: '¿Puedo cobrar valores distintos según el horario?',
        respuesta:
          'Sí. Cada bloque se registra con su valor, por lo que puedes manejar tarifas de horario normal y hora punta sin crear otro producto.',
      },
      {
        pregunta: '¿Necesito instalar software en el recinto?',
        respuesta:
          'No. Es una aplicación web en su propio subdominio con SSL; solo necesitas un navegador y tu cuenta AMG.',
      },
    ],
    relacionados: ['citas', 'crm'],
  },
  citas: {
    titulo: 'Software de agenda de citas para peluquerías y consultorios en Chile | AMG',
    descripcion:
      'Agenda de citas por profesional y servicio con duración real, bloqueos y recordatorios automáticos por correo y WhatsApp. Hecha para negocios que atienden con turnos.',
    resumen:
      'Reserva de Citas reemplaza la agenda de papel o la libreta compartida por un calendario donde cada profesional tiene su disponibilidad real. Cada servicio dura lo que dura, los bloqueos se respetan y los recordatorios llegan por correo y WhatsApp antes de la hora.',
    publico:
      'Peluquerías, barberías, salones de belleza, consultorios, nutricionistas, psicólogos, masajistas y cualquier negocio donde un profesional atiende a una persona por turno.',
    problemas: [
      {
        titulo: 'Turnos que se pasan o se olvidan',
        texto:
          'El cliente confirma por WhatsApp y no aparece, o llega cuando el profesional está en otra atención. Los recordatorios automáticos reducen el olvido y la agenda evita que un turno se pise con otro.',
      },
      {
        titulo: 'Duraciones que no calzan con la realidad',
        texto:
          'Un corte de 30 minutos y un color de dos horas no pueden ocupar el mismo espacio. Acá cada servicio define su duración y el calendario la respeta al calcular la disponibilidad.',
      },
      {
        titulo: 'No saber quién atendió a quién',
        texto:
          'Al quedar cada cita asociada a un profesional y a un servicio, se puede responder después cuándo atendió a un cliente y cuántas horas vendió cada persona del equipo.',
      },
    ],
    funcionamiento: [
      {
        titulo: 'Defines profesionales y servicios',
        texto:
          'Cargas a quienes atienden, los servicios que ofrecen y la duración de cada uno. También puedes marcar horarios de comida, reuniones o ausencias como bloqueos.',
      },
      {
        titulo: 'Agendas una cita',
        texto:
          'Eliges profesional, servicio y horario. El sistema muestra solo los horarios que caben realmente y guarda el contacto del cliente para los avisos.',
      },
      {
        titulo: 'El cliente recibe el recordatorio',
        texto:
          'Antes de la cita se envían recordatorios por correo y WhatsApp. Si necesitas reprogramar, mueves la cita y el aviso sigue al nuevo horario.',
      },
    ],
    caso:
      'Una peluquería de barrio con tres sillas puede dejar de anotar turnos en un cuaderno: cada profesional ve su día, la recepción ve el equipo completo y los clientes reciben el recordatorio sin que nadie escriba mensajes uno por uno.',
    faq: [
      {
        pregunta: '¿Sirve para más de un profesional?',
        respuesta:
          'Sí. Cada profesional tiene su propia agenda y se pueden ver todas juntas para coordinar la recepción.',
      },
      {
        pregunta: '¿Los recordatorios salen solos?',
        respuesta:
          'Sí. Una vez cargada la cita con el contacto, el sistema envía los avisos por correo y WhatsApp según la configuración del negocio.',
      },
      {
        pregunta: '¿Puedo bloquear horarios sin atender?',
        respuesta:
          'Sí. Los bloqueos sirven para comida, capacitación, licencia o cualquier hora que no quieras vender.',
      },
      {
        pregunta: '¿Se integra con la ficha del cliente?',
        respuesta:
          'Sí. Si usas Gestión de Clientes, las citas quedan en el historial de la ficha, junto a notas y seguimientos.',
      },
    ],
    relacionados: ['espacios', 'crm'],
  },
  inventario: {
    titulo: 'Software de inventario y stock mínimo para pymes en Chile | AMG',
    descripcion:
      'Control de almacén con artículos, códigos, stock mínimo y entradas y salidas con motivo. Avisa qué se está por acabar antes de que falte en tu negocio.',
    resumen:
      'Inventario de AMG lleva el control de lo que entra, lo que sale y lo que queda, con un motivo para cada movimiento. El stock mínimo avisa cuando un producto se está acabando, para que repongas a tiempo y no descubras la falta cuando el cliente ya está esperando.',
    publico:
      'Ferreterías, tiendas, talleres, clínicas, negocios de alimentos, oficinas y cualquier operación que guarde productos o materiales y necesite saber cuántos quedan.',
    problemas: [
      {
        titulo: 'Stock que solo existe en la cabeza de alguien',
        texto:
          'Si la reposición depende de que una persona recuerde lo que falta, los errores aparecen justo en la venta. El inventario deja el número por escrito y actualizado tras cada movimiento.',
      },
      {
        titulo: 'Salidas sin explicación',
        texto:
          'Cuando una pieza desaparece, sin motivo no hay forma de saber si se vendió, se usó en un trabajo o se descartó. Cada salida se registra con su motivo y su responsable.',
      },
      {
        titulo: 'Reposición siempre tarde',
        texto:
          'El stock mínimo convierte la reposición en una tarea anticipada: cuando el saldo baja del límite, el producto aparece como crítico antes de que se acabe.',
      },
    ],
    funcionamiento: [
      {
        titulo: 'Cargas el catálogo',
        texto:
          'Creas artículos con nombre, código, unidad y stock mínimo. Si ya tienes una planilla, la carga inicial se hace una sola vez.',
      },
      {
        titulo: 'Registras entradas y salidas',
        texto:
          'Cada recepción de mercadería o uso de material se anota como entrada o salida con motivo. El saldo se recalcula solo y queda un historial consultable.',
      },
      {
        titulo: 'Revisas lo que falta',
        texto:
          'La vista de stock muestra los artículos bajo el mínimo. Ahí decides qué reponer y dejas constancia del motivo de cada movimiento.',
      },
    ],
    caso:
      'Un taller mecanico que usa aceites y filtros puede registrar la salida de cada producto al abrir una orden de trabajo. Así sabe qué reponer antes de quedar sin filtros un viernes a las seis de la tarde.',
    faq: [
      {
        pregunta: '¿Puedo usar códigos de barra?',
        respuesta:
          'Los artículos tienen campo de código, de modo que puedes identificarlos por código propio y usarlo al buscar o cargar movimientos.',
      },
      {
        pregunta: '¿El sistema avisa cuando se acaba un producto?',
        respuesta:
          'Sí. Al definir un stock mínimo, los artículos que bajan de ese nivel aparecen como críticos para anticipar la compra.',
      },
      {
        pregunta: '¿Puedo saber quién retiró una pieza?',
        respuesta:
          'Cada salida se guarda con su motivo y el usuario que la registró, lo que deja trazabilidad de la operación.',
      },
      {
        pregunta: '¿Sirve para varias bodegas?',
        respuesta:
          'El modelo es de almacén único por organización. Si necesitas separar bodegas, puedes pedirlo como software a medida.',
      },
    ],
    relacionados: ['solicitudes', 'activos'],
  },
  solicitudes: {
    titulo: 'Sistema de órdenes de trabajo para servicios técnicos en Chile | AMG',
    descripcion:
      'Órdenes de trabajo con recepción, diagnóstico, materiales, mano de obra y estado hasta la entrega. Para talleres, mantenimiento y servicios técnicos.',
    resumen:
      'Solicitudes y Órdenes ordena el ciclo completo de un trabajo: qué llegó, qué se diagnosticó, qué materiales se usaron, cuánto tiempo se dedicó y en qué estado está hasta la entrega. Sirve para talleres de cualquier rubro y equipos de mantenimiento que necesitan responder qué pasó con cada encargo.',
    publico:
      'Talleres de reparación, servicios técnicos, mantenedores, electricistas, plomeros, talleres de confección y cualquier negocio que reciba trabajos con diagnóstico y entrega.',
    problemas: [
      {
        titulo: 'Trabajos que se pierden entre llamadas',
        texto:
          'Sin una orden, el estado de un encargo depende de preguntar por WhatsApp. Con una ficha por trabajo, cualquier persona del equipo ve en qué paso está y qué falta.',
      },
      {
        titulo: 'Materiales y horas que no se cobran',
        texto:
          'Si los materiales y la mano de obra se anotan al final, es fácil olvidarlos. Registrarlos dentro de la orden hace que el costo quede ligado al trabajo correcto.',
      },
      {
        titulo: 'Entregas sin respaldo',
        texto:
          'Cuando el cliente pregunta qué se hizo, la orden conserva el diagnóstico, las tareas realizadas y la fecha de entrega, sin depender de la memoria de quien atendió.',
      },
    ],
    funcionamiento: [
      {
        titulo: 'Recibes el encargo',
        texto:
          'Creas una orden con el cliente, la descripción del problema y los datos necesarios para identificar el trabajo. Queda numerada y con fecha de ingreso.',
      },
      {
        titulo: 'Registras diagnóstico, materiales y horas',
        texto:
          'A medida que avanza, agregas el diagnóstico, los materiales usados y la mano de obra. El estado pasa de recibido a en proceso y luego a listo para entrega.',
      },
      {
        titulo: 'Entregas y cierras',
        texto:
          'Al entregar, cierras la orden con el detalle de lo realizado. Si el trabajo necesita factura o cotización previa, lo enlazas con Cotizaciones o Control de Pagos.',
      },
    ],
    caso:
      'Un servicio técnico de refrigeración puede recibir diez equipos por semana, asignar cada orden a un técnico, anotar el gas usado en cada una y saber qué queda pendiente de entrega sin revisar mensajes.',
    faq: [
      {
        pregunta: '¿Las órdenes tienen estados?',
        respuesta:
          'Sí. Puedes seguir cada trabajo desde la recepción hasta la entrega y ver qué queda en proceso.',
      },
      {
        pregunta: '¿Puedo anotar materiales y horas por separado?',
        respuesta:
          'Sí. La orden distingue materiales de mano de obra para que el costo del trabajo quede claro.',
      },
      {
        pregunta: '¿Sirve para un negocio que no es mecánico?',
        respuesta:
          'Sí. Es una orden genérica: funciona para reparaciones, mantenimiento, confección o cualquier servicio con ingreso, diagnóstico y entrega.',
      },
      {
        pregunta: '¿Puedo generar una cotización desde la orden?',
        respuesta:
          'Puedes usar Cotizaciones para dejar el presupuesto aprobado y Control de Pagos para seguir el cobro, manteniendo cada herramienta en su propio dominio.',
      },
    ],
    relacionados: ['inventario', 'cotizaciones'],
  },
  cotizaciones: {
    titulo: 'Software de cotizaciones y presupuestos online para pymes | AMG',
    descripcion:
      'Crea cotizaciones con líneas, impuestos y totales, envíalas al cliente y deja respaldo de qué se cotizó y cuándo fue aceptada.',
    resumen:
      'Cotizaciones de AMG reemplaza el documento de Word que se reenvía con el precio cambiado. Cada presupuesto tiene líneas, impuestos y totales claros, queda versionado y deja constancia de lo que el cliente aceptó.',
    publico:
      'Talleres, consultores, agencias, constructores, proveedores de servicios, tiendas que venden por pedido y negocios que deben enviar presupuestos antes de cobrar.',
    problemas: [
      {
        titulo: 'Presupuestos que se pierden en el correo',
        texto:
          'Cuando el precio se conversa por WhatsApp y se manda un PDF por correo, nadie sabe cuál es la versión vigente. Las cotizaciones quedan ordenadas y con su historial.',
      },
      {
        titulo: 'Totales mal calculados',
        texto:
          'Sumar líneas a mano con impuestos es una fuente de errores. El sistema calcula subtotales, impuestos y total a partir de las líneas cargadas.',
      },
      {
        titulo: 'Aceptación sin respaldo',
        texto:
          'Si el cliente dice que aceptó, conviene tener el documento correcto asociado a esa aceptación. La cotización queda como registro de lo ofrecido.',
      },
    ],
    funcionamiento: [
      {
        titulo: 'Armas la cotización',
        texto:
          'Eliges al cliente, agregas las líneas con cantidad y precio y defines los impuestos. El total se calcula automáticamente.',
      },
      {
        titulo: 'La envías y haces seguimiento',
        texto:
          'Compartes la cotización con el cliente. Si hay cambios, generas una nueva versión en vez de sobrescribir la anterior.',
      },
      {
        titulo: 'Cierras el ciclo',
        texto:
          'Al aceptar, la cotización queda como respaldo y puedes pasar el cobro a Control de Pagos o el trabajo a Solicitudes y Órdenes.',
      },
    ],
    caso:
      'Un estudio de diseño puede enviar tres presupuestos distintos a un mismo cliente, conservar cada versión y saber cuál fue la aceptada antes de emitir la primera factura.',
    faq: [
      {
        pregunta: '¿Puedo poner impuestos?',
        respuesta:
          'Sí. Las líneas se suman y sobre el resultado se aplican los impuestos configurados para obtener el total.',
      },
      {
        pregunta: '¿Se puede editar una cotización ya enviada?',
        respuesta:
          'Lo recomendable es generar una nueva versión, para conservar lo que el cliente vio originalmente.',
      },
      {
        pregunta: '¿Puedo convertirla en un cobro?',
        respuesta:
          'Sí. El flujo normal es aceptar la cotización y pasar el seguimiento del cobro a Control de Pagos.',
      },
      {
        pregunta: '¿Es una herramienta independiente?',
        respuesta:
          'Sí. Vive en su propio subdominio con SSL y base de datos aislada, y se usa con la misma cuenta AMG que las demás herramientas.',
      },
    ],
    relacionados: ['pagos', 'solicitudes'],
  },
  crm: {
    titulo: 'CRM simple para pymes en Chile: ficha e historial de clientes | AMG',
    descripcion:
      'Ficha única por cliente con historial, notas y seguimientos pendientes. Un CRM mínimo para negocios que no necesitan una plataforma gigante.',
    resumen:
      'Gestión de Clientes es el CRM mínimo de AMG: una ficha por cliente con su historia, notas y lo que queda por hacer. No intenta reemplazar a un sistema empresarial; intenta que no se pierda el detalle de quién es el cliente y qué conversaste con él.',
    publico:
      'Negocios de servicios, talleres, consultores, tiendas, clínicas pequeñas y equipos comerciales que necesitan recordar contactos, conversaciones y pendientes sin contratar un CRM pesado.',
    problemas: [
      {
        titulo: 'El historial vive en el celular de una persona',
        texto:
          'Cuando ese día la persona no está, nadie sabe qué se conversó. La ficha centraliza los datos y deja las notas visibles para quien corresponda.',
      },
      {
        titulo: 'Seguimientos que nadie recuerda',
        texto:
          'Prometiste llamar la semana siguiente y se te pasó. Los seguimientos pendientes quedan anotados con su fecha y responsable.',
      },
      {
        titulo: 'Cliente repetido detectado tarde',
        texto:
          'Sin una ficha única, el mismo cliente aparece dos veces con distinto teléfono. El historial permite reconocerlo antes de ofrecerle lo que ya compró.',
      },
    ],
    funcionamiento: [
      {
        titulo: 'Creas la ficha',
        texto:
          'Registras nombre, contacto y los datos que tu negocio necesita. Cada cliente tiene su propia ficha dentro de tu organización.',
      },
      {
        titulo: 'Anotas la relación',
        texto:
          'Agregas notas de cada conversación y ligas los trabajos, citas o cotizaciones relacionadas desde las otras herramientas AMG.',
      },
      {
        titulo: 'Dejas el seguimiento',
        texto:
          'Si hay que volver a contactar, creas un seguimiento con fecha y responsable. Así el pendiente no depende de la memoria.',
      },
    ],
    caso:
      'Un taller que atiende a empresas puede ver en la ficha de cada cliente qué vehículos ha traído, qué cotizaciones aceptó y a quién llamar la próxima vez, sin revisar tres aplicaciones distintas.',
    faq: [
      {
        pregunta: '¿Qué guarda una ficha de cliente?',
        respuesta:
          'Datos de contacto, notas, historial de interacciones y seguimientos pendientes, según lo que cargues en la organización.',
      },
      {
        pregunta: '¿Se conecta con otras herramientas AMG?',
        respuesta:
          'Sí. Puedes usar la misma cuenta para citas, cotizaciones y pagos, y mantener la relación con cada cliente en un solo lugar.',
      },
      {
        pregunta: '¿Es un CRM para grandes equipos de ventas?',
        respuesta:
          'No está pensado para eso. Es deliberadamente simple: ficha, historial, notas y pendientes para negocios pequeños.',
      },
      {
        pregunta: '¿Los datos están aislados de otros clientes?',
        respuesta:
          'Sí. Cada organización tiene su propia base de datos y la ficha pertenece a esa organización.',
      },
    ],
    relacionados: ['citas', 'pagos'],
  },
  activos: {
    titulo: 'Software de control de activos y herramientas con responsable | AMG',
    descripcion:
      'Inventario de herramientas, equipos y llaves con responsable, estado y mantenimientos preventivos. Para locales que deben responder por lo que prestan.',
    resumen:
      'Control de Activos responde tres preguntas simples: qué tenemos, quién lo tiene y en qué estado está. Cada herramienta, equipo o llave queda asignada a un responsable, con su historial de mantenciones preventivas.',
    publico:
      'Talleres, obras, hoteles, colegios, clínicas, locales con turnos y negocios que prestan llaves, herramientas o equipos a su propio equipo.',
    problemas: [
      {
        titulo: 'Herramientas que nadie sabe dónde están',
        texto:
          'Si el préstamo se hace de palabra, al final del turno no aparece. Con responsable asignado, se sabe con quién está cada activo y desde cuándo.',
      },
      {
        titulo: 'Mantenciones que se olvidan',
        texto:
          'El mantenimiento preventivo se pospone hasta que el equipo falla. Registrar la fecha de la próxima mantención permite adelantarse.',
      },
      {
        titulo: 'Inventario sin estado',
        texto:
          'No es lo mismo un equipo disponible que uno en reparación. El estado de cada activo evita prestar algo que no debería prestarse.',
      },
    ],
    funcionamiento: [
      {
        titulo: 'Registras el activo',
        texto:
          'Cargas herramienta, equipo o llave con su identificación, estado y observaciones. Puedes definir la periodicidad de su mantención.',
      },
      {
        titulo: 'Asignas responsable',
        texto:
          'Al prestarlo, eliges a la persona responsable y la fecha. El activo deja de figurar como disponible hasta que se devuelve.',
      },
      {
        titulo: 'Controlas mantenciones',
        texto:
          'La vista de activos muestra cuáles están en uso, cuáles requieren mantención y cuáles están listos para asignar.',
      },
    ],
    caso:
      'Un hotel puede registrar las llaves de habitación y dejar constancia de quién las retira en cada turno, evitando el clásico “no apareció la llave” al hacer el cambio de guardia.',
    faq: [
      {
        pregunta: '¿Puedo asignar un responsable por activo?',
        respuesta:
          'Sí. Cada activo puede tener responsable y estado, con lo que se sabe dónde está y en qué condición.',
      },
      {
        pregunta: '¿Registra mantenciones preventivas?',
        respuesta:
          'Sí. Puedes cargar la mantención y su fecha para revisar qué activos requieren atención.',
      },
      {
        pregunta: '¿Sirve para llaves y no solo para herramientas?',
        respuesta:
          'Sí. El modelo es genérico: sirve para llaves, equipos, herramientas y cualquier objeto que deba tener responsable.',
      },
      {
        pregunta: '¿Requiere instalación?',
        respuesta:
          'No. Es una herramienta web con acceso por tu cuenta AMG y datos aislados por organización.',
      },
    ],
    relacionados: ['inventario', 'checklists'],
  },
  checklists: {
    titulo: 'Checklists digitales de apertura y cierre para locales con turnos | AMG',
    descripcion:
      'Listas de verificación con responsable por tarea, evidencia y bitácora. Para locales que rinden cuentas entre turnos o sucursales.',
    resumen:
      'Checklists e Inspecciones convierte la lista de apertura y cierre impresa en un registro con responsable, fecha y evidencia. Cada tarea marcada queda en una bitácora consultable, útil cuando el turno cambia o cuando alguien pregunta si se hizo.',
    publico:
      'Locales con varios turnos, restaurantes, clínicas, talleres, tiendas con sucursales, centros deportivos y operaciones donde una tarea olvidada afecta la apertura.',
    problemas: [
      {
        titulo: 'La lista de papel se pierde',
        texto:
          'Una hoja marcada a lápiz no dice quién lo hizo ni cuándo. La versión digital queda guardada con responsable y fecha de cada ítem.',
      },
      {
        titulo: 'Tareas que nadie aceptó',
        texto:
          'Si una tarea no tiene dueño, se asume que la hizo otro. Cada ítem puede tener responsable asignado dentro de la lista.',
      },
      {
        titulo: 'Sin bitácora para revisar',
        texto:
          'Cuando hay una incidencia, reconstruir lo ocurrido es imposible sin registro. Las listas quedan como bitácora por fecha y local.',
      },
    ],
    funcionamiento: [
      {
        titulo: 'Diseñas la lista',
        texto:
          'Creas una plantilla con los ítems de apertura, cierre o inspección y defines qué responsable corresponde a cada uno.',
      },
      {
        titulo: 'El equipo la ejecuta',
        texto:
          'En cada turno se abre la lista, se marcan los ítems y se adjunta la evidencia correspondiente cuando aplica.',
      },
      {
        titulo: 'Consultas la bitácora',
        texto:
          'Las listas completadas quedan ordenadas por fecha. Así puedes revisar qué se hizo, quién lo hizo y qué quedó pendiente.',
      },
    ],
    caso:
      'Un centro de pádel con turnos continuos puede dejar una lista de apertura por cancha: revisión de iluminación, limpieza y cajas. Al cambiar el turno, el registro ya está cargado.',
    faq: [
      {
        pregunta: '¿Puedo tener listas distintas para apertura y cierre?',
        respuesta:
          'Sí. Cada lista es independiente y puedes crear tantas como procesos tenga tu operación.',
      },
      {
        pregunta: '¿Se puede asignar responsable por tarea?',
        respuesta:
          'Sí. Cada ítem puede tener responsable, lo que permite saber quién ejecutó cada parte de la lista.',
      },
      {
        pregunta: '¿Admite evidencia?',
        respuesta:
          'Sí. La lista permite acompañar la ejecución con evidencia y dejarla asociada al registro.',
      },
      {
        pregunta: '¿Queda historial?',
        respuesta:
          'Sí. Todas las listas completadas forman una bitácora consultable por fecha.',
      },
    ],
    relacionados: ['activos', 'solicitudes'],
  },
  pagos: {
    titulo: 'Control de pagos y cuotas de clientes en Chile | AMG',
    descripcion:
      'Control de cuotas, fechas, morosidad y comprobantes de tus clientes. El dinero entra por tu pasarela; AMG solo lo ordena.',
    resumen:
      'Control de Pagos lleva el orden de lo que tus clientes deben y han pagado: cuotas, fechas, morosidad y comprobante. No mueve dinero por ti: el cobro ocurre en tu pasarela y AMG mantiene el registro claro.',
    publico:
      'Negocios que venden en cuotas, talleres con trabajos diferidos, clínicas, colegios, arriendos de espacios y cualquier operación con pagos pendientes.',
    problemas: [
      {
        titulo: 'Cuotas que vencen sin aviso',
        texto:
          'Entre la venta y el pago hay fechas que se olvidan. Al registrar cada cuota con su vencimiento, es visible qué está al día y qué se atrasó.',
      },
      {
        titulo: 'Morosidad sin diagnóstico',
        texto:
          'Sin un registro, “el cliente debe” es una impresión. La herramienta muestra cuánto debe, desde cuándo y qué comprobantes existen.',
      },
      {
        titulo: 'Comprobantes dispersos',
        texto:
          'Si el comprobante está en un correo y el pago en otro lado, cerrar el mes es un dolor. Cada pago queda ligado a su cliente y su cuota.',
      },
    ],
    funcionamiento: [
      {
        titulo: 'Registras lo acordado',
        texto:
          'Creas un plan de cuotas con montos y fechas. Puedes partir de una cotización aceptada para no escribir dos veces el mismo valor.',
      },
      {
        titulo: 'Anotas cada pago',
        texto:
          'Cuando llega el dinero por tu pasarela, registras el abono y su comprobante. El saldo se actualiza y la cuota pasa a pagada.',
      },
      {
        titulo: 'Revisas la morosidad',
        texto:
          'La vista de pagos muestra las cuotas vencidas y los clientes con saldo pendiente, para decidir a quién contactar.',
      },
    ],
    caso:
      'Un club que arrienda canchas con pago mensual puede ver el estado de cada cliente, las cuotas del mes y los comprobantes sin depender de un correo reenviado.',
    faq: [
      {
        pregunta: '¿AMG cobra el dinero?',
        respuesta:
          'No. El cobro ocurre en tu pasarela o medio habitual. AMG ordena cuotas, fechas, saldos y comprobantes.',
      },
      {
        pregunta: '¿Puedo registrar abonos parciales?',
        respuesta:
          'Sí. Cada abono se asocia a una cuota y actualiza el saldo pendiente.',
      },
      {
        pregunta: '¿Muestra morosidad?',
        respuesta:
          'Sí. Las cuotas con fecha vencida y saldo abierto aparecen como pendientes de cobro.',
      },
      {
        pregunta: '¿Se conecta con Cotizaciones?',
        respuesta:
          'Sí. Puedes partir del valor de una cotización aceptada y seguir su cobro en esta herramienta.',
      },
    ],
    relacionados: ['cotizaciones', 'crm'],
  },
  taller: {
    titulo: 'Software para taller mecánico en Chile: vehículos, reparaciones y facturas | AMG',
    descripcion:
      'Gestión integral de talleres mecánicos multi-sucursal: clientes, vehículos, órdenes con estado, piezas, servicios, facturas, pagos y ubicación en el taller.',
    resumen:
      'Taller Mecánico de AMG ordena la operación completa de un taller: quién llega, con qué vehículo, qué se le diagnostica, qué piezas se usan, cuánto se cobra y en qué estado está la reparación. Funciona con varias sucursales y corre en su propio dominio con base de datos aislada.',
    publico:
      'Talleres mecánicos, servicios automotrices, talleres de motos, centros de mantención y negocios con varias sucursales que necesitan una vista única de sus vehículos en trabajo.',
    problemas: [
      {
        titulo: 'Órdenes de trabajo en papeles',
        texto:
          'Entre la recepción, el diagnóstico y la entrega, la orden pasa por varias manos. Con un estado por reparación, todos saben qué falta sin buscar una hoja.',
      },
      {
        titulo: 'Vehículos y piezas sin relación',
        texto:
          'Si la ficha del vehículo no está ligada a sus reparaciones, es imposible saber qué se le hizo la última vez. El historial queda por vehículo y por cliente.',
      },
      {
        titulo: 'Sucursales que no comparten información',
        texto:
          'Con varias direcciones, cada local suele tener su propio mundo. Una sola herramienta permite ver las ubicaciones y el trabajo de cada una.',
      },
    ],
    funcionamiento: [
      {
        titulo: 'Registras cliente y vehículo',
        texto:
          'Creas la ficha del cliente y de su vehículo con patente y datos relevantes. Ese registro se reutiliza en cada visita posterior.',
      },
      {
        titulo: 'Abres la orden de reparación',
        texto:
          'Anotas el diagnóstico, los servicios y las piezas usadas. La orden pasa por estados hasta quedar lista para entrega.',
      },
      {
        titulo: 'Cierras con factura y pago',
        texto:
          'Al entregar, emites la factura y registras el cobro. El historial queda disponible para la próxima vez que el mismo vehículo vuelva.',
      },
    ],
    caso:
      'Un taller con dos sucursales puede recibir un vehículo en una y seguir la reparación desde la otra, con las piezas usadas, el estado de la orden y el cobro registrados en el mismo lugar.',
    faq: [
      {
        pregunta: '¿Soporta varias sucursales?',
        respuesta:
          'Sí. La herramienta está pensada para talleres multi-sucursal y permite registrar ubicaciones y el trabajo de cada una.',
      },
      {
        pregunta: '¿Guarda historial por vehículo?',
        respuesta:
          'Sí. Cada vehículo conserva sus reparaciones y piezas asociadas, útil para diagnosticar visitas posteriores.',
      },
      {
        pregunta: '¿Emite facturas?',
        respuesta:
          'Sí. La orden se cierra con factura y el cobro queda registrado junto al trabajo realizado.',
      },
      {
        pregunta: '¿Puedo probarlo antes de contratar?',
        respuesta:
          'Sí. AMG publica demos interactivas en tiempo real con datos independientes; puedes pedir una demostración por WhatsApp.',
      },
    ],
    relacionados: ['solicitudes', 'inventario'],
  },
  vitaria: {
    titulo: 'Software para clínicas en Chile: agenda médica, fichas y laboratorio | AMG',
    descripcion:
      'Gestión de clínicas con agenda de doctores, fichas de pacientes, recetas, resultados de laboratorio y facturación. Stack propio con SSO de AMG.',
    resumen:
      'Vitaria es el sistema de AMG para clínicas y consultorios: agenda de profesionales, fichas de pacientes, recetas, resultados de laboratorio y facturación en un mismo flujo. Corre en su propio stack y su propia base de datos, con acceso único a través de tu cuenta AMG.',
    publico:
      'Clínicas multiprofesionales, consultorios, centros médicos, laboratorios pequeños y profesionales de salud que necesitan ordenar agenda, ficha clínica y facturación.',
    problemas: [
      {
        titulo: 'Fichas dispersas entre papel y sistemas',
        texto:
          'Cuando la ficha está en papel y la agenda en otro programa, cada atención empieza buscando información. Vitaria junta agenda y ficha en una sola historia clínica.',
      },
      {
        titulo: 'Agenda de varios doctores',
        texto:
          'Coordinar varias consultas y box requiere ver disponibilidad por profesional. La agenda permite organizar esos turnos sin choques.',
      },
      {
        titulo: 'Resultados y recetas que se pierden',
        texto:
          'Una receta escrita a mano o un resultado que llega por correo se extravía. Al quedar asociados a la ficha, se encuentran cuando se necesitan.',
      },
    ],
    funcionamiento: [
      {
        titulo: 'Configuras la clínica',
        texto:
          'Cargas profesionales, servicios y horarios de atención. Cada profesional tiene su propia agenda dentro de la organización.',
      },
      {
        titulo: 'Atiendes y dejas registro',
        texto:
          'Desde la cita abres la ficha del paciente, anotas la evolución, emites recetas y adjuntas resultados de laboratorio.',
      },
      {
        titulo: 'Facturas y cierras el día',
        texto:
          'La atención se cierra con su factura y su registro clínico. La ficha queda disponible para la próxima visita.',
      },
    ],
    caso:
      'Una clínica con tres profesionales puede ver la agenda del día, abrir la ficha de cada paciente antes de la consulta y dejar recetas y resultados ligados a esa atención, sin hojas sueltas.',
    faq: [
      {
        pregunta: '¿Es un sistema independiente dentro de AMG?',
        respuesta:
          'Sí. Vitaria corre en su propio stack y base de datos, y comparte identidad con el resto de AMG mediante acceso único.',
      },
      {
        pregunta: '¿Incluye agenda por profesional?',
        respuesta:
          'Sí. Puedes organizar turnos por doctor y servicio, y ver la disponibilidad de la clínica.',
      },
      {
        pregunta: '¿Maneja recetas y laboratorio?',
        respuesta:
          'Sí. Las recetas y los resultados de laboratorio quedan asociados a la ficha del paciente.',
      },
      {
        pregunta: '¿Puedo pedir una demostración?',
        respuesta:
          'Sí. Escríbenos por WhatsApp y te mostramos el flujo de agenda, ficha y facturación con datos de demostración.',
      },
    ],
    relacionados: ['citas', 'pagos'],
  },
};
