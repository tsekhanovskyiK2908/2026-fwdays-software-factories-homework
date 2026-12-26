import { Component, signal } from '@angular/core';
import { MatListModule, MatSelectionListChange } from '@angular/material/list';
import { QUESTIONS } from './questions';

@Component({
  imports: [MatListModule],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  protected readonly questions = QUESTIONS;
  protected readonly selected = signal<string>(QUESTIONS[0]);

  protected select(change: MatSelectionListChange): void {
    this.selected.set(change.options[0].value as string);
  }
}
