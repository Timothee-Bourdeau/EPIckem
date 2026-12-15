import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth';
import { TeamsService, Team } from '../../services/teams';
import {
  Game,
  Tournament,
  TournamentMode,
  TournamentStatus,
  TournamentsService,
} from '../../services/tournaments';

const STATUSES: TournamentStatus[] = ['DRAFT', 'OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'];

@Component({
  selector: 'app-tournaments',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './tournaments.html',
  styleUrl: './tournaments.scss',
})
export class Tournaments implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly api = inject(TournamentsService);
  private readonly teamsApi = inject(TeamsService);
  protected readonly auth = inject(AuthService);

  protected readonly tournaments = signal<Tournament[]>([]);
  protected readonly games = signal<Game[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadingGames = signal(false);
  protected readonly saving = signal(false);
  protected readonly registering = signal<string | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly formError = signal<string | null>(null);
  protected readonly registrationError = signal<string | null>(null);
  protected readonly successMessage = signal<string | null>(null);
  protected readonly showForm = signal(false);
  protected readonly registerTournamentId = signal<string | null>(null);
  protected readonly statusFilter = signal<TournamentStatus | 'ALL'>('ALL');
  protected readonly filteredTournaments = computed(() => {
    const filter = this.statusFilter();
    return filter === 'ALL'
      ? this.tournaments()
      : this.tournaments().filter((tournament) => tournament.status === filter);
  });
  protected readonly statuses = STATUSES;

  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    gameName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    description: ['', Validators.maxLength(1000)],
    mode: ['TEAM' as TournamentMode, Validators.required],
    status: ['OPEN' as TournamentStatus, Validators.required],
    location: ['', Validators.maxLength(255)],
    startsAt: [''],
    endsAt: [''],
    minTeamSize: [1, [Validators.required, Validators.min(1)]],
    maxTeamSize: [5, [Validators.required, Validators.min(1)]],
  });

  protected readonly teamName = this.fb.control('', [
    Validators.required,
    Validators.minLength(2),
    Validators.maxLength(100),
  ]);

  protected readonly myTeams = signal<Record<string, Team>>({});
  protected readonly inviteTeamId = signal<string | null>(null);
  protected readonly inviteUsername = this.fb.control('', [
    Validators.required,
    Validators.minLength(2),
    Validators.maxLength(100),
  ]);
  protected readonly inviting = signal(false);
  protected readonly invitationError = signal<string | null>(null);
  protected readonly invitationSuccess = signal<string | null>(null);

  ngOnInit(): void {
    this.loadTournaments();
  }

  protected openForm(): void {
    this.showForm.set(true);
    this.successMessage.set(null);
    if (this.games().length === 0 && !this.loadingGames()) {
      this.loadingGames.set(true);
      this.api.getGames().subscribe({
        next: (games) => {
          this.games.set(games);
          this.loadingGames.set(false);
        },
        error: () => {
          this.formError.set('Impossible de charger la liste des jeux. Réessayez.');
          this.loadingGames.set(false);
        },
      });
    }
  }

  protected closeForm(): void {
    this.showForm.set(false);
    this.formError.set(null);
  }

  protected setStatusFilter(value: string): void {
    this.statusFilter.set(value as TournamentStatus | 'ALL');
  }

  protected statusLabel(status: TournamentStatus): string {
    const labels: Record<TournamentStatus, string> = {
      DRAFT: 'Brouillon',
      OPEN: 'Inscriptions ouvertes',
      IN_PROGRESS: 'En cours',
      COMPLETED: 'Terminé',
      CANCELLED: 'Annulé',
    };
    return labels[status];
  }

  protected modeLabel(mode: TournamentMode): string {
    return mode === 'TEAM' ? 'Équipe' : 'Solo';
  }

  protected formatDate(value: string | null): string {
    if (!value) return 'Date à confirmer';
    return new Intl.DateTimeFormat('fr-FR', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(value));
  }

  protected onSubmit(): void {
    this.formError.set(null);
    this.successMessage.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const token = this.auth.token();
    if (!token) {
      this.formError.set('Connectez-vous pour créer un tournoi.');
      return;
    }

    const value = this.form.getRawValue();
    const payload = {
      name: value.name.trim(),
      gameName: value.gameName.trim(),
      description: value.description.trim() || undefined,
      mode: value.mode,
      status: value.status,
      location: value.location.trim() || undefined,
      startsAt: value.startsAt ? new Date(value.startsAt).toISOString() : undefined,
      endsAt: value.endsAt ? new Date(value.endsAt).toISOString() : undefined,
      minTeamSize: value.mode === 'TEAM' ? value.minTeamSize : undefined,
      maxTeamSize: value.mode === 'TEAM' ? value.maxTeamSize : undefined,
    };

    if (value.startsAt && value.endsAt && new Date(value.startsAt) >= new Date(value.endsAt)) {
      this.formError.set('La date de fin doit être postérieure à la date de début.');
      return;
    }
    if (value.mode === 'TEAM' && value.minTeamSize > value.maxTeamSize) {
      this.formError.set("La taille minimale d'équipe ne peut pas dépasser la taille maximale.");
      return;
    }

    this.saving.set(true);
    this.api.create(payload, token).subscribe({
      next: (tournament) => {
        this.tournaments.update((current) => [...current, tournament]);
        this.statusFilter.set('ALL');
        this.form.reset({
          name: '',
          gameName: '',
          description: '',
          mode: 'TEAM',
          status: 'OPEN',
          location: '',
          startsAt: '',
          endsAt: '',
          minTeamSize: 1,
          maxTeamSize: 5,
        });
        this.saving.set(false);
        this.closeForm();
        this.successMessage.set('Le tournoi a bien été créé.');
      },
      error: (error: { status?: number }) => {
        this.saving.set(false);
        this.formError.set(
          error.status === 401
            ? 'Votre session a expiré. Reconnectez-vous puis réessayez.'
            : 'La création du tournoi a échoué. Vérifiez les informations et réessayez.',
        );
      },
    });
  }

  protected registerToTournament(tournamentId: string): void {
    const tournament = this.tournaments().find((item) => item.id === tournamentId);
    if (tournament) {
      this.openRegistration(tournament);
    }
  }

  protected openRegistration(tournament: Tournament): void {
    if (tournament.status !== 'OPEN') return;

    if (!this.auth.token()) {
      this.registrationError.set('Connectez-vous pour vous inscrire à ce tournoi.');
      return;
    }

    if (tournament.mode !== 'TEAM') {
      this.registrationError.set('Les inscriptions individuelles ne sont pas encore disponibles.');
      return;
    }

    this.registrationError.set(null);
    this.registerTournamentId.set(tournament.id);
    this.teamName.setValue('');
  }

  protected cancelRegistration(): void {
    this.registerTournamentId.set(null);
    this.teamName.setValue('');
    this.registrationError.set(null);
  }

  protected registerTeam(tournament: Tournament): void {
    if (this.teamName.invalid) {
      this.teamName.markAsTouched();
      return;
    }

    const token = this.auth.token();
    if (!token) {
      this.registrationError.set('Votre session a expiré. Reconnectez-vous.');
      return;
    }

    this.registrationError.set(null);
    this.registering.set(tournament.id);
    this.teamsApi.create(tournament.id, this.teamName.value.trim(), token).subscribe({
      next: () => {
        this.registering.set(null);
        this.cancelRegistration();
        this.successMessage.set(`Votre équipe est inscrite au tournoi « ${tournament.name} ».`);
        this.loadTournaments();
      },
      error: (error: { status?: number; error?: { message?: string } }) => {
        this.registering.set(null);
        this.registrationError.set(
          error.error?.message
          ?? (error.status === 401
            ? 'Votre session a expiré. Reconnectez-vous.'
            : "Impossible de créer votre équipe pour ce tournoi."),
        );
      },
    });
  }

  protected teamFor(tournamentId: string): Team | undefined {
    return this.myTeams()[tournamentId];
  }

  protected openInvitation(teamId: string): void {
    this.inviteTeamId.set(teamId);
    this.inviteUsername.setValue('');
    this.invitationError.set(null);
    this.invitationSuccess.set(null);
  }

  protected cancelInvitation(): void {
    this.inviteTeamId.set(null);
    this.inviteUsername.setValue('');
    this.invitationError.set(null);
  }

  protected inviteMember(team: Team): void {
    if (this.inviteUsername.invalid) {
      this.inviteUsername.markAsTouched();
      return;
    }

    const token = this.auth.token();
    if (!token) {
      this.invitationError.set('Votre session a expiré.');
      return;
    }

    this.inviting.set(true);
    this.invitationError.set(null);
    const username = this.inviteUsername.value.trim();
    this.teamsApi.invite(team.id, username, token).subscribe({
      next: () => {
        this.inviting.set(false);
        this.inviteTeamId.set(null);
        this.inviteUsername.setValue('');
        this.invitationSuccess.set(`Invitation envoyée à ${username}.`);
        this.loadTournaments();
      },
      error: (error: { error?: { message?: string } }) => {
        this.inviting.set(false);
        this.invitationError.set(error.error?.message ?? "Impossible d'envoyer l'invitation.");
      },
    });
  }

  private loadMyTeams(tournaments: Tournament[]): void {
    const token = this.auth.token();
    if (!token) {
      this.myTeams.set({});
      return;
    }

    const next: Record<string, Team> = {};
    for (const tournament of tournaments) {
      this.teamsApi.getMyTeam(tournament.id, token).subscribe({
        next: (team) => {
          if (team) {
            next[tournament.id] = team;
            this.myTeams.set({ ...next });
          }
        },
      });
    }
  }

  private loadTournaments(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.api.getAll().subscribe({
      next: (tournaments) => {
        this.tournaments.set(tournaments);
        this.loading.set(false);
        this.loadMyTeams(tournaments);
      },
      error: () => {
        this.loading.set(false);
        this.loadError.set(
          'Impossible de charger les tournois. Vérifiez votre connexion et réessayez.',
        );
      },
    });
  }

  protected reload(): void {
    this.loadTournaments();
  }
}
