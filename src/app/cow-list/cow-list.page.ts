import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonHeader, IonTitle, IonToolbar, IonMenuButton, IonButtons, IonSearchbar } from '@ionic/angular/standalone';
import { CowService, Cow } from '../services/cow.service';
import { Router } from '@angular/router';

@Component({
  selector: 'app-cow-list',
  templateUrl: './cow-list.page.html',
  styleUrls: ['./cow-list.page.scss'],
  standalone: true,
  imports: [IonContent, IonHeader, IonTitle, IonToolbar, IonMenuButton, IonButtons, CommonModule, FormsModule, IonSearchbar]
})
export class CowListPage implements OnInit {
  private cowService = inject(CowService);
  private router = inject(Router);

  cows: Cow[] = [];
  filteredCows: Cow[] = [];
  searchTerm: string = '';

  ngOnInit() {
    this.loadCows();
  }

  loadCows() {
    this.cows = this.cowService.getCows();
    this.filterCows();
  }

  filterCows() {
    if (!this.searchTerm) {
      this.filteredCows = this.cows;
    } else {
      this.filteredCows = this.cows.filter(cow =>
        cow.cowName?.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        cow.registrationNumber?.toLowerCase().includes(this.searchTerm.toLowerCase())
      );
    }
  }

  editCow(cow: Cow) {
    // Navigate to register with cow id as query param
    this.router.navigate(['/cow-register'], { queryParams: { id: cow.id } });
  }

  addNewCow() {
    this.router.navigate(['/cow-register']);
  }

  viewHealth(cow: Cow) {
    this.router.navigate(['/health-control', cow.id]);
  }

  deleteCow(id: string) {
    if (confirm('¿Estás seguro de que quieres eliminar esta vaca?')) {
      this.cowService.deleteCow(id);
      this.loadCows(); // Reload the list
    }
  }
}