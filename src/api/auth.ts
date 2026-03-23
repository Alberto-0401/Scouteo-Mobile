import axios from 'axios';

const API_URL = 'http://10.0.2.2:8080/api';

export interface LoginResponse {
  token: string;
  rol: string;
  nombre: string;
  apellidos: string;
  clubId: number;
  equipoId: number | null;
  usuarioId: number;
  jugadorId: number | null;
}

export async function loginRequest(email: string, password: string): Promise<LoginResponse> {
  const response = await axios.post<LoginResponse>(`${API_URL}/auth/login`, { email, password });
  return response.data;
}
