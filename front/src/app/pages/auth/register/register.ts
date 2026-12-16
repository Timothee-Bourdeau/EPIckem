import { Component, ElementRef, inject } from '@angular/core';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../services/auth';

function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const password = group.get('password')?.value;
  const confirm = group.get('confirmPassword')?.value;
  return password === confirm ? null : { passwordsMismatch: true };
}

type FieldName = 'username' | 'email' | 'password' | 'confirmPassword';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './register.html',
  styleUrl: '../auth.scss',
})
export class Register {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly form = this.fb.group(
    {
      username: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(30)]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: passwordsMatch },
  );

  serverError: string | undefined;

  protected showError(name: FieldName): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.touched || control.dirty);
  }

  protected showMismatch(): boolean {
    const confirm = this.form.controls.confirmPassword;
    return (
      this.form.hasError('passwordsMismatch') &&
      !confirm.hasError('required') &&
      (confirm.touched || confirm.dirty)
    );
  }

  protected onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      const root = this.host.nativeElement;
      const target =
        root.querySelector<HTMLElement>('input.ng-invalid') ??
        root.querySelector<HTMLElement>('#confirmPassword');
      target?.focus();
      return;
    }

    const { username, email, password } = this.form.getRawValue();
    this.authService.register({ username, email, password }).subscribe({
      next: ({ token }) => {
        this.authService.saveToken(token);
        this.router.navigate(['/tournament']);
      },
      error: (err) => {
        if (err.status === 409) {
          this.serverError = 'Cet email ou ce pseudo est déjà utilisé.';
        } else {
          this.serverError = 'Une erreur est survenue.';
        }
      },
    });
  }
}
