import React, { useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, Alert, Pressable, Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  getAsistenciasByEntrenamiento, registrarAsistencia, actualizarAsistencia,
} from '../../api/asistencias';
import { getJugadoresByEquipo } from '../../api/jugadores';
import { useAuth } from '../../context/AuthContext';
import type { EntrenamientosStackParamList } from '../../navigation/EntrenadorNavigator';

const NAVY = '#0D1B2A';
const GOLD = '#C9A84C';
const CARD = '#1A2D42';
const TEXT = '#FFFFFF';
const TEXT2 = '#8899AA';
const GREEN = '#2ECC71';
const RED = '#E74C3C';
const ORANGE = '#F39C12';

type Props = NativeStackScreenProps<EntrenamientosStackParamList, 'EntrenamientoDetalle'>;

// ─── Animation helpers ────────────────────────────────────────

function FadeSlideLeft({ delay = 0, children, style }: { delay?: number; children: React.ReactNode; style?: any }) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateX = useRef(new Animated.Value(-20)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 300, delay, useNativeDriver: true }),
      Animated.timing(translateX, { toValue: 0, duration: 300, delay, useNativeDriver: true }),
    ]).start();
  }, []);
  return <Animated.View style={[{ opacity, transform: [{ translateX }] }, style]}>{children}</Animated.View>;
}

function ScalePressable({ onPress, style, children }: { onPress: () => void; style?: any; children: React.ReactNode }) {
  const scale = useRef(new Animated.Value(1)).current;
  return (
    <Pressable
      onPressIn={() => Animated.spring(scale, { toValue: 0.92, useNativeDriver: true, speed: 50 }).start()}
      onPressOut={() => Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 50 }).start()}
      onPress={onPress}
    >
      <Animated.View style={[{ transform: [{ scale }] }, style]}>{children}</Animated.View>
    </Pressable>
  );
}

// ─────────────────────────────────────────────────────────────

function PlayerRow({ jugador, asistencia, onToggle, index }: {
  jugador: any; asistencia: any; onToggle: (presente: boolean) => void; index: number;
}) {
  const presente = asistencia?.estado === 'asistio';
  const ausente = asistencia?.estado === 'falta_injustificada' || asistencia?.estado === 'falta_justificada';
  const tieneRegistro = asistencia != null;

  return (
    <FadeSlideLeft delay={index * 40}>
      <View style={[
        s.playerRow,
        tieneRegistro && presente && { borderColor: GREEN + '44' },
        tieneRegistro && ausente && { borderColor: RED + '44' },
      ]}>
        <View style={[s.avatar, {
          backgroundColor: tieneRegistro ? (presente ? GREEN : RED) + '22' : '#243550',
          borderColor: tieneRegistro ? (presente ? GREEN : RED) + '66' : '#243550',
        }]}>
          <Text style={[s.avatarText, { color: tieneRegistro ? (presente ? GREEN : RED) : TEXT2 }]}>
            {jugador.nombre[0]}{jugador.apellidos?.[0] ?? ''}
          </Text>
        </View>
        <View style={s.playerInfo}>
          <Text style={s.playerName}>{jugador.nombre} {jugador.apellidos}</Text>
          <Text style={s.playerMeta}>#{jugador.dorsal ?? '—'}  ·  {jugador.posicion?.replace(/_/g, ' ') ?? '—'}</Text>
        </View>
        <View style={s.toggleGroup}>
          <ScalePressable
            onPress={() => onToggle(true)}
            style={[s.toggleBtn, presente && s.toggleBtnOn]}
          >
            <Ionicons name="checkmark" size={16} color={presente ? '#fff' : TEXT2} />
          </ScalePressable>
          <ScalePressable
            onPress={() => onToggle(false)}
            style={[s.toggleBtn, ausente && s.toggleBtnOff]}
          >
            <Ionicons name="close" size={16} color={ausente ? '#fff' : TEXT2} />
          </ScalePressable>
        </View>
      </View>
    </FadeSlideLeft>
  );
}

