import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Pressable,
  Modal, TextInput, Alert, FlatList, Animated,
} from 'react-native';
import { Button } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { getPartidoById } from '../../api/partidos';
import { getAlineacionesByPartido, createAlineacion, updateAlineacion } from '../../api/alineaciones';
import { getEventosByPartido, createEvento, deleteEvento } from '../../api/eventos';
import { getJugadoresByEquipo } from '../../api/jugadores';
import { useAuth } from '../../context/AuthContext';
import type { PartidosStackParamList } from '../../navigation/EntrenadorNavigator';

const NAVY = '#0D1B2A';
const GOLD = '#C9A84C';
const CARD = '#1A2D42';
const SIDEBAR = '#0A1628';
const TEXT = '#FFFFFF';
const TEXT2 = '#8899AA';
const GREEN = '#2ECC71';
const RED = '#E74C3C';
const ORANGE = '#F39C12';
const BLUE = '#3498DB';
const PURPLE = '#9B59B6';

type Props = NativeStackScreenProps<PartidosStackParamList, 'PartidoDetalle'>;
type Tab = 'eventos' | 'alineacion';

// ─── Animation helpers ────────────────────────────────────────

function FadeSlide({ delay = 0, fromY = 20, children, style }: { delay?: number; fromY?: number; children: React.ReactNode; style?: any }) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(fromY)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 350, delay, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: 0, duration: 350, delay, useNativeDriver: true }),
    ]).start();
  }, []);
  return <Animated.View style={[{ opacity, transform: [{ translateY }] }, style]}>{children}</Animated.View>;
}

function ScalePressable({ onPress, style, children }: { onPress: () => void; style?: any; children: React.ReactNode }) {
  const scale = useRef(new Animated.Value(1)).current;
  return (
    <Pressable
      onPressIn={() => Animated.spring(scale, { toValue: 0.95, useNativeDriver: true, speed: 50 }).start()}
      onPressOut={() => Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 50 }).start()}
      onPress={onPress}
    >
      <Animated.View style={[{ transform: [{ scale }] }, style]}>{children}</Animated.View>
    </Pressable>
  );
}

// ─────────────────────────────────────────────────────────────

const TIPO_EVENTO_LABELS: Record<string, { label: string; color: string; icon: string }> = {
  gol:             { label: 'Gol', color: GREEN, icon: 'football' },
  gol_penal:       { label: 'Gol penal', color: GREEN, icon: 'football' },
  gol_propio:      { label: 'Gol propio', color: RED, icon: 'football' },
  tarjeta_amarilla:{ label: 'Amarilla', color: ORANGE, icon: 'card' },
  tarjeta_roja:    { label: 'Roja', color: RED, icon: 'card' },
  doble_amarilla:  { label: '2ª Amarilla', color: ORANGE, icon: 'card' },
  cambio:          { label: 'Cambio', color: BLUE, icon: 'swap-horizontal' },
  lesion:          { label: 'Lesión', color: RED, icon: 'medkit' },
  penalti_fallado: { label: 'Penalti fallado', color: ORANGE, icon: 'close-circle' },
  otro:            { label: 'Otro', color: TEXT2, icon: 'ellipsis-horizontal' },
};

