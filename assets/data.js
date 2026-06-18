// data.js v4 — Cajas de operaciones separadas por lista

const INITIAL_CLASSES = [

  // ── INTERFACES ──
  { id:1, x:520, y:40, palette:'interface', name:'Contrateable', stereotype:'<<interface>>',
    attrs:[],
    methods:['+ contratar(): void','+ renovarContrato(): void'] },
  { id:2, x:1020, y:40, palette:'interface', name:'Estadistico', stereotype:'<<interface>>',
    attrs:[],
    methods:['+ calcularRendimiento(): double','+ getResumen(): String'] },
  { id:3, x:1520, y:40, palette:'interface', name:'Programable', stereotype:'<<interface>>',
    attrs:[],
    methods:['+ programar(): void','+ cancelar(): void','+ getEstado(): String'] },

  // ── ABSTRACTAS ──
  { id:4, x:40, y:320, palette:'abstract', name:'Persona', stereotype:'<<abstract>>',
    attrs:['# nombre: String','# apellido: String','# edad: int','# nacionalidad: String'],
    methods:['+ registrarDatos(): void {abstract}','+ mostrarDatos(): void {abstract}','// getters y setters'] },
  { id:5, x:1820, y:320, palette:'abstract', name:'EstadisticaBase', stereotype:'<<abstract>>',
    attrs:['# goles: int','# asistencias: int','# tarjetasAmarillas: int','# tarjetasRojas: int','# partidosJugados: int'],
    methods:['+ registrarEstadistica(): void {abstract}','+ mostrarEstadistica(): void {abstract}','+ calcularRendimiento(): double {abstract}','// getters y setters'] },

  // ── CLASES PRINCIPALES ──
  { id:6, x:520, y:320, palette:'teal', name:'Club', stereotype:'',
    attrs:['- nombre: String','- ciudad: String','- estadio: String','- presupuesto: double','- jugadores: ArrayList<Jugador>'],
    methods:['+ registrarDatos(): void','+ mostrarDatos(): void','+ agregarJugador(): void','+ eliminarJugador(): void','// getters y setters'] },
  { id:8, x:1520, y:320, palette:'teal', name:'Partido', stereotype:'',
    attrs:['- local: Club','- visitante: Club','- fecha: String','- golesLocal: int','- golesVisitante: int','- estado: String'],
    methods:['+ registrarDatos(): void','+ mostrarDatos(): void','+ registrarResultado(): void','+ programar(): void','+ cancelar(): void','+ getEstado(): String','// getters y setters'] },

  // ── SUBCLASES ──
  { id:9,  x:40,  y:760, palette:'concrete', name:'Jugador', stereotype:'',
    attrs:['- posicion: String','- dorsal: int','- salario: double'],
    methods:['+ registrarDatos(): void','+ mostrarDatos(): void','+ contratar(): void','+ renovarContrato(): void','+ buscarPorPosicion(): void','+ buscarPorDorsal(): void','// getters y setters'] },
  { id:10, x:440, y:760, palette:'concrete', name:'Tecnico', stereotype:'',
    attrs:['- formacion: String','- salario: double','- aniosExperiencia: int'],
    methods:['+ registrarDatos(): void','+ mostrarDatos(): void','+ contratar(): void','+ renovarContrato(): void','+ buscarPorFormacion(): void','// getters y setters'] },
  { id:11, x:840, y:760, palette:'concrete', name:'Arbitro', stereotype:'',
    attrs:['- categoria: String','- licencia: String'],
    methods:['+ registrarDatos(): void','+ mostrarDatos(): void','+ asignarPartido(): void','+ buscarPorCategoria(): void','// getters y setters'] },
  { id:12, x:1300, y:760, palette:'concrete', name:'EstJugador', stereotype:'',
    attrs:['- pasesClave: int','- duelosGanados: int','- minutosJugados: int'],
    methods:['+ registrarEstadistica(): void','+ mostrarEstadistica(): void','+ calcularRendimiento(): double','+ buscarPorGoles(): void','// getters y setters'] },
  { id:13, x:1760, y:760, palette:'concrete', name:'TablaPosiciones', stereotype:'',
    attrs:['- club: Club','- posicion: int','- puntos: int','- ganados: int','- perdidos: int','- empatados: int','- diferenciaGoles: int'],
    methods:['+ registrarDatos(): void','+ mostrarDatos(): void','+ sumarVictoria(): void','+ sumarEmpate(): void','+ sumarDerrota(): void','// getters y setters'] },

  // ── OPERACIONES POR LISTA ──
  { id:20, x:40,  y:1180, palette:'orange', name:'OperacionesJugador', stereotype:'',
    attrs:['- listaJugadores: ArrayList<Jugador>'],
    methods:['+ registrarJugador(): void','+ mostrarJugadores(): void','+ buscarJugador(): void','+ buscarPorPosicion(): void','+ buscarPorDorsal(): void','+ eliminarJugador(): void'] },
  { id:21, x:380, y:1180, palette:'orange', name:'OperacionesTecnico', stereotype:'',
    attrs:['- listaTecnicos: ArrayList<Tecnico>'],
    methods:['+ registrarTecnico(): void','+ mostrarTecnicos(): void','+ buscarTecnico(): void','+ buscarPorFormacion(): void'] },
  { id:22, x:720, y:1180, palette:'orange', name:'OperacionesArbitro', stereotype:'',
    attrs:['- listaArbitros: ArrayList<Arbitro>'],
    methods:['+ registrarArbitro(): void','+ mostrarArbitros(): void','+ buscarArbitro(): void','+ buscarPorCategoria(): void','+ asignarArbitro(): void'] },
  { id:23, x:1060, y:1180, palette:'orange', name:'OperacionesPartido', stereotype:'',
    attrs:['- listaPartidos: ArrayList<Partido>'],
    methods:['+ registrarPartido(): void','+ mostrarPartidos(): void','+ registrarResultado(): void','+ programarPartido(): void','+ cancelarPartido(): void'] },
  { id:24, x:1400, y:1180, palette:'orange', name:'OperacionesClub', stereotype:'',
    attrs:['- listaClubes: ArrayList<Club>'],
    methods:['+ registrarClub(): void','+ mostrarClubes(): void','+ agregarJugadorClub(): void','+ eliminarJugadorClub(): void'] },

  // ── CAJA CENTRAL — une todas las operaciones ──
  { id:25, x:680, y:1480, palette:'red', name:'OperacionesLiga', stereotype:'',
    attrs:['- opJugador: OperacionesJugador','- opTecnico: OperacionesTecnico','- opArbitro: OperacionesArbitro','- opPartido: OperacionesPartido','- opClub: OperacionesClub'],
    methods:['+ mostrarMenu(): void','+ ejecutarOpcion(): void'] },
];

