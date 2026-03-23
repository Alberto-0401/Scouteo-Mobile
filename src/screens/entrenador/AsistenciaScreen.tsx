import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  Alert,
  Switch,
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

const NAVY = '#0D1B2A';
const GOLD = '#C9A84C';
const CARD = '#1A2D42';
const SIDEBAR = '#0A1628';
const TEXT_PRIMARY = '#FFFFFF';
const TEXT_SECONDARY = '#8899AA';
const SUCCESS = '#2ECC71';
const ERROR = '#E74C3C';

export default function AsistenciaScreen() {
  const [selectedEntrenamiento, setSelectedEntrenamiento] = useState<Entrenamiento | null>(null);

  const { data: entrenamientos, isLoading } = useQuery({
    queryKey: ['entrenamientos'],
    queryFn: getEntrenamientos,
  });

  const sorted = [...(entrenamientos ?? [])].sort(
    (a, b) => new Date(b.fechaHora).getTime() - new Date(a.fechaHora).getTime()
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.pageTitle}>ASISTENCIAS</Text>
        <Text style={styles.pageSubtitle}>Entrenamientos del equipo</Text>
      </View>

      {isLoading ? (
        <ActivityIndicator color={GOLD} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={sorted}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.entrenamientoCard} onPress={() => setSelectedEntrenamiento(item)}>
              <View style={styles.fechaBox}>
                <Text style={styles.fechaDay}>
                  {new Date(item.fechaHora).getDate().toString().padStart(2, '0')}
                </Text>
                <Text style={styles.fechaMonth}>
                  {new Date(item.fechaHora).toLocaleDateString('es-ES', { month: 'short' }).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.entrenamientoTitulo}>
                  {item.descripcion ?? 'Entrenamiento'}
                </Text>
                <Text style={styles.entrenamientoMeta}>
                  {item.lugar ?? 'Sin lugar'} · {item.duracionMin} min
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={TEXT_SECONDARY} />
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="calendar-outline" size={40} color={TEXT_SECONDARY} />
              <Text style={styles.emptyText}>No hay entrenamientos registrados</Text>
            </View>
          }
        />
      )}

      <Modal visible={selectedEntrenamiento !== null} animationType="slide">
        {selectedEntrenamiento && (
          <AsistenciaDetailScreen
            entrenamiento={selectedEntrenamiento}
            onClose={() => setSelectedEntrenamiento(null)}
          />
        )}
      </Modal>
    </SafeAreaView>
  );
}

