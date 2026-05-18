import React, { useState, useMemo } from 'react';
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
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getAlineacionesByPartido,
  createAlineacion,
  updateAlineacion,
  Alineacion,
} from '../../api/alineaciones';
import { getJugadoresByEquipo } from '../../api/jugadores';
import { Partido } from '../../api/partidos';
import { useTheme, type Theme } from '../../theme';

interface Props {
  partido: Partido;
  onClose: () => void;
}

interface StatsForm {
  minutoEntrada: string;
  minutoSalida: string;
  goles: string;
  asistencias: string;
  tarjetasAmarillas: string;
  tarjetasRojas: string;
  paradas: string;
  golesEncajados: string;
  porteriaCero: boolean;
  valoracion: string;
  notaEntrenador: string;
}

const defaultForm = (): StatsForm => ({
  minutoEntrada: '0',
  minutoSalida: '90',
  goles: '0',
  asistencias: '0',
  tarjetasAmarillas: '0',
  tarjetasRojas: '0',
  paradas: '0',
  golesEncajados: '0',
  porteriaCero: false,
  valoracion: '',
  notaEntrenador: '',
});

export default function AlineacionScreen({ partido, onClose }: Props) {
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const queryClient = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [editingAlineacion, setEditingAlineacion] = useState<Alineacion | null>(null);
  const [selectedJugadorId, setSelectedJugadorId] = useState<number | null>(null);
  const [form, setForm] = useState<StatsForm>(defaultForm());

  const { data: alineaciones, isLoading: loadingAlineaciones } = useQuery({
    queryKey: ['alineaciones', partido.id],
    queryFn: () => getAlineacionesByPartido(partido.id),
  });

  const { data: jugadores } = useQuery({
    queryKey: ['jugadores', partido.equipoId],
    queryFn: () => getJugadoresByEquipo(partido.equipoId),
  });

  const createMutation = useMutation({
    mutationFn: createAlineacion,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['alineaciones', partido.id] });
      setShowModal(false);
    },
    onError: () => Alert.alert('Error', 'No se pudo guardar la alineación.'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Parameters<typeof updateAlineacion>[1] }) =>
      updateAlineacion(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['alineaciones', partido.id] });
      setShowModal(false);
    },
    onError: () => Alert.alert('Error', 'No se pudo actualizar la alineación.'),
  });

  function openEdit(alineacion: Alineacion) {
    setEditingAlineacion(alineacion);
    setForm({
      minutoEntrada: String(alineacion.minutoEntrada),
      minutoSalida: String(alineacion.minutoSalida),
      goles: String(alineacion.goles),
      asistencias: String(alineacion.asistencias),
      tarjetasAmarillas: String(alineacion.tarjetasAmarillas),
      tarjetasRojas: String(alineacion.tarjetasRojas),
      paradas: String(alineacion.paradas),
      golesEncajados: String(alineacion.golesEncajados),
      porteriaCero: alineacion.porteriaCero,
      valoracion: alineacion.valoracion !== null ? String(alineacion.valoracion) : '',
      notaEntrenador: alineacion.notaEntrenador ?? '',
    });
    setShowModal(true);
  }

  function openCreate() {
    setEditingAlineacion(null);
    setSelectedJugadorId(null);
    setForm(defaultForm());
    setShowModal(true);
  }

  function handleSave() {
    const val = form.valoracion !== '' ? parseFloat(form.valoracion) : undefined;
    if (val !== undefined && (val < 0 || val > 10)) {
      Alert.alert('Error', 'La valoración debe estar entre 0 y 10.');
      return;
    }
    const data = {
      minutoEntrada: parseInt(form.minutoEntrada, 10) || 0,
      minutoSalida: parseInt(form.minutoSalida, 10) || 90,
      goles: parseInt(form.goles, 10) || 0,
      asistencias: parseInt(form.asistencias, 10) || 0,
      tarjetasAmarillas: parseInt(form.tarjetasAmarillas, 10) || 0,
      tarjetasRojas: parseInt(form.tarjetasRojas, 10) || 0,
      paradas: parseInt(form.paradas, 10) || 0,
      golesEncajados: parseInt(form.golesEncajados, 10) || 0,
      porteriaCero: form.porteriaCero,
      valoracion: val,
      notaEntrenador: form.notaEntrenador.trim() || undefined,
    };

    if (editingAlineacion) {
      updateMutation.mutate({ id: editingAlineacion.id, data });
    } else {
      if (!selectedJugadorId) {
        Alert.alert('Error', 'Selecciona un jugador.');
        return;
      }
      createMutation.mutate({ partidoId: partido.id, jugadorId: selectedJugadorId, ...data });
    }
  }

  const alineacionIds = new Set((alineaciones ?? []).map((a) => a.jugadorId));
  const jugadoresDisponibles = (jugadores ?? []).filter((j) => !alineacionIds.has(j.id));

  return (
    <SafeAreaView style={s.safeArea}>
      <View style={s.header}>
        <TouchableOpacity onPress={onClose} style={s.backBtn}>
          <Ionicons name="arrow-back" size={22} color={t.text} />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={s.headerTitle}>Alineación</Text>
          <Text style={s.headerSub}>vs {partido.rival}</Text>
        </View>
        <TouchableOpacity onPress={openCreate} style={s.addBtn}>
          <Ionicons name="add" size={22} color={t.bg} />
        </TouchableOpacity>
      </View>

      {loadingAlineaciones ? (
        <ActivityIndicator color={t.gold} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={alineaciones}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
          ListEmptyComponent={
            <View style={s.empty}>
              <Ionicons name="people-outline" size={40} color={t.text2} />
              <Text style={s.emptyText}>Sin jugadores alineados</Text>
              <Text style={s.emptyHint}>Pulsa + para añadir jugadores</Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity style={s.jugadorCard} onPress={() => openEdit(item)}>
              <View style={s.dorsalBox}>
                <Text style={s.dorsalText}>{item.dorsal}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.jugadorName}>{item.jugadorNombre} {item.jugadorApellidos}</Text>
                <Text style={s.minutos}>{item.minutoEntrada}' - {item.minutoSalida}' ({item.minutosJugados} min)</Text>
              </View>
              <View style={s.statsRow}>
                {item.goles > 0 && <StatBubble icon="football" value={item.goles} color={t.green} />}
                {item.asistencias > 0 && <StatBubble icon="hand-left" value={item.asistencias} color={t.blue} />}
                {item.tarjetasAmarillas > 0 && <StatBubble icon="square" value={item.tarjetasAmarillas} color={t.orange} />}
                {item.tarjetasRojas > 0 && <StatBubble icon="square" value={item.tarjetasRojas} color={t.red} />}
                {item.valoracion !== null && (
                  <View style={s.valoracionBadge}>
                    <Text style={s.valoracionText}>{Number(item.valoracion).toFixed(1)}</Text>
                  </View>
                )}
              </View>
              <Ionicons name="chevron-forward" size={16} color={t.text2} />
            </TouchableOpacity>
          )}
        />
      )}

      <Modal visible={showModal} animationType="slide" transparent>
        <View style={s.modalOverlay}>
          <View style={s.modalContainer}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>
                {editingAlineacion ? 'Editar Stats' : 'Añadir Jugador'}
              </Text>
              <TouchableOpacity onPress={() => setShowModal(false)}>
                <Ionicons name="close" size={22} color={t.text2} />
              </TouchableOpacity>
            </View>
            <ScrollView style={s.modalBody} keyboardShouldPersistTaps="handled">
              {!editingAlineacion && (
                <>
                  <Text style={s.fieldLabel}>Jugador</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
                    {jugadoresDisponibles.map((j) => (
                      <TouchableOpacity
                        key={j.id}
                        style={[s.jugadorChip, selectedJugadorId === j.id && s.jugadorChipSelected]}
                        onPress={() => setSelectedJugadorId(j.id)}
                      >
                        <Text style={[s.jugadorChipText, selectedJugadorId === j.id && { color: t.gold }]}>
                          {j.dorsal} · {j.nombre} {j.apellidos}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </>
              )}

              <View style={s.formRow}>
                <View style={s.formField}>
                  <Text style={s.fieldLabel}>Min. Entrada</Text>
                  <TextInput style={s.textInput} value={form.minutoEntrada}
                    onChangeText={(v) => setForm({ ...form, minutoEntrada: v })}
                    keyboardType="numeric" placeholderTextColor={t.text2} />
                </View>
                <View style={s.formField}>
                  <Text style={s.fieldLabel}>Min. Salida</Text>
                  <TextInput style={s.textInput} value={form.minutoSalida}
                    onChangeText={(v) => setForm({ ...form, minutoSalida: v })}
                    keyboardType="numeric" placeholderTextColor={t.text2} />
                </View>
              </View>

              <View style={s.formRow}>
                <NumericField label="Goles" value={form.goles} onChange={(v) => setForm({ ...form, goles: v })} t={t} s={s} />
                <NumericField label="Asist." value={form.asistencias} onChange={(v) => setForm({ ...form, asistencias: v })} t={t} s={s} />
                <NumericField label="Amarillas" value={form.tarjetasAmarillas} onChange={(v) => setForm({ ...form, tarjetasAmarillas: v })} t={t} s={s} />
                <NumericField label="Rojas" value={form.tarjetasRojas} onChange={(v) => setForm({ ...form, tarjetasRojas: v })} t={t} s={s} />
              </View>
              <View style={s.formRow}>
                <NumericField label="Paradas" value={form.paradas} onChange={(v) => setForm({ ...form, paradas: v })} t={t} s={s} />
                <NumericField label="G. Encaj." value={form.golesEncajados} onChange={(v) => setForm({ ...form, golesEncajados: v })} t={t} s={s} />
              </View>

              <View style={s.switchRow}>
                <Text style={s.fieldLabel}>Portería a cero</Text>
                <Switch
                  value={form.porteriaCero}
                  onValueChange={(v) => setForm({ ...form, porteriaCero: v })}
                  thumbColor={form.porteriaCero ? t.gold : t.text2}
                  trackColor={{ false: t.border, true: t.gold + '55' }}
                />
              </View>

              <Text style={s.fieldLabel}>Valoración (0–10)</Text>
              <TextInput
                style={s.textInput}
                value={form.valoracion}
                onChangeText={(v) => setForm({ ...form, valoracion: v })}
                keyboardType="decimal-pad"
                placeholder="Ej: 7.5"
                placeholderTextColor={t.text2}
              />

              <Text style={s.fieldLabel}>Nota del entrenador</Text>
              <TextInput
                style={[s.textInput, { height: 72, textAlignVertical: 'top' }]}
                value={form.notaEntrenador}
                onChangeText={(v) => setForm({ ...form, notaEntrenador: v })}
                placeholder="Observaciones..."
                placeholderTextColor={t.text2}
                multiline
              />
            </ScrollView>
            <View style={s.modalFooter}>
              <TouchableOpacity style={s.cancelBtn} onPress={() => setShowModal(false)}>
                <Text style={s.cancelBtnText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={s.confirmBtn}
                onPress={handleSave}
                disabled={createMutation.isPending || updateMutation.isPending}
              >
                {(createMutation.isPending || updateMutation.isPending) ? (
                  <ActivityIndicator color={t.bg} size="small" />
                ) : (
                  <Text style={s.confirmBtnText}>Guardar</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function NumericField({ label, value, onChange, t, s }: { label: string; value: string; onChange: (v: string) => void; t: Theme; s: any }) {
  return (
    <View style={{ flex: 1, marginHorizontal: 4 }}>
      <Text style={{ fontSize: 10, fontWeight: '700', color: t.text2, textTransform: 'uppercase', marginBottom: 4 }}>{label}</Text>
      <TextInput
        style={[s.textInput, { textAlign: 'center', paddingHorizontal: 6 }]}
        value={value}
        onChangeText={onChange}
        keyboardType="numeric"
        placeholderTextColor={t.text2}
      />
    </View>
  );
}

function StatBubble({ icon, value, color }: { icon: keyof typeof Ionicons.glyphMap; value: number; color: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginRight: 6, gap: 2 }}>
      <Ionicons name={icon} size={11} color={color} />
      <Text style={{ fontSize: 11, color, fontWeight: '700' }}>{value}</Text>
    </View>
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
    backBtn: { padding: 4 },
    headerTitle: { fontSize: 16, fontWeight: '700', color: t.text },
    headerSub: { fontSize: 12, color: t.text2 },
    addBtn: {
      backgroundColor: t.gold,
      borderRadius: 22,
      width: 40,
      height: 40,
      alignItems: 'center',
      justifyContent: 'center',
    },
    jugadorCard: {
      backgroundColor: t.card,
      borderRadius: 12,
      padding: 14,
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 10,
      borderWidth: 1,
      borderColor: t.border,
    },
    dorsalBox: {
      backgroundColor: t.bg,
      borderRadius: 8,
      width: 38,
      height: 38,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
      borderWidth: 1,
      borderColor: t.gold + '44',
    },
    dorsalText: { fontSize: 15, fontWeight: '800', color: t.gold },
    jugadorName: { fontSize: 14, fontWeight: '700', color: t.text },
    minutos: { fontSize: 11, color: t.text2, marginTop: 2 },
    statsRow: { flexDirection: 'row', alignItems: 'center', marginRight: 8 },
    valoracionBadge: {
      backgroundColor: t.gold + '22',
      borderRadius: 6,
      paddingHorizontal: 6,
      paddingVertical: 2,
      marginRight: 6,
    },
    valoracionText: { fontSize: 12, color: t.gold, fontWeight: '800' },
    empty: { alignItems: 'center', paddingTop: 60, gap: 8 },
    emptyText: { color: t.text2, fontSize: 15, fontWeight: '600' },
    emptyHint: { color: t.text2 + '88', fontSize: 12 },
    modalOverlay: { flex: 1, backgroundColor: '#00000080', justifyContent: 'flex-end' },
    modalContainer: {
      backgroundColor: t.sidebar,
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      maxHeight: '92%',
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: 20,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
    },
    modalTitle: { fontSize: 17, fontWeight: '700', color: t.text },
    modalBody: { padding: 16 },
    fieldLabel: {
      fontSize: 10,
      fontWeight: '700',
      color: t.text2,
      textTransform: 'uppercase',
      letterSpacing: 0.8,
      marginBottom: 6,
      marginTop: 12,
    },
    textInput: {
      backgroundColor: t.bg,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: t.border,
      color: t.text,
      paddingHorizontal: 12,
      paddingVertical: 11,
      fontSize: 14,
    },
    formRow: { flexDirection: 'row', marginHorizontal: -4 },
    formField: { flex: 1, marginHorizontal: 4 },
    switchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 12,
    },
    jugadorChip: {
      backgroundColor: t.card,
      borderRadius: 8,
      paddingHorizontal: 12,
      paddingVertical: 8,
      marginRight: 8,
      borderWidth: 1,
      borderColor: t.border,
    },
    jugadorChipSelected: { borderColor: t.gold + '88', backgroundColor: t.gold + '22' },
    jugadorChipText: { color: t.text2, fontSize: 13, fontWeight: '600' },
    modalFooter: {
      flexDirection: 'row',
      padding: 16,
      gap: 12,
      borderTopWidth: 1,
      borderTopColor: t.border,
    },
    cancelBtn: {
      flex: 1,
      borderRadius: 10,
      paddingVertical: 14,
      alignItems: 'center',
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.border,
    },
    cancelBtnText: { color: t.text2, fontWeight: '600', fontSize: 14 },
    confirmBtn: {
      flex: 2,
      borderRadius: 10,
      paddingVertical: 14,
      alignItems: 'center',
      backgroundColor: t.gold,
    },
    confirmBtnText: { color: t.bg, fontWeight: '800', fontSize: 14 },
  });
}
