import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Pressable,
  Modal, TextInput, Alert, FlatList, Animated, Dimensions,
} from 'react-native';
import { Button } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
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

const SCREEN_W = Dimensions.get('window').width;
const PITCH_W = SCREEN_W - 32;
const PITCH_H = Math.round(PITCH_W * 1.48);
const CIRCLE = 42;

type Props = NativeStackScreenProps<PartidosStackParamList, 'PartidoDetalle'>;
type NavProp = NativeStackNavigationProp<PartidosStackParamList, 'PartidoDetalle'>;
type Tab = 'eventos' | 'alineacion';

// ─── Formaciones ──────────────────────────────────────────────

interface PosInfo { x: number; y: number; label: string }

const FORMATIONS: Record<string, PosInfo[]> = {
  '4-3-3': [
    { x: .50, y: .89, label: 'POR' },
    { x: .14, y: .70, label: 'DI'  }, { x: .37, y: .70, label: 'DFC' }, { x: .63, y: .70, label: 'DFC' }, { x: .86, y: .70, label: 'DD'  },
    { x: .20, y: .47, label: 'MC'  }, { x: .50, y: .47, label: 'MCC' }, { x: .80, y: .47, label: 'MC'  },
    { x: .15, y: .22, label: 'EI'  }, { x: .50, y: .17, label: 'DC'  }, { x: .85, y: .22, label: 'ED'  },
  ],
  '4-4-2': [
    { x: .50, y: .89, label: 'POR' },
    { x: .14, y: .70, label: 'DI'  }, { x: .37, y: .70, label: 'DFC' }, { x: .63, y: .70, label: 'DFC' }, { x: .86, y: .70, label: 'DD'  },
    { x: .14, y: .48, label: 'MI'  }, { x: .37, y: .48, label: 'MC'  }, { x: .63, y: .48, label: 'MC'  }, { x: .86, y: .48, label: 'MD'  },
    { x: .35, y: .20, label: 'DC'  }, { x: .65, y: .20, label: 'DC'  },
  ],
  '4-2-3-1': [
    { x: .50, y: .89, label: 'POR' },
    { x: .14, y: .72, label: 'DI'  }, { x: .37, y: .72, label: 'DFC' }, { x: .63, y: .72, label: 'DFC' }, { x: .86, y: .72, label: 'DD'  },
    { x: .35, y: .57, label: 'MCD' }, { x: .65, y: .57, label: 'MCD' },
    { x: .14, y: .38, label: 'MI'  }, { x: .50, y: .38, label: 'CAM' }, { x: .86, y: .38, label: 'MD'  },
    { x: .50, y: .17, label: 'DC'  },
  ],
  '3-5-2': [
    { x: .50, y: .89, label: 'POR' },
    { x: .25, y: .72, label: 'DFC' }, { x: .50, y: .72, label: 'DFC' }, { x: .75, y: .72, label: 'DFC' },
    { x: .10, y: .51, label: 'CI'  }, { x: .30, y: .51, label: 'MC'  }, { x: .50, y: .51, label: 'MCC' }, { x: .70, y: .51, label: 'MC'  }, { x: .90, y: .51, label: 'CD'  },
    { x: .35, y: .20, label: 'DC'  }, { x: .65, y: .20, label: 'DC'  },
  ],
};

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

// ─── Tipos de evento ──────────────────────────────────────────

const TIPO_EVENTO_LABELS: Record<string, { label: string; color: string; icon: string }> = {
  gol:             { label: 'Gol',          color: GREEN,  icon: 'football' },
  gol_penal:       { label: 'Gol penal',    color: GREEN,  icon: 'football' },
  gol_propio:      { label: 'Gol propio',   color: RED,    icon: 'football' },
  tarjeta_amarilla:{ label: 'Amarilla',     color: ORANGE, icon: 'card' },
  tarjeta_roja:    { label: 'Roja',         color: RED,    icon: 'card' },
  doble_amarilla:  { label: '2ª Amarilla',  color: ORANGE, icon: 'card' },
  cambio:          { label: 'Cambio',       color: BLUE,   icon: 'swap-horizontal' },
  lesion:          { label: 'Lesión',       color: RED,    icon: 'medkit' },
  penalti_fallado: { label: 'Penal fallado',color: ORANGE, icon: 'close-circle' },
  otro:            { label: 'Otro',         color: TEXT2,  icon: 'ellipsis-horizontal' },
};

