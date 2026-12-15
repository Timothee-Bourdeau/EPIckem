import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth';
import { Invitation, TeamsService } from '../../services/teams';

@Component({
  selector: 'app-invitations',
  imports: [RouterLink],
  templateUrl: './invitations.html',
  styleUrl: './invitations.scss',
})
export class Invitations implements OnInit {
  private readonly teamsApi = inject(TeamsService);
  protected readonly auth = inject(AuthService);

  protected readonly invitations = signal<Invitation[]>([]);
  protected readonly loading = signal(true);
  protected readonly actionId = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly success = signal<string | null>(null);

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    const token = this.auth.token();
    if (!token) {
      this.loading.set(false);
      return;
    }

    this.loading.set(true);
    this.error.set(null);
    this.teamsApi.getInvitations(token).subscribe({
      next: (invitations) => {
        this.invitations.set(invitations);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Impossible de charger vos invitations.');
        this.loading.set(false);
      },
    });
  }

  protected accept(invitation: Invitation): void {
    const token = this.auth.token();
    if (!token) return;

    this.actionId.set(invitation.id);
    this.error.set(null);
    this.teamsApi.acceptInvitation(invitation.id, token).subscribe({
      next: () => {
        this.actionId.set(null);
        this.success.set(`Vous avez rejoint l'équipe ${invitation.team.name}.`);
        this.load();
      },
      error: (result: { error?: { message?: string } }) => {
        this.actionId.set(null);
        this.error.set(result.error?.message ?? "Impossible d'accepter l'invitation.");
      },
    });
  }

  protected decline(invitation: Invitation): void {
    const token = this.auth.token();
    if (!token) return;

    this.actionId.set(invitation.id);
    this.error.set(null);
    this.teamsApi.declineInvitation(invitation.id, token).subscribe({
      next: () => {
        this.actionId.set(null);
        this.success.set(`Invitation de l'équipe ${invitation.team.name} refusée.`);
        this.load();
      },
      error: (result: { error?: { message?: string } }) => {
        this.actionId.set(null);
        this.error.set(result.error?.message ?? "Impossible de refuser l'invitation.");
      },
    });
  }
}
