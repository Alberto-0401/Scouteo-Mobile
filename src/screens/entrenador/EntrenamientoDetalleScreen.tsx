import React, { useRef, useEffect, useMemo } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, Alert, Pressable, Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  getAsistenciasByEntrenamiento, registrarAsistencia, actualizarAsistencia,
} from '../../api/asistencias';
import { getJugadores } from '../../api/jugadores';
import { useAuth } from '../../context/AuthContext';
import { useTheme, type Theme } from '../../theme';

type EstadoAsistencia = 'asistio' | 'falta_justificada' | 'falta_injustificada';
import type { EntrenamientosStackParamList } from '../../navigation/EntrenadorNavigator';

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

function PlayerRow({ jugador, asistencia, onSetEstado, index }: {
  jugador: any; asistencia: any; onSetEstado: (e: EstadoAsistencia) => void; index: number;
}) {
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);

  const BOTONES: { estado: EstadoAsistencia; icon: string; color: string }[] = [
    { estado: 'asistio',             icon: 'checkmark',    color: t.green  },
    { estado: 'falta_justificada',   icon: 'alert-circle', color: t.orange },
    { estado: 'falta_injustificada', icon: 'close',        color: t.red    },
  ];

  const estadoActual: EstadoAsistencia | undefined = asistencia?.estado;
  const colorAvatar = estadoActual === 'asistio' ? t.green : estadoActual ? t.red : undefined;

  return (
    <FadeSlideLeft delay={index * 40}>
      <View style={[
        s.playerRow,
        estadoActual === 'asistio' && { borderColor: t.green + '44' },
        estadoActual === 'falta_justificada' && { borderColor: t.orange + '44' },
        estadoActual === 'falta_injustificada' && { borderColor: t.red + '44' },
      ]}>
        <View style={[s.avatar, {
          backgroundColor: colorAvatar ? colorAvatar + '22' : t.metaChip,
          borderColor: colorAvatar ? colorAvatar + '66' : t.metaChip,
        }]}>
          <Text style={[s.avatarText, { color: colorAvatar ?? t.text2 }]}>
            {jugador.nombre[0]}{jugador.apellidos?.[0] ?? ''}
          </Text>
        </View>
        <View style={s.playerInfo}>
          <Text style={s.playerName}>{jugador.nombre} {jugador.apellidos}</Text>
          <Text style={s.playerMeta}>#{jugador.dorsal ?? '—'}  ·  {jugador.posicion?.replace(/_/g, ' ') ?? '—'}</Text>
        </View>
        <View style={s.toggleGroup}>
          {BOTONES.map(({ estado, icon, color }) => (
            <ScalePressable
              key={estado}
              onPress={() => onSetEstado(estado)}
              style={[
                s.toggleBtn,
                estadoActual === estado
                  ? { backgroundColor: color }
                  : { backgroundColor: t.metaChip },
              ]}
            >
              <Ionicons name={icon as any} size={16} color={estadoActual === estado ? '#fff' : color} />
            </ScalePressable>
          ))}
        </View>
      </View>
    </FadeSlideLeft>
  );
}