// ─────────────────────────────────────────────────────────────

export default function PartidoDetalleScreen({ route }: Props) {
  const { partidoId } = route.params;
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigation = useNavigation<NavProp>();
  const [tab, setTab] = useState<Tab>('eventos');
  const [showEventoModal, setShowEventoModal] = useState(false);

  const { data: partido } = useQuery({ queryKey: ['partido', partidoId], queryFn: () => getPartidoById(partidoId) });
  const { data: eventos, refetch: refetchEventos } = useQuery({ queryKey: ['eventos', partidoId], queryFn: () => getEventosByPartido(partidoId) });
  const { data: alineacion, refetch: refetchAlineacion } = useQuery({ queryKey: ['alineacion', partidoId], queryFn: () => getAlineacionesByPartido(partidoId) });
  const { data: jugadores } = useQuery({ queryKey: ['jugadores', partido?.equipoId], queryFn: () => getJugadoresByEquipo(partido!.equipoId), enabled: !!partido?.equipoId });

  const tabAnim = useRef(new Animated.Value(0)).current;
  function handleTabChange(newTab: Tab) {
    setTab(newTab);
    Animated.spring(tabAnim, { toValue: newTab === 'eventos' ? 0 : 1, useNativeDriver: false }).start();
  }
  const indicatorLeft = tabAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '50%'] });

  return (
    <View style={s.container}>
      {/* ── Header del partido ── */}
      {partido && (
        <View style={s.matchHeader}>
          <View style={s.matchScore}>
            <Text style={s.matchRival}>vs {partido.rival}</Text>
            {partido.resultado ? (
              <Text style={s.matchResult}>{partido.golesFavor ?? 0} - {partido.golesContra ?? 0}</Text>
            ) : (
              <Text style={s.matchDate}>
                {new Date(partido.fechaHora).toLocaleDateString('es-ES', { day: '2-digit', month: 'long', year: 'numeric' })}
              </Text>
            )}
          </View>
          <View style={s.matchMeta}>
            <Text style={s.matchMetaText}>{partido.tipo?.toUpperCase()}  ·  {partido.campo ?? '—'}</Text>
          </View>
          <TouchableOpacity
            style={s.liveBtn}
            onPress={() => navigation.navigate('PartidoLive', { partidoId: partido.id, rival: partido.rival, equipoId: partido.equipoId })}
          >
            <View style={s.liveDot} />
            <Text style={s.liveBtnText}>{partido.resultado ? 'Ver partido en vivo' : 'Iniciar partido en vivo'}</Text>
            <Ionicons name="chevron-forward" size={14} color={GREEN} />
          </TouchableOpacity>
        </View>
      )}

      {/* ── Tabs ── */}
      <View style={s.tabContainer}>
        <View style={s.tabBar}>
          <Animated.View style={[s.tabIndicator, { left: indicatorLeft }]} />
          <TouchableOpacity style={s.tabBtn} onPress={() => handleTabChange('eventos')}>
            <Text style={[s.tabText, tab === 'eventos' && s.tabTextActive]}>⚡ Eventos</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.tabBtn} onPress={() => handleTabChange('alineacion')}>
            <Text style={[s.tabText, tab === 'alineacion' && s.tabTextActive]}>⬡ Pizarra</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* ── Contenido ── */}
      {tab === 'eventos' && (
        <EventosTab
          eventos={eventos ?? []}
          jugadores={jugadores ?? []}
          partidoId={partidoId}
          onAdd={() => setShowEventoModal(true)}
          onDelete={async (id: number) => { await deleteEvento(id); refetchEventos(); }}
        />
      )}
      {tab === 'alineacion' && (
        <PizarraTab
          alineacion={alineacion ?? []}
          jugadores={jugadores ?? []}
          partidoId={partidoId}
          onRefresh={refetchAlineacion}
        />
      )}

      {/* ── Modal Evento ── */}
      <EventoModal
        visible={showEventoModal}
        onClose={() => setShowEventoModal(false)}
        jugadores={jugadores ?? []}
        partidoId={partidoId}
        onSaved={() => { setShowEventoModal(false); refetchEventos(); }}
      />
    </View>
  );
}

