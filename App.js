import { useEffect, useMemo, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  LinearTransition,
} from 'react-native-reanimated';
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

// Clave con la que se guardan las tareas en el teléfono
const CLAVE_ALMACEN = '@practica_tareas';

const FILTROS = [
  { clave: 'todas', etiqueta: 'Todas' },
  { clave: 'pendientes', etiqueta: 'Pendientes' },
  { clave: 'hechas', etiqueta: 'Hechas' },
];

// Mensaje de lista vacía según el filtro activo
const MENSAJE_VACIO = {
  todas: { titulo: 'Aún no hay tareas', ayuda: 'Escribe una arriba para empezar' },
  pendientes: { titulo: 'Nada pendiente', ayuda: 'Terminaste todo por ahora' },
  hechas: { titulo: 'Nada completado', ayuda: 'Marca una tarea para verla aquí' },
};

export default function App() {
  return (
    <SafeAreaProvider>
      <ListaDeTareas />
    </SafeAreaProvider>
  );
}

function ListaDeTareas() {
  const esquema = useColorScheme();
  const oscuro = esquema === 'dark';
  const c = oscuro ? COLORES.oscuro : COLORES.claro;
  const insets = useSafeAreaInsets();

  // Texto que se está escribiendo en el input
  const [texto, setTexto] = useState('');
  // Lista de tareas: { id, titulo, hecha }
  const [tareas, setTareas] = useState([]);
  // Filtro activo: 'todas' | 'pendientes' | 'hechas'
  const [filtro, setFiltro] = useState('todas');
  // Evita pintar la lista (y sobrescribir lo guardado) antes de leer el almacén
  const [cargando, setCargando] = useState(true);

  // Al abrir la app, recuperamos las tareas guardadas
  useEffect(() => {
    const cargar = async () => {
      try {
        const guardado = await AsyncStorage.getItem(CLAVE_ALMACEN);
        if (guardado !== null) setTareas(JSON.parse(guardado));
      } catch (error) {
        // Si el almacén falla, arrancamos con la lista vacía
        console.warn('No se pudieron cargar las tareas:', error);
      } finally {
        setCargando(false);
      }
    };
    cargar();
  }, []);

  // Cada cambio en la lista se guarda en el teléfono
  useEffect(() => {
    if (cargando) return;
    AsyncStorage.setItem(CLAVE_ALMACEN, JSON.stringify(tareas)).catch((error) =>
      console.warn('No se pudieron guardar las tareas:', error)
    );
  }, [tareas, cargando]);

  const agregarTarea = () => {
    const titulo = texto.trim();
    if (titulo === '') return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setTareas([{ id: Date.now().toString(), titulo, hecha: false }, ...tareas]);
    setTexto('');
  };

  const alternarTarea = (id) => {
    const tarea = tareas.find((t) => t.id === id);
    // Vibración más marcada al completar que al desmarcar
    Haptics.impactAsync(
      tarea?.hecha
        ? Haptics.ImpactFeedbackStyle.Light
        : Haptics.ImpactFeedbackStyle.Medium
    );
    setTareas(tareas.map((t) => (t.id === id ? { ...t, hecha: !t.hecha } : t)));
  };

  const borrarTarea = (id) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    setTareas(tareas.filter((t) => t.id !== id));
  };

  const cambiarFiltro = (clave) => {
    Haptics.selectionAsync();
    setFiltro(clave);
  };

  const completadas = tareas.filter((t) => t.hecha).length;
  const total = tareas.length;
  const progreso = total === 0 ? 0 : completadas / total;

  const visibles = useMemo(() => {
    if (filtro === 'pendientes') return tareas.filter((t) => !t.hecha);
    if (filtro === 'hechas') return tareas.filter((t) => t.hecha);
    return tareas;
  }, [tareas, filtro]);

  const puedeAgregar = texto.trim() !== '';

  const renderTarea = ({ item }) => (
    <Animated.View
      entering={FadeInDown.springify().damping(16)}
      exiting={FadeOut.duration(180)}
      layout={LinearTransition.springify().damping(18)}
      style={[s.tarea, { backgroundColor: c.tarjeta, borderColor: c.borde }]}
    >
      <Pressable
        onPress={() => alternarTarea(item.id)}
        style={({ pressed }) => [s.zonaTexto, pressed && s.presionado]}
        hitSlop={6}
      >
        <View
          style={[
            s.check,
            { borderColor: c.bordeFuerte },
            item.hecha && { backgroundColor: c.acento, borderColor: c.acento },
          ]}
        >
          {item.hecha && (
            <Animated.Text entering={FadeIn.duration(150)} style={s.checkMarca}>
              ✓
            </Animated.Text>
          )}
        </View>

        <Text
          style={[
            s.titulo,
            { color: c.texto },
            item.hecha && { color: c.tenue, textDecorationLine: 'line-through' },
          ]}
        >
          {item.titulo}
        </Text>
      </Pressable>

      <Pressable
        onPress={() => borrarTarea(item.id)}
        style={({ pressed }) => [
          s.borrar,
          { backgroundColor: pressed ? c.peligroSuave : 'transparent' },
        ]}
        hitSlop={6}
      >
        <Text style={[s.borrarTexto, { color: c.peligro }]}>✕</Text>
      </Pressable>
    </Animated.View>
  );

  const vacio = MENSAJE_VACIO[filtro];

  return (
    <View style={[s.pantalla, { backgroundColor: c.fondo, paddingTop: insets.top }]}>
      <StatusBar style={oscuro ? 'light' : 'dark'} />

      <View style={s.contenido}>
        <Text style={[s.saludo, { color: c.tenue }]}>Hola 👋</Text>
        <Text style={[s.encabezado, { color: c.texto }]}>Mis tareas</Text>

        {/* Barra de progreso */}
        <View style={s.bloqueProgreso}>
          <View style={s.filaProgreso}>
            <Text style={[s.textoProgreso, { color: c.tenue }]}>
              {total === 0
                ? 'Sin tareas todavía'
                : `${completadas} de ${total} completadas`}
            </Text>
            {total > 0 && (
              <Text style={[s.porcentaje, { color: c.acento }]}>
                {Math.round(progreso * 100)}%
              </Text>
            )}
          </View>
          <View style={[s.pista, { backgroundColor: c.borde }]}>
            <Animated.View
              layout={LinearTransition.springify().damping(20)}
              style={[
                s.relleno,
                { backgroundColor: c.acento, width: `${progreso * 100}%` },
              ]}
            />
          </View>
        </View>

        {/* Formulario */}
        <View style={s.formulario}>
          <TextInput
            style={[
              s.input,
              { backgroundColor: c.tarjeta, borderColor: c.borde, color: c.texto },
            ]}
            placeholder="¿Qué hay que hacer?"
            placeholderTextColor={c.tenue}
            value={texto}
            onChangeText={setTexto}
            onSubmitEditing={agregarTarea}
            returnKeyType="done"
          />
          <Pressable
            onPress={agregarTarea}
            disabled={!puedeAgregar}
            style={({ pressed }) => [
              s.boton,
              { backgroundColor: puedeAgregar ? c.acento : c.borde },
              pressed && s.presionado,
            ]}
          >
            <Text
              style={[s.botonTexto, { color: puedeAgregar ? '#ffffff' : c.tenue }]}
            >
              Agregar
            </Text>
          </Pressable>
        </View>

        {/* Filtros */}
        <View style={s.filtros}>
          {FILTROS.map((f) => {
            const activo = filtro === f.clave;
            return (
              <Pressable
                key={f.clave}
                onPress={() => cambiarFiltro(f.clave)}
                style={({ pressed }) => [
                  s.chip,
                  {
                    backgroundColor: activo ? c.acento : c.tarjeta,
                    borderColor: activo ? c.acento : c.borde,
                  },
                  pressed && s.presionado,
                ]}
              >
                <Text
                  style={[s.chipTexto, { color: activo ? '#ffffff' : c.tenue }]}
                >
                  {f.etiqueta}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Lista (no se pinta hasta leer lo guardado, para no mostrar el vacío en falso) */}
        {!cargando && (
          <FlatList
            data={visibles}
            keyExtractor={(item) => item.id}
            renderItem={renderTarea}
            contentContainerStyle={[
              s.lista,
              { paddingBottom: insets.bottom + 32 },
              visibles.length === 0 && s.listaVacia,
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <Animated.View entering={FadeIn.duration(300)} style={s.vacio}>
                <View
                  style={[
                    s.iconoVacio,
                    { backgroundColor: c.tarjeta, borderColor: c.borde },
                  ]}
                >
                  <Text style={s.iconoVacioTexto}>📝</Text>
                </View>
                <Text style={[s.vacioTitulo, { color: c.texto }]}>
                  {vacio.titulo}
                </Text>
                <Text style={[s.vacioAyuda, { color: c.tenue }]}>{vacio.ayuda}</Text>
              </Animated.View>
            }
          />
        )}
      </View>
    </View>
  );
}

const COLORES = {
  claro: {
    fondo: '#f4f6f8',
    tarjeta: '#ffffff',
    texto: '#11181c',
    tenue: '#6b7280',
    borde: '#e4e7eb',
    bordeFuerte: '#c3c8ce',
    acento: '#2563eb',
    peligro: '#ef4444',
    peligroSuave: '#fee2e2',
  },
  oscuro: {
    fondo: '#0d1117',
    tarjeta: '#161b22',
    texto: '#e6edf3',
    tenue: '#8b949e',
    borde: '#262c34',
    bordeFuerte: '#3d444d',
    acento: '#3b82f6',
    peligro: '#f87171',
    peligroSuave: '#2d1618',
  },
};

const s = StyleSheet.create({
  pantalla: {
    flex: 1,
  },
  contenido: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  saludo: {
    fontSize: 15,
    fontWeight: '500',
  },
  encabezado: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginTop: 2,
  },
  bloqueProgreso: {
    marginTop: 18,
  },
  filaProgreso: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  textoProgreso: {
    fontSize: 13,
    fontWeight: '500',
  },
  porcentaje: {
    fontSize: 13,
    fontWeight: '700',
  },
  pista: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  relleno: {
    height: '100%',
    borderRadius: 3,
  },
  formulario: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 20,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 13,
    fontSize: 16,
  },
  boton: {
    borderRadius: 14,
    paddingHorizontal: 20,
    justifyContent: 'center',
  },
  botonTexto: {
    fontSize: 15,
    fontWeight: '700',
  },
  presionado: {
    opacity: 0.65,
  },
  filtros: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 16,
    marginBottom: 4,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipTexto: {
    fontSize: 13,
    fontWeight: '600',
  },
  lista: {
    paddingTop: 14,
  },
  listaVacia: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  tarea: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    paddingLeft: 14,
    paddingRight: 8,
    paddingVertical: 14,
    marginBottom: 10,
  },
  zonaTexto: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  check: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkMarca: {
    color: '#ffffff',
    fontSize: 13,
    lineHeight: 16,
    fontWeight: '800',
  },
  titulo: {
    flex: 1,
    fontSize: 16,
    lineHeight: 22,
  },
  borrar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  borrarTexto: {
    fontSize: 15,
    fontWeight: '700',
  },
  vacio: {
    alignItems: 'center',
    paddingBottom: 40,
  },
  iconoVacio: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  iconoVacioTexto: {
    fontSize: 30,
  },
  vacioTitulo: {
    fontSize: 18,
    fontWeight: '700',
  },
  vacioAyuda: {
    fontSize: 14,
    marginTop: 6,
  },
});
