export const SEED_VERSION = 3;

export const ORGANIZATIONS = [
  {
    id: 'raiz-costera',
    nombre: 'Red Raíz Costera',
    initials: 'RC',
    tipo: 'Red territorial de colectivos',
    base: 'Manabí',
    descripcion: 'Colectivos comunitarios que coordinan acopio, compras locales y rutas de entrega en la provincia.'
  },
  {
    id: 'juntanza-esmeraldas',
    nombre: 'Juntanza Esmeraldas',
    initials: 'JE',
    tipo: 'Organización comunitaria',
    base: 'Esmeraldas',
    descripcion: 'Voluntarias y voluntarios que trabajan con comunidades ribereñas del norte de Esmeraldas.'
  },
  {
    id: 'manos-guayas',
    nombre: 'Manos del Guayas',
    initials: 'MG',
    tipo: 'Red de voluntariado',
    base: 'Guayas',
    descripcion: 'Red ciudadana enfocada en alimentos, higiene y acompañamiento a refugios temporales.'
  },
  {
    id: 'puente-sur',
    nombre: 'Puente Sur El Oro',
    initials: 'PS',
    tipo: 'Colectivo de respuesta',
    base: 'El Oro',
    descripcion: 'Profesionales y voluntarios que facilitan brigadas de salud y logística en la provincia.'
  }
];

const CENTROS = {
  'manabi-agua': [{
    nombre: 'Centro de acopio de ejemplo · Portoviejo',
    horario: 'Lunes a sábado · 09:00–17:00',
    recibe: 'Agua embotellada, alimentos no perecibles, kits de higiene y frazadas'
  }],
  'esmeraldas-abrigo': [{
    nombre: 'Centro de acopio de ejemplo · Esmeraldas',
    horario: 'Lunes a viernes · 08:30–16:30',
    recibe: 'Arroz, aceite, agua embotellada y kits de abrigo'
  }],
  'guayas-kits': [{
    nombre: 'Centro de acopio de ejemplo · Guayaquil',
    horario: 'Martes a domingo · 09:00–18:00',
    recibe: 'Alimentos no perecibles, kits de aseo, leche en polvo y pañales'
  }],
  'el-oro-salud': [{
    nombre: 'Centro de acopio de ejemplo · Machala',
    horario: 'Lunes a sábado · 09:00–16:00',
    recibe: 'Botiquines, suero oral, agua embotellada y frazadas'
  }]
};