function AsistenciaDetailScreen({
  entrenamiento,
  onClose,
}: {
  entrenamiento: Entrenamiento;
  onClose: () => void;
}) {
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

  function toggleAsistencia(jugadorId: number) {
    const existing = (asistencias ?? []).find((a) => a.jugadorId === jugadorId);
    if (existing) {
      actualizarMutation.mutate({ id: existing.id, data: { asistio: !existing.asistio } });
    } else {
      registrarMutation.mutate({ entrenamientoId: entrenamiento.id, jugadorId, asistio: true });
    }
  }

  const asistenciaMap = new Map((asistencias ?? []).map((a) => [a.jugadorId, a]));
  const totalAsistieron = (asistencias ?? []).filter((a) => a.asistio).length;
  const total = (jugadores ?? []).length;

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onClose} style={{ padding: 4 }}>
          <Ionicons name="arrow-back" size={22} color={TEXT_PRIMARY} />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.headerTitle}>Control de Asistencia</Text>
          <Text style={styles.headerSub}>
            {new Date(entrenamiento.fechaHora).toLocaleDateString('es-ES', {
              weekday: 'long', day: '2-digit', month: 'long',
            })}
          </Text>
        </View>
      </View>

      {/* Resumen */}
      <View style={styles.summaryCard}>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>{totalAsistieron}</Text>
          <Text style={styles.summaryLabel}>Asistieron</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={[styles.summaryValue, { color: ERROR }]}>{total - totalAsistieron}</Text>
          <Text style={styles.summaryLabel}>Ausentes</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={[styles.summaryValue, { color: GOLD }]}>{total}</Text>
          <Text style={styles.summaryLabel}>Total</Text>
        </View>
      </View>

      {(loadingAsistencias || loadingJugadores) ? (
        <ActivityIndicator color={GOLD} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={jugadores ?? []}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
          renderItem={({ item }) => {
            const asistencia = asistenciaMap.get(item.id);
            const asistio = asistencia?.asistio ?? false;
            return (
              <View style={styles.jugadorRow}>
                <View style={styles.dorsalBubble}>
                  <Text style={styles.dorsalNum}>{item.dorsal}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.jugadorName}>{item.nombre} {item.apellidos}</Text>
                  <Text style={styles.posicionText}>{item.posicion}</Text>
                </View>
                <TouchableOpacity
                  style={[styles.toggleBtn, asistio ? styles.toggleBtnYes : styles.toggleBtnNo]}
                  onPress={() => toggleAsistencia(item.id)}
                  disabled={registrarMutation.isPending || actualizarMutation.isPending}
                >
                  <Ionicons
                    name={asistio ? 'checkmark' : 'close'}
                    size={18}
                    color={asistio ? NAVY : TEXT_SECONDARY}
                  />
                  <Text style={[styles.toggleText, { color: asistio ? NAVY : TEXT_SECONDARY }]}>
                    {asistio ? 'Asistió' : 'Ausente'}
                  </Text>
                </TouchableOpacity>
              </View>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: NAVY },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: SIDEBAR,
    borderBottomWidth: 1,
    borderBottomColor: '#243550',
  },
  pageTitle: { fontSize: 22, fontWeight: '800', color: TEXT_PRIMARY, letterSpacing: 2, paddingHorizontal: 4 },
  pageSubtitle: { fontSize: 13, color: TEXT_SECONDARY, marginTop: 2, paddingHorizontal: 4 },
  headerTitle: { fontSize: 16, fontWeight: '700', color: TEXT_PRIMARY },
  headerSub: { fontSize: 12, color: TEXT_SECONDARY, textTransform: 'capitalize' },
  entrenamientoCard: {
    backgroundColor: CARD,
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#243550',
  },
  fechaBox: {
    backgroundColor: SIDEBAR,
    borderRadius: 8,
    width: 48,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
    borderWidth: 1,
    borderColor: GOLD + '44',
  },
  fechaDay: { fontSize: 18, fontWeight: '800', color: GOLD },
  fechaMonth: { fontSize: 10, color: TEXT_SECONDARY, fontWeight: '600' },
  entrenamientoTitulo: { fontSize: 15, fontWeight: '700', color: TEXT_PRIMARY },
  entrenamientoMeta: { fontSize: 12, color: TEXT_SECONDARY, marginTop: 2 },
  empty: { alignItems: 'center', paddingTop: 60, gap: 10 },
  emptyText: { color: TEXT_SECONDARY, fontSize: 14 },
  summaryCard: {
    margin: 16,
    backgroundColor: CARD,
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderWidth: 1,
    borderColor: '#243550',
  },
  summaryItem: { alignItems: 'center', flex: 1 },
  summaryValue: { fontSize: 28, fontWeight: '800', color: SUCCESS },
  summaryLabel: { fontSize: 11, color: TEXT_SECONDARY, marginTop: 2 },
  summaryDivider: { width: 1, height: 40, backgroundColor: '#243550' },
  jugadorRow: {
    backgroundColor: CARD,
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#243550',
  },
  dorsalBubble: {
    backgroundColor: NAVY,
    borderRadius: 8,
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    borderWidth: 1,
    borderColor: GOLD + '33',
  },
  dorsalNum: { fontSize: 14, fontWeight: '800', color: GOLD },
  jugadorName: { fontSize: 14, fontWeight: '600', color: TEXT_PRIMARY },
  posicionText: { fontSize: 11, color: TEXT_SECONDARY, marginTop: 1 },
  toggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 5,
  },
  toggleBtnYes: { backgroundColor: SUCCESS },
  toggleBtnNo: { backgroundColor: NAVY, borderWidth: 1, borderColor: '#243550' },
  toggleText: { fontSize: 12, fontWeight: '700' },
});