const INITIAL_RELATIONS = [
  // Herencia
  { id:'r1', from:9,  to:4, type:'herencia' },
  { id:'r2', from:10, to:4, type:'herencia' },
  { id:'r3', from:11, to:4, type:'herencia' },
  { id:'r4', from:12, to:5, type:'herencia' },
  // Implementa
  { id:'r5', from:9,  to:1, type:'implementa' },
  { id:'r6', from:10, to:1, type:'implementa' },
  { id:'r7', from:8,  to:3, type:'implementa' },
  { id:'r8', from:5,  to:2, type:'implementa' },
  // Composición
  { id:'r11', from:6, to:9,  type:'composicion', label:'1..*' },
  { id:'r12', from:9, to:12, type:'composicion', label:'1'   },
  // Asociación
  { id:'r14', from:11, to:8, type:'asociacion' },
  { id:'r15', from:13, to:6, type:'asociacion' },
  // Operaciones → sus clases
  { id:'r20', from:20, to:9,  type:'asociacion' },
  { id:'r21', from:21, to:10, type:'asociacion' },
  { id:'r22', from:22, to:11, type:'asociacion' },
  { id:'r23', from:23, to:8,  type:'asociacion' },
  { id:'r24', from:24, to:6,  type:'asociacion' },
  // OperacionesLiga → cada Operaciones
  { id:'r30', from:25, to:20, type:'asociacion' },
  { id:'r31', from:25, to:21, type:'asociacion' },
  { id:'r32', from:25, to:22, type:'asociacion' },
  { id:'r33', from:25, to:23, type:'asociacion' },
  { id:'r34', from:25, to:24, type:'asociacion' },
];