export const CAMPAIGNS = [
  {
    id: 'manabi-agua',
    titulo: 'Agua limpia para Manabí',
    provincia: 'Manabí',
    zona: 'Portoviejo, Montecristi y Jipijapa',
    organizacionId: 'raiz-costera',
    categoria: 'Agua y refugio',
    contexto: 'Respuesta solidaria en la costa ecuatoriana',
    tema: 'agua',
    resumen: 'Kits de agua segura, tanques comunitarios y abrigo básico para familias afectadas por las lluvias en Manabí.',
    historia: [
      'Las lluvias de diciembre dejaron pozos contaminados y reservas de agua agotadas en varias comunidades de Manabí. En Portoviejo, Montecristi y Jipijapa, las familias están almacenando agua de lluvia sin tratamiento.',
      'Esta campaña financia kits de agua segura, tanques comunitarios y abrigo básico. Cada compra y entrega se publica con su referencia para que puedas seguir el recorrido de tu aporte.'
    ],
    metaUsd: 18000,
    inicio: '2026-12-03',
    estado: 'activa',
    whatsapp: { numero: '593000000000', contacto: 'Equipo de acopio de ejemplo · Red Raíz Costera', mensaje: 'Hola, quisiera coordinar un donativo para la campaña "Agua limpia para Manabí". ¿Me indican cómo hacerlo?' },
    prioridades: ['Agua segura', 'Tanques comunitarios', 'Kits de higiene y abrigo'],
    centros: CENTROS['manabi-agua']
  },
  {
    id: 'esmeraldas-abrigo',
    titulo: 'Abrigo y alimentos en Esmeraldas',
    provincia: 'Esmeraldas',
    zona: 'Esmeraldas, Río Verde y La Tola',
    organizacionId: 'juntanza-esmeraldas',
    categoria: 'Alimentos y abrigo',
    contexto: 'Respuesta solidaria en la costa ecuatoriana',
    tema: 'hoja',
    resumen: 'Raciones de alimentos, kits de abrigo y transporte fluvial para comunidades ribereñas del norte de Esmeraldas.',
    historia: [
      'En el norte de Esmeraldas, comunidades ribereñas quedaron rodeadas por el agua y con difícil acceso a los mercados. Las despensas comunitarias necesitan reponerse con urgencia.',
      'La campaña concentra alimentos, kits de abrigo y el transporte fluvial necesario para llegar a Timbiré, Río Verde y La Tola. Publicamos cada compra y cada entrega verificada.'
    ],
    metaUsd: 16000,
    inicio: '2026-12-05',
    estado: 'activa',
    whatsapp: { numero: '593000000000', contacto: 'Equipo de acopio de ejemplo · Juntanza Esmeraldas', mensaje: 'Hola, quisiera coordinar un donativo para la campaña "Abrigo y alimentos en Esmeraldas". ¿Me indican cómo hacerlo?' },
    prioridades: ['Alimentos no perecibles', 'Kits de abrigo', 'Transporte fluvial'],
    centros: CENTROS['esmeraldas-abrigo']
  },
  {
    id: 'guayas-kits',
    titulo: 'Kits de primera necesidad en Guayas',
    provincia: 'Guayas',
    zona: 'Guayaquil, Durán y Samborondón',
    organizacionId: 'manos-guayas',
    categoria: 'Alimentos e higiene',
    contexto: 'Respuesta solidaria en la costa ecuatoriana',
    tema: 'hogar',
    resumen: 'Alimentos no perecibles, kits de aseo, pañales y leche para familias que permanecen en refugios temporales.',
    historia: [
      'Los refugios temporales de Guayaquil y Durán reciben a familias que salieron de sus casas con lo puesto. Las necesidades más urgentes son alimentos, aseo y cuidado para niñas y niños.',
      'Manos del Guayas convierte cada aporte en kits de primera necesidad y coordina la entrega con los comités de cada refugio. Aquí puedes revisar las compras y los comprobantes publicados.'
    ],
    metaUsd: 24000,
    inicio: '2026-12-04',
    estado: 'activa',
    whatsapp: { numero: '593000000000', contacto: 'Equipo de acopio de ejemplo · Manos del Guayas', mensaje: 'Hola, quisiera coordinar un donativo para la campaña "Kits de primera necesidad en Guayas". ¿Me indican cómo hacerlo?' },
    prioridades: ['Alimentos no perecibles', 'Kits de aseo', 'Leche y pañales'],
    centros: CENTROS['guayas-kits']
  },
  {
    id: 'el-oro-salud',
    titulo: 'Atención en salud para El Oro',
    provincia: 'El Oro',
    zona: 'Machala, Santa Rosa y La Peaña',
    organizacionId: 'puente-sur',
    categoria: 'Salud',
    contexto: 'Respuesta solidaria en la costa ecuatoriana',
    tema: 'salud',
    resumen: 'Botiquines, suero oral y medicinas para las brigadas de salud que recorren comunidades afectadas en El Oro.',
    historia: [
      'Las brigadas de salud que recorren Machala, Santa Rosa y La Peaña atienden dolencias respiratorias, deshidratación y heridas leves. Necesitan reponer medicinas y material de primeros auxilios.',
      'Puente Sur El Oro financia botiquines comunitarios, suero oral y el combustible de la unidad móvil. Cada salida se documenta con su acta de recepción y se publica en esta página.'
    ],
    metaUsd: 12000,
    inicio: '2026-12-06',
    estado: 'activa',
    whatsapp: { numero: '593000000000', contacto: 'Equipo de acopio de ejemplo · Puente Sur El Oro', mensaje: 'Hola, quisiera coordinar un donativo para la campaña "Atención en salud para El Oro". ¿Me indican cómo hacerlo?' },
    prioridades: ['Botiquines comunitarios', 'Suero oral', 'Medicinas y logística'],
    centros: CENTROS['el-oro-salud']
  }
];

let moneySeq = 0;
function money(campaignId, donor, amount, date, method, message = '', extra = {}) {
  moneySeq += 1;
  const anonymous = Boolean(extra.anonymous);
  return {
    id: extra.id || 'dm-' + String(moneySeq).padStart(3, '0'),
    campaignId,
    donor: anonymous ? 'Anónimo' : donor,
    amount,
    date,
    method,
    message: anonymous ? '' : message,
    anonymous,
    verified: extra.verified !== false,
    nota: extra.nota || ''
  };
}

