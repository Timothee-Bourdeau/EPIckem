import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth';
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
  protected readonly auth = inject(AuthService);

  protected readonly tournaments = signal<Tournament[]>([]);
  protected readonly games = signal<Game[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadingGames = signal(false);
  protected readonly saving = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly formError = signal<string | null>(null);
  protected readonly successMessage = signal<string | null>(null);
  protected readonly showForm = signal(false);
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

  private loadTournaments(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.api.getAll().subscribe({
      next: (tournaments) => {
        this.tournaments.set(tournaments);
        this.loading.set(false);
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