export default function EntrenamientoDetalleScreen({ route }: Props) {
  const { entrenamientoId } = route.params;
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);

  const { data: asistencias, refetch } = useQuery({
    queryKey: ['asistencias', entrenamientoId],
    queryFn: () => getAsistenciasByEntrenamiento(entrenamientoId),
  });

  const { data: jugadores } = useQuery({
    queryKey: ['jugadores'],
    queryFn: getJugadores,
  });

  async function handleSetEstado(jugador: any, estado: EstadoAsistencia) {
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
  const presentes       = (asistencias ?? []).filter(a => a.estado === 'asistio').length;
  const justificadas    = (asistencias ?? []).filter(a => a.estado === 'falta_justificada').length;
  const injustificadas  = (asistencias ?? []).filter(a => a.estado === 'falta_injustificada').length;
  const sinRegistrar    = total - (asistencias?.length ?? 0);
  const pct = total > 0 ? Math.round((presentes / total) * 100) : 0;

  return (
    <View style={s.container}>
      {/* Resumen */}
      <View style={s.summary}>
        <View style={s.summaryRow}>
          <View style={s.summaryBox}>
            <Text style={[s.summaryNum, { color: t.green }]}>{presentes}</Text>
            <Text style={s.summaryLabel}>Presentes</Text>
          </View>
          <View style={s.summaryBox}>
            <Text style={[s.summaryNum, { color: t.orange }]}>{justificadas}</Text>
            <Text style={s.summaryLabel}>Justif.</Text>
          </View>
          <View style={s.summaryBox}>
            <Text style={[s.summaryNum, { color: t.red }]}>{injustificadas}</Text>
            <Text style={s.summaryLabel}>Injust.</Text>
          </View>
          <View style={s.summaryBox}>
            <Text style={[s.summaryNum, { color: t.text2 }]}>{sinRegistrar}</Text>
            <Text style={s.summaryLabel}>Sin marcar</Text>
          </View>
          <View style={[s.summaryBox, { borderColor: t.gold + '44' }]}>
            <Text style={[s.summaryNum, { color: t.gold }]}>{pct}%</Text>
            <Text style={s.summaryLabel}>Asistencia</Text>
          </View>
        </View>
        {/* Barra de progreso */}
        <View style={s.barBg}>
          <View style={[s.barFill, { width: `${pct}%` as any, backgroundColor: pct >= 75 ? t.green : pct >= 50 ? t.gold : t.red }]} />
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
            <Ionicons name="checkmark-done" size={16} color={t.green} />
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
            onSetEstado={(estado) => handleSetEstado(item, estado)}
            index={index}
          />
        )}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        ListEmptyComponent={
          <View style={s.empty}>
            <Ionicons name="people-outline" size={36} color={t.text2} />
            <Text style={s.emptyText}>No hay jugadores en el equipo</Text>
          </View>
        }
      />
    </View>
  );
}

function makeStyles(t: Theme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: t.bg },
    summary: { backgroundColor: t.sidebar, padding: 16, borderBottomWidth: 1, borderBottomColor: t.card },
    summaryRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
    summaryBox: {
      flex: 1, backgroundColor: t.card, borderRadius: 10, padding: 10,
      alignItems: 'center', borderWidth: 1, borderColor: t.border,
    },
    summaryNum: { fontSize: 20, fontWeight: '800', color: t.text },
    summaryLabel: { fontSize: 9, color: t.text2, marginTop: 1, fontWeight: '600' },
    barBg: { height: 8, backgroundColor: t.border, borderRadius: 4, overflow: 'hidden' },
    barFill: { height: 8, borderRadius: 4 },
    barLabels: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 },
    barLabelText: { fontSize: 11, color: t.text2 },
    quickBtn: { backgroundColor: t.green + '22', borderRadius: 8, padding: 6 },
    playerRow: {
      backgroundColor: t.card, borderRadius: 12, padding: 12, marginBottom: 8,
      flexDirection: 'row', alignItems: 'center',
      borderWidth: 1, borderColor: t.border,
    },
    avatar: {
      width: 40, height: 40, borderRadius: 20,
      alignItems: 'center', justifyContent: 'center',
      borderWidth: 1, marginRight: 10,
    },
    avatarText: { fontSize: 13, fontWeight: '700' },
    playerInfo: { flex: 1 },
    playerName: { fontSize: 14, fontWeight: '700', color: t.text },
    playerMeta: { fontSize: 11, color: t.text2, marginTop: 2 },
    toggleGroup: { flexDirection: 'row', flexShrink: 0 },
    toggleBtn: {
      width: 34, height: 34, borderRadius: 8, marginLeft: 5,
      alignItems: 'center', justifyContent: 'center',
    },
    empty: { alignItems: 'center', marginTop: 60, gap: 12 },
    emptyText: { color: t.text2, fontSize: 14 },
  });
}