// Donaciones monetarias verificadas · datos de demostración.
export const MONEY_DONATIONS = [
  money('manabi-agua', 'Fondo Común de Mujeres del Litoral', 5000, '2026-12-05', 'Transferencia', 'Para que el agua llegue a tiempo.'),
  money('manabi-agua', 'María Cedeño', 2500, '2026-12-07', 'Transferencia', 'Un grano de arena desde Manta.'),
  money('manabi-agua', 'Colectivo Mateo 5:8', 1250, '2026-12-09', 'Transferencia', 'Con cariño por nuestra gente.'),
  money('manabi-agua', 'Vecinos de Urdesa', 800, '2026-12-10', 'Efectivo'),
  money('manabi-agua', 'Andrea M.', 420, '2026-12-12', 'Tarjeta', 'Fuerza, Manabí.'),
  money('manabi-agua', 'Café de la esquina', 300, '2026-12-14', 'Transferencia'),
  money('manabi-agua', 'Luis P.', 150, '2026-12-16', 'Transferencia', 'Ojalá sirva mucho.'),
  money('manabi-agua', 'Anónimo', 100, '2026-12-17', 'Transferencia', '', { anonymous: true }),
  money('manabi-agua', 'Sofía R.', 90, '2026-12-19', 'Tarjeta', 'Desde Quito.'),
  money('manabi-agua', 'Pequeñas manos', 65, '2026-12-20', 'Efectivo', 'Ahorramos para ayudar.'),
  money('manabi-agua', 'Diego V.', 40, '2026-12-22', 'Transferencia'),
  money('manabi-agua', 'Ana Lucía T.', 25, '2026-12-23', 'Transferencia', 'Lo poco también suma.'),

  money('esmeraldas-abrigo', 'Fondo del Manglar', 4000, '2026-12-04', 'Transferencia', 'La solidaridad también navega río adentro.'),
  money('esmeraldas-abrigo', 'Familia Andrade', 2000, '2026-12-06', 'Transferencia', 'Por Esmeraldas, siempre.'),
  money('esmeraldas-abrigo', 'Colectivo Cultural La Tola', 1200, '2026-12-08', 'Transferencia', 'Desde nuestra tierra.'),
  money('esmeraldas-abrigo', 'María José V.', 640, '2026-12-11', 'Tarjeta'),
  money('esmeraldas-abrigo', 'Anónimo', 500, '2026-12-13', 'Transferencia', '', { anonymous: true }),
  money('esmeraldas-abrigo', 'Peluquería Estilo Norte', 350, '2026-12-15', 'Efectivo'),
  money('esmeraldas-abrigo', 'Jorge L.', 220, '2026-12-17', 'Transferencia', 'Un abrazo a la distancia.'),
  money('esmeraldas-abrigo', 'Carmen T.', 150, '2026-12-19', 'Tarjeta'),
  money('esmeraldas-abrigo', 'Estudiantes U. del Pacífico', 80, '2026-12-21', 'Transferencia', 'Recaudado en la feria solidaria.'),
  money('esmeraldas-abrigo', 'Gabriela S.', 60, '2026-12-22', 'Transferencia'),
  money('esmeraldas-abrigo', 'Por mi gente', 35, '2026-12-23', 'Efectivo', 'Seguimos sumando.'),

  money('guayas-kits', 'Empresa Andina de Alimentos', 6000, '2026-12-05', 'Transferencia', 'Convocamos a nuestros colaboradores a sumarse.'),
  money('guayas-kits', 'Fundación Guayas Crece', 3500, '2026-12-07', 'Transferencia'),
  money('guayas-kits', 'Red de Colegios del Litoral', 1800, '2026-12-09', 'Transferencia'),
  money('guayas-kits', 'Vecinos de Sauces 9', 900, '2026-12-11', 'Efectivo'),
  money('guayas-kits', 'Karla P.', 720, '2026-12-12', 'Tarjeta', 'Con mucho cariño.'),
  money('guayas-kits', 'Anónimo', 500, '2026-12-14', 'Transferencia', '', { anonymous: true }),
  money('guayas-kits', 'Grupo Scout 12', 400, '2026-12-15', 'Transferencia'),
  money('guayas-kits', 'Mario C.', 250, '2026-12-17', 'Transferencia'),
  money('guayas-kits', 'Panadería La Unión', 180, '2026-12-18', 'Efectivo', 'Pan caliente para quienes más lo necesitan.'),
  money('guayas-kits', 'Valentina G.', 120, '2026-12-19', 'Tarjeta'),
  money('guayas-kits', 'Familias del bloque 4', 80, '2026-12-21', 'Transferencia', 'Juntos es más fácil.'),
  money('guayas-kits', 'Andrés M.', 60, '2026-12-22', 'Transferencia'),
  money('guayas-kits', 'Lucía B.', 50, '2026-12-23', 'Tarjeta', 'Un pequeño aporte.'),

  money('el-oro-salud', 'Emprendedores del Puerto', 3000, '2026-12-06', 'Transferencia', 'El puerto también se suma.'),
  money('el-oro-salud', 'Fundación Puente Sur', 2000, '2026-12-08', 'Transferencia', 'Para que nadie se quede sin atención.'),
  money('el-oro-salud', 'Miguel A.', 1000, '2026-12-11', 'Transferencia'),
  money('el-oro-salud', 'Comité de usuarias de La Peaña', 600, '2026-12-13', 'Efectivo', 'Organizadas para ayudar.'),
  money('el-oro-salud', 'Anónimo', 350, '2026-12-15', 'Transferencia', '', { anonymous: true }),
  money('el-oro-salud', 'Rosa E.', 280, '2026-12-17', 'Tarjeta', 'Espero que llegue pronto.'),
  money('el-oro-salud', 'Carlos V.', 150, '2026-12-19', 'Transferencia'),
  money('el-oro-salud', 'Taller La Perla', 120, '2026-12-20', 'Efectivo', 'Aportamos desde el taller.'),
  money('el-oro-salud', 'Familia Sánchez', 80, '2026-12-22', 'Transferencia', 'Con todo el corazón.'),
  money('el-oro-salud', 'Verónica L.', 45, '2026-12-23', 'Tarjeta')
];