// ─── EVENTOS TAB ──────────────────────────────────────────────
function EventosTab({ eventos, jugadores, partidoId, onAdd, onDelete }: any) {
  const sorted = [...eventos].sort((a: any, b: any) => a.minuto - b.minuto);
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

// ─── PIZARRA TAB ──────────────────────────────────────────────

function PizarraTab({ alineacion, jugadores, partidoId, onRefresh }: any) {
  const [formacion, setFormacion] = useState(Object.keys(FORMATIONS)[0]);
  const [assignments, setAssignments] = useState<(number | null)[]>(Array(11).fill(null));
  const [selectingIdx, setSelectingIdx] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const positions = FORMATIONS[formacion];

  // Inicializar desde alineación existente
  useEffect(() => {
    if (!alineacion.length) { setAssignments(Array(11).fill(null)); return; }
    const newA: (number | null)[] = Array(11).fill(null);
    for (const al of alineacion) {
      const idx = positions.findIndex((p: PosInfo, i: number) => p.label === al.posicionPartido && newA[i] === null);
      if (idx >= 0) newA[idx] = al.jugadorId;
    }
    // Poner los no mapeados en slots vacíos
    for (const al of alineacion) {
      if (!newA.includes(al.jugadorId)) {
        const empty = newA.findIndex((a: any) => a === null);
        if (empty >= 0) newA[empty] = al.jugadorId;
      }
    }
    setAssignments(newA);
  }, [alineacion, formacion]);

  const assignedIds = new Set(assignments.filter(Boolean) as number[]);
  const count = assignments.filter(Boolean).length;

  async function handleGuardar() {
    setSaving(true);
    try {
      for (let i = 0; i < 11; i++) {
        const jugadorId = assignments[i];
        if (!jugadorId) continue;
        const pos = positions[i];
        const existing = alineacion.find((al: any) => al.jugadorId === jugadorId);
        if (existing) {
          await updateAlineacion(existing.id, { posicionPartido: pos.label, minutoEntrada: 0 });
        } else {
          await createAlineacion({ partidoId, jugadorId, posicionPartido: pos.label, minutoEntrada: 0 });
        }
      }
      onRefresh();
      Alert.alert('Alineación guardada', `${count} jugadores configurados.`);
    } catch {
      Alert.alert('Error', 'No se pudo guardar la alineación');
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={{ flex: 1 }}>
      {/* Selector de formación */}
      <View style={s.formRow}>
        {Object.keys(FORMATIONS).map(f => (
          <TouchableOpacity
            key={f}
            style={[s.formBtn, formacion === f && s.formBtnActive]}
            onPress={() => setFormacion(f)}
          >
            <Text style={[s.formBtnText, formacion === f && s.formBtnTextActive]}>{f}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={{ alignItems: 'center', paddingHorizontal: 16, paddingBottom: 32 }}>
        {/* Pizarra */}
        <View style={[s.pitch, { width: PITCH_W, height: PITCH_H }]}>
          {/* Líneas del campo */}
          <View style={[s.pitchLine, { top: PITCH_H * 0.5, left: 12, right: 12, height: 1 }]} />
          <View style={[s.pitchCircle, { top: PITCH_H * 0.5 - 28, left: PITCH_W * 0.5 - 28, width: 56, height: 56, borderRadius: 28 }]} />
          <View style={[s.pitchBox, { top: 0, left: PITCH_W * 0.2, width: PITCH_W * 0.6, height: PITCH_H * 0.14, borderTopWidth: 0 }]} />
          <View style={[s.pitchBox, { bottom: 0, left: PITCH_W * 0.2, width: PITCH_W * 0.6, height: PITCH_H * 0.14, borderBottomWidth: 0 }]} />
          <View style={[s.pitchBox, { top: 0, left: PITCH_W * 0.35, width: PITCH_W * 0.3, height: PITCH_H * 0.07, borderTopWidth: 0 }]} />
          <View style={[s.pitchBox, { bottom: 0, left: PITCH_W * 0.35, width: PITCH_W * 0.3, height: PITCH_H * 0.07, borderBottomWidth: 0 }]} />

          {/* Jugadores */}
          {positions.map((pos: PosInfo, idx: number) => {
            const jugadorId = assignments[idx];
            const jugador = jugadorId ? jugadores.find((j: any) => j.id === jugadorId) : null;
            const cx = pos.x * PITCH_W;
            const cy = pos.y * PITCH_H;

            return (
              <TouchableOpacity
                key={idx}
                style={{ position: 'absolute', left: cx - CIRCLE / 2, top: cy - CIRCLE / 2, width: CIRCLE, height: CIRCLE + 16, alignItems: 'center' }}
                onPress={() => setSelectingIdx(idx)}
                activeOpacity={0.8}
              >
                <View style={[s.playerCircle, jugador ? s.playerCircleFilled : s.playerCircleEmpty]}>
                  {jugador ? (
                    <Text style={s.playerDorsal}>{jugador.dorsal}</Text>
                  ) : (
                    <Text style={s.playerAdd}>+</Text>
                  )}
                </View>
                <Text style={s.playerLabel} numberOfLines={1}>
                  {jugador ? jugador.apellidos.split(' ')[0] : pos.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Contador y guardar */}
        <Text style={s.countText}>{count}/11 jugadores</Text>
        <Button
          mode="contained"
          onPress={handleGuardar}
          loading={saving}
          disabled={saving || count === 0}
          style={{ width: PITCH_W }}
        >
          Guardar Alineación
        </Button>
      </ScrollView>

      {/* Modal selector de jugador para posición */}
      <Modal visible={selectingIdx !== null} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setSelectingIdx(null)}>
        <View style={{ flex: 1, backgroundColor: NAVY }}>
          <View style={s.modalHeader}>
            <Text style={s.modalTitle}>
              Posición: {selectingIdx !== null ? positions[selectingIdx].label : ''}
            </Text>
            <TouchableOpacity onPress={() => setSelectingIdx(null)}>
              <Ionicons name="close" size={24} color={TEXT} />
            </TouchableOpacity>
          </View>

          {/* Opción de quitar */}
          {selectingIdx !== null && assignments[selectingIdx] !== null && (
            <TouchableOpacity
              style={s.quitarBtn}
              onPress={() => {
                const newA = [...assignments];
                newA[selectingIdx] = null;
                setAssignments(newA);
                setSelectingIdx(null);
              }}
            >
              <Ionicons name="close-circle" size={20} color={RED} />
              <Text style={s.quitarText}>Quitar jugador</Text>
            </TouchableOpacity>
          )}

          <FlatList
            data={jugadores}
            keyExtractor={(j: any) => j.id.toString()}
            renderItem={({ item: j }) => {
              const isAssigned = assignedIds.has(j.id) && assignments[selectingIdx ?? -1] !== j.id;
              const isSelected = selectingIdx !== null && assignments[selectingIdx] === j.id;
              return (
                <TouchableOpacity
                  style={[s.jugadorRow, isAssigned && { opacity: 0.4 }]}
                  onPress={() => {
                    if (selectingIdx === null) return;
                    const newA = assignments.map((a: any) => a === j.id ? null : a);
                    newA[selectingIdx] = j.id;
                    setAssignments(newA);
                    setSelectingIdx(null);
                  }}
                >
                  <View style={[s.dorsalCircle, isSelected && { backgroundColor: GOLD }]}>
                    <Text style={[s.dorsalNum, isSelected && { color: NAVY }]}>{j.dorsal}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.jugNombre}>{j.nombre} {j.apellidos}</Text>
                    <Text style={s.jugPos}>{j.posicion}{isAssigned ? ' · ya asignado' : ''}</Text>
                  </View>
                  {isSelected && <Ionicons name="checkmark-circle" size={22} color={GOLD} />}
                </TouchableOpacity>
              );
            }}
          />
        </View>
      </Modal>
    </View>
  );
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
              <TouchableOpacity key={j.id} style={[s.jugBtn, jugadorId === j.id && s.jugBtnActive]} onPress={() => setJugadorId(jugadorId === j.id ? null : j.id)}>
                <Text style={[s.jugBtnText, jugadorId === j.id && s.jugBtnTextActive]}>#{j.dorsal} {j.nombre}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {tipo === 'cambio' && (
            <>
              <Label>Jugador que entra</Label>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                {jugadores.map((j: any) => (
                  <TouchableOpacity key={j.id} style={[s.jugBtn, jugador2Id === j.id && s.jugBtnActive]} onPress={() => setJugador2Id(jugador2Id === j.id ? null : j.id)}>
                    <Text style={[s.jugBtnText, jugador2Id === j.id && s.jugBtnTextActive]}>#{j.dorsal} {j.nombre}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </>
          )}

          <Label>Descripción (opcional)</Label>
          <TextInput style={[s.input, { minHeight: 60 }]} value={descripcion} onChangeText={setDescripcion} multiline placeholderTextColor={TEXT2} placeholder="Descripción..." />

          <Button mode="contained" onPress={handleSave} style={{ marginTop: 20, marginBottom: 32 }}>Guardar</Button>
        </ScrollView>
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
  // Header partido
  matchHeader: { backgroundColor: SIDEBAR, padding: 16, borderBottomWidth: 1, borderBottomColor: '#1A2D42' },
  matchScore: { alignItems: 'center', marginBottom: 4 },
  matchRival: { fontSize: 18, fontWeight: '700', color: TEXT },
  matchResult: { fontSize: 28, fontWeight: '800', color: GOLD, marginTop: 4 },
  matchDate: { fontSize: 13, color: TEXT2, marginTop: 4 },
  matchMeta: { alignItems: 'center', marginBottom: 8 },
  matchMetaText: { fontSize: 11, color: TEXT2 },
  liveBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: GREEN + '18', borderRadius: 10, paddingVertical: 8, paddingHorizontal: 14, borderWidth: 1, borderColor: GREEN + '44' },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: GREEN },
  liveBtnText: { fontSize: 13, fontWeight: '700', color: GREEN },
  // Tabs
  tabContainer: { backgroundColor: SIDEBAR, paddingHorizontal: 16, paddingVertical: 10 },
  tabBar: { flexDirection: 'row', backgroundColor: CARD, borderRadius: 10, overflow: 'hidden', position: 'relative', height: 38 },
  tabIndicator: { position: 'absolute', width: '50%', height: '100%', backgroundColor: GOLD + '22', borderRadius: 10 },
  tabBtn: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontSize: 13, fontWeight: '600', color: TEXT2 },
  tabTextActive: { color: GOLD },
  tabAction: { padding: 16, paddingBottom: 0 },
  addBtn: { alignSelf: 'flex-end' },
  // Eventos
  eventoRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: CARD, borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: '#243550' },
  eventoMinute: { borderRadius: 8, paddingHorizontal: 6, paddingVertical: 4, marginRight: 8, minWidth: 36, alignItems: 'center' },
  eventoMinuteText: { fontSize: 12, fontWeight: '700' },
  eventoIcon: { borderRadius: 16, padding: 6, marginRight: 10 },
  eventoInfo: { flex: 1 },
  eventoTipo: { fontSize: 13, fontWeight: '700', color: TEXT },
  eventoJugador: { fontSize: 12, color: TEXT2, marginTop: 1 },
  eventoJugador2: { fontSize: 12, color: GREEN, marginTop: 1 },
  eventoDesc: { fontSize: 11, color: TEXT2, marginTop: 2, fontStyle: 'italic' },
  // Pizarra
  formRow: { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
  formBtn: { flex: 1, alignItems: 'center', backgroundColor: CARD, borderRadius: 10, paddingVertical: 10, borderWidth: 1.5, borderColor: '#243550' },
  formBtnActive: { backgroundColor: GOLD + '20', borderColor: GOLD },
  formBtnText: { fontSize: 13, fontWeight: '700', color: TEXT2 },
  formBtnTextActive: { color: GOLD },
  pitch: { backgroundColor: '#2E7D3A', borderRadius: 8, borderWidth: 2, borderColor: 'rgba(255,255,255,0.25)', marginTop: 8, overflow: 'visible' },
  pitchLine: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.25)' },
  pitchCircle: { position: 'absolute', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
  pitchBox: { position: 'absolute', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
  playerCircle: { width: CIRCLE, height: CIRCLE, borderRadius: CIRCLE / 2, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  playerCircleFilled: { backgroundColor: GOLD, borderColor: GOLD },
  playerCircleEmpty: { backgroundColor: 'rgba(0,0,0,0.45)', borderColor: 'rgba(255,255,255,0.5)' },
  playerDorsal: { color: NAVY, fontWeight: '900', fontSize: 14 },
  playerAdd: { color: 'rgba(255,255,255,0.8)', fontSize: 22, lineHeight: 24 },
  playerLabel: { color: '#fff', fontSize: 9, fontWeight: '700', textAlign: 'center', width: CIRCLE + 8, marginTop: 2, textShadowColor: 'rgba(0,0,0,0.9)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
  countText: { color: TEXT2, fontSize: 12, marginTop: 12, marginBottom: 10 },
  // Jugador picker
  jugadorRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderBottomWidth: 1, borderBottomColor: '#1A2D42' },
  dorsalCircle: { width: 42, height: 42, borderRadius: 21, backgroundColor: CARD, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#243550' },
  dorsalNum: { color: TEXT, fontWeight: '800', fontSize: 15 },
  jugNombre: { color: TEXT, fontWeight: '600', fontSize: 14 },
  jugPos: { color: TEXT2, fontSize: 11, marginTop: 2 },
  quitarBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderBottomWidth: 1, borderBottomColor: '#1A2D42' },
  quitarText: { color: RED, fontWeight: '600', fontSize: 14 },
  // Modal
  modal: { flex: 1, backgroundColor: NAVY },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#1A2D42' },
  modalTitle: { fontSize: 18, fontWeight: '700', color: TEXT },
  modalBody: { flex: 1, padding: 16 },
  label: { fontSize: 11, fontWeight: '700', color: TEXT2, letterSpacing: 0.8, marginBottom: 6, marginTop: 12 },
  input: { backgroundColor: CARD, borderRadius: 10, padding: 12, color: TEXT, borderWidth: 1, borderColor: '#243550', fontSize: 14 },
  tipoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  tipoBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: CARD, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: '#243550' },
  tipoBtnText: { fontSize: 11, color: TEXT2, fontWeight: '600' },
  jugBtn: { backgroundColor: CARD, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, marginRight: 6, borderWidth: 1, borderColor: '#243550' },
  jugBtnActive: { backgroundColor: GOLD + '22', borderColor: GOLD },
  jugBtnText: { fontSize: 12, color: TEXT2, fontWeight: '600' },
  jugBtnTextActive: { color: GOLD },
  empty: { alignItems: 'center', marginTop: 40, gap: 10 },
  emptyText: { color: TEXT2, fontSize: 14 },
  // Alineación stats
  alinRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: CARD, borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: '#243550' },
});
