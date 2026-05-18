import React, { useState, useRef, useEffect, useMemo } from 'react';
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
import { getPartidoById, deletePartido } from '../../api/partidos';
import { getAlineacionesByPartido, createAlineacion, updateAlineacion } from '../../api/alineaciones';
import { getEventosByPartido, createEvento, deleteEvento } from '../../api/eventos';
import { getJugadoresByEquipo } from '../../api/jugadores';
import { useAuth } from '../../context/AuthContext';
import type { PartidosStackParamList } from '../../navigation/EntrenadorNavigator';
import { useTheme, type Theme } from '../../theme';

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

// ─────────────────────────────────────────────────────────────

export default function PartidoDetalleScreen({ route }: Props) {
  const { partidoId } = route.params;
  const { user } = useAuth();
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const qc = useQueryClient();
  const navigation = useNavigation<NavProp>();
  const [tab, setTab] = useState<Tab>('eventos');
  const [showEventoModal, setShowEventoModal] = useState(false);

  // Tipos de evento (necesitan t)
  const TIPO_EVENTO_LABELS: Record<string, { label: string; color: string; icon: string }> = {
    gol:             { label: 'Gol',          color: t.green,  icon: 'football' },
    gol_penal:       { label: 'Gol penal',    color: t.green,  icon: 'football' },
    gol_propio:      { label: 'Gol propio',   color: t.red,    icon: 'football' },
    tarjeta_amarilla:{ label: 'Amarilla',     color: t.orange, icon: 'rect' },
    tarjeta_roja:    { label: 'Roja',         color: t.red,    icon: 'rect' },
    doble_amarilla:  { label: '2ª Amarilla',  color: t.orange, icon: 'rect' },
    cambio:          { label: 'Cambio',       color: t.blue,   icon: 'swap-horizontal' },
    lesion:          { label: 'Lesión',       color: t.red,    icon: 'medkit' },
    penalti_fallado: { label: 'Penal fallado',color: t.orange, icon: 'close-circle' },
    otro:            { label: 'Otro',         color: t.text2,  icon: 'ellipsis-horizontal' },
  };

  const { data: partido } = useQuery({ queryKey: ['partido', partidoId], queryFn: () => getPartidoById(partidoId) });
  const { data: eventos, refetch: refetchEventos } = useQuery({ queryKey: ['eventos', partidoId], queryFn: () => getEventosByPartido(partidoId) });
  const { data: alineacion, refetch: refetchAlineacion } = useQuery({ queryKey: ['alineacion', partidoId], queryFn: () => getAlineacionesByPartido(partidoId) });
  const { data: jugadores } = useQuery({ queryKey: ['jugadores', partido?.equipoId], queryFn: () => getJugadoresByEquipo(partido!.equipoId), enabled: !!partido?.equipoId });

  function handleEliminarPartido() {
    Alert.alert(
      'Eliminar partido',
      `¿Eliminar el partido vs ${partido?.rival}? Esta acción no se puede deshacer.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              await deletePartido(partidoId);
              qc.invalidateQueries({ queryKey: ['partidos'] });
              navigation.goBack();
            } catch {
              Alert.alert('Error', 'No se pudo eliminar el partido');
            }
          },
        },
      ]
    );
  }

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
          <View style={s.matchHeaderTop}>
            <View style={s.matchScore}>
              <Text style={s.matchRival}>vs {partido.rival}</Text>
              {partido.resultado && new Date(partido.fechaHora) <= new Date() ? (
                <Text style={s.matchResult}>{partido.golesFavor ?? 0} - {partido.golesContra ?? 0}</Text>
              ) : (
                <Text style={s.matchDate}>
                  {new Date(partido.fechaHora).toLocaleDateString('es-ES', { day: '2-digit', month: 'long', year: 'numeric' })}
                </Text>
              )}
            </View>
            <TouchableOpacity onPress={handleEliminarPartido} style={s.deleteBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="trash-outline" size={20} color={t.red} />
            </TouchableOpacity>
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
            <Ionicons name="chevron-forward" size={14} color={t.green} />
          </TouchableOpacity>
        </View>
      )}

      {/* ── Tabs ── */}
      <View style={s.tabContainer}>
        <View style={s.tabBar}>
          <Animated.View style={[s.tabIndicator, { left: indicatorLeft }]} />
          <TouchableOpacity style={s.tabBtn} onPress={() => handleTabChange('eventos')}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Ionicons name="flash-outline" size={13} color={tab === 'eventos' ? t.gold : t.text2} />
              <Text style={[s.tabText, tab === 'eventos' && s.tabTextActive]}>Eventos</Text>
            </View>
          </TouchableOpacity>
          <TouchableOpacity style={s.tabBtn} onPress={() => handleTabChange('alineacion')}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Ionicons name="grid-outline" size={13} color={tab === 'alineacion' ? t.gold : t.text2} />
              <Text style={[s.tabText, tab === 'alineacion' && s.tabTextActive]}>Pizarra</Text>
            </View>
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
          t={t}
          s={s}
          TIPO_EVENTO_LABELS={TIPO_EVENTO_LABELS}
        />
      )}
      {tab === 'alineacion' && (
        <PizarraTab
          alineacion={alineacion ?? []}
          jugadores={jugadores ?? []}
          partidoId={partidoId}
          onRefresh={refetchAlineacion}
          t={t}
          s={s}
        />
      )}

      {/* ── Modal Evento ── */}
      <EventoModal
        visible={showEventoModal}
        onClose={() => setShowEventoModal(false)}
        jugadores={jugadores ?? []}
        partidoId={partidoId}
        onSaved={() => { setShowEventoModal(false); refetchEventos(); }}
        t={t}
        s={s}
        TIPO_EVENTO_LABELS={TIPO_EVENTO_LABELS}
      />
    </View>
  );
}

// ─── EVENTOS TAB ──────────────────────────────────────────────
function EventosTab({ eventos, jugadores, partidoId, onAdd, onDelete, t, s, TIPO_EVENTO_LABELS }: any) {
  const sorted = [...eventos].sort((a: any, b: any) => a.minuto - b.minuto);
  return (
    <View style={{ flex: 1 }}>
      <View style={s.tabAction}>
        <Button mode="contained" onPress={onAdd} compact style={s.addBtn} labelStyle={{ fontSize: 12 }}>
          + Añadir Evento
        </Button>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        {sorted.length === 0 && <EmptyState icon="flash-outline" text="No hay eventos registrados" t={t} s={s} />}
        {sorted.map((ev: any) => {
          const config = TIPO_EVENTO_LABELS[ev.tipo] ?? { label: ev.tipo, color: t.text2, icon: 'ellipsis-horizontal' };
          return (
            <View key={ev.id} style={s.eventoRow}>
              <View style={[s.eventoMinute, { backgroundColor: config.color + '22' }]}>
                <Text style={[s.eventoMinuteText, { color: config.color }]}>{ev.minuto}'</Text>
              </View>
              <View style={[s.eventoIcon, { backgroundColor: config.color + '22' }]}>
                {config.icon === 'rect'
                  ? <View style={{ width: 10, height: 14, backgroundColor: config.color, borderRadius: 2 }} />
                  : <Ionicons name={config.icon as any} size={16} color={config.color} />}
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
                <Ionicons name="trash-outline" size={16} color={t.red} />
              </TouchableOpacity>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

// ─── PIZARRA TAB ──────────────────────────────────────────────

function PizarraTab({ alineacion, jugadores, partidoId, onRefresh, t, s }: any) {
  const [formacion, setFormacion] = useState(Object.keys(FORMATIONS)[0]);
  const [assignments, setAssignments] = useState<(number | null)[]>(Array(11).fill(null));
  const [selectingIdx, setSelectingIdx] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const positions = FORMATIONS[formacion];

  useEffect(() => {
    if (!alineacion.length) { setAssignments(Array(11).fill(null)); return; }
    const newA: (number | null)[] = Array(11).fill(null);
    for (const al of alineacion) {
      const idx = positions.findIndex((p: PosInfo, i: number) => p.label === al.posicionPartido && newA[i] === null);
      if (idx >= 0) newA[idx] = al.jugadorId;
    }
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
        <View style={[s.pitch, { width: PITCH_W, height: PITCH_H }]}>
          <View style={[s.pitchLine, { top: PITCH_H * 0.5, left: 12, right: 12, height: 1 }]} />
          <View style={[s.pitchCircle, { top: PITCH_H * 0.5 - 28, left: PITCH_W * 0.5 - 28, width: 56, height: 56, borderRadius: 28 }]} />
          <View style={[s.pitchBox, { top: 0, left: PITCH_W * 0.2, width: PITCH_W * 0.6, height: PITCH_H * 0.14, borderTopWidth: 0 }]} />
          <View style={[s.pitchBox, { bottom: 0, left: PITCH_W * 0.2, width: PITCH_W * 0.6, height: PITCH_H * 0.14, borderBottomWidth: 0 }]} />
          <View style={[s.pitchBox, { top: 0, left: PITCH_W * 0.35, width: PITCH_W * 0.3, height: PITCH_H * 0.07, borderTopWidth: 0 }]} />
          <View style={[s.pitchBox, { bottom: 0, left: PITCH_W * 0.35, width: PITCH_W * 0.3, height: PITCH_H * 0.07, borderBottomWidth: 0 }]} />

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

      <Modal visible={selectingIdx !== null} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setSelectingIdx(null)}>
        <View style={{ flex: 1, backgroundColor: t.bg }}>
          <View style={s.modalHeader}>
            <Text style={s.modalTitle}>
              Posición: {selectingIdx !== null ? positions[selectingIdx].label : ''}
            </Text>
            <TouchableOpacity onPress={() => setSelectingIdx(null)}>
              <Ionicons name="close" size={24} color={t.text} />
            </TouchableOpacity>
          </View>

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
              <Ionicons name="close-circle" size={20} color={t.red} />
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
                  <View style={[s.dorsalCircle, isSelected && { backgroundColor: t.gold }]}>
                    <Text style={[s.dorsalNum, isSelected && { color: t.bg }]}>{j.dorsal}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.jugNombre}>{j.nombre} {j.apellidos}</Text>
                    <Text style={s.jugPos}>{j.posicion}{isAssigned ? ' · ya asignado' : ''}</Text>
                  </View>
                  {isSelected && <Ionicons name="checkmark-circle" size={22} color={t.gold} />}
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
function EventoModal({ visible, onClose, jugadores, partidoId, onSaved, t, s, TIPO_EVENTO_LABELS }: any) {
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
          <TouchableOpacity onPress={onClose}><Ionicons name="close" size={24} color={t.text} /></TouchableOpacity>
        </View>
        <ScrollView style={s.modalBody}>
          <Text style={s.label}>Minuto</Text>
          <TextInput style={s.input} value={minuto} onChangeText={setMinuto} keyboardType="numeric" placeholderTextColor={t.text2} placeholder="0" />

          <Text style={s.label}>Tipo de evento</Text>
          <View style={s.tipoGrid}>
            {Object.entries(TIPO_EVENTO_LABELS).map(([key, cfg]: any) => (
              <ScalePressable key={key} onPress={() => setTipo(key)}>
                <View style={[s.tipoBtn, tipo === key && { backgroundColor: cfg.color + '33', borderColor: cfg.color }]}>
                  {cfg.icon === 'rect'
                    ? <View style={{ width: 8, height: 12, backgroundColor: tipo === key ? cfg.color : t.text2, borderRadius: 2 }} />
                    : <Ionicons name={cfg.icon as any} size={14} color={tipo === key ? cfg.color : t.text2} />}
                  <Text style={[s.tipoBtnText, tipo === key && { color: cfg.color }]}>{cfg.label}</Text>
                </View>
              </ScalePressable>
            ))}
          </View>

          <Text style={s.label}>Jugador principal</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
            {jugadores.map((j: any) => (
              <TouchableOpacity key={j.id} style={[s.jugBtn, jugadorId === j.id && s.jugBtnActive]} onPress={() => setJugadorId(jugadorId === j.id ? null : j.id)}>
                <Text style={[s.jugBtnText, jugadorId === j.id && s.jugBtnTextActive]}>#{j.dorsal} {j.nombre}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {tipo === 'cambio' && (
            <>
              <Text style={s.label}>Jugador que entra</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                {jugadores.map((j: any) => (
                  <TouchableOpacity key={j.id} style={[s.jugBtn, jugador2Id === j.id && s.jugBtnActive]} onPress={() => setJugador2Id(jugador2Id === j.id ? null : j.id)}>
                    <Text style={[s.jugBtnText, jugador2Id === j.id && s.jugBtnTextActive]}>#{j.dorsal} {j.nombre}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </>
          )}

          <Text style={s.label}>Descripción (opcional)</Text>
          <TextInput style={[s.input, { minHeight: 60 }]} value={descripcion} onChangeText={setDescripcion} multiline placeholderTextColor={t.text2} placeholder="Descripción..." />

          <Button mode="contained" onPress={handleSave} style={{ marginTop: 20, marginBottom: 32 }}>Guardar</Button>
        </ScrollView>
      </View>
    </Modal>
  );
}

function EmptyState({ icon, text, t, s }: { icon: string; text: string; t: Theme; s: any }) {
  return (
    <View style={s.empty}>
      <Ionicons name={icon as any} size={36} color={t.text2} />
      <Text style={s.emptyText}>{text}</Text>
    </View>
  );
}

function makeStyles(t: Theme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: t.bg },
    matchHeader: { backgroundColor: t.sidebar, padding: 16, borderBottomWidth: 1, borderBottomColor: t.card },
    matchHeaderTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
    deleteBtn: { padding: 4 },
    matchScore: { flex: 1, alignItems: 'center', marginBottom: 4 },
    matchRival: { fontSize: 18, fontWeight: '700', color: t.text },
    matchResult: { fontSize: 28, fontWeight: '800', color: t.gold, marginTop: 4 },
    matchDate: { fontSize: 13, color: t.text2, marginTop: 4 },
    matchMeta: { alignItems: 'center', marginBottom: 8 },
    matchMetaText: { fontSize: 11, color: t.text2 },
    liveBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: t.green + '18', borderRadius: 10, paddingVertical: 8, paddingHorizontal: 14, borderWidth: 1, borderColor: t.green + '44' },
    liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: t.green },
    liveBtnText: { fontSize: 13, fontWeight: '700', color: t.green },
    tabContainer: { backgroundColor: t.sidebar, paddingHorizontal: 16, paddingVertical: 10 },
    tabBar: { flexDirection: 'row', backgroundColor: t.card, borderRadius: 10, overflow: 'hidden', position: 'relative', height: 38 },
    tabIndicator: { position: 'absolute', width: '50%', height: '100%', backgroundColor: t.gold + '22', borderRadius: 10 },
    tabBtn: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    tabText: { fontSize: 13, fontWeight: '600', color: t.text2 },
    tabTextActive: { color: t.gold },
    tabAction: { padding: 16, paddingBottom: 0 },
    addBtn: { alignSelf: 'flex-end' },
    eventoRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: t.card, borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: t.border },
    eventoMinute: { borderRadius: 8, paddingHorizontal: 6, paddingVertical: 4, marginRight: 8, minWidth: 36, alignItems: 'center' },
    eventoMinuteText: { fontSize: 12, fontWeight: '700' },
    eventoIcon: { borderRadius: 16, padding: 6, marginRight: 10 },
    eventoInfo: { flex: 1 },
    eventoTipo: { fontSize: 13, fontWeight: '700', color: t.text },
    eventoJugador: { fontSize: 12, color: t.text2, marginTop: 1 },
    eventoJugador2: { fontSize: 12, color: t.green, marginTop: 1 },
    eventoDesc: { fontSize: 11, color: t.text2, marginTop: 2, fontStyle: 'italic' },
    formRow: { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
    formBtn: { flex: 1, alignItems: 'center', backgroundColor: t.card, borderRadius: 10, paddingVertical: 10, borderWidth: 1.5, borderColor: t.border },
    formBtnActive: { backgroundColor: t.gold + '20', borderColor: t.gold },
    formBtnText: { fontSize: 13, fontWeight: '700', color: t.text2 },
    formBtnTextActive: { color: t.gold },
    pitch: { backgroundColor: '#2E7D3A', borderRadius: 8, borderWidth: 2, borderColor: 'rgba(255,255,255,0.25)', marginTop: 8, overflow: 'visible' },
    pitchLine: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.25)' },
    pitchCircle: { position: 'absolute', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
    pitchBox: { position: 'absolute', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
    playerCircle: { width: CIRCLE, height: CIRCLE, borderRadius: CIRCLE / 2, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
    playerCircleFilled: { backgroundColor: t.gold, borderColor: t.gold },
    playerCircleEmpty: { backgroundColor: 'rgba(0,0,0,0.45)', borderColor: 'rgba(255,255,255,0.5)' },
    playerDorsal: { color: t.bg, fontWeight: '900', fontSize: 14 },
    playerAdd: { color: 'rgba(255,255,255,0.8)', fontSize: 22, lineHeight: 24 },
    playerLabel: { color: '#fff', fontSize: 9, fontWeight: '700', textAlign: 'center', width: CIRCLE + 8, marginTop: 2, textShadowColor: 'rgba(0,0,0,0.9)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
    countText: { color: t.text2, fontSize: 12, marginTop: 12, marginBottom: 10 },
    jugadorRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderBottomWidth: 1, borderBottomColor: t.card },
    dorsalCircle: { width: 42, height: 42, borderRadius: 21, backgroundColor: t.card, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: t.border },
    dorsalNum: { color: t.text, fontWeight: '800', fontSize: 15 },
    jugNombre: { color: t.text, fontWeight: '600', fontSize: 14 },
    jugPos: { color: t.text2, fontSize: 11, marginTop: 2 },
    quitarBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderBottomWidth: 1, borderBottomColor: t.card },
    quitarText: { color: t.red, fontWeight: '600', fontSize: 14 },
    modal: { flex: 1, backgroundColor: t.bg },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: t.card },
    modalTitle: { fontSize: 18, fontWeight: '700', color: t.text },
    modalBody: { flex: 1, padding: 16 },
    label: { fontSize: 11, fontWeight: '700', color: t.text2, letterSpacing: 0.8, marginBottom: 6, marginTop: 12 },
    input: { backgroundColor: t.card, borderRadius: 10, padding: 12, color: t.text, borderWidth: 1, borderColor: t.border, fontSize: 14 },
    tipoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
    tipoBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: t.card, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: t.border },
    tipoBtnText: { fontSize: 11, color: t.text2, fontWeight: '600' },
    jugBtn: { backgroundColor: t.card, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, marginRight: 6, borderWidth: 1, borderColor: t.border },
    jugBtnActive: { backgroundColor: t.gold + '22', borderColor: t.gold },
    jugBtnText: { fontSize: 12, color: t.text2, fontWeight: '600' },
    jugBtnTextActive: { color: t.gold },
    empty: { alignItems: 'center', marginTop: 40, gap: 10 },
    emptyText: { color: t.text2, fontSize: 14 },
    alinRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: t.card, borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: t.border },
  });
}