// Aportes pendientes de conciliación: el panel los muestra, el público no los suma.
MONEY_DONATIONS.push(
  money('manabi-agua', 'Grupo Dorsal', 500, '2026-12-24', 'Transferencia', '', { id: 'dm-901', verified: false, nota: 'Comprobante recibido; pendiente de conciliación.' }),
  money('guayas-kits', 'Cooperativa del Sur', 1000, '2026-12-24', 'Transferencia', '', { id: 'dm-902', verified: false, nota: 'Transferencia informada; falta confirmar acreditación.' })
);

let kindSeq = 0;
function kind(campaignId, donor, date, items, extra = {}) {
  kindSeq += 1;
  const anonymous = Boolean(extra.anonymous);
  return {
    id: extra.id || 'de-' + String(kindSeq).padStart(3, '0'),
    campaignId,
    donor: anonymous ? 'Anónimo' : donor,
    anonymous,
    date,
    origin: extra.origin || '',
    message: anonymous ? '' : (extra.message || ''),
    items,
    verified: extra.verified !== false
  };
}

// Donaciones en especie verificadas · datos de demostración.
export const IN_KIND_DONATIONS = [
  kind('manabi-agua', 'Vecinos de Manta', '2026-12-08', [
    { name: 'Agua (1 L)', qty: 1200, unit: 'botellas' },
    { name: 'Kits de higiene', qty: 80, unit: 'kits' },
    { name: 'Frazadas', qty: 40, unit: 'unidades' }
  ], { origin: 'Manta', message: 'Juntamos entre varias cuadras.' }),
  kind('manabi-agua', 'Grupo Universitario ULEAM', '2026-12-12', [
    { name: 'Agua (1 L)', qty: 800, unit: 'botellas' },
    { name: 'Alimentos no perecibles', qty: 250, unit: 'kg' },
    { name: 'Kits de higiene', qty: 100, unit: 'kits' }
  ], { origin: 'Manta', message: 'Campaña de acopio en el campus.' }),
  kind('manabi-agua', 'Café de la esquina', '2026-12-15', [
    { name: 'Alimentos no perecibles', qty: 120, unit: 'kg' },
    { name: 'Kits de higiene', qty: 20, unit: 'kits' }
  ], { origin: 'Portoviejo' }),
  kind('manabi-agua', 'Anónimo', '2026-12-17', [
    { name: 'Agua (1 L)', qty: 600, unit: 'botellas' },
    { name: 'Frazadas', qty: 50, unit: 'unidades' }
  ], { anonymous: true, origin: 'Manta' }),
  kind('manabi-agua', 'Familias del sector El Espinal', '2026-12-20', [
    { name: 'Agua (1 L)', qty: 1000, unit: 'botellas' },
    { name: 'Alimentos no perecibles', qty: 450, unit: 'kg' },
    { name: 'Kits de higiene', qty: 180, unit: 'kits' },
    { name: 'Frazadas', qty: 70, unit: 'unidades' }
  ], { origin: 'Jipijapa', message: 'Organizamos la colecta casa por casa.' }),

  kind('esmeraldas-abrigo', 'Colectivo La Tola', '2026-12-09', [
    { name: 'Arroz', qty: 300, unit: 'kg' },
    { name: 'Aceite', qty: 80, unit: 'litros' },
    { name: 'Kits de abrigo', qty: 50, unit: 'kits' },
    { name: 'Agua (1 L)', qty: 300, unit: 'botellas' }
  ], { origin: 'La Tola', message: 'Recolectado en la comunidad.' }),
  kind('esmeraldas-abrigo', 'Mujeres del río', '2026-12-14', [
    { name: 'Arroz', qty: 200, unit: 'kg' },
    { name: 'Aceite', qty: 100, unit: 'litros' },
    { name: 'Kits de abrigo', qty: 40, unit: 'kits' },
    { name: 'Agua (1 L)', qty: 400, unit: 'botellas' }
  ], { origin: 'Río Verde' }),
  kind('esmeraldas-abrigo', 'Anónimo', '2026-12-19', [
    { name: 'Arroz', qty: 250, unit: 'kg' },
    { name: 'Aceite', qty: 60, unit: 'litros' },
    { name: 'Kits de abrigo', qty: 30, unit: 'kits' },
    { name: 'Agua (1 L)', qty: 300, unit: 'botellas' }
  ], { anonymous: true }),
  kind('esmeraldas-abrigo', 'Estudiantes U. del Pacífico', '2026-12-22', [
    { name: 'Arroz', qty: 150, unit: 'kg' },
    { name: 'Aceite', qty: 40, unit: 'litros' },
    { name: 'Kits de abrigo', qty: 60, unit: 'kits' },
    { name: 'Agua (1 L)', qty: 200, unit: 'botellas' }
  ], { origin: 'Esmeraldas', message: 'Feria solidaria de fin de semestre.' }),

  kind('guayas-kits', 'Red de Colegios del Litoral', '2026-12-10', [
    { name: 'Alimentos no perecibles', qty: 800, unit: 'kg' },
    { name: 'Kits de aseo', qty: 260, unit: 'kits' },
    { name: 'Leche en polvo', qty: 60, unit: 'kg' },
    { name: 'Pañales', qty: 80, unit: 'paquetes' }
  ], { origin: 'Guayaquil', message: 'Sumamos a estudiantes, familias y docentes.' }),
  kind('guayas-kits', 'Vecinos de Sauces 9', '2026-12-14', [
    { name: 'Alimentos no perecibles', qty: 500, unit: 'kg' },
    { name: 'Kits de aseo', qty: 200, unit: 'kits' },
    { name: 'Leche en polvo', qty: 50, unit: 'kg' },
    { name: 'Pañales', qty: 60, unit: 'paquetes' }
  ], { origin: 'Guayaquil' }),
  kind('guayas-kits', 'Empresa Andina de Alimentos', '2026-12-17', [
    { name: 'Alimentos no perecibles', qty: 600, unit: 'kg' },
    { name: 'Leche en polvo', qty: 40, unit: 'kg' },
    { name: 'Pañales', qty: 50, unit: 'paquetes' }
  ], { origin: 'Durán', message: 'Aporte de nuestra bodega solidaria.' }),
  kind('guayas-kits', 'Anónimo', '2026-12-21', [
    { name: 'Alimentos no perecibles', qty: 500, unit: 'kg' },
    { name: 'Kits de aseo', qty: 540, unit: 'kits' },
    { name: 'Leche en polvo', qty: 30, unit: 'kg' },
    { name: 'Pañales', qty: 50, unit: 'paquetes' }
  ], { anonymous: true }),

  kind('el-oro-salud', 'Taller La Perla', '2026-12-11', [
    { name: 'Botiquines', qty: 70, unit: 'kits' },
    { name: 'Suero oral', qty: 200, unit: 'sobres' },
    { name: 'Agua (1 L)', qty: 300, unit: 'botellas' },
    { name: 'Frazadas', qty: 30, unit: 'unidades' }
  ], { origin: 'Machala', message: 'Abrimos el taller como punto de acopio.' }),
  kind('el-oro-salud', 'Comité de usuarias de La Peaña', '2026-12-18', [
    { name: 'Botiquines', qty: 80, unit: 'kits' },
    { name: 'Suero oral', qty: 250, unit: 'sobres' },
    { name: 'Agua (1 L)', qty: 300, unit: 'botellas' },
    { name: 'Frazadas', qty: 30, unit: 'unidades' }
  ], { origin: 'La Peaña' }),
  kind('el-oro-salud', 'Anónimo', '2026-12-22', [
    { name: 'Botiquines', qty: 50, unit: 'kits' },
    { name: 'Suero oral', qty: 150, unit: 'sobres' },
    { name: 'Agua (1 L)', qty: 200, unit: 'botellas' },
    { name: 'Frazadas', qty: 20, unit: 'unidades' }
  ], { anonymous: true })
];