export default function EntrenamientoDetalleScreen({ route }: Props) {
  const { entrenamientoId } = route.params;
  const { user } = useAuth();
  const qc = useQueryClient();
  const equipoId = user?.equipoId ?? 0;

  const { data: asistencias, refetch } = useQuery({
    queryKey: ['asistencias', entrenamientoId],
    queryFn: () => getAsistenciasByEntrenamiento(entrenamientoId),
  });

  const { data: jugadores } = useQuery({
    queryKey: ['jugadores', equipoId],
    queryFn: () => getJugadoresByEquipo(equipoId),
    enabled: !!equipoId,
  });

  async function handleToggle(jugador: any, presente: boolean) {
    const estado = presente ? 'asistio' : 'falta_injustificada';
    const existente = (asistencias ?? []).find(a => a.jugadorId === jugador.id);
    try {
      if (existente) {
        await actualizarAsistencia(existente.id, { estado });
      } else {
        await registrarAsistencia({ entrenamientoId, jugadorId: jugador.id, estado });
      }
      refetch();
    } catch {
      Alert.alert('Error', 'No se pudo registrar la asistencia');
    }
  }

  const total = jugadores?.length ?? 0;
  const presentes = (asistencias ?? []).filter(a => a.estado === 'asistio').length;
  const ausentes = (asistencias ?? []).filter(a => a.estado !== 'asistio').length;
  const sinRegistrar = total - (asistencias?.length ?? 0);
  const pct = total > 0 ? Math.round((presentes / total) * 100) : 0;

  return (
    <View style={s.container}>
      {/* Resumen */}
      <View style={s.summary}>
        <View style={s.summaryRow}>
          <View style={s.summaryBox}>
            <Text style={[s.summaryNum, { color: GREEN }]}>{presentes}</Text>
            <Text style={s.summaryLabel}>Presentes</Text>
          </View>
          <View style={s.summaryBox}>
            <Text style={[s.summaryNum, { color: RED }]}>{ausentes}</Text>
            <Text style={s.summaryLabel}>Ausentes</Text>
          </View>
          <View style={s.summaryBox}>
            <Text style={[s.summaryNum, { color: TEXT2 }]}>{sinRegistrar}</Text>
            <Text style={s.summaryLabel}>Sin marcar</Text>
          </View>
          <View style={[s.summaryBox, { borderColor: GOLD + '44' }]}>
            <Text style={[s.summaryNum, { color: GOLD }]}>{pct}%</Text>
            <Text style={s.summaryLabel}>Asistencia</Text>
          </View>
        </View>
        {/* Barra de progreso */}
        <View style={s.barBg}>
          <View style={[s.barFill, { width: `${pct}%` as any, backgroundColor: pct >= 75 ? GREEN : pct >= 50 ? GOLD : RED }]} />
        </View>
        <View style={s.barLabels}>
          <Text style={s.barLabelText}>Marcar todos presentes →</Text>
          <TouchableOpacity
            style={s.quickBtn}
            onPress={async () => {
              const todos = jugadores ?? [];
              for (const j of todos) {
                const existente = (asistencias ?? []).find(a => a.jugadorId === j.id);
                if (!existente) {
                  await registrarAsistencia({ entrenamientoId, jugadorId: j.id, estado: 'asistio' }).catch(() => {});
                } else if (existente.estado !== 'asistio') {
                  await actualizarAsistencia(existente.id, { estado: 'asistio' }).catch(() => {});
                }
              }
              refetch();
            }}
          >
            <Ionicons name="checkmark-done" size={16} color={GREEN} />
          </TouchableOpacity>
        </View>
      </View>

      <FlatList
        data={jugadores ?? []}
        keyExtractor={j => j.id.toString()}
        renderItem={({ item, index }) => (
          <PlayerRow
            jugador={item}
            asistencia={(asistencias ?? []).find(a => a.jugadorId === item.id)}
            onToggle={(asistio) => handleToggle(item, asistio)}
            index={index}
          />
        )}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        ListEmptyComponent={
          <View style={s.empty}>
            <Ionicons name="people-outline" size={36} color={TEXT2} />
            <Text style={s.emptyText}>No hay jugadores en el equipo</Text>
          </View>
        }
      />
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: NAVY },
  summary: { backgroundColor: '#0A1628', padding: 16, borderBottomWidth: 1, borderBottomColor: '#1A2D42' },
  summaryRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  summaryBox: {
    flex: 1, backgroundColor: CARD, borderRadius: 10, padding: 10,
    alignItems: 'center', borderWidth: 1, borderColor: '#243550',
  },
  summaryNum: { fontSize: 20, fontWeight: '800', color: TEXT },
  summaryLabel: { fontSize: 9, color: TEXT2, marginTop: 1, fontWeight: '600' },
  barBg: { height: 8, backgroundColor: '#243550', borderRadius: 4, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4 },
  barLabels: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 },
  barLabelText: { fontSize: 11, color: TEXT2 },
  quickBtn: { backgroundColor: GREEN + '22', borderRadius: 8, padding: 6 },
  playerRow: {
    backgroundColor: CARD, borderRadius: 12, padding: 12, marginBottom: 8,
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1, borderColor: '#243550',
  },
  avatar: {
    width: 40, height: 40, borderRadius: 20,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, marginRight: 10,
  },
  avatarText: { fontSize: 13, fontWeight: '700' },
  playerInfo: { flex: 1 },
  playerName: { fontSize: 14, fontWeight: '700', color: TEXT },
  playerMeta: { fontSize: 11, color: TEXT2, marginTop: 2 },
  toggleGroup: { flexDirection: 'row', gap: 6 },
  toggleBtn: {
    width: 34, height: 34, borderRadius: 8,
    backgroundColor: '#243550', alignItems: 'center', justifyContent: 'center',
  },
  toggleBtnOn: { backgroundColor: GREEN },
  toggleBtnOff: { backgroundColor: RED },
  empty: { alignItems: 'center', marginTop: 60, gap: 12 },
  emptyText: { color: TEXT2, fontSize: 14 },
});
