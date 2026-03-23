import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getEventosByPartido, createEvento, deleteEvento, EventoPartido } from '../../api/eventos';
import { getAlineacionesByPartido } from '../../api/alineaciones';
import { Partido } from '../../api/partidos';

const NAVY = '#0D1B2A';
const GOLD = '#C9A84C';
const CARD = '#1A2D42';
const SIDEBAR = '#0A1628';
const TEXT_PRIMARY = '#FFFFFF';
const TEXT_SECONDARY = '#8899AA';
const SUCCESS = '#2ECC71';
const ERROR = '#E74C3C';

const TIPOS_EVENTO = [
  { value: 'gol', label: 'Gol', icon: 'football' as const, color: SUCCESS },
  { value: 'tarjeta_amarilla', label: 'T. Amarilla', icon: 'square' as const, color: '#F39C12' },
  { value: 'tarjeta_roja', label: 'T. Roja', icon: 'square' as const, color: ERROR },
  { value: 'cambio', label: 'Cambio', icon: 'swap-horizontal' as const, color: '#3498DB' },
  { value: 'falta', label: 'Falta', icon: 'alert-circle' as const, color: '#9B59B6' },
  { value: 'penalti', label: 'Penalti', icon: 'locate' as const, color: '#E67E22' },
  { value: 'lesion', label: 'Lesión', icon: 'medkit' as const, color: ERROR },
  { value: 'otro', label: 'Otro', icon: 'ellipse' as const, color: TEXT_SECONDARY },
];

function getTipoInfo(tipo: string) {
  return TIPOS_EVENTO.find((t) => t.value === tipo) ?? { label: tipo, icon: 'ellipse' as const, color: TEXT_SECONDARY };
}

interface Props {
  partido: Partido;
  onClose: () => void;
}