// Salidas de dinero verificadas: solo estas alimentan el total "entregado".
let outSeq = 0;
function out(campaignId, date, title, description, amount, destination, evidence, extra = {}) {
  outSeq += 1;
  return {
    id: extra.id || 'md-' + String(outSeq).padStart(3, '0'),
    campaignId,
    date,
    title,
    description,
    amount,
    destination,
    evidence: Object.assign({ ref: 'EVI-' + String(outSeq).padStart(3, '0'), tipo: 'Factura + acta de recepción', resumen: 'Documento revisado por el equipo de la campaña.' }, evidence || {}),
    verified: extra.verified !== false,
    nota: extra.nota || ''
  };
}

export const MONEY_DELIVERIES = [
  out('manabi-agua', '2026-12-18', '1.200 kits de agua segura', 'Botellas de un litro, cloro y material informativo para familias de Colinas del Tesoro.', 4200, 'Portoviejo · Colinas del Tesoro', { ref: 'EVI-001', tipo: 'Factura + acta de entrega', resumen: 'Factura de demostración y acta firmada por el comité comunitario.' }),
  out('manabi-agua', '2026-12-21', 'Instalación de 6 tanques comunitarios', 'Compra e instalación de tanques de 2.500 litros en espacios comunitarios.', 2160, 'Montecristi · La Pila', { ref: 'EVI-002', tipo: 'Factura + registro fotográfico', resumen: 'Seis tanques instalados y rotulados con el número de lote.' }),
  out('manabi-agua', '2026-12-22', 'Logística de distribución', 'Alquiler de camioneta y combustible para dos rutas de entrega.', 1500, 'Ruta Portoviejo–Jipijapa', { ref: 'EVI-003', tipo: 'Factura de servicio', resumen: 'Factura de transporte y hoja de ruta con firmas de recepción.' }),

  out('esmeraldas-abrigo', '2026-12-16', '450 raciones de alimentos', 'Compra local de arroz, aceite, granos y enlatados para despensas familiares.', 2250, 'Esmeraldas · Timbiré', { ref: 'EVI-004', tipo: 'Factura + acta de entrega', resumen: 'Compra a proveedores locales y acta con conteo por familia.' }),
  out('esmeraldas-abrigo', '2026-12-20', '180 kits de abrigo', 'Cobijas, ponchos impermeables y fundas protectoras para comunidades ribereñas.', 2430, 'Río Verde · Cañaveral', { ref: 'EVI-005', tipo: 'Factura + acta de entrega', resumen: 'Kits armados y entregados casa por casa con el comité de la comunidad.' }),
  out('esmeraldas-abrigo', '2026-12-22', 'Transporte fluvial y distribución', 'Combustible y alquiler de embarcaciones para llegar a Timbiré y Río Verde.', 950, 'Ruta La Tola–Timbiré', { ref: 'EVI-006', tipo: 'Recibo de servicio', resumen: 'Recibo de combustible y registro de salida de las embarcaciones.' }),

  out('guayas-kits', '2026-12-17', '1.000 kits de aseo', 'Jabón, pasta dental, cepillos, toallas sanitarias y papel higiénico.', 5000, 'Guayaquil · Bastión Popular', { ref: 'EVI-007', tipo: 'Factura + acta de entrega', resumen: 'Compra por lotes y recepción firmada por el comité del refugio.' }),
  out('guayas-kits', '2026-12-20', '2.500 kg de alimentos', 'Arroz, azúcar, aceite, lentejas y atún para las cocinas comunitarias.', 3600, 'Durán · El Recreo', { ref: 'EVI-008', tipo: 'Factura + acta de entrega', resumen: 'Detalle de productos y pesaje al momento de la recepción.' }),
  out('guayas-kits', '2026-12-23', 'Alquiler de camión y logística', 'Camión de 8 toneladas y combustible para dos viajes de distribución.', 1620, 'Ruta Guayaquil–Durán', { ref: 'EVI-009', tipo: 'Factura de servicio', resumen: 'Factura de transporte y registro de entregas por parada.' }),

  out('el-oro-salud', '2026-12-19', 'Jornada de salud y medicinas', 'Atención de 120 personas y compra de medicinas para afecciones respiratorias.', 2100, 'Machala · El Cambio', { ref: 'EVI-010', tipo: 'Factura + registro de atención', resumen: 'Resumen de atenciones sin datos personales y factura de farmacia.' }),
  out('el-oro-salud', '2026-12-21', '45 kits de hidratación', 'Suero oral, sales de rehidratación y agua para familias con niños pequeños.', 920, 'Santa Rosa · La Avanzada', { ref: 'EVI-011', tipo: 'Factura + acta de entrega', resumen: 'Entrega verificada por la promotora comunitaria de salud.' }),
  out('el-oro-salud', '2026-12-23', 'Combustible para brigada móvil', 'Combustible para tres salidas de la unidad móvil a comunidades rurales.', 700, 'Ruta Machala–La Peaña', { ref: 'EVI-012', tipo: 'Recibo de combustible', resumen: 'Tres recibos numerados y bitácora de recorrido.' })
];

