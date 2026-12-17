import { HttpClient, HttpHeaders } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../environments/environment.js';
import { TournamentStatus } from './tournaments.js';

export interface TeamMember {
  id: string;
  displayName: string;
  isLeader: boolean;
  acceptedAt: string | null;
  user: { id: string; username: string };
}

export interface Team {
  id: string;
  name: string;
  tournamentId: string;
  accessToken: string;
  expiresAt: string;
  teamMembers?: TeamMember[];
  tournament?: {
    id: string;
    name: string;
    mode: 'SOLO' | 'TEAM';
    maxTeamSize: number | null;
    status: TournamentStatus;
  };
}

export interface Invitation {
  id: string;
  displayName: string;
  isLeader: boolean;
  acceptedAt: string | null;
  team: {
    id: string;
    name: string;
    tournament: {
      id: string;
      name: string;
      status: string;
    };
  };
}

@Injectable({ providedIn: 'root' })
export class TeamsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/teams`;

  create(tournamentId: string, name: string, token: string) {
    return this.http.post<Team>(
      this.baseUrl,
      { tournamentId, name },
      { headers: new HttpHeaders({ Authorization: `Bearer ${token}` }) },
    );
  }

  getMyTeam(tournamentId: string, token: string) {
    return this.http.get<Team | null>(`${this.baseUrl}/me/${tournamentId}`, {
      headers: new HttpHeaders({ Authorization: `Bearer ${token}` }),
    });
  }

  invite(teamId: string, username: string, token: string) {
    return this.http.post(
      `${environment.apiBaseUrl}/team-members`,
      { teamId, username, displayName: username },
      { headers: new HttpHeaders({ Authorization: `Bearer ${token}` }) },
    );
  }

  getInvitations(token: string) {
    return this.http.get<Invitation[]>(`${environment.apiBaseUrl}/team-members/invitations/me`, {
      headers: new HttpHeaders({ Authorization: `Bearer ${token}` }),
    });
  }

  acceptInvitation(invitationId: string, token: string) {
    return this.http.patch(
      `${environment.apiBaseUrl}/team-members/${invitationId}/accept`,
      {},
      { headers: new HttpHeaders({ Authorization: `Bearer ${token}` }) },
    );
  }

  declineInvitation(invitationId: string, token: string) {
    return this.http.delete(`${environment.apiBaseUrl}/team-members/${invitationId}/decline`, {
      headers: new HttpHeaders({ Authorization: `Bearer ${token}` }),
    });
  }
}
