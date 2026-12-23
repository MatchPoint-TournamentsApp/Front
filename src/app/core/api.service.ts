import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom, Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import * as M from './models';
import { localizeBack } from './back-labels';
import { tr } from './i18n';

/** Cliente de la API de MatchZone. Todas las llamadas devuelven promesas con errores legibles (los del Back, en español). */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  private base = environment.apiUrl;

  private run<T>(o: Observable<T>): Promise<T> {
    return firstValueFrom(o).then(localizeBack).catch((e: HttpErrorResponse) => {
      if (!(e instanceof HttpErrorResponse)) throw e;
      const msg = e.error?.message
        ?? (e.status === 0 ? tr('No se puede conectar con el servidor de MatchZone') : tr('Error {s}', { s: e.status }));
      throw new Error(msg);
    });
  }
  private get<T>(u: string) { return this.run(this.http.get<T>(this.base + u)); }
  private post<T>(u: string, b: unknown = {}) { return this.run(this.http.post<T>(this.base + u, b)); }
  private put<T>(u: string, b: unknown) { return this.run(this.http.put<T>(this.base + u, b)); }
  private patch<T>(u: string, b: unknown) { return this.run(this.http.patch<T>(this.base + u, b)); }
  private del<T = void>(u: string) { return this.run(this.http.delete<T>(this.base + u)); }

  // perfil
  me() { return this.get<M.Profile>('/me'); }
  updateMe(b: { fullName?: string; phone?: string }) { return this.put<M.Profile>('/me', b); }

  // clubes y pistas
  myClubs() { return this.get<M.ClubSummary[]>('/clubs'); }
  club(id: string) { return this.get<M.Club>(`/clubs/${id}`); }
  createClub(b: M.ClubRequest) { return this.post<M.Club>('/clubs', b); }
  updateClub(id: string, b: M.ClubRequest) { return this.put<M.Club>(`/clubs/${id}`, b); }
  deleteClub(id: string) { return this.del(`/clubs/${id}`); }
  addCourt(clubId: string, name?: string) { return this.post<M.Court>(`/clubs/${clubId}/courts`, { name }); }
  updateCourt(id: string, b: Partial<M.Court>) { return this.put<M.Court>(`/courts/${id}`, b); }
  deleteCourt(id: string) { return this.del(`/courts/${id}`); }

  // torneos
  clubTournaments(clubId: string) { return this.get<M.TournamentSummary[]>(`/clubs/${clubId}/tournaments`); }
  createTournament(clubId: string, b: M.TournamentRequest) { return this.post<M.Tournament>(`/clubs/${clubId}/tournaments`, b); }
  /** Pedir un torneo nuevo con la configuración de otro del club (se crea cuando MatchZone lo aprueba). */
  requestTournamentCopy(clubId: string, b: M.CopyRequest) { return this.post<M.CopyRequestView>(`/clubs/${clubId}/tournament-copies`, b); }
  tournamentCopies(clubId: string) { return this.get<M.CopyRequestView[]>(`/clubs/${clubId}/tournament-copies`); }
  cancelTournamentCopy(id: string) { return this.del(`/tournament-copies/${id}`); }
  tournament(id: string) { return this.get<M.Tournament>(`/tournaments/${id}`); }
  updateTournament(id: string, b: M.TournamentRequest) { return this.put<M.Tournament>(`/tournaments/${id}`, b); }
  /** Guía de configuración terminada (true) o para volver a abrirla (false). */
  setSetupCompleted(id: string, completed: boolean) { return this.put<M.Tournament>(`/tournaments/${id}/setup`, { completed }); }
  /** Lo manda a la papelera: se puede restaurar durante 30 días. */
  deleteTournament(id: string) { return this.del(`/tournaments/${id}`); }
  trash(clubId: string) { return this.get<M.TrashedTournament[]>(`/clubs/${clubId}/tournaments/trash`); }
  restoreTournament(id: string) { return this.post<void>(`/tournaments/${id}/restore`); }
  setDays(id: string, days: M.Day[], finalsLastDay?: boolean) {
    return this.put<M.Tournament>(`/tournaments/${id}/days${finalsLastDay == null ? '' : '?finalsLastDay=' + finalsLastDay}`, days);
  }
  previewDays(id: string, days: M.Day[], finalsLastDay: boolean) {
    return this.post<M.RestrictionLoss[]>(`/tournaments/${id}/days/preview?finalsLastDay=${finalsLastDay}`, days);
  }
  setCourtBands(id: string, bands: M.CourtBand[]) { return this.put<M.Tournament>(`/tournaments/${id}/court-bands`, bands); }
  capacity(id: string) { return this.get<M.Capacity>(`/tournaments/${id}/capacity`); }
  setDurationBands(id: string, bands: M.DurationBand[]) { return this.put<M.Tournament>(`/tournaments/${id}/duration-bands`, bands); }
  setCourts(id: string, courtIds: string[]) { return this.put<M.Tournament>(`/tournaments/${id}/courts`, courtIds); }
  board(id: string) { return this.get<M.Board>(`/tournaments/${id}/board`); }
  players(id: string) { return this.get<M.Player[]>(`/tournaments/${id}/players`); }

  // patrocinadores
  addSponsor(tid: string, b: Partial<M.Sponsor>) { return this.post<M.Sponsor>(`/tournaments/${tid}/sponsors`, b); }
  updateSponsor(id: string, b: Partial<M.Sponsor>) { return this.put<M.Sponsor>(`/sponsors/${id}`, b); }
  deleteSponsor(id: string) { return this.del(`/sponsors/${id}`); }

  // categorías y parejas
  addCategory(tid: string, b: Partial<M.Category>) { return this.post<M.Category>(`/tournaments/${tid}/categories`, b); }
  updateCategory(id: string, b: Partial<M.Category>) { return this.put<M.Category>(`/categories/${id}`, b); }
  deleteCategory(id: string) { return this.del(`/categories/${id}`); }
  pairs(categoryId: string) { return this.get<M.PairView[]>(`/categories/${categoryId}/pairs`); }
  addPair(categoryId: string, b: M.PairRequest) { return this.post<M.PairView>(`/categories/${categoryId}/pairs`, b); }
  updatePair(id: string, b: M.PairRequest) { return this.put<M.PairView>(`/pairs/${id}`, b); }
  /** Pagos de inscripción de los jugadores, por categoría. */
  payments(tid: string) { return this.get<M.CategoryPayments[]>(`/tournaments/${tid}/payments`); }
  paymentsByPlayer(tid: string) { return this.get<M.PlayerAccounts>(`/tournaments/${tid}/payments/players`); }
  setPlayerAllPaid(playerId: string, paid: boolean) { return this.put<M.PlayerAccount>(`/players/${playerId}/payments`, { paid }); }
  setPlayerPaid(pairId: string, player: 1 | 2, paid: boolean) { return this.put<M.PlayerPayment>(`/pairs/${pairId}/payment`, { player, paid }); }
  setPairStatus(id: string, status: M.PairStatus) { return this.patch<M.PairView>(`/pairs/${id}/status`, { status }); }
  deletePair(id: string) { return this.del(`/pairs/${id}`); }
  /** Derecho de supresión (RGPD): borra nombre, teléfono y email del jugador sin romper el cuadro. */
  erasePlayer(id: string) { return this.post<M.Player>(`/players/${id}/erase`); }

  // cuadros, horarios y resultados
  generate(tid: string, categoryIds?: string[]) { return this.post<M.DrawSummary>(`/tournaments/${tid}/draw`, { categoryIds }); }
  resetDraw(categoryId: string) { return this.del(`/categories/${categoryId}/draw`); }
  /** Vuelve a generar todos los cuadros con los datos actuales (solo antes de que empiece el torneo). */
  regenerate(tid: string) { return this.post<M.DrawSummary>(`/tournaments/${tid}/draw/regenerate`); }
  /** El torneo aún no está activado: pedir a MatchZone que lo active para poder generar. */
  requestGeneration(tid: string) { return this.post<M.Tournament>(`/tournaments/${tid}/generation-request`); }
  /** Parejas con problemas de horario (restricciones o jugador en dos partidos). */
  conflicts(tid: string) { return this.get<M.PairConflict[]>(`/tournaments/${tid}/conflicts`); }
  reschedule(tid: string) { return this.post<M.DrawSummary>(`/tournaments/${tid}/reschedule`); }
  /** Cambios de hora que evitan que un jugador coincida en dos partidos (no guarda nada). */
  previewAdjust(tid: string, includeFixed: boolean) { return this.get<M.AdjustPlan>(`/tournaments/${tid}/schedule/adjust?includeFixed=${includeFixed}`); }
  /** Aplica los cambios vistos; si el horario ha cambiado desde entonces, falla y hay que verlos otra vez. */
  applyAdjust(tid: string, includeFixed: boolean, moves: M.AdjustMove[]) { return this.post<M.AdjustPlan>(`/tournaments/${tid}/schedule/adjust`, { includeFixed, moves }); }
  /** Candado de los cuadros: con él puesto hace falta la contraseña para regenerar o reprogramar. */
  lockDraws(tid: string, password: string) { return this.post<void>(`/tournaments/${tid}/draw/lock`, { password }); }
  unlockDraws(tid: string, password: string) { return this.post<void>(`/tournaments/${tid}/draw/unlock`, { password }); }
  saveResult(matchId: string, b: { sets?: number[][]; walkover: boolean; winnerPairId?: string; secondChance?: boolean }) {
    return this.put<M.CategoryBoard>(`/matches/${matchId}/result`, b);
  }
  /** Si hay que mover el partido de consolación que espera a la pareja que ganó este por W.O. (no guarda nada). */
  secondChance(matchId: string) { return this.get<M.SecondChance | null>(`/matches/${matchId}/second-chance`); }
  clearResult(matchId: string) { return this.del<M.CategoryBoard>(`/matches/${matchId}/result`); }
  scheduleMatch(matchId: string, b: { playDate?: string | null; startTime?: string | null; locked?: boolean }) {
    return this.put<M.MatchView>(`/matches/${matchId}/schedule`, b);
  }
  /** Avisos que tendría ese horario, sin guardarlo. */
  previewSchedule(matchId: string, b: { playDate: string; startTime: string }) {
    return this.post<string[]>(`/matches/${matchId}/schedule/preview`, b);
  }
  /** Empieza el partido en una pista ("en juego"). */
  /** Comentario público del partido (vacío lo quita). */
  setMatchFormat(matchId: string, format: M.MatchFormat | null) { return this.put<M.MatchView>(`/matches/${matchId}/format`, { format }); }
  setMatchNote(matchId: string, note: string) { return this.put<M.MatchView>(`/matches/${matchId}/note`, { note }); }
  startMatch(matchId: string, courtId: string) { return this.put<M.MatchView>(`/matches/${matchId}/court`, { courtId }); }
  /** Quita el partido de la pista. */
  stopMatch(matchId: string) { return this.del(`/matches/${matchId}/court`);
  }

  // público (invitados)
  publicTournaments() { return this.get<M.TournamentSummary[]>('/public/tournaments'); }
  publicBoard(slug: string) { return this.get<M.Board>(`/public/tournaments/${slug}`); }
  register(slug: string, b: { categoryId: string; player1: M.PlayerInput; player2: M.PlayerInput; notes?: string; unavailabilities: M.Unavailability[];
    privacyAccepted: boolean; website?: string; elapsedMs?: number }) {
    return this.post<{ message: string }>(`/public/tournaments/${slug}/registrations`, b);
  }

  /** Formulario de contacto (llega a info@ o support@). */
  contact(b: M.ContactRequest) { return this.post<{ message: string }>('/public/contact', b); }

  // administración (solo SUPERADMIN)
  adminOverview() { return this.get<M.AdminOverview>('/admin/overview'); }
  adminTournaments() { return this.get<M.AdminTournament[]>('/admin/tournaments'); }
  adminCopies() { return this.get<M.AdminCopy[]>('/admin/tournament-copies'); }
  adminApproveCopy(id: string, payment: M.PaymentRequest | null) {
    return this.post<{ tournamentId: string }>(`/admin/tournament-copies/${id}/approve`, { payment });
  }
  adminRejectCopy(id: string, reason: string) { return this.post<void>(`/admin/tournament-copies/${id}/reject`, { reason }); }
  adminApprove(id: string, payment: M.PaymentRequest | null) { return this.post<void>(`/admin/tournaments/${id}/approve`, { payment }); }
  adminRevoke(id: string) { return this.post<void>(`/admin/tournaments/${id}/revoke`); }
  adminAddPayment(id: string, b: M.PaymentRequest) { return this.post<M.AdminPayment>(`/admin/tournaments/${id}/payments`, b); }
  adminResetDraws(id: string) { return this.post<void>(`/admin/tournaments/${id}/reset-draws`); }
  adminUnlockDraws(id: string) { return this.post<void>(`/admin/tournaments/${id}/unlock-draws`); }
  adminVisibility(id: string, publicVisible: boolean) { return this.put<void>(`/admin/tournaments/${id}/visibility`, { publicVisible }); }
  adminUsers(q = '') { return this.get<M.AdminUser[]>('/admin/users' + (q ? '?q=' + encodeURIComponent(q) : '')); }
  adminBlock(id: string, reason: string) { return this.post<void>(`/admin/users/${id}/block`, { reason }); }
  adminUnblock(id: string) { return this.post<void>(`/admin/users/${id}/unblock`); }
  adminPayments() { return this.get<M.AdminPayment[]>('/admin/payments'); }
  adminDeletePayment(id: string) { return this.del(`/admin/payments/${id}`); }
  adminActions() { return this.get<M.AdminAction[]>('/admin/actions'); }
  adminClubs() { return this.get<M.AdminClub[]>('/admin/clubs'); }
  adminVerifyClub(id: string) { return this.post<void>(`/admin/clubs/${id}/verify`); }
  adminRejectClub(id: string, reason: string) { return this.post<void>(`/admin/clubs/${id}/reject`, { reason }); }
  adminContactMessages() { return this.get<M.AdminContactMessage[]>('/admin/contact-messages'); }
  adminContactReply(id: string, text: string) { return this.post<M.AdminContactMessage>(`/admin/contact-messages/${id}/reply`, { text }); }
  adminContactHandled(id: string, handled: boolean) { return this.put<M.AdminContactMessage>(`/admin/contact-messages/${id}/handled`, { handled }); }
  adminStatsSite(from?: string, to?: string) { return this.get<M.StatsSite>('/admin/stats/site' + period(from, to)); }
  adminStatsTournaments(from?: string, to?: string) { return this.get<M.StatsTournamentRow[]>('/admin/stats/tournaments' + period(from, to)); }
  adminStatsTournament(id: string, from?: string, to?: string) { return this.get<M.StatsTournamentDetail>(`/admin/stats/tournaments/${id}` + period(from, to)); }
  adminStatsSponsors(from?: string, to?: string) { return this.get<M.StatsSponsorRow[]>('/admin/stats/sponsors' + period(from, to)); }
}

/** ?from=…&to=… (fechas AAAA-MM-DD) para las estadísticas; vacío si no hay. */
function period(from?: string, to?: string) {
  const q = new URLSearchParams();
  if (from) q.set('from', from);
  if (to) q.set('to', to);
  const s = q.toString();
  return s ? '?' + s : '';
}