MONEY_DELIVERIES.push(
  out('manabi-agua', '2026-12-24', 'Reposición de filtros comunitarios', 'Compra de filtros de repuesto para los tanques instalados en La Pila.', 1200, 'Jipijapa · San Pedro', { ref: 'EVI-P01', resumen: 'Factura recibida; pendiente de confirmar la entrega.' }, { id: 'md-901', verified: false, nota: 'Factura recibida; pendiente de confirmar la entrega.' }),
  out('esmeraldas-abrigo', '2026-12-24', 'Raciones para comunidades ribereñas', 'Compra de alimentos para una nueva ruta fluvial.', 1800, 'Borbón', { ref: 'EVI-P02', resumen: 'Cotización y transferencia; falta acta de recepción.' }, { id: 'md-902', verified: false, nota: 'Cotización y transferencia; falta acta de recepción.' }),
  out('guayas-kits', '2026-12-24', 'Pañales y leche para refugios temporales', 'Reposición de leche en polvo y pañales para dos refugios.', 2400, 'Guayaquil · sector norte', { ref: 'EVI-P03', resumen: 'Compra realizada; entrega programada para el 27 de diciembre.' }, { id: 'md-903', verified: false, nota: 'Compra realizada; entrega programada para el 27 de diciembre.' })
);