export default function EventosPartidoScreen({ partido, onClose }: Props) {
  const queryClient = useQueryClient();
  const [showAddModal, setShowAddModal] = useState(false);
  const [minuto, setMinuto] = useState('');
  const [tipoSeleccionado, setTipoSeleccionado] = useState('gol');
  const [jugadorId, setJugadorId] = useState<number | null>(null);
  const [jugador2Id, setJugador2Id] = useState<number | null>(null);
  const [descripcion, setDescripcion] = useState('');

  const { data: eventos, isLoading } = useQuery({
    queryKey: ['eventos', partido.id],
    queryFn: () => getEventosByPartido(partido.id),
  });

  const { data: alineaciones } = useQuery({
    queryKey: ['alineaciones', partido.id],
    queryFn: () => getAlineacionesByPartido(partido.id),
  });

  const addMutation = useMutation({
    mutationFn: createEvento,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['eventos', partido.id] });
      setShowAddModal(false);
      resetForm();
    },
    onError: () => Alert.alert('Error', 'No se pudo registrar el evento.'),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteEvento,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['eventos', partido.id] }),
    onError: () => Alert.alert('Error', 'No se pudo eliminar el evento.'),
  });

  function resetForm() {
    setMinuto('');
    setTipoSeleccionado('gol');
    setJugadorId(null);
    setJugador2Id(null);
    setDescripcion('');
  }

  function handleAdd() {
    const min = parseInt(minuto, 10);
    if (isNaN(min) || min < 0 || min > 120) {
      Alert.alert('Error', 'Introduce un minuto válido (0-120).');
      return;
    }
    addMutation.mutate({
      partidoId: partido.id,
      minuto: min,
      tipo: tipoSeleccionado,
      jugadorId: jugadorId ?? undefined,
      jugador2Id: jugador2Id ?? undefined,
      descripcion: descripcion.trim() || undefined,
    });
  }

  function confirmDelete(id: number) {
    Alert.alert('Eliminar evento', '¿Seguro que quieres eliminar este evento?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => deleteMutation.mutate(id) },
    ]);
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onClose} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={TEXT_PRIMARY} />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.headerTitle}>Timeline del Partido</Text>
          <Text style={styles.headerSub}>vs {partido.rival}</Text>
        </View>
        <TouchableOpacity onPress={() => setShowAddModal(true)} style={styles.fabBtn}>
          <Ionicons name="add" size={22} color={NAVY} />
        </TouchableOpacity>
      </View>

      {isLoading ? (
        <ActivityIndicator color={GOLD} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={eventos}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="list-outline" size={40} color={TEXT_SECONDARY} />
              <Text style={styles.emptyText}>No hay eventos registrados</Text>
              <Text style={styles.emptyHint}>Pulsa + para añadir el primer evento</Text>
            </View>
          }
          renderItem={({ item, index }) => {
            const tipoInfo = getTipoInfo(item.tipo);
            return (
              <View style={styles.timelineItem}>
                {/* Línea vertical */}
                <View style={styles.timelineLine}>
                  <View style={[styles.timelineDot, { backgroundColor: tipoInfo.color }]} />
                  {index < (eventos?.length ?? 0) - 1 && <View style={styles.timelineConnector} />}
                </View>
                <View style={styles.eventoCard}>
                  <View style={styles.eventoHeader}>
                    <View style={[styles.eventoIconBox, { backgroundColor: tipoInfo.color + '22' }]}>
                      <Ionicons name={tipoInfo.icon} size={18} color={tipoInfo.color} />
                    </View>
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Text style={styles.eventoTipo}>{tipoInfo.label}</Text>
                      {item.jugadorNombre && (
                        <Text style={styles.eventoJugador}>{item.jugadorNombre.trim()}</Text>
                      )}
                      {item.jugador2Nombre && (
                        <Text style={styles.eventoJugador2}>↔ {item.jugador2Nombre.trim()}</Text>
                      )}
                      {item.descripcion && (
                        <Text style={styles.eventoDesc}>{item.descripcion}</Text>
                      )}
                    </View>
                    <View style={styles.minutoBox}>
                      <Text style={styles.minutoText}>{item.minuto}'</Text>
                    </View>
                    <TouchableOpacity onPress={() => confirmDelete(item.id)} style={styles.deleteBtn}>
                      <Ionicons name="trash-outline" size={16} color={ERROR} />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            );
          }}
        />
      )}

      {/* Add Event Modal */}
      <Modal visible={showAddModal} animationType="slide" transparent>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Nuevo Evento</Text>
              <TouchableOpacity onPress={() => { setShowAddModal(false); resetForm(); }}>
                <Ionicons name="close" size={22} color={TEXT_SECONDARY} />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalBody}>
              {/* Minuto */}
              <Text style={styles.fieldLabel}>Minuto</Text>
              <TextInput
                style={styles.textInput}
                value={minuto}
                onChangeText={setMinuto}
                keyboardType="numeric"
                placeholder="Ej: 45"
                placeholderTextColor={TEXT_SECONDARY}
                maxLength={3}
              />

              {/* Tipo de evento */}
              <Text style={styles.fieldLabel}>Tipo de evento</Text>
              <View style={styles.tipoGrid}>
                {TIPOS_EVENTO.map((t) => (
                  <TouchableOpacity
                    key={t.value}
                    style={[
                      styles.tipoChip,
                      tipoSeleccionado === t.value && { backgroundColor: t.color + '33', borderColor: t.color },
                    ]}
                    onPress={() => setTipoSeleccionado(t.value)}
                  >
                    <Ionicons name={t.icon} size={14} color={tipoSeleccionado === t.value ? t.color : TEXT_SECONDARY} />
                    <Text style={[styles.tipoChipText, tipoSeleccionado === t.value && { color: t.color }]}>
                      {t.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Jugador */}
              <Text style={styles.fieldLabel}>Jugador</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.jugadoresScroll}>
                <TouchableOpacity
                  style={[styles.jugadorChip, jugadorId === null && styles.jugadorChipSelected]}
                  onPress={() => setJugadorId(null)}
                >
                  <Text style={[styles.jugadorChipText, jugadorId === null && { color: GOLD }]}>Ninguno</Text>
                </TouchableOpacity>
                {(alineaciones ?? []).map((a) => (
                  <TouchableOpacity
                    key={a.jugadorId}
                    style={[styles.jugadorChip, jugadorId === a.jugadorId && styles.jugadorChipSelected]}
                    onPress={() => setJugadorId(a.jugadorId)}
                  >
                    <Text style={[styles.jugadorChipText, jugadorId === a.jugadorId && { color: GOLD }]}>
                      {a.dorsal} · {a.jugadorNombre}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {/* Jugador 2 (cambios) */}
              {tipoSeleccionado === 'cambio' && (
                <>
                  <Text style={styles.fieldLabel}>Jugador que entra</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.jugadoresScroll}>
                    <TouchableOpacity
                      style={[styles.jugadorChip, jugador2Id === null && styles.jugadorChipSelected]}
                      onPress={() => setJugador2Id(null)}
                    >
                      <Text style={[styles.jugadorChipText, jugador2Id === null && { color: GOLD }]}>Ninguno</Text>
                    </TouchableOpacity>
                    {(alineaciones ?? []).map((a) => (
                      <TouchableOpacity
                        key={a.jugadorId}
                        style={[styles.jugadorChip, jugador2Id === a.jugadorId && styles.jugadorChipSelected]}
                        onPress={() => setJugador2Id(a.jugadorId)}
                      >
                        <Text style={[styles.jugadorChipText, jugador2Id === a.jugadorId && { color: GOLD }]}>
                          {a.dorsal} · {a.jugadorNombre}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </>
              )}

              {/* Descripción */}
              <Text style={styles.fieldLabel}>Descripción (opcional)</Text>
              <TextInput
                style={[styles.textInput, { height: 72, textAlignVertical: 'top' }]}
                value={descripcion}
                onChangeText={setDescripcion}
                placeholder="Notas adicionales..."
                placeholderTextColor={TEXT_SECONDARY}
                multiline
              />
            </ScrollView>
            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={[styles.cancelBtn]}
                onPress={() => { setShowAddModal(false); resetForm(); }}
              >
                <Text style={styles.cancelBtnText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.confirmBtn}
                onPress={handleAdd}
                disabled={addMutation.isPending}
              >
                {addMutation.isPending ? (
                  <ActivityIndicator color={NAVY} size="small" />
                ) : (
                  <Text style={styles.confirmBtnText}>Registrar</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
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
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 16, fontWeight: '700', color: TEXT_PRIMARY },
  headerSub: { fontSize: 12, color: TEXT_SECONDARY },
  fabBtn: {
    backgroundColor: GOLD,
    borderRadius: 22,
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timelineItem: { flexDirection: 'row', marginBottom: 4 },
  timelineLine: { width: 32, alignItems: 'center', paddingTop: 4 },
  timelineDot: { width: 14, height: 14, borderRadius: 7, zIndex: 1 },
  timelineConnector: { width: 2, flex: 1, backgroundColor: '#243550', marginTop: 2 },
  eventoCard: { flex: 1, marginLeft: 8, marginBottom: 12 },
  eventoHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: CARD,
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#243550',
  },
  eventoIconBox: { borderRadius: 8, padding: 8 },
  eventoTipo: { fontSize: 14, fontWeight: '700', color: TEXT_PRIMARY },
  eventoJugador: { fontSize: 13, color: TEXT_SECONDARY, marginTop: 2 },
  eventoJugador2: { fontSize: 12, color: '#3498DB', marginTop: 1 },
  eventoDesc: { fontSize: 12, color: TEXT_SECONDARY, fontStyle: 'italic', marginTop: 2 },
  minutoBox: {
    backgroundColor: NAVY,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginLeft: 8,
  },
  minutoText: { fontSize: 14, fontWeight: '800', color: GOLD },
  deleteBtn: { padding: 6, marginLeft: 4 },
  empty: { alignItems: 'center', paddingTop: 60, gap: 8 },
  emptyText: { color: TEXT_SECONDARY, fontSize: 15, fontWeight: '600' },
  emptyHint: { color: TEXT_SECONDARY + '88', fontSize: 12 },
  modalOverlay: { flex: 1, backgroundColor: '#00000080', justifyContent: 'flex-end' },
  modalContainer: {
    backgroundColor: SIDEBAR,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#243550',
  },
  modalTitle: { fontSize: 17, fontWeight: '700', color: TEXT_PRIMARY },
  modalBody: { padding: 20 },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: TEXT_SECONDARY,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 8,
    marginTop: 16,
  },
  textInput: {
    backgroundColor: NAVY,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#243550',
    color: TEXT_PRIMARY,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  tipoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tipoChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: CARD,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: '#243550',
    gap: 5,
  },
  tipoChipText: { fontSize: 12, fontWeight: '600', color: TEXT_SECONDARY },
  jugadoresScroll: { marginBottom: 4 },
  jugadorChip: {
    backgroundColor: CARD,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#243550',
  },
  jugadorChipSelected: { borderColor: GOLD + '88', backgroundColor: GOLD + '22' },
  jugadorChipText: { color: TEXT_SECONDARY, fontSize: 13, fontWeight: '600' },
  modalFooter: {
    flexDirection: 'row',
    padding: 16,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: '#243550',
  },
  cancelBtn: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: '#243550',
  },
  cancelBtnText: { color: TEXT_SECONDARY, fontWeight: '600', fontSize: 14 },
  confirmBtn: {
    flex: 2,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    backgroundColor: GOLD,
  },
  confirmBtnText: { color: NAVY, fontWeight: '800', fontSize: 14 },
});
