import { Component, inject, input, output, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../services/auth';
import { Team, TeamsService } from '../../../services/teams';
import { Tournament, TournamentMode, TournamentStatus } from '../../../services/tournaments';

@Component({
  selector: 'app-tournament-card',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './tournament-card.html',
  styleUrl: './tournament-card.scss',
})
export class TournamentCard {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);
  private readonly teamsApi = inject(TeamsService);

  readonly tournament = input.required<Tournament>();
  readonly team = input<Team | null>(null);
  readonly changed = output<void>();

  readonly registering = signal(false);
  readonly registerPanelOpen = signal(false);
  readonly invitePanelOpen = signal(false);
  readonly inviting = signal(false);
  readonly error = signal<string | null>(null);
  readonly success = signal<string | null>(null);

  readonly teamName = this.fb.control('', [
    Validators.required,
    Validators.minLength(2),
    Validators.maxLength(100),
  ]);

  readonly inviteUsername = this.fb.control('', [
    Validators.required,
    Validators.minLength(2),
    Validators.maxLength(100),
  ]);

  isLoggedIn(): boolean {
    return this.auth.isLoggedIn();
  }

  statusLabel(status: TournamentStatus): string {
    const labels: Record<TournamentStatus, string> = {
      DRAFT: 'Brouillon',
      OPEN: 'Inscriptions ouvertes',
      IN_PROGRESS: 'En cours',
      COMPLETED: 'Terminé',
      CANCELLED: 'Annulé',
    };
    return labels[status];
  }

  modeLabel(mode: TournamentMode): string {
    return mode === 'TEAM' ? 'Équipe' : 'Solo';
  }

  participantLabel(mode: TournamentMode): string {
    return mode === 'SOLO' ? 'Joueurs inscrits' : 'Équipes inscrites';
  }

  formatDate(value: string | null): string {
    if (!value) return 'Date à confirmer';
    return new Intl.DateTimeFormat('fr-FR', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(value));
  }

  openRegistration(): void {
    if (!this.auth.token()) {
      this.error.set('Connectez-vous pour vous inscrire à ce tournoi.');
      return;
    }
    this.error.set(null);
    this.registerPanelOpen.set(true);
    this.teamName.setValue('');
  }

  cancelRegistration(): void {
    this.registerPanelOpen.set(false);
    this.teamName.setValue('');
  }

  registerTeam(): void {
    if (this.teamName.invalid) {
      this.teamName.markAsTouched();
      return;
    }

    const token = this.auth.token();
    if (!token) {
      this.error.set('Votre session a expiré. Reconnectez-vous.');
      return;
    }

    this.registering.set(true);
    this.error.set(null);
    this.teamsApi.create(this.tournament().id, this.teamName.value.trim(), token).subscribe({
      next: () => {
        this.registering.set(false);
        this.cancelRegistration();
        this.success.set(
          `${this.tournament().mode === 'SOLO' ? 'Vous êtes inscrit' : 'Votre équipe est inscrite'} au tournoi « ${this.tournament().name} ».`,
        );
        this.changed.emit();
      },
      error: (result: { status?: number; error?: { message?: string } }) => {
        this.registering.set(false);
        this.error.set(
          result.error?.message ??
            (result.status === 401
              ? 'Votre session a expiré. Reconnectez-vous.'
              : 'Impossible de créer votre équipe pour ce tournoi.'),
        );
      },
    });
  }

  openInvitation(): void {
    this.invitePanelOpen.set(true);
    this.inviteUsername.setValue('');
    this.error.set(null);
  }

  cancelInvitation(): void {
    this.invitePanelOpen.set(false);
    this.inviteUsername.setValue('');
  }

  inviteMember(team: Team): void {
    if (this.inviteUsername.invalid) {
      this.inviteUsername.markAsTouched();
      return;
    }

    const token = this.auth.token();
    if (!token) {
      this.error.set('Votre session a expiré.');
      return;
    }

    const username = this.inviteUsername.value.trim();
    this.inviting.set(true);
    this.error.set(null);
    this.teamsApi.invite(team.id, username, token).subscribe({
      next: () => {
        this.inviting.set(false);
        this.cancelInvitation();
        this.success.set(`Invitation envoyée à ${username}.`);
        this.changed.emit();
      },
      error: (result: { error?: { message?: string } }) => {
        this.inviting.set(false);
        this.error.set(result.error?.message ?? "Impossible d'envoyer l'invitation.");
      },
    });
  }
}
