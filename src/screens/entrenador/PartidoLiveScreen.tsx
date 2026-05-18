import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Modal, Alert, FlatList, Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { getEventosByPartido, createEvento, deleteEvento } from '../../api/eventos';
import type { EventoPartido } from '../../api/eventos';
import { getJugadoresByEquipo } from '../../api/jugadores';
import { getPartidoById, updatePartido } from '../../api/partidos';
import { createAlineacion, getAlineacionesByPartido } from '../../api/alineaciones';
import type { PartidosStackParamList } from '../../navigation/EntrenadorNavigator';
import { useTheme, type Theme } from '../../theme';

const SCREEN_W = Dimensions.get('window').width;

type Props = NativeStackScreenProps<PartidosStackParamList, 'PartidoLive'>;

// ─── Lógica: auto-alineación desde eventos ────────────────────

interface StatsJugador {
  jugadorId: number; minutoEntrada: number; minutoSalida: number;
  goles: number; tarjetasAmarillas: number; tarjetasRojas: number;
}

function calcStats(eventos: EventoPartido[], minFinal: number): Map<number, StatsJugador> {
  const map = new Map<number, StatsJugador>();
  function get(id: number) {
    if (!map.has(id)) map.set(id, { jugadorId: id, minutoEntrada: 0, minutoSalida: minFinal, goles: 0, tarjetasAmarillas: 0, tarjetasRojas: 0 });
    return map.get(id)!;
  }
  for (const ev of eventos) {
    if (!ev.jugadorId) continue;
    switch (ev.tipo) {
      case 'gol': case 'gol_penal': get(ev.jugadorId).goles += 1; break;
      case 'tarjeta_amarilla': case 'doble_amarilla': get(ev.jugadorId).tarjetasAmarillas += 1;
        if (ev.tipo === 'doble_amarilla') get(ev.jugadorId).tarjetasRojas += 1; break;
      case 'tarjeta_roja': get(ev.jugadorId).tarjetasRojas += 1; break;
      case 'cambio':
        get(ev.jugadorId).minutoSalida = ev.minuto;
        if (ev.jugador2Id) get(ev.jugador2Id).minutoEntrada = ev.minuto; break;
      case 'lesion': get(ev.jugadorId).minutoSalida = ev.minuto; break;
      default: get(ev.jugadorId);
    }
  }
  return map;
}

function valoracion(st: StatsJugador): number {
  let v = 6.0 + st.goles * 0.8 - st.tarjetasAmarillas * 0.8 - st.tarjetasRojas * 2.0;
  if (st.minutoEntrada === 0 && st.minutoSalida >= 85) v += 0.2;
  return Math.min(10, Math.max(1, Math.round(v * 10) / 10));
}

// ─── Helpers ──────────────────────────────────────────────────