let outKindSeq = 0;
function kindOut(campaignId, date, title, destination, items, evidence, extra = {}) {
  outKindSeq += 1;
  return {
    id: extra.id || 'kd-' + String(outKindSeq).padStart(3, '0'),
    campaignId,
    date,
    title,
    destination,
    items,
    evidence: Object.assign({ ref: 'EVI-K' + String(outKindSeq).padStart(2, '0'), tipo: 'Acta de entrega', resumen: 'Conteo por bulto firmado por la persona receptora.' }, evidence || {}),
    verified: extra.verified !== false
  };
}

export const IN_KIND_DELIVERIES = [
  kindOut('manabi-agua', '2026-12-18', 'Jornada de entrega · Colinas del Tesoro', 'Portoviejo · Colinas del Tesoro', [
    { name: 'Agua (1 L)', qty: 800, unit: 'botellas' },
    { name: 'Kits de higiene', qty: 100, unit: 'kits' },
    { name: 'Alimentos no perecibles', qty: 200, unit: 'kg' }
  ], { ref: 'EVI-K01', resumen: 'Recibido por el comité de familias del sector. Incluye conteo por bulto.' }),
  kindOut('manabi-agua', '2026-12-21', 'Entrega en La Pila', 'Montecristi · La Pila', [
    { name: 'Agua (1 L)', qty: 600, unit: 'botellas' },
    { name: 'Kits de higiene', qty: 80, unit: 'kits' },
    { name: 'Frazadas', qty: 60, unit: 'unidades' },
    { name: 'Alimentos no perecibles', qty: 200, unit: 'kg' }
  ], { ref: 'EVI-K02', resumen: 'Conteo validado por dos representantes comunitarias.' }),
  kindOut('manabi-agua', '2026-12-23', 'Ruta comunitaria Jipijapa', 'Jipijapa · San Pedro', [
    { name: 'Agua (1 L)', qty: 1000, unit: 'botellas' },
    { name: 'Kits de higiene', qty: 130, unit: 'kits' },
    { name: 'Frazadas', qty: 40, unit: 'unidades' },
    { name: 'Alimentos no perecibles', qty: 250, unit: 'kg' }
  ], { ref: 'EVI-K03', resumen: 'Acta con firmas y registro fotográfico de la entrega.' }),

  kindOut('esmeraldas-abrigo', '2026-12-16', 'Entrega en Timbiré', 'Esmeraldas · Timbiré', [
    { name: 'Arroz', qty: 300, unit: 'kg' },
    { name: 'Aceite', qty: 100, unit: 'litros' },
    { name: 'Kits de abrigo', qty: 60, unit: 'kits' },
    { name: 'Agua (1 L)', qty: 400, unit: 'botellas' }
  ], { ref: 'EVI-K04', resumen: 'Entrega realizada en la casa comunal; acta firmada por la directiva.' }),
  kindOut('esmeraldas-abrigo', '2026-12-22', 'Ruta fluvial a Río Verde', 'Río Verde · Cañaveral', [
    { name: 'Arroz', qty: 300, unit: 'kg' },
    { name: 'Aceite', qty: 110, unit: 'litros' },
    { name: 'Kits de abrigo', qty: 70, unit: 'kits' },
    { name: 'Agua (1 L)', qty: 500, unit: 'botellas' }
  ], { ref: 'EVI-K05', resumen: 'Registro de salida y acta de recepción en el muelle comunitario.' }),

  kindOut('guayas-kits', '2026-12-19', 'Entrega en Bastión Popular', 'Guayaquil · Bastión Popular', [
    { name: 'Alimentos no perecibles', qty: 800, unit: 'kg' },
    { name: 'Kits de aseo', qty: 300, unit: 'kits' },
    { name: 'Leche en polvo', qty: 50, unit: 'kg' },
    { name: 'Pañales', qty: 80, unit: 'paquetes' }
  ], { ref: 'EVI-K06', resumen: 'Recepción del comité del refugio con conteo de cada kit.' }),
  kindOut('guayas-kits', '2026-12-23', 'Jornada en El Recreo', 'Durán · El Recreo', [
    { name: 'Alimentos no perecibles', qty: 1000, unit: 'kg' },
    { name: 'Kits de aseo', qty: 400, unit: 'kits' },
    { name: 'Leche en polvo', qty: 70, unit: 'kg' },
    { name: 'Pañales', qty: 100, unit: 'paquetes' }
  ], { ref: 'EVI-K07', resumen: 'Dos actas por bloque de viviendas y foto del lote completo.' }),

  kindOut('el-oro-salud', '2026-12-20', 'Entrega en El Cambio', 'Machala · El Cambio', [
    { name: 'Botiquines', qty: 60, unit: 'kits' },
    { name: 'Suero oral', qty: 250, unit: 'sobres' },
    { name: 'Agua (1 L)', qty: 250, unit: 'botellas' },
    { name: 'Frazadas', qty: 30, unit: 'unidades' }
  ], { ref: 'EVI-K08', resumen: 'Entrega a la brigada de salud; consta la persona responsable.' }),
  kindOut('el-oro-salud', '2026-12-23', 'Ruta a La Avanzada', 'Santa Rosa · La Avanzada', [
    { name: 'Botiquines', qty: 60, unit: 'kits' },
    { name: 'Suero oral', qty: 200, unit: 'sobres' },
    { name: 'Agua (1 L)', qty: 250, unit: 'botellas' }
  ], { ref: 'EVI-K09', resumen: 'Acta de la promotora de salud y registro de la unidad móvil.' })
];

export const seedDb = {
  version: SEED_VERSION,
  campaigns: CAMPAIGNS,
  organizations: ORGANIZATIONS,
  moneyDonations: MONEY_DONATIONS,
  inKindDonations: IN_KIND_DONATIONS,
  moneyDeliveries: MONEY_DELIVERIES,
  inKindDeliveries: IN_KIND_DELIVERIES
};
