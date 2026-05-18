import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getEntrenamientos,
  getAsistenciasByEntrenamiento,
  registrarAsistencia,
  actualizarAsistencia,
  Entrenamiento,
  AsistenciaEntrenamiento,
} from '../../api/asistencias';
import { getJugadores } from '../../api/jugadores';
import { useTheme, type Theme } from '../../theme';

type EstadoAsistencia = 'asistio' | 'falta_justificada' | 'falta_injustificada';

export default function AsistenciaScreen() {
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const [selectedEntrenamiento, setSelectedEntrenamiento] = useState<Entrenamiento | null>(null);

  const ESTADOS: { key: EstadoAsistencia; icon: string; color: string; label: string }[] = [
    { key: 'asistio',             icon: 'checkmark', color: t.green,  label: 'Asistió'   },
    { key: 'falta_justificada',   icon: 'alert',     color: t.orange, label: 'Justif.'   },
    { key: 'falta_injustificada', icon: 'close',     color: t.red,    label: 'Injust.'   },
  ];

  const { data: entrenamientos, isLoading } = useQuery({
    queryKey: ['entrenamientos'],
    queryFn: getEntrenamientos,
  });

  const sorted = [...(entrenamientos ?? [])].sort(
    (a, b) => new Date(b.fechaHora).getTime() - new Date(a.fechaHora).getTime()
  );

  return (
    <SafeAreaView style={s.safeArea}>
      <View style={s.header}>
        <Text style={s.pageTitle}>ASISTENCIAS</Text>
        <Text style={s.pageSubtitle}>Entrenamientos del equipo</Text>
      </View>

      {isLoading ? (
        <ActivityIndicator color={t.gold} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={sorted}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
          renderItem={({ item }) => (
            <TouchableOpacity style={s.entrenamientoCard} onPress={() => setSelectedEntrenamiento(item)}>
              <View style={s.fechaBox}>
                <Text style={s.fechaDay}>
                  {new Date(item.fechaHora).getDate().toString().padStart(2, '0')}
                </Text>
                <Text style={s.fechaMonth}>
                  {new Date(item.fechaHora).toLocaleDateString('es-ES', { month: 'short' }).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.entrenamientoTitulo}>
                  {item.tipo
                    ? item.tipo.charAt(0).toUpperCase() + item.tipo.slice(1).replace(/_/g, ' ')
                    : 'Entrenamiento'}
                </Text>
                <Text style={s.entrenamientoMeta}>
                  {item.duracionMin} min{item.intensidad ? ` · ${item.intensidad}` : ''}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={t.text2} />
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <View style={s.empty}>
              <Ionicons name="calendar-outline" size={40} color={t.text2} />
              <Text style={s.emptyText}>No hay entrenamientos registrados</Text>
            </View>
          }
        />
      )}

      <Modal visible={selectedEntrenamiento !== null} animationType="slide">
        {selectedEntrenamiento && (
          <AsistenciaDetailScreen
            entrenamiento={selectedEntrenamiento}
            onClose={() => setSelectedEntrenamiento(null)}
            ESTADOS={ESTADOS}
          />
        )}
      </Modal>
    </SafeAreaView>
  );
}

function AsistenciaDetailScreen({
  entrenamiento,
  onClose,
  ESTADOS,
}: {
  entrenamiento: Entrenamiento;
  onClose: () => void;
  ESTADOS: { key: EstadoAsistencia; icon: string; color: string; label: string }[];
}) {
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const queryClient = useQueryClient();

  const { data: asistencias, isLoading: loadingAsistencias } = useQuery({
    queryKey: ['asistencias', entrenamiento.id],
    queryFn: () => getAsistenciasByEntrenamiento(entrenamiento.id),
  });

  const { data: jugadores, isLoading: loadingJugadores } = useQuery({
    queryKey: ['jugadores'],
    queryFn: getJugadores,
  });

  const registrarMutation = useMutation({
    mutationFn: registrarAsistencia,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['asistencias', entrenamiento.id] }),
    onError: () => Alert.alert('Error', 'No se pudo registrar la asistencia.'),
  });

  const actualizarMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Parameters<typeof actualizarAsistencia>[1] }) =>
      actualizarAsistencia(id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['asistencias', entrenamiento.id] }),
    onError: () => Alert.alert('Error', 'No se pudo actualizar la asistencia.'),
  });

  function setEstado(jugadorId: number, estado: EstadoAsistencia) {
    const existing = (asistencias ?? []).find((a) => a.jugadorId === jugadorId);
    if (existing) {
      actualizarMutation.mutate({ id: existing.id, data: { estado } });
    } else {
      registrarMutation.mutate({ entrenamientoId: entrenamiento.id, jugadorId, estado });
    }
  }

  const asistenciaMap = new Map<number, AsistenciaEntrenamiento>(
    (asistencias ?? []).map((a) => [a.jugadorId, a])
  );

  const totalAsistieron    = (asistencias ?? []).filter((a) => a.estado === 'asistio').length;
  const totalJustificadas  = (asistencias ?? []).filter((a) => a.estado === 'falta_justificada').length;
  const totalInjustificadas = (asistencias ?? []).filter((a) => a.estado === 'falta_injustificada').length;

  const isBusy = registrarMutation.isPending || actualizarMutation.isPending;

  return (
    <SafeAreaView style={s.safeArea}>
      <View style={s.header}>
        <TouchableOpacity onPress={onClose} style={{ padding: 4 }}>
          <Ionicons name="arrow-back" size={22} color={t.text} />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={s.headerTitle}>Control de Asistencia</Text>
          <Text style={s.headerSub}>
            {new Date(entrenamiento.fechaHora).toLocaleDateString('es-ES', {
              weekday: 'long', day: '2-digit', month: 'long',
            })}
          </Text>
        </View>
      </View>

      {/* Resumen */}
      <View style={s.summaryCard}>
        <View style={s.summaryItem}>
          <Text style={[s.summaryValue, { color: t.green }]}>{totalAsistieron}</Text>
          <Text style={s.summaryLabel}>Asistieron</Text>
        </View>
        <View style={s.summaryDivider} />
        <View style={s.summaryItem}>
          <Text style={[s.summaryValue, { color: t.orange }]}>{totalJustificadas}</Text>
          <Text style={s.summaryLabel}>Justif.</Text>
        </View>
        <View style={s.summaryDivider} />
        <View style={s.summaryItem}>
          <Text style={[s.summaryValue, { color: t.red }]}>{totalInjustificadas}</Text>
          <Text style={s.summaryLabel}>Injust.</Text>
        </View>
        <View style={s.summaryDivider} />
        <View style={s.summaryItem}>
          <Text style={[s.summaryValue, { color: t.gold }]}>{(jugadores ?? []).length}</Text>
          <Text style={s.summaryLabel}>Total</Text>
        </View>
      </View>

      {/* Leyenda */}
      <View style={s.legend}>
        {ESTADOS.map(e => (
          <View key={e.key} style={s.legendItem}>
            <View style={[s.legendDot, { backgroundColor: e.color }]} />
            <Text style={s.legendText}>{e.label}</Text>
          </View>
        ))}
      </View>

      {(loadingAsistencias || loadingJugadores) ? (
        <ActivityIndicator color={t.gold} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={jugadores ?? []}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
          renderItem={({ item }) => {
            const asistencia = asistenciaMap.get(item.id);
            const estadoActual = asistencia?.estado as EstadoAsistencia | undefined;
            return (
              <View style={s.jugadorRow}>
                <View style={s.dorsalBubble}>
                  <Text style={s.dorsalNum}>{item.dorsal}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.jugadorName}>{item.nombre} {item.apellidos}</Text>
                  <Text style={s.posicionText}>{item.posicion}</Text>
                </View>
                <View style={s.estadoSelector}>
                  {ESTADOS.map(({ key, icon, color }) => (
                    <TouchableOpacity
                      key={key}
                      style={[
                        s.estadoBtn,
                        estadoActual === key
                          ? { backgroundColor: color, borderColor: color }
                          : { backgroundColor: t.bg, borderColor: t.border },
                      ]}
                      onPress={() => setEstado(item.id, key)}
                      disabled={isBusy}
                    >
                      <Ionicons
                        name={icon as any}
                        size={16}
                        color={estadoActual === key ? t.bg : color}
                      />
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

function makeStyles(t: Theme) {
  return StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: t.bg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 14,
      backgroundColor: t.sidebar,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
    },
    pageTitle: { fontSize: 22, fontWeight: '800', color: t.text, letterSpacing: 2, paddingHorizontal: 4 },
    pageSubtitle: { fontSize: 13, color: t.text2, marginTop: 2, paddingHorizontal: 4 },
    headerTitle: { fontSize: 16, fontWeight: '700', color: t.text },
    headerSub: { fontSize: 12, color: t.text2, textTransform: 'capitalize' },
    entrenamientoCard: {
      backgroundColor: t.card,
      borderRadius: 12,
      padding: 14,
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 10,
      borderWidth: 1,
      borderColor: t.border,
    },
    fechaBox: {
      backgroundColor: t.sidebar,
      borderRadius: 8,
      width: 48,
      height: 52,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 14,
      borderWidth: 1,
      borderColor: t.gold + '44',
    },
    fechaDay: { fontSize: 18, fontWeight: '800', color: t.gold },
    fechaMonth: { fontSize: 10, color: t.text2, fontWeight: '600' },
    entrenamientoTitulo: { fontSize: 15, fontWeight: '700', color: t.text },
    entrenamientoMeta: { fontSize: 12, color: t.text2, marginTop: 2 },
    empty: { alignItems: 'center', paddingTop: 60, gap: 10 },
    emptyText: { color: t.text2, fontSize: 14 },
    summaryCard: {
      margin: 16,
      backgroundColor: t.card,
      borderRadius: 12,
      padding: 16,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-around',
      borderWidth: 1,
      borderColor: t.border,
    },
    summaryItem: { alignItems: 'center', flex: 1 },
    summaryValue: { fontSize: 24, fontWeight: '800' },
    summaryLabel: { fontSize: 10, color: t.text2, marginTop: 2 },
    summaryDivider: { width: 1, height: 40, backgroundColor: t.border },
    legend: {
      flexDirection: 'row',
      gap: 16,
      paddingHorizontal: 16,
      paddingBottom: 8,
    },
    legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    legendDot: { width: 8, height: 8, borderRadius: 4 },
    legendText: { fontSize: 11, color: t.text2 },
    jugadorRow: {
      backgroundColor: t.card,
      borderRadius: 12,
      padding: 12,
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 8,
      borderWidth: 1,
      borderColor: t.border,
    },
    dorsalBubble: {
      backgroundColor: t.bg,
      borderRadius: 8,
      width: 36,
      height: 36,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
      borderWidth: 1,
      borderColor: t.gold + '33',
    },
    dorsalNum: { fontSize: 14, fontWeight: '800', color: t.gold },
    jugadorName: { fontSize: 14, fontWeight: '600', color: t.text },
    posicionText: { fontSize: 11, color: t.text2, marginTop: 1 },
    estadoSelector: { flexDirection: 'row', flexShrink: 0, marginLeft: 8 },
    estadoBtn: {
      width: 34,
      height: 34,
      borderRadius: 8,
      borderWidth: 1.5,
      alignItems: 'center',
      justifyContent: 'center',
      marginLeft: 5,
    },
  });
}