export default function PartidoDetalleScreen({ route }: Props) {
  const { partidoId } = route.params;
  const { user } = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>('eventos');
  const [showEventoModal, setShowEventoModal] = useState(false);
  const [showAlineacionModal, setShowAlineacionModal] = useState(false);

  const equipoId = user?.equipoId ?? 0;

  const { data: partido } = useQuery({ queryKey: ['partido', partidoId], queryFn: () => getPartidoById(partidoId) });
  const { data: eventos, refetch: refetchEventos } = useQuery({ queryKey: ['eventos', partidoId], queryFn: () => getEventosByPartido(partidoId) });
  const { data: alineacion, refetch: refetchAlineacion } = useQuery({ queryKey: ['alineacion', partidoId], queryFn: () => getAlineacionesByPartido(partidoId) });
  const { data: jugadores } = useQuery({ queryKey: ['jugadores', equipoId], queryFn: () => getJugadoresByEquipo(equipoId), enabled: !!equipoId });

  // Tab indicator animation
  const tabAnim = useRef(new Animated.Value(0)).current;

  function handleTabChange(newTab: Tab) {
    setTab(newTab);
    Animated.spring(tabAnim, { toValue: newTab === 'eventos' ? 0 : 1, useNativeDriver: false }).start();
  }

  const indicatorLeft = tabAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '50%'] });

  return (
    <View style={s.container}>
      {/* Header del partido */}
      {partido && (
        <View style={s.matchHeader}>
          <View style={s.matchScore}>
            <Text style={s.matchRival}>vs {partido.rival}</Text>
            {partido.resultado ? (
              <Text style={s.matchResult}>
                {partido.golesFavor ?? 0} - {partido.golesContra ?? 0}
              </Text>
            ) : (
              <Text style={s.matchDate}>
                {new Date(partido.fechaHora).toLocaleDateString('es-ES', { day: '2-digit', month: 'long', year: 'numeric' })}
              </Text>
            )}
          </View>
          <View style={s.matchMeta}>
            <Text style={s.matchMetaText}>{partido.tipo?.toUpperCase()}  ·  {partido.campo ?? '—'}</Text>
          </View>
        </View>
      )}

      {/* Tab selector */}
      <View style={s.tabContainer}>
        <View style={s.tabBar}>
          <Animated.View style={[s.tabIndicator, { left: indicatorLeft }]} />
          <TouchableOpacity style={s.tabBtn} onPress={() => handleTabChange('eventos')}>
            <Text style={[s.tabText, tab === 'eventos' && s.tabTextActive]}>
              <Ionicons name="flash-outline" size={13} /> Eventos
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.tabBtn} onPress={() => handleTabChange('alineacion')}>
            <Text style={[s.tabText, tab === 'alineacion' && s.tabTextActive]}>
              <Ionicons name="people-outline" size={13} /> Alineación
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Contenido */}
      {tab === 'eventos' && (
        <View style={{ flex: 1 }}>
          <EventosTab
            eventos={eventos ?? []}
            jugadores={jugadores ?? []}
            partidoId={partidoId}
            onAdd={() => setShowEventoModal(true)}
            onDelete={async (id: number) => {
              await deleteEvento(id);
              refetchEventos();
            }}
          />
        </View>
      )}
      {tab === 'alineacion' && (
        <View style={{ flex: 1 }}>
          <AlineacionTab
            alineacion={alineacion ?? []}
            jugadores={jugadores ?? []}
            partidoId={partidoId}
            onAdd={() => setShowAlineacionModal(true)}
            onRefresh={refetchAlineacion}
          />
        </View>
      )}

      {/* Modal Evento */}
      <EventoModal
        visible={showEventoModal}
        onClose={() => setShowEventoModal(false)}
        jugadores={jugadores ?? []}
        partidoId={partidoId}
        onSaved={() => { setShowEventoModal(false); refetchEventos(); }}
      />

      {/* Modal Alineación */}
      <AlineacionModal
        visible={showAlineacionModal}
        onClose={() => setShowAlineacionModal(false)}
        jugadores={jugadores ?? []}
        partidoId={partidoId}
        onSaved={() => { setShowAlineacionModal(false); refetchAlineacion(); }}
      />
    </View>
  );
}