function formatTime(s: number) {
  return `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;
}
function minFromSec(s: number) { return Math.floor(s / 60); }

// ─────────────────────────────────────────────────────────────

export default function PartidoLiveScreen({ route, navigation }: Props) {
  const { partidoId, rival, equipoId } = route.params;
  const qc = useQueryClient();
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);

  // Config de eventos (con colores del tema)
  const EVENTOS_CFG: Record<string, { label: string; color: string; icon: string }> = {
    gol:              { label: 'Gol',        color: t.green,  icon: 'football' },
    gol_penal:        { label: 'Penal',       color: t.green,  icon: 'football' },
    gol_propio:       { label: 'G. Propio',   color: t.red,    icon: 'football' },
    tarjeta_amarilla: { label: 'Amarilla',    color: t.orange, icon: 'rect' },
    tarjeta_roja:     { label: 'Roja',        color: t.red,    icon: 'rect' },
    doble_amarilla:   { label: '2ª Amarilla', color: t.orange, icon: 'rect' },
    cambio:           { label: 'Cambio',      color: t.blue,   icon: 'swap-horizontal' },
    lesion:           { label: 'Lesión',      color: t.red,    icon: 'medkit' },
    penalti_fallado:  { label: 'P. Fallado',  color: t.orange, icon: 'close-circle' },
  };

  const ACCIONES_JUGADOR = ['gol', 'gol_penal', 'tarjeta_amarilla', 'tarjeta_roja', 'doble_amarilla', 'cambio', 'lesion', 'penalti_fallado'];

  // ── Cronómetro ──
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(1);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    if (running) intervalRef.current = setInterval(() => setSeconds(s => s + speed), 1000);
    else if (intervalRef.current) clearInterval(intervalRef.current);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [running, speed]);

  // ── Datos ──
  const { data: partido } = useQuery({ queryKey: ['partido', partidoId], queryFn: () => getPartidoById(partidoId) });
  const { data: jugadores = [] } = useQuery({ queryKey: ['jugadores', equipoId], queryFn: () => getJugadoresByEquipo(equipoId), enabled: !!equipoId });
  const { data: eventos = [], refetch: refetchEventos } = useQuery({ queryKey: ['eventos', partidoId], queryFn: () => getEventosByPartido(partidoId) });
  const { data: alineacion = [] } = useQuery({ queryKey: ['alineacion', partidoId], queryFn: () => getAlineacionesByPartido(partidoId) });

  const golesFavor = eventos.filter(e => e.tipo === 'gol' || e.tipo === 'gol_penal').length;
  const golesContra = eventos.filter(e => e.tipo === 'gol_propio' || (e.tipo === 'otro' && e.descripcion === '__gol_rival__')).length;

  const [selectedJugadorId, setSelectedJugadorId] = useState<number | null>(null);
  const [pendingTipo, setPendingTipo] = useState<string | null>(null);
  const [pickingCambio, setPickingCambio] = useState(false);

  const createEvMutation = useMutation({
    mutationFn: createEvento,
    onSuccess: () => { refetchEventos(); cerrarTodo(); },
    onError: () => Alert.alert('Error', 'No se pudo registrar el evento'),
  });

  const deleteEvMutation = useMutation({ mutationFn: deleteEvento, onSuccess: () => refetchEventos() });

  function cerrarTodo() {
    setSelectedJugadorId(null);
    setPendingTipo(null);
    setPickingCambio(false);
  }

  function handleAccion(tipo: string) {
    if (!selectedJugadorId) return;
    if (tipo === 'cambio') {
      setPendingTipo('cambio');
      setPickingCambio(true);
      return;
    }
    createEvMutation.mutate({
      partidoId,
      minuto: minFromSec(seconds),
      tipo,
      jugadorId: selectedJugadorId,
    });
  }

  function handleCambioEntra(jugador2Id: number) {
    createEvMutation.mutate({
      partidoId,
      minuto: minFromSec(seconds),
      tipo: 'cambio',
      jugadorId: selectedJugadorId!,
      jugador2Id,
    });
  }

  const [showFinalizar, setShowFinalizar] = useState(false);
  const [guardando, setGuardando] = useState(false);

  async function handleFinalizar() {
    if (!partido) return;
    setGuardando(true);
    try {
      await updatePartido(partidoId, {
        equipoId: partido.equipoId, fechaHora: partido.fechaHora,
        rival: partido.rival, tipo: partido.tipo as 'local' | 'visitante' | 'neutral',
        campo: partido.campo ?? undefined, competicion: partido.competicion ?? undefined,
        temporada: partido.temporada ?? undefined,
        golesFavor, golesContra,
      });

      const statsMap = calcStats(eventos, 90);
      const existentes = await getAlineacionesByPartido(partidoId);
      const yaReg = new Set(existentes.map(a => a.jugadorId));

      await Promise.all(
        Array.from(statsMap.values())
          .filter(st => !yaReg.has(st.jugadorId))
          .map(st => createAlineacion({
            partidoId, jugadorId: st.jugadorId,
            minutoEntrada: st.minutoEntrada, minutoSalida: st.minutoSalida,
            goles: st.goles, tarjetasAmarillas: st.tarjetasAmarillas,
            tarjetasRojas: st.tarjetasRojas, valoracion: valoracion(st),
          }))
      );

      qc.invalidateQueries({ queryKey: ['partido', partidoId] });
      qc.invalidateQueries({ queryKey: ['partidos', equipoId] });
      qc.invalidateQueries({ queryKey: ['alineacion', partidoId] });
      setShowFinalizar(false);
      Alert.alert('¡Partido finalizado!', `${golesFavor}–${golesContra} · Estadísticas generadas automáticamente.`, [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch { Alert.alert('Error', 'No se pudo guardar el partido'); }
    finally { setGuardando(false); }
  }

  const sustituidos = new Set(eventos.filter(e => e.tipo === 'cambio').map(e => e.jugadorId).filter(Boolean));
  const playerEnCampo = alineacion.filter(al => !sustituidos.has(al.jugadorId));

  const sortedEventos = [...eventos].sort((a, b) => a.minuto - b.minuto);
  const selectedJugador = jugadores.find((j: any) => j.id === selectedJugadorId);

  return (
    <View style={s.container}>

      {/* ── Header + Cronómetro ── */}
      <View style={s.header}>
        <Text style={s.rivalText}>vs {rival}</Text>
        <View style={s.scoreRow}>
          <Text style={s.scoreNum}>{golesFavor}</Text>
          <Text style={s.scoreSep}> — </Text>
          <Text style={s.scoreNum}>{golesContra}</Text>
        </View>
        <TouchableOpacity
          style={s.golRivalBtn}
          onPress={() => createEvMutation.mutate({ partidoId, minuto: minFromSec(seconds), tipo: 'otro', descripcion: '__gol_rival__' })}
          disabled={createEvMutation.isPending}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <Ionicons name="football-outline" size={14} color={t.red} />
            <Text style={s.golRivalTxt}>Gol rival  ·  {minFromSec(seconds)}'</Text>
          </View>
        </TouchableOpacity>
        <View style={s.clockRow}>
          <Text style={[s.clock, running && s.clockGreen]}>{formatTime(seconds)}</Text>
          <TouchableOpacity style={[s.clockBtn, running && s.clockBtnPause]} onPress={() => setRunning(r => !r)}>
            <Ionicons name={running ? 'pause' : 'play'} size={18} color={running ? t.bg : t.gold} />
            <Text style={[s.clockBtnTxt, running && { color: t.bg }]}>
              {running ? 'Pausar' : seconds === 0 ? 'Iniciar' : 'Reanudar'}
            </Text>
          </TouchableOpacity>
          <View style={s.speedRow}>
            {[1, 10, 60].map(sp => (
              <TouchableOpacity
                key={sp}
                style={[s.speedBtn, speed === sp && s.speedBtnActive]}
                onPress={() => setSpeed(sp)}
              >
                <Text style={[s.speedBtnTxt, speed === sp && s.speedBtnTxtActive]}>x{sp}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>

      {/* ── Jugadores en campo ── */}
      <View style={s.lineupSection}>
        <Text style={s.sectionLabel}>TOCA UN JUGADOR PARA REGISTRAR EVENTO</Text>
        {playerEnCampo.length === 0 ? (
          <Text style={s.lineupHint}>Configura la alineación en Pizarra antes de jugar</Text>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.lineupScroll}>
            {playerEnCampo.map((al: any) => {
              const j = jugadores.find((jj: any) => jj.id === al.jugadorId);
              if (!j) return null;
              const evJugador = eventos.filter(e => e.jugadorId === al.jugadorId);
              const tieneAmarilla = evJugador.some(e => e.tipo === 'tarjeta_amarilla');
              return (
                <TouchableOpacity
                  key={al.id}
                  style={[s.playerCard, selectedJugadorId === j.id && s.playerCardActive]}
                  onPress={() => setSelectedJugadorId(j.id)}
                  activeOpacity={0.8}
                >
                  <View style={[s.playerNum, selectedJugadorId === j.id && { backgroundColor: t.gold }]}>
                    <Text style={[s.playerNumTxt, selectedJugadorId === j.id && { color: t.bg }]}>{j.dorsal}</Text>
                  </View>
                  <Text style={s.playerName} numberOfLines={1}>{j.apellidos.split(' ')[0]}</Text>
                  {tieneAmarilla && <View style={s.amarillaIndicator} />}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}
      </View>

      {/* ── Eventos del partido ── */}
      <View style={s.eventosSection}>
        <Text style={s.sectionLabel}>EVENTOS  ·  {sortedEventos.length}</Text>
        {sortedEventos.length === 0 ? (
          <Text style={s.lineupHint}>Sin eventos aún</Text>
        ) : (
          <FlatList
            data={sortedEventos}
            keyExtractor={e => e.id.toString()}
            renderItem={({ item: ev }) => {
              const esGolRival = ev.tipo === 'otro' && ev.descripcion === '__gol_rival__';
              const cfg = esGolRival
                ? { label: 'Gol rival', color: t.red, icon: 'football' }
                : (EVENTOS_CFG[ev.tipo] ?? { label: ev.tipo, color: t.text2, icon: 'ellipsis-horizontal' });
              return (
                <View style={s.evRow}>
                  <View style={[s.evMin, { backgroundColor: cfg.color + '22' }]}>
                    <Text style={[s.evMinTxt, { color: cfg.color }]}>{ev.minuto}'</Text>
                  </View>
                  {cfg.icon === 'rect'
                    ? <View style={{ width: 8, height: 12, backgroundColor: cfg.color, borderRadius: 2, marginRight: 6 }} />
                    : <Ionicons name={cfg.icon as any} size={14} color={cfg.color} style={{ marginRight: 6 }} />}
                  <View style={{ flex: 1 }}>
                    <Text style={s.evTipo}>{cfg.label}{ev.jugadorNombre ? ` · ${ev.jugadorNombre}` : ''}</Text>
                    {ev.jugador2Nombre && <Text style={[s.evJug2, { color: t.green }]}>↑ {ev.jugador2Nombre}</Text>}
                  </View>
                  <TouchableOpacity onPress={() => Alert.alert('Eliminar', '¿Eliminar?', [
                    { text: 'Cancelar', style: 'cancel' },
                    { text: 'Eliminar', style: 'destructive', onPress: () => deleteEvMutation.mutate(ev.id) },
                  ])}>
                    <Ionicons name="trash-outline" size={14} color={t.red + '88'} />
                  </TouchableOpacity>
                </View>
              );
            }}
          />
        )}
      </View>

      {/* ── Finalizar ── */}
      <TouchableOpacity style={s.finalizarBtn} onPress={() => { setRunning(false); setShowFinalizar(true); }}>
        <Ionicons name="flag" size={16} color={t.bg} />
        <Text style={s.finalizarTxt}>Finalizar partido  ·  {golesFavor}–{golesContra}</Text>
      </TouchableOpacity>

      {/* ── Modal: Acciones para jugador seleccionado ── */}
      <Modal visible={!!selectedJugadorId && !pickingCambio} animationType="slide" presentationStyle="pageSheet" onRequestClose={cerrarTodo}>
        {selectedJugador && (
          <View style={{ flex: 1, backgroundColor: t.bg }}>
            <View style={s.modalHeader}>
              <View>
                <Text style={s.modalPlayerName}>#{selectedJugador.dorsal} {selectedJugador.nombre} {selectedJugador.apellidos}</Text>
                <Text style={s.modalMin}>Minuto {minFromSec(seconds)}'</Text>
              </View>
              <TouchableOpacity onPress={cerrarTodo}><Ionicons name="close" size={24} color={t.text} /></TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
              {ACCIONES_JUGADOR.map(tipo => {
                const cfg = EVENTOS_CFG[tipo];
                return (
                  <TouchableOpacity
                    key={tipo}
                    style={[s.accionBtn, { borderColor: cfg.color + '44' }]}
                    onPress={() => handleAccion(tipo)}
                    disabled={createEvMutation.isPending}
                  >
                    <View style={[s.accionIcon, { backgroundColor: cfg.color + '22' }]}>
                      {cfg.icon === 'rect'
                        ? <View style={{ width: 14, height: 20, backgroundColor: cfg.color, borderRadius: 3 }} />
                        : <Ionicons name={cfg.icon as any} size={22} color={cfg.color} />}
                    </View>
                    <Text style={s.accionLabel}>{cfg.label}</Text>
                    <View style={[s.minPill, { backgroundColor: cfg.color + '22' }]}>
                      <Text style={[s.minPillTxt, { color: cfg.color }]}>{minFromSec(seconds)}'</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}
      </Modal>

      {/* ── Modal: Cambio ── */}
      <Modal visible={pickingCambio} animationType="slide" presentationStyle="pageSheet" onRequestClose={cerrarTodo}>
        <View style={{ flex: 1, backgroundColor: t.bg }}>
          <View style={s.modalHeader}>
            <View>
              <Text style={s.modalPlayerName}>Cambio · sale #{selectedJugador?.dorsal} {selectedJugador?.apellidos}</Text>
              <Text style={s.modalMin}>¿Quién entra?</Text>
            </View>
            <TouchableOpacity onPress={cerrarTodo}><Ionicons name="close" size={24} color={t.text} /></TouchableOpacity>
          </View>
          <FlatList
            data={jugadores.filter((j: any) => !alineacion.find((al: any) => al.jugadorId === j.id) || j.id === selectedJugadorId)}
            keyExtractor={(j: any) => j.id.toString()}
            renderItem={({ item: j }) => (
              <TouchableOpacity style={s.jugadorRow} onPress={() => handleCambioEntra(j.id)}>
                <View style={s.dorsalCircle}>
                  <Text style={s.dorsalTxt}>{j.dorsal}</Text>
                </View>
                <View>
                  <Text style={s.jugNombre}>{j.nombre} {j.apellidos}</Text>
                  <Text style={s.jugPos}>{j.posicion}</Text>
                </View>
              </TouchableOpacity>
            )}
          />
        </View>
      </Modal>

      {/* ── Modal: Finalizar ── */}
      <Modal visible={showFinalizar} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowFinalizar(false)}>
        <View style={{ flex: 1, backgroundColor: t.bg }}>
          <View style={s.modalHeader}>
            <Text style={{ fontSize: 18, fontWeight: '700', color: t.text }}>Finalizar partido</Text>
            <TouchableOpacity onPress={() => setShowFinalizar(false)}><Ionicons name="close" size={24} color={t.text} /></TouchableOpacity>
          </View>
          <View style={{ padding: 24 }}>
            <Text style={{ color: t.text2, fontSize: 13, marginBottom: 24, lineHeight: 20 }}>
              Resultado calculado automáticamente desde los eventos. Las estadísticas de cada jugador se generarán solas.
            </Text>
            <View style={s.finalScore}>
              <View style={s.finalScoreBox}>
                <Text style={s.finalScoreLabel}>A favor</Text>
                <Text style={s.finalScoreNum}>{golesFavor}</Text>
              </View>
              <Text style={s.finalScoreSep}>—</Text>
              <View style={s.finalScoreBox}>
                <Text style={s.finalScoreLabel}>En contra</Text>
                <Text style={s.finalScoreNum}>{golesContra}</Text>
              </View>
            </View>
            {eventos.length > 0 && (
              <View style={s.autoInfo}>
                <Ionicons name="people" size={15} color={t.gold} />
                <Text style={s.autoInfoTxt}>Alineación automática para {calcStats(eventos, 90).size} jugadores</Text>
              </View>
            )}
            <TouchableOpacity style={[s.accionBtn, { backgroundColor: t.gold, borderColor: t.gold, marginTop: 24 }]} onPress={handleFinalizar} disabled={guardando}>
              <Ionicons name="flag" size={20} color={t.bg} />
              <Text style={[s.accionLabel, { color: t.bg, fontWeight: '800' }]}>{guardando ? 'Guardando...' : 'Guardar y finalizar'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function makeStyles(t: Theme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: t.bg },
    header: { backgroundColor: t.sidebar, padding: 14, alignItems: 'center', borderBottomWidth: 1, borderBottomColor: t.card },
    rivalText: { fontSize: 13, fontWeight: '600', color: t.text2, marginBottom: 4 },
    scoreRow: { flexDirection: 'row', alignItems: 'center' },
    scoreNum: { fontSize: 44, fontWeight: '900', color: t.gold },
    scoreSep: { fontSize: 24, color: t.text2, marginHorizontal: 10 },
    clockRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8 },
    clock: { fontSize: 28, fontWeight: '800', color: t.text2 },
    clockGreen: { color: t.green },
    clockBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: t.gold + '22', borderRadius: 10, paddingVertical: 7, paddingHorizontal: 12, borderWidth: 1, borderColor: t.gold + '55' },
    clockBtnPause: { backgroundColor: t.green, borderColor: t.green },
    clockBtnTxt: { fontSize: 13, fontWeight: '700', color: t.gold },
    speedRow: { flexDirection: 'row', gap: 4 },
    speedBtn: { paddingHorizontal: 9, paddingVertical: 6, borderRadius: 8, backgroundColor: t.card, borderWidth: 1, borderColor: t.border },
    speedBtnActive: { backgroundColor: t.gold + '22', borderColor: t.gold },
    speedBtnTxt: { fontSize: 11, fontWeight: '700', color: t.text2 },
    speedBtnTxtActive: { color: t.gold },
    golRivalBtn: { marginTop: 10, backgroundColor: t.red + '22', borderRadius: 10, paddingVertical: 7, paddingHorizontal: 18, borderWidth: 1, borderColor: t.red + '55' },
    golRivalTxt: { color: t.red, fontWeight: '800', fontSize: 13 },
    lineupSection: { backgroundColor: t.sidebar, borderBottomWidth: 1, borderBottomColor: t.card, paddingBottom: 10 },
    sectionLabel: { fontSize: 9, fontWeight: '700', color: t.text2, letterSpacing: 1, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 6 },
    lineupHint: { color: t.text2, fontSize: 11, paddingHorizontal: 14, paddingBottom: 8 },
    lineupScroll: { paddingHorizontal: 12, gap: 8 },
    playerCard: { alignItems: 'center', width: 56, backgroundColor: t.card, borderRadius: 10, paddingVertical: 8, borderWidth: 1, borderColor: t.border },
    playerCardActive: { borderColor: t.gold, backgroundColor: t.gold + '18' },
    playerNum: { width: 36, height: 36, borderRadius: 18, backgroundColor: t.border, alignItems: 'center', justifyContent: 'center' },
    playerNumTxt: { color: t.gold, fontWeight: '900', fontSize: 14 },
    playerName: { color: t.text2, fontSize: 9, marginTop: 4, fontWeight: '600', width: 52, textAlign: 'center' },
    amarillaIndicator: { width: 8, height: 10, backgroundColor: t.orange, borderRadius: 2, marginTop: 3 },
    eventosSection: { flex: 1, padding: 10 },
    evRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: t.card, borderRadius: 8, padding: 8, marginBottom: 5, borderWidth: 1, borderColor: t.border },
    evMin: { borderRadius: 5, paddingHorizontal: 5, paddingVertical: 2, marginRight: 6, minWidth: 28, alignItems: 'center' },
    evMinTxt: { fontSize: 10, fontWeight: '800' },
    evTipo: { fontSize: 12, fontWeight: '600', color: t.text },
    evJug2: { fontSize: 10, marginTop: 1 },
    finalizarBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: t.gold, margin: 12, borderRadius: 12, paddingVertical: 13 },
    finalizarTxt: { fontSize: 14, fontWeight: '800', color: t.bg },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: t.card },
    modalPlayerName: { fontSize: 16, fontWeight: '800', color: t.gold },
    modalMin: { fontSize: 12, color: t.text2, marginTop: 2 },
    accionBtn: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: t.card, borderRadius: 12, padding: 14, borderWidth: 1 },
    accionIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    accionLabel: { flex: 1, color: t.text, fontWeight: '700', fontSize: 15 },
    minPill: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
    minPillTxt: { fontSize: 12, fontWeight: '800' },
    jugadorRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderBottomWidth: 1, borderBottomColor: t.card },
    dorsalCircle: { width: 42, height: 42, borderRadius: 21, backgroundColor: t.card, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: t.border },
    dorsalTxt: { color: t.text, fontWeight: '800', fontSize: 15 },
    jugNombre: { color: t.text, fontWeight: '600', fontSize: 14 },
    jugPos: { color: t.text2, fontSize: 11, marginTop: 1 },
    finalScore: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 20, marginBottom: 16 },
    finalScoreBox: { alignItems: 'center' },
    finalScoreLabel: { fontSize: 11, color: t.text2, fontWeight: '600', marginBottom: 6 },
    finalScoreNum: { fontSize: 52, fontWeight: '900', color: t.gold },
    finalScoreSep: { fontSize: 28, color: t.text2, fontWeight: '700' },
    autoInfo: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: t.gold + '15', borderRadius: 10, padding: 12, borderWidth: 1, borderColor: t.gold + '33' },
    autoInfoTxt: { flex: 1, fontSize: 12, color: t.text2 },
  });
}
