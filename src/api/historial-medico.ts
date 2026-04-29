import client from './client';

export interface HistorialMedico {
  id: number;
  jugadorId: number;
  jugadorNombre: string;
  tipoLesion: string;
  zonaAfectada: string | null;
  fechaLesion: string;
  fechaRecuperacionEst: string | null;
  fechaAlta: string | null;
  diasFuera: number | null;
  observaciones: string | null;
  createdAt: string;
}

export async function getHistorialByJugador(jugadorId: number): Promise<HistorialMedico[]> {
  const response = await client.get<HistorialMedico[]>(`/historial-medico/jugador/${jugadorId}`);
  return response.data;
}