// ─── EVENTOS TAB ───────────────────────────────────────────────
function EventosTab({ eventos, jugadores, partidoId, onAdd, onDelete }: any) {
  const sorted = [...eventos].sort((a, b) => a.minuto - b.minuto);
  return (
    <View style={{ flex: 1 }}>
      <View style={s.tabAction}>
        <Button mode="contained" onPress={onAdd} compact style={s.addBtn} labelStyle={{ fontSize: 12 }}>
          + Añadir Evento
        </Button>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        {sorted.length === 0 && <EmptyState icon="flash-outline" text="No hay eventos registrados" />}
        {sorted.map((ev: any) => {
          const config = TIPO_EVENTO_LABELS[ev.tipo] ?? { label: ev.tipo, color: TEXT2, icon: 'ellipsis-horizontal' };
          return (
            <View key={ev.id} style={s.eventoRow}>
              <View style={[s.eventoMinute, { backgroundColor: config.color + '22' }]}>
                <Text style={[s.eventoMinuteText, { color: config.color }]}>{ev.minuto}'</Text>
              </View>
              <View style={[s.eventoIcon, { backgroundColor: config.color + '22' }]}>
                <Ionicons name={config.icon as any} size={16} color={config.color} />
              </View>
              <View style={s.eventoInfo}>
                <Text style={s.eventoTipo}>{config.label}</Text>
                {ev.jugadorNombre && <Text style={s.eventoJugador}>{ev.jugadorNombre}</Text>}
                {ev.jugador2Nombre && <Text style={s.eventoJugador2}>↑ {ev.jugador2Nombre}</Text>}
                {ev.descripcion && <Text style={s.eventoDesc}>{ev.descripcion}</Text>}
              </View>
              <TouchableOpacity onPress={() => Alert.alert('Eliminar', '¿Eliminar este evento?', [
                { text: 'Cancelar', style: 'cancel' },
                { text: 'Eliminar', style: 'destructive', onPress: () => onDelete(ev.id) },
              ])}>
                <Ionicons name="trash-outline" size={16} color={RED} />
              </TouchableOpacity>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

// ─── ALINEACION TAB ───────────────────────────────────────────
function AlineacionTab({ alineacion, jugadores, partidoId, onAdd, onRefresh }: any) {
  return (
    <View style={{ flex: 1 }}>
      <View style={s.tabAction}>
        <Button mode="contained" onPress={onAdd} compact style={s.addBtn} labelStyle={{ fontSize: 12 }}>
          + Añadir Jugador
        </Button>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        {alineacion.length === 0 && <EmptyState icon="people-outline" text="No hay alineación registrada" />}
        {alineacion.map((al: any) => (
          <View key={al.id} style={s.alinRow}>
            <View style={s.alinDorsal}>
              <Text style={s.alinDorsalNum}>{al.dorsal ?? '—'}</Text>
            </View>
            <View style={s.alinInfo}>
              <Text style={s.alinName}>{al.jugadorNombre} {al.jugadorApellidos}</Text>
              <Text style={s.alinMeta}>{al.minutosJugados}' · {al.posicionPartido ?? '—'}</Text>
            </View>
            <View style={s.alinStats}>
              {al.goles > 0 && <StatPill value={al.goles} icon="football" color={GREEN} />}
              {al.asistencias > 0 && <StatPill value={al.asistencias} icon="git-branch-outline" color={BLUE} />}
              {al.tarjetasAmarillas > 0 && <StatPill value={al.tarjetasAmarillas} icon="card" color={ORANGE} />}
              {al.tarjetasRojas > 0 && <StatPill value={al.tarjetasRojas} icon="card" color={RED} />}
              {al.valoracion != null && (
                <View style={[s.valorPill, { backgroundColor: valorColor(al.valoracion) + '22' }]}>
                  <Text style={[s.valorNum, { color: valorColor(al.valoracion) }]}>{Number(al.valoracion).toFixed(1)}</Text>
                </View>
              )}
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

function StatPill({ value, icon, color }: { value: number; icon: string; color: string }) {
  return (
    <View style={[s.statPill, { backgroundColor: color + '22' }]}>
      <Ionicons name={icon as any} size={10} color={color} />
      <Text style={[s.statPillText, { color }]}>{value}</Text>
    </View>
  );
}

function valorColor(v: number) {
  if (v >= 8) return GREEN;
  if (v >= 6) return GOLD;
  return RED;
}

// ─── MODAL EVENTO ─────────────────────────────────────────────
function EventoModal({ visible, onClose, jugadores, partidoId, onSaved }: any) {
  const [minuto, setMinuto] = useState('');
  const [tipo, setTipo] = useState('gol');
  const [jugadorId, setJugadorId] = useState<number | null>(null);
  const [jugador2Id, setJugador2Id] = useState<number | null>(null);
  const [descripcion, setDescripcion] = useState('');

  async function handleSave() {
    if (!minuto) { Alert.alert('Error', 'Indica el minuto'); return; }
    try {
      await createEvento({ partidoId, minuto: parseInt(minuto), tipo, jugadorId: jugadorId ?? undefined, jugador2Id: jugador2Id ?? undefined, descripcion: descripcion || undefined });
      setMinuto(''); setTipo('gol'); setJugadorId(null); setJugador2Id(null); setDescripcion('');
      onSaved();
    } catch { Alert.alert('Error', 'No se pudo guardar el evento'); }
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={s.modal}>
        <View style={s.modalHeader}>
          <Text style={s.modalTitle}>Nuevo Evento</Text>
          <TouchableOpacity onPress={onClose}><Ionicons name="close" size={24} color={TEXT} /></TouchableOpacity>
        </View>
        <ScrollView style={s.modalBody}>
          <Label>Minuto</Label>
          <TextInput style={s.input} value={minuto} onChangeText={setMinuto} keyboardType="numeric" placeholderTextColor={TEXT2} placeholder="0" />

          <Label>Tipo de evento</Label>
          <View style={s.tipoGrid}>
            {Object.entries(TIPO_EVENTO_LABELS).map(([key, cfg]) => (
              <ScalePressable key={key} onPress={() => setTipo(key)}>
                <View style={[s.tipoBtn, tipo === key && { backgroundColor: cfg.color + '33', borderColor: cfg.color }]}>
                  <Ionicons name={cfg.icon as any} size={14} color={tipo === key ? cfg.color : TEXT2} />
                  <Text style={[s.tipoBtnText, tipo === key && { color: cfg.color }]}>{cfg.label}</Text>
                </View>
              </ScalePressable>
            ))}
          </View>

          <Label>Jugador principal</Label>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
            {jugadores.map((j: any) => (
              <TouchableOpacity
                key={j.id}
                style={[s.jugBtn, jugadorId === j.id && s.jugBtnActive]}
                onPress={() => setJugadorId(jugadorId === j.id ? null : j.id)}
              >
                <Text style={[s.jugBtnText, jugadorId === j.id && s.jugBtnTextActive]}>#{j.dorsal} {j.nombre}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {tipo === 'cambio' && (
            <>
              <Label>Jugador que entra</Label>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                {jugadores.map((j: any) => (
                  <TouchableOpacity
                    key={j.id}
                    style={[s.jugBtn, jugador2Id === j.id && s.jugBtnActive]}
                    onPress={() => setJugador2Id(jugador2Id === j.id ? null : j.id)}
                  >
                    <Text style={[s.jugBtnText, jugador2Id === j.id && s.jugBtnTextActive]}>#{j.dorsal} {j.nombre}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </>
          )}

          <Label>Descripción (opcional)</Label>
          <TextInput style={[s.input, { minHeight: 60 }]} value={descripcion} onChangeText={setDescripcion} multiline placeholderTextColor={TEXT2} placeholder="Descripción..." />
        </ScrollView>
        <View style={s.modalFooter}>
          <Button mode="contained" onPress={handleSave} style={{ flex: 1 }}>Guardar</Button>
        </View>
      </View>
    </Modal>
  );
}

// ─── MODAL ALINEACIÓN ─────────────────────────────────────────
function AlineacionModal({ visible, onClose, jugadores, partidoId, onSaved }: any) {
  const [jugadorId, setJugadorId] = useState<number | null>(null);
  const [minutoEntrada, setMinutoEntrada] = useState('0');
  const [minutoSalida, setMinutoSalida] = useState('90');
  const [posicion, setPosicion] = useState('');
  const [goles, setGoles] = useState('0');
  const [asistencias, setAsistencias] = useState('0');
  const [amarillas, setAmarillas] = useState('0');
  const [rojas, setRojas] = useState('0');
  const [valoracion, setValoracion] = useState('');
  const [nota, setNota] = useState('');

  async function handleSave() {
    if (!jugadorId) { Alert.alert('Error', 'Selecciona un jugador'); return; }
    try {
      await createAlineacion({
        partidoId, jugadorId,
        minutoEntrada: parseInt(minutoEntrada) || 0,
        minutoSalida: parseInt(minutoSalida) || 90,
        posicionPartido: posicion || undefined,
        goles: parseInt(goles) || 0,
        asistencias: parseInt(asistencias) || 0,
        tarjetasAmarillas: parseInt(amarillas) || 0,
        tarjetasRojas: parseInt(rojas) || 0,
        valoracion: parseFloat(valoracion) || undefined,
        notaEntrenador: nota || undefined,
      });
      onSaved();
    } catch { Alert.alert('Error', 'No se pudo guardar la alineación'); }
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={s.modal}>
        <View style={s.modalHeader}>
          <Text style={s.modalTitle}>Añadir Jugador</Text>
          <TouchableOpacity onPress={onClose}><Ionicons name="close" size={24} color={TEXT} /></TouchableOpacity>
        </View>
        <ScrollView style={s.modalBody}>
          <Label>Jugador</Label>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
            {jugadores.map((j: any) => (
              <TouchableOpacity
                key={j.id}
                style={[s.jugBtn, jugadorId === j.id && s.jugBtnActive]}
                onPress={() => setJugadorId(j.id)}
              >
                <Text style={[s.jugBtnText, jugadorId === j.id && s.jugBtnTextActive]}>#{j.dorsal} {j.nombre}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <View style={s.row}>
            <View style={{ flex: 1 }}>
              <Label>Min. entrada</Label>
              <TextInput style={s.input} value={minutoEntrada} onChangeText={setMinutoEntrada} keyboardType="numeric" placeholderTextColor={TEXT2} />
            </View>
            <View style={{ flex: 1, marginLeft: 8 }}>
              <Label>Min. salida</Label>
              <TextInput style={s.input} value={minutoSalida} onChangeText={setMinutoSalida} keyboardType="numeric" placeholderTextColor={TEXT2} />
            </View>
          </View>

          <Label>Posición</Label>
          <TextInput style={s.input} value={posicion} onChangeText={setPosicion} placeholderTextColor={TEXT2} placeholder="MC, DC, POR..." />

          <View style={s.row}>
            <View style={{ flex: 1 }}><Label>Goles</Label><TextInput style={s.input} value={goles} onChangeText={setGoles} keyboardType="numeric" placeholderTextColor={TEXT2} /></View>
            <View style={{ flex: 1, marginLeft: 8 }}><Label>Asist.</Label><TextInput style={s.input} value={asistencias} onChangeText={setAsistencias} keyboardType="numeric" placeholderTextColor={TEXT2} /></View>
            <View style={{ flex: 1, marginLeft: 8 }}><Label>Amari.</Label><TextInput style={s.input} value={amarillas} onChangeText={setAmarillas} keyboardType="numeric" placeholderTextColor={TEXT2} /></View>
            <View style={{ flex: 1, marginLeft: 8 }}><Label>Rojas</Label><TextInput style={s.input} value={rojas} onChangeText={setRojas} keyboardType="numeric" placeholderTextColor={TEXT2} /></View>
          </View>

          <Label>Valoración (0–10)</Label>
          <TextInput style={s.input} value={valoracion} onChangeText={setValoracion} keyboardType="decimal-pad" placeholderTextColor={TEXT2} placeholder="7.5" />

          <Label>Nota del entrenador</Label>
          <TextInput style={[s.input, { minHeight: 60 }]} value={nota} onChangeText={setNota} multiline placeholderTextColor={TEXT2} placeholder="Observaciones..." />
        </ScrollView>
        <View style={s.modalFooter}>
          <Button mode="contained" onPress={handleSave} style={{ flex: 1 }}>Guardar</Button>
        </View>
      </View>
    </Modal>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <Text style={s.label}>{children}</Text>;
}

function EmptyState({ icon, text }: { icon: string; text: string }) {
  return (
    <View style={s.empty}>
      <Ionicons name={icon as any} size={36} color={TEXT2} />
      <Text style={s.emptyText}>{text}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: NAVY },
  matchHeader: { backgroundColor: SIDEBAR, padding: 16, borderBottomWidth: 1, borderBottomColor: '#1A2D42' },
  matchScore: { alignItems: 'center', marginBottom: 4 },
  matchRival: { fontSize: 18, fontWeight: '700', color: TEXT },
  matchResult: { fontSize: 28, fontWeight: '800', color: GOLD, marginTop: 4 },
  matchDate: { fontSize: 13, color: TEXT2, marginTop: 4 },
  matchMeta: { alignItems: 'center' },
  matchMetaText: { fontSize: 11, color: TEXT2 },
  tabContainer: { backgroundColor: SIDEBAR, paddingHorizontal: 16, paddingVertical: 10 },
  tabBar: {
    flexDirection: 'row', backgroundColor: CARD, borderRadius: 10, overflow: 'hidden', position: 'relative', height: 38,
  },
  tabIndicator: { position: 'absolute', width: '50%', height: '100%', backgroundColor: GOLD + '22', borderRadius: 10 },
  tabBtn: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontSize: 13, fontWeight: '600', color: TEXT2 },
  tabTextActive: { color: GOLD },
  tabAction: { padding: 16, paddingBottom: 0 },
  addBtn: { alignSelf: 'flex-end' },
  eventoRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: CARD,
    borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: '#243550',
  },
  eventoMinute: { borderRadius: 8, paddingHorizontal: 6, paddingVertical: 4, marginRight: 8, minWidth: 36, alignItems: 'center' },
  eventoMinuteText: { fontSize: 12, fontWeight: '700' },
  eventoIcon: { borderRadius: 16, padding: 6, marginRight: 10 },
  eventoInfo: { flex: 1 },
  eventoTipo: { fontSize: 13, fontWeight: '700', color: TEXT },
  eventoJugador: { fontSize: 12, color: TEXT2, marginTop: 1 },
  eventoJugador2: { fontSize: 12, color: GREEN, marginTop: 1 },
  eventoDesc: { fontSize: 11, color: TEXT2, marginTop: 2, fontStyle: 'italic' },
  alinRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: CARD,
    borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: '#243550',
  },
  alinDorsal: { width: 36, height: 36, borderRadius: 18, backgroundColor: GOLD + '22', alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  alinDorsalNum: { fontSize: 14, fontWeight: '800', color: GOLD },
  alinInfo: { flex: 1 },
  alinName: { fontSize: 14, fontWeight: '700', color: TEXT },
  alinMeta: { fontSize: 11, color: TEXT2, marginTop: 2 },
  alinStats: { flexDirection: 'row', gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end', maxWidth: 100 },
  statPill: { flexDirection: 'row', alignItems: 'center', gap: 2, borderRadius: 6, paddingHorizontal: 4, paddingVertical: 2 },
  statPillText: { fontSize: 10, fontWeight: '700' },
  valorPill: { borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  valorNum: { fontSize: 12, fontWeight: '800' },
  modal: { flex: 1, backgroundColor: NAVY },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#1A2D42' },
  modalTitle: { fontSize: 18, fontWeight: '700', color: TEXT },
  modalBody: { flex: 1, padding: 16 },
  modalFooter: { padding: 16, borderTopWidth: 1, borderTopColor: '#1A2D42' },
  label: { fontSize: 11, fontWeight: '700', color: TEXT2, letterSpacing: 0.8, marginBottom: 6, marginTop: 12 },
  input: { backgroundColor: CARD, borderRadius: 10, padding: 12, color: TEXT, borderWidth: 1, borderColor: '#243550', fontSize: 14 },
  row: { flexDirection: 'row' },
  tipoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  tipoBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: CARD, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: '#243550' },
  tipoBtnText: { fontSize: 11, color: TEXT2, fontWeight: '600' },
  jugBtn: { backgroundColor: CARD, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, marginRight: 6, borderWidth: 1, borderColor: '#243550' },
  jugBtnActive: { backgroundColor: GOLD + '22', borderColor: GOLD },
  jugBtnText: { fontSize: 12, color: TEXT2, fontWeight: '600' },
  jugBtnTextActive: { color: GOLD },
  empty: { alignItems: 'center', marginTop: 40, gap: 10 },
  emptyText: { color: TEXT2, fontSize: 14 },
});
